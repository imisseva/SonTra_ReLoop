from django.db import transaction
from django.utils import timezone
from django.db.models import Count, OuterRef, Q, Subquery
from apps.orders.models.order_models import OrderVendors
from ..models.field_event import TripFieldEvent

from ..models.tour_models import (
    ACTIVE_SCHEDULE_STATUSES,
    RUNNING_SCHEDULE_STATUS,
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
    def visible_schedules(queryset, *, include_history=False):
        now = timezone.localtime()
        closed = Q(status__in=('completed', 'cancelled', 'canceled'))
        current = (
            Q(status__in=ACTIVE_SCHEDULE_STATUSES)
            | Q(departure_date__gt=now.date())
            | Q(departure_date=now.date(), end_time__gt=now.time())
        )
        return queryset.filter((current | closed) if include_history else (current & ~closed))

    @staticmethod
    def assigned_schedules(user_id):
        return GuideTripService.visible_schedules(
            TourSchedules.objects.filter(guide__user_id=user_id),
            include_history=True,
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

    @classmethod
    def get_participants(cls, schedule):
        return cls.confirmed_participants().filter(
            tour_schedule=schedule,
        ).prefetch_related('attendance_logs')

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
    def update_participant(cls, schedule, participant_id, data):
        current = TourSchedules.objects.select_for_update().get(id=schedule.id)
        if current.guide_id != schedule.guide_id or current.status in {'completed', 'cancelled', 'canceled'}:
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
    def record_attendance(schedule, guide, data):
        schedule = TourSchedules.objects.select_for_update().get(id=schedule.id)
        if schedule.guide_id != guide.id:
            raise ValueError('Bạn không còn được phân công chuyến này.')
        request_id = data.get('request_id')
        if request_id:
            receipt = TripFieldEvent.objects.filter(request_id=request_id).first()
            if receipt:
                if receipt.user_id != guide.user_id or receipt.schedule_id != schedule.id or receipt.kind != 'attendance' or receipt.participant_id != data['participant_id']:
                    raise ValueError('Mã thao tác không hợp lệ.')
                return TourAttendanceLogs.objects.get(id=receipt.payload['log_id'])
        if schedule.status in {'completed', 'cancelled', 'canceled'}:
            raise ValueError('Chuyến đã kết thúc hoặc hủy.')
        stage = data['attendance_stage']
        active = schedule.status in ACTIVE_SCHEDULE_STATUSES
        if stage == 'departure' and active:
            raise ValueError('Chuyến đã xuất phát; hãy dùng điểm danh checkpoint hoặc khi về.')
        if stage != 'departure' and not active:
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
            TripFieldEvent.objects.create(schedule_id=schedule.id, user_id=guide.user_id,
                participant_id=participant.id, request_id=request_id, kind='attendance', payload={'log_id': log.id})
        return log

    @classmethod
    def start_trip(cls, user_id, schedule_id):
        with transaction.atomic():
            schedule = TourSchedules.objects.select_for_update().filter(
                id=schedule_id,
                guide__user_id=user_id,
            ).first()
            if not schedule:
                return None, 'not_found'
            if schedule.status in {'cancelled', 'canceled', 'completed'}:
                return schedule, 'invalid_status'
            if schedule.actual_started_at:
                return schedule, 'already_started'

            people = list(cls.get_participants(schedule))
            first_logs = [cls.latest_attendance_log(p) for p in people]
            if not people or any(log is None for log in first_logs):
                return schedule, 'incomplete_attendance'
            if not any(log.participant_status in {'present', 'late'} for log in first_logs):
                return schedule, 'incomplete_attendance'

            schedule.status = RUNNING_SCHEDULE_STATUS
            schedule.actual_started_at = timezone.now()
            schedule.save(update_fields=['status', 'actual_started_at', 'updated_at'])
            return schedule, 'started'

    @classmethod
    def finish_trip(cls, user_id, schedule_id, report):
        with transaction.atomic():
            schedule = TourSchedules.objects.select_for_update().filter(
                id=schedule_id,
                guide__user_id=user_id,
            ).first()
            if not schedule:
                return None, 'not_found', []
            if not schedule.actual_started_at or schedule.status not in ACTIVE_SCHEDULE_STATUSES:
                return schedule, 'not_in_progress', []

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
                return schedule, 'unresolved_participants', unresolved

            schedule.status = 'completed'
            schedule.actual_ended_at = timezone.now()
            schedule.trip_report = report
            schedule.save(update_fields=[
                'status', 'actual_ended_at', 'trip_report', 'updated_at',
            ])
            order_vendor_ids = {
                p.order_item.order_vendor_id
                for p in participants
                if p.order_item_id and p.order_item.order_vendor_id
            }
            if order_vendor_ids:
                now = timezone.now()
                OrderVendors.objects.filter(
                    id__in=order_vendor_ids,
                ).exclude(
                    status__in=['cancelled', 'completed'],
                ).update(
                    status='completed',
                    completed_at=now,
                    updated_at=now,
                )
            TripFieldEvent.objects.filter(schedule_id=schedule.id, kind='position').delete()
            return schedule, 'finished', []
