from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import Users
from apps.gamification.services.reward_service import RewardService
from apps.gamification.views.admin_voucher_views import (
    AdminVoucherDetailView,
    AdminVoucherListCreateView,
)
from apps.orders.models import UserVouchers, Vouchers
from apps.orders.services.cart_service import CartService
from apps.orders.services.voucher_service import (
    issue_event_voucher,
    resolve_and_validate_booking_vouchers,
)
from apps.tours.models import TourSchedules, Tours
from apps.tours.services.pricing_engine import PricingValidationError, calculate_tour_pricing
from apps.vendors.models import Vendors


class VoucherRulesComprehensiveTests(TestCase):
    def setUp(self):
        self.now = timezone.now()
        self.admin = Users.objects.create(
            name='Admin QA',
            role='system_admin',
            email='admin-voucher@test.local',
            status='active',
        )
        self.customer = Users.objects.create(
            name='Customer QA',
            role='customer',
            email='customer-voucher@test.local',
            phone='0905123456',
            status='active',
            total_eco_points=500,
        )
        self.vendor_owner_a = Users.objects.create(
            name='Vendor Owner A',
            role='vendor_admin',
            email='va@test.local',
            status='active',
        )
        self.vendor_owner_b = Users.objects.create(
            name='Vendor Owner B',
            role='vendor_admin',
            email='vb@test.local',
            status='active',
        )
        self.vendor_a = Vendors.objects.create(
            user=self.vendor_owner_a,
            brand_name='Son Tra Eco A',
            status='approved',
        )
        self.vendor_b = Vendors.objects.create(
            user=self.vendor_owner_b,
            brand_name='Son Tra Eco B',
            status='approved',
        )
        self.tour_shared = Tours.objects.create(
            vendor=self.vendor_a,
            title='Trekking Dinh Ban Co',
            slug='trekking-dinh-ban-co-qa',
            tour_type='shared',
            price=Decimal('450000'),
            base_price=Decimal('450000'),
            floor_price=Decimal('170000'),
            duration_hours=4,
            status='published',
        )
        self.tour_private = Tours.objects.create(
            vendor=self.vendor_b,
            title='Private Sunset Tour',
            slug='private-sunset-tour-qa',
            tour_type='private',
            price=Decimal('900000'),
            base_price=Decimal('900000'),
            trip_price=Decimal('900000'),
            floor_price=Decimal('200000'),
            duration_hours=3,
            status='published',
        )
        dep = timezone.localdate() + timedelta(days=5)
        self.schedule_shared = TourSchedules.objects.create(
            tour=self.tour_shared,
            departure_date=dep,
            max_capacity=10,
            booked_count=0,
            price=Decimal('450000'),
            status='open',
        )
        self.schedule_private = TourSchedules.objects.create(
            tour=self.tour_private,
            departure_date=dep + timedelta(days=1),
            max_capacity=6,
            booked_count=0,
            price=Decimal('900000'),
            status='open',
        )
        self.factory = APIRequestFactory()

    def _admin_post(self, payload):
        req = self.factory.post('/api/v1/gamification/admin/vouchers/', payload, format='json')
        force_authenticate(req, user=self.admin)
        return AdminVoucherListCreateView.as_view()(req)

    def _admin_patch(self, pk, payload):
        req = self.factory.patch(f'/api/v1/gamification/admin/vouchers/{pk}/', payload, format='json')
        force_authenticate(req, user=self.admin)
        return AdminVoucherDetailView.as_view()(req, pk=pk)

    def _admin_get(self):
        req = self.factory.get('/api/v1/gamification/admin/vouchers/')
        force_authenticate(req, user=self.admin)
        return AdminVoucherListCreateView.as_view()(req)

    def test_admin_create_valid_percent_and_fixed_vouchers(self):
        # Valid platform percent voucher (<=5% with max_discount & min_order_value)
        res_pct = self._admin_post({
            'title': 'Giam 5% San',
            'code': 'PLAT5P',
            'reward_type': 'discount',
            'funding_source': 'platform',
            'discount_type': 'percent',
            'discount_percent': 5,
            'max_discount': 25000,
            'min_order_value': 200000,
            'points_required': 100,
            'quantity_total': 50,
            'per_user_limit': 1,
            'applicable_tour_id': self.tour_shared.id,
            'applicable_tour_types': ['shared'],
        })
        self.assertEqual(res_pct.status_code, 201)
        v_pct = res_pct.data['voucher']
        self.assertEqual(v_pct['discount_type'], 'percent')
        self.assertEqual(v_pct['max_discount'], 25000.0)
        self.assertEqual(v_pct['applicable_tour_id'], self.tour_shared.id)
        self.assertEqual(v_pct['runtime_status'], 'active')

        # Valid fixed eco_budget voucher (20k requires min_order >= 80k -> 200k floor)
        res_fix = self._admin_post({
            'title': 'Giam 20k Eco',
            'code': 'ECO20K',
            'reward_type': 'discount',
            'funding_source': 'eco_budget',
            'discount_type': 'fixed',
            'discount_amount': 20000,
            'min_order_value': 250000,
            'points_required': 150,
            'quantity_total': 20,
            'per_user_limit': 2,
        })
        self.assertEqual(res_fix.status_code, 201)
        self.assertEqual(res_fix.data['voucher']['max_discount'], 20000.0)

        # GET returns policy + published tours dynamically
        get_res = self._admin_get()
        self.assertEqual(get_res.status_code, 200)
        self.assertIn('policy', get_res.data)
        self.assertGreaterEqual(len(get_res.data['tours']), 2)

    def test_admin_create_rejects_unsafe_or_invalid_configurations(self):
        base = {
            'title': 'Bad Voucher',
            'reward_type': 'discount',
            'funding_source': 'platform',
            'points_required': 100,
            'min_order_value': 200000,
        }
        # Both percent and amount
        self.assertEqual(
            self._admin_post({**base, 'discount_percent': 5, 'discount_amount': 10000, 'max_discount': 20000}).status_code,
            400,
        )
        # Missing max_discount for percent
        self.assertEqual(
            self._admin_post({**base, 'discount_type': 'percent', 'discount_percent': 5}).status_code,
            400,
        )
        # Platform percent > 5%
        self.assertEqual(
            self._admin_post({**base, 'discount_type': 'percent', 'discount_percent': 15, 'max_discount': 30000}).status_code,
            400,
        )
        # Platform fixed 20k with min_order 200k (20k > 5% of 200k = 10k)
        self.assertEqual(
            self._admin_post({**base, 'discount_type': 'fixed', 'discount_amount': 20000, 'min_order_value': 200000}).status_code,
            400,
        )
        # End date before start date
        self.assertEqual(
            self._admin_post({
                **base,
                'discount_type': 'fixed',
                'discount_amount': 10000,
                'effective_from': (self.now + timedelta(days=5)).isoformat(),
                'effective_to': (self.now + timedelta(days=2)).isoformat(),
            }).status_code,
            400,
        )
        # per_user_limit > quantity_total
        self.assertEqual(
            self._admin_post({
                **base,
                'discount_type': 'fixed',
                'discount_amount': 10000,
                'quantity_total': 2,
                'per_user_limit': 5,
            }).status_code,
            400,
        )
        # Invalid quantity_total = 0
        self.assertEqual(
            self._admin_post({
                **base,
                'discount_type': 'fixed',
                'discount_amount': 10000,
                'quantity_total': 0,
            }).status_code,
            400,
        )

    def test_admin_patch_prevents_lowering_quantity_below_redeemed(self):
        v = Vouchers.objects.create(
            code='PATCH1',
            title='Voucher Patch',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            max_discount=Decimal('10000'),
            min_order_value=Decimal('200000'),
            points_required=50,
            quantity_total=10,
            quantity_redeemed=4,
            per_user_limit=1,
            funding_source='platform',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        bad = self._admin_patch(v.id, {'quantity_total': 3})
        self.assertEqual(bad.status_code, 400)
        ok = self._admin_patch(v.id, {'quantity_total': 6, 'title': 'Voucher Updated'})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data['voucher']['quantity_total'], 6)
        self.assertEqual(ok.data['voucher']['title'], 'Voucher Updated')

    def test_marketplace_hides_and_blocks_claiming_weather_and_event_vouchers(self):
        weather_v = Vouchers.objects.create(
            code='SR-WX-105',
            title='Bu thoi tiet 100%',
            discount_type='percent',
            discount_percent=100,
            points_required=0,
            funding_source='eco_budget',
            trigger='weather_cancel',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=30),
        )
        manual_v = Vouchers.objects.create(
            code='ECO-MAN-5P',
            title='Uu dai xanh 5%',
            discount_type='percent',
            discount_percent=5,
            max_discount=Decimal('25000'),
            min_order_value=Decimal('200000'),
            points_required=50,
            funding_source='platform',
            trigger='manual',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=30),
        )

        catalog_codes = list(RewardService.get_active_rewards().values_list('code', flat=True))
        self.assertNotIn('SR-WX-105', catalog_codes)
        self.assertIn('ECO-MAN-5P', catalog_codes)

        with self.assertRaises(ValidationError):
            RewardService.redeem_reward(self.customer, weather_v.id)

        res = RewardService.redeem_reward(self.customer, manual_v.id)
        self.assertTrue(res['success'])

    def test_booking_voucher_error_codes_expired_upcoming_inactive_used_exhausted_scope(self):
        # Expired voucher
        expired = Vouchers.objects.create(
            code='EXP-1',
            title='Expired',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            effective_from=self.now - timedelta(days=10),
            effective_to=self.now - timedelta(days=1),
        )
        UserVouchers.objects.create(user=self.customer, voucher=expired, status='unused')
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='EXP-1',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_EXPIRED')

        # Upcoming voucher
        upcoming = Vouchers.objects.create(
            code='UPC-1',
            title='Upcoming',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            effective_from=self.now + timedelta(days=2),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=upcoming, status='unused')
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='UPC-1',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_NOT_STARTED')

        # Inactive voucher
        inactive = Vouchers.objects.create(
            code='OFF-1',
            title='Inactive',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            is_active=False,
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=inactive, status='unused')
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='OFF-1',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_INACTIVE')

        # Already used voucher
        used_v = Vouchers.objects.create(
            code='USED-1',
            title='Used',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=used_v, status='used')
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='USED-1',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_ALREADY_USED')

        # Exhausted voucher (not owned)
        exhausted = Vouchers.objects.create(
            code='EXH-1',
            title='Exhausted',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            quantity_total=5,
            quantity_redeemed=5,
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code=exhausted.code,
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_EXHAUSTED')

        # Gift voucher rejected for booking
        gift = Vouchers.objects.create(
            code='GIFT-CUP',
            title='Binh giu nhiet',
            reward_type='gift',
            funding_source='platform',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=gift, status='unused')
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='GIFT-CUP',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_NOT_APPLICABLE_TO_BOOKING')

        # Per-user limit reached
        limited = Vouchers.objects.create(
            code='LIM-1',
            title='Limited 1',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            per_user_limit=1,
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=limited, status='used')
        UserVouchers.objects.create(user=self.customer, voucher=limited, status='unused')
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='LIM-1',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_USER_LIMIT_REACHED')

    def test_stacking_and_combined_discount_cap(self):
        v1 = Vouchers.objects.create(
            code='PLAT-A',
            title='Platform A',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        v2 = Vouchers.objects.create(
            code='PLAT-B',
            title='Platform B',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=v1, status='unused')
        UserVouchers.objects.create(user=self.customer, voucher=v2, status='unused')

        # Comma-separated codes rejected
        with self.assertRaises(PricingValidationError) as ctx:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='PLAT-A,PLAT-B',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx.exception.code, 'VOUCHER_STACKING_NOT_ALLOWED')

        # Different legacy vs platform code rejected
        with self.assertRaises(PricingValidationError) as ctx2:
            resolve_and_validate_booking_vouchers(
                customer=self.customer,
                tour_obj=self.tour_shared,
                subtotal=450000,
                legacy_voucher_code='PLAT-B',
                platform_voucher_code='PLAT-A',
                now=self.now,
                consume=False,
            )
        self.assertEqual(ctx2.exception.code, 'VOUCHER_STACKING_NOT_ALLOWED')

        # Combined discount > 30% rejected
        vendor_big = {
            'code': 'VBIG',
            'discount_type': 'fixed',
            'discount_amount': 110000,
            'funding_source': 'vendor',
        }
        with self.assertRaises(PricingValidationError) as ctx3:
            calculate_tour_pricing(
                tour=self.tour_shared,
                adults_count=1,
                vendor_voucher=vendor_big,
                eco_points_discount=Decimal('40000'),
                at_time=self.now,
            )
        # 110k + 40k = 150k > 30% * 450k = 135k
        self.assertEqual(ctx3.exception.code, 'COMBINED_DISCOUNT_EXCEEDS_LIMIT')

    def test_cart_quote_enforces_platform_cap_and_allows_vendor_plus_platform(self):
        # Platform voucher 25k on 450k tour exceeds 5% (22.5k) -> must reject in cart quote
        big_plat = Vouchers.objects.create(
            code='BIGPLAT25',
            title='Too big for 450k',
            discount_type='fixed',
            discount_amount=Decimal('25000'),
            funding_source='platform',
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=big_plat, status='unused')
        with self.assertRaises(PricingValidationError) as ctx:
            CartService.quote_cart(
                {
                    'items': [{'tour_id': self.tour_shared.id, 'schedule_id': self.schedule_shared.id, 'adults_count': 1, 'children_count': 0}],
                    'voucher_code': 'BIGPLAT25',
                },
                customer=self.customer,
            )
        self.assertEqual(ctx.exception.code, 'DISCOUNT_EXCEEDS_LIMIT')

        # Valid 1 vendor voucher + 1 platform voucher in cart quote
        vendor_v = Vouchers.objects.create(
            code='VEND-A-20K',
            title='Vendor A -20k',
            vendor=self.vendor_a,
            discount_type='fixed',
            discount_amount=Decimal('20000'),
            funding_source='vendor',
            min_order_value=Decimal('200000'),
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        plat_v = Vouchers.objects.create(
            code='PLAT-10K',
            title='Platform -10k',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            min_order_value=Decimal('200000'),
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        UserVouchers.objects.create(user=self.customer, voucher=vendor_v, status='unused')
        UserVouchers.objects.create(user=self.customer, voucher=plat_v, status='unused')

        quote = CartService.quote_cart(
            {
                'items': [{'tour_id': self.tour_shared.id, 'schedule_id': self.schedule_shared.id, 'adults_count': 1, 'children_count': 0}],
                'vendor_voucher_code': 'VEND-A-20K',
                'platform_voucher_code': 'PLAT-10K',
            },
            customer=self.customer,
        )
        self.assertEqual(quote['subtotal'], 450000)
        self.assertEqual(quote['voucher_discount'], 30000)
        self.assertEqual(quote['grand_total'], 420000)

    def test_issue_event_voucher_enforces_limits_and_increments_redeemed(self):
        ev = Vouchers.objects.create(
            code='EVT-LIM',
            title='Event Voucher',
            trigger='review_approved',
            discount_type='fixed',
            discount_amount=Decimal('10000'),
            funding_source='platform',
            quantity_total=1,
            quantity_redeemed=0,
            per_user_limit=1,
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=10),
        )
        first = issue_event_voucher(trigger='review_approved', user=self.customer, now=self.now)
        self.assertIsNotNone(first)
        ev.refresh_from_db()
        self.assertEqual(ev.quantity_redeemed, 1)

        second = issue_event_voucher(trigger='review_approved', user=self.vendor_owner_a, now=self.now)
        self.assertIsNone(second)

    def test_admin_patch_event_and_weather_cancel_vouchers(self):
        back = Vouchers.objects.create(
            code='SR-BACK-5P-QA',
            title='Quay lai',
            discount_type='percent',
            discount_percent=5,
            max_discount=Decimal('15000'),
            min_order_value=None,
            points_required=0,
            funding_source='vendor',
            trigger='order_completed',
            per_user_limit=99,
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=30),
        )
        res_back = self._admin_patch(back.id, {
            'min_order_value': 200000,
            'per_user_limit': 3,
            'quantity_total': 300,
        })
        self.assertEqual(res_back.status_code, 200)
        self.assertEqual(res_back.data['voucher']['min_order_value'], 200000.0)
        self.assertEqual(res_back.data['voucher']['per_user_limit'], 3)
        self.assertEqual(res_back.data['voucher']['points_required'], 0)

        wx = Vouchers.objects.create(
            code='SR-WX-105-QA',
            title='Bu thoi tiet',
            discount_type='percent',
            discount_percent=100,
            max_discount=None,
            min_order_value=None,
            points_required=0,
            funding_source='eco_budget',
            trigger='weather_cancel',
            per_user_limit=99,
            effective_from=self.now - timedelta(days=1),
            effective_to=self.now + timedelta(days=90),
        )
        # Missing max_discount on percent weather_cancel must still be rejected
        self.assertEqual(
            self._admin_patch(wx.id, {'min_order_value': 200000}).status_code,
            400,
        )
        res_wx = self._admin_patch(wx.id, {
            'discount_percent': 100,
            'max_discount': 500000,
            'min_order_value': 200000,
            'per_user_limit': 1,
            'quantity_total': 100,
        })
        self.assertEqual(res_wx.status_code, 200)
        self.assertEqual(res_wx.data['voucher']['max_discount'], 500000.0)
        self.assertEqual(res_wx.data['voucher']['per_user_limit'], 1)
        self.assertEqual(res_wx.data['voucher']['points_required'], 0)

