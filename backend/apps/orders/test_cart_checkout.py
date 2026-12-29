from contextlib import ExitStack, nullcontext
from datetime import time, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, Mock, patch

from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.flash_sales.services.pricing import FlashSalePriceChangedError


class CartQuoteAndCheckoutTests(SimpleTestCase):
    def _make_tour(self, tour_id, vendor_id, price, tour_type='shared', title='Tour Test'):
        return SimpleNamespace(
            id=tour_id,
            slug=f'tour-{tour_id}',
            vendor_id=vendor_id,
            vendor=SimpleNamespace(id=vendor_id, brand_name=f'Vendor {vendor_id}', commission_rate=None),
            title=title,
            price=price,
            base_price=price,
            floor_price=150000,
            tour_type=tour_type,
            status='published',
            cutoff_hours=12,
            min_age=6,
            min_pax=1,
            max_pax=15,
            allowed_route=None,
            deleted_at=None,
        )

    def _make_schedule(
        self,
        schedule_id,
        tour_id,
        price=None,
        remaining=10,
        booked=0,
        max_cap=10,
        departure_date=None,
        start_time=None,
        end_time=None,
    ):
        return SimpleNamespace(
            id=schedule_id,
            tour_id=tour_id,
            remaining_slots=remaining,
            price=price,
            booked_count=booked,
            max_capacity=max_cap,
            status='open',
            departure_date=departure_date or (timezone.localdate() + timedelta(days=5 + (int(schedule_id) % 5))),
            start_time=start_time or time(8, 0),
            end_time=end_time or time(12, 0),
            guide=None,
            save=Mock(),
        )

    def test_cart_quote_calculates_multi_tour_total_and_platform_voucher_without_consuming(self):
        from apps.orders.views.cart_views import CartQuoteView

        customer = SimpleNamespace(id=7, is_authenticated=True, is_active=True, total_eco_points=0)
        tour1 = self._make_tour(1, 10, 300000, title='Đỉnh Bàn Cờ')
        tour2 = self._make_tour(2, 20, 400000, title='Mũi Nghê')
        sch1 = self._make_schedule(101, 1)
        sch2 = self._make_schedule(102, 2)
        platform_voucher = SimpleNamespace(
            id=9,
            code='ECO-20K',
            funding_source='platform',
            discount_type='fixed',
            discount_amount=Decimal('20000'),
            discount_percent=None,
            max_discount=None,
            min_order_value=Decimal('500000'),
            applicable_tour_id=None,
            applicable_tour_types=[],
            vendor_id=None,
            stackable_with_flash=True,
            is_active=True,
            deleted_at=None,
            effective_from=None,
            effective_to=None,
        )
        owned_uv = Mock(id=55, voucher=platform_voucher, status='unused')

        request = APIRequestFactory().post(
            '/api/v1/orders/cart-quote/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 2, 'children_count': 0},
                    {'tour_id': 2, 'schedule_id': 102, 'adults_count': 1, 'children_count': 0},
                ],
                'voucher_code': 'ECO-20K',
            },
            format='json',
        )
        force_authenticate(request, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            stack.enter_context(patch(module + 'OrderItems'))
            stack.enter_context(patch('apps.orders.services.voucher_service._lock_unused_user_voucher', return_value=owned_uv))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.orders.services.voucher_service._validate_single_voucher'))
            stack.enter_context(patch(module + 'get_active_pricing_config', return_value={
                'hold_minutes': 15,
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            tours.objects.select_related.return_value.filter.return_value = [tour1, tour2]
            schedules.objects.filter.return_value = [sch1, sch2]

            response = CartQuoteView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        data = response.data['data']
        # 2*300,000 + 1*400,000 = 1,000,000
        self.assertEqual(data['subtotal'], 1000000)
        self.assertEqual(data['discount_amount'], 20000)
        self.assertEqual(data['grand_total'], 980000)
        self.assertEqual(len(data['items']), 2)
        owned_uv.save.assert_not_called()

    def test_cart_quote_and_checkout_apply_vendor_voucher_only_to_matching_vendor_in_mixed_cart(self):
        from apps.orders.views.cart_views import CartCheckoutView, CartQuoteView

        customer = SimpleNamespace(
            id=7,
            is_authenticated=True,
            is_active=True,
            email='owner@example.com',
            name='Owner',
            phone='0901234567',
            total_eco_points=0,
        )
        tour1 = self._make_tour(1, 10, 300000, title='Tour Vendor 10')
        tour2 = self._make_tour(2, 20, 400000, title='Tour Vendor 20')
        sch1 = self._make_schedule(101, 1)
        sch2 = self._make_schedule(102, 2)
        vendor_voucher = SimpleNamespace(
            id=11,
            code='VENDOR10-10P',
            funding_source='vendor',
            vendor_id=10,
            applicable_tour_id=None,
            applicable_tour_types=[],
            discount_type='percent',
            discount_amount=None,
            discount_percent=10,
            max_discount=None,
            min_order_value=Decimal('250000'),
            is_active=True,
            deleted_at=None,
            effective_from=None,
            effective_to=None,
        )
        owned_uv = Mock(id=66, voucher=vendor_voucher, status='unused')

        quote_req = APIRequestFactory().post(
            '/api/v1/orders/cart-quote/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 1, 'children_count': 0},
                    {'tour_id': 2, 'schedule_id': 102, 'adults_count': 1, 'children_count': 0},
                ],
                'voucher_code': 'VENDOR10-10P',
            },
            format='json',
        )
        force_authenticate(quote_req, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            stack.enter_context(patch(module + 'OrderItems'))
            stack.enter_context(patch('apps.orders.services.voucher_service._lock_unused_user_voucher', return_value=owned_uv))
            stack.enter_context(patch('apps.orders.services.voucher_service._validate_single_voucher'))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            tours.objects.select_related.return_value.filter.return_value = [tour1, tour2]
            schedules.objects.filter.return_value = [sch1, sch2]

            quote_res = CartQuoteView.as_view()(quote_req)

        self.assertEqual(quote_res.status_code, 200)
        # 10% applies ONLY to Vendor 10's 300,000 -> 30,000 discount (not 70,000)
        self.assertEqual(quote_res.data['data']['subtotal'], 700000)
        self.assertEqual(quote_res.data['data']['discount_amount'], 30000)
        self.assertEqual(quote_res.data['data']['grand_total'], 670000)

        checkout_req = APIRequestFactory().post(
            '/api/v1/orders/cart-checkout/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 1, 'children_count': 0},
                    {'tour_id': 2, 'schedule_id': 102, 'adults_count': 1, 'children_count': 0},
                ],
                'customer_name': 'Nguyen Van A',
                'customer_phone': '0901234567',
                'payment_method': 'payos',
                'health_declared': True,
                'voucher_code': 'VENDOR10-10P',
            },
            format='json',
        )
        force_authenticate(checkout_req, user=customer)

        with ExitStack() as stack:
            stack.enter_context(patch('apps.payments.services.booking_expiry.expire_unpaid_bookings'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            stack.enter_context(patch(module + 'Users'))
            orders = stack.enter_context(patch(module + 'Orders'))
            order_vendors = stack.enter_context(patch(module + 'OrderVendors'))
            order_items = stack.enter_context(patch(module + 'OrderItems'))
            stack.enter_context(patch(module + 'TourParticipants'))
            stack.enter_context(patch(module + 'invalidate_public_tour_cache'))
            stack.enter_context(patch('apps.orders.services.voucher_service._lock_unused_user_voucher', return_value=owned_uv))
            stack.enter_context(patch('apps.orders.services.voucher_service._validate_single_voucher'))
            stack.enter_context(patch(module + 'get_active_pricing_config', return_value={'hold_minutes': 15, 'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch(
                'apps.payments.services.payos_service.PayOSService.create_payment_link',
                return_value={'status': 'success', 'data': {'qrCode': 'QR', 'orderCode': 881}},
            ))
            stack.enter_context(patch('apps.payments.models.payment_models.PaymentTransactions'))
            tours.objects.select_related.return_value.filter.return_value = [tour1, tour2]
            schedules.objects.select_for_update.return_value.filter.return_value.order_by.return_value = [sch1, sch2]
            orders.objects.create.return_value = SimpleNamespace(id=88, order_code='ORD-VEND10')
            order_vendors.objects.create.side_effect = [SimpleNamespace(id=701), SimpleNamespace(id=702)]
            order_items.objects.create.side_effect = [SimpleNamespace(id=801), SimpleNamespace(id=802)]

            checkout_res = CartCheckoutView.as_view()(checkout_req)

        self.assertEqual(checkout_res.status_code, 201)
        ov1 = order_vendors.objects.create.call_args_list[0].kwargs
        ov2 = order_vendors.objects.create.call_args_list[1].kwargs
        # Vendor 10 gets full 30,000 vendor discount; Vendor 20 gets 0 discount
        self.assertEqual(ov1['subtotal'], Decimal('270000'))
        self.assertEqual(ov1['price_vendor_net'], Decimal('270000'))
        self.assertEqual(ov1['discount_amount'], Decimal('30000'))
        self.assertEqual(ov2['subtotal'], Decimal('400000'))
        self.assertEqual(ov2['price_vendor_net'], Decimal('400000'))
        self.assertNotIn('discount_amount', ov2)

    def test_cart_quote_rejects_vendor_voucher_when_no_matching_vendor_in_cart(self):
        from apps.orders.views.cart_views import CartQuoteView

        customer = SimpleNamespace(id=7, is_authenticated=True, is_active=True, total_eco_points=0)
        tour2 = self._make_tour(2, 20, 400000)
        sch2 = self._make_schedule(102, 2)
        vendor_voucher = SimpleNamespace(
            id=11,
            code='VENDOR10-20K',
            funding_source='vendor',
            vendor_id=10,
            applicable_tour_id=None,
            applicable_tour_types=[],
            min_order_value=None,
            is_active=True,
            deleted_at=None,
        )
        owned_uv = Mock(id=66, voucher=vendor_voucher, status='unused')

        request = APIRequestFactory().post(
            '/api/v1/orders/cart-quote/',
            {
                'items': [{'tour_id': 2, 'schedule_id': 102, 'adults_count': 1, 'children_count': 0}],
                'voucher_code': 'VENDOR10-20K',
            },
            format='json',
        )
        force_authenticate(request, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            stack.enter_context(patch(module + 'OrderItems'))
            stack.enter_context(patch('apps.orders.services.voucher_service._lock_unused_user_voucher', return_value=owned_uv))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            tours.objects.select_related.return_value.filter.return_value = [tour2]
            schedules.objects.filter.return_value = [sch2]

            response = CartQuoteView.as_view()(request)

        self.assertEqual(response.status_code, 400)
        self.assertIn('nhà cung cấp', response.data['message'])

    def test_cart_checkout_creates_single_order_and_multiple_order_vendors(self):
        from apps.orders.views.cart_views import CartCheckoutView

        customer = SimpleNamespace(
            id=7,
            is_authenticated=True,
            is_active=True,
            email='owner@example.com',
            name='Owner',
            phone='0901234567',
            total_eco_points=300,
        )
        tour1 = self._make_tour(1, 10, 300000, title='Đỉnh Bàn Cờ')
        tour2 = self._make_tour(2, 20, 500000, title='Mũi Nghê')
        sch1 = self._make_schedule(101, 1)
        sch2 = self._make_schedule(102, 2)

        request = APIRequestFactory().post(
            '/api/v1/orders/cart-checkout/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 1, 'children_count': 0},
                    {'tour_id': 2, 'schedule_id': 102, 'adults_count': 1, 'children_count': 0},
                ],
                'customer_name': 'Nguyen Van A',
                'customer_phone': '0901234567',
                'customer_email': 'a@example.com',
                'pickup_location': 'Đà Nẵng',
                'payment_method': 'payos',
                'health_declared': True,
                'use_points_discount': True,
            },
            format='json',
        )
        force_authenticate(request, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch('apps.payments.services.booking_expiry.expire_unpaid_bookings'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            users = stack.enter_context(patch(module + 'Users'))
            orders = stack.enter_context(patch(module + 'Orders'))
            order_vendors = stack.enter_context(patch(module + 'OrderVendors'))
            order_items = stack.enter_context(patch(module + 'OrderItems'))
            participants = stack.enter_context(patch(module + 'TourParticipants'))
            points_ledger = stack.enter_context(patch('apps.gamification.models.gamification_models.PointsLedger'))
            stack.enter_context(patch(module + 'invalidate_public_tour_cache'))
            stack.enter_context(patch(module + 'get_active_pricing_config', return_value={
                'hold_minutes': 15,
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            payos_create = stack.enter_context(patch(
                'apps.payments.services.payos_service.PayOSService.create_payment_link',
                return_value={'status': 'success', 'data': {'qrCode': 'QR123', 'orderCode': 77123}},
            ))
            pt_cls = stack.enter_context(patch('apps.payments.models.payment_models.PaymentTransactions'))

            tours.objects.select_related.return_value.filter.return_value = [tour1, tour2]
            schedules.objects.select_for_update.return_value.filter.return_value.order_by.return_value = [sch1, sch2]
            users.objects.select_for_update.return_value.filter.return_value.first.return_value = customer
            orders.objects.create.return_value = SimpleNamespace(id=77, order_code='ORD-2026-CART77')
            order_vendors.objects.create.side_effect = [SimpleNamespace(id=501), SimpleNamespace(id=502)]
            order_items.objects.create.side_effect = [SimpleNamespace(id=601), SimpleNamespace(id=602)]

            response = CartCheckoutView.as_view()(request)

        self.assertEqual(response.status_code, 201)
        # 300,000 + 500,000 - 40,000 (200 RE-Points) = 760,000
        self.assertEqual(orders.objects.create.call_args.kwargs['grand_total'], Decimal('760000'))
        self.assertEqual(order_vendors.objects.create.call_count, 2)
        ov1_kwargs = order_vendors.objects.create.call_args_list[0].kwargs
        ov2_kwargs = order_vendors.objects.create.call_args_list[1].kwargs
        # TC 10: Split into separate OrderVendors per vendor (10 and 20) under 1 Orders
        self.assertEqual(ov1_kwargs['vendor'].id, 10)
        self.assertEqual(ov2_kwargs['vendor'].id, 20)
        self.assertEqual(ov1_kwargs['platform_discount'] + ov2_kwargs['platform_discount'], Decimal('40000'))
        self.assertEqual(ov1_kwargs['subtotal'] + ov2_kwargs['subtotal'], Decimal('760000'))
        self.assertEqual(order_items.objects.create.call_count, 2)
        self.assertEqual(participants.objects.bulk_create.call_count, 2)
        points_ledger.objects.create.assert_called_once()
        self.assertEqual(payos_create.call_args.kwargs['amount'], 760000)
        self.assertEqual(pt_cls.objects.create.call_args.kwargs['amount'], Decimal('760000'))
        self.assertEqual(response.data['data']['items_count'], 2)

    def test_cart_checkout_blocks_when_tour_unpublished_or_schedule_closed(self):
        from apps.orders.views.cart_views import CartCheckoutView

        customer = SimpleNamespace(
            id=7,
            is_authenticated=True,
            is_active=True,
            email='owner@example.com',
            name='Owner',
            phone='0901234567',
            total_eco_points=0,
        )
        tour1 = self._make_tour(1, 10, 300000)
        # Tour 2 was unpublished / removed from published queryset
        sch1 = self._make_schedule(101, 1)
        sch2 = self._make_schedule(102, 2)

        request = APIRequestFactory().post(
            '/api/v1/orders/cart-checkout/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 1, 'children_count': 0},
                    {'tour_id': 2, 'schedule_id': 102, 'adults_count': 1, 'children_count': 0},
                ],
                'customer_name': 'Nguyen Van A',
                'customer_phone': '0901234567',
                'payment_method': 'payos',
                'health_declared': True,
            },
            format='json',
        )
        force_authenticate(request, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch('apps.payments.services.booking_expiry.expire_unpaid_bookings'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            orders = stack.enter_context(patch(module + 'Orders'))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            tours.objects.select_related.return_value.filter.return_value = [tour1]
            schedules.objects.select_for_update.return_value.filter.return_value.order_by.return_value = [sch1, sch2]

            response = CartCheckoutView.as_view()(request)

        self.assertEqual(response.status_code, 400)
        self.assertIn('không còn mở bán', response.data['message'])
        sch1.save.assert_not_called()
        orders.objects.create.assert_not_called()

    def test_cart_checkout_rolls_back_when_second_tour_has_insufficient_slots(self):
        from apps.orders.views.cart_views import CartCheckoutView

        customer = SimpleNamespace(
            id=7,
            is_authenticated=True,
            is_active=True,
            email='owner@example.com',
            name='Owner',
            phone='0901234567',
            total_eco_points=0,
        )
        tour1 = self._make_tour(1, 10, 300000)
        tour2 = self._make_tour(2, 20, 400000)
        sch1 = self._make_schedule(101, 1, remaining=5, booked=5, max_cap=10)
        sch2 = self._make_schedule(102, 2, remaining=1, booked=9, max_cap=10)

        request = APIRequestFactory().post(
            '/api/v1/orders/cart-checkout/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 2, 'children_count': 0},
                    {'tour_id': 2, 'schedule_id': 102, 'adults_count': 2, 'children_count': 0},
                ],
                'customer_name': 'Nguyen Van A',
                'customer_phone': '0901234567',
                'payment_method': 'payos',
                'health_declared': True,
            },
            format='json',
        )
        force_authenticate(request, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch('apps.payments.services.booking_expiry.expire_unpaid_bookings'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            orders = stack.enter_context(patch(module + 'Orders'))
            stack.enter_context(patch(module + 'get_active_pricing_config', return_value={'hold_minutes': 15, 'min_age_default': 6}))
            stack.enter_context(patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value={
                'platform_rate': 0.05,
                'conservation_rate': 0.10,
                'child_bands': [{'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'}],
                'group_tiers': [],
                'family_package_pct': 0.05,
                'min_age_default': 6,
                'default_floor_price': 150000,
            }))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))
            tours.objects.select_related.return_value.filter.return_value = [tour1, tour2]
            schedules.objects.select_for_update.return_value.filter.return_value.order_by.return_value = [sch1, sch2]

            response = CartCheckoutView.as_view()(request)

        self.assertEqual(response.status_code, 400)
        sch1.save.assert_not_called()
        orders.objects.create.assert_not_called()

    def test_cart_checkout_flash_sale_price_mismatch_raises_409(self):
        from apps.orders.views.cart_views import CartCheckoutView

        customer = SimpleNamespace(
            id=7,
            is_authenticated=True,
            is_active=True,
            email='owner@example.com',
            name='Owner',
            phone='0901234567',
            total_eco_points=0,
        )
        tour1 = self._make_tour(1, 10, 300000)
        sch1 = self._make_schedule(101, 1)
        now = timezone.now()
        campaign_item = SimpleNamespace(
            id=88,
            tour_id=1,
            status='approved',
            session_id=5,
            session=SimpleNamespace(
                id=5,
                status='active',
                start_time=now - timedelta(hours=1),
                end_time=now + timedelta(hours=1),
                campaign=SimpleNamespace(status='active'),
            ),
            sold_quantity=2,
        )

        request = APIRequestFactory().post(
            '/api/v1/orders/cart-checkout/',
            {
                'items': [
                    {'tour_id': 1, 'schedule_id': 101, 'adults_count': 2, 'children_count': 0, 'campaign_item_id': 88},
                ],
                'customer_name': 'Nguyen Van A',
                'customer_phone': '0901234567',
                'payment_method': 'payos',
                'health_declared': True,
                'expected_total_price': 500000,
            },
            format='json',
        )
        force_authenticate(request, user=customer)

        module = 'apps.orders.services.cart_service.'
        with ExitStack() as stack:
            stack.enter_context(patch('apps.payments.services.booking_expiry.expire_unpaid_bookings'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours = stack.enter_context(patch(module + 'Tours'))
            schedules = stack.enter_context(patch(module + 'TourSchedules'))
            stack.enter_context(patch(module + 'Users'))
            orders = stack.enter_context(patch(module + 'Orders'))
            order_items = stack.enter_context(patch(module + 'OrderItems'))
            ci_cls = stack.enter_context(patch('apps.flash_sales.models.CampaignItems'))
            fs_svc = stack.enter_context(patch('apps.flash_sales.services.flash_sale_service.FlashSaleService'))
            stack.enter_context(patch(
                'apps.flash_sales.services.pricing.calculate_tiered_quote',
                return_value={
                    'grand_total': 680000,
                    'effective_unit_price': 340000,
                    'breakdown': [],
                    'crossed_tiers': True,
                    'sold_quantity': 2,
                    'remaining_slots': 6,
                    'current_tier': None,
                    'next_tier': None,
                },
            ))
            stack.enter_context(patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value={'min_age_default': 6}))

            tours.objects.select_related.return_value.filter.return_value = [tour1]
            schedules.objects.select_for_update.return_value.filter.return_value.order_by.return_value = [sch1]
            ci_cls.objects.select_for_update.return_value.select_related.return_value.filter.return_value.order_by.return_value = [campaign_item]
            fs_svc.get_max_tickets_per_customer.return_value = 5
            order_items.objects.filter.return_value.exclude.return_value.exclude.return_value.aggregate.return_value = {'total': 0}

            response = CartCheckoutView.as_view()(request)

        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['code'], 'FLASH_SALE_PRICE_CHANGED')
        orders.objects.create.assert_not_called()


from django.test import TestCase


class CartExpiryDbTests(TestCase):
    def test_cart_expiry_releases_slots_and_restores_points_across_all_order_vendors(self):
        from apps.accounts.models import Users
        from apps.gamification.models.gamification_models import PointsLedger
        from apps.orders.models import OrderItems, OrderVendors, Orders
        from apps.payments.services.booking_expiry import expire_unpaid_bookings
        from apps.tours.models import TourSchedules, Tours
        from apps.vendors.models import Vendors

        owner1 = Users.objects.create(name='Owner 1', role='vendor_admin')
        owner2 = Users.objects.create(name='Owner 2', role='vendor_admin')
        v1 = Vendors.objects.create(user=owner1, brand_name='Vendor A')
        v2 = Vendors.objects.create(user=owner2, brand_name='Vendor B')
        customer = Users.objects.create(name='Customer', role='customer', total_eco_points=300)

        t1 = Tours.objects.create(vendor=v1, title='Tour 1', slug='cart-t1', price=300000, duration_hours=3)
        t2 = Tours.objects.create(vendor=v2, title='Tour 2', slug='cart-t2', price=400000, duration_hours=4)
        dep = timezone.localdate() + timedelta(days=3)
        s1 = TourSchedules.objects.create(tour=t1, departure_date=dep, max_capacity=10, booked_count=2, status='open')
        s2 = TourSchedules.objects.create(tour=t2, departure_date=dep, max_capacity=10, booked_count=3, status='open')

        now = timezone.now()
        order = Orders.objects.create(
            customer=customer,
            order_code='ORD-CART-EXP',
            grand_total=Decimal('660000'),
            payment_status='pending',
            expires_at=now - timedelta(seconds=5),
        )
        ov1 = OrderVendors.objects.create(order=order, vendor=v1, subtotal=Decimal('282857'), status='waiting_payment')
        ov2 = OrderVendors.objects.create(order=order, vendor=v2, subtotal=Decimal('377143'), status='waiting_payment')
        OrderItems.objects.create(order_vendor=ov1, tour=t1, tour_schedule=s1, item_type='tour', quantity=2, unit_price=300000, price_at_sale_time=282857)
        OrderItems.objects.create(order_vendor=ov2, tour=t2, tour_schedule=s2, item_type='tour', quantity=3, unit_price=400000, price_at_sale_time=377143)
        PointsLedger.objects.create(
            user=customer,
            points_change=-200,
            reason='Đổi 200 RE-Points',
            reference_type='booking_points_discount',
            order_vendor=ov1,
        )

        expired_count = expire_unpaid_bookings(now=now)
        self.assertEqual(expired_count, 1)

        s1.refresh_from_db()
        s2.refresh_from_db()
        ov1.refresh_from_db()
        ov2.refresh_from_db()
        order.refresh_from_db()

        self.assertEqual(s1.booked_count, 0)
        self.assertEqual(s2.booked_count, 0)
        self.assertEqual(ov1.status, 'cancelled')
        self.assertEqual(ov2.status, 'cancelled')
        self.assertEqual(order.payment_status, 'failed')
        self.assertTrue(
            PointsLedger.objects.filter(
                user=customer,
                order_vendor=ov1,
                reference_type='booking_points_refund',
                points_change=200,
            ).exists()
        )
