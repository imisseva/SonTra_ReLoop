from datetime import date, time, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.user_models import Users
from apps.orders.models.order_models import OrderItems, OrderVendors, Orders
from apps.tours.models.tour_models import TourSchedules, Tours
from apps.vendors.models.vendor_models import Vendors


class CustomerScheduleConflictTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = Users.objects.create(
            name='Khách Du Lịch',
            email='customer-conflict@example.com',
            phone='0905111000',
            role='customer',
            status='active',
        )
        self.other_customer = Users.objects.create(
            name='Khách Khác',
            email='other-customer@example.com',
            phone='0905222000',
            role='customer',
            status='active',
        )
        self.vendor_user = Users.objects.create(
            name='Vendor Owner',
            email='vendor-conflict@example.com',
            role='vendor_admin',
            status='active',
        )
        self.vendor = Vendors.objects.create(
            user=self.vendor_user,
            brand_name='Sơn Trà Adventure',
            vendor_type='tour_operator',
            business_license_code='LIC-CONFLICT-01',
            status='approved',
        )

        self.tour_a = Tours.objects.create(
            vendor=self.vendor,
            title='Tour Đỉnh Bàn Cờ',
            slug='tour-dinh-ban-co-conflict',
            tour_type='shared',
            price=Decimal('300000'),
            base_price=Decimal('300000'),
            duration_hours=Decimal('4.0'),
            min_pax=1,
            max_pax=15,
            status='published',
        )
        self.tour_b = Tours.objects.create(
            vendor=self.vendor,
            title='Tour Mũi Nghê',
            slug='tour-mui-nghe-conflict',
            tour_type='shared',
            price=Decimal('400000'),
            base_price=Decimal('400000'),
            duration_hours=Decimal('4.0'),
            min_pax=1,
            max_pax=15,
            status='published',
        )

        self.dep_date = timezone.localdate() + timedelta(days=5)
        self.sch_a_morning = TourSchedules.objects.create(
            tour=self.tour_a,
            departure_date=self.dep_date,
            start_time=time(7, 30),
            end_time=time(11, 30),
            max_capacity=15,
            booked_count=0,
            price=Decimal('300000'),
            status='open',
        )
        # Overlaps 09:30-11:30 on same date
        self.sch_b_overlap = TourSchedules.objects.create(
            tour=self.tour_b,
            departure_date=self.dep_date,
            start_time=time(9, 30),
            end_time=time(13, 30),
            max_capacity=15,
            booked_count=0,
            price=Decimal('400000'),
            status='open',
        )
        # Exact back-to-back boundary (11:30-15:00) on same date -> allowed
        self.sch_b_back_to_back = TourSchedules.objects.create(
            tour=self.tour_b,
            departure_date=self.dep_date,
            start_time=time(11, 30),
            end_time=time(15, 0),
            max_capacity=15,
            booked_count=0,
            price=Decimal('400000'),
            status='open',
        )

    def _book_payload(self, tour, schedule, **extra):
        payload = {
            'tour_id': tour.id,
            'schedule_id': schedule.id,
            'adults_count': 1,
            'children_count': 0,
            'customer_name': 'Khách Du Lịch',
            'customer_phone': '0905111000',
            'customer_email': 'customer-conflict@example.com',
            'payment_method': 'payos',
            'health_declared': True,
        }
        payload.update(extra)
        return payload

    def test_direct_booking_rejects_overlapping_existing_booking_with_409(self):
        self.client.force_authenticate(user=self.customer)
        with patch(
            'apps.payments.services.payos_service.PayOSService.create_payment_link',
            return_value={'status': 'success', 'data': {'qrCode': 'QR1', 'orderCode': 9001}},
        ):
            first = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_a, self.sch_a_morning),
                format='json',
            )
            self.assertEqual(first.status_code, 201)

            conflict = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_b, self.sch_b_overlap),
                format='json',
            )
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.data['code'], 'CUSTOMER_SCHEDULE_CONFLICT')

    def test_direct_booking_allows_back_to_back_non_overlapping_slot_and_other_customer(self):
        self.client.force_authenticate(user=self.customer)
        with patch(
            'apps.payments.services.payos_service.PayOSService.create_payment_link',
            return_value={'status': 'success', 'data': {'qrCode': 'QR2', 'orderCode': 9002}},
        ):
            first = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_a, self.sch_a_morning),
                format='json',
            )
            self.assertEqual(first.status_code, 201)

            second = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_b, self.sch_b_back_to_back),
                format='json',
            )
            self.assertEqual(second.status_code, 201)

            # Different customer can still book overlapping time freely
            self.client.force_authenticate(user=self.other_customer)
            other_res = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(
                    self.tour_b,
                    self.sch_b_overlap,
                    customer_phone='0905222000',
                    customer_email='other-customer@example.com',
                ),
                format='json',
            )
            self.assertEqual(other_res.status_code, 201)

    def test_cancelled_failed_and_completed_orders_do_not_block_new_booking(self):
        for ov_status, pay_status, refund_status in [
            ('cancelled', 'pending', 'none'),
            ('confirmed', 'refunded', 'refunded'),
            ('completed', 'paid', 'none'),
            ('waiting_payment', 'failed', 'none'),
        ]:
            order = Orders.objects.create(
                customer=self.customer,
                order_code=f'ORD-IGN-{ov_status}-{pay_status}',
                grand_total=Decimal('300000'),
                payment_status=pay_status,
            )
            ov = OrderVendors.objects.create(
                order=order,
                vendor=self.vendor,
                scheduled_date=self.dep_date,
                subtotal=Decimal('300000'),
                status=ov_status,
                refund_status=refund_status,
            )
            OrderItems.objects.create(
                order_vendor=ov,
                item_type='tour',
                tour=self.tour_a,
                tour_schedule=self.sch_a_morning,
                quantity=1,
                unit_price=Decimal('300000'),
                price_at_sale_time=Decimal('300000'),
            )

        self.client.force_authenticate(user=self.customer)
        with patch(
            'apps.payments.services.payos_service.PayOSService.create_payment_link',
            return_value={'status': 'success', 'data': {'qrCode': 'QR3', 'orderCode': 9003}},
        ):
            res = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_b, self.sch_b_overlap),
                format='json',
            )
        self.assertEqual(res.status_code, 201)

    def test_multi_schedule_direct_booking_rejects_overlapping_selected_schedules(self):
        sch_a_overlap = TourSchedules.objects.create(
            tour=self.tour_a,
            departure_date=self.dep_date,
            start_time=time(10, 0),
            end_time=time(14, 0),
            max_capacity=15,
            booked_count=0,
            price=Decimal('300000'),
            status='open',
        )
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            '/api/v1/orders/booking/',
            self._book_payload(
                self.tour_a,
                self.sch_a_morning,
                schedule_ids=[self.sch_a_morning.id, sch_a_overlap.id],
            ),
            format='json',
        )
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'CUSTOMER_SCHEDULE_CONFLICT')

    def test_cart_quote_and_checkout_reject_intra_cart_and_existing_booking_overlaps(self):
        self.client.force_authenticate(user=self.customer)

        # 1) Overlapping items inside the same cart -> quote rejects 409
        quote_conflict = self.client.post(
            '/api/v1/orders/cart-quote/',
            {
                'items': [
                    {'tour_id': self.tour_a.id, 'schedule_id': self.sch_a_morning.id, 'adults_count': 1, 'children_count': 0},
                    {'tour_id': self.tour_b.id, 'schedule_id': self.sch_b_overlap.id, 'adults_count': 1, 'children_count': 0},
                ],
            },
            format='json',
        )
        self.assertEqual(quote_conflict.status_code, 409)
        self.assertEqual(quote_conflict.data['code'], 'CUSTOMER_SCHEDULE_CONFLICT')

        # 2) Checkout with two overlapping items -> rejects 409 without reserving slots
        checkout_conflict = self.client.post(
            '/api/v1/orders/cart-checkout/',
            {
                'items': [
                    {'tour_id': self.tour_a.id, 'schedule_id': self.sch_a_morning.id, 'adults_count': 1, 'children_count': 0},
                    {'tour_id': self.tour_b.id, 'schedule_id': self.sch_b_overlap.id, 'adults_count': 1, 'children_count': 0},
                ],
                'customer_name': 'Khách Du Lịch',
                'customer_phone': '0905111000',
                'payment_method': 'payos',
                'health_declared': True,
            },
            format='json',
        )
        self.assertEqual(checkout_conflict.status_code, 409)
        self.assertEqual(checkout_conflict.data['code'], 'CUSTOMER_SCHEDULE_CONFLICT')
        self.sch_a_morning.refresh_from_db()
        self.assertEqual(self.sch_a_morning.booked_count, 0)

        # 3) Book tour_a directly first, then try cart checkout with overlapping tour_b -> 409
        with patch(
            'apps.payments.services.payos_service.PayOSService.create_payment_link',
            return_value={'status': 'success', 'data': {'qrCode': 'QR4', 'orderCode': 9004}},
        ):
            first = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_a, self.sch_a_morning),
                format='json',
            )
            self.assertEqual(first.status_code, 201)

        quote_existing = self.client.post(
            '/api/v1/orders/cart-quote/',
            {
                'items': [
                    {'tour_id': self.tour_b.id, 'schedule_id': self.sch_b_overlap.id, 'adults_count': 1, 'children_count': 0},
                ],
            },
            format='json',
        )
        self.assertEqual(quote_existing.status_code, 409)
        self.assertEqual(quote_existing.data['code'], 'CUSTOMER_SCHEDULE_CONFLICT')

    def test_rebooking_exact_same_schedule_is_allowed_and_consumes_capacity(self):
        self.client.force_authenticate(user=self.customer)
        with patch(
            'apps.payments.services.payos_service.PayOSService.create_payment_link',
            return_value={'status': 'success', 'data': {'qrCode': 'QR5', 'orderCode': 9005}},
        ):
            first = self.client.post(
                '/api/v1/orders/booking/',
                self._book_payload(self.tour_a, self.sch_a_morning),
                format='json',
            )
            self.assertEqual(first.status_code, 201)

            # Booking the exact same schedule again (e.g. for friends) is allowed and increases booked_count
            second = self.client.post(
                '/api/v1/orders/booking/',
                {
                    **self._book_payload(self.tour_a, self.sch_a_morning),
                    'adults_count': 2,
                    'schedule_items': [
                        {'schedule_id': self.sch_a_morning.id, 'adults_count': 2, 'children_count': 0},
                    ],
                },
                format='json',
            )
            self.assertEqual(second.status_code, 201)

            # Same schedule via cart quote/checkout is also allowed
            quote_same = self.client.post(
                '/api/v1/orders/cart-quote/',
                {
                    'items': [
                        {'tour_id': self.tour_a.id, 'schedule_id': self.sch_a_morning.id, 'adults_count': 1, 'children_count': 0},
                    ],
                },
                format='json',
            )
            self.assertEqual(quote_same.status_code, 200)

            checkout_same = self.client.post(
                '/api/v1/orders/cart-checkout/',
                {
                    'items': [
                        {'tour_id': self.tour_a.id, 'schedule_id': self.sch_a_morning.id, 'adults_count': 1, 'children_count': 0},
                    ],
                    'customer_name': 'Khách Du Lịch',
                    'customer_phone': '0905111000',
                    'payment_method': 'payos',
                    'health_declared': True,
                },
                format='json',
            )
            self.assertEqual(checkout_same.status_code, 201)

        self.sch_a_morning.refresh_from_db()
        self.assertEqual(self.sch_a_morning.booked_count, 4)

        # Booking a DIFFERENT overlapping schedule on the same time is still rejected
        conflict_other = self.client.post(
            '/api/v1/orders/booking/',
            self._book_payload(self.tour_b, self.sch_b_overlap),
            format='json',
        )
        self.assertEqual(conflict_other.status_code, 409)
        self.assertEqual(conflict_other.data['code'], 'CUSTOMER_SCHEDULE_CONFLICT')

        # Capacity limit still blocks when exceeding max_capacity on the same schedule
        over_cap = self.client.post(
            '/api/v1/orders/booking/',
            {
                **self._book_payload(self.tour_a, self.sch_a_morning),
                'adults_count': 12,
                'schedule_items': [
                    {'schedule_id': self.sch_a_morning.id, 'adults_count': 12, 'children_count': 0},
                ],
            },
            format='json',
        )
        self.assertEqual(over_cap.status_code, 400)
        self.assertEqual(over_cap.data['code'], 'CAPACITY_EXCEEDED')


