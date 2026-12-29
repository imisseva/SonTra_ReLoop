import datetime
import random
from decimal import Decimal

from django.db import transaction
from django.db.models import F, Sum
from django.utils import timezone

from apps.accounts.models import Users
from apps.orders.models import OrderItems, OrderVendors, Orders, VoucherClaims
from apps.orders.services import voucher_service
from apps.tours.models import TourParticipants, TourSchedules, Tours
from apps.tours.services.pricing_engine import (
    PricingValidationError,
    _compute_voucher_discount,
    calculate_tour_pricing,
    get_active_pricing_config,
    validate_platform_and_combined_discount,
)
from apps.tours.services.tour_cache import invalidate_public_tour_cache
from apps.tours.services.tour_validation import (
    TourValidationError,
    validate_booking_steps,
    validate_customer_schedule_conflicts,
)


def _resolve_cart_voucher(
    *,
    customer,
    raw_code,
    resolved_items,
    total_subtotal,
    has_flash_sale,
    device_id,
    now,
    consume,
):
    if not raw_code or not str(raw_code).strip():
        return None, 0, []

    uv = voucher_service._lock_unused_user_voucher(customer, raw_code)
    v = uv.voucher

    v_vendor_id = getattr(v, 'vendor_id', None)
    v_tour_id = getattr(v, 'applicable_tour_id', None)
    v_tour_types = getattr(v, 'applicable_tour_types', None) or []

    eligible_indices = []
    for idx, it in enumerate(resolved_items):
        tour_obj = it['tour']
        if v_vendor_id is not None and getattr(tour_obj, 'vendor_id', None) != v_vendor_id:
            continue
        if v_tour_id is not None and tour_obj.id != v_tour_id:
            continue
        if v_tour_types and getattr(tour_obj, 'tour_type', 'shared') not in v_tour_types:
            continue
        eligible_indices.append(idx)

    if not eligible_indices:
        if v_vendor_id is not None:
            raise PricingValidationError(
                'VOUCHER_VENDOR_MISMATCH',
                f'Voucher {v.code} chỉ áp dụng cho nhà cung cấp phát hành (không có tour phù hợp trong giỏ).',
                field='voucher',
            )
        if v_tour_id is not None:
            raise PricingValidationError(
                'VOUCHER_TOUR_NOT_ALLOWED',
                f'Voucher {v.code} không áp dụng cho các tour đang chọn trong giỏ.',
                field='voucher',
            )
        raise PricingValidationError(
            'VOUCHER_TOUR_TYPE_NOT_ALLOWED',
            f'Voucher {v.code} không áp dụng cho loại tour trong giỏ.',
            field='voucher',
        )

    is_scoped = v_vendor_id is not None or v_tour_id is not None
    eligible_items = [resolved_items[idx] for idx in eligible_indices]
    eligible_subtotal = sum(it['subtotal'] for it in eligible_items)
    eligible_has_flash = (
        any(it['campaign_item'] is not None for it in eligible_items)
        if is_scoped
        else has_flash_sale
    )

    voucher_service._validate_single_voucher(
        uv,
        customer=customer,
        tour_obj=eligible_items[0]['tour'],
        subtotal=eligible_subtotal,
        is_flash_sale=eligible_has_flash,
        device_id=device_id,
        now=now,
    )

    discount = int(_compute_voucher_discount(v, Decimal(eligible_subtotal)))
    if consume:
        uv.status = 'used'
        uv.used_at = now
        uv.save(update_fields=['status', 'used_at'])
        if v.code in ('SR-NEW-10K', 'SR-REF-10K'):
            VoucherClaims.objects.create(
                voucher_code=v.code,
                user=customer,
                phone=getattr(customer, 'phone', None),
                device_id=device_id,
            )

    return uv, discount, eligible_indices


def _allocate_proportionally(total_amount, weights):
    if not weights:
        return []
    total_weight = sum(max(0, int(w)) for w in weights)
    if total_amount <= 0 or total_weight <= 0:
        return [0 for _ in weights]
    allocated = []
    remaining = int(total_amount)
    for idx, w in enumerate(weights):
        if idx == len(weights) - 1:
            allocated.append(remaining)
        else:
            share = int(round(int(total_amount) * max(0, int(w)) / total_weight))
            share = min(share, remaining)
            allocated.append(share)
            remaining -= share
    return allocated


