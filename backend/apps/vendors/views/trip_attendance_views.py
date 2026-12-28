from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models.order_models import OrderItems, OrderVendors
from apps.tours.serializers.guide_trip_serializers import (
    AttendanceCreateSerializer,
    TourParticipantSerializer,
    TourParticipantUpdateSerializer,
)
from apps.tours.serializers.tour_serializers import RouteSerializer
from apps.tours.services.guide_trip_service import GuideTripService
from common.permissions import IsVendorOrBQL
from ..models import Guides
from ..services.vendor_service import VendorService
from .vendor_views import _get_owned_vendor_id


def _vendor_scope_id(request):
    if getattr(request.user, 'role', '') in ('vendor_admin', 'vendor'):
        return _get_owned_vendor_id(request.user)
    return None


def _schedule_not_found():
    return Response(
        {'status': 'error', 'message': 'Không tìm thấy lịch khởi hành của đơn vị bạn.'},
        status=status.HTTP_404_NOT_FOUND,
    )


class VendorScheduleTripDetailView(APIView):
    """GET /api/v1/vendors/schedules/<schedule_id>/trip/"""
    permission_classes = [permissions.IsAuthenticated, IsVendorOrBQL]

    def get(self, request, schedule_id):
        vendor_id = _vendor_scope_id(request)
        schedule = GuideTripService.get_vendor_schedule(vendor_id, schedule_id)
        if not schedule:
            return _schedule_not_found()

        GuideTripService.ensure_schedule_participants(schedule)
        participants = GuideTripService.get_participants(schedule)
        paid_counts = GuideTripService.paid_guest_counts([schedule.id])
        route = getattr(schedule.tour, 'routes', None)

        active_guides = list(
            Guides.objects.filter(
                vendor_id=schedule.tour.vendor_id,
                user__role='guide',
                user__status='active',
                user__deleted_at__isnull=True,
            )
            .select_related('user')
            .order_by('user__name', 'id')
        )
        fallback_guide = schedule.guide if schedule.guide_id else (active_guides[0] if active_guides else None)

        ov_ids = set(
            OrderItems.objects.filter(
                tour_schedule_id=schedule.id,
                item_type='tour',
                order_vendor_id__isnull=False,
            ).values_list('order_vendor_id', flat=True)
        )
        bookings = list(
            OrderVendors.objects.select_related('order').filter(id__in=ov_ids)
        ) if ov_ids else []
        completable_count = 0
        completed_count = 0
        blocked_count = 0
        for ov in bookings:
            if ov.status == 'completed':
                completed_count += 1
            elif ov.status == 'cancelled':
                continue
            elif VendorService.booking_completion_block_reason(ov) is not None:
                blocked_count += 1
            else:
                completable_count += 1

        guide_user = schedule.guide.user if schedule.guide else None
        return Response({
            'status': 'success',
            'data': {
                'schedule': {
                    'id': schedule.id,
                    'tour_id': schedule.tour_id,
                    'tour_title': schedule.tour.title,
                    'schedule_code': getattr(schedule, 'schedule_code', None),
                    'departure_date': schedule.departure_date,
                    'start_time': schedule.start_time,
                    'end_time': schedule.end_time,
                    'time_slot': f"{str(schedule.start_time)[:5]} - {str(schedule.end_time)[:5]}",
                    'status': schedule.status,
                    'booked_count': paid_counts.get(schedule.id, 0),
                    'max_capacity': schedule.max_capacity,
                    'special_notes': schedule.special_notes,
                    'actual_started_at': schedule.actual_started_at,
                    'actual_ended_at': schedule.actual_ended_at,
                    'trip_report': schedule.trip_report,
                    'duration_hours': schedule.tour.duration_hours,
                    'guide_id': schedule.guide_id,
                    'guide_name': guide_user.name if guide_user else '',
                    'guide_phone': guide_user.phone if guide_user else '',
                    'fallback_guide_id': fallback_guide.id if fallback_guide else None,
                    'fallback_guide_name': (
                        fallback_guide.user.name
                        if fallback_guide and getattr(fallback_guide, 'user', None)
                        else ''
                    ),
                },
                'route': RouteSerializer(route).data if route else None,
                'participants': TourParticipantSerializer(participants, many=True).data,
                'available_guides': [
                    {
                        'id': g.id,
                        'name': g.user.name,
                        'phone': g.user.phone or '',
                    }
                    for g in active_guides
                ],
                'booking_summary': {
                    'total_bookings': len([b for b in bookings if b.status != 'cancelled']),
                    'completable_count': completable_count,
                    'completed_count': completed_count,
                    'blocked_count': blocked_count,
                },
                'server_time': timezone.now(),
            },
        }, status=status.HTTP_200_OK)


