from datetime import datetime
import hashlib
import json
import logging

from django.db import transaction
from django.utils import timezone

from apps.orders.models import OrderItems
from ..models import Checkpoints, TourSchedules
from ..models.schedule_chat import ScheduleChatMessage
from .review_helpers import guide_review_summary

logger = logging.getLogger(__name__)

SYSTEM_SENDER_NAME = 'SONTRARELOOP'
SYSTEM_SENDER_LABEL = 'Thông báo tự động từ hệ thống'
GUIDE_PENDING_TEXT = 'Thông tin hướng dẫn viên sẽ được cập nhật sau.'
MAX_CHAT_CONTENT_LEN = 1950
WELCOME_FORMAT_VERSION = 3


def _short_time(value):
    if value is None:
        return ''
    if hasattr(value, 'strftime'):
        return value.strftime('%H:%M')
    raw = str(value).strip()
    return raw[:5] if len(raw) >= 5 else raw


def _difficulty_label(level):
    return {
        'easy': 'Dễ',
        'moderate': 'Trung bình',
        'challenging': 'Thử thách',
        'expert': 'Chuyên gia',
    }.get(level or '', '')


def _collect_schedule_facts(schedule, order_vendor=None):
    tour = schedule.tour
    route = getattr(tour, 'routes', None)
    checkpoints = []
    if route is not None:
        checkpoints = list(
            Checkpoints.objects.filter(route=route)
            .order_by('order_index', 'id')
            .values('order_index', 'name', 'description')
        )

    paid_items = (
        OrderItems.objects.filter(
            tour_schedule_id=schedule.id,
            item_type='tour',
            order_vendor__order__payment_status='paid',
        )
        .exclude(order_vendor__status='cancelled')
        .exclude(order_vendor__refund_status='refunded')
        .select_related('order_vendor__order', 'order_vendor__guide__user', 'order_vendor__guide__vendor')
        .order_by('id')
    )
    first_item = paid_items.first()
    effective_ov = order_vendor or (first_item.order_vendor if first_item else None)

    guide = schedule.guide
    if (not guide or not getattr(guide, 'user', None)) and effective_ov and getattr(effective_ov, 'guide', None):
        guide = effective_ov.guide

    guide_user = None
    if guide and getattr(guide, 'user', None) and not getattr(guide.user, 'deleted_at', None):
        guide_user = guide.user

    guide_languages = []
    if guide and guide_user and isinstance(getattr(guide, 'languages', None), list):
        guide_languages = [str(lang).strip() for lang in guide.languages if str(lang).strip()]

    guide_stats = guide_review_summary(guide.id) if (guide and guide_user) else None
    guide_rating = None
    guide_reviews = 0
    if guide_stats and (guide_stats.get('total_reviews') or 0) > 0:
        guide_rating = guide_stats.get('avg_rating')
        guide_reviews = int(guide_stats.get('total_reviews') or 0)
    elif guide and guide_user and getattr(guide, 'avg_rating', None) and float(guide.avg_rating) > 0:
        guide_rating = float(guide.avg_rating)

    guide_exp = int(getattr(guide, 'experience_years', 0) or 0) if (guide and guide_user) else 0
    guide_license = str(getattr(guide, 'license_number', '') or '').strip() if (guide and guide_user) else ''
    guide_vendor = (
        str(guide.vendor.brand_name or '').strip()
        if (guide and guide_user and getattr(guide, 'vendor', None))
        else ''
    )

    order = getattr(effective_ov, 'order', None) if effective_ov else None
    shipping = order.shipping_address if (order and isinstance(order.shipping_address, dict)) else {}

    meeting_point = ''
    if shipping.get('pickup_location'):
        meeting_point = str(shipping.get('pickup_location')).strip()
    elif checkpoints:
        meeting_point = str(checkpoints[0].get('name') or '').strip()

    transportation = ''
    for key in ('transportation', 'transport', 'vehicle'):
        if shipping.get(key):
            transportation = str(shipping.get(key)).strip()
            break

    order_code = ''
    if order and getattr(order, 'order_code', None):
        order_code = str(order.order_code).strip()
    elif getattr(schedule, 'schedule_code', None):
        order_code = str(schedule.schedule_code).strip()

    total_booked_guests = sum(int(item.quantity or 1) for item in paid_items)
    if total_booked_guests <= 0:
        total_booked_guests = int(schedule.booked_count or 0)

    return {
        'schedule_id': schedule.id,
        'tour_title': str(tour.title or '').strip(),
        'tour_type': getattr(tour, 'tour_type', '') or '',
        'difficulty_label': _difficulty_label(getattr(tour, 'difficulty_level', '')),
        'duration_hours': float(tour.duration_hours) if getattr(tour, 'duration_hours', None) else None,
        'departure_date': schedule.departure_date,
        'departure_date_str': schedule.departure_date.strftime('%d/%m/%Y'),
        'start_time_str': _short_time(schedule.start_time),
        'end_time_str': _short_time(schedule.end_time),
        'order_code': order_code,
        'booked_guests': total_booked_guests,
        'max_capacity': int(schedule.max_capacity or 0),
        'meeting_point': meeting_point,
        'transportation': transportation,
        'total_distance_km': float(route.total_distance_km) if (route and route.total_distance_km) else None,
        'elevation_gain_m': int(route.elevation_gain_m) if (route and route.elevation_gain_m) else None,
        'checkpoints': [
            {
                'order': cp['order_index'],
                'name': str(cp['name'] or '').strip(),
                'description': str(cp['description'] or '').strip(),
            }
            for cp in checkpoints
            if str(cp.get('name') or '').strip()
        ],
        'guide_user_id': guide_user.id if guide_user else None,
        'guide_name': str(guide_user.name or '').strip() if guide_user else '',
        'guide_phone': str(guide_user.phone or '').strip() if guide_user else '',
        'guide_email': str(guide_user.email or '').strip() if guide_user else '',
        'guide_license': guide_license,
        'guide_languages': guide_languages,
        'guide_experience_years': guide_exp,
        'guide_vendor': guide_vendor,
        'guide_rating': guide_rating,
        'guide_reviews': guide_reviews,
        'special_notes': str(schedule.special_notes or '').strip(),
    }


