import threading

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.db import connections
from django.http import StreamingHttpResponse
from rest_framework import permissions, status
from rest_framework.renderers import BaseRenderer, JSONRenderer
from rest_framework.response import Response
from rest_framework.views import APIView

from common.permissions import IsVendor, require_staff_permission
from apps.flash_sales.services.flash_sale_service import FlashSaleService
from apps.flash_sales.services.realtime_stream import (
    format_sse,
    get_flash_sale_cache_version,
    get_stream_state,
    wait_for_next_event,
)

_active_session_fill_lock = threading.Lock()


def error_response(exc):
    return Response({'status': 'error', 'message': str(exc)}, status=status.HTTP_400_BAD_REQUEST)


def _parse_iso_dt(value):
    if not value:
        return None
    if not isinstance(value, str):
        return value
    parsed = parse_datetime(value)
    if not parsed:
        return None
    return timezone.make_aware(parsed) if timezone.is_naive(parsed) else parsed


def _is_cached_payload_fresh(payload, now):
    sessions = []
    if isinstance(payload, dict):
        if isinstance(payload.get('session'), dict):
            sessions.append(payload['session'])
        if isinstance(payload.get('sessions'), list):
            sessions.extend(s for s in payload['sessions'] if isinstance(s, dict))
    for sess in sessions:
        start_dt = _parse_iso_dt(sess.get('start_time'))
        end_dt = _parse_iso_dt(sess.get('end_time'))
        if sess.get('is_upcoming') and start_dt and now >= start_dt:
            return False
        if sess.get('is_live') and end_dt and now > end_dt:
            return False
    return True


def _compute_cache_timeout(payload, now):
    next_boundary = 15
    sessions = []
    if isinstance(payload, dict):
        if isinstance(payload.get('session'), dict):
            sessions.append(payload['session'])
        if isinstance(payload.get('sessions'), list):
            sessions.extend(s for s in payload['sessions'] if isinstance(s, dict))
    for sess in sessions:
        if sess.get('is_ended'):
            continue
        target_raw = sess.get('start_time') if sess.get('is_upcoming') else sess.get('end_time')
        target_dt = _parse_iso_dt(target_raw)
        if target_dt:
            remaining = int((target_dt - now).total_seconds())
            if 0 <= remaining < next_boundary:
                next_boundary = max(1, remaining)
    return next_boundary


class ActiveFlashSaleSessionView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        include_sessions = request.query_params.get('include_sessions') == 'true'
        use_cache = not getattr(settings, '_IS_TESTING', False)
        cache_key = None
        if use_cache:
            now = timezone.now()
            ver = get_flash_sale_cache_version()
            cache_key = f'flash_sales:active:v{ver}:inc={int(include_sessions)}'
            cached = cache.get(cache_key)
            if cached is not None and _is_cached_payload_fresh(cached, now):
                return Response({'status': 'success', 'data': cached})

            with _active_session_fill_lock:
                now = timezone.now()
                cached = cache.get(cache_key)
                if cached is not None and _is_cached_payload_fresh(cached, now):
                    return Response({'status': 'success', 'data': cached})
                data = FlashSaleService.get_active_session()
                if include_sessions:
                    data['sessions'] = FlashSaleService.get_public_sessions()
                cache.set(cache_key, data, timeout=_compute_cache_timeout(data, now))
                return Response({'status': 'success', 'data': data})

        data = FlashSaleService.get_active_session()
        if include_sessions:
            data['sessions'] = FlashSaleService.get_public_sessions()
        return Response({'status': 'success', 'data': data})


class ServerSentEventRenderer(BaseRenderer):
    """Allow DRF content negotiation to accept EventSource's text/event-stream header."""
    media_type = 'text/event-stream'
    format = 'event-stream'
    charset = 'utf-8'

    def render(self, data, accepted_media_type=None, renderer_context=None):
        return data


class FlashSaleStreamView(APIView):
    """Server-Sent Events (SSE) stream pushing real-time Flash Sale updates."""
    permission_classes = [permissions.AllowAny]
    renderer_classes = [ServerSentEventRenderer, JSONRenderer]

    def get(self, request):
        # Release any DB connection acquired before entering the long-lived SSE loop.
        connections.close_all()
        def event_stream():
            last_version, initial_event = get_stream_state()
            yield format_sse('connected', initial_event)
            # Keep stream open for up to ~5 minutes per connection; EventSource auto-reconnects cleanly.
            for _ in range(20):
                next_version, payload = wait_for_next_event(last_version, timeout=15.0)
                if next_version > last_version:
                    last_version = next_version
                    yield format_sse('flash_sale_update', payload)
                else:
                    yield ': keepalive\n\n'

        response = StreamingHttpResponse(event_stream(), content_type='text/event-stream')
        response['Cache-Control'] = 'no-cache'
        response['X-Accel-Buffering'] = 'no'
        return response


class AdminCampaignListView(APIView):
    permission_classes = [permissions.IsAuthenticated, require_staff_permission('manage_flash_sales')]

    def get(self, request):
        return Response({'status': 'success', 'data': FlashSaleService.get_admin_campaigns_overview()})

    def post(self, request):
        try:
            campaign = FlashSaleService.create_campaign(request.data)
            return Response({'status': 'success', 'message': 'Đã tạo chiến dịch ở trạng thái bản nháp.', 'data': campaign}, status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return error_response(exc)


class AdminCampaignStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated, require_staff_permission('manage_flash_sales')]

    def patch(self, request, campaign_id):
        try:
            data = FlashSaleService.update_campaign_status(campaign_id, request.data.get('status'))
            return Response({'status': 'success', 'data': data})
        except ValueError as exc:
            return error_response(exc)


class AdminSessionCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated, require_staff_permission('manage_flash_sales')]

    def post(self, request):
        try:
            session = FlashSaleService.create_session(request.data)
            return Response({'status': 'success', 'message': 'Đã tạo phiên giờ vàng.', 'data': session}, status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return error_response(exc)


class VendorCampaignItemRegisterView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsVendor]

    def post(self, request):
        try:
            item = FlashSaleService.register_tour_item(request.data, request.user)
            return Response({'status': 'success', 'message': 'Đã gửi đăng ký và đang chờ BQL duyệt.', 'data': item}, status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return error_response(exc)


class VendorRegistrationContextView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsVendor]

    def get(self, request):
        try:
            return Response({'status': 'success', 'data': FlashSaleService.get_vendor_registration_context(request.user)})
        except ValueError as exc:
            return error_response(exc)


class AdminCampaignItemReviewView(APIView):
    permission_classes = [permissions.IsAuthenticated, require_staff_permission('manage_flash_sales')]

    def patch(self, request, item_id):
        try:
            action = request.data.get('action')
            item = FlashSaleService.review_item(item_id, action)
            message = 'Đã phê duyệt tour tham gia Flash Sale.' if action == 'approve' else 'Đã từ chối tour tham gia Flash Sale.'
            return Response({'status': 'success', 'message': message, 'data': item})
        except ValueError as exc:
            return error_response(exc)
