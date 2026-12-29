import uuid
from datetime import datetime, time, timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, Mock, patch

from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import Users
from apps.orders.models import Orders, OrderItems, OrderVendors
from apps.vendors.models import Guides, Vendors
from .models.tour_models import Checkpoints, Routes, TourAttendanceLogs, TourParticipants, Tours, TourSchedules

from .serializers.guide_trip_serializers import AttendanceCreateSerializer, TourParticipantSerializer
from .services.guide_trip_service import GuideTripService
from .views.field_views import FieldEventInput, FieldTripView
from .views.field_views import paid_trip_items


class CheckpointArrivalTests(TestCase):
    def test_good_gps_marks_once_and_notifies_assigned_guide(self):
        guide_user = Users.objects.create(name='Hướng dẫn viên', role='guide')
        customer = Users.objects.create(name='Khách', role='customer')
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        guide = Guides.objects.create(user=guide_user, vendor=vendor)
        tour = Tours.objects.create(vendor=vendor, title='Tour GPS', slug='gps-arrival',
                                    price=50000, duration_hours=3)
        route = Routes.objects.create(tour=tour, start_latitude=16.1, start_longitude=108.25,
                                      end_latitude=16.11, end_longitude=108.26, total_distance_km=2)
        checkpoint = Checkpoints.objects.create(route=route, name='Trạm 1', latitude=16.1,
                                               longitude=108.25, order_index=1, radius_tolerance_m=30)
        schedule = TourSchedules.objects.create(
            tour=tour, guide=guide, departure_date=timezone.localdate(), status='running',
            actual_started_at=timezone.now() - timedelta(minutes=5),
        )
        order = Orders.objects.create(customer=customer, order_code='GPS', grand_total=50000,
                                      payment_status='paid')
        booking = OrderVendors.objects.create(order=order, vendor=vendor, subtotal=50000,
                                             status='confirmed')
        item = OrderItems.objects.create(order_vendor=booking, item_type='tour', tour=tour,
                                         tour_schedule=schedule, unit_price=50000, price_at_sale_time=50000)
        traveler = TourParticipants.objects.create(tour_schedule=schedule, order_item=item,
                                                   participant_no=1, full_name='Khách')
        TourAttendanceLogs.objects.create(
            participant=traveler, attendance_stage='departure', participant_status='present',
            confirmed_by_guide=guide, confirmed_at=timezone.now(),
        )
        factory = APIRequestFactory()
        view = FieldTripView.as_view()

        def send_position(accuracy=5, age_seconds=0, lat=16.1):
            request = factory.post('/', {
                'request_id': str(uuid.uuid4()), 'kind': 'position', 'consent': True,
                'latitude': lat, 'longitude': 108.25, 'accuracy': accuracy,
                'captured_at': (timezone.now() - timedelta(seconds=age_seconds)).isoformat(),
            }, format='json')
            force_authenticate(request, user=customer)
            response = view(request, schedule_id=schedule.id)
            self.assertEqual(response.status_code, 201, response.data)
            return response.data['data']['payload']

        for payload in (send_position(accuracy=60), send_position(age_seconds=60),
                        send_position(lat=16.11)):
            self.assertNotIn('checkpoint_arrival', payload)
        self.assertEqual(send_position()['checkpoint_arrival']['checkpoint_id'], checkpoint.id)
        self.assertNotIn('checkpoint_arrival', send_position())
        log = traveler.attendance_logs.get(checkpoint=checkpoint)
        self.assertEqual(log.participant_status, 'present')
        self.assertIn('tự động', log.note)

        request = factory.get('/')
        force_authenticate(request, user=guide_user)
        response = view(request, schedule_id=schedule.id)
        self.assertEqual(response.status_code, 200, response.data)
        event, = response.data['events']
        self.assertEqual(event['kind'], 'checkpoint_arrival')
        self.assertEqual(event['participant_id'], traveler.id)
        self.assertIn('Khách đã đến Trạm 1', event['payload']['content'])