class CartService:
    @classmethod
    def _evaluate_items(cls, *, raw_items, customer, health_declared, lock, now):
        from apps.flash_sales.models import CampaignItems
        from apps.flash_sales.services.flash_sale_service import FlashSaleService
        from apps.flash_sales.services.pricing import calculate_tiered_quote, resolve_tour_floor_price

        tour_ids = list({int(it['tour_id']) for it in raw_items})
        schedule_ids = sorted({int(it['schedule_id']) for it in raw_items})
        campaign_ids = sorted({int(it['campaign_item_id']) for it in raw_items if it.get('campaign_item_id')})

        tours_map = {
            t.id: t
            for t in Tours.objects.select_related('vendor').filter(
                id__in=tour_ids, status='published', deleted_at__isnull=True
            )
        }

        if lock:
            schedules_qs = TourSchedules.objects.select_for_update().filter(id__in=schedule_ids).order_by('id')
        else:
            schedules_qs = TourSchedules.objects.filter(id__in=schedule_ids)
        schedules_map = {s.id: s for s in schedules_qs}

        campaign_map = {}
        if campaign_ids:
            if lock:
                ci_qs = (
                    CampaignItems.objects.select_for_update()
                    .select_related('session', 'session__campaign')
                    .filter(id__in=campaign_ids)
                    .order_by('id')
                )
            else:
                ci_qs = (
                    CampaignItems.objects.select_related('session', 'session__campaign')
                    .filter(id__in=campaign_ids)
                )
            campaign_map = {ci.id: ci for ci in ci_qs}

        resolved = []
        campaign_cart_tickets = {}
        for raw_item in raw_items:
            tid = int(raw_item['tour_id'])
            sid = int(raw_item['schedule_id'])
            adults = int(raw_item.get('adults_count', 1))
            children = int(raw_item.get('children_count', 0))
            cid = raw_item.get('campaign_item_id')
            cid = int(cid) if cid is not None else None

            tour_obj = tours_map.get(tid)
            if not tour_obj:
                raise ValueError(f'Tour #{tid} không còn mở bán hoặc không tồn tại.')
            sch = schedules_map.get(sid)
            if not sch or sch.tour_id != tid:
                raise ValueError(f'Không tìm thấy lịch khởi hành cho tour "{tour_obj.title}".')
            if getattr(tour_obj, 'tour_type', None) == 'individual' and children > 0:
                raise ValueError(f'Tour cá nhân "{tour_obj.title}" không áp dụng vé trẻ em.')

            validate_booking_steps(
                schedule=sch,
                tour=tour_obj,
                adults_count=adults,
                children_count=children,
                participants=None,
                health_declared=health_declared,
                expected_price=None,
                current_price=None,
                now=timezone.localtime(),
            )

            guests = adults + children
            campaign_obj = None
            flash_breakdown = None
            pricing_snapshot = None

            if cid is not None:
                campaign_obj = campaign_map.get(cid)
                if not campaign_obj or campaign_obj.tour_id != tour_obj.id:
                    raise ValueError(f'Suất ưu đãi Flash Sale không hợp lệ cho "{tour_obj.title}".')
                if campaign_obj.status != 'approved':
                    raise ValueError(f'Suất ưu đãi Flash Sale của "{tour_obj.title}" chưa được phê duyệt.')
                session = campaign_obj.session
                if lock and session:
                    FlashSaleService.maybe_auto_extend_session(session, now)
                if (
                    not session
                    or session.campaign.status != 'active'
                    or session.status not in ('active', 'upcoming')
                    or not (session.start_time <= now <= session.end_time)
                ):
                    raise ValueError(f'Phiên Flash Sale cho "{tour_obj.title}" chưa bắt đầu hoặc đã kết thúc.')

                max_per_customer = FlashSaleService.get_max_tickets_per_customer()
                campaign_cart_tickets[cid] = campaign_cart_tickets.get(cid, 0) + guests
                if customer is not None and getattr(customer, 'id', None):
                    raw_booked = (
                        OrderItems.objects.filter(
                            campaign_item=campaign_obj,
                            order_vendor__order__customer=customer,
                        )
                        .exclude(order_vendor__status='cancelled')
                        .exclude(order_vendor__order__payment_status__in=['failed', 'refunded'])
                        .aggregate(total=Sum('quantity'))
                        .get('total')
                    )
                    already_booked = int(raw_booked) if isinstance(raw_booked, (int, float)) else 0
                    if already_booked + campaign_cart_tickets[cid] > max_per_customer:
                        remaining_quota = max(0, max_per_customer - already_booked)
                        raise ValueError(
                            f'Mỗi khách chỉ được đặt tối đa {max_per_customer} vé Flash Sale cho "{tour_obj.title}" '
                            f'(còn đặt được {remaining_quota} vé).'
                        )

                quote = calculate_tiered_quote(
                    campaign_obj, adults, children, floor_price=resolve_tour_floor_price(tour_obj)
                )
                item_subtotal = int(quote['grand_total'])
                unit_price = int(quote['effective_unit_price'])
                flash_breakdown = quote['breakdown']
                pricing_snapshot = {'flash_sale_breakdown': flash_breakdown}
            else:
                pricing_res = calculate_tour_pricing(
                    tour=tour_obj,
                    adults_count=adults,
                    children_count=children,
                    at_time=now,
                )
                item_subtotal = int(pricing_res['price_vendor_net'])
                unit_price = int(sch.price if sch.price is not None else (tour_obj.base_price or tour_obj.price))
                pricing_snapshot = pricing_res['pricing_snapshot']

            resolved.append({
                'tour': tour_obj,
                'schedule': sch,
                'campaign_item': campaign_obj,
                'adults_count': adults,
                'children_count': children,
                'guests': guests,
                'unit_price': unit_price,
                'subtotal': item_subtotal,
                'flash_breakdown': flash_breakdown,
                'pricing_snapshot': pricing_snapshot,
            })

        validate_customer_schedule_conflicts(
            customer,
            [it['schedule'] for it in resolved],
            lock_customer=lock,
            users_model=Users,
            order_items_model=OrderItems,
        )

        return resolved

    @staticmethod
    def _extract_cart_voucher_codes(data):
        clean_legacy = str(data.get('voucher_code') or '').strip()
        clean_platform = str(data.get('platform_voucher_code') or '').strip()
        clean_vendor = str(data.get('vendor_voucher_code') or '').strip()
        if clean_legacy and (clean_platform or clean_vendor):
            if clean_legacy not in {clean_platform, clean_vendor}:
                raise PricingValidationError(
                    'VOUCHER_STACKING_NOT_ALLOWED',
                    'Không được áp dụng nhiều mã voucher cùng loại trên một đơn giỏ hàng.',
                    field='voucher',
                )
        return clean_platform, clean_vendor, clean_legacy

    @classmethod
    def _apply_cart_vouchers(
        cls,
        *,
        customer,
        data,
        resolved,
        subtotal,
        has_flash,
        use_points,
        now,
        consume,
    ):
        clean_platform, clean_vendor, clean_legacy = cls._extract_cart_voucher_codes(data)
        device_id = data.get('device_id')

        vendor_uv = None
        vendor_disc = 0
        vendor_indices = []
        platform_uv = None
        platform_disc = 0
        platform_indices = []

        if clean_vendor:
            vendor_uv, vendor_disc, vendor_indices = _resolve_cart_voucher(
                customer=customer,
                raw_code=clean_vendor,
                resolved_items=resolved,
                total_subtotal=subtotal,
                has_flash_sale=has_flash,
                device_id=device_id,
                now=now,
                consume=False,
            )
            if getattr(vendor_uv.voucher, 'funding_source', 'platform') != 'vendor':
                raise PricingValidationError(
                    'INVALID_VENDOR_VOUCHER',
                    'Mã truyền vào vendor_voucher_code không phải voucher của nhà cung cấp.',
                    field='vendor_voucher_code',
                )

        if clean_platform:
            platform_uv, platform_disc, platform_indices = _resolve_cart_voucher(
                customer=customer,
                raw_code=clean_platform,
                resolved_items=resolved,
                total_subtotal=subtotal,
                has_flash_sale=has_flash,
                device_id=device_id,
                now=now,
                consume=False,
            )
            if getattr(platform_uv.voucher, 'funding_source', 'platform') == 'vendor':
                raise PricingValidationError(
                    'INVALID_PLATFORM_VOUCHER',
                    'Mã truyền vào platform_voucher_code không phải voucher sàn.',
                    field='platform_voucher_code',
                )

        if clean_legacy and not (vendor_uv or platform_uv):
            leg_uv, leg_disc, leg_indices = _resolve_cart_voucher(
                customer=customer,
                raw_code=clean_legacy,
                resolved_items=resolved,
                total_subtotal=subtotal,
                has_flash_sale=has_flash,
                device_id=device_id,
                now=now,
                consume=False,
            )
            if getattr(leg_uv.voucher, 'funding_source', 'platform') == 'vendor':
                vendor_uv, vendor_disc, vendor_indices = leg_uv, leg_disc, leg_indices
            else:
                platform_uv, platform_disc, platform_indices = leg_uv, leg_disc, leg_indices

        if vendor_uv and platform_uv:
            if (getattr(vendor_uv, 'id', None) is not None and vendor_uv.id == getattr(platform_uv, 'id', None)) or (
                getattr(vendor_uv.voucher, 'id', None) is not None
                and vendor_uv.voucher.id == getattr(platform_uv.voucher, 'id', None)
            ):
                raise PricingValidationError(
                    'VOUCHER_STACKING_NOT_ALLOWED',
                    'Không thể áp dụng trùng lặp cùng một mã voucher trên một đơn giỏ hàng.',
                    field='voucher',
                )

        if vendor_uv is None and platform_uv is None and not use_points:
            return {
                'vendor_uv': None,
                'platform_uv': None,
                'vendor_discount': 0,
                'platform_voucher_discount': 0,
                'voucher_discount': 0,
                'points_discount': 0,
                'vendor_allocs': [0 for _ in resolved],
                'platform_allocs': [0 for _ in resolved],
                'vendor_indices': [],
                'platform_indices': [],
                'applied_label': '',
            }

        from apps.tours.services import pricing_engine
        cfg = pricing_engine.get_active_pricing_config(at_time=now)
        default_floor = Decimal(str(cfg.get('default_floor_price', 170000)))
        default_platform_rate = Decimal(str(cfg.get('platform_rate', 0.05)))

        # Allocate vendor discount and enforce per-item floor_price
        vendor_set = set(vendor_indices)
        vendor_allocs = _allocate_proportionally(
            vendor_disc,
            [it['subtotal'] if idx in vendor_set else 0 for idx, it in enumerate(resolved)],
        )
        if vendor_disc > 0:
            for idx in vendor_indices:
                it = resolved[idx]
                item_floor = Decimal(str(getattr(it['tour'], 'floor_price', None) or default_floor))
                net_after_v = max(0, it['subtotal'] - vendor_allocs[idx])
                guests = max(1, int(it['guests']))
                if (Decimal(net_after_v) / Decimal(guests)) < item_floor:
                    raise PricingValidationError(
                        'PRICE_BELOW_FLOOR',
                        f'Giá sau giảm cho "{it["tour"].title}" ({int(Decimal(net_after_v) / Decimal(guests)):,} đ/khách) thấp hơn giá sàn ({int(item_floor):,} đ).',
                        field='voucher',
                    )

        # Recompute platform voucher on eligible net amount after vendor discount
        platform_set = set(platform_indices)
        if platform_uv is not None:
            eligible_net = sum(
                max(0, resolved[idx]['subtotal'] - vendor_allocs[idx])
                for idx in platform_indices
            )
            platform_disc = int(_compute_voucher_discount(platform_uv.voucher, Decimal(eligible_net)))
            # Weighted platform rate (use lowest rate among eligible vendors to stay conservative)
            eff_rates = []
            for idx in platform_indices:
                v_obj = getattr(resolved[idx]['tour'], 'vendor', None)
                override = getattr(v_obj, 'commission_rate', None) if v_obj else None
                eff_rates.append(Decimal(str(override if override is not None else default_platform_rate)))
            effective_platform_rate = min(eff_rates) if eff_rates else default_platform_rate
        else:
            eligible_net = max(0, subtotal - vendor_disc)
            effective_platform_rate = default_platform_rate

        voucher_discount = vendor_disc + platform_disc
        points_discount = 0
        if use_points:
            points_discount = min(40000, max(0, subtotal - voucher_discount))

        validate_platform_and_combined_discount(
            subtotal_before_vouchers=Decimal(subtotal),
            price_vendor_net=Decimal(eligible_net),
            vendor_discount=Decimal(vendor_disc),
            platform_voucher=platform_uv.voucher if platform_uv else None,
            platform_voucher_discount=Decimal(platform_disc),
            eco_points_discount=Decimal(points_discount),
            platform_rate=effective_platform_rate,
        )

        if consume:
            for uv_to_use in (vendor_uv, platform_uv):
                if uv_to_use is None:
                    continue
                uv_to_use.status = 'used'
                uv_to_use.used_at = now
                uv_to_use.save(update_fields=['status', 'used_at'])
                if uv_to_use.voucher.code in ('SR-NEW-10K', 'SR-REF-10K'):
                    VoucherClaims.objects.create(
                        voucher_code=uv_to_use.voucher.code,
                        user=customer,
                        phone=getattr(customer, 'phone', None),
                        device_id=device_id,
                    )

        platform_allocs = _allocate_proportionally(
            platform_disc,
            [max(0, resolved[idx]['subtotal'] - vendor_allocs[idx]) if idx in platform_set else 0 for idx in range(len(resolved))],
        )
        applied_label = ' + '.join(
            uv.voucher.code for uv in (vendor_uv, platform_uv) if uv is not None
        )
        return {
            'vendor_uv': vendor_uv,
            'platform_uv': platform_uv,
            'vendor_discount': vendor_disc,
            'platform_voucher_discount': platform_disc,
            'voucher_discount': voucher_discount,
            'points_discount': points_discount,
            'vendor_allocs': vendor_allocs,
            'platform_allocs': platform_allocs,
            'vendor_indices': vendor_indices,
            'platform_indices': platform_indices,
            'applied_label': applied_label or clean_legacy or clean_platform or clean_vendor,
        }

    @classmethod
    def quote_cart(cls, data, *, customer):
        if not customer or not getattr(customer, 'is_authenticated', False):
            raise ValueError('Vui lòng đăng nhập lại để xem báo giá giỏ hàng.')

        now = timezone.now()
        use_points = bool(data.get('use_points_discount'))

        with transaction.atomic():
            resolved = cls._evaluate_items(
                raw_items=data['items'],
                customer=customer,
                health_declared=True,
                lock=False,
                now=now,
            )
            subtotal = sum(it['subtotal'] for it in resolved)
            has_flash = any(it['campaign_item'] is not None for it in resolved)

            if use_points:
                current_points = int(getattr(customer, 'total_eco_points', 0) or 0)
                if current_points < 200:
                    raise ValueError('Số dư RE-Points không đủ 200 điểm để áp dụng giảm giá.')

            voucher_res = cls._apply_cart_vouchers(
                customer=customer,
                data=data,
                resolved=resolved,
                subtotal=subtotal,
                has_flash=has_flash,
                use_points=use_points,
                now=now,
                consume=False,
            )
            voucher_discount = voucher_res['voucher_discount']
            points_discount = voucher_res['points_discount']
            raw_voucher = voucher_res['applied_label']

            total_discount = min(subtotal, voucher_discount + points_discount)
            grand_total = max(0, subtotal - total_discount)

        return {
            'items': [
                {
                    'tour_id': it['tour'].id,
                    'schedule_id': it['schedule'].id,
                    'tour_title': it['tour'].title,
                    'adults_count': it['adults_count'],
                    'children_count': it['children_count'],
                    'unit_price': it['unit_price'],
                    'subtotal': it['subtotal'],
                    'remaining_slots': it['schedule'].remaining_slots,
                    'is_flash_sale': it['campaign_item'] is not None,
                    'flash_sale_breakdown': it['flash_breakdown'],
                }
                for it in resolved
            ],
            'subtotal': subtotal,
            'voucher_discount': voucher_discount,
            'points_discount': points_discount,
            'discount_amount': total_discount,
            'grand_total': grand_total,
            'voucher_code': raw_voucher,
        }

    @classmethod
    def checkout_cart(cls, data, *, customer):
        if not customer or not getattr(customer, 'is_authenticated', False) or not getattr(customer, 'is_active', True):
            raise ValueError('Vui lòng đăng nhập lại để đặt tour.')

        payment_method = data.get('payment_method', 'payos')
        if payment_method not in ('payos', 'paypal', 'vnpay'):
            raise ValueError('Phương thức thanh toán không hợp lệ.')
        if payment_method == 'paypal':
            from apps.payments.services.paypal_client import PayPalClient
            PayPalClient()
        elif payment_method == 'vnpay':
            from apps.payments.services import vnpay_service
            if not vnpay_service.is_configured():
                raise ValueError('Cổng thanh toán VNPAY Sandbox chưa được cấu hình trên máy chủ.')

        from apps.payments.services.booking_expiry import expire_unpaid_bookings
        expire_unpaid_bookings()

        now = timezone.now()
        use_points = bool(data.get('use_points_discount'))
        customer_name = data['customer_name'].strip()
        customer_phone = data['customer_phone'].strip()
        customer_email = (data.get('customer_email') or getattr(customer, 'email', '') or '').strip()
        pickup_location = (data.get('pickup_location') or 'Trung tâm Đà Nẵng').strip() or 'Trung tâm Đà Nẵng'
        special_notes = (data.get('special_notes') or '').strip()

        with transaction.atomic():
            resolved = cls._evaluate_items(
                raw_items=data['items'],
                customer=customer,
                health_declared=bool(data.get('health_declared', False)),
                lock=True,
                now=now,
            )

            subtotal = sum(it['subtotal'] for it in resolved)
            has_flash = any(it['campaign_item'] is not None for it in resolved)

            locked_customer = None
            if use_points:
                locked_customer = Users.objects.select_for_update().filter(id=customer.id).first() or customer
                current_points = int(getattr(locked_customer, 'total_eco_points', 0) or 0)
                if current_points < 200:
                    raise ValueError('Số dư RE-Points không đủ 200 điểm để áp dụng giảm giá.')

            voucher_res = cls._apply_cart_vouchers(
                customer=customer,
                data=data,
                resolved=resolved,
                subtotal=subtotal,
                has_flash=has_flash,
                use_points=use_points,
                now=now,
                consume=True,
            )
            vendor_uv = voucher_res['vendor_uv']
            platform_uv = voucher_res['platform_uv']
            applied_uv = vendor_uv or platform_uv
            voucher_discount = voucher_res['voucher_discount']
            points_discount = voucher_res['points_discount']
            vendor_allocations = voucher_res['vendor_allocs']
            platform_allocations = voucher_res['platform_allocs']
            vendor_anchor_idx = voucher_res['vendor_indices'][0] if voucher_res['vendor_indices'] else -1
            platform_anchor_idx = voucher_res['platform_indices'][0] if voucher_res['platform_indices'] else -1
            raw_voucher = voucher_res['applied_label']

            total_discount = min(subtotal, voucher_discount + points_discount)
            grand_total = max(0, subtotal - total_discount)

            expected_total = data.get('expected_total_price')
            if expected_total is not None and int(Decimal(str(expected_total))) != grand_total:
                if has_flash:
                    from apps.flash_sales.services.pricing import FlashSalePriceChangedError
                    formatted_total = f'{grand_total:,}'.replace(',', '.')
                    raise FlashSalePriceChangedError(
                        f'Giá tour trong giỏ vừa thay đổi. Tổng thanh toán mới là {formatted_total} đ.',
                        payload={'new_total_price': grand_total},
                    )
                raise TourValidationError(
                    'PRICE_CHANGED',
                    'Tổng tiền giỏ hàng đã thay đổi so với lúc bạn xem. Vui lòng kiểm tra lại.',
                    field='expected_total_price',
                    status_code=409,
                )

            # Update Flash Sale sold_quantity & TourSchedules booked_count
            for it in resolved:
                sch = it['schedule']
                sch.booked_count += it['guests']
                if sch.booked_count >= sch.max_capacity:
                    sch.status = 'full'
                sch.save(update_fields=['booked_count', 'status', 'updated_at'])

                ci = it['campaign_item']
                if ci is not None:
                    ci.sold_quantity = F('sold_quantity') + it['guests']
                    ci.save(update_fields=['sold_quantity', 'updated_at'])
                    ci.refresh_from_db()
                    from apps.flash_sales.services.realtime_stream import publish_flash_sale_event
                    ev_sid = getattr(ci, 'session_id', None) or getattr(getattr(ci, 'session', None), 'id', None)
                    ev_cid = ci.id
                    ev_tid = it['tour'].id
                    ev_sold = getattr(ci, 'sold_quantity', 0)
                    transaction.on_commit(
                        lambda s_id=ev_sid, c_id=ev_cid, t_id=ev_tid, sq=ev_sold: publish_flash_sale_event(
                            'slot_updated',
                            {
                                'session_id': s_id,
                                'campaign_item_id': c_id,
                                'tour_id': t_id,
                                'sold_quantity': sq,
                            },
                        )
                    )

            active_cfg = get_active_pricing_config(at_time=now)
            hold_mins = min(15, max(1, int(active_cfg.get('hold_minutes', 15))))
            rand_code = random.randint(100000, 999999)
            total_adults = sum(it['adults_count'] for it in resolved)
            total_children = sum(it['children_count'] for it in resolved)

            order = Orders.objects.create(
                customer=customer,
                order_code=f'ORD-2026-CRT{rand_code}',
                grand_total=Decimal(grand_total),
                payment_status='pending',
                expires_at=now + datetime.timedelta(minutes=hold_mins),
                shipping_address={
                    'is_cart_order': True,
                    'payment_method': payment_method,
                    'customer_name': customer_name,
                    'customer_phone': customer_phone,
                    'customer_email': customer_email,
                    'pickup_location': pickup_location,
                    'special_notes': special_notes,
                    'adults_count': total_adults,
                    'children_count': total_children,
                    'cart_items_count': len(resolved),
                    **({'voucher_code': raw_voucher, 'voucher_discount': voucher_discount} if voucher_discount else {}),
                    **({'points_discount': points_discount} if points_discount else {}),
                },
            )

            voucher_allocations = [
                vendor_allocations[idx] + platform_allocations[idx]
                for idx in range(len(resolved))
            ]
            points_allocations = _allocate_proportionally(
                points_discount,
                [max(0, it['subtotal'] - voucher_allocations[idx]) for idx, it in enumerate(resolved)],
            )
            item_discounts = [
                voucher_allocations[idx] + points_allocations[idx]
                for idx in range(len(resolved))
            ]

            first_ov = None
            for idx, it in enumerate(resolved):
                tour_obj = it['tour']
                sch = it['schedule']
                item_sub = it['subtotal']
                item_disc = item_discounts[idx]
                item_grand = max(0, item_sub - item_disc)

                ov_extra = {}
                if idx == vendor_anchor_idx and vendor_uv is not None:
                    ov_extra['vendor_user_voucher'] = vendor_uv
                    ov_extra['user_voucher'] = vendor_uv
                if idx == platform_anchor_idx and platform_uv is not None:
                    ov_extra['platform_user_voucher'] = platform_uv
                    ov_extra.setdefault('user_voucher', platform_uv)
                if item_disc > 0:
                    ov_extra['discount_amount'] = Decimal(item_disc)

                vendor_disc_for_item = vendor_allocations[idx]
                price_vendor_net = max(0, item_sub - vendor_disc_for_item)
                platform_disc_for_item = max(0, item_disc - vendor_disc_for_item)

                order_vendor = OrderVendors.objects.create(
                    order=order,
                    vendor=tour_obj.vendor,
                    guide=getattr(sch, 'guide', None),
                    scheduled_date=sch.departure_date,
                    subtotal=Decimal(item_grand),
                    price_vendor_net=Decimal(price_vendor_net),
                    platform_discount=Decimal(platform_disc_for_item),
                    status='waiting_payment',
                    **ov_extra,
                )
                if first_ov is None:
                    first_ov = order_vendor

                order_item = OrderItems.objects.create(
                    order_vendor=order_vendor,
                    item_type='tour',
                    tour_id=tour_obj.id,
                    campaign_item=it['campaign_item'],
                    tour_schedule=sch,
                    quantity=it['guests'],
                    unit_price=Decimal(it['unit_price']),
                    price_at_sale_time=Decimal(item_grand),
                    pricing_snapshot=it['pricing_snapshot'],
                )

                guest_rows = (
                    [{'full_name': customer_name, 'phone': customer_phone}]
                    if it['guests'] == 1
                    else [{} for _ in range(it['guests'])]
                )
                TourParticipants.objects.bulk_create([
                    TourParticipants(
                        tour_schedule=sch,
                        order_item=order_item,
                        participant_no=p_idx,
                        full_name=g.get('full_name'),
                        phone=g.get('phone'),
                    )
                    for p_idx, g in enumerate(guest_rows, start=1)
                ])

            if points_discount > 0 and first_ov is not None:
                from apps.gamification.models.gamification_models import PointsLedger
                PointsLedger.objects.create(
                    user=locked_customer or customer,
                    vendor=None,
                    points_change=-200,
                    reason=f'Đổi 200 RE-Points giảm giá giỏ hàng #{order.order_code}',
                    reference_type='booking_points_discount',
                    order_vendor=first_ov,
                )

            for tid in {it['tour'].id for it in resolved}:
                invalidate_public_tour_cache(tour_id=tid)

        payos_data = None
        payos_order_code = None
        payment_error = None
        if payment_method == 'payos':
            try:
                from apps.payments.models.payment_models import PaymentTransactions
                from apps.payments.services.payos_service import PayOSService

                payos_order_code = int(f'{order.id}{random.randint(100, 999)}')
                payos_items = [
                    {
                        'name': f"{it['tour'].title[:42]} ({it['guests']}k)"[:50],
                        'quantity': 1,
                        'price': max(0, it['subtotal'] - item_discounts[idx]),
                    }
                    for idx, it in enumerate(resolved)
                ]
                # Ensure sum of PayOS item prices matches grand_total exactly
                if sum(pi['price'] for pi in payos_items) != grand_total or grand_total <= 0:
                    payos_items = [{'name': f'Gio {len(resolved)} tour Son Tra'[:50], 'quantity': 1, 'price': int(grand_total)}]

                payos_res = PayOSService.create_payment_link(
                    order_code=payos_order_code,
                    amount=int(grand_total),
                    description=f'Gio {len(resolved)} tour #{rand_code}',
                    items=payos_items,
                )
                if payos_res.get('status') == 'success':
                    payos_data = payos_res.get('data')
                    PaymentTransactions.objects.create(
                        order=order,
                        payment_gateway='payos',
                        transaction_code=str(payos_order_code),
                        amount=Decimal(grand_total),
                        status='pending',
                        raw_response=payos_data,
                    )
                else:
                    payment_error = payos_res.get('message')
            except Exception as exc:
                payment_error = str(exc)

        return {
            'id': order.order_code,
            'order_id': order.id,
            'order_code': order.order_code,
            'customer_name': customer_name,
            'customer_phone': customer_phone,
            'customer_email': customer_email,
            'pickup_location': pickup_location,
            'items_count': len(resolved),
            'items': [
                {
                    'tour_id': it['tour'].id,
                    'tour_title': it['tour'].title,
                    'schedule_id': it['schedule'].id,
                    'departure_date': it['schedule'].departure_date.strftime('%d/%m/%Y'),
                    'adults_count': it['adults_count'],
                    'children_count': it['children_count'],
                    'subtotal': it['subtotal'],
                }
                for it in resolved
            ],
            'total_price': grand_total,
            'total_price_formatted': f'{grand_total:,} đ'.replace(',', '.'),
            'status': 'waiting_payment',
            'status_label': 'Chờ thanh toán',
            'payment_status': 'pending',
            'payment_method': (
                'PayPal Sandbox' if payment_method == 'paypal'
                else ('VNPAY Sandbox' if payment_method == 'vnpay' else 'PayOS VietQR')
            ),
            'payos': payos_data,
            'payos_order_code': payos_order_code,
            **({'payment_error': payment_error} if payment_error else {}),
            'created_at': timezone.now().strftime('%d/%m/%Y %H:%M'),
        }
