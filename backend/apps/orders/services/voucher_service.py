import datetime
from decimal import Decimal
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from apps.orders.models import OrderVendors, UserVouchers, VoucherClaims, Vouchers
from apps.tours.services.pricing_engine import PricingValidationError


def _lock_unused_user_voucher(customer, code_or_id, now=None):
    if not code_or_id:
        return None
    raw = str(code_or_id).strip()
    if not raw:
        return None
    if ',' in raw or ';' in raw:
        raise PricingValidationError(
            'VOUCHER_STACKING_NOT_ALLOWED',
            'Chỉ được áp dụng tối đa 1 mã voucher cho mỗi vị trí.',
            field='voucher',
        )
    q = Q(voucher__code=raw)
    if raw.isdigit():
        q = q | Q(id=int(raw))
    uv = (
        UserVouchers.objects.select_for_update()
        .select_related('voucher')
        .filter(user=customer, status='unused')
        .filter(q)
        .first()
    )
    if not uv:
        current_dt = now or timezone.now()
        already_used = UserVouchers.objects.filter(user=customer, status='used').filter(q).exists()
        if already_used:
            raise PricingValidationError(
                'VOUCHER_ALREADY_USED',
                f'Bạn đã sử dụng mã voucher "{raw}" trước đó.',
                field='voucher',
            )
        voucher_obj = Vouchers.objects.filter(code=raw).first()
        if voucher_obj is not None:
            if (
                not getattr(voucher_obj, 'is_active', True)
                or getattr(voucher_obj, 'deleted_at', None) is not None
                or getattr(voucher_obj, 'approval_status', 'approved') != 'approved'
            ):
                raise PricingValidationError(
                    'VOUCHER_INACTIVE',
                    f'Voucher {voucher_obj.code} hiện đang tạm khóa hoặc ngừng áp dụng.',
                    field='voucher',
                )
            if getattr(voucher_obj, 'effective_from', None) and current_dt < voucher_obj.effective_from:
                raise PricingValidationError(
                    'VOUCHER_NOT_STARTED',
                    f'Voucher {voucher_obj.code} chưa đến thời gian áp dụng.',
                    field='voucher',
                )
            if getattr(voucher_obj, 'effective_to', None) and current_dt > voucher_obj.effective_to:
                raise PricingValidationError(
                    'VOUCHER_EXPIRED',
                    f'Voucher {voucher_obj.code} đã hết hạn sử dụng.',
                    field='voucher',
                )
            qty_total = getattr(voucher_obj, 'quantity_total', None)
            if qty_total is not None and int(getattr(voucher_obj, 'quantity_redeemed', 0) or 0) >= int(qty_total):
                raise PricingValidationError(
                    'VOUCHER_EXHAUSTED',
                    f'Voucher {voucher_obj.code} đã hết lượt phát trên hệ thống.',
                    field='voucher',
                )
            raise PricingValidationError(
                'VOUCHER_NOT_OWNED',
                f'Bạn chưa lưu mã voucher "{voucher_obj.code}" trong ví. Vui lòng lưu/đổi voucher trước khi áp dụng.',
                field='voucher',
            )
        raise PricingValidationError(
            'VOUCHER_INVALID',
            f'Mã voucher "{raw}" không hợp lệ hoặc không tồn tại.',
            field='voucher',
        )
    return uv