class FieldValidationTests(SimpleTestCase):
    """No database or demo records are created by these checks."""

    def test_position_requires_consent_and_capture_time(self):
        serializer = FieldEventInput(data={
            'request_id': str(uuid.uuid4()), 'kind': 'position',
            'latitude': 16, 'longitude': 108,
        })
        self.assertFalse(serializer.is_valid())

    def test_reject_future_gps(self):
        serializer = FieldEventInput(data={
            'request_id': str(uuid.uuid4()), 'kind': 'position', 'consent': True,
            'latitude': 16, 'longitude': 108,
            'captured_at': timezone.now() + timedelta(hours=1),
        })
        self.assertFalse(serializer.is_valid())

    def test_handover_requires_note(self):
        serializer = AttendanceCreateSerializer(data={
            'participant_id': 1, 'attendance_stage': 'return',
            'participant_status': 'early_return',
        })
        self.assertFalse(serializer.is_valid())

    def test_checkpoint_cannot_be_return_status(self):
        serializer = AttendanceCreateSerializer(data={
            'participant_id': 1, 'checkpoint_id': 3,
            'attendance_stage': 'checkpoint', 'participant_status': 'returned',
        })
        self.assertFalse(serializer.is_valid())

    def test_query_uses_correct_columns_for_cancellation_and_refund(self):
        sql, params = GuideTripService.confirmed_participants().query.sql_with_params()
        self.assertNotIn('canceled', params)
        self.assertIn('cancelled', params)
        self.assertIn('refunded', params)
        self.assertIn('"refund_status"', sql)
        self.assertNotIn(' IN ', sql)

    def test_legacy_bookings_do_not_require_participant_rows(self):
        sql, params = paid_trip_items(SimpleNamespace(id=123)).query.sql_with_params()
        self.assertNotIn('tour_participants', sql)
        self.assertNotIn('canceled', params)
        self.assertIn('"refund_status"', sql)

    @patch('apps.tours.services.guide_trip_service.transaction.atomic')
    @patch('apps.tours.services.guide_trip_service.TripFieldEvent')
    @patch('apps.tours.services.guide_trip_service.OrderVendors')
    @patch('apps.tours.services.guide_trip_service.TourSchedules')
    def test_finishing_early_marks_order_vendors_completed(
        self, mock_schedules, mock_order_vendors, mock_field_event, mock_atomic,
    ):
        schedule = MagicMock(
            id=10,
            status='running',
            departure_date=timezone.localdate() + timedelta(days=5),
            start_time=time(6, 0),
            actual_started_at=timezone.now(),
        )
        mock_schedules.objects.select_for_update.return_value.filter.return_value.first.return_value = schedule

        latest_log = SimpleNamespace(attendance_stage='return', participant_status='returned')
        attendance_logs = MagicMock()
        attendance_logs.first.return_value = latest_log
        participant = SimpleNamespace(
            id=1,
            order_item_id=101,
            order_item=SimpleNamespace(order_vendor_id=55),
            attendance_logs=attendance_logs,
        )

        with patch.object(GuideTripService, 'get_participants', return_value=[participant]):
            result_schedule, outcome, unresolved = GuideTripService.finish_trip(99, 10, 'Done')

        self.assertEqual(outcome, 'finished')
        self.assertEqual(unresolved, [])
        self.assertEqual(result_schedule.status, 'completed')
        mock_order_vendors.objects.filter.assert_called_once_with(id__in={55})
        exclude_call = mock_order_vendors.objects.filter.return_value.exclude
        exclude_call.assert_called_once_with(status__in=['cancelled', 'completed'])
        update_kwargs = exclude_call.return_value.update.call_args.kwargs
        self.assertEqual(update_kwargs['status'], 'completed')
        self.assertIn('updated_at', update_kwargs)

    def test_legacy_contact_only_fills_unnamed_single_ticket(self):
        order = SimpleNamespace(shipping_address={
            'customer_name': 'Booking contact', 'customer_phone': '0901234567',
        })
        item = SimpleNamespace(quantity=1, order_vendor=SimpleNamespace(order=order))
        logs = Mock()
        logs.all.return_value = []
        logs.first.return_value = None
        participant = SimpleNamespace(
            id=32, order_item_id=40, order_item=item, participant_no=1,
            full_name=None, phone=None, emergency_contact_name=None,
            emergency_contact_phone=None, special_notes=None, attendance_logs=logs,
        )
        details = TourParticipantSerializer(participant).data
        self.assertEqual(details['full_name'], 'Booking contact')
        self.assertEqual(details['phone'], '0901234567')
        self.assertIsNone(details['booking_contact'])
        self.assertIsNone(participant.full_name)

        participant.full_name = 'Guide correction'
        details = TourParticipantSerializer(participant).data
        self.assertEqual(details['full_name'], 'Guide correction')
        self.assertIsNone(details['phone'])
        self.assertEqual(details['booking_contact'], {'name': 'Booking contact', 'phone': '0901234567'})

        participant.full_name = None
        item.quantity = 3
        for number in range(1, item.quantity + 1):
            with self.subTest(participant_no=number):
                participant.participant_no = number
                details = TourParticipantSerializer(participant).data
                self.assertIsNone(details['full_name'])
                self.assertIsNone(details['phone'])
                self.assertEqual(details['booking_contact'], {'name': 'Booking contact', 'phone': '0901234567'})

        participant.full_name = 'Guide correction'
        participant.phone = '0907654321'
        details = TourParticipantSerializer(participant).data
        self.assertEqual(details['full_name'], 'Guide correction')
        self.assertEqual(details['phone'], '0907654321')
        self.assertIsNone(details['booking_contact'])

    @patch('apps.tours.services.guide_trip_service.transaction.atomic')
    @patch('apps.tours.services.guide_trip_service.TourSchedules')
    def test_guide_can_start_early_after_complete_attendance(self, mock_schedules, _mock_atomic):
        future_date = timezone.localdate() + timedelta(days=5)
        schedule = MagicMock(
            id=11,
            guide_id=7,
            status='open',
            departure_date=future_date,
            start_time=time(6, 0),
            actual_started_at=None,
        )
        mock_schedules.objects.select_for_update.return_value.filter.return_value.first.return_value = schedule
        present = Mock()
        present.attendance_logs.first.return_value = SimpleNamespace(participant_status='present')
        unconfirmed = Mock()
        unconfirmed.attendance_logs.first.return_value = None

        with patch.object(GuideTripService, 'get_participants', return_value=[present, unconfirmed]):
            _, outcome = GuideTripService.start_trip(99, 11)
            self.assertEqual(outcome, 'incomplete_attendance')
            schedule.save.assert_not_called()

            unconfirmed.attendance_logs.first.return_value = SimpleNamespace(participant_status='absent')
            _, outcome = GuideTripService.start_trip(99, 11)
            _, repeated_outcome = GuideTripService.start_trip(99, 11)

        self.assertEqual(outcome, 'started')
        self.assertEqual(repeated_outcome, 'already_started')
        self.assertEqual(schedule.status, 'running')
        self.assertLess(timezone.localdate(schedule.actual_started_at), future_date)
        schedule.save.assert_called_once_with(update_fields=['status', 'actual_started_at', 'updated_at'])

    @patch('apps.tours.services.guide_trip_service.TourAttendanceLogs')
    @patch('apps.tours.services.guide_trip_service.TourSchedules')
    def test_guide_can_take_departure_attendance_before_departure_day(self, mock_schedules, mock_logs):
        now = timezone.make_aware(datetime(2026, 12, 29, 8))
        schedule = SimpleNamespace(
            id=11, guide_id=7, status='open',
            departure_date=now.date() + timedelta(days=5), start_time=time(6, 0),
        )
        guide = SimpleNamespace(id=7)
        participant = SimpleNamespace(id=1)
        participants = Mock()
        participants.filter.return_value.first.return_value = participant
        mock_schedules.objects.select_for_update.return_value.get.return_value = schedule

        with patch('django.db.transaction.Atomic.__enter__', return_value=None), \
             patch('django.db.transaction.Atomic.__exit__', return_value=False), \
             patch('django.utils.timezone.now', return_value=now), \
             patch.object(GuideTripService, 'get_participants', return_value=participants):
            log = GuideTripService.record_attendance(
                schedule, guide,
                {'participant_id': 1, 'attendance_stage': 'departure', 'participant_status': 'present'},
            )

        self.assertIs(log, mock_logs.objects.create.return_value)
        mock_logs.objects.create.assert_called_once_with(
            participant=participant, checkpoint=None, attendance_stage='departure',
            participant_status='present', confirmed_by_guide=guide, confirmed_at=now, note=None,
        )
