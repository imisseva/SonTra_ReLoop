from datetime import date, datetime
import logging
from django.utils import timezone
from django.db.models import Q
from apps.tours.models import Tours, TripChatMessages
from apps.tours.models.schedule_chat import ScheduleChatMessage
from apps.tours.services.chat_welcome_service import (
    SYSTEM_SENDER_LABEL,
    SYSTEM_SENDER_NAME,
    build_welcome_content,
    ensure_schedule_welcome_message,
)
from apps.orders.models import OrderVendors, OrderItems
from apps.accounts.models import Users

logger = logging.getLogger(__name__)

ALLOWED_MESSAGE_TYPES = {'text', 'image', 'guide_note', 'bql_alert', 'sos'}
SCHEDULE_RUNNING_STATUSES = {'running', 'in_progress'}
SCHEDULE_UPCOMING_STATUSES = {'open', 'almost_full', 'full', 'ready'}
SCHEDULE_ENDED_STATUSES = {'completed', 'cancelled', 'canceled'}


def _merge_schedule_status(statuses):
    cleaned = [str(status).strip().lower() for status in statuses if status]
    for group in (SCHEDULE_RUNNING_STATUSES, SCHEDULE_UPCOMING_STATUSES, SCHEDULE_ENDED_STATUSES):
        for status in cleaned:
            if status in group:
                return status
    return cleaned[0] if cleaned else ''


def _format_local_time(dt):
    if not dt:
        return ''
    local_dt = timezone.localtime(dt) if timezone.is_aware(dt) else dt
    return local_dt.strftime('%H:%M')


def _sort_timestamp(dt):
    if not dt:
        return 0.0
    aware_dt = timezone.make_aware(dt, timezone.get_current_timezone()) if timezone.is_naive(dt) else dt
    return aware_dt.timestamp()


def _serialize_system_message(msg_id, content, created_at, metadata=None):
    return {
        'id': msg_id,
        'sender_id': None,
        'sender_name': SYSTEM_SENDER_NAME,
        'sender_avatar_url': None,
        'sender_role': 'system',
        'sender_role_label': SYSTEM_SENDER_LABEL,
        'sender_type': ScheduleChatMessage.SENDER_TYPE_SYSTEM,
        'message_type': ScheduleChatMessage.MESSAGE_TYPE_SYSTEM,
        'system_label': SYSTEM_SENDER_LABEL,
        'is_departure_notice': True,
        'metadata': metadata or {},
        'content': content,
        'image_url': None,
        'created_at': created_at.isoformat() if created_at else timezone.now().isoformat(),
        'time_formatted': _format_local_time(created_at),
        'is_me': False,
    }


