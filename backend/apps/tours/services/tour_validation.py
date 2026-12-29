import datetime
import math
from decimal import Decimal
from django.db.models import Q
from django.utils import timezone

from apps.tours.models import AllowedRoutes, TourSchedules
from apps.tours.models.tour_models import BOOKABLE_SCHEDULE_STATUSES
from .pricing_engine import (
    PricingValidationError,
    get_active_pricing_config,
    is_multiple_of_1000,
)


TOUR_TYPE_RULES = {
    'shared': {'abbr': 'SH', 'min_pax': 6, 'max_pax': 15, 'cutoff_hours': 12},
    'private': {'abbr': 'PR', 'min_pax': 1, 'max_pax': 3, 'cutoff_hours': 48},
    'family': {'abbr': 'FM', 'min_pax': 2, 'max_pax': 6, 'cutoff_hours': 24},
    'group': {'abbr': 'GR', 'min_pax': 10, 'max_pax': 15, 'cutoff_hours': 48},
    'organized': {'abbr': 'OR', 'min_pax': 16, 'max_pax': None, 'cutoff_hours': 168},
}

RESTRICTED_KEYWORDS = (
    'săn thú',
    'cho thú ăn',
    'xem thú ban đêm',
)


class TourValidationError(PricingValidationError):
    """Structured error for vendor tour creation and customer booking validation."""


def _haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _check_geofence_violations(allowed_route, checkpoints):
    if not allowed_route or not checkpoints:
        return None
    fences = allowed_route.restricted_geofences or []
    for fence in fences:
        f_lat = fence.get('lat')
        f_lng = fence.get('lng')
        f_rad = fence.get('radius_m')
        if f_lat is None or f_lng is None or f_rad is None:
            continue
        for cp in checkpoints:
            cp_lat = float(cp.get('lat', cp.get('latitude', 0)))
            cp_lng = float(cp.get('lng', cp.get('longitude', 0)))
            if _haversine_m(cp_lat, cp_lng, float(f_lat), float(f_lng)) <= float(f_rad):
                return fence.get('name') or 'Vùng cấm bảo tồn'
    return None


def _validate_geofences(allowed_route, checkpoints):
    violated_fence = _check_geofence_violations(allowed_route, checkpoints)
    if violated_fence:
        raise TourValidationError(
            'ROUTE_NOT_ALLOWED',
            f'Lộ trình đi vào khu vực cấm ({violated_fence}).',
            field='checkpoints',
        )


def generate_tour_code(tour_type, route_code, session_code='S', seq=1):
    """Generate code ST-{loại}-{tuyến}-{buổi}-{STT 3 số} (Section 9)."""
    abbr = TOUR_TYPE_RULES.get(tour_type, {}).get('abbr', 'SH')
    r_code = str(route_code or 'TS').upper()
    s_code = str(session_code or 'S').upper()
    return f"ST-{abbr}-{r_code}-{s_code}-{int(seq):03d}"


def generate_schedule_code(tour_code, departure_date, start_time):
    """Generate code {mã tour}-{YYYYMMDD}-{HHmm} (Section 9)."""
    date_part = departure_date.strftime('%Y%m%d') if hasattr(departure_date, 'strftime') else str(departure_date).replace('-', '')
    if hasattr(start_time, 'strftime'):
        time_part = start_time.strftime('%H%M')
    else:
        time_part = str(start_time).replace(':', '')[:4]
    return f"{tour_code}-{date_part}-{time_part}"


