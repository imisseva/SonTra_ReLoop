from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.utils import timezone
from django.utils.dateparse import parse_datetime

from apps.tours.services.pricing_engine import get_active_pricing_config, round_up_1000

VALID_DISCOUNT_TYPES = ('percent', 'fixed')
VALID_FUNDING_SOURCES = ('platform', 'vendor', 'eco_budget')
VALID_TOUR_TYPES = ('shared', 'private', 'family', 'group', 'organized', 'individual')
DISCOUNT_REWARD_TYPES = ('discount', 'welcome', 'first_trip', 'winback')
AUTO_TRIGGER_REWARD_TYPES = ('welcome', 'first_trip', 'winback')
ALL_REWARD_TYPES = ('discount', 'gift', 'experience', 'welcome', 'first_trip', 'winback')
NON_BOOKING_REWARD_TYPES = ('gift', 'donation')
MANUAL_TRIGGERS = ('', 'manual')

MAX_AMOUNT_BY_SOURCE = {
    'platform': Decimal('50000'),
    'eco_budget': Decimal('100000'),
    'vendor': Decimal('150000'),
}
MAX_PERCENT_BY_SOURCE_DEFAULTS = {
    'platform': 5,
    'eco_budget': 15,
    'vendor': 20,
}
MAX_COMBINED_DISCOUNT_RATIO = Decimal('0.30')
MIN_FIXED_DISCOUNT_AMOUNT = Decimal('1000')
DEFAULT_VALIDITY_DAYS = 30
MAX_MIN_ORDER_FLOOR = Decimal('200000')

TOUR_TYPE_LABELS = {
    'shared': 'Tour ghép đoàn',
    'private': 'Tour riêng',
    'family': 'Tour gia đình',
    'group': 'Tour nhóm',
    'organized': 'Tour đoàn tổ chức',
    'individual': 'Tour cá nhân',
}

FUNDING_SOURCE_LABELS = {
    'platform': 'Sàn tài trợ',
    'vendor': 'Nhà cung cấp tài trợ',
    'eco_budget': 'Quỹ Eco tài trợ',
}


def get_voucher_policy_metadata(at_time=None):
    """Return active dynamic voucher limits derived from pricing_config."""
    cfg = get_active_pricing_config(at_time=at_time)
    platform_rate = Decimal(str(cfg.get('platform_rate', 0.05)))
    conservation_rate = Decimal(str(cfg.get('conservation_rate', 0.10)))
    default_floor = Decimal(str(cfg.get('default_floor_price', 170000)))
    min_order_floor = max(MAX_MIN_ORDER_FLOOR, round_up_1000(default_floor))

    platform_max_pct = max(1, int((platform_rate * Decimal('100')).to_integral_value()))
    max_percent_by_source = {
        'platform': platform_max_pct,
        'eco_budget': MAX_PERCENT_BY_SOURCE_DEFAULTS['eco_budget'],
        'vendor': MAX_PERCENT_BY_SOURCE_DEFAULTS['vendor'],
    }
    max_amount_by_source = {k: int(v) for k, v in MAX_AMOUNT_BY_SOURCE.items()}

    return {
        'platform_rate': float(platform_rate),
        'conservation_rate': float(conservation_rate),
        'default_floor_price': int(round_up_1000(default_floor)),
        'min_order_floor': int(min_order_floor),
        'min_fixed_discount': int(MIN_FIXED_DISCOUNT_AMOUNT),
        'max_percent_by_source': max_percent_by_source,
        'max_amount_by_source': max_amount_by_source,
        'max_combined_discount_ratio': float(MAX_COMBINED_DISCOUNT_RATIO),
        'default_validity_days': DEFAULT_VALIDITY_DAYS,
        'valid_funding_sources': [
            {'value': k, 'label': FUNDING_SOURCE_LABELS[k]} for k in VALID_FUNDING_SOURCES
        ],
        'valid_tour_types': [
            {'value': k, 'label': TOUR_TYPE_LABELS[k]} for k in VALID_TOUR_TYPES
        ],
    }


