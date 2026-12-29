from contextlib import ExitStack, nullcontext
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import Users
from .models import Vendors
from .serializers.vendor_serializers import VendorApplicationDetailSerializer, VendorRegisterSerializer
from .services.trip_chat_service import TripChatService
from .services.vendor_service import VendorService
from .views.vendor_views import (
    VendorApplicationDetailView,
    VendorApplicationLicenseUrlView,
    VendorApplicationReviewView,
    VendorApplicationSendEmailView,
    VendorCompanyProfileView,
    VendorDashboardView,
    VendorTripChatMessagesView,
)


class VendorDashboardAccessTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.view = VendorDashboardView.as_view()

    def get(self, role=None, **params):
        request = self.factory.get('/api/v1/vendors/dashboard/', params)
        if role:
            user = SimpleNamespace(id=17, role=role, is_authenticated=True)
            force_authenticate(request, user=user)
        return self.view(request)

    def test_rejects_anonymous_and_non_vendor_requests(self):
        for role in (None, 'customer', 'system_admin'):
            with self.subTest(role=role):
                self.assertIn(self.get(role, vendor_id=42).status_code, (401, 403))

    @patch('apps.vendors.views.vendor_views.Vendors.objects.filter')
    @patch('apps.vendors.views.vendor_views.VendorService.get_vendor_dashboard')
    def test_uses_authenticated_vendor_for_report(self, dashboard, vendors):
        mock_vendor = SimpleNamespace(id=23, user_id=17)
        vendors.return_value.first.return_value = mock_vendor
        dashboard.return_value = {'vendor_info': {'id': 23}}
        response = self.get('vendor_admin', vendor_id=42, period='7d')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['data']['vendor_info']['id'], 23)
        vendors.assert_called_once_with(user_id=17, deleted_at__isnull=True)
        dashboard.assert_called_once_with(23, '7d', vendor=mock_vendor)

    @patch('apps.vendors.views.vendor_views.Vendors.objects.filter')
    def test_rejects_unknown_period(self, vendors):
        vendors.return_value.first.return_value = SimpleNamespace(id=23, user_id=17)
        self.assertEqual(self.get('vendor_admin', period='custom').status_code, 400)

    @patch('apps.vendors.views.vendor_views.Vendors.objects.filter')
    def test_rejects_vendor_account_without_profile(self, vendors):
        vendors.return_value.first.return_value = None
        self.assertEqual(self.get('vendor_admin').status_code, 403)


class VendorCompanyProfileAccessTests(SimpleTestCase):
    def get(self, user=None):
        request = APIRequestFactory().get('/api/v1/vendors/profile/', {'vendor_id': 42})
        if user is not None:
            force_authenticate(request, user=user)
        return VendorCompanyProfileView.as_view()(request)

    def test_blocks_anonymous_and_customer_requests(self):
        self.assertIn(self.get().status_code, (401, 403))
        customer = SimpleNamespace(id=17, role='customer', is_authenticated=True)
        self.assertEqual(self.get(customer).status_code, 403)

    @patch('apps.vendors.views.vendor_views.Vendors.objects.filter')
    def test_only_returns_profile_owned_by_authenticated_account(self, vendors):
        owner = Users(id=17, email='vendor@example.test')
        vendor = Vendors(id=23, brand_name='Đối tác kiểm tra', user=owner)
        vendor.guides_count = 0
        vendor.initial_password = 'private'
        vendors.return_value.select_related.return_value.annotate.return_value.first.return_value = vendor
        user = SimpleNamespace(id=17, role='vendor_admin', is_authenticated=True)
        response = self.get(user)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['data']['id'], 23)
        self.assertEqual(response.data['data']['guides_count'], 0)
        self.assertNotIn('initial_password', response.data['data'])
        vendors.assert_called_once_with(user_id=17, deleted_at__isnull=True)