def validate_vendor_tour_creation(vendor, data, checkpoints=None):
    """
    Validate vendor tour submission against all 8 rules in Section 5.
    Raises TourValidationError with {code, message, field}.
    """
    config = get_active_pricing_config()
    min_age_default = int(config.get('min_age_default', 6))
    default_floor_price = Decimal(str(config.get('default_floor_price', 170000)))

    # 1. VENDOR_NOT_APPROVED
    if not vendor or getattr(vendor, 'status', None) != 'approved':
        raise TourValidationError(
            'VENDOR_NOT_APPROVED',
            'Hồ sơ đối tác chưa được duyệt nên không thể đăng tour.',
            field='vendor_id',
        )

    # 2. VENDOR_NOT_LICENSED
    has_guide = bool(data.get('has_guide', True))
    vendor_type = getattr(vendor, 'vendor_type', 'tour_operator')
    has_license = bool(getattr(vendor, 'business_license_code', None))
    if has_guide and vendor_type != 'tour_operator' and not has_license:
        raise TourValidationError(
            'VENDOR_NOT_LICENSED',
            'Chỉ doanh nghiệp lữ hành có giấy phép mới được đăng tour có hướng dẫn viên.',
            field='vendor_type',
        )

    # 3. ROUTE_NOT_ALLOWED
    route_id = data.get('allowed_route_id')
    route_code = data.get('route_code')
    allowed_route = None
    if route_id:
        allowed_route = AllowedRoutes.objects.filter(id=route_id, is_active=True).first()
    elif route_code:
        allowed_route = AllowedRoutes.objects.filter(code=str(route_code).upper(), is_active=True).first()

    if not allowed_route:
        raise TourValidationError(
            'ROUTE_NOT_ALLOWED',
            'Tuyến đường không thuộc danh mục tuyến được phép khai thác tại Sơn Trà.',
            field='allowed_route_id',
        )

    _validate_geofences(allowed_route, checkpoints)

    # 4. TYPE_PARAMS_INVALID
    tour_type = data.get('tour_type', 'shared')
    if tour_type not in TOUR_TYPE_RULES:
        raise TourValidationError(
            'TYPE_PARAMS_INVALID',
            'Loại tour phải là shared, private, family, group hoặc organized.',
            field='tour_type',
        )

    rule = TOUR_TYPE_RULES[tour_type]
    min_pax = int(data.get('min_pax', rule['min_pax']))
    max_pax = int(data.get('max_pax', rule['max_pax'] or 50))
    if min_pax > max_pax or min_pax < rule['min_pax'] or (rule['max_pax'] is not None and max_pax > rule['max_pax']):
        raise TourValidationError(
            'TYPE_PARAMS_INVALID',
            f"Số khách min_pax/max_pax không hợp lệ cho loại tour {tour_type}.",
            field='min_pax',
        )

    # 5. AGE_BELOW_MIN
    min_age = int(data.get('min_age', min_age_default))
    if min_age < min_age_default:
        raise TourValidationError(
            'AGE_BELOW_MIN',
            f'Tuổi tối thiểu ({min_age}) không được thấp hơn quy định ({min_age_default} tuổi).',
            field='min_age',
        )

    # 6. DIFFICULTY_NOT_ALLOWED
    difficulty = data.get('difficulty_level', 'moderate')
    if tour_type == 'family' and difficulty != 'easy':
        raise TourValidationError(
            'DIFFICULTY_NOT_ALLOWED',
            'Tour gia đình (family) chỉ được phép bán cho tuyến có độ khó dễ (easy).',
            field='difficulty_level',
        )

    # 7. PRICE_BELOW_FLOOR (+ bội số 1.000đ)
    floor_price = Decimal(str(data.get('floor_price', default_floor_price)))
    base_price = Decimal(str(data.get('base_price', data.get('price', 0))))
    if not is_multiple_of_1000(base_price):
        raise TourValidationError(
            'PRICE_NOT_MULTIPLE_OF_1000',
            'Giá niêm yết phải là bội số của 1.000 đ.',
            field='base_price',
        )
    if base_price < floor_price:
        raise TourValidationError(
            'PRICE_BELOW_FLOOR',
            f'Giá cơ sở ({int(base_price):,} đ) không được thấp hơn giá sàn ({int(floor_price):,} đ).',
            field='base_price',
        )

    # 8. CONTENT_RESTRICTED
    text_to_scan = f"{data.get('title', '')} {data.get('description', '')}".lower()
    for kw in RESTRICTED_KEYWORDS:
        if kw in text_to_scan:
            raise TourValidationError(
                'CONTENT_RESTRICTED',
                f'Nội dung chứa từ khóa bị cấm bảo tồn ("{kw}").',
                field='description',
            )

    return {
        'allowed_route': allowed_route,
        'min_pax': min_pax,
        'max_pax': max_pax,
        'min_age': min_age,
        'floor_price': floor_price,
        'base_price': base_price,
        'cutoff_hours': int(data.get('cutoff_hours', rule['cutoff_hours'])),
        'guide_ratio': int(data.get('guide_ratio', config.get('guide_ratio_max', 15))),
    }