def compute_voucher_runtime_status(voucher, now=None):
    """Return (status_code, label) reflecting real-time voucher usability."""
    current_dt = now or timezone.now()
    if (
        not getattr(voucher, 'is_active', True)
        or getattr(voucher, 'deleted_at', None) is not None
        or getattr(voucher, 'approval_status', 'approved') != 'approved'
    ):
        return 'inactive', 'Đang tắt'
    effective_from = getattr(voucher, 'effective_from', None)
    if effective_from and current_dt < effective_from:
        return 'upcoming', 'Chưa đến ngày'
    effective_to = getattr(voucher, 'effective_to', None)
    if effective_to and current_dt > effective_to:
        return 'expired', 'Đã hết hạn'
    qty_total = getattr(voucher, 'quantity_total', None)
    qty_redeemed = int(getattr(voucher, 'quantity_redeemed', 0) or 0)
    if qty_total is not None and qty_redeemed >= int(qty_total):
        return 'exhausted', 'Hết lượt'
    return 'active', 'Đang áp dụng'


def parse_strict_datetime(value, field_label='Thời gian'):
    """Parse an ISO datetime string strictly; raise ValueError on invalid format."""
    if value in (None, ''):
        return None
    dt = parse_datetime(str(value).strip())
    if dt is None:
        raise ValueError(f'{field_label} không đúng định dạng ngày giờ hợp lệ.')
    if timezone.is_naive(dt):
        return timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def _parse_decimal_strict(value, field_label):
    if value in (None, ''):
        return None
    try:
        dec = Decimal(str(value).strip())
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError(f'{field_label} phải là số hợp lệ.')
    if dec.is_nan() or dec.is_infinite():
        raise ValueError(f'{field_label} phải là số hữu hạn hợp lệ.')
    return dec


def _parse_int_strict(value, field_label):
    if value in (None, ''):
        return None
    if isinstance(value, bool):
        raise ValueError(f'{field_label} phải là số nguyên hợp lệ.')
    try:
        if isinstance(value, float) and not value.is_integer():
            raise ValueError(f'{field_label} phải là số nguyên hợp lệ.')
        raw_str = str(value).strip()
        if '.' in raw_str:
            dec = Decimal(raw_str)
            if dec != int(dec):
                raise ValueError(f'{field_label} phải là số nguyên hợp lệ.')
            return int(dec)
        return int(raw_str)
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError(f'{field_label} phải là số nguyên hợp lệ.')


def _normalize_tour_types(raw_types):
    if raw_types in (None, '', []):
        return []
    if isinstance(raw_types, str):
        items = [s.strip() for s in raw_types.split(',') if s.strip()]
    elif isinstance(raw_types, (list, tuple, set)):
        items = [str(s).strip() for s in raw_types if str(s).strip()]
    else:
        raise ValueError('applicable_tour_types phải là danh sách loại tour hợp lệ.')

    invalid = [t for t in items if t not in VALID_TOUR_TYPES]
    if invalid:
        raise ValueError(
            f'Loại tour không hợp lệ: {", ".join(invalid)}. '
            f'Chỉ chấp nhận: {", ".join(VALID_TOUR_TYPES)}.'
        )
    seen = set()
    result = []
    for t in items:
        if t not in seen:
            seen.add(t)
            result.append(t)
    return result