def _facts_signature(facts):
    payload = {
        'v': WELCOME_FORMAT_VERSION,
        'schedule_id': facts['schedule_id'],
        'tour_title': facts['tour_title'],
        'departure_date': facts['departure_date_str'],
        'start_time': facts['start_time_str'],
        'end_time': facts['end_time_str'],
        'guide_user_id': facts['guide_user_id'],
        'guide_name': facts['guide_name'],
        'guide_phone': facts['guide_phone'],
        'guide_email': facts['guide_email'],
        'guide_license': facts['guide_license'],
        'guide_languages': facts['guide_languages'],
        'guide_experience_years': facts['guide_experience_years'],
        'guide_vendor': facts['guide_vendor'],
        'guide_rating': facts['guide_rating'],
        'guide_reviews': facts['guide_reviews'],
        'meeting_point': facts['meeting_point'],
        'transportation': facts['transportation'],
        'special_notes': facts['special_notes'],
        'checkpoints': [f"{cp['order']}:{cp['name']}" for cp in facts['checkpoints']],
    }
    raw = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()[:24]


def build_welcome_content(facts):
    lines = [
        '1. Thông tin đơn đặt tour',
        f'• Hành trình: {facts["tour_title"]}',
    ]
    if facts['order_code']:
        lines.append(f'• Mã đặt chỗ / lịch: {facts["order_code"]}')
    if facts['difficulty_label']:
        lines.append(f'• Độ khó: {facts["difficulty_label"]}')
    if facts['booked_guests'] > 0:
        cap_part = f'/{facts["max_capacity"]}' if facts['max_capacity'] > 0 else ''
        lines.append(f'• Quy mô đoàn: {facts["booked_guests"]}{cap_part} khách')
    if facts['special_notes']:
        lines.append(f'• Ghi chú: {facts["special_notes"]}')

    if facts['start_time_str'] and facts['end_time_str']:
        departure_line = (
            f'• Khởi hành lúc {facts["start_time_str"]} ngày {facts["departure_date_str"]} '
            f'(giờ Việt Nam) · Dự kiến kết thúc lúc {facts["end_time_str"]}.'
        )
    elif facts['start_time_str']:
        departure_line = (
            f'• Khởi hành lúc {facts["start_time_str"]} ngày {facts["departure_date_str"]} '
            f'(giờ Việt Nam).'
        )
    else:
        departure_line = f'• Ngày khởi hành: {facts["departure_date_str"]} (giờ Việt Nam).'

    lines.extend([
        '',
        '2. Ngày và giờ khởi hành',
        departure_line,
    ])
    if facts['duration_hours']:
        lines.append(f'• Thời lượng dự kiến: {facts["duration_hours"]:g} giờ')

    lines.extend([
        '',
        '3. Điểm tập trung',
        f'• {facts["meeting_point"]}' if facts['meeting_point'] else '• Theo hướng dẫn của đơn vị tổ chức.',
    ])
    if facts['transportation']:
        lines.append(f'• Di chuyển: {facts["transportation"]}')

    lines.extend(['', '4. Lịch trình chi tiết'])
    route_meta = []
    if facts['total_distance_km']:
        route_meta.append(f'Cự ly {facts["total_distance_km"]:g} km')
    if facts['elevation_gain_m']:
        route_meta.append(f'Độ cao tăng {facts["elevation_gain_m"]} m')
    if route_meta:
        lines.append(f'• {" · ".join(route_meta)}')
    if facts['checkpoints']:
        for cp in facts['checkpoints'][:6]:
            lines.append(f'• Trạm {cp["order"]}: {cp["name"]}')
        if len(facts['checkpoints']) > 6:
            lines.append(f'• ... và {len(facts["checkpoints"]) - 6} điểm dừng tiếp theo trên bản đồ lộ trình.')
    else:
        lines.append('• Theo tuyến đã xác nhận trên hệ thống.')

    lines.extend(['', '5. Thông tin hướng dẫn viên'])
    if facts['guide_name']:
        lines.append(f'• Họ tên: {facts["guide_name"]}')
        if facts['guide_phone']:
            lines.append(f'• Số điện thoại: {facts["guide_phone"]}')
        if facts['guide_email']:
            lines.append(f'• Email: {facts["guide_email"]}')
        if facts['guide_license']:
            lines.append(f'• Số thẻ HDV: {facts["guide_license"]}')
        if facts['guide_languages']:
            lines.append(f'• Ngôn ngữ: {", ".join(facts["guide_languages"])}')
        if facts['guide_experience_years'] > 0:
            lines.append(f'• Kinh nghiệm: {facts["guide_experience_years"]} năm')
        if facts['guide_rating'] is not None:
            review_note = f' ({facts["guide_reviews"]} đánh giá)' if facts['guide_reviews'] > 0 else ''
            lines.append(f'• Đánh giá: {facts["guide_rating"]:.1f}/5{review_note}')
        if facts['guide_vendor']:
            lines.append(f'• Đơn vị phụ trách: {facts["guide_vendor"]}')
    else:
        lines.append(f'• {GUIDE_PENDING_TEXT}')

    content = '\n'.join(lines).strip()
    if len(content) > MAX_CHAT_CONTENT_LEN:
        content = content[: MAX_CHAT_CONTENT_LEN - 1].rstrip() + '…'
    return content