def _is_within_season_window(allowed_route, departure_date, start_time, end_time):
    month = departure_date.month
    windows = (allowed_route.season_windows if allowed_route else None) or [
        {'months': [3, 4, 5, 6, 7, 8, 9], 'open': '06:00', 'close': '18:30'},
        {'months': [10, 11, 12, 1, 2], 'open': '06:00', 'close': '17:30'},
    ]
    matched = None
    for w in windows:
        if month in w.get('months', []):
            matched = w
            break
    if not matched:
        return False
    open_t = datetime.time.fromisoformat(matched['open'])
    close_t = datetime.time.fromisoformat(matched['close'])
    return start_time >= open_t and end_time <= close_t


def validate_tour_publication(tour):
    allowed_route = tour.allowed_route
    if allowed_route and not allowed_route.is_active:
        raise TourValidationError(
            'ROUTE_NOT_ALLOWED', 'Tuyến đường đã ngừng khai thác.', field='allowed_route_id',
        )
    if allowed_route and allowed_route.restricted_geofences:
        route = getattr(tour, 'routes', None)
        if not route:
            raise TourValidationError(
                'ROUTE_NOT_ALLOWED', 'Cần có tọa độ lộ trình để kiểm tra vùng cấm.', field='checkpoints',
            )
        points = [
            {'latitude': route.start_latitude, 'longitude': route.start_longitude},
            *route.checkpoints.values('latitude', 'longitude'),
            {'latitude': route.end_latitude, 'longitude': route.end_longitude},
        ]
        _validate_geofences(allowed_route, points)

    now = timezone.localtime()
    upcoming = TourSchedules.objects.filter(tour=tour, status__in=(*BOOKABLE_SCHEDULE_STATUSES, 'full')).filter(
        Q(departure_date__gt=now.date()) | Q(departure_date=now.date(), start_time__gt=now.time()),
    )
    for day, starts, ends in upcoming.values_list('departure_date', 'start_time', 'end_time'):
        if ends <= starts or not _is_within_season_window(allowed_route, day, starts, ends):
            raise TourValidationError(
                'OUT_OF_TIME_WINDOW',
                f'Lịch {day:%d/%m/%Y} ({starts:%H:%M}–{ends:%H:%M}) nằm ngoài khung giờ mở tuyến Sơn Trà.',
                field='start_time',
            )