def _validate_single_voucher(uv, *, customer, tour_obj, subtotal, is_flash_sale, device_id, now):
    v = uv.voucher
    if (
        not getattr(v, 'is_active', True)
        or getattr(v, 'deleted_at', None) is not None
        or getattr(v, 'approval_status', 'approved') != 'approved'
    ):
        raise PricingValidationError('VOUCHER_INACTIVE', f'Voucher {v.code} hiện không còn hiệu lực.', field='voucher')
    if getattr(v, 'reward_type', 'discount') in ('gift', 'donation'):
        raise PricingValidationError(
            'VOUCHER_NOT_APPLICABLE_TO_BOOKING',
            f'Mã {v.code} là quà tặng/quyên góp, không thể áp dụng giảm giá đơn đặt tour.',
            field='voucher',
        )
    if getattr(v, 'effective_from', None) and now < v.effective_from:
        raise PricingValidationError('VOUCHER_NOT_STARTED', f'Voucher {v.code} chưa đến thời gian áp dụng.', field='voucher')
    if getattr(v, 'effective_to', None) and now > v.effective_to:
        raise PricingValidationError('VOUCHER_EXPIRED', f'Voucher {v.code} đã hết hạn sử dụng.', field='voucher')

    valid_days = getattr(v, 'valid_days', None)
    acquired_at = getattr(uv, 'acquired_at', None)
    if valid_days and acquired_at and now > (acquired_at + datetime.timedelta(days=int(valid_days))):
        raise PricingValidationError(
            'VOUCHER_EXPIRED',
            f'Voucher {v.code} đã hết thời hạn {int(valid_days)} ngày kể từ khi nhận.',
            field='voucher',
        )

    if isinstance(v, Vouchers) and getattr(v, 'per_user_limit', None) is not None:
        used_by_user = UserVouchers.objects.filter(
            user=customer,
            voucher=v,
            status='used',
        ).count()
        if used_by_user >= int(v.per_user_limit):
            raise PricingValidationError(
                'VOUCHER_USER_LIMIT_REACHED',
                f'Bạn đã dùng hết giới hạn {int(v.per_user_limit)} lượt cho voucher {v.code}.',
                field='voucher',
            )

    tour_type = getattr(tour_obj, 'tour_type', 'shared')
    applicable_types = getattr(v, 'applicable_tour_types', None) or []
    if applicable_types and tour_type not in applicable_types:
        raise PricingValidationError(
            'VOUCHER_TOUR_TYPE_NOT_ALLOWED',
            f'Voucher {v.code} không áp dụng cho loại tour {tour_type}.',
            field='voucher',
        )
    if getattr(v, 'applicable_tour_id', None) and v.applicable_tour_id != tour_obj.id:
        raise PricingValidationError('VOUCHER_TOUR_NOT_ALLOWED', f'Voucher {v.code} không áp dụng cho tour này.', field='voucher')
    if getattr(v, 'vendor_id', None) and getattr(tour_obj, 'vendor_id', None) != v.vendor_id:
        raise PricingValidationError('VOUCHER_VENDOR_MISMATCH', f'Voucher {v.code} chỉ áp dụng cho nhà cung cấp phát hành.', field='voucher')

    min_order = getattr(v, 'min_order_value', None)
    if min_order is not None and Decimal(str(min_order)) > 0 and Decimal(str(subtotal)) < Decimal(str(min_order)):
        raise PricingValidationError(
            'VOUCHER_MIN_ORDER_NOT_MET',
            f'Đơn đặt chưa đạt giá trị tối thiểu {int(Decimal(str(min_order))):,} đ để dùng {v.code}.',
            field='voucher',
        )

    funding_source = getattr(v, 'funding_source', 'platform')
    if funding_source in ('platform', 'eco_budget') and is_flash_sale and not getattr(v, 'stackable_with_flash', False):
        raise PricingValidationError(
            'VOUCHER_NOT_STACKABLE_WITH_FLASH',
            'Voucher sàn/quỹ Eco không được dùng chung với giá Flash Sale.',
            field='platform_voucher_code',
        )

    # Quy tắc đặc biệt cho SR-NEW-10K và SR-REF-10K (Mục 8)
    if v.code in ('SR-NEW-10K', 'SR-REF-10K'):
        if v.code == 'SR-NEW-10K' and not getattr(customer, 'phone_verified_at', None):
            raise PricingValidationError(
                'PHONE_NOT_VERIFIED',
                f'Voucher {v.code} yêu cầu xác minh số điện thoại trước khi sử dụng.',
                field='voucher',
            )
        phone = getattr(customer, 'phone', None)
        if v.code == 'SR-REF-10K' and not (phone or '').strip():
            raise PricingValidationError(
                'ACCOUNT_PHONE_REQUIRED',
                'Vui lòng thêm số điện thoại trong Hồ sơ để dùng voucher SR-REF-10K.',
                field='voucher',
            )
        if phone and VoucherClaims.objects.filter(voucher_code=v.code, phone=phone).exists():
            raise PricingValidationError(
                'VOUCHER_PHONE_ALREADY_CLAIMED',
                f'Số điện thoại này đã sử dụng ưu đãi {v.code} trước đó.',
                field='voucher',
            )
        if device_id and VoucherClaims.objects.filter(voucher_code=v.code, device_id=device_id).exists():
            raise PricingValidationError(
                'VOUCHER_DEVICE_ALREADY_CLAIMED',
                f'Thiết bị này đã sử dụng ưu đãi {v.code} trước đó.',
                field='device_id',
            )

    if v.code == 'SR-NEW-10K':
        has_completed = OrderVendors.objects.filter(
            order__customer=customer,
            status='completed',
        ).exists()
        if has_completed:
            raise PricingValidationError(
                'VOUCHER_FIRST_ORDER_ONLY',
                'Voucher SR-NEW-10K chỉ áp dụng cho khách hàng chưa có đơn hoàn tất.',
                field='voucher',
            )

    if v.code == 'SR-REF-10K':
        month_ago = now - datetime.timedelta(days=30)
        recent_claims = VoucherClaims.objects.filter(
            voucher_code='SR-REF-10K',
            user=customer,
            claimed_at__gte=month_ago,
        ).count()
        if recent_claims >= 5:
            raise PricingValidationError(
                'REFERRAL_MONTHLY_LIMIT_EXCEEDED',
                'Bạn đã đạt giới hạn tối đa 5 lượt ưu đãi giới thiệu mỗi tháng.',
                field='voucher',
            )