class CustomerScheduleConflictSqlEnumTests(SimpleTestCase):
    def test_order_vendor_status_filter_excludes_only_valid_enum_values(self):
        from apps.tours.services.tour_validation import validate_customer_schedule_conflicts

        captured_qs = []

        class _FakeQuerySet:
            def __init__(self, qs):
                self._qs = qs

            def select_related(self, *args, **kwargs):
                return _FakeQuerySet(self._qs.select_related(*args, **kwargs))

            def filter(self, *args, **kwargs):
                return _FakeQuerySet(self._qs.filter(*args, **kwargs))

            def exclude(self, *args, **kwargs):
                return _FakeQuerySet(self._qs.exclude(*args, **kwargs))

            def order_by(self, *args, **kwargs):
                qs = self._qs.order_by(*args, **kwargs)
                captured_qs.append(qs)
                return []

        fake_order_items = MagicMock()
        fake_order_items.objects.select_related.side_effect = (
            lambda *args, **kwargs: _FakeQuerySet(OrderItems.objects.select_related(*args, **kwargs))
        )
        schedule = SimpleNamespace(
            id=55,
            tour_id=38,
            departure_date=date(2027, 2, 2),
            start_time=time(13, 30),
            end_time=time(17, 30),
        )
        customer = SimpleNamespace(id=8)

        validate_customer_schedule_conflicts(
            customer,
            [schedule],
            lock_customer=False,
            order_items_model=fake_order_items,
        )

        self.assertEqual(len(captured_qs), 1)
        sql, params = captured_qs[0].query.sql_with_params()
        self.assertNotIn('canceled', params)
        self.assertIn('cancelled', params)
        self.assertIn('"order_vendors"."status"', sql)