def validate_booking_steps(
    *,
    schedule,
    tour,
    adults_count,
    children_count=0,
    participants=None,
    health_declared=False,
    expected_price=None,
    current_price=None,
    now=None,
):
    """
    Validate customer booking sequentially through all 9 steps in Section 6.
    Stops at the first failing rule and raises TourValidationError.
    """
    current_dt = now or timezone.localtime()
    total_pax = int(adults_count) + int(children_count)
    tour_type = getattr(tour, 'tour_type', 'shared')

    # Step 1: SCHEDULE_CLOSED
    if getattr(tour, 'status', None) != 'published' or getattr(schedule, 'status', None) not in ('open', 'almost_full'):
        raise TourValidationError(
            'SCHEDULE_CLOSED',
            'Lịch khởi hành không mở bán hoặc tour đang tạm ngưng.',
            field='schedule_id',
        )

    # Step 2: CUTOFF_PASSED
    dep_dt = datetime.datetime.combine(schedule.departure_date, schedule.start_time)
    if timezone.is_aware(current_dt):
        dep_dt = timezone.make_aware(dep_dt, timezone.get_current_timezone())
    cutoff_hours = int(getattr(tour, 'cutoff_hours', None) or TOUR_TYPE_RULES.get(tour_type, {}).get('cutoff_hours', 12))
    if current_dt > (dep_dt - datetime.timedelta(hours=cutoff_hours)):
        raise TourValidationError(
            'CUTOFF_PASSED',
            f'Đã quá thời hạn chốt đặt ({cutoff_hours} giờ trước khi khởi hành).',
            field='schedule_id',
        )

    # Step 3: OUT_OF_TIME_WINDOW
    allowed_route = getattr(tour, 'allowed_route', None)
    if not _is_within_season_window(allowed_route, schedule.departure_date, schedule.start_time, schedule.end_time):
        raise TourValidationError(
            'OUT_OF_TIME_WINDOW',
            'Giờ khởi hành hoặc kết thúc nằm ngoài khung giờ mở tuyến Sơn Trà.',
            field='start_time',
        )

    # Step 4: AGE_BELOW_MIN
    config = get_active_pricing_config(at_time=current_dt)
    min_age = max(
        int(getattr(tour, 'min_age', 6) or 6),
        int(config.get('min_age_default', 6)),
    )
    if participants:
        for idx, p in enumerate(participants):
            p_age = p.get('age')
            if p_age is not None and int(p_age) < min_age:
                raise TourValidationError(
                    'AGE_BELOW_MIN',
                    f'Khách thứ {idx + 1} dưới độ tuổi tối thiểu ({min_age} tuổi).',
                    field='participants',
                )

    # Step 5: FAMILY_RULE_VIOLATION
    if tour_type == 'family':
        if int(adults_count) < 1 or int(children_count) > int(adults_count) * 2:
            raise TourValidationError(
                'FAMILY_RULE_VIOLATION',
                'Tour gia đình cần ít nhất 1 người lớn và mỗi người lớn kèm tối đa 2 trẻ em.',
                field='participants',
            )

    # Step 6: PAX_OUT_OF_RANGE
    if tour_type in ('private', 'group', 'organized'):
        min_pax = int(getattr(tour, 'min_pax', TOUR_TYPE_RULES[tour_type]['min_pax']))
        max_pax = getattr(tour, 'max_pax', TOUR_TYPE_RULES[tour_type]['max_pax'])
        if total_pax < min_pax or (max_pax is not None and total_pax > int(max_pax)):
            raise TourValidationError(
                'PAX_OUT_OF_RANGE',
                f'Số khách ({total_pax}) nằm ngoài khoảng cho phép của loại tour {tour_type}.',
                field='pax',
            )

    # Step 7: CAPACITY_EXCEEDED
    if int(schedule.booked_count) + total_pax > int(schedule.max_capacity):
        raise TourValidationError(
            'CAPACITY_EXCEEDED',
            'Số lượng khách vượt quá số chỗ còn lại của chuyến.',
            field='pax',
        )

    # Step 8: HEALTH_DECLARATION_MISSING
    if not health_declared:
        if not participants or not all(p.get('health_confirmed') for p in participants):
            raise TourValidationError(
                'HEALTH_DECLARATION_MISSING',
                'Vui lòng hoàn tất xác nhận sức khỏe cho tất cả người tham gia (người lớn ký thay trẻ em).',
                field='health_declaration',
            )

    # Step 9: PRICE_CHANGED (HTTP 409)
    if expected_price is not None and current_price is not None:
        if Decimal(str(expected_price)) != Decimal(str(current_price)):
            raise TourValidationError(
                'PRICE_CHANGED',
                'Giá hiện hành đã thay đổi so với lúc bạn xem. Vui lòng kiểm tra lại giá mới.',
                field='expected_price',
                status_code=409,
            )


def _coerce_schedule_time(value):
    if value is None:
        return None
    if isinstance(value, datetime.time):
        return value
    raw = str(value).strip()
    if not raw:
        return None
    if len(raw) == 5:
        raw = f'{raw}:00'
    return datetime.time.fromisoformat(raw)


def _format_time_hm(value):
    if hasattr(value, 'strftime'):
        return value.strftime('%H:%M')
    return str(value)[:5]


def _format_date_vi(value):
    if hasattr(value, 'strftime'):
        return value.strftime('%d/%m/%Y')
    return str(value)


def _coerce_departure_date(value):
    if isinstance(value, datetime.datetime):
        return value.date()
    if isinstance(value, datetime.date):
        return value
    raw = str(value or '').strip()
    if not raw:
        return None
    try:
        return datetime.date.fromisoformat(raw)
    except ValueError:
        return None