def resolve_and_validate_booking_vouchers(
    *,
    customer,
    tour_obj,
    subtotal,
    platform_voucher_code=None,
    vendor_voucher_code=None,
    legacy_voucher_code=None,
    is_flash_sale=False,
    device_id=None,
    now=None,
    consume=True,
):
    """
    Validate up to 1 platform/eco voucher + 1 vendor voucher per sub-order (Section 8).
    Marks validated UserVouchers as used and records VoucherClaims for anti-abuse.
    consume=False validates a price preview without consuming vouchers or claims.
    """
    current_dt = now or timezone.now()
    clean_platform = str(platform_voucher_code or '').strip()
    clean_vendor = str(vendor_voucher_code or '').strip()
    clean_legacy = str(legacy_voucher_code or '').strip()

    # Prevent stacking multiple distinct codes through legacy + explicit fields
    if clean_legacy and (clean_platform or clean_vendor):
        if clean_legacy not in {clean_platform, clean_vendor}:
            raise PricingValidationError(
                'VOUCHER_STACKING_NOT_ALLOWED',
                'Không được áp dụng nhiều mã voucher cùng loại trên một đơn hàng.',
                field='voucher',
            )

    p_uv = _lock_unused_user_voucher(customer, clean_platform, now=current_dt)
    v_uv = _lock_unused_user_voucher(customer, clean_vendor, now=current_dt)

    if clean_legacy and not (p_uv or v_uv):
        legacy_uv = _lock_unused_user_voucher(customer, clean_legacy, now=current_dt)
        src = getattr(legacy_uv.voucher, 'funding_source', 'platform')
        if src == 'vendor':
            v_uv = legacy_uv
        else:
            p_uv = legacy_uv

    if p_uv and v_uv:
        p_id = getattr(p_uv, 'id', None)
        v_id = getattr(v_uv, 'id', None)
        p_vid = getattr(p_uv, 'voucher_id', None) or getattr(p_uv.voucher, 'id', None)
        v_vid = getattr(v_uv, 'voucher_id', None) or getattr(v_uv.voucher, 'id', None)
        if (p_id is not None and p_id == v_id) or (p_vid is not None and p_vid == v_vid):
            raise PricingValidationError(
                'VOUCHER_STACKING_NOT_ALLOWED',
                'Không thể áp dụng trùng lặp cùng một mã voucher trên một đơn hàng.',
                field='voucher',
            )

    if p_uv and getattr(p_uv.voucher, 'funding_source', 'platform') == 'vendor':
        raise PricingValidationError(
            'INVALID_PLATFORM_VOUCHER',
            'Mã truyền vào platform_voucher_code không phải voucher sàn.',
            field='platform_voucher_code',
        )
    if v_uv and getattr(v_uv.voucher, 'funding_source', 'platform') != 'vendor':
        raise PricingValidationError(
            'INVALID_VENDOR_VOUCHER',
            'Mã truyền vào vendor_voucher_code không phải voucher của nhà cung cấp.',
            field='vendor_voucher_code',
        )

    for uv in (v_uv, p_uv):
        if uv is None:
            continue
        _validate_single_voucher(
            uv,
            customer=customer,
            tour_obj=tour_obj,
            subtotal=subtotal,
            is_flash_sale=is_flash_sale,
            device_id=device_id,
            now=current_dt,
        )
        if not consume:
            continue
        uv.status = 'used'
        uv.used_at = current_dt
        uv.save(update_fields=['status', 'used_at'])
        if uv.voucher.code in ('SR-NEW-10K', 'SR-REF-10K'):
            VoucherClaims.objects.create(
                voucher_code=uv.voucher.code,
                user=customer,
                phone=getattr(customer, 'phone', None),
                device_id=device_id,
            )

    return {
        'platform_user_voucher': p_uv,
        'vendor_user_voucher': v_uv,
        'platform_voucher': p_uv.voucher if p_uv else None,
        'vendor_voucher': v_uv.voucher if v_uv else None,
    }


