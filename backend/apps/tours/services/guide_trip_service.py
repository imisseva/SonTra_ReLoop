import datetime
from django.db import transaction
from django.utils import timezone
from django.db.models import Count, OuterRef, Q, Subquery
from apps.orders.models.order_models import OrderItems, OrderVendors
from apps.vendors.models.vendor_models import Guides
from ..models.field_event import TripFieldEvent

from ..models.tour_models import (
    Checkpoints,
    TourAttendanceLogs,
    TourParticipants,
    TourSchedules,
)


class GuideTripService:
    @staticmethod
    def paid_guest_counts(schedule_ids):
        from django.db.models import Sum
        from apps.orders.models import OrderItems
        rows = OrderItems.objects.filter(
            tour_schedule_id__in=schedule_ids, item_type='tour',
            order_vendor__order__payment_status='paid',
        ).exclude(order_vendor__status__in=('cancelled', 'waiting_payment')).exclude(
            order_vendor__refund_status='refunded',
        ).values('tour_schedule_id').annotate(total=Sum('quantity'))
        return {row['tour_schedule_id']: row['total'] or 0 for row in rows}

    @staticmethod
    def _departure_window_status(schedule, now=None):
        """Return 'too_early' if schedule hasn't reached its departure day/window."""
        dep_date = getattr(schedule, 'departure_date', None)
        if not isinstance(dep_date, datetime.date):
            return None
        local_now = timezone.localtime(now) if now else timezone.localtime()
        start_time = getattr(schedule, 'start_time', None)
        if not isinstance(start_time, datetime.time):
            start_time = datetime.time(6, 0)
        dep_dt = datetime.datetime.combine(dep_date, start_time)
        if timezone.is_aware(local_now):
            dep_dt = timezone.make_aware(dep_dt, timezone.get_current_timezone())
        if local_now.date() < dep_date or local_now < (dep_dt - datetime.timedelta(hours=2)):
            return 'too_early_to_start'
        if local_now < dep_dt:
            return 'before_departure'
        return None
    @staticmethod
    def confirmed_participants():
        # Refunds belong to refund_status, not the vendor_order_status enum.
        return TourParticipants.objects.filter(
            order_item__order_vendor__order__payment_status='paid',
        ).exclude(
            order_item__order_vendor__status='cancelled',
        ).exclude(
            order_item__order_vendor__refund_status='refunded',
        ).select_related('order_item__order_vendor__order')

    @staticmethod
    def visible_schedules(queryset):
        now = timezone.localtime()
        return queryset.exclude(status__in=('completed', 'cancelled', 'canceled')).filter(
            Q(status__in=('in_progress', 'running'))
            | Q(departure_date__gt=now.date())
            | Q(departure_date=now.date(), end_time__gt=now.time())
        )

    @staticmethod
    def assigned_schedules(user_id):
        return GuideTripService.visible_schedules(
            TourSchedules.objects.filter(guide__user_id=user_id)
        ).select_related('tour', 'guide')

    @staticmethod
    def latest_attendance_log(participant):
        prefetched = getattr(participant, '_prefetched_objects_cache', None)
        if isinstance(prefetched, dict) and 'attendance_logs' in prefetched:
            return next(iter(prefetched['attendance_logs']), None)
        return participant.attendance_logs.first()

    @staticmethod
    def get_assigned_schedule(user_id, schedule_id):
        return TourSchedules.objects.filter(
            id=schedule_id,
            guide__user_id=user_id,
        ).select_related('tour', 'guide').first()

    @staticmethod
    def get_vendor_schedule(vendor_id, schedule_id):
        qs = TourSchedules.objects.filter(id=schedule_id)
        if vendor_id is not None:
            qs = qs.filter(tour__vendor_id=vendor_id)
        return qs.select_related('tour__routes', 'tour__vendor', 'guide__user').prefetch_related(
            'tour__routes__checkpoints',
        ).first()

    @staticmethod
    def resolve_vendor_attendance_guide(schedule, guide_id=None):
        """Resolve an active guide for attendance logging on a vendor's schedule."""
        if schedule.guide_id and getattr(schedule, 'guide', None):
            return schedule.guide
        qs = Guides.objects.filter(
            vendor_id=schedule.tour.vendor_id,
            user__role='guide',
            user__status='active',
            user__deleted_at__isnull=True,
        ).select_related('user').order_by('id')
        if guide_id not in (None, ''):
            try:
                guide = qs.filter(id=int(guide_id)).first()
            except (TypeError, ValueError):
                guide = None
            if not guide:
                raise ValueError('Hướng dẫn viên đại diện được chọn không hợp lệ.')
            return guide
        guide = qs.first()
        if not guide:
            raise ValueError(
                'Chuyến chưa có hướng dẫn viên được gán và đơn vị chưa có hướng dẫn viên đang hoạt động để ghi nhận điểm danh.'
            )
        return guide

    @classmethod
    @transaction.atomic
    def ensure_schedule_participants(cls, schedule):
        """Backfill missing TourParticipants rows for paid bookings that predate participant rows."""
        paid_items = (
            OrderItems.objects.filter(
                tour_schedule=schedule,
                item_type='tour',
                order_vendor__order__payment_status='paid',
            )
            .exclude(order_vendor__status='cancelled')
            .exclude(order_vendor__refund_status='refunded')
            .select_related('order_vendor__order__customer')
            .order_by('id')
        )
        existing_by_item = {}
        for item_id, participant_no in TourParticipants.objects.filter(
            tour_schedule=schedule,
        ).values_list('order_item_id', 'participant_no'):
            existing_by_item.setdefault(item_id, set()).add(participant_no)

        to_create = []
        for item in paid_items:
            qty = max(1, int(item.quantity or 1))
            existing_nos = existing_by_item.get(item.id, set())
            if len(existing_nos) >= qty:
                continue
            order = item.order_vendor.order
            shipping = getattr(order, 'shipping_address', None) or {}
            c_name = shipping.get('customer_name') if isinstance(shipping, dict) else None
            c_phone = shipping.get('customer_phone') if isinstance(shipping, dict) else None
            if not c_name and getattr(order, 'customer', None):
                c_name = order.customer.name
            if not c_phone and getattr(order, 'customer', None):
                c_phone = order.customer.phone
            for participant_no in range(1, qty + 1):
                if participant_no in existing_nos:
                    continue
                to_create.append(TourParticipants(
                    tour_schedule=schedule,
                    order_item=item,
                    participant_no=participant_no,
                    full_name=c_name.strip() if (participant_no == 1 and isinstance(c_name, str) and c_name.strip()) else None,
                    phone=c_phone.strip() if (participant_no == 1 and isinstance(c_phone, str) and c_phone.strip()) else None,
                ))
        if to_create:
            TourParticipants.objects.bulk_create(to_create, ignore_conflicts=True)

    @classmethod
    def get_participants(cls, schedule):
        return cls.confirmed_participants().filter(
            tour_schedule=schedule,
        ).prefetch_related('attendance_logs').order_by('order_item_id', 'participant_no', 'id')

    @classmethod
    def attendance_summaries(cls, schedule_ids):
        latest_departure = TourAttendanceLogs.objects.filter(
            participant_id=OuterRef('pk'), attendance_stage='departure',
        ).order_by('-confirmed_at', '-id').values('participant_status')[:1]
        counts = cls.confirmed_participants().filter(
            tour_schedule_id__in=schedule_ids,
        ).annotate(departure_status=Subquery(latest_departure)).order_by().values(
            'tour_schedule_id',
        ).annotate(
            participant_count=Count('pk'),
            present_count=Count('pk', filter=Q(departure_status__in=('present', 'late'))),
        )
        return {
            row['tour_schedule_id']: {
                'participant_count': row['participant_count'], 'present_count': row['present_count'],
            }
            for row in counts
        }

    @classmethod
    @transaction.atomic
    def update_participant(cls, schedule, participant_id, data, *, check_guide_match=True):
        current = TourSchedules.objects.select_for_update().get(id=schedule.id)
        if (check_guide_match and current.guide_id != schedule.guide_id) or current.status in {'completed', 'cancelled', 'canceled'}:
            raise ValueError('Phân công hoặc trạng thái chuyến đã thay đổi. Vui lòng tải lại.')
        participant = cls.get_participants(schedule).filter(
            id=participant_id,
            tour_schedule=schedule,
        ).first()
        if not participant:
            return None
        for field, value in data.items():
            setattr(participant, field, value)
        participant.save(update_fields=[*data.keys(), 'updated_at'])
        return participant

    @staticmethod
    @transaction.atomic
    def record_attendance(schedule, guide, data, *, require_assigned_guide=True, actor_user_id=None):
        schedule = TourSchedules.objects.select_for_update().get(id=schedule.id)
        if require_assigned_guide and schedule.guide_id != guide.id:
            raise ValueError('Bạn không còn được phân công chuyến này.')
        receipt_user_id = actor_user_id if actor_user_id is not None else guide.user_id
        request_id = data.get('request_id')
        if request_id:
            receipt = TripFieldEvent.objects.filter(request_id=request_id).first()
            if receipt:
                if receipt.user_id != receipt_user_id or receipt.schedule_id != schedule.id or receipt.kind != 'attendance' or receipt.participant_id != data['participant_id']:
                    raise ValueError('Mã thao tác không hợp lệ.')
                return TourAttendanceLogs.objects.get(id=receipt.payload['log_id'])
        if schedule.status in {'completed', 'cancelled', 'canceled'}:
            raise ValueError('Chuyến đã kết thúc hoặc hủy.')
        stage = data['attendance_stage']
        if stage == 'departure' and GuideTripService._departure_window_status(schedule) == 'too_early_to_start':
            raise ValueError('Chưa đến thời gian khởi hành để điểm danh xuất phát (chỉ mở trong ngày đi, tối đa 2 giờ trước giờ xuất phát).')
        if stage == 'departure' and schedule.status == 'in_progress':
            raise ValueError('Chuyến đã xuất phát; hãy dùng điểm danh checkpoint hoặc khi về.')
        if stage != 'departure' and schedule.status != 'in_progress':
            raise ValueError('Chuyến chưa bắt đầu.')
        participant = GuideTripService.get_participants(schedule).filter(
            id=data['participant_id'],
            tour_schedule=schedule,
        ).first()
        if not participant:
            raise ValueError('Không tìm thấy thành viên trong chuyến này.')

        if stage != 'departure':
            departure = participant.attendance_logs.filter(attendance_stage='departure').first()
            if not departure or departure.participant_status not in {'present', 'late'}:
                raise ValueError('Thành viên chưa được xác nhận tham gia lúc xuất phát.')
            latest = participant.attendance_logs.first()
            if stage == 'checkpoint' and latest and latest.attendance_stage == 'return' and latest.participant_status in {'returned', 'early_return'}:
                raise ValueError('Thành viên đã được xác nhận về hoặc bàn giao.')

        checkpoint = None
        checkpoint_id = data.get('checkpoint_id')
        if checkpoint_id:
            checkpoint = Checkpoints.objects.filter(
                id=checkpoint_id,
                route__tour_id=schedule.tour_id,
            ).first()
            if not checkpoint:
                raise ValueError('Checkpoint không thuộc tuyến của chuyến này.')

        log = TourAttendanceLogs.objects.create(
            participant=participant,
            checkpoint=checkpoint,
            attendance_stage=data['attendance_stage'],
            participant_status=data['participant_status'],
            confirmed_by_guide=guide,
            confirmed_at=timezone.now(),
            note=data.get('note'),
        )
        if request_id:
            TripFieldEvent.objects.create(schedule_id=schedule.id, user_id=receipt_user_id,
                participant_id=participant.id, request_id=request_id, kind='attendance', payload={'log_id': log.id})
        return log

    @classmethod
    def _start_trip_locked(cls, schedule):
        if not schedule:
            return None, 'not_found'
        if schedule.status in {'cancelled', 'canceled', 'completed'}:
            return schedule, 'invalid_status'
        if schedule.actual_started_at:
            return schedule, 'already_started'
        if cls._departure_window_status(schedule) == 'too_early_to_start':
            return schedule, 'too_early'

        people = list(cls.get_participants(schedule))
        first_logs = [cls.latest_attendance_log(p) for p in people]
        if not people or any(log is None for log in first_logs):
            return schedule, 'incomplete_attendance'
        if not any(log.participant_status in {'present', 'late'} for log in first_logs):
            return schedule, 'incomplete_attendance'

        schedule.status = 'in_progress'
        schedule.actual_started_at = timezone.now()
        schedule.save(update_fields=['status', 'actual_started_at', 'updated_at'])
        return schedule, 'started'

    @classmethod
    def start_trip(cls, user_id, schedule_id):
        with transaction.atomic():
            schedule = TourSchedules.objects.select_for_update().filter(
                id=schedule_id,
                guide__user_id=user_id,
            ).first()
            return cls._start_trip_locked(schedule)

    @classmethod
    def start_trip_for_vendor(cls, vendor_id, schedule_id):
        with transaction.atomic():
            qs = TourSchedules.objects.select_for_update().filter(id=schedule_id)
            if vendor_id is not None:
                qs = qs.filter(tour__vendor_id=vendor_id)
            schedule = qs.first()
            return cls._start_trip_locked(schedule)

    @classmethod
    def _finish_trip_locked(cls, schedule, report, *, vendor_mode=False):
        if not schedule:
            return None, 'not_found', [], {}
        if not schedule.actual_started_at or schedule.status != 'in_progress':
            return schedule, 'not_in_progress', [], {}
        if cls._departure_window_status(schedule) is not None:
            return schedule, 'too_early', [], {}

        participants = list(cls.get_participants(schedule))
        unresolved = []
        for participant in participants:
            latest = cls.latest_attendance_log(participant)
            resolved_absent = (
                latest
                and latest.attendance_stage == 'departure'
                and latest.participant_status in {'absent', 'cancelled'}
            )
            resolved_return = (
                latest
                and latest.attendance_stage == 'return'
                and latest.participant_status in {'returned', 'early_return'}
            )
            if not resolved_absent and not resolved_return:
                unresolved.append(participant.id)
        if unresolved:
            return schedule, 'unresolved_participants', unresolved, {}

        now = timezone.now()
        schedule.status = 'completed'
        schedule.actual_ended_at = now
        schedule.trip_report = report
        schedule.save(update_fields=[
            'status', 'actual_ended_at', 'trip_report', 'updated_at',
        ])

        order_vendor_ids = {
            p.order_item.order_vendor_id
            for p in participants
            if p.order_item_id and p.order_item.order_vendor_id
        }
        completed_count = 0
        skipped_count = 0

        if not vendor_mode:
            if order_vendor_ids:
                OrderVendors.objects.filter(
                    id__in=order_vendor_ids,
                ).exclude(
                    status__in=['cancelled', 'completed'],
                ).update(
                    status='completed',
                    completed_at=now,
                    updated_at=now,
                )
        else:
            from apps.vendors.services.vendor_service import VendorService

            schedule_ov_ids = set(
                OrderItems.objects.filter(
                    tour_schedule_id=schedule.id,
                    item_type='tour',
                    order_vendor_id__isnull=False,
                ).values_list('order_vendor_id', flat=True)
            )
            order_vendor_ids |= schedule_ov_ids
            completed_targets = []
            if order_vendor_ids:
                ovs = list(
                    OrderVendors.objects.select_for_update()
                    .select_related('order__customer', 'vendor')
                    .filter(id__in=order_vendor_ids)
                )
                for ov in ovs:
                    if ov.status == 'completed':
                        continue
                    if ov.status == 'cancelled' or VendorService.booking_completion_block_reason(ov) is not None:
                        skipped_count += 1
                        continue
                    ov.status = 'completed'
                    ov.completed_at = ov.completed_at or now
                    ov.save(update_fields=['status', 'completed_at', 'updated_at'])
                    completed_count += 1
                    order_obj = getattr(ov, 'order', None)
                    cust = getattr(order_obj, 'customer', None) if order_obj else None
                    if cust is not None and getattr(cust, 'id', None) is not None:
                        completed_targets.append((
                            cust,
                            getattr(ov, 'vendor', None),
                            getattr(order_obj, 'order_code', None) or str(ov.id),
                        ))

            if completed_targets:
                transaction.on_commit(
                    lambda targets=completed_targets: VendorService.notify_completed_bookings(targets)
                )

        TripFieldEvent.objects.filter(schedule_id=schedule.id, kind='position').delete()
        return schedule, 'finished', [], {
            'completed_bookings_count': completed_count,
            'skipped_bookings_count': skipped_count,
        }

    @classmethod
    def finish_trip(cls, user_id, schedule_id, report):
        with transaction.atomic():
            schedule = TourSchedules.objects.select_for_update().filter(
                id=schedule_id,
                guide__user_id=user_id,
            ).first()
            _, outcome, unresolved, _ = cls._finish_trip_locked(schedule, report, vendor_mode=False)
            return schedule, outcome, unresolved

    @classmethod
    def finish_trip_for_vendor(cls, vendor_id, schedule_id, report):
        with transaction.atomic():
            qs = TourSchedules.objects.select_for_update().filter(id=schedule_id)
            if vendor_id is not None:
                qs = qs.filter(tour__vendor_id=vendor_id)
            schedule = qs.first()
            return cls._finish_trip_locked(schedule, report, vendor_mode=True)
