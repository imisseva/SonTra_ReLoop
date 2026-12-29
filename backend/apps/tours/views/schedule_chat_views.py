from rest_framework import permissions, serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Users
from django.db.models import F, OuterRef, Q, Subquery
from ..models import TourSchedules
from ..models.schedule_chat import ScheduleChatMessage
from ..services.chat_welcome_service import (
    SYSTEM_SENDER_LABEL,
    SYSTEM_SENDER_NAME,
    ensure_schedule_welcome_message,
)
from ..services.guide_trip_service import GuideTripService
from .field_views import active_paid_trip_items, authorize


class MessageInput(serializers.Serializer):
    # Only accept plain message text; sender_type/message_type are server-derived.
    content = serializers.CharField(max_length=2000)


class HistoryInput(serializers.Serializer):
    before = serializers.IntegerField(min_value=1, required=False)


def _resolve_sender_type(role):
    if role == 'guide':
        return ScheduleChatMessage.SENDER_TYPE_GUIDE
    if role in {'system_admin', 'staff'}:
        return ScheduleChatMessage.SENDER_TYPE_ADMIN
    return ScheduleChatMessage.SENDER_TYPE_USER


def ensure_departure_notice(schedule):
    return ensure_schedule_welcome_message(schedule)


class ScheduleChatListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        paid = active_paid_trip_items()
        role = getattr(request.user, 'role', '')
        if role in {'system_admin', 'staff'}:
            schedules = TourSchedules.objects.filter(
                id__in=paid.values('tour_schedule_id')
            )
            schedules = GuideTripService.visible_schedules(schedules)
        elif role == 'guide':
            schedules = TourSchedules.objects.filter(
                guide__user=request.user,
                id__in=paid.values('tour_schedule_id'),
            )
            schedules = GuideTripService.visible_schedules(schedules)
        else:
            schedules = TourSchedules.objects.filter(
                id__in=paid.filter(
                    order_vendor__order__customer=request.user
                ).values('tour_schedule_id')
            )
        latest = ScheduleChatMessage.objects.filter(
            schedule_id=OuterRef('pk')
        ).order_by('-id')
        schedules = schedules.select_related('tour').annotate(
            last_content=Subquery(latest.values('content')[:1]),
            last_message_at=Subquery(latest.values('created_at')[:1]),
        ).order_by(
            F('last_message_at').desc(nulls_last=True),
            '-departure_date',
            '-start_time',
            '-id',
        )
        return Response({'data': [{
            'schedule_id': schedule.id,
            'title': schedule.tour.title,
            'image_url': schedule.tour.cover_image_url,
            'departure_date': schedule.departure_date,
            'start_time': schedule.start_time,
            'end_time': schedule.end_time,
            'status': schedule.status,
            'last_message': schedule.last_content or '',
            'last_message_at': schedule.last_message_at,
        } for schedule in schedules]})