def issue_event_voucher(*, trigger, user, vendor=None, now=None):
    """
    Auto-issue event vouchers (SR-BACK-5P, SR-REV-10K, SR-REF-10K, SR-WX-105)
    when the corresponding lifecycle event occurs (Section 8).
    Enforces validity window, quantity_total, and per_user_limit atomically.
    """
    current_dt = now or timezone.now()
    q = Vouchers.objects.filter(
        trigger=trigger,
        is_active=True,
        approval_status='approved',
        deleted_at__isnull=True,
    ).filter(
        Q(effective_from__isnull=True) | Q(effective_from__lte=current_dt)
    ).filter(
        Q(effective_to__isnull=True) | Q(effective_to__gte=current_dt)
    )
    if vendor is not None:
        q = q.filter(Q(vendor=vendor) | Q(vendor__isnull=True))
    candidate = q.order_by('-vendor_id', 'id').first()
    if not candidate:
        return None
    with transaction.atomic():
        voucher = Vouchers.objects.select_for_update().filter(
            pk=candidate.pk,
            is_active=True,
            approval_status='approved',
            deleted_at__isnull=True,
        ).first()
        if not voucher:
            return None
        if voucher.effective_from and voucher.effective_from > current_dt:
            return None
        if voucher.effective_to and voucher.effective_to < current_dt:
            return None
        if voucher.quantity_total is not None and (voucher.quantity_redeemed or 0) >= voucher.quantity_total:
            return None
        limit = voucher.per_user_limit
        if limit is not None:
            owned = UserVouchers.objects.filter(user=user, voucher=voucher).count()
            if owned >= int(limit):
                return None
        uv = UserVouchers.objects.create(
            user=user,
            voucher=voucher,
            status='unused',
            acquired_at=current_dt,
        )
        Vouchers.objects.filter(pk=voucher.pk).update(
            quantity_redeemed=F('quantity_redeemed') + 1
        )
        return uv
