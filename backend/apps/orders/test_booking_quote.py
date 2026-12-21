from contextlib import nullcontext
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import SimpleTestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .views.booking_quote import BookingQuoteView
from .services.voucher_service import resolve_and_validate_booking_vouchers


class BookingQuoteTests(SimpleTestCase):
    def test_preview_validates_without_consuming_voucher(self):
        voucher = SimpleNamespace(funding_source='platform')
        owned = Mock(voucher=voucher, status='unused')
        with patch('apps.orders.services.voucher_service._lock_unused_user_voucher', side_effect=[None, None, owned]), \
                patch('apps.orders.services.voucher_service._validate_single_voucher') as validate:
            result = resolve_and_validate_booking_vouchers(customer=Mock(), tour_obj=Mock(),
                subtotal=500000, legacy_voucher_code='TEST', consume=False)
        validate.assert_called_once()
        owned.save.assert_not_called()
        self.assertEqual(owned.status, 'unused')
        self.assertIs(result['platform_voucher'], voucher)

    def test_quote_returns_server_discount_and_total(self):
        request = APIRequestFactory().post('/api/v1/orders/booking/quote/', {
            'tour_id': 32, 'schedule_id': 10, 'adults_count': 1,
            'children_count': 0, 'voucher_code': 'TEST-10K',
        }, format='json')
        force_authenticate(request, user=SimpleNamespace(id=1, is_authenticated=True))
        module = 'apps.orders.views.booking_quote.'
        with patch(module + 'transaction.atomic', return_value=nullcontext()), \
                patch(module + 'Tours') as tours, patch(module + 'TourSchedules') as schedules, \
                patch(module + 'calculate_tour_pricing', side_effect=[{'price_vendor_net': 500000}, {'amount_due': 490000}]), \
                patch(module + 'resolve_and_validate_booking_vouchers', return_value={
                    'vendor_voucher': None, 'platform_voucher': Mock(),
                }) as resolve:
            tours.objects.select_related.return_value.get.return_value = SimpleNamespace(id=32, tour_type='corporate')
            schedules.objects.get.return_value = SimpleNamespace(status='open', remaining_slots=15)
            response = BookingQuoteView.as_view()(request)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['data']['grand_total'], 490000)
        self.assertEqual(response.data['data']['discount_amount'], 10000)
        self.assertFalse(resolve.call_args.kwargs['consume'])
