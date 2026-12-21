from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.tours.models import Tours, TourSchedules
from apps.tours.services.pricing_engine import calculate_tour_pricing, _compute_voucher_discount
from apps.orders.services.voucher_service import resolve_and_validate_booking_vouchers


class BookingQuoteSerializer(serializers.Serializer):
    tour_id = serializers.IntegerField(min_value=1)
    schedule_id = serializers.IntegerField(min_value=1)
    adults_count = serializers.IntegerField(min_value=1, max_value=500)
    children_count = serializers.IntegerField(min_value=0, max_value=500, default=0)
    voucher_code = serializers.CharField(max_length=100, allow_blank=True, default='')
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
                    from apps.flash_sales.services.pricing import calculate_tiered_quote
                    item = CampaignItems.objects.select_related('session__campaign').filter(pk=campaign_id, tour_id=tour.id).first()
                    if not item:
                        raise ValueError('Suất Flash Sale không hợp lệ cho tour này.')
                    session = item.session
                    if (item.status != 'approved' or not session or session.campaign.status != 'active'
                            or session.status not in ('active', 'upcoming')
                            or not (session.start_time <= now <= session.end_time)):
                        raise ValueError('Phiên Flash Sale chưa bắt đầu hoặc đã kết thúc.')
                    subtotal = calculate_tiered_quote(item, adults, children)['grand_total']
                else:
                    subtotal = int(calculate_tour_pricing(tour=tour, adults_count=adults,
                                   children_count=children, at_time=now)['price_vendor_net'])
                vouchers = resolve_and_validate_booking_vouchers(
                    customer=request.user, tour_obj=tour, subtotal=subtotal,
                    legacy_voucher_code=data['voucher_code'], is_flash_sale=bool(campaign_id),
                    now=now, consume=False,
                )
                if campaign_id:
                    vendor_discount = int(_compute_voucher_discount(vouchers['vendor_voucher'], Decimal(subtotal)))
                    vendor_net = max(0, subtotal - vendor_discount)
                    platform_discount = int(_compute_voucher_discount(vouchers['platform_voucher'], Decimal(vendor_net)))
                    total = max(0, vendor_net - platform_discount)
                else:
                    pricing = calculate_tour_pricing(tour=tour, adults_count=adults,
                        children_count=children, vendor_voucher=vouchers['vendor_voucher'],
                        platform_voucher=vouchers['platform_voucher'], at_time=now)
                    total = int(pricing['amount_due'])
                return Response({'data': {'subtotal': subtotal, 'discount_amount': max(0, subtotal - total),
                                         'grand_total': total, 'voucher_code': data['voucher_code']}})
        except (Tours.DoesNotExist, TourSchedules.DoesNotExist):
            return Response({'message': 'Không tìm thấy tour hoặc lịch khởi hành.'}, status=404)
        except ValueError as error:
            return Response({'message': str(error)}, status=getattr(error, 'status_code', 400))