def validate_voucher_configuration(raw_data, *, existing=None, at_time=None):
    """
    Validate and normalize voucher creation/update payload against business guardrails.
    Raises ValueError with clear Vietnamese message on any invalid configuration.
    """
    from apps.tours.models import Tours

    now = at_time or timezone.now()
    policy = get_voucher_policy_metadata(at_time=now)
    platform_rate = Decimal(str(policy['platform_rate']))
    min_order_floor = Decimal(str(policy['min_order_floor']))

    def _pick(key, default=None):
        if key in raw_data:
            return raw_data.get(key)
        if existing is not None:
            return getattr(existing, key, default)
        return default

    title = str(_pick('title', '') or '').strip()
    if not title:
        raise ValueError('Vui lòng nhập tên voucher.')

    reward_type = str(_pick('reward_type', 'discount') or 'discount').strip()
    if reward_type not in ALL_REWARD_TYPES:
        raise ValueError(f'Loại voucher (reward_type) phải thuộc {", ".join(ALL_REWARD_TYPES)}.')

    funding_source = str(_pick('funding_source', 'platform') or 'platform').strip()
    if funding_source not in VALID_FUNDING_SOURCES:
        raise ValueError(
            f'Nguồn tài trợ (funding_source) phải thuộc {", ".join(VALID_FUNDING_SOURCES)}.'
        )

    # Effective dates
    raw_from = raw_data.get('effective_from') if 'effective_from' in raw_data else (
        existing.effective_from if existing is not None else None
    )
    raw_to = raw_data.get('effective_to') if 'effective_to' in raw_data else (
        existing.effective_to if existing is not None else None
    )

    if 'effective_from' in raw_data and raw_from not in (None, ''):
        effective_from = parse_strict_datetime(raw_from, 'Ngày bắt đầu')
    elif existing is not None:
        effective_from = existing.effective_from
    else:
        effective_from = now - timedelta(minutes=1)

    if 'effective_to' in raw_data and raw_to not in (None, ''):
        effective_to = parse_strict_datetime(raw_to, 'Ngày kết thúc')
    elif existing is not None:
        effective_to = existing.effective_to
    else:
        effective_to = now + timedelta(days=DEFAULT_VALIDITY_DAYS)

    if effective_from and effective_to and effective_to <= effective_from:
        raise ValueError('Ngày kết thúc phải sau ngày bắt đầu.')

    # Quantities & per-user limits
    qty_raw = _pick('quantity_total', None)
    quantity_total = _parse_int_strict(qty_raw, 'Tổng số lượt sử dụng') if qty_raw not in (None, '') else None
    if quantity_total is not None:
        if quantity_total < 1:
            raise ValueError('Tổng số lượt sử dụng phải lớn hơn hoặc bằng 1.')
        redeemed = int(getattr(existing, 'quantity_redeemed', 0) or 0) if existing is not None else 0
        if quantity_total < redeemed:
            raise ValueError(
                f'Tổng số lượt ({quantity_total}) không được nhỏ hơn số lượt đã phát ({redeemed}).'
            )

    per_user_raw = _pick('per_user_limit', 1)
    per_user_limit = _parse_int_strict(per_user_raw, 'Giới hạn mỗi khách hàng') if per_user_raw not in (None, '') else 1
    if per_user_limit is None or per_user_limit < 1:
        raise ValueError('Giới hạn mỗi khách hàng phải lớn hơn hoặc bằng 1.')
    if quantity_total is not None and per_user_limit > quantity_total:
        raise ValueError(
            f'Giới hạn mỗi khách hàng ({per_user_limit}) không được lớn hơn tổng số lượt ({quantity_total}).'
        )

    # Valid days (optional post-claim expiry window)
    valid_days_raw = _pick('valid_days', None)
    valid_days = _parse_int_strict(valid_days_raw, 'Số ngày hiệu lực sau khi lưu') if valid_days_raw not in (None, '') else None
    if valid_days is not None and valid_days < 1:
        raise ValueError('Số ngày hiệu lực sau khi lưu phải lớn hơn hoặc bằng 1.')

    # Points required
    existing_trigger = (getattr(existing, 'trigger', 'manual') or 'manual').strip() if existing is not None else 'manual'
    is_event_voucher = existing is not None and existing_trigger not in ('', 'manual')
    is_weather_comp = existing is not None and existing_trigger == 'weather_cancel'
    is_auto_trigger = reward_type in AUTO_TRIGGER_REWARD_TYPES or is_event_voucher
    if is_auto_trigger:
        points_required = 0
    else:
        pts_raw = _pick('points_required', 0)
        points_required = _parse_int_strict(pts_raw, 'Số RE-Points cần đổi')
        if points_required is None or points_required <= 0:
            raise ValueError('Vui lòng nhập số RE-Points cần để đổi voucher (> 0).')

    # Scope: vendor / applicable_tour / applicable_tour_types
    vendor_id_raw = raw_data.get('vendor_id') if 'vendor_id' in raw_data else (
        existing.vendor_id if existing is not None else None
    )
    vendor_id = _parse_int_strict(vendor_id_raw, 'Mã nhà cung cấp') if vendor_id_raw not in (None, '') else None

    tour_id_raw = raw_data.get('applicable_tour_id') if 'applicable_tour_id' in raw_data else (
        existing.applicable_tour_id if existing is not None else None
    )
    applicable_tour_id = _parse_int_strict(tour_id_raw, 'Mã tour áp dụng') if tour_id_raw not in (None, '') else None
    applicable_tour_obj = None
    if applicable_tour_id is not None:
        applicable_tour_obj = Tours.objects.filter(id=applicable_tour_id, deleted_at__isnull=True).first()
        if not applicable_tour_obj:
            raise ValueError(f'Không tìm thấy tour áp dụng có ID {applicable_tour_id}.')
        if vendor_id is not None and getattr(applicable_tour_obj, 'vendor_id', None) != vendor_id:
            raise ValueError('Tour áp dụng không thuộc nhà cung cấp đã chọn.')

    tour_types_raw = _pick('applicable_tour_types', [])
    applicable_tour_types = _normalize_tour_types(tour_types_raw)

    # Discount configuration & margin protection
    discount_percent_raw = _pick('discount_percent', None)
    discount_amount_raw = _pick('discount_amount', None)
    max_discount_raw = _pick('max_discount', None)
    min_order_raw = _pick('min_order_value', None)
    explicit_discount_type = str(raw_data.get('discount_type') or '').strip().lower() if 'discount_type' in raw_data else ''

    discount_percent = _parse_int_strict(discount_percent_raw, 'Phần trăm giảm') if discount_percent_raw not in (None, '') else None
    discount_amount = _parse_decimal_strict(discount_amount_raw, 'Số tiền giảm') if discount_amount_raw not in (None, '') else None
    max_discount = _parse_decimal_strict(max_discount_raw, 'Mức giảm tối đa') if max_discount_raw not in (None, '') else None
    min_order_value = _parse_decimal_strict(min_order_raw, 'Giá trị đơn hàng tối thiểu') if min_order_raw not in (None, '') else None

    if reward_type in DISCOUNT_REWARD_TYPES:
        has_pct = discount_percent is not None and discount_percent > 0
        has_amt = discount_amount is not None and discount_amount > 0

        if has_pct and has_amt:
            raise ValueError('Chỉ chọn một loại giảm giá: theo phần trăm (%) hoặc số tiền cố định (VNĐ).')

        if explicit_discount_type:
            if explicit_discount_type not in VALID_DISCOUNT_TYPES:
                raise ValueError('Loại giảm giá (discount_type) phải là "percent" hoặc "fixed".')
            discount_type = explicit_discount_type
        elif has_pct:
            discount_type = 'percent'
        elif has_amt:
            discount_type = 'fixed'
        elif existing is not None:
            discount_type = getattr(existing, 'discount_type', 'fixed') or 'fixed'
        else:
            raise ValueError('Vui lòng nhập phần trăm giảm hoặc số tiền giảm.')

        max_pct = 100 if is_weather_comp else int(policy['max_percent_by_source'][funding_source])
        max_amt = Decimal('1000000') if is_weather_comp else MAX_AMOUNT_BY_SOURCE[funding_source]
        source_label = 'Bù thời tiết' if is_weather_comp else FUNDING_SOURCE_LABELS[funding_source]

        if discount_type == 'percent':
            if discount_percent is None or discount_percent < 1:
                raise ValueError('Phần trăm giảm phải là số nguyên từ 1% trở lên.')
            if discount_percent > max_pct:
                raise ValueError(
                    f'Mức giảm {discount_percent}% vượt giới hạn tối đa {max_pct}% cho nguồn "{source_label}".'
                )
            if max_discount is None or max_discount <= 0:
                raise ValueError('Voucher giảm theo % bắt buộc phải thiết lập mức giảm tối đa (VNĐ).')
            if max_discount > max_amt:
                raise ValueError(
                    f'Mức giảm tối đa ({int(max_discount):,}đ) vượt trần {int(max_amt):,}đ '
                    f'cho nguồn "{source_label}".'.replace(',', '.')
                )
            discount_amount = None
        else:
            if discount_amount is None or discount_amount < MIN_FIXED_DISCOUNT_AMOUNT:
                raise ValueError(
                    f'Số tiền giảm cố định phải tối thiểu {int(MIN_FIXED_DISCOUNT_AMOUNT):,}đ.'.replace(',', '.')
                )
            if discount_amount > max_amt:
                raise ValueError(
                    f'Số tiền giảm ({int(discount_amount):,}đ) vượt trần {int(max_amt):,}đ '
                    f'cho nguồn "{source_label}".'.replace(',', '.')
                )
            discount_percent = None
            if max_discount is not None:
                if max_discount < discount_amount:
                    raise ValueError('Mức giảm tối đa không được nhỏ hơn số tiền giảm cố định.')
                if max_discount > max_amt:
                    raise ValueError(
                        f'Mức giảm tối đa ({int(max_discount):,}đ) vượt trần {int(max_amt):,}đ '
                        f'cho nguồn "{source_label}".'.replace(',', '.')
                    )
            else:
                max_discount = discount_amount

        if min_order_value is None:
            raise ValueError(
                f'Vui lòng nhập giá trị đơn hàng tối thiểu (>= {int(min_order_floor):,}đ) để tránh giảm giá gây lỗ.'.replace(',', '.')
            )
        if min_order_value < 0:
            raise ValueError('Giá trị đơn hàng tối thiểu không được âm.')
        if min_order_value < min_order_floor:
            raise ValueError(
                f'Giá trị đơn hàng tối thiểu phải từ {int(min_order_floor):,}đ trở lên '
                f'để phù hợp giá sàn tour.'.replace(',', '.')
            )

        if discount_type == 'fixed':
            if funding_source == 'platform' and platform_rate > 0:
                required_min = max(min_order_floor, round_up_1000(discount_amount / platform_rate))
                if min_order_value < required_min:
                    raise ValueError(
                        f'Voucher sàn giảm cố định {int(discount_amount):,}đ yêu cầu đơn tối thiểu '
                        f'tối thiểu {int(required_min):,}đ (phí sàn {int(platform_rate * 100)}%).'.replace(',', '.')
                    )
            elif funding_source in ('eco_budget', 'vendor'):
                required_min = max(min_order_floor, discount_amount * Decimal('4'))
                if min_order_value < required_min:
                    raise ValueError(
                        f'Voucher "{source_label}" giảm cố định {int(discount_amount):,}đ yêu cầu đơn tối thiểu '
                        f'tối thiểu {int(required_min):,}đ (tối đa 25% đơn tối thiểu).'.replace(',', '.')
                    )
    else:
        discount_type = 'fixed'
        discount_percent = None
        discount_amount = None
        max_discount = None
        if min_order_value is not None and min_order_value < 0:
            raise ValueError('Giá trị đơn hàng tối thiểu không được âm.')

    stackable_with_flash = bool(_pick('stackable_with_flash', False))
    if funding_source == 'platform' and stackable_with_flash and reward_type in DISCOUNT_REWARD_TYPES:
        # Keep configurable but allow explicit opt-in; warn only via policy
        pass

    is_active = bool(_pick('is_active', True))
    description = str(_pick('description', '') or '').strip()
    terms = str(_pick('terms', '') or '').strip()

    return {
        'title': title,
        'reward_type': reward_type,
        'funding_source': funding_source,
        'discount_type': discount_type,
        'discount_percent': discount_percent,
        'discount_amount': discount_amount,
        'max_discount': max_discount,
        'min_order_value': min_order_value,
        'points_required': points_required,
        'quantity_total': quantity_total,
        'per_user_limit': per_user_limit,
        'valid_days': valid_days,
        'effective_from': effective_from,
        'effective_to': effective_to,
        'vendor_id': vendor_id,
        'applicable_tour_id': applicable_tour_id,
        'applicable_tour_types': applicable_tour_types,
        'stackable_with_flash': stackable_with_flash,
        'is_active': is_active,
        'description': description,
        'terms': terms,
    }
