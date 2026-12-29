import uuid

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models.order_models import UserVouchers, Vouchers
from apps.orders.services.voucher_policy import (
    compute_voucher_runtime_status,
    get_voucher_policy_metadata,
    validate_voucher_configuration,
)
from apps.tours.models import Tours
from common.permissions import require_staff_permission
from ..services.voucher_campaign_service import VoucherCampaignService


def _serialize_admin_voucher(v, used_count=0, unused_count=0, now=None):
    runtime_code, runtime_label = compute_voucher_runtime_status(v, now=now)
    remaining_qty = (
        max(0, int(v.quantity_total) - int(v.quantity_redeemed or 0))
        if v.quantity_total is not None
        else None
    )
    app_tour = getattr(v, 'applicable_tour', None)
    vendor = getattr(v, 'vendor', None)
    discount_type = getattr(v, 'discount_type', None) or ('percent' if v.discount_percent else 'fixed')
    return {
        'id': v.id,
        'code': v.code,
        'title': v.title,
        'reward_type': v.reward_type,
        'funding_source': getattr(v, 'funding_source', 'platform') or 'platform',
        'discount_type': discount_type,
        'discount_percent': v.discount_percent,
        'discount_amount': float(v.discount_amount) if v.discount_amount is not None else None,
        'max_discount': float(v.max_discount) if getattr(v, 'max_discount', None) is not None else None,
        'points_required': v.points_required or 0,
        'min_order_value': float(v.min_order_value) if v.min_order_value is not None else None,
        'quantity_total': v.quantity_total,
        'quantity_redeemed': v.quantity_redeemed or 0,
        'remaining_quantity': remaining_qty,
        'per_user_limit': v.per_user_limit,
        'valid_days': getattr(v, 'valid_days', None),
        'effective_from': v.effective_from.isoformat() if v.effective_from else None,
        'effective_to': v.effective_to.isoformat() if v.effective_to else None,
        'is_active': bool(v.is_active),
        'approval_status': v.approval_status,
        'runtime_status': runtime_code,
        'runtime_status_label': runtime_label,
        'applicable_tour_id': getattr(v, 'applicable_tour_id', None),
        'applicable_tour_title': app_tour.title if app_tour else None,
        'applicable_tour_types': getattr(v, 'applicable_tour_types', None) or [],
        'vendor_id': getattr(v, 'vendor_id', None),
        'vendor_name': vendor.brand_name if vendor and hasattr(vendor, 'brand_name') else None,
        'stackable_with_flash': bool(getattr(v, 'stackable_with_flash', False)),
        'trigger': getattr(v, 'trigger', 'manual') or 'manual',
        'description': v.description or '',
        'terms': v.terms or '',
        'used_count': used_count,
        'unused_count': unused_count,
        'created_at': v.created_at.isoformat() if v.created_at else None,
    }


