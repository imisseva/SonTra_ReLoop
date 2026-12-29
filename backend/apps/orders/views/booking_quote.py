from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.tours.models import Tours, TourSchedules
from apps.tours.services.pricing_engine import (
    PricingValidationError,
    _compute_voucher_discount,
    calculate_tour_pricing,
    get_active_pricing_config,
    validate_platform_and_combined_discount,
)
from apps.orders.services.voucher_service import resolve_and_validate_booking_vouchers


class BookingQuoteSerializer(serializers.Serializer):
    tour_id = serializers.IntegerField(min_value=1)
    schedule_id = serializers.IntegerField(min_value=1)
    adults_count = serializers.IntegerField(min_value=1, max_value=500)
    children_count = serializers.IntegerField(min_value=0, max_value=500, default=0)
    voucher_code = serializers.CharField(max_length=100, allow_blank=True, default='')
    platform_voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    vendor_voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    use_points_discount = serializers.BooleanField(required=False, default=False)
    campaign_item_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)


class BookingQuoteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = BookingQuoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            with transaction.atomic():
                tour = Tours.objects.select_related('vendor').get(pk=data['tour_id'], status='published', deleted_at__isnull=True)
                schedule = TourSchedules.objects.get(pk=data['schedule_id'], tour_id=tour.id)
                adults, children = data['adults_count'], data['children_count']
                if schedule.status not in ('open', 'almost_full') or adults + children > schedule.remaining_slots:
                    raise ValueError('Lịch khởi hành không còn đủ chỗ.')
                if tour.tour_type != 'family' and children:
                    raise ValueError('Loại tour này không hỗ trợ vé trẻ em.')
                now = timezone.now()
                campaign_id = data.get('campaign_item_id')
                if campaign_id:
                    from apps.flash_sales.models import CampaignItems
                    from apps.flash_sales.services.pricing import calculate_tiered_quote, resolve_tour_floor_price
                    item = CampaignItems.objects.select_related('session__campaign').filter(pk=campaign_id, tour_id=tour.id).first()
                    if not item:
                        raise ValueError('Suất Flash Sale không hợp lệ cho tour này.')
                    session = item.session
                    if (item.status != 'approved' or not session or session.campaign.status != 'active'
                            or session.status not in ('active', 'upcoming')
                            or not (session.start_time <= now <= session.end_time)):
                        raise ValueError('Phiên Flash Sale chưa bắt đầu hoặc đã kết thúc.')
                    subtotal = calculate_tiered_quote(
                        item, adults, children, floor_price=resolve_tour_floor_price(tour)
                    )['grand_total']
                else:
                    subtotal = int(calculate_tour_pricing(tour=tour, adults_count=adults,
                                   children_count=children, at_time=now)['price_vendor_net'])
                vouchers = resolve_and_validate_booking_vouchers(
                    customer=request.user,
                    tour_obj=tour,
                    subtotal=subtotal,
                    platform_voucher_code=data.get('platform_voucher_code') or None,
                    vendor_voucher_code=data.get('vendor_voucher_code') or None,
                    legacy_voucher_code=data['voucher_code'],
                    is_flash_sale=bool(campaign_id),
                    now=now,
                    consume=False,
                )
                points_discount = 0
                if data.get('use_points_discount'):
                    current_points = int(getattr(request.user, 'total_eco_points', 0) or 0)
                    if current_points < 200:
                        raise ValueError('Số dư RE-Points không đủ 200 điểm để áp dụng giảm giá.')
                    points_discount = 40000
                if campaign_id:
                    vendor_discount = int(_compute_voucher_discount(vouchers['vendor_voucher'], Decimal(subtotal)))
                    vendor_net = max(0, subtotal - vendor_discount)
                    total_pax = max(1, adults + children)
                    cfg = get_active_pricing_config(at_time=now)
                    default_floor = Decimal(str(cfg.get('default_floor_price', 170000)))
                    floor_price = Decimal(str(getattr(tour, 'floor_price', None) or default_floor))
                    if vendor_discount > 0 and (Decimal(vendor_net) / Decimal(total_pax)) < floor_price:
                        raise PricingValidationError(
                            'PRICE_BELOW_FLOOR',
                            f'Giá sau giảm Flash Sale mỗi khách ({int(Decimal(vendor_net) / Decimal(total_pax)):,} đ) thấp hơn giá sàn ({int(floor_price):,} đ).',
                            field='vendor_voucher_code',
                        )
                    platform_discount = int(_compute_voucher_discount(vouchers['platform_voucher'], Decimal(vendor_net)))
                    applied_points_discount = max(0, min(points_discount, max(0, vendor_net - platform_discount)))
                    vendor_override = getattr(getattr(tour, 'vendor', None), 'commission_rate', None)
                    platform_rate = Decimal(str(vendor_override if vendor_override is not None else cfg['platform_rate']))
                    validate_platform_and_combined_discount(
                        subtotal_before_vouchers=Decimal(subtotal),
                        price_vendor_net=Decimal(vendor_net),
                        vendor_discount=Decimal(vendor_discount),
                        platform_voucher=vouchers['platform_voucher'],
                        platform_voucher_discount=Decimal(platform_discount),
                        eco_points_discount=Decimal(applied_points_discount),
                        platform_rate=platform_rate,
                    )
                    total = max(0, vendor_net - min(vendor_net, platform_discount + applied_points_discount))
                else:
                    pricing = calculate_tour_pricing(
                        tour=tour,
                        adults_count=adults,
                        children_count=children,
                        vendor_voucher=vouchers['vendor_voucher'],
                        platform_voucher=vouchers['platform_voucher'],
                        eco_points_discount=Decimal(points_discount),
                        at_time=now,
                    )
                    total = int(pricing['amount_due'])
                    voucher_discount_applied = int(pricing.get('vendor_discount', 0)) + int(pricing.get('platform_voucher_discount', 0))
                    applied_points_discount = int(
                        pricing.get('eco_points_discount', max(0, min(points_discount, max(0, subtotal - voucher_discount_applied))))
                    )
                applied_codes = [
                    v.code
                    for v in (vouchers.get('vendor_voucher'), vouchers.get('platform_voucher'))
                    if v is not None and getattr(v, 'code', None)
                ]
                applied_voucher_code = ' + '.join(applied_codes) if applied_codes else data['voucher_code']
                return Response({'data': {'subtotal': subtotal, 'discount_amount': max(0, subtotal - total),
                                          'points_discount': applied_points_discount,
                                          'grand_total': total, 'voucher_code': applied_voucher_code}})
        except (Tours.DoesNotExist, TourSchedules.DoesNotExist):
            return Response({'message': 'Không tìm thấy tour hoặc lịch khởi hành.'}, status=404)
        except PricingValidationError as error:
            return Response({'message': error.message, 'code': error.code, 'field': error.field}, status=error.status_code)
        except ValueError as error:
            return Response({'message': str(error)}, status=getattr(error, 'status_code', 400))