class TripChatService:
    @staticmethod
    def get_user_role_info(user):
        """
        Phân loại vai trò trong Box Chat 3 Bên:
        - BQL Kiểm Lâm (staff, system_admin)
        - Hướng Dẫn Viên / Đối tác (vendor, vendor_admin)
        - Du Khách (customer, khác)
        """
        if not user:
            return 'customer', 'Du Khách'
        
        role = getattr(user, 'role', '')
        if role in ['staff', 'system_admin']:
            return 'bql', 'BQL Kiểm Lâm'
        elif role in ['vendor', 'vendor_admin']:
            return 'vendor', 'Đơn vị tổ chức'
        elif role == 'guide':
            return 'guide', 'Hướng Dẫn Viên'
        else:
            return 'customer', 'Du Khách'

    @staticmethod
    def _parse_scheduled_date(scheduled_date_str):
        if not scheduled_date_str:
            return None
        try:
            return date.fromisoformat(str(scheduled_date_str).strip())
        except (TypeError, ValueError):
            return None

    @classmethod
    def user_can_access_trip(cls, user, tour_id, scheduled_date_str=None):
        """Kiểm tra quyền tham gia phòng chat chuyến đi của user hiện tại."""
        if not user or not getattr(user, 'is_authenticated', False):
            return False

        sched_date = cls._parse_scheduled_date(scheduled_date_str)
        if not sched_date:
            return False

        role = getattr(user, 'role', '')
        if role in ['staff', 'system_admin']:
            return True
        if role in ['vendor', 'vendor_admin']:
            return Tours.objects.filter(id=tour_id, vendor__user_id=user.id).exists()
        if role == 'guide':
            from ..models.vendor_models import Guides
            vendor_id = Guides.objects.filter(user_id=user.id).values_list('vendor_id', flat=True).first()
            return bool(vendor_id and Tours.objects.filter(id=tour_id, vendor_id=vendor_id).exists())

        return OrderItems.objects.filter(
            tour_id=tour_id,
            order_vendor__order__customer_id=user.id,
            order_vendor__scheduled_date=sched_date,
            order_vendor__status__in=['confirmed', 'completed'],
            order_vendor__order__payment_status='paid',
        ).exists()

    @classmethod
    def get_trip_channels(cls, vendor_id=None, customer_id=None, email=None, search=''):
        """
        Lấy danh sách các chuyến đi có phòng chat (nhóm theo Tour + Ngày khởi hành).
        - Nếu là User / Du Khách (customer_id / email): Chỉ trả về các chuyến trekking
          mà khách hàng đó ĐÃ THANH TOÁN & XÁC NHẬN.
        - Nếu là Vendor: Trả về các chuyến thuộc tour của vendor đó.
        - Nếu là Admin / BQL: Xem được tất cả chuyến đi thực địa.
        """
        trip_map = {}
        today = timezone.localdate()

        # 1. Tìm từ OrderVendors (chỉ các đơn đã thanh toán & xác nhận/hoàn thành)
        base_ov_query = OrderVendors.objects.filter(
            scheduled_date__isnull=False,
            status__in=['confirmed', 'completed'],
            order__payment_status='paid',
        ).select_related('order__customer', 'vendor__user')

        scoped_ov_query = base_ov_query
        if vendor_id:
            scoped_ov_query = scoped_ov_query.filter(vendor_id=vendor_id)
        elif customer_id:
            scoped_ov_query = scoped_ov_query.filter(order__customer_id=customer_id)
        elif email:
            scoped_ov_query = scoped_ov_query.filter(order__customer__email__iexact=email.strip())

        # Nếu lọc theo khách hàng cá nhân, tìm các chuyến (tour_id, scheduled_date) khách đã tham gia
        # rồi đếm đủ toàn bộ thành viên trong các chuyến đó (không chỉ đếm riêng đơn của khách).
        allowed_trip_keys = None
        if customer_id or email:
            scoped_ovs = list(scoped_ov_query)
            allowed_trip_keys = set()
            if scoped_ovs:
                ov_date_map = {ov.id: ov.scheduled_date for ov in scoped_ovs}
                for ov_id, t_id in OrderItems.objects.filter(
                    order_vendor_id__in=ov_date_map.keys(),
                    tour__isnull=False,
                ).values_list('order_vendor_id', 'tour_id'):
                    allowed_trip_keys.add((t_id, ov_date_map[ov_id]))
            if not allowed_trip_keys:
                ov_list = []
            else:
                target_tour_ids = {t_id for t_id, _ in allowed_trip_keys}
                target_dates = {d for _, d in allowed_trip_keys}
                ov_list = list(base_ov_query.filter(
                    scheduled_date__in=target_dates,
                    orderitems__tour_id__in=target_tour_ids,
                ).distinct())
        else:
            ov_list = list(scoped_ov_query)

        items_by_ov = {}
        if ov_list:
            ov_ids = [ov.id for ov in ov_list]
            for it in OrderItems.objects.filter(
                order_vendor_id__in=ov_ids,
                tour__isnull=False,
            ).select_related('tour__vendor__user'):
                items_by_ov.setdefault(it.order_vendor_id, []).append(it)

        for ov in ov_list:
            if ov.order and ov.order.payment_status != 'paid':
                continue
            for it in items_by_ov.get(ov.id, ()):
                tour = it.tour
                key = (tour.id, ov.scheduled_date)
                if allowed_trip_keys is not None and key not in allowed_trip_keys:
                    continue
                if search and search.lower() not in tour.title.lower():
                    continue
                if key not in trip_map:
                    trip_map[key] = {
                        'tour': tour,
                        'date': ov.scheduled_date,
                        'customer_ids': set(),
                        'member_keys': set(),
                        'guest_count': 0,
                        'vendor': ov.vendor,
                        'order_code': ov.order.order_code if ov.order else None,
                        'is_booked': True
                    }
                trip_map[key]['guest_count'] += (it.quantity or 1)
                cust = ov.order.customer if ov.order else None
                if cust and getattr(cust, 'email', None) != 'walkin@sontra.internal':
                    trip_map[key]['customer_ids'].add(cust.id)
                    trip_map[key]['member_keys'].add(('user', cust.id))
                else:
                    trip_map[key]['member_keys'].add(('guest', ov.order.order_code if ov.order else ov.id))

        # 2. Tìm từ TripChatMessages (Chỉ mở rộng thêm nếu không ở chế độ lọc khách hàng cá nhân)
        if not customer_id and not email:
            chat_qs = TripChatMessages.objects.all()
            if vendor_id:
                chat_qs = chat_qs.filter(tour__vendor_id=vendor_id)
            chat_keys = list(chat_qs.values_list('tour_id', 'scheduled_date').distinct())
            missing_tour_ids = {
                tour_id for tour_id, sched_date in chat_keys
                if (tour_id, sched_date) not in trip_map
            }
            tours_by_id = (
                {
                    t.id: t
                    for t in Tours.objects.filter(id__in=missing_tour_ids).select_related('vendor__user')
                }
                if missing_tour_ids else {}
            )
            for tour_id, sched_date in chat_keys:
                key = (tour_id, sched_date)
                if key not in trip_map:
                    tour = tours_by_id.get(tour_id)
                    if not tour:
                        continue
                    if search and search.lower() not in tour.title.lower():
                        continue
                    trip_map[key] = {
                        'tour': tour,
                        'date': sched_date,
                        'customer_ids': set(),
                        'member_keys': set(),
                        'guest_count': 0,
                        'vendor': tour.vendor,
                        'order_code': None,
                        'is_booked': False
                    }

        from apps.tours.models import TourSchedules
        tour_ids = [t_id for (t_id, _) in trip_map.keys()]
        sched_dates = [d for (_, d) in trip_map.keys()]
        schedule_guide_map = {}
        schedule_statuses_by_key = {}
        schedule_ids_by_key = {}
        sched_key_by_id = {}
        last_msg_map = {}
        last_sys_msg_map = {}
        if tour_ids and sched_dates:
            for sched in TourSchedules.objects.filter(
                tour_id__in=tour_ids,
                departure_date__in=sched_dates,
            ).select_related('guide__user'):
                key = (sched.tour_id, sched.departure_date)
                schedule_ids_by_key.setdefault(key, []).append(sched.id)
                sched_key_by_id[sched.id] = key
                schedule_statuses_by_key.setdefault(key, []).append(sched.status)
                if sched.guide and sched.guide.user and key not in schedule_guide_map:
                    schedule_guide_map[key] = sched.guide

            all_schedule_ids = list(sched_key_by_id.keys())
            if all_schedule_ids:
                for sm in ScheduleChatMessage.objects.filter(
                    schedule_id__in=all_schedule_ids,
                ).filter(
                    Q(message_type=ScheduleChatMessage.MESSAGE_TYPE_SYSTEM)
                    | Q(sender_type=ScheduleChatMessage.SENDER_TYPE_SYSTEM)
                    | Q(is_departure_notice=True)
                ).order_by('-created_at', '-id'):
                    msg_key = sched_key_by_id.get(sm.schedule_id)
                    if msg_key and msg_key not in last_sys_msg_map:
                        last_sys_msg_map[msg_key] = sm

            for msg in TripChatMessages.objects.filter(
                tour_id__in=tour_ids,
                scheduled_date__in=sched_dates,
            ).select_related('sender').order_by('-created_at', '-id'):
                msg_key = (msg.tour_id, msg.scheduled_date)
                if msg_key not in last_msg_map:
                    last_msg_map[msg_key] = msg

        trips = []
        for (t_id, sched_date), info in trip_map.items():
            tour = info['tour']
            last_msg = last_msg_map.get((tour.id, sched_date))
            last_sys_msg = last_sys_msg_map.get((tour.id, sched_date))

            last_msg_data = None
            use_sys = bool(
                last_sys_msg
                and (
                    last_msg is None
                    or _sort_timestamp(last_sys_msg.created_at) > _sort_timestamp(last_msg.created_at)
                )
            )
            if use_sys:
                last_msg_data = {
                    'content': last_sys_msg.content,
                    'sender_name': SYSTEM_SENDER_NAME,
                    'sender_role': 'system',
                    'sender_role_label': SYSTEM_SENDER_LABEL,
                    'time_formatted': _format_local_time(last_sys_msg.created_at),
                    'message_type': ScheduleChatMessage.MESSAGE_TYPE_SYSTEM,
                }
            elif last_msg:
                role_key, role_label = cls.get_user_role_info(last_msg.sender)
                last_msg_data = {
                    'content': last_msg.content,
                    'sender_name': last_msg.sender.name if last_msg.sender else 'Thành viên',
                    'sender_role': role_key,
                    'sender_role_label': role_label,
                    'time_formatted': _format_local_time(last_msg.created_at),
                    'message_type': last_msg.message_type
                }

            guide_obj = schedule_guide_map.get((tour.id, sched_date))
            guide_user = guide_obj.user if guide_obj else (
                tour.vendor.user if (tour.vendor and tour.vendor.user) else None
            )
            guide_name = (
                guide_user.name
                if guide_user
                else (tour.vendor.brand_name if tour.vendor else 'HDV Trưởng Đoàn')
            )
            guide_phone = (
                (getattr(guide_user, 'phone', None) if guide_user else None)
                or (tour.vendor.phone if tour.vendor else None)
            )

            is_today = (sched_date == today)
            trips.append({
                'trip_id': f"{tour.id}_{sched_date}",
                'tour_id': tour.id,
                'tour_title': tour.title,
                'cover_image_url': tour.cover_image_url or (tour.images[0] if tour.images else None),
                'scheduled_date': sched_date.strftime('%Y-%m-%d'),
                'date_formatted': sched_date.strftime('%d/%m/%Y'),
                'scheduled_date_formatted': sched_date.strftime('%d/%m/%Y'),
                'difficulty_level': tour.difficulty_level or 'moderate',
                'total_guests': info.get('guest_count', 0),
                'participants_count': len(info.get('member_keys', set())) + 2,  # Khách trong phòng + 1 HDV + 1 Kiểm lâm trực ban
                'guide_name': guide_name,
                'guide_phone': guide_phone,
                'is_assigned_guide': bool(guide_obj),
                'last_message': last_msg_data,
                'is_today': is_today,
                'tour_status': tour.status or '',
                'schedule_status': _merge_schedule_status(
                    schedule_statuses_by_key.get((tour.id, sched_date), [])
                ),
                'order_code': info.get('order_code'),
                'is_booked': info.get('is_booked', True),
                'ticket_status': 'confirmed'
            })

        # Sắp xếp: Chuyến hôm nay lên đầu, sau đó theo ngày gần nhất
        trips.sort(key=lambda x: (not x['is_today'], abs((date.fromisoformat(x['scheduled_date']) - today).days)))
        return trips

    @classmethod
    def get_trip_messages(cls, tour_id, scheduled_date_str, current_user_id=None):
        """
        Lấy toàn bộ tin nhắn & thông tin phòng chat của chuyến đi
        """
        sched_date = cls._parse_scheduled_date(scheduled_date_str)
        if not sched_date:
            raise ValueError("Tham số ngày khởi hành không hợp lệ (định dạng YYYY-MM-DD).")

        tour = Tours.objects.select_related('vendor__user', 'routes').filter(id=tour_id).first()
        if not tour:
            return None

        # Lấy danh sách thành viên đoàn thực địa
        # 1. Ban Quản Lý Sơn Trà & Kiểm Lâm
        bql_rep = Users.objects.filter(role__in=['staff', 'system_admin']).first()
        bql_info = {
            'name': bql_rep.name if bql_rep else 'Ban Quản Lý & Kiểm Lâm Sơn Trà',
            'role_label': 'Trực Ban Kiểm Lâm',
            'hotline': '0236.3.844.567',
            'sos_hotline': '114 / 0905.123.456'
        }

        # 2. Hướng dẫn viên phụ trách (ưu tiên HDV được phân công trên TourSchedules hoặc OrderVendors)
        from apps.tours.models import TourSchedules
        schedules = list(
            TourSchedules.objects.filter(tour=tour, departure_date=sched_date)
            .select_related('guide__user', 'guide__vendor')
            .order_by('-guide_id', 'id')
        )
        assigned_schedule = schedules[0] if schedules else None
        schedule_status = _merge_schedule_status([sched.status for sched in schedules])
        guide_obj = assigned_schedule.guide if (assigned_schedule and assigned_schedule.guide) else None
        if not guide_obj:
            assigned_ov = (
                OrderVendors.objects.filter(
                    scheduled_date=sched_date,
                    orderitems__tour=tour,
                    guide__isnull=False,
                )
                .select_related('guide__user')
                .first()
            )
            if assigned_ov and assigned_ov.guide:
                guide_obj = assigned_ov.guide

        guide_user = (
            guide_obj.user
            if (guide_obj and getattr(guide_obj, 'user', None))
            else (tour.vendor.user if (tour.vendor and tour.vendor.user) else None)
        )
        guide_languages = []
        if guide_obj and isinstance(guide_obj.languages, list):
            guide_languages = [str(lang).strip() for lang in guide_obj.languages if str(lang).strip()]

        from apps.tours.services.review_helpers import guide_review_summary
        guide_stats = guide_review_summary(guide_obj.id) if guide_obj else None

        guide_info = {
            'id': guide_obj.id if guide_obj else None,
            'user_id': guide_user.id if guide_user else None,
            'name': (
                guide_user.name
                if guide_user
                else (tour.vendor.brand_name if tour.vendor else 'HDV Trưởng Đoàn')
            ),
            'role_label': 'Hướng Dẫn Viên Phụ Trách' if guide_obj else 'Điều Hành Đơn Vị',
            'is_assigned_guide': bool(guide_obj),
            'avatar_url': getattr(guide_user, 'avatar_url', None) if guide_user else None,
            'phone': (
                (getattr(guide_user, 'phone', None) if guide_user else None)
                or (tour.vendor.phone if tour.vendor else None)
                or 'Đang cập nhật'
            ),
            'email': (
                (getattr(guide_user, 'email', None) if guide_user else None)
                or (tour.vendor.email if tour.vendor else None)
            ),
            'license_number': guide_obj.license_number if guide_obj else None,
            'languages': guide_languages,
            'experience_years': int(guide_obj.experience_years or 0) if guide_obj else None,
            'avg_rating': guide_stats['avg_rating'] if guide_stats else None,
            'total_reviews': guide_stats['total_reviews'] if guide_stats else 0,
            'top_tags': guide_stats['top_tags'] if guide_stats else [],
            'brand': tour.vendor.brand_name if tour.vendor else 'Sơn Trà ReLoop Partner',
        }
        time_slot = (
            f"{str(assigned_schedule.start_time)[:5]} - {str(assigned_schedule.end_time)[:5]}"
            if (assigned_schedule and assigned_schedule.start_time and assigned_schedule.end_time)
            else None
        )

        # 3. Danh sách du khách tham gia hôm đó (chỉ lấy đơn đã thanh toán & đã xác nhận)
        customers = []
        customer_index_by_key = {}
        matching_items = list(
            OrderItems.objects.filter(
                tour_id=tour.id,
                order_vendor__scheduled_date=sched_date,
                order_vendor__status__in=['confirmed', 'completed'],
                order_vendor__order__payment_status='paid',
            )
            .select_related('order_vendor__order__customer')
            .order_by('id')
        )
        items_by_ov = {}
        ov_by_id = {}
        for it in matching_items:
            ov = it.order_vendor
            ov_by_id[ov.id] = ov
            items_by_ov.setdefault(ov.id, []).append(it)

        seen_order_keys = set()
        for ov_id, ov_items in items_by_ov.items():
            ov = ov_by_id[ov_id]
            cust = ov.order.customer if (ov.order and ov.order.customer) else None
            is_walkin = not cust or getattr(cust, 'email', None) == 'walkin@sontra.internal'
            shipping = ov.order.shipping_address if (ov.order and isinstance(ov.order.shipping_address, dict)) else {}
            if not is_walkin:
                display_name = cust.name
            else:
                display_name = shipping.get('customer_name') or (cust.name if cust else None)
            if not display_name:
                continue
            order_code = ov.order.order_code if ov.order else None
            order_dedup_key = (cust.id if cust else None, order_code or ov.id)
            if order_dedup_key in seen_order_keys:
                continue
            seen_order_keys.add(order_dedup_key)

            guest_qty = sum((it.quantity or 1) for it in ov_items)
            member_key = ('user', cust.id) if not is_walkin else ('guest', order_code or ov.id)
            if member_key in customer_index_by_key:
                existing = customers[customer_index_by_key[member_key]]
                existing['guests_count'] += guest_qty
                continue

            customer_index_by_key[member_key] = len(customers)
            customers.append({
                'id': f"{cust.id if cust else 'guest'}_{order_code or ov.id}",
                'customer_id': cust.id if not is_walkin else None,
                'name': display_name,
                'avatar_url': getattr(cust, 'avatar_url', None) if not is_walkin else None,
                'fitness_level': getattr(cust, 'fitness_level', None) if not is_walkin else None,
                'total_eco_points': int(getattr(cust, 'total_eco_points', 0) or 0) if not is_walkin else 0,
                'joined_at': cust.created_at.strftime('%m/%Y') if (not is_walkin and getattr(cust, 'created_at', None)) else None,
                'order_code': order_code,
                'guests_count': guest_qty,
                'checkin_status': 'Đã xác nhận' if ov.status == 'confirmed' else 'Hoàn thành',
                'role_label': 'Du Khách'
            })

        diff_labels = {
            'easy': 'Dễ',
            'moderate': 'Trung bình',
            'challenging': 'Thử thách',
            'expert': 'Chuyên gia',
        }
        checkpoints = []
        meeting_point = None
        route = getattr(tour, 'routes', None)
        if route is not None:
            from apps.tours.models import Checkpoints
            checkpoints = list(
                Checkpoints.objects.filter(route=route)
                .order_by('order_index', 'id')
                .values('order_index', 'name', 'description')
            )
            if checkpoints:
                meeting_point = checkpoints[0].get('name')

        # Đồng bộ / tạo idempotent tin nhắn hệ thống SONTRARELOOP từ ScheduleChatMessage
        first_paid_ov = matching_items[0].order_vendor if matching_items else None
        system_entries = []
        if schedules:
            if matching_items:
                matched_schedule_ids = {
                    it.tour_schedule_id for it in matching_items if it.tour_schedule_id
                }
                if matched_schedule_ids:
                    target_schedules = [s for s in schedules if s.id in matched_schedule_ids]
                    ensure_order_vendor = None
                else:
                    target_schedules = [assigned_schedule]
                    ensure_order_vendor = first_paid_ov
                for sched in target_schedules:
                    try:
                        ensure_schedule_welcome_message(sched, order_vendor=ensure_order_vendor)
                    except Exception:
                        logger.exception(
                            'Failed to ensure welcome message for schedule %s', sched.id
                        )

            sys_qs = ScheduleChatMessage.objects.filter(
                schedule_id__in=[s.id for s in schedules],
            ).filter(
                Q(message_type=ScheduleChatMessage.MESSAGE_TYPE_SYSTEM)
                | Q(sender_type=ScheduleChatMessage.SENDER_TYPE_SYSTEM)
                | Q(is_departure_notice=True)
            ).order_by('-id')
            seen_sys_schedules = set()
            for sm in sys_qs:
                if sm.schedule_id in seen_sys_schedules:
                    continue
                seen_sys_schedules.add(sm.schedule_id)
                system_entries.append((
                    _sort_timestamp(sm.created_at),
                    0,
                    sm.id,
                    _serialize_system_message(
                        msg_id=f'system-{sm.id}',
                        content=sm.content,
                        created_at=sm.created_at,
                        metadata=sm.metadata,
                    ),
                ))
        elif matching_items:
            try:
                order = getattr(first_paid_ov, 'order', None) if first_paid_ov else None
                shipping = (
                    order.shipping_address
                    if (order and isinstance(order.shipping_address, dict))
                    else {}
                )
                fallback_meeting = (
                    str(shipping.get('pickup_location')).strip()
                    if shipping.get('pickup_location')
                    else (str(meeting_point or '').strip())
                )
                transportation = ''
                for key in ('transportation', 'transport', 'vehicle'):
                    if shipping.get(key):
                        transportation = str(shipping.get(key)).strip()
                        break
                total_guests_val = sum(c.get('guests_count', 1) for c in customers)
                has_assigned_guide = bool(guide_obj and getattr(guide_obj, 'user', None))
                fallback_facts = {
                    'tour_title': str(tour.title or '').strip(),
                    'order_code': str(getattr(order, 'order_code', '') or '').strip(),
                    'difficulty_label': diff_labels.get(getattr(tour, 'difficulty_level', '') or '', ''),
                    'booked_guests': total_guests_val,
                    'max_capacity': 0,
                    'special_notes': '',
                    'start_time_str': '',
                    'end_time_str': '',
                    'departure_date_str': sched_date.strftime('%d/%m/%Y'),
                    'duration_hours': float(tour.duration_hours) if getattr(tour, 'duration_hours', None) else None,
                    'meeting_point': fallback_meeting,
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
                    'guide_name': guide_info['name'] if has_assigned_guide else '',
                    'guide_phone': guide_info['phone'] if (has_assigned_guide and guide_info['phone'] != 'Đang cập nhật') else '',
                    'guide_email': str(guide_info.get('email') or '').strip() if has_assigned_guide else '',
                    'guide_license': str(guide_info.get('license_number') or '').strip() if has_assigned_guide else '',
                    'guide_languages': guide_info.get('languages') or [] if has_assigned_guide else [],
                    'guide_experience_years': int(guide_info.get('experience_years') or 0) if has_assigned_guide else 0,
                    'guide_rating': guide_info.get('avg_rating') if has_assigned_guide else None,
                    'guide_reviews': int(guide_info.get('total_reviews') or 0) if has_assigned_guide else 0,
                    'guide_vendor': str(guide_info.get('brand') or '').strip() if has_assigned_guide else '',
                }
                fallback_content = build_welcome_content(fallback_facts)
                created_candidates = [
                    it.order_vendor.created_at
                    for it in matching_items
                    if getattr(it.order_vendor, 'created_at', None) is not None
                ]
                fallback_created_at = min(created_candidates) if created_candidates else timezone.now()
                system_entries.append((
                    _sort_timestamp(fallback_created_at),
                    0,
                    0,
                    _serialize_system_message(
                        msg_id=f'system-fallback-{tour.id}-{sched_date.isoformat()}',
                        content=fallback_content,
                        created_at=fallback_created_at,
                        metadata={
                            'system_sender': SYSTEM_SENDER_NAME,
                            'system_label': SYSTEM_SENDER_LABEL,
                            'guide_assigned': has_assigned_guide,
                            'order_code': fallback_facts['order_code'],
                            'fallback': True,
                        },
                    ),
                ))
            except Exception:
                logger.exception(
                    'Failed to build fallback welcome message for tour=%s date=%s',
                    tour.id,
                    sched_date,
                )

        # Lấy danh sách tin nhắn
        messages_qs = TripChatMessages.objects.filter(
            tour=tour,
            scheduled_date=sched_date
        ).select_related('sender').order_by('created_at', 'id')

        message_entries = list(system_entries)
        for m in messages_qs:
            role_key, role_label = cls.get_user_role_info(m.sender)
            is_me = (current_user_id and m.sender_id == current_user_id)
            message_entries.append((
                _sort_timestamp(m.created_at),
                1,
                m.id,
                {
                    'id': m.id,
                    'sender_id': m.sender_id,
                    'sender_name': m.sender.name if m.sender else 'Thành viên',
                    'sender_avatar_url': getattr(m.sender, 'avatar_url', None) if m.sender else None,
                    'sender_role': role_key,
                    'sender_role_label': role_label,
                    'content': m.content,
                    'message_type': m.message_type,
                    'image_url': m.image_url,
                    'created_at': m.created_at.isoformat(),
                    'time_formatted': _format_local_time(m.created_at),
                    'is_me': is_me
                },
            ))

        message_entries.sort(key=lambda entry: (entry[0], entry[1], entry[2]))
        message_list = [entry[3] for entry in message_entries]

        tour_type_labels = {
            'individual': 'Cá nhân',
            'family': 'Gia đình',
            'corporate': 'Doanh nghiệp',
        }

        return {
            'trip': {
                'tour_id': tour.id,
                'tour_title': tour.title,
                'cover_image_url': tour.cover_image_url or (tour.images[0] if tour.images else None),
                'scheduled_date': sched_date.strftime('%Y-%m-%d'),
                'date_formatted': sched_date.strftime('%d/%m/%Y'),
                'time_slot': time_slot,
                'difficulty_level': tour.difficulty_level,
                'difficulty_label': diff_labels.get(tour.difficulty_level, 'Trung bình'),
                'tour_type': getattr(tour, 'tour_type', 'individual') or 'individual',
                'tour_type_label': tour_type_labels.get(getattr(tour, 'tour_type', 'individual'), 'Cá nhân'),
                'tour_status': tour.status or '',
                'schedule_status': schedule_status,
                'vendor_id': tour.vendor.id if tour.vendor else None,
                'vendor_name': tour.vendor.brand_name if tour.vendor else 'Đơn vị tổ chức',
                'vendor_phone': tour.vendor.phone if tour.vendor else None,
                'vendor': {
                    'id': tour.vendor.id,
                    'user_id': tour.vendor.user_id,
                    'brand_name': tour.vendor.brand_name,
                    'owner_name': tour.vendor.user.name if getattr(tour.vendor, 'user', None) else None,
                    'logo_url': tour.vendor.logo_url,
                    'vendor_type': tour.vendor.vendor_type,
                    'phone': tour.vendor.phone,
                    'email': tour.vendor.email,
                    'avg_rating': float(tour.vendor.avg_rating or 0),
                    'total_reviews': int(tour.vendor.total_reviews or 0),
                    'business_license_code': tour.vendor.business_license_code,
                    'is_verified': tour.vendor.status == 'approved',
                    'joined_at': tour.vendor.created_at.strftime('%m/%Y') if getattr(tour.vendor, 'created_at', None) else None,
                    'total_tours': Tours.objects.filter(
                        vendor=tour.vendor,
                        status='approved',
                        deleted_at__isnull=True,
                    ).count(),
                } if tour.vendor else None,
                'meeting_point': meeting_point,
                'bql': bql_info,
                'guide': guide_info,
                'customers': customers,
                'total_guests': sum(c.get('guests_count', 1) for c in customers),
                'total_members': len(customers) + 2
            },
            'messages': message_list
        }

    @classmethod
    def send_message(cls, tour_id, scheduled_date_str, content, message_type='text', image_url=None, sender_id=None):
        """
        Gửi tin nhắn mới vào phòng chat chuyến đi
        """
        tour = Tours.objects.filter(id=tour_id).first()
        if not tour:
            raise ValueError(f"Không tìm thấy Tour #{tour_id}")

        sched_date = cls._parse_scheduled_date(scheduled_date_str)
        if not sched_date:
            raise ValueError("Tham số ngày khởi hành không hợp lệ (định dạng YYYY-MM-DD).")

        # Xác định người gửi
        sender = Users.objects.filter(id=sender_id).first() if sender_id else None
        if not sender:
            raise ValueError("Không xác định được tài khoản người gửi hợp lệ.")

        safe_message_type = message_type if message_type in ALLOWED_MESSAGE_TYPES else 'text'
        new_msg = TripChatMessages.objects.create(
            tour=tour,
            scheduled_date=sched_date,
            sender=sender,
            message_type=safe_message_type,
            content=content.strip(),
            image_url=image_url or None,
            created_at=timezone.now()
        )

        role_key, role_label = cls.get_user_role_info(new_msg.sender)
        return {
            'id': new_msg.id,
            'sender_id': new_msg.sender_id,
            'sender_name': new_msg.sender.name if new_msg.sender else 'Thành viên',
            'sender_role': role_key,
            'sender_role_label': role_label,
            'content': new_msg.content,
            'message_type': new_msg.message_type,
            'image_url': new_msg.image_url,
            'created_at': new_msg.created_at.isoformat(),
            'time_formatted': _format_local_time(new_msg.created_at),
            'is_me': True
        }
