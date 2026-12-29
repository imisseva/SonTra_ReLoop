from datetime import time, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from django.test import SimpleTestCase, TestCase
from django.urls import resolve
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate

from apps.accounts.models.notification_models import Notifications
from apps.accounts.models.user_models import Users
from apps.orders.models.order_models import OrderItems, OrderVendors, Orders
from apps.tours.models.tour_models import (
    RUNNING_SCHEDULE_STATUS,
    TourAttendanceLogs,
    TourParticipants,
    TourSchedules,
    Tours,
)
from apps.tours.services.guide_trip_service import GuideTripService
from apps.vendors.models.vendor_models import Guides, Vendors
from apps.vendors.services.vendor_service import VendorService
from apps.vendors.views.trip_attendance_views import (
    VendorScheduleAttendanceCreateView,
    VendorScheduleParticipantUpdateView,
    VendorScheduleTripDetailView,
    VendorScheduleTripFinishView,
    VendorScheduleTripStartView,
)


class VendorTripAttendanceUnitTests(SimpleTestCase):
    """Offline-safe unit tests for vendor schedule trip attendance views, URLs, and guards."""

    def test_urls_resolve_to_vendor_trip_attendance_views(self):
        self.assertEqual(resolve('/api/v1/vendors/schedules/42/trip/').func.view_class, VendorScheduleTripDetailView)
        self.assertEqual(
            resolve('/api/v1/vendors/schedules/42/participants/9/').func.view_class,
            VendorScheduleParticipantUpdateView,
        )
        self.assertEqual(
            resolve('/api/v1/vendors/schedules/42/attendance/').func.view_class,
            VendorScheduleAttendanceCreateView,
        )
        self.assertEqual(resolve('/api/v1/vendors/schedules/42/start/').func.view_class, VendorScheduleTripStartView)
        self.assertEqual(resolve('/api/v1/vendors/schedules/42/finish/').func.view_class, VendorScheduleTripFinishView)

    def test_booking_completion_block_reason_blocks_refund_cancelled_and_unpaid_online(self):
        self.assertIn('đã hủy', VendorService.booking_completion_block_reason(SimpleNamespace(status='cancelled')))
        self.assertIn(
            'hoàn tiền',
            VendorService.booking_completion_block_reason(SimpleNamespace(status='confirmed', refund_status='requested')),
        )
        unpaid_online = SimpleNamespace(
            status='confirmed',
            refund_status='none',
            order=SimpleNamespace(payment_status='pending', shipping_address={'payment_method': 'payos'}),
        )
        self.assertIn('chưa hoàn tất thanh toán', VendorService.booking_completion_block_reason(unpaid_online))
        paid_online = SimpleNamespace(
            status='confirmed',
            refund_status='none',
            order=SimpleNamespace(payment_status='paid', shipping_address={'payment_method': 'payos'}),
        )
        self.assertIsNone(VendorService.booking_completion_block_reason(paid_online))

    def test_non_vendor_user_cannot_access_vendor_schedule_trip_views(self):
        customer = SimpleNamespace(id=10, is_authenticated=True, role='customer')
        factory = APIRequestFactory()
        request = factory.get('/api/v1/vendors/schedules/1/trip/')
        force_authenticate(request, user=customer)
        response = VendorScheduleTripDetailView.as_view()(request, schedule_id=1)
        self.assertEqual(response.status_code, 403)

    def test_vendor_finish_view_returns_409_when_participants_unresolved(self):
        vendor_user = SimpleNamespace(id=20, is_authenticated=True, role='vendor_admin')
        factory = APIRequestFactory()
        request = factory.post('/api/v1/vendors/schedules/5/finish/', {'trip_report': 'Xong'}, format='json')
        force_authenticate(request, user=vendor_user)

        with patch('apps.vendors.views.trip_attendance_views._vendor_scope_id', return_value=3), patch.object(
            GuideTripService,
            'finish_trip_for_vendor',
            return_value=(SimpleNamespace(id=5), 'unresolved_participants', [11, 12], {}),
        ):
            response = VendorScheduleTripFinishView.as_view()(request, schedule_id=5)

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['unresolved_participant_ids'], [11, 12])

    def test_vendor_can_start_and_finish_future_schedule_without_two_hour_window(self):
        future_date = timezone.localdate() + timedelta(days=5)
        schedule = SimpleNamespace(
            id=55,
            status='open',
            departure_date=future_date,
            start_time=time(6, 0),
            actual_started_at=None,
            actual_ended_at=None,
            trip_report=None,
            save=lambda **kwargs: None,
        )
        participant = SimpleNamespace(
            id=1,
            order_item_id=None,
            latest_attendance=None,
        )
        with patch('apps.tours.services.guide_trip_service.transaction.atomic'), \
             patch('apps.tours.services.guide_trip_service.TourSchedules') as mock_schedules, \
             patch('apps.tours.services.guide_trip_service.OrderItems') as mock_order_items, \
             patch('apps.tours.services.guide_trip_service.TripFieldEvent'), \
             patch.object(GuideTripService, 'get_participants', return_value=[participant]), \
             patch.object(
                 GuideTripService,
                 'latest_attendance_log',
                 side_effect=[
                     SimpleNamespace(attendance_stage='departure', participant_status='present'),
                     SimpleNamespace(attendance_stage='return', participant_status='returned'),
                 ],
             ):
            mock_schedules.objects.select_for_update.return_value.filter.return_value.filter.return_value.first.return_value = schedule
            mock_order_items.objects.filter.return_value.values_list.return_value = []

            _, start_outcome = GuideTripService.start_trip_for_vendor(3, 55)
            self.assertEqual(start_outcome, 'started')
            self.assertEqual(schedule.status, RUNNING_SCHEDULE_STATUS)

            _, finish_outcome, unresolved, _ = GuideTripService.finish_trip_for_vendor(3, 55, 'Done')
            self.assertEqual(finish_outcome, 'finished')
            self.assertEqual(unresolved, [])
            self.assertEqual(schedule.status, 'completed')