class AdminVoucherListCreateView(APIView):
    """
    GET / POST /api/v1/gamification/admin/vouchers/
    Quản lý danh sách và tạo mới voucher (đổi điểm, chào mừng người mới, giữ chân khách hàng).
    """
    permission_classes = [IsAuthenticated, require_staff_permission('manage_vouchers')]

    def get(self, request):
        now = timezone.now()
        reward_type = (request.query_params.get('reward_type') or '').strip()
        qs = (
            Vouchers.objects.filter(deleted_at__isnull=True)
            .exclude(reward_type='donation')
            .select_related('applicable_tour', 'vendor')
        )
        if reward_type:
            qs = qs.filter(reward_type=reward_type)
        vouchers = list(qs.order_by('-created_at', '-id'))

        stats = (
            UserVouchers.objects.filter(voucher_id__in=[v.id for v in vouchers])
            .values('voucher_id')
            .annotate(
                used_count=Count('id', filter=Q(status='used')),
                unused_count=Count('id', filter=Q(status='unused')),
            )
        )
        stats_map = {row['voucher_id']: row for row in stats}

        results = [
            _serialize_admin_voucher(
                v,
                used_count=stats_map.get(v.id, {}).get('used_count', 0),
                unused_count=stats_map.get(v.id, {}).get('unused_count', 0),
                now=now,
            )
            for v in vouchers
        ]

        tours_data = [
            {
                'id': t.id,
                'title': t.title,
                'tour_type': t.tour_type,
                'price': float(t.base_price if t.base_price is not None else t.price or 0),
                'floor_price': float(t.floor_price or 170000),
                'vendor_id': t.vendor_id,
            }
            for t in Tours.objects.filter(status='published', deleted_at__isnull=True).order_by('title')
        ]

        from apps.vendors.models import Vendors
        vendors_data = [
            {'id': v.id, 'brand_name': v.brand_name}
            for v in Vendors.objects.filter(status='approved').order_by('brand_name')
        ]

        return Response(
            {
                'count': len(results),
                'results': results,
                'policy': get_voucher_policy_metadata(at_time=now),
                'tours': tours_data,
                'vendors': vendors_data,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        data = request.data
        now = timezone.now()
        try:
            cleaned = validate_voucher_configuration(data, at_time=now)
        except ValueError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        code = str(data.get('code') or '').strip().upper()
        if not code:
            prefix = {
                'welcome': 'WELCOME',
                'first_trip': 'NEXTTRIP',
                'winback': 'COMEBACK',
            }.get(cleaned['reward_type'], 'ECO')
            code = f"{prefix}-{uuid.uuid4().hex[:6].upper()}"

        if Vouchers.objects.filter(code=code).exists():
            return Response({'error': f'Mã voucher "{code}" đã tồn tại.'}, status=status.HTTP_400_BAD_REQUEST)

        voucher = Vouchers.objects.create(
            code=code,
            title=cleaned['title'],
            reward_type=cleaned['reward_type'],
            funding_source=cleaned['funding_source'],
            discount_type=cleaned['discount_type'],
            discount_percent=cleaned['discount_percent'],
            discount_amount=cleaned['discount_amount'],
            max_discount=cleaned['max_discount'],
            points_required=cleaned['points_required'],
            min_order_value=cleaned['min_order_value'],
            quantity_total=cleaned['quantity_total'],
            per_user_limit=cleaned['per_user_limit'],
            valid_days=cleaned['valid_days'],
            effective_from=cleaned['effective_from'],
            effective_to=cleaned['effective_to'],
            vendor_id=cleaned['vendor_id'],
            applicable_tour_id=cleaned['applicable_tour_id'],
            applicable_tour_types=cleaned['applicable_tour_types'],
            stackable_with_flash=cleaned['stackable_with_flash'],
            is_active=cleaned['is_active'],
            approval_status='approved',
            approved_by_admin=request.user,
            approved_at=now,
            description=cleaned['description'],
            terms=cleaned['terms'],
            trigger='manual',
        )
        voucher = (
            Vouchers.objects.select_related('applicable_tour', 'vendor')
            .filter(id=voucher.id)
            .first()
            or voucher
        )
        return Response(
            {'success': True, 'voucher': _serialize_admin_voucher(voucher, now=now)},
            status=status.HTTP_201_CREATED,
        )


class AdminVoucherDetailView(APIView):
    """PATCH / DELETE /api/v1/gamification/admin/vouchers/<int:pk>/"""
    permission_classes = [IsAuthenticated, require_staff_permission('manage_vouchers')]

    def patch(self, request, pk):
        voucher = (
            Vouchers.objects.select_related('applicable_tour', 'vendor')
            .filter(id=pk, deleted_at__isnull=True)
            .first()
        )
        if not voucher:
            return Response({'error': 'Không tìm thấy voucher.'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data or {}
        now = timezone.now()

        # Fast path for pure status toggle without altering discount config (supports legacy vouchers)
        if set(data.keys()).issubset({'is_active'}):
            if 'is_active' in data:
                voucher.is_active = bool(data['is_active'])
                voucher.save(update_fields=['is_active', 'updated_at'])
            return Response(
                {'success': True, 'voucher': _serialize_admin_voucher(voucher, now=now)},
                status=status.HTTP_200_OK,
            )

        # Fast path for inline points edit only
        if set(data.keys()).issubset({'points_required'}) and voucher.reward_type not in ('welcome', 'first_trip', 'winback'):
            try:
                pts = int(data['points_required'])
            except (ValueError, TypeError):
                return Response({'error': 'Số RE-Points phải là số nguyên hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
            if pts <= 0:
                return Response({'error': 'Số RE-Points cần đổi phải lớn hơn 0.'}, status=status.HTTP_400_BAD_REQUEST)
            voucher.points_required = pts
            voucher.save(update_fields=['points_required', 'updated_at'])
            return Response(
                {'success': True, 'voucher': _serialize_admin_voucher(voucher, now=now)},
                status=status.HTTP_200_OK,
            )

        try:
            cleaned = validate_voucher_configuration(data, existing=voucher, at_time=now)
        except ValueError as exc:
            return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        editable_fields = [
            'title',
            'reward_type',
            'funding_source',
            'discount_type',
            'discount_percent',
            'discount_amount',
            'max_discount',
            'points_required',
            'min_order_value',
            'quantity_total',
            'per_user_limit',
            'valid_days',
            'effective_from',
            'effective_to',
            'vendor_id',
            'applicable_tour_id',
            'applicable_tour_types',
            'stackable_with_flash',
            'is_active',
            'description',
            'terms',
        ]
        update_fields = ['updated_at']
        for field in editable_fields:
            setattr(voucher, field, cleaned[field])
            update_fields.append(field)

        voucher.save(update_fields=update_fields)
        voucher = (
            Vouchers.objects.select_related('applicable_tour', 'vendor')
            .filter(id=voucher.id)
            .first()
            or voucher
        )
        stats = (
            UserVouchers.objects.filter(voucher_id=voucher.id)
            .aggregate(
                used_count=Count('id', filter=Q(status='used')),
                unused_count=Count('id', filter=Q(status='unused')),
            )
        )
        return Response(
            {
                'success': True,
                'voucher': _serialize_admin_voucher(
                    voucher,
                    used_count=stats.get('used_count', 0),
                    unused_count=stats.get('unused_count', 0),
                    now=now,
                ),
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk):
        voucher = Vouchers.objects.filter(id=pk, deleted_at__isnull=True).first()
        if not voucher:
            return Response({'error': 'Không tìm thấy voucher.'}, status=status.HTTP_404_NOT_FOUND)
        voucher.deleted_at = timezone.now()
        voucher.is_active = False
        voucher.save(update_fields=['deleted_at', 'is_active', 'updated_at'])
        return Response({'success': True}, status=status.HTTP_200_OK)


class AdminRunWinbackCampaignView(APIView):
    """POST /api/v1/gamification/admin/vouchers/run-winback/"""
    permission_classes = [IsAuthenticated, require_staff_permission('manage_vouchers')]

    def post(self, request):
        inactive_days = int(request.data.get('inactive_days') or 60)
        summary = VoucherCampaignService.run_winback_campaign(inactive_days=inactive_days)
        return Response({'success': True, **summary}, status=status.HTTP_200_OK)
