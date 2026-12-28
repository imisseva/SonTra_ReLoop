import datetime
from contextlib import ExitStack, nullcontext
from datetime import time, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, Mock, patch

from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.views.auth_views import AdminUserListView, ResetPasswordView
from apps.payments.views.admin_payment_views import ConservationFundAdminView
from apps.payments.views.payos_views import confirm_order_payment
from apps.tours.services.guide_trip_service import GuideTripService
from apps.tours.services.tour_service import TourService
from apps.tours.services.tour_validation import validate_booking_steps
from apps.tours.views.tour_views import GuideScheduleParticipantsView
from apps.vendors.services.vendor_service import VendorService


class WebAndBackendBugfixTests(SimpleTestCase):
    def test_validate_booking_steps_allows_almost_full_schedule(self):
        now = timezone.make_aware(datetime.datetime(2026, 6, 1, 8, 0))
        tour = SimpleNamespace(
            status='published',
            tour_type='shared',
            cutoff_hours=12,
            min_age=6,
            min_pax=1,
            max_pax=15,
            allowed_route=None,
        )
        schedule = SimpleNamespace(
            status='almost_full',
            departure_date=datetime.date(2026, 6, 5),
            start_time=time(8, 0),
            end_time=time(12, 0),
            booked_count=8,
            max_capacity=10,
        )
        with patch(
            'apps.tours.services.tour_validation.get_active_pricing_config',
            return_value={'min_age_default': 6},
        ):
            validate_booking_steps(
                schedule=schedule,
                tour=tour,
                adults_count=2,
                children_count=0,
                health_declared=True,
                now=now,
            )

    def test_format_tour_from_db_preserves_canonical_tour_types(self):
        for raw_type in ('shared', 'private', 'family', 'group', 'organized'):
            tour = SimpleNamespace(
                id=1,
                title='Test',
                slug='test',
                description='',
                cover_image_url='',
                images=[],
                price=250000,
                max_capacity=20,
                tour_type=raw_type,
                difficulty_level='moderate',
                duration_hours=4,
                avg_rating=0,
                total_reviews=0,
                status='published',
                vendor_id=1,
                vendor=None,
                routes=None,
            )
            with patch.object(TourService, '_upcoming_schedules', return_value=MagicMock(filter=MagicMock(return_value=[]))):
                formatted = TourService._format_tour_from_db(tour)
            self.assertEqual(formatted['tour_type'], raw_type)

    def test_deposit_booking_sends_deposit_amount_not_full_total_to_payos(self):
        customer = SimpleNamespace(
            id=7,
            is_authenticated=True,
            is_active=True,
            email='owner@example.com',
            name='Owner',
            phone='0901234567',
        )
        schedule = SimpleNamespace(
            id=12,
            remaining_slots=15,
            price=200000,
            booked_count=0,
            max_capacity=15,
            status='open',
            departure_date=timezone.localdate() + timedelta(days=5),
            start_time=time(8, 0),
            end_time=time(12, 0),
            guide=None,
            save=Mock(),
        )
        tour = SimpleNamespace(
            id=1,
            slug='group-tour',
            vendor=SimpleNamespace(commission_rate=None),
            title='Group Tour',
            price=200000,
            base_price=200000,
            floor_price=170000,
            tour_type='group',
            status='published',
            cutoff_hours=12,
            min_age=6,
            min_pax=1,
            max_pax=15,
            allowed_route=None,
        )
        data = {
            'tour_id': 1,
            'schedule_id': 12,
            'adults_count': 2,
            'children_count': 0,
            'customer_name': 'Contact',
            'customer_phone': '0901234567',
            'customer_email': 'contact@example.com',
            'payment_method': 'payos',
            'health_declared': True,
            'pay_deposit': True,
        }
        module = 'apps.tours.services.tour_service.'
        with ExitStack() as stack:
            stack.enter_context(patch('apps.payments.services.booking_expiry.expire_unpaid_bookings'))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            stack.enter_context(patch(module + 'Users'))
            orders = stack.enter_context(patch(module + 'Orders'))
            stack.enter_context(patch(module + 'OrderVendors'))
            stack.enter_context(patch(module + 'OrderItems'))
            stack.enter_context(patch(module + 'TourParticipants'))
            stack.enter_context(patch(module + 'invalidate_public_tour_cache'))
            stack.enter_context(patch(module + 'get_active_pricing_config', return_value={
                'hold_minutes': 15,
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 170000,
            }))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 170000,
            }))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            payos_create = stack.enter_context(patch(
                'apps.payments.services.payos_service.PayOSService.create_payment_link',
                return_value={'status': 'success', 'data': {'checkoutUrl': 'https://payos.test'}},
            ))
            pt_cls = stack.enter_context(patch('apps.payments.models.payment_models.PaymentTransactions'))
            tours.objects.select_related.return_value.filter.return_value.first.return_value = tour
            schedules.objects.select_for_update.return_value.filter.return_value.order_by.return_value = [schedule]
            orders.objects.create.return_value = SimpleNamespace(id=3, order_code='ORD-DEP-3')

            result = TourService.book_tour_slot(data, customer=customer)

        # 2 adults * 200,000 = 400,000; 30% deposit = 120,000
        self.assertEqual(result['total_price'], 400000)
        self.assertEqual(payos_create.call_args.kwargs['amount'], 120000)
        self.assertEqual(pt_cls.objects.create.call_args.kwargs['amount'], Decimal(120000))

    def test_vendor_complete_booking_blocks_cancelled_and_refund_requested(self):
        for status_val, refund_val, expected_msg in (
            ('cancelled', 'none', 'đã hủy'),
            ('confirmed', 'requested', 'hoàn tiền'),
        ):
            ov = SimpleNamespace(
                id=10,
                status=status_val,
                refund_status=refund_val,
                order=SimpleNamespace(payment_status='paid', shipping_address={'payment_method': 'payos'}),
            )
            with patch('apps.vendors.services.vendor_service.transaction.atomic', side_effect=nullcontext), \
                 patch('apps.vendors.services.vendor_service.OrderVendors') as ov_cls:
                ov_cls.objects.select_for_update.return_value.filter.return_value.filter.return_value.first.return_value = ov
                with self.assertRaisesRegex(ValueError, expected_msg):
                    VendorService.update_booking_status(10, 'completed', vendor_id=5)

    def test_finish_trip_sets_completed_at_for_payout_eligibility(self):
        schedule = MagicMock(id=10, status='in_progress', actual_started_at=timezone.now())
        latest_log = SimpleNamespace(attendance_stage='return', participant_status='returned')
        attendance_logs = MagicMock()
        attendance_logs.first.return_value = latest_log
        participant = SimpleNamespace(
            id=1,
            order_item_id=101,
            order_item=SimpleNamespace(order_vendor_id=55),
            attendance_logs=attendance_logs,
        )
        with patch('apps.tours.services.guide_trip_service.transaction.atomic', side_effect=nullcontext), \
             patch('apps.tours.services.guide_trip_service.TourSchedules') as mock_sch, \
             patch('apps.tours.services.guide_trip_service.OrderVendors') as mock_ov, \
             patch('apps.tours.services.guide_trip_service.TripFieldEvent'), \
             patch.object(GuideTripService, 'get_participants', return_value=[participant]):
            mock_sch.objects.select_for_update.return_value.filter.return_value.first.return_value = schedule
            _, outcome, _ = GuideTripService.finish_trip(99, 10, 'Done')

        self.assertEqual(outcome, 'finished')
        update_kwargs = mock_ov.objects.filter.return_value.exclude.return_value.update.call_args.kwargs
        self.assertEqual(update_kwargs['status'], 'completed')
        self.assertIsNotNone(update_kwargs['completed_at'])

    def test_vendor_update_booking_status_sets_completed_at_and_blocks_unpaid_online(self):
        unpaid_online_ov = SimpleNamespace(
            id=11,
            status='waiting_payment',
            refund_status='none',
            order=SimpleNamespace(payment_status='pending', shipping_address={'payment_method': 'payos'}),
            save=Mock(),
        )
        with patch('apps.vendors.services.vendor_service.transaction.atomic', side_effect=nullcontext), \
             patch('apps.vendors.services.vendor_service.OrderVendors') as ov_cls:
            ov_cls.objects.select_for_update.return_value.filter.return_value.filter.return_value.first.return_value = unpaid_online_ov
            with self.assertRaisesRegex(ValueError, 'chưa hoàn tất thanh toán'):
                VendorService.update_booking_status(11, 'confirmed', vendor_id=5)

        paid_ov = SimpleNamespace(
            id=12,
            status='confirmed',
            completed_at=None,
            refund_status='none',
            order=SimpleNamespace(payment_status='paid', shipping_address={'payment_method': 'payos'}),
            save=Mock(),
        )
        with patch('apps.vendors.services.vendor_service.transaction.atomic', side_effect=nullcontext), \
             patch('apps.vendors.services.vendor_service.OrderVendors') as ov_cls:
            ov_cls.objects.select_for_update.return_value.filter.return_value.filter.return_value.first.return_value = paid_ov
            res = VendorService.update_booking_status(12, 'completed', vendor_id=5)

        self.assertEqual(res['status'], 'completed')
        self.assertIsNotNone(paid_ov.completed_at)
        self.assertIn('completed_at', paid_ov.save.call_args.kwargs['update_fields'])

    def test_guide_participants_view_rejects_mismatched_methods_with_405(self):
        guide = SimpleNamespace(id=5, role='guide', is_authenticated=True)
        factory = APIRequestFactory()
        get_detail = factory.get('/api/v1/tours/guide/schedules/1/participants/9/')
        force_authenticate(get_detail, user=guide)
        self.assertEqual(GuideScheduleParticipantsView.as_view()(get_detail, schedule_id=1, participant_id=9).status_code, 405)

        patch_collection = factory.patch('/api/v1/tours/guide/schedules/1/participants/', {}, format='json')
        force_authenticate(patch_collection, user=guide)
        self.assertEqual(GuideScheduleParticipantsView.as_view()(patch_collection, schedule_id=1).status_code, 405)

    def test_reset_password_increments_token_version_and_admin_user_list_handles_null_email(self):
        user = SimpleNamespace(
            id=9,
            pk=9,
            email=None,
            name=None,
            phone='0901234567',
            role='customer',
            status='active',
            total_eco_points=0,
            avatar_url='',
            created_at=None,
            password_hash='old',
            raw_user_meta_data={'token_version': 2, 'must_change_password': True},
            set_password=Mock(),
            save=Mock(),
        )
        req = APIRequestFactory().post(
            '/api/v1/accounts/reset-password/',
            {'uid': 'OQ', 'token': 'tok', 'new_password': 'NewStrongPass!99'},
            format='json',
        )
        with patch('apps.accounts.views.auth_views.UserRepository.get_by_id', return_value=user), \
             patch('apps.accounts.views.auth_views.password_reset_token_generator.check_token', return_value=True), \
             patch.object(ResetPasswordView, 'throttle_classes', []):
            resp = ResetPasswordView.as_view()(req)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(user.raw_user_meta_data['token_version'], 3)
        self.assertFalse(user.raw_user_meta_data['must_change_password'])

        admin = SimpleNamespace(id=1, role='system_admin', is_authenticated=True)
        list_req = APIRequestFactory().get('/api/v1/accounts/users/')
        force_authenticate(list_req, user=admin)
        users_qs = MagicMock()
        users_qs.filter.return_value = users_qs
        users_qs.order_by.return_value = users_qs
        users_qs.__getitem__.return_value = [user]
        users_qs.aggregate.return_value = {'total_users': 1, 'total_customers': 1, 'total_vendors': 0, 'total_staffs': 0}
        vendors_qs = MagicMock()
        vendors_qs.values.return_value = []
        with patch('apps.accounts.views.auth_views.Users.objects', users_qs), \
             patch('apps.vendors.models.Vendors.objects.filter', return_value=vendors_qs):
            list_resp = AdminUserListView.as_view()(list_req)
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(list_resp.data['results'][0]['name'], 'Người dùng #9')

    def test_conservation_fund_maps_community_support_category(self):
        admin = SimpleNamespace(id=1, role='system_admin', is_authenticated=True)
        req = APIRequestFactory().get('/api/v1/payments/conservation-funds/')
        force_authenticate(req, user=admin)
        alloc = SimpleNamespace(
            id=1,
            project_name='Hỗ trợ cộng đồng',
            category='community_support',
            allocated_amount=Decimal('5000000'),
            disbursed_at=timezone.now(),
            beneficiary_name='Cộng đồng',
            notes='',
            evidence_url='',
        )
        alloc_qs = MagicMock()
        alloc_qs.all.return_value.order_by.return_value = [alloc]
        with patch('apps.payments.views.admin_payment_views._get_conservation_fund_totals', return_value=(Decimal('20000000'), Decimal('5000000'), Decimal('15000000'))), \
             patch('apps.payments.views.admin_payment_views.ConservationAllocations.objects', alloc_qs):
            resp = ConservationFundAdminView.as_view()(req)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['allocations'][0]['category_label'], 'Hỗ Trợ Cộng Đồng Địa Phương')