class VendorServiceAndReviewTests(SimpleTestCase):
    def test_register_vendor_uses_valid_model_fields_only(self):
        module = 'apps.vendors.services.vendor_service.'
        with ExitStack() as stack:
            users = stack.enter_context(patch(module + 'Users'))
            vendors = stack.enter_context(patch(module + 'Vendors'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            users.objects.create.return_value = Mock()
            vendors.objects.create.return_value = SimpleNamespace(id=1, brand_name='Son Tra Eco')

            VendorService.register_vendor({
                'brand_name': 'Son Tra Eco',
                'email': 'partner@example.com',
                'phone': '0905111222',
                'business_license_code': 'BL-001',
                'password': 'StrongPassword123!',
            })

            create_kwargs = vendors.objects.create.call_args.kwargs
            valid_fields = {f.name for f in Vendors._meta.fields}
            self.assertTrue(set(create_kwargs).issubset(valid_fields))
            self.assertEqual(create_kwargs['commission_rate'], Decimal('0.1000'))
            self.assertNotIn('tax_number', create_kwargs)
            self.assertNotIn('profile_data', create_kwargs)

    def test_review_application_preserves_user_password_and_omits_initial_password(self):
        user = Users(
            id=11,
            email='partner@example.com',
            password_hash='existing-hash',
            status='unverified',
            raw_user_meta_data={'password_set_by_user': True},
        )
        user.save = Mock()
        user.set_password = Mock()
        vendor = Vendors(id=5, user=user, brand_name='Partner', status='pending_approval')
        vendor.save = Mock()

        module = 'apps.vendors.services.vendor_service.'
        with ExitStack() as stack:
            vendors = stack.enter_context(patch(module + 'Vendors'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            vendors.objects.select_related.return_value.get.return_value = vendor

            updated = VendorService.review_application(5, 'approved')

        user.set_password.assert_not_called()
        self.assertEqual(user.status, 'active')
        serialized = VendorApplicationDetailSerializer(updated).data
        self.assertNotIn('initial_password', serialized)

    def test_review_application_issues_temp_password_and_sends_email_for_onboarding(self):
        user = Users(
            id=12,
            email='vendor.gmail@gmail.com',
            password_hash=None,
            status='unverified',
            raw_user_meta_data={'password_set_by_user': False, 'must_change_password': True},
        )
        user.save = Mock()
        vendor = Vendors(
            id=6,
            user=user,
            brand_name='Son Tra Trek',
            email='vendor.gmail@gmail.com',
            status='pending_approval',
        )
        vendor.save = Mock()

        module = 'apps.vendors.services.vendor_service.'
        with ExitStack() as stack:
            vendors = stack.enter_context(patch(module + 'Vendors'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            send_mock = stack.enter_context(patch(module + 'send_email', return_value=(True, None)))
            vendors.objects.select_related.return_value.get.return_value = vendor

            updated = VendorService.review_application(6, 'approved', send_email_on_approve=True)

        self.assertEqual(user.status, 'active')
        self.assertTrue(user.password_hash)
        self.assertTrue(user.raw_user_meta_data['must_change_password'])
        self.assertTrue(updated._email_delivery['sent'])
        self.assertEqual(updated._email_delivery['recipient'], 'vendor.gmail@gmail.com')
        send_mock.assert_called_once()
        self.assertEqual(send_mock.call_args.args[0], 'vendor.gmail@gmail.com')
        serialized = VendorApplicationDetailSerializer(updated).data
        self.assertNotIn('initial_password', serialized)
        self.assertTrue(serialized['must_change_password'])

    def test_send_approval_email_endpoint_requires_bql_and_guards_changed_password(self):
        factory = APIRequestFactory()
        anon_req = factory.post('/api/v1/vendors/applications/5/send-approval-email/', {}, format='json')
        self.assertIn(VendorApplicationSendEmailView.as_view()(anon_req, pk=5).status_code, (401, 403))

        vendor_user = SimpleNamespace(id=10, role='vendor_admin', is_authenticated=True)
        v_req = factory.post('/api/v1/vendors/applications/5/send-approval-email/', {}, format='json')
        force_authenticate(v_req, user=vendor_user)
        self.assertEqual(VendorApplicationSendEmailView.as_view()(v_req, pk=5).status_code, 403)

        bql_user = SimpleNamespace(id=99, role='system_admin', is_authenticated=True)
        active_user = Users(
            id=15,
            email='changed@gmail.com',
            password_hash='user-hash',
            status='active',
            raw_user_meta_data={'must_change_password': False, 'password_set_by_user': True},
        )
        active_user.save = Mock()
        approved_vendor = Vendors(id=5, user=active_user, brand_name='Active Partner', email='changed@gmail.com', status='approved')

        module = 'apps.vendors.services.vendor_service.'
        with patch(module + 'Vendors.objects.select_related') as sr_mock:
            sr_mock.return_value.filter.return_value.first.return_value = approved_vendor
            req = factory.post('/api/v1/vendors/applications/5/send-approval-email/', {}, format='json')
            force_authenticate(req, user=bql_user)
            resp = VendorApplicationSendEmailView.as_view()(req, pk=5)
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data['code'], 'CONFIRM_PASSWORD_RESET')

        with patch(module + 'Vendors.objects.select_related') as sr_mock, \
             patch(module + 'transaction.atomic', side_effect=nullcontext), \
             patch(module + 'send_email', return_value=(True, None)) as send_mock:
            sr_mock.return_value.filter.return_value.first.return_value = approved_vendor
            req = factory.post('/api/v1/vendors/applications/5/send-approval-email/', {'confirm_reset': True}, format='json')
            force_authenticate(req, user=bql_user)
            resp = VendorApplicationSendEmailView.as_view()(req, pk=5)
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(active_user.raw_user_meta_data['must_change_password'])
        send_mock.assert_called_once()

    def test_application_detail_and_review_require_bql_and_call_existing_method(self):
        factory = APIRequestFactory()
        anon_req = factory.get('/api/v1/vendors/applications/5/')
        self.assertIn(VendorApplicationDetailView.as_view()(anon_req, pk=5).status_code, (401, 403))

        bql_user = SimpleNamespace(id=99, role='system_admin', is_authenticated=True)
        auth_req = factory.get('/api/v1/vendors/applications/5/')
        force_authenticate(auth_req, user=bql_user)
        with patch.object(VendorService, 'get_application_detail', return_value=None) as detail_mock:
            res = VendorApplicationDetailView.as_view()(auth_req, pk=5)
        self.assertEqual(res.status_code, 404)
        detail_mock.assert_called_once_with(5)

        patch_req = factory.patch('/api/v1/vendors/applications/5/review/', {'status': 'approved'}, format='json')
        force_authenticate(patch_req, user=bql_user)
        with patch.object(VendorService, 'get_application_detail', return_value=None) as detail_mock2:
            res2 = VendorApplicationReviewView.as_view()(patch_req, pk=5)
        self.assertEqual(res2.status_code, 404)
        detail_mock2.assert_called_once_with(5)

    def test_register_vendor_ignores_spoofed_commission_rate(self):
        with patch('apps.vendors.serializers.vendor_serializers.Users.objects.filter') as u_filter, \
             patch('apps.vendors.serializers.vendor_serializers.Vendors.objects.filter') as v_filter:
            u_filter.return_value.exists.return_value = False
            v_filter.return_value.exists.return_value = False
            serializer = VendorRegisterSerializer(data={
                'brand_name': 'Evil Partner',
                'email': 'evil@example.com',
                'phone': '0905999888',
                'commission_rate': '-0.5000',
            })
            self.assertTrue(serializer.is_valid(), serializer.errors)
            self.assertNotIn('commission_rate', serializer.validated_data)

        module = 'apps.vendors.services.vendor_service.'
        with ExitStack() as stack:
            users = stack.enter_context(patch(module + 'Users'))
            vendors = stack.enter_context(patch(module + 'Vendors'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            users.objects.create.return_value = Mock()
            vendors.objects.create.return_value = SimpleNamespace(id=2, brand_name='Evil Partner')

            VendorService.register_vendor({
                'brand_name': 'Evil Partner',
                'email': 'evil@example.com',
                'commission_rate': Decimal('0.0000'),
            })
            self.assertEqual(vendors.objects.create.call_args.kwargs['commission_rate'], Decimal('0.1000'))


class TripChatSecurityTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.customer = SimpleNamespace(id=12, email='cust@example.com', role='customer', is_authenticated=True)

    def test_user_can_access_trip_rejects_missing_or_invalid_date(self):
        with patch('apps.vendors.services.trip_chat_service.OrderItems.objects.filter') as oi_filter:
            for bad_date in (None, '', 'invalid-date', '2026-99-99'):
                self.assertFalse(TripChatService.user_can_access_trip(self.customer, 6, bad_date))
        oi_filter.assert_not_called()

    def test_user_can_access_trip_requires_paid_confirmed_booking_for_customer(self):
        with patch('apps.vendors.services.trip_chat_service.OrderItems.objects.filter') as oi_filter:
            oi_filter.return_value.exists.return_value = True
            allowed = TripChatService.user_can_access_trip(self.customer, 6, '2026-11-20')

        self.assertTrue(allowed)
        oi_filter.assert_called_once_with(
            tour_id=6,
            order_vendor__order__customer_id=12,
            order_vendor__scheduled_date=date(2026, 11, 20),
            order_vendor__status__in=['confirmed', 'completed'],
            order_vendor__order__payment_status='paid',
        )

    def test_get_trip_messages_and_send_message_reject_invalid_date(self):
        with self.assertRaises(ValueError):
            TripChatService.get_trip_messages(6, 'bad-date', current_user_id=12)
        with patch('apps.vendors.services.trip_chat_service.Tours.objects.filter') as tours_filter:
            tours_filter.return_value.first.return_value = SimpleNamespace(id=6)
            with self.assertRaises(ValueError):
                TripChatService.send_message(6, '', 'Hello', sender_id=12)

    def test_trip_chat_view_returns_400_for_missing_or_invalid_date(self):
        for params in ({'tour_id': 6}, {'tour_id': 6, 'date': 'not-a-date'}):
            req = self.factory.get('/api/v1/vendors/inbox/messages/', params)
            force_authenticate(req, user=self.customer)
            resp = VendorTripChatMessagesView.as_view()(req)
            self.assertEqual(resp.status_code, 400)

        for body in ({'tour_id': 6, 'content': 'Hi'}, {'tour_id': 6, 'scheduled_date': 'bad', 'content': 'Hi'}):
            req = self.factory.post('/api/v1/vendors/inbox/messages/', body, format='json')
            force_authenticate(req, user=self.customer)
            resp = VendorTripChatMessagesView.as_view()(req)
            self.assertEqual(resp.status_code, 400)


class VendorWalkInBookingTests(TestCase):
    def setUp(self):
        from apps.tours.models import Tours, TourSchedules
        self.unrelated_customer = Users.objects.create(
            name='Other User', email='other@example.com', role='customer', status='active'
        )
        owner = Users.objects.create(
            name='Vendor Owner', email='owner@example.com', role='vendor_admin', status='active'
        )
        self.vendor = Vendors.objects.create(user=owner, brand_name='Son Tra Co', status='approved')
        self.tour = Tours.objects.create(
            vendor=self.vendor, title='Peak Trail', slug='peak-trail',
            price=450000, duration_hours=3, status='published', max_capacity=5,
        )
        self.dep_date = date(2026, 12, 10)
        self.schedule = TourSchedules.objects.create(
            tour=self.tour, departure_date=self.dep_date, max_capacity=5, price=450000, status='open'
        )

    def test_walkin_booking_uses_walkin_account_sets_date_and_enforces_capacity(self):
        from apps.orders.models import Orders, OrderVendors
        created = VendorService.create_vendor_booking({
            'tour_id': self.tour.id,
            'schedule_id': self.schedule.id,
            'booking_date': '2026-12-10',
            'adults_count': 5,
            'customer_name': 'Khach Le',
            'customer_phone': '0905000111',
            'payment_status': 'paid',
        }, vendor_id=self.vendor.id)

        order = Orders.objects.get(order_code=created['order_code'])
        ov = OrderVendors.objects.get(id=int(created['id']))
        self.assertNotEqual(order.customer_id, self.unrelated_customer.id)
        self.assertEqual(order.customer.email, 'walkin@sontra.internal')
        self.assertEqual(ov.scheduled_date, self.dep_date)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 5)
        self.assertEqual(self.schedule.status, 'full')

        # Creating another booking for the full schedule must fail cleanly
        with self.assertRaisesMessage(ValueError, 'chỗ trống'):
            VendorService.create_vendor_booking({
                'tour_id': self.tour.id,
                'schedule_id': self.schedule.id,
                'adults_count': 1,
                'customer_name': 'Khach Thu 2',
            }, vendor_id=self.vendor.id)

        # Cancelling releases slots; occupying them elsewhere prevents reopening
        VendorService.update_booking_status(ov.id, 'cancelled', vendor_id=self.vendor.id)
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 0)
        self.assertEqual(self.schedule.status, 'open')

        VendorService.create_vendor_booking({
            'tour_id': self.tour.id,
            'schedule_id': self.schedule.id,
            'adults_count': 5,
            'customer_name': 'Khach Moi',
        }, vendor_id=self.vendor.id)
        with self.assertRaisesMessage(ValueError, 'khôi phục'):
            VendorService.update_booking_status(ov.id, 'confirmed', vendor_id=self.vendor.id)


class VendorInboxServiceTests(TestCase):
    def setUp(self):
        from datetime import date
        from apps.accounts.models import Users
        from apps.vendors.models import Vendors, Guides
        from apps.tours.models import Tours, TourSchedules

        self.sched_date = date(2026, 12, 1)

        self.vendor_a_user = Users.objects.create(
            name='Vendor A Owner',
            email='vendora@example.com',
            phone='0900000001',
            role='vendor',
        )
        self.vendor_a = Vendors.objects.create(
            user=self.vendor_a_user,
            brand_name='Brand A',
            status='approved',
        )

        self.guide_user = Users.objects.create(
            name='HDV Phan',
            email='guidephan@example.com',
            phone='0901112223',
            role='guide',
        )
        self.guide = Guides.objects.create(
            vendor=self.vendor_a,
            user=self.guide_user,
        )

        self.tour_a = Tours.objects.create(
            vendor=self.vendor_a,
            title='Cung Đỉnh Bàn Cờ',
            slug='cung-dinh-ban-co-inbox-test',
            price=500000,
            duration_hours=4.5,
            status='published',
        )
        TourSchedules.objects.create(
            tour=self.tour_a,
            guide=self.guide,
            departure_date=self.sched_date,
        )

        self.vendor_b_user = Users.objects.create(
            name='Vendor B Owner',
            email='vendorb@example.com',
            phone='0900000002',
            role='vendor',
        )
        self.vendor_b = Vendors.objects.create(
            user=self.vendor_b_user,
            brand_name='Brand B',
            status='approved',
        )
        self.tour_b = Tours.objects.create(
            vendor=self.vendor_b,
            title='Tour Riêng Vendor B',
            slug='tour-rieng-vendor-b-inbox-test',
            price=400000,
            duration_hours=3.0,
            status='published',
        )

    def test_paid_booking_populates_channels_roster_guests_and_assigned_guide(self):
        from apps.accounts.models import Users
        from apps.orders.models import Orders, OrderVendors, OrderItems

        online_customer = Users.objects.create(
            name='Khách Online',
            email='online@example.com',
            phone='0903334445',
            role='customer',
        )
        walkin_customer = Users.objects.create(
            name='Khách đặt tại quầy',
            email='walkin@sontra.internal',
            phone='0900000099',
            role='customer',
        )

        order_1 = Orders.objects.create(
            customer=online_customer,
            order_code='ORD-INBOX-001',
            grand_total=1500000,
            payment_status='paid',
        )
        ov_1 = OrderVendors.objects.create(
            order=order_1,
            vendor=self.vendor_a,
            scheduled_date=self.sched_date,
            subtotal=1500000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=ov_1,
            item_type='tour',
            tour=self.tour_a,
            quantity=3,
            unit_price=500000,
            price_at_sale_time=500000,
        )

        order_2 = Orders.objects.create(
            customer=walkin_customer,
            order_code='ORD-INBOX-002',
            grand_total=1000000,
            payment_status='paid',
            shipping_address={'customer_name': 'Khách Quầy B'},
        )
        ov_2 = OrderVendors.objects.create(
            order=order_2,
            vendor=self.vendor_a,
            scheduled_date=self.sched_date,
            subtotal=1000000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=ov_2,
            item_type='tour',
            tour=self.tour_a,
            quantity=2,
            unit_price=500000,
            price_at_sale_time=500000,
        )

        channels = TripChatService.get_trip_channels(vendor_id=self.vendor_a.id)
        self.assertEqual(len(channels), 1)
        ch = channels[0]
        self.assertEqual(ch['tour_id'], self.tour_a.id)
        self.assertEqual(ch['total_guests'], 5)
        self.assertEqual(ch['scheduled_date_formatted'], '01/12/2026')
        self.assertEqual(ch['date_formatted'], '01/12/2026')
        self.assertEqual(ch['guide_name'], 'HDV Phan')
        self.assertEqual(ch['guide_phone'], '0901112223')
        self.assertEqual(ch['tour_status'], 'published')
        self.assertEqual(ch['schedule_status'], 'open')

        from apps.tours.models import TourSchedules
        schedule = TourSchedules.objects.get(tour=self.tour_a, departure_date=self.sched_date)
        schedule.status = 'running'
        schedule.save(update_fields=['status'])
        channels_running = TripChatService.get_trip_channels(vendor_id=self.vendor_a.id)
        self.assertEqual(channels_running[0]['schedule_status'], 'running')
        detail_running = TripChatService.get_trip_messages(self.tour_a.id, '2026-12-01')
        self.assertEqual(detail_running['trip']['schedule_status'], 'running')

        detail = TripChatService.get_trip_messages(self.tour_a.id, '2026-12-01')
        trip_meta = detail['trip']
        self.assertEqual(trip_meta['guide']['name'], 'HDV Phan')
        self.assertEqual(trip_meta['guide']['phone'], '0901112223')
        roster_by_code = {c['order_code']: c for c in trip_meta['customers']}
        self.assertEqual(roster_by_code['ORD-INBOX-001']['name'], 'Khách Online')
        self.assertEqual(roster_by_code['ORD-INBOX-001']['guests_count'], 3)
        self.assertEqual(roster_by_code['ORD-INBOX-002']['name'], 'Khách Quầy B')
        self.assertEqual(roster_by_code['ORD-INBOX-002']['guests_count'], 2)

    def test_unpaid_excluded_and_chat_channels_scoped_by_vendor(self):
        from apps.accounts.models import Users
        from apps.orders.models import Orders, OrderVendors, OrderItems
        from apps.tours.models import TripChatMessages

        customer = Users.objects.create(
            name='Khách Chưa Trả',
            email='unpaid@example.com',
            phone='0907778889',
            role='customer',
        )
        unpaid_order = Orders.objects.create(
            customer=customer,
            order_code='ORD-UNPAID-001',
            grand_total=500000,
            payment_status='pending',
        )
        unpaid_ov = OrderVendors.objects.create(
            order=unpaid_order,
            vendor=self.vendor_a,
            scheduled_date=self.sched_date,
            subtotal=500000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=unpaid_ov,
            item_type='tour',
            tour=self.tour_a,
            quantity=2,
            unit_price=500000,
            price_at_sale_time=500000,
        )

        # Vendor B có tin nhắn trong TripChatMessages nhưng không được lộ sang Vendor A
        TripChatMessages.objects.create(
            tour=self.tour_b,
            scheduled_date=self.sched_date,
            sender=self.vendor_b_user,
            content='Tin nhắn nội bộ vendor B',
            message_type='text',
        )

        channels_a = TripChatService.get_trip_channels(vendor_id=self.vendor_a.id)
        self.assertEqual(channels_a, [])

        detail_a = TripChatService.get_trip_messages(self.tour_a.id, '2026-12-01')
        self.assertEqual(detail_a['trip']['customers'], [])
        self.assertEqual(detail_a['messages'], [])

    def test_system_welcome_message_idempotent_with_guide_and_anti_spoofing(self):
        from datetime import time, timedelta
        from django.utils import timezone
        from apps.accounts.models import Users
        from apps.orders.models import Orders, OrderVendors, OrderItems
        from apps.tours.models import TourSchedules
        from apps.tours.services.chat_welcome_service import SYSTEM_SENDER_NAME

        future_date = timezone.localdate() + timedelta(days=2)
        schedule = TourSchedules.objects.create(
            tour=self.tour_a,
            guide=self.guide,
            departure_date=future_date,
            start_time=time(7, 30),
            end_time=time(11, 30),
        )
        customer = Users.objects.create(
            name='Khách Web',
            email='webchat@example.com',
            phone='0908889990',
            role='customer',
        )
        order = Orders.objects.create(
            customer=customer,
            order_code='ORD-WEB-SYS-001',
            grand_total=500000,
            payment_status='paid',
        )
        ov = OrderVendors.objects.create(
            order=order,
            vendor=self.vendor_a,
            scheduled_date=future_date,
            subtotal=500000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=ov,
            item_type='tour',
            tour=self.tour_a,
            tour_schedule=schedule,
            quantity=2,
            unit_price=500000,
            price_at_sale_time=500000,
        )

        first_detail = TripChatService.get_trip_messages(
            self.tour_a.id, future_date.isoformat(), current_user_id=customer.id
        )
        sys_msgs = [m for m in first_detail['messages'] if m.get('message_type') == 'system_message']
        self.assertEqual(len(sys_msgs), 1)
        welcome = sys_msgs[0]
        self.assertTrue(str(welcome['id']).startswith('system-'))
        self.assertEqual(welcome['sender_name'], SYSTEM_SENDER_NAME)
        self.assertEqual(welcome['sender_type'], 'system')
        self.assertEqual(welcome['sender_role'], 'system')
        self.assertTrue(welcome['is_departure_notice'])
        self.assertFalse(welcome['is_me'])
        self.assertIn('1. Thông tin đơn đặt tour', welcome['content'])
        self.assertIn('2. Ngày và giờ khởi hành', welcome['content'])
        self.assertIn('3. Điểm tập trung', welcome['content'])
        self.assertIn('4. Lịch trình chi tiết', welcome['content'])
        self.assertIn('5. Thông tin hướng dẫn viên', welcome['content'])
        self.assertIn('HDV Phan', welcome['content'])
        self.assertIn('0901112223', welcome['content'])
        self.assertIn('ORD-WEB-SYS-001', welcome['content'])

        # Calling repeatedly must be idempotent
        second_detail = TripChatService.get_trip_messages(
            self.tour_a.id, future_date.isoformat(), current_user_id=customer.id
        )
        self.assertEqual(len(second_detail['messages']), 1)
        self.assertEqual(second_detail['messages'][0]['id'], welcome['id'])

        # Channel preview shows the SONTRARELOOP system message when no newer text exists
        channels = TripChatService.get_trip_channels(customer_id=customer.id)
        self.assertEqual(len(channels), 1)
        self.assertEqual(channels[0]['last_message']['sender_name'], SYSTEM_SENDER_NAME)
        self.assertEqual(channels[0]['last_message']['message_type'], 'system_message')

        # Normal send works and cannot spoof system_message
        sent = TripChatService.send_message(
            self.tour_a.id,
            future_date.isoformat(),
            'Chào HDV ạ!',
            message_type='system_message',
            sender_id=customer.id,
        )
        self.assertEqual(sent['message_type'], 'text')

        after_detail = TripChatService.get_trip_messages(
            self.tour_a.id, future_date.isoformat(), current_user_id=customer.id
        )
        self.assertEqual(len(after_detail['messages']), 2)
        self.assertEqual(after_detail['messages'][0]['message_type'], 'system_message')
        self.assertEqual(after_detail['messages'][1]['content'], 'Chào HDV ạ!')
        self.assertEqual(after_detail['messages'][1]['message_type'], 'text')

        # Updating guide phone / start time refreshes the SAME system message in place
        self.guide_user.phone = '0909998887'
        self.guide_user.save(update_fields=['phone'])
        schedule.start_time = time(8, 0)
        schedule.save(update_fields=['start_time'])
        refreshed_detail = TripChatService.get_trip_messages(
            self.tour_a.id, future_date.isoformat(), current_user_id=customer.id
        )
        refreshed_sys = [
            m for m in refreshed_detail['messages'] if m.get('message_type') == 'system_message'
        ]
        self.assertEqual(len(refreshed_sys), 1)
        self.assertEqual(refreshed_sys[0]['id'], welcome['id'])
        self.assertIn('0909998887', refreshed_sys[0]['content'])
        self.assertIn('08:00', refreshed_sys[0]['content'])

        # Even if legacy duplicate system rows exist in DB, only the latest one is returned
        from apps.tours.models.schedule_chat import ScheduleChatMessage
        legacy_dup = ScheduleChatMessage.objects.create(
            schedule_id=schedule.id,
            sender_id=None,
            sender_type=ScheduleChatMessage.SENDER_TYPE_SYSTEM,
            message_type=ScheduleChatMessage.MESSAGE_TYPE_SYSTEM,
            content=refreshed_sys[0]['content'],
            metadata=refreshed_sys[0]['metadata'],
            is_departure_notice=True,
        )
        deduped_detail = TripChatService.get_trip_messages(
            self.tour_a.id, future_date.isoformat(), current_user_id=customer.id
        )
        deduped_sys = [
            m for m in deduped_detail['messages'] if m.get('message_type') == 'system_message'
        ]
        self.assertEqual(len(deduped_sys), 1)
        self.assertEqual(deduped_sys[0]['id'], f'system-{legacy_dup.id}')

    def test_system_welcome_legacy_paid_booking_without_schedule_handles_missing_guide(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.accounts.models import Users
        from apps.orders.models import Orders, OrderVendors, OrderItems
        from apps.tours.services.chat_welcome_service import GUIDE_PENDING_TEXT

        future_date = timezone.localdate() + timedelta(days=5)
        customer = Users.objects.create(
            name='Khách Legacy',
            email='legacychat@example.com',
            phone='0907771112',
            role='customer',
        )
        order = Orders.objects.create(
            customer=customer,
            order_code='ORD-LEGACY-001',
            grand_total=400000,
            payment_status='paid',
        )
        ov = OrderVendors.objects.create(
            order=order,
            vendor=self.vendor_b,
            scheduled_date=future_date,
            subtotal=400000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=ov,
            item_type='tour',
            tour=self.tour_b,
            quantity=1,
            unit_price=400000,
            price_at_sale_time=400000,
        )

        detail = TripChatService.get_trip_messages(
            self.tour_b.id, future_date.isoformat(), current_user_id=customer.id
        )
        self.assertEqual(len(detail['messages']), 1)
        msg = detail['messages'][0]
        self.assertEqual(msg['message_type'], 'system_message')
        self.assertTrue(msg['is_departure_notice'])
        self.assertIn('ORD-LEGACY-001', msg['content'])
        self.assertIn(GUIDE_PENDING_TEXT, msg['content'])


class VendorDashboardReviewOverviewTests(SimpleTestCase):
    def test_dashboard_includes_review_overview_summary_and_recent_reviews(self):
        from datetime import datetime
        vendor = SimpleNamespace(
            id=23,
            brand_name='Son Tra Eco',
            status='approved',
            avg_rating=Decimal('4.50'),
            total_reviews=2,
        )
        tour = SimpleNamespace(
            id=6,
            title='Chinh phục đỉnh Bàn Cờ',
            avg_rating=Decimal('4.50'),
            total_reviews=2,
            status='published',
        )
        rev1 = SimpleNamespace(
            id=101,
            tour_id=6,
            tour=tour,
            guide_id=None,
            guide=None,
            order_vendor_id=11,
            order_vendor=SimpleNamespace(order=SimpleNamespace(order_code='ORD-101')),
            customer=SimpleNamespace(name='Nguyễn Văn An'),
            rating=5,
            comment='Trải nghiệm tuyệt vời!',
            images=[{'type': 'review_meta', 'guide_rating': 5, 'tour_tags': ['Cảnh đẹp']}],
            created_at=datetime(2026, 11, 20, 9, 0),
        )
        rev2 = SimpleNamespace(
            id=102,
            tour_id=6,
            tour=tour,
            guide_id=None,
            guide=None,
            order_vendor_id=12,
            order_vendor=SimpleNamespace(order=SimpleNamespace(order_code='ORD-102')),
            customer=SimpleNamespace(name='Trần Thị Bình'),
            rating=2,
            comment='Khởi hành hơi trễ.',
            images=[{'type': 'review_meta', 'low_rating_reasons': ['Trễ giờ']}],
            created_at=datetime(2026, 11, 19, 8, 30),
        )

        module = 'apps.vendors.services.vendor_service.'
        with ExitStack() as stack:
            vendors = stack.enter_context(patch(module + 'Vendors'))
            tours = stack.enter_context(patch(module + 'Tours'))
            ov_cls = stack.enter_context(patch(module + 'OrderVendors'))
            oi_cls = stack.enter_context(patch(module + 'OrderItems'))
            fin = stack.enter_context(patch(module + 'vendor_finance'))
            reviews_cls = stack.enter_context(patch('apps.gamification.models.gamification_models.Reviews'))

            vendors.objects.get.return_value = vendor
            fin.return_value = (
                {'total_gross_amount': 10000, 'monthly_revenue': 10000, 'previous_month_revenue': 0},
                {'period': '3m', 'data': []},
                {'summary': {'gross_amount': 10000, 'vendor_net_amount': 8500}},
            )
            ov_qs = ov_cls.objects.filter.return_value
            ov_qs.values.return_value.annotate.return_value = []
            ov_qs.filter.return_value.count.return_value = 0
            ov_qs.select_related.return_value.prefetch_related.return_value.order_by.return_value.__getitem__.return_value = []
            oi_cls.objects.filter.return_value.exclude.return_value.exclude.return_value.values.return_value.annotate.return_value = []
            tours.objects.filter.return_value.order_by.return_value = [tour]
            reviews_cls.objects.filter.return_value.select_related.return_value.order_by.return_value = [rev1, rev2]

            result = VendorService.get_vendor_dashboard(23, '3m')

        ro = result['review_overview']
        self.assertEqual(ro['summary']['total_reviews'], 2)
        self.assertEqual(ro['summary']['avg_rating'], 3.5)
        self.assertEqual(ro['summary']['five_star_count'], 1)
        self.assertEqual(ro['summary']['five_star_rate'], 50)
        self.assertEqual(ro['summary']['unreplied_count'], 2)
        self.assertEqual(ro['summary']['low_unreplied_count'], 1)
        self.assertEqual(ro['summary']['rating_breakdown']['5'], 1)
        self.assertEqual(ro['summary']['rating_breakdown']['2'], 1)
        self.assertEqual(len(ro['recent_reviews']), 2)
        self.assertEqual(ro['recent_reviews'][0]['customer_name'], 'Nguyễn V. A.')
        self.assertEqual(ro['recent_reviews'][0]['order_code'], 'ORD-101')
        self.assertEqual(result['quality_alert']['level'], 'attention')

    def test_get_vendor_reviews_lists_guides_and_reviews(self):
        tour = SimpleNamespace(id=6, title='Đỉnh Bàn Cờ', avg_rating=Decimal('5.00'), total_reviews=1)
        guide = SimpleNamespace(id=3, user=SimpleNamespace(name='HDV Minh'))
        module = 'apps.vendors.services.vendor_service.'
        with ExitStack() as stack:
            tours = stack.enter_context(patch(module + 'Tours'))
            guides = stack.enter_context(patch(module + 'Guides'))
            reviews_cls = stack.enter_context(patch('apps.gamification.models.gamification_models.Reviews'))

            tours.objects.filter.return_value.order_by.return_value = [tour]
            guides.objects.filter.return_value.select_related.return_value.order_by.return_value = [guide]
            reviews_cls.objects.filter.return_value.select_related.return_value.order_by.return_value = []

            res = VendorService.get_vendor_reviews(vendor_id=23)

        self.assertEqual(res['guides'], [{'id': 3, 'name': 'HDV Minh'}])
        self.assertEqual(res['tours'], [{'id': 6, 'title': 'Đỉnh Bàn Cờ'}])
        self.assertEqual(res['summary']['total_reviews'], 0)


class VendorLicenseStorageTests(SimpleTestCase):
    def test_parse_private_storage_ref_validates_format_and_traversal(self):
        from common.supabase_storage import parse_private_storage_ref

        self.assertEqual(
            parse_private_storage_ref('supabase://vendor-licenses/pending/gpkd.pdf'),
            ('vendor-licenses', 'pending/gpkd.pdf'),
        )
        self.assertEqual(parse_private_storage_ref('supabase://vendor-licenses/../secret.pdf'), (None, None))
        self.assertEqual(parse_private_storage_ref('/media/vendor_logos/a.png'), (None, None))

    def test_create_signed_url_handles_missing_config_and_success(self):
        from django.test import override_settings
        from common.supabase_storage import create_signed_url

        with override_settings(SUPABASE_URL='', SUPABASE_SECRET_KEY=''), patch.dict(
            'os.environ', {'SUPABASE_URL': '', 'SUPABASE_SECRET_KEY': '', 'SUPABASE_SERVICE_ROLE_KEY': ''}
        ):
            url, err = create_signed_url('vendor-licenses', 'pending/gpkd.pdf')
            self.assertIsNone(url)
            self.assertIn('SUPABASE_URL', err)

        mock_resp = Mock(status_code=200)
        mock_resp.json.return_value = {'signedURL': '/object/sign/vendor-licenses/pending/gpkd.pdf?token=abc'}
        with override_settings(
            SUPABASE_URL='https://proj.supabase.co',
            SUPABASE_SECRET_KEY='sb_secret_test',
        ), patch('common.supabase_storage.requests.post', return_value=mock_resp) as post_mock:
            url, err = create_signed_url('vendor-licenses', 'pending/gpkd.pdf', expires_in=300)

        self.assertIsNone(err)
        self.assertEqual(
            url,
            'https://proj.supabase.co/storage/v1/object/sign/vendor-licenses/pending/gpkd.pdf?token=abc',
        )
        self.assertEqual(post_mock.call_args.kwargs['json'], {'expiresIn': 300})

    def test_license_url_endpoint_requires_bql_and_returns_signed_url(self):
        factory = APIRequestFactory()
        view = VendorApplicationLicenseUrlView.as_view()

        req_anon = factory.get('/api/v1/vendors/applications/5/license-url/')
        self.assertIn(view(req_anon, pk=5).status_code, (401, 403))

        req_cust = factory.get('/api/v1/vendors/applications/5/license-url/')
        force_authenticate(req_cust, user=SimpleNamespace(id=9, role='customer', is_authenticated=True))
        self.assertEqual(view(req_cust, pk=5).status_code, 403)

        bql_user = SimpleNamespace(id=1, role='system_admin', is_authenticated=True)
        vendor_with_file = SimpleNamespace(id=5, license_file_url='supabase://vendor-licenses/pending/123.pdf')
        req_bql = factory.get('/api/v1/vendors/applications/5/license-url/')
        force_authenticate(req_bql, user=bql_user)
        with patch('apps.vendors.views.vendor_views.VendorService.get_application_detail', return_value=vendor_with_file), \
             patch('apps.vendors.views.vendor_views.create_signed_url', return_value=('https://signed.example/123.pdf', None)):
            resp = view(req_bql, pk=5)

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['data']['has_file'], True)
        self.assertEqual(resp.data['data']['url'], 'https://signed.example/123.pdf')
        self.assertEqual(resp.data['data']['is_pdf'], True)

        vendor_empty = SimpleNamespace(id=6, license_file_url='')
        req_empty = factory.get('/api/v1/vendors/applications/6/license-url/')
        force_authenticate(req_empty, user=bql_user)
        with patch('apps.vendors.views.vendor_views.VendorService.get_application_detail', return_value=vendor_empty):
            resp_empty = view(req_empty, pk=6)
        self.assertEqual(resp_empty.status_code, 200)
        self.assertEqual(resp_empty.data['data']['has_file'], False)