def ensure_schedule_welcome_message(schedule, order_vendor=None, allow_past_booking=False):
    """
    Create an idempotent SONTRARELOOP system welcome message for a schedule chat.
    Does not duplicate when re-run or triggered by multiple bookings on the same schedule.
    """
    if not schedule or schedule.status in {'cancelled', 'canceled', 'completed', 'running'}:
        return None
    if not allow_past_booking:
        departure = datetime.combine(schedule.departure_date, schedule.start_time)
        if departure <= timezone.localtime().replace(tzinfo=None):
            return None

    def _matches_existing(existing_msg, sig):
        if not existing_msg:
            return False
        meta = existing_msg.metadata if isinstance(existing_msg.metadata, dict) else {}
        return meta.get('signature') == sig

    with transaction.atomic():
        locked_id = (
            TourSchedules.objects.select_for_update()
            .filter(pk=schedule.id)
            .values_list('id', flat=True)
            .first()
        )
        if not locked_id:
            return None
        locked = (
            TourSchedules.objects.select_related('tour', 'guide__user', 'guide__vendor')
            .filter(pk=locked_id)
            .first()
        )
        if not locked or locked.status in {'cancelled', 'canceled', 'completed', 'running'}:
            return None

        facts = _collect_schedule_facts(locked, order_vendor=order_vendor)
        sig = _facts_signature(facts)

        existing = (
            ScheduleChatMessage.objects.filter(
                schedule_id=locked.id,
                message_type=ScheduleChatMessage.MESSAGE_TYPE_SYSTEM,
            )
            .order_by('-id')
            .first()
        )
        if not existing:
            existing = (
                ScheduleChatMessage.objects.filter(
                    schedule_id=locked.id,
                    is_departure_notice=True,
                )
                .order_by('-id')
                .first()
            )
        if _matches_existing(existing, sig):
            return existing

        content = build_welcome_content(facts)
        new_meta = {
            'format_version': WELCOME_FORMAT_VERSION,
            'signature': sig,
            'system_sender': SYSTEM_SENDER_NAME,
            'system_label': SYSTEM_SENDER_LABEL,
            'guide_assigned': bool(facts['guide_name']),
            'order_code': facts['order_code'],
        }

        # Upgrade an earlier v1 system_message (which had "Lời chào đoàn") in place once.
        existing_meta = existing.metadata if (existing and isinstance(existing.metadata, dict)) else {}
        if (
            existing
            and existing.sender_type == ScheduleChatMessage.SENDER_TYPE_SYSTEM
            and int(existing_meta.get('format_version') or 1) < WELCOME_FORMAT_VERSION
        ):
            existing.content = content
            existing.metadata = new_meta
            existing.save(update_fields=['content', 'metadata'])
            return existing

        if existing and existing.content == content and existing.sender_type == ScheduleChatMessage.SENDER_TYPE_SYSTEM:
            return existing

        return ScheduleChatMessage.objects.create(
            schedule_id=locked.id,
            sender_id=None,
            sender_type=ScheduleChatMessage.SENDER_TYPE_SYSTEM,
            message_type=ScheduleChatMessage.MESSAGE_TYPE_SYSTEM,
            content=content,
            metadata=new_meta,
            is_departure_notice=True,
        )


def trigger_welcome_for_order(order):
    """Ensure welcome messages exist for all paid tour schedules in an order."""
    if not order:
        return
    schedule_items = (
        OrderItems.objects.filter(
            order_vendor__order=order,
            item_type='tour',
            tour_schedule__isnull=False,
        )
        .exclude(order_vendor__status='cancelled')
        .exclude(order_vendor__refund_status='refunded')
        .select_related('tour_schedule__tour', 'tour_schedule__guide__user', 'order_vendor__order')
    )
    seen_schedule_ids = set()
    for item in schedule_items:
        if item.tour_schedule_id in seen_schedule_ids:
            continue
        seen_schedule_ids.add(item.tour_schedule_id)
        try:
            ensure_schedule_welcome_message(
                item.tour_schedule,
                order_vendor=item.order_vendor,
                allow_past_booking=True,
            )
        except Exception:
            logger.exception('Failed to create welcome message for schedule %s', item.tour_schedule_id)
