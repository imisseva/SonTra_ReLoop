from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate
from apps.accounts.models import Users
from apps.vendors.models import Vendors, Guides
from apps.orders.models import Orders, OrderVendors, OrderItems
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
