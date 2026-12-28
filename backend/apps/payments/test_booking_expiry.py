from datetime import timedelta
from unittest.mock import patch
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate
from apps.accounts.models import Users
from apps.vendors.models import Vendors, Guides
from apps.orders.models import Orders, OrderVendors, OrderItems
from apps.payments.models import PaymentTransactions
from apps.tours.models import Tours, TourSchedules
from apps.tours.views.tour_views import GuideScheduleListView
from apps.tours.services.guide_trip_service import GuideTripService
from .services.booking_expiry import expire_unpaid_bookings


class BookingExpiryTests(TestCase):
    def setUp(self):
        owner = Users.objects.create(name='Owner', role='vendor_admin')
        self.vendor = Vendors.objects.create(user=owner, brand_name='Tours')
        self.customer = Users.objects.create(name='Customer', role='customer')
        self.guide_user = Users.objects.create(name='Guide', role='guide')
        guide = Guides.objects.create(user=self.guide_user, vendor=self.vendor)
        tour = Tours.objects.create(vendor=self.vendor, title='Tour', slug='expiry-test', price=50000, duration_hours=3)
        self.schedule = TourSchedules.objects.create(tour=tour, guide=guide,
            departure_date=timezone.localdate() + timedelta(days=1), max_capacity=15, booked_count=3)
        self.now = timezone.now()

    def order(self, code, quantity, *, expired=True, paid=False):
        order = Orders.objects.create(customer=self.customer, order_code=code, grand_total=50000,
            payment_status='paid' if paid else 'pending',
            expires_at=self.now + timedelta(seconds=-1 if expired else 60))
        vendor_order = OrderVendors.objects.create(order=order, vendor=self.vendor, subtotal=50000,
            status='confirmed' if paid else 'waiting_payment')
        OrderItems.objects.create(order_vendor=vendor_order, tour=self.schedule.tour,
            tour_schedule=self.schedule, item_type='tour', quantity=quantity,
            unit_price=50000, price_at_sale_time=50000)
        return order, vendor_order

    def test_expired_hold_releases_once_and_keeps_paid_guests(self):
        order, vendor_order = self.order('EXPIRED', 2)
        self.order('PAID', 1, paid=True)
        self.assertEqual(expire_unpaid_bookings(now=self.now), 1)
        self.assertEqual(expire_unpaid_bookings(now=self.now), 0)
        self.schedule.refresh_from_db()
        order.refresh_from_db()
        vendor_order.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 1)
        self.assertEqual(self.schedule.remaining_slots, 14)
        self.assertEqual(order.payment_status, 'failed')
        self.assertEqual(vendor_order.status, 'cancelled')
        self.assertEqual(GuideTripService.paid_guest_counts([self.schedule.id]), {self.schedule.id: 1})

    def test_unexpired_hold_is_reserved_but_not_shown_as_paid_guest(self):
        self.order('PENDING', 2, expired=False)
        self.order('PAID', 1, paid=True)
        request = APIRequestFactory().get('/')
        force_authenticate(request, user=self.guide_user)
        response = GuideScheduleListView.as_view()(request)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['data'][0]['booked_count'], 1)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 3)

    def test_guide_refresh_releases_expired_unpaid_holds(self):
        self.order('EXPIRED', 3)
        request = APIRequestFactory().get('/')
        force_authenticate(request, user=self.guide_user)
        response = GuideScheduleListView.as_view()(request)
        self.assertEqual(response.data['data'][0]['booked_count'], 0)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 0)

    def test_exact_fifteen_minute_deadline_releases_hold(self):
        order, _ = self.order('BOUNDARY', 3)
        order.expires_at = self.now + timedelta(minutes=15)
        order.save(update_fields=['expires_at'])
        self.assertEqual(expire_unpaid_bookings(now=self.now + timedelta(minutes=15, microseconds=-1)), 0)
        self.assertEqual(expire_unpaid_bookings(now=self.now + timedelta(minutes=15)), 1)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.remaining_slots, 15)

    def test_already_cancelled_booking_does_not_release_seats_twice(self):
        _, row = self.order('CANCELLED', 3)
        row.status = 'cancelled'
        row.save(update_fields=['status'])
        expire_unpaid_bookings(now=self.now)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 3)

    @override_settings(PAYPAL_CLIENT_ID='cid', PAYPAL_CLIENT_SECRET='csec')
    def test_reconcile_providers_preserves_completed_paypal_order_past_deadline(self):
        order, _ = self.order('PP-PAID', 2, expired=True)
        PaymentTransactions.objects.create(
            order=order,
            payment_gateway='paypal',
            transaction_code='PP-ORDER-1',
            amount=50000,
            status='pending',
            raw_response={'paypal_order_id': 'PP-ORDER-1', 'amount_usd': '2.00'},
        )
        paypal_body = {
            'id': 'PP-ORDER-1',
            'status': 'COMPLETED',
            'purchase_units': [{
                'reference_id': str(order.id),
                'custom_id': str(order.id),
                'payments': {
                    'captures': [{
                        'id': 'CAP-1',
                        'status': 'COMPLETED',
                        'amount': {'currency_code': 'USD', 'value': '2.00'},
                    }]
                },
            }],
        }
        with patch('apps.payments.services.paypal_client.PayPalClient.details', return_value=paypal_body) as details_mock:
            self.assertEqual(expire_unpaid_bookings(now=self.now, reconcile_providers=True), 0)
            details_mock.assert_called_once_with('PP-ORDER-1')
        order.refresh_from_db()
        self.schedule.refresh_from_db()
        self.assertEqual(order.payment_status, 'paid')
        self.assertEqual(self.schedule.booked_count, 3)

    def test_reconcile_providers_preserves_paid_payos_order_and_expires_unpaid(self):
        paid_order, paid_ov = self.order('PAYOS-PAID', 2, expired=True)
        PaymentTransactions.objects.create(
            order=paid_order,
            payment_gateway='payos',
            transaction_code='123456',
            amount=50000,
            status='pending',
        )
        unpaid_order, _ = self.order('PAYOS-UNPAID', 1, expired=True)
        PaymentTransactions.objects.create(
            order=unpaid_order,
            payment_gateway='payos',
            transaction_code='654321',
            amount=50000,
            status='pending',
        )

        def fake_info(code):
            if str(code) == '123456':
                return {'status': 'success', 'data': {'status': 'PAID', 'amount': 50000}}
            return {'status': 'success', 'data': {'status': 'PENDING', 'amount': 50000}}

        with patch('apps.payments.services.payos_service.PayOSService.get_credentials', return_value=('id', 'key', 'chk')), \
             patch('apps.payments.services.payos_service.PayOSService.get_payment_link_information', side_effect=fake_info):
            self.assertEqual(expire_unpaid_bookings(now=self.now, reconcile_providers=True), 1)

        paid_order.refresh_from_db()
        paid_ov.refresh_from_db()
        unpaid_order.refresh_from_db()
        self.schedule.refresh_from_db()
        self.assertEqual(paid_order.payment_status, 'paid')
        self.assertEqual(paid_ov.status, 'confirmed')
        self.assertEqual(unpaid_order.payment_status, 'failed')
        self.assertEqual(self.schedule.booked_count, 2)

    def test_releasing_small_capacity_full_schedule_restores_open_not_almost_full(self):
        self.schedule.max_capacity = 3
        self.schedule.booked_count = 3
        self.schedule.status = 'full'
        self.schedule.save(update_fields=['max_capacity', 'booked_count', 'status'])
        expired_order, _ = self.order('SMALL-CAP', 1, expired=True)

        self.assertEqual(expire_unpaid_bookings(now=self.now), 1)

        self.schedule.refresh_from_db()
        expired_order.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 2)
        self.assertEqual(self.schedule.status, 'open')
        self.assertEqual(expired_order.payment_status, 'failed')