class ScheduleChatView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    page_size = 50

    def _room(self, user, schedule_id):
        if getattr(user, 'role', '') in {'system_admin', 'staff'}:
            schedule = (
                TourSchedules.objects.select_related('tour', 'guide__user')
                .filter(id=schedule_id)
                .first()
            )
            if not schedule:
                raise NotFound('Không tìm thấy chuyến đi.')
            if not active_paid_trip_items().filter(tour_schedule_id=schedule.id).exists():
                raise NotFound('Nhóm chat sẽ mở khi có khách thanh toán chuyến này.')
            return schedule

        schedule, guide = authorize(user, schedule_id)
        if guide and not active_paid_trip_items().filter(tour_schedule_id=schedule.id).exists():
            raise NotFound('Nhóm chat sẽ mở khi có khách thanh toán chuyến này.')
        return schedule

    def _serialize_message(self, msg, senders, current_user_id):
        is_system = (
            msg.message_type == ScheduleChatMessage.MESSAGE_TYPE_SYSTEM
            or msg.sender_type == ScheduleChatMessage.SENDER_TYPE_SYSTEM
            or msg.is_departure_notice
        )
        if is_system:
            return {
                'id': msg.id,
                'sender_id': None,
                'sender_name': SYSTEM_SENDER_NAME,
                'sender_type': ScheduleChatMessage.SENDER_TYPE_SYSTEM,
                'message_type': ScheduleChatMessage.MESSAGE_TYPE_SYSTEM,
                'system_label': SYSTEM_SENDER_LABEL,
                'sender': {
                    'id': None,
                    'name': SYSTEM_SENDER_NAME,
                    'avatar_url': None,
                    'role': 'system',
                    'sender_type': ScheduleChatMessage.SENDER_TYPE_SYSTEM,
                },
                'is_mine': False,
                'content': msg.content,
                'metadata': msg.metadata or {},
                'is_departure_notice': True,
                'created_at': msg.created_at,
            }

        user = senders.get(msg.sender_id)
        role = user.role if user else None
        sender_type = msg.sender_type if msg.sender_type in {
            ScheduleChatMessage.SENDER_TYPE_GUIDE,
            ScheduleChatMessage.SENDER_TYPE_ADMIN,
            ScheduleChatMessage.SENDER_TYPE_USER,
        } else _resolve_sender_type(role)
        sender_name = user.name if user and user.name else 'Thành viên'
        return {
            'id': msg.id,
            'sender_id': msg.sender_id,
            'sender_name': sender_name,
            'sender_type': sender_type,
            'message_type': ScheduleChatMessage.MESSAGE_TYPE_TEXT,
            'sender': {
                'id': msg.sender_id,
                'name': sender_name,
                'avatar_url': user.avatar_url if user else None,
                'role': role,
                'sender_type': sender_type,
            },
            'is_mine': msg.sender_id == current_user_id,
            'content': msg.content,
            'is_departure_notice': False,
            'created_at': msg.created_at,
        }

    def get(self, request, schedule_id):
        schedule = self._room(request.user, schedule_id)
        cursor = HistoryInput(data=request.query_params)
        cursor.is_valid(raise_exception=True)
        messages = ScheduleChatMessage.objects.filter(schedule_id=schedule.id)
        if 'before' in cursor.validated_data:
            messages = messages.filter(id__lt=cursor.validated_data['before'])
        else:
            ensure_departure_notice(schedule)
        sys_filter = (
            Q(message_type=ScheduleChatMessage.MESSAGE_TYPE_SYSTEM)
            | Q(sender_type=ScheduleChatMessage.SENDER_TYPE_SYSTEM)
            | Q(is_departure_notice=True)
        )
        latest_sys_id = (
            ScheduleChatMessage.objects.filter(schedule_id=schedule.id)
            .filter(sys_filter)
            .order_by('-id')
            .values_list('id', flat=True)
            .first()
        )
        if latest_sys_id is not None:
            messages = messages.exclude(sys_filter & ~Q(id=latest_sys_id))
        page = list(messages.order_by('-id')[:self.page_size + 1])
        has_older = len(page) > self.page_size
        page = page[:self.page_size]
        sender_ids = {
            msg.sender_id
            for msg in page
            if msg.sender_id is not None and not msg.is_departure_notice and msg.message_type != ScheduleChatMessage.MESSAGE_TYPE_SYSTEM
        }
        senders = {
            user.id: user
            for user in Users.objects.filter(
                id__in=sender_ids, deleted_at__isnull=True,
            ).only('id', 'name', 'avatar_url', 'role')
        }

        return Response({'data': {
            'title': schedule.tour.title,
            'next_before': page[-1].id if has_older else None,
            'messages': [
                self._serialize_message(msg, senders, request.user.id)
                for msg in page
            ],
        }})

    def post(self, request, schedule_id):
        schedule = self._room(request.user, schedule_id)
        if schedule.status == 'cancelled':
            raise PermissionDenied('Chuyến đã hủy nên không thể gửi tin nhắn.')
        message = MessageInput(data=request.data)
        message.is_valid(raise_exception=True)
        sender_type = _resolve_sender_type(getattr(request.user, 'role', ''))
        saved = ScheduleChatMessage.objects.create(
            schedule_id=schedule.id,
            sender_id=request.user.id,
            sender_type=sender_type,
            message_type=ScheduleChatMessage.MESSAGE_TYPE_TEXT,
            is_departure_notice=False,
            content=message.validated_data['content'],
        )
        return Response({'data': {'id': saved.id}}, status=status.HTTP_201_CREATED)