class VendorScheduleParticipantUpdateView(APIView):
    """PATCH /api/v1/vendors/schedules/<schedule_id>/participants/<participant_id>/"""
    permission_classes = [permissions.IsAuthenticated, IsVendorOrBQL]

    def patch(self, request, schedule_id, participant_id):
        vendor_id = _vendor_scope_id(request)
        schedule = GuideTripService.get_vendor_schedule(vendor_id, schedule_id)
        if not schedule:
            return _schedule_not_found()
        if schedule.status in {'completed', 'cancelled', 'canceled'}:
            return Response(
                {'status': 'error', 'message': 'Chuyến đã kết thúc hoặc hủy; không thể sửa hồ sơ.'},
                status=status.HTTP_409_CONFLICT,
            )
        serializer = TourParticipantUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if not serializer.validated_data:
            return Response(
                {'status': 'error', 'message': 'Không có thông tin cần cập nhật.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            participant = GuideTripService.update_participant(
                schedule,
                participant_id,
                serializer.validated_data,
                check_guide_match=False,
            )
        except ValueError as exc:
            return Response({'status': 'error', 'message': str(exc)}, status=status.HTTP_409_CONFLICT)
        if not participant:
            return Response(
                {'status': 'error', 'message': 'Không tìm thấy thành viên trong chuyến này.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({'status': 'success', 'data': TourParticipantSerializer(participant).data})


class VendorScheduleAttendanceCreateView(APIView):
    """POST /api/v1/vendors/schedules/<schedule_id>/attendance/"""
    permission_classes = [permissions.IsAuthenticated, IsVendorOrBQL]

    def post(self, request, schedule_id):
        vendor_id = _vendor_scope_id(request)
        schedule = GuideTripService.get_vendor_schedule(vendor_id, schedule_id)
        if not schedule:
            return _schedule_not_found()

        serializer = AttendanceCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            guide = GuideTripService.resolve_vendor_attendance_guide(
                schedule,
                guide_id=request.data.get('guide_id'),
            )
            log = GuideTripService.record_attendance(
                schedule,
                guide,
                serializer.validated_data,
                require_assigned_guide=False,
                actor_user_id=request.user.id,
            )
        except ValueError as exc:
            return Response({'status': 'error', 'message': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'status': 'success',
            'data': {
                'id': log.id,
                'participant_id': log.participant_id,
                'attendance_stage': log.attendance_stage,
                'participant_status': log.participant_status,
                'checkpoint_id': log.checkpoint_id,
                'confirmed_by_guide_id': log.confirmed_by_guide_id,
                'confirmed_at': log.confirmed_at,
                'note': log.note,
            },
        }, status=status.HTTP_201_CREATED)


class VendorScheduleTripStartView(APIView):
    """POST /api/v1/vendors/schedules/<schedule_id>/start/"""
    permission_classes = [permissions.IsAuthenticated, IsVendorOrBQL]

    def post(self, request, schedule_id):
        vendor_id = _vendor_scope_id(request)
        schedule, outcome = GuideTripService.start_trip_for_vendor(vendor_id, schedule_id)
        if outcome == 'not_found':
            return _schedule_not_found()
        if outcome == 'invalid_status':
            return Response(
                {'status': 'error', 'message': 'Không thể bắt đầu chuyến đã hủy hoặc hoàn tất.'},
                status=status.HTTP_409_CONFLICT,
            )
        if outcome == 'too_early':
            return Response(
                {
                    'status': 'error',
                    'message': 'Chưa đến thời gian khởi hành; chỉ có thể bắt đầu chuyến trong ngày khởi hành (tối đa 2 giờ trước giờ xuất phát).',
                },
                status=status.HTTP_409_CONFLICT,
            )
        if outcome == 'incomplete_attendance':
            return Response(
                {
                    'status': 'error',
                    'message': 'Cần điểm danh toàn bộ danh sách và có ít nhất một người tham gia trước khi xuất phát.',
                },
                status=status.HTTP_409_CONFLICT,
            )
        return Response({
            'status': 'success',
            'message': 'Chuyến đã được bắt đầu.' if outcome == 'started' else 'Chuyến đã bắt đầu trước đó.',
            'data': {
                'id': schedule.id,
                'status': schedule.status,
                'actual_started_at': schedule.actual_started_at,
            },
        }, status=status.HTTP_200_OK)


class VendorScheduleTripFinishView(APIView):
    """POST /api/v1/vendors/schedules/<schedule_id>/finish/"""
    permission_classes = [permissions.IsAuthenticated, IsVendorOrBQL]

    def post(self, request, schedule_id):
        report = request.data.get('trip_report', '')
        if not isinstance(report, str):
            return Response(
                {'status': 'error', 'message': "'trip_report' phải là chuỗi."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        vendor_id = _vendor_scope_id(request)
        schedule, outcome, unresolved, summary = GuideTripService.finish_trip_for_vendor(
            vendor_id, schedule_id, report,
        )
        if outcome == 'not_found':
            return _schedule_not_found()
        if outcome == 'not_in_progress':
            return Response(
                {'status': 'error', 'message': 'Chỉ có thể kết thúc chuyến đang diễn ra.'},
                status=status.HTTP_409_CONFLICT,
            )
        if outcome == 'too_early':
            return Response(
                {'status': 'error', 'message': 'Không thể hoàn thành chuyến trước ngày giờ khởi hành.'},
                status=status.HTTP_409_CONFLICT,
            )
        if outcome == 'unresolved_participants':
            return Response({
                'status': 'error',
                'message': 'Cần xác nhận tình trạng về hoặc không tham gia của toàn bộ thành viên trước khi kết thúc chuyến.',
                'unresolved_participant_ids': unresolved,
            }, status=status.HTTP_409_CONFLICT)

        completed_bookings = summary.get('completed_bookings_count', 0)
        skipped_bookings = summary.get('skipped_bookings_count', 0)
        msg = f'Đã kết thúc chuyến và hoàn thành {completed_bookings} đơn đặt.'
        if skipped_bookings > 0:
            msg += f' (Bỏ qua {skipped_bookings} đơn chưa đủ điều kiện thanh toán/hoàn tiền.)'
        return Response({
            'status': 'success',
            'message': msg,
            'data': {
                'id': schedule.id,
                'status': schedule.status,
                'actual_started_at': schedule.actual_started_at,
                'actual_ended_at': schedule.actual_ended_at,
                'trip_report': schedule.trip_report,
                **summary,
            },
        }, status=status.HTTP_200_OK)