def validate_guide_schedule_conflict(
    guide,
    departure_date,
    start_time,
    end_time,
    *,
    exclude_schedule_id=None,
):
    """
    Ensure `guide` does not already have an overlapping active schedule on `departure_date`.
    Non-overlapping time slots on the same day (including back-to-back) are allowed.
    """
    if guide is None:
        return None

    start_t = _coerce_schedule_time(start_time)
    end_t = _coerce_schedule_time(end_time)

    qs = (
        TourSchedules.objects.select_related('tour')
        .filter(
            guide_id=guide.id,
            departure_date=departure_date,
            tour__deleted_at__isnull=True,
            start_time__lt=end_t,
            end_time__gt=start_t,
        )
        .exclude(status__in=('cancelled', 'canceled', 'completed'))
    )
    if exclude_schedule_id is not None:
        qs = qs.exclude(id=int(exclude_schedule_id))

    conflict = qs.order_by('start_time', 'id').first()
    if not conflict:
        return None

    guide_name = getattr(getattr(guide, 'user', None), 'name', None) or f'HDV #{guide.id}'
    tour_title = getattr(getattr(conflict, 'tour', None), 'title', None) or 'chuyến khác'
    c_start = (
        conflict.start_time.strftime('%H:%M')
        if hasattr(conflict.start_time, 'strftime')
        else str(conflict.start_time)[:5]
    )
    c_end = (
        conflict.end_time.strftime('%H:%M')
        if hasattr(conflict.end_time, 'strftime')
        else str(conflict.end_time)[:5]
    )
    c_date = (
        conflict.departure_date.strftime('%d/%m/%Y')
        if hasattr(conflict.departure_date, 'strftime')
        else str(conflict.departure_date)
    )
    raise TourValidationError(
        'GUIDE_SCHEDULE_CONFLICT',
        (
            f'Hướng dẫn viên {guide_name} đã có lịch "{tour_title}" '
            f'vào {c_date} ({c_start}–{c_end}). Vui lòng chọn hướng dẫn viên khác hoặc khung giờ không trùng.'
        ),
        field='guide_id',
        status_code=409,
        payload={
            'conflict': {
                'schedule_id': conflict.id,
                'tour_id': conflict.tour_id,
                'tour_title': tour_title,
                'departure_date': (
                    conflict.departure_date.isoformat()
                    if hasattr(conflict.departure_date, 'isoformat')
                    else str(conflict.departure_date)
                ),
                'start_time': c_start,
                'end_time': c_end,
                'guide_id': guide.id,
                'guide_name': guide_name,
            }
        },
    )