class VendorTripAttendanceIntegrationTests(TestCase):
    """Database integration tests verifying vendor 3-step mobile-parity attendance & completion."""

    def setUp(self):
        self.client = APIClient()
        self.vendor_user = Users.objects.create(
            name='Vendor Owner',
            email='v-att@example.com',
            role='vendor_admin',
            status='active',
        )
        self.vendor = Vendors.objects.create(
            user=self.vendor_user,
            brand_name='Sơn Trà Trek',
            vendor_type='tour_operator',
            business_license_code='LIC-ATT-01',
            status='approved',
        )
        self.guide_user = Users.objects.create(
            name='HDV Đại Diện',
            email='g-att@example.com',
            phone='0905111222',
            role='guide',
            status='active',
        )
        self.guide = Guides.objects.create(
            vendor=self.vendor,
            user=self.guide_user,
            license_number='HDV-ATT-01',
        )
        self.customer = Users.objects.create(
            name='Nguyen Thanh Long',
            email='cust-att@example.com',
            phone='0987654326',
            role='customer',
            status='active',
        )
        self.tour = Tours.objects.create(
            vendor=self.vendor,
            title='Trekking Tiên Sa',
            slug='trekking-tien-sa-att',
            tour_type='shared',
            price=Decimal('400000'),
            base_price=Decimal('400000'),
            duration_hours=Decimal('4.0'),
            status='published',
        )
        now_local = timezone.localtime()
        self.schedule = TourSchedules.objects.create(
            tour=self.tour,
            guide=None,
            departure_date=now_local.date(),
            start_time=time(0, 0),
            end_time=time(23, 59),
            max_capacity=10,
            booked_count=1,
            status='open',
        )
        self.order = Orders.objects.create(
            customer=self.customer,
            order_code='ORD-ATT-01',
            grand_total=Decimal('400000'),
            payment_status='paid',
            shipping_address={'payment_method': 'payos', 'customer_name': 'Nguyen Thanh Long'},
        )
        self.ov = OrderVendors.objects.create(
            order=self.order,
            vendor=self.vendor,
            scheduled_date=now_local.date(),
            subtotal=Decimal('400000'),
            price_vendor_net=Decimal('400000'),
            status='confirmed',
            refund_status='none',
        )
        self.item = OrderItems.objects.create(
            order_vendor=self.ov,
            tour=self.tour,
            tour_schedule=self.schedule,
            item_type='tour',
            quantity=1,
            unit_price=Decimal('400000'),
            price_at_sale_time=Decimal('400000'),
        )

    def test_vendor_completes_mobile_3_step_attendance_and_completes_bookings(self):
        self.client.force_authenticate(user=self.vendor_user)

        trip_resp = self.client.get(f'/api/v1/vendors/schedules/{self.schedule.id}/trip/')
        self.assertEqual(trip_resp.status_code, 200)
        participants = trip_resp.data['data']['participants']
        self.assertEqual(len(participants), 1)
        pid = participants[0]['id']

        # Cannot start before departure attendance
        early_start = self.client.post(f'/api/v1/vendors/schedules/{self.schedule.id}/start/')
        self.assertEqual(early_start.status_code, 409)

        # Step 1: Departure attendance (using fallback guide automatically)
        dep_resp = self.client.post(
            f'/api/v1/vendors/schedules/{self.schedule.id}/attendance/',
            {
                'participant_id': pid,
                'attendance_stage': 'departure',
                'participant_status': 'present',
            },
            format='json',
        )
        self.assertEqual(dep_resp.status_code, 201)
        self.assertEqual(dep_resp.data['data']['confirmed_by_guide_id'], self.guide.id)

        # Step 2: Start trip
        start_resp = self.client.post(f'/api/v1/vendors/schedules/{self.schedule.id}/start/')
        self.assertEqual(start_resp.status_code, 200)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.status, RUNNING_SCHEDULE_STATUS)

        # Cannot finish before return attendance
        early_finish = self.client.post(
            f'/api/v1/vendors/schedules/{self.schedule.id}/finish/',
            {'trip_report': 'Done'},
            format='json',
        )
        self.assertEqual(early_finish.status_code, 409)

        # Step 3: Return attendance -> Finish trip
        ret_resp = self.client.post(
            f'/api/v1/vendors/schedules/{self.schedule.id}/attendance/',
            {
                'participant_id': pid,
                'attendance_stage': 'return',
                'participant_status': 'returned',
            },
            format='json',
        )
        self.assertEqual(ret_resp.status_code, 201)

        with self.captureOnCommitCallbacks(execute=True):
            finish_resp = self.client.post(
                f'/api/v1/vendors/schedules/{self.schedule.id}/finish/',
                {'trip_report': 'Hoàn thành an toàn'},
                format='json',
            )
        self.assertEqual(finish_resp.status_code, 200)
        self.schedule.refresh_from_db()
        self.ov.refresh_from_db()
        self.assertEqual(self.schedule.status, 'completed')
        self.assertEqual(self.ov.status, 'completed')
        self.assertTrue(
            Notifications.objects.filter(
                user=self.customer, notification_type='system', title__icontains='Hoàn thành chuyến đi'
            ).exists()
        )