def validate_customer_schedule_conflicts(
    customer,
    schedules,
    *,
    lock_customer=False,
    users_model=None,
    order_items_model=None,
):
    """
    Prevent a customer from booking distinct schedules that overlap either with each other
    within the same checkout/booking or with their existing active bookings.
    Re-booking the exact same schedule_id across separate orders (e.g. adding seats for friends)
    and non-overlapping slots on the same day (including back-to-back) are allowed.
    """
    candidates = []
    for sch in schedules or []:
        if sch is None:
            continue
        dep_date = _coerce_departure_date(getattr(sch, 'departure_date', None))
        start_t = _coerce_schedule_time(getattr(sch, 'start_time', None))
        end_t = _coerce_schedule_time(getattr(sch, 'end_time', None))
        if not dep_date or start_t is None or end_t is None or end_t <= start_t:
            continue
        candidates.append({
            'schedule': sch,
            'id': getattr(sch, 'id', None),
            'tour_id': getattr(sch, 'tour_id', None),
            'tour_title': getattr(getattr(sch, 'tour', None), 'title', None) or '',
            'departure_date': dep_date,
            'start_time': start_t,
            'end_time': end_t,
        })

    if not candidates:
        return None

    for idx, a in enumerate(candidates):
        for b in candidates[idx + 1:]:
            if (
                a['departure_date'] == b['departure_date']
                and a['start_time'] < b['end_time']
                and a['end_time'] > b['start_time']
            ):
                date_str = _format_date_vi(a['departure_date'])
                a_win = f"{_format_time_hm(a['start_time'])}–{_format_time_hm(a['end_time'])}"
                b_win = f"{_format_time_hm(b['start_time'])}–{_format_time_hm(b['end_time'])}"
                raise TourValidationError(
                    'CUSTOMER_SCHEDULE_CONFLICT',
                    (
                        f'Hai lịch khởi hành bạn chọn vào ngày {date_str} '
                        f'({a_win} và {b_win}) bị trùng khung giờ. Vui lòng chọn khung giờ khác.'
                    ),
                    field='schedule_id',
                    status_code=409,
                    payload={
                        'conflict': {
                            'type': 'intra_request',
                            'departure_date': a['departure_date'].isoformat(),
                            'schedule_a_id': a['id'],
                            'schedule_b_id': b['id'],
                            'window_a': a_win,
                            'window_b': b_win,
                        }
                    },
                )

    customer_id = getattr(customer, 'id', None)
    if not customer_id:
        return None

    if users_model is None:
        from apps.accounts.models import Users as users_model
    if order_items_model is None:
        from apps.orders.models import OrderItems as order_items_model

    if lock_customer:
        users_model.objects.select_for_update().filter(id=customer_id).first()

    target_dates = sorted({c['departure_date'] for c in candidates})
    now = timezone.now()
    existing_items = (
        order_items_model.objects.select_related(
            'tour', 'tour_schedule', 'order_vendor', 'order_vendor__order'
        )
        .filter(
            item_type='tour',
            tour_schedule__isnull=False,
            order_vendor__order__customer_id=customer_id,
            tour_schedule__departure_date__in=target_dates,
        )
        .exclude(order_vendor__status__in=('cancelled', 'completed'))
        .exclude(order_vendor__refund_status='refunded')
        .exclude(order_vendor__order__payment_status__in=('failed', 'refunded'))
        .order_by('tour_schedule__departure_date', 'tour_schedule__start_time', 'id')
    )

    for item in existing_items:
        ex_sch = getattr(item, 'tour_schedule', None)
        if not ex_sch or getattr(ex_sch, 'status', None) in ('cancelled', 'canceled'):
            continue
        ov = getattr(item, 'order_vendor', None)
        order = getattr(ov, 'order', None) if ov else None
        if (
            order is not None
            and getattr(order, 'payment_status', None) == 'pending'
            and getattr(order, 'expires_at', None) is not None
            and order.expires_at <= now
        ):
            continue

        ex_dep = _coerce_departure_date(getattr(ex_sch, 'departure_date', None))
        ex_start = _coerce_schedule_time(getattr(ex_sch, 'start_time', None))
        ex_end = _coerce_schedule_time(getattr(ex_sch, 'end_time', None))
        if not ex_dep or ex_start is None or ex_end is None or ex_end <= ex_start:
            continue

        for cand in candidates:
            if cand.get('id') is not None and getattr(ex_sch, 'id', None) == cand['id']:
                continue
            if (
                cand['departure_date'] == ex_dep
                and cand['start_time'] < ex_end
                and cand['end_time'] > ex_start
            ):
                date_str = _format_date_vi(ex_dep)
                ex_win = f"{_format_time_hm(ex_start)}–{_format_time_hm(ex_end)}"
                tour_title = (
                    getattr(getattr(item, 'tour', None), 'title', None)
                    or getattr(getattr(ex_sch, 'tour', None), 'title', None)
                    or 'tour đã đặt'
                )
                order_code = getattr(order, 'order_code', None) or ''
                order_note = f' (mã đơn {order_code})' if order_code else ''
                raise TourValidationError(
                    'CUSTOMER_SCHEDULE_CONFLICT',
                    (
                        f'Bạn đã đặt tour "{tour_title}" trùng khung giờ ngày {date_str} '
                        f'({ex_win}){order_note}. Vui lòng chọn khung giờ khác.'
                    ),
                    field='schedule_id',
                    status_code=409,
                    payload={
                        'conflict': {
                            'type': 'existing_booking',
                            'departure_date': ex_dep.isoformat(),
                            'existing_schedule_id': getattr(ex_sch, 'id', None),
                            'existing_tour_id': getattr(item, 'tour_id', None),
                            'existing_tour_title': tour_title,
                            'order_code': order_code,
                            'window': ex_win,
                        }
                    },
                )
    return None
