from contextlib import ExitStack, nullcontext
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, Mock, patch

from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from .views.admin_payment_views import (
    ConservationFundAdminView,
    ConservationFundAllocateView,
)
from .views.payos_views import (
    PayOSCancelPaymentLinkView,
    PayOSCreatePaymentLinkView,
    PayOSWebhookView,
    confirm_order_payment,
)


class PayOSSecurityTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()

    @patch('apps.payments.views.payos_views.confirm_order_payment')
    @patch('apps.payments.views.payos_views.PayOSService.verify_webhook_data', return_value=True)
    def test_webhook_rejects_non_success_code(self, _verify, confirm):
        request = self.factory.post(
            '/api/v1/payments/payos/webhook/',
            {'code': '01', 'success': False, 'data': {'orderCode': 123456, 'amount': 500000}},
            format='json',
        )
        response = PayOSWebhookView.as_view()(request)
        self.assertEqual(response.status_code, 400)
        confirm.assert_not_called()

    @patch('apps.payments.views.payos_views.confirm_order_payment')
    @patch('apps.payments.views.payos_views.PaymentTransactions.objects.filter')
    @patch('apps.payments.views.payos_views.PayOSService.verify_webhook_data', return_value=True)
    def test_webhook_rejects_amount_mismatch(self, _verify, pt_filter, confirm):
        pt_filter.return_value.first.return_value = SimpleNamespace(amount=Decimal('500000.00'))
        request = self.factory.post(
            '/api/v1/payments/payos/webhook/',
            {'code': '00', 'success': True, 'data': {'orderCode': 123456, 'amount': 1000, 'code': '00'}},
            format='json',
        )
        response = PayOSWebhookView.as_view()(request)
        self.assertEqual(response.status_code, 400)
        confirm.assert_not_called()

    def test_cancel_link_restores_schedule_slots_from_order_item(self):
        user = SimpleNamespace(id=7, is_authenticated=True)
        order = SimpleNamespace(id=10, order_code='ORD-1', payment_status='pending', shipping_address={}, save=Mock())
        tx_record = SimpleNamespace(id=20, order_id=10, order=order, status='pending', save=Mock())
        order_item = SimpleNamespace(tour_schedule_id=99, quantity=3, campaign_item_id=None)
        order_vendor = SimpleNamespace(status='waiting_payment', orderitems_set=SimpleNamespace(all=lambda: [order_item]))

        class FakeSchedule:
            id = 99
            max_capacity = 10
            booked_count = 10
            status = 'full'
            save = Mock()

            @property
            def remaining_slots(self):
                return max(0, self.max_capacity - self.booked_count)

        schedule = FakeSchedule()
        request = self.factory.post('/api/v1/payments/payos/cancel-link/', {'order_code': '123456'}, format='json')
        force_authenticate(request, user=user)

        module = 'apps.payments.views.payos_views.'
        with ExitStack() as stack:
            orders_cls = stack.enter_context(patch(module + 'Orders'))
            pt_cls = stack.enter_context(patch(module + 'PaymentTransactions'))
            ov_cls = stack.enter_context(patch(module + 'OrderVendors'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            stack.enter_context(patch(module + 'PayOSService.get_payment_link_information', return_value={'status': 'success', 'data': {'status': 'PENDING'}}))
            stack.enter_context(patch(module + 'PayOSService.cancel_payment_link', return_value={'code': '00'}))
            ts_cls = stack.enter_context(patch('apps.tours.models.TourSchedules'))

            pt_cls.objects.filter.return_value.select_related.return_value.first.return_value = tx_record
            orders_cls.objects.select_for_update.return_value.get.return_value = order
            pt_cls.objects.select_for_update.return_value.get.return_value = tx_record
            ts_cls.objects.select_for_update.return_value.filter.return_value.first.return_value = schedule

            ov_list_mock = Mock()
            ov_list_mock.__iter__ = Mock(return_value=iter([order_vendor]))
            ov_cls.objects.select_for_update.return_value.filter.return_value = ov_list_mock

            response = PayOSCancelPaymentLinkView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(schedule.booked_count, 7)
        self.assertEqual(schedule.status, 'open')
        schedule.save.assert_called_once_with(update_fields=['booked_count', 'status', 'updated_at'])

    def test_create_payment_link_blocks_cancelled_failed_or_expired_orders(self):
        user = SimpleNamespace(id=7, is_authenticated=True)
        now = timezone.now()
        cases = [
            SimpleNamespace(id=1, order_code='ORD-F', payment_status='failed', expires_at=None, ordervendors_set=MagicMock()),
            SimpleNamespace(id=2, order_code='ORD-C', payment_status='cancelled', expires_at=None, ordervendors_set=MagicMock()),
            SimpleNamespace(id=3, order_code='ORD-E', payment_status='pending', expires_at=now - timedelta(minutes=1), ordervendors_set=MagicMock()),
            SimpleNamespace(id=4, order_code='ORD-V', payment_status='pending', expires_at=None, ordervendors_set=MagicMock()),
        ]
        for idx, order in enumerate(cases):
            order.ordervendors_set.filter.return_value.exists.return_value = (idx == 3)
            request = self.factory.post('/api/v1/payments/payos/create-link/', {'order_id': order.id}, format='json')
            force_authenticate(request, user=user)
            with patch('apps.payments.views.payos_views.Orders.objects.filter') as orders_filter, \
                 patch('apps.payments.views.payos_views.PayOSService.create_payment_link') as create_link:
                orders_filter.return_value.first.return_value = order
                resp = PayOSCreatePaymentLinkView.as_view()(request)
            self.assertEqual(resp.status_code, 400)
            create_link.assert_not_called()

    def test_confirm_order_payment_blocks_cancelled_or_failed_order(self):
        order = SimpleNamespace(id=10, pk=10, order_code='ORD-F', payment_status='failed', save=Mock())
        pt = SimpleNamespace(id=20, pk=20, order_id=10, order=order, amount=Decimal('500000'), status='failed', save=Mock())
        ov = SimpleNamespace(id=30, status='cancelled')
        module = 'apps.payments.views.payos_views.'
        with ExitStack() as stack:
            orders_cls = stack.enter_context(patch(module + 'Orders'))
            pt_cls = stack.enter_context(patch(module + 'PaymentTransactions'))
            ov_cls = stack.enter_context(patch(module + 'OrderVendors'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))

            pt_cls.objects.filter.return_value.select_related.return_value.first.return_value = pt
            orders_cls.objects.select_for_update.return_value.get.return_value = order
            pt_cls.objects.select_for_update.return_value.get.return_value = pt
            ov_qs = MagicMock()
            ov_qs.__iter__.return_value = iter([ov])
            ov_cls.objects.select_for_update.return_value.filter.return_value = ov_qs

            result = confirm_order_payment('123456', {'code': '00', 'amount': 500000})

        self.assertIsNone(result)
        order.save.assert_not_called()
        ov_qs.update.assert_not_called()
        pt.save.assert_not_called()

    def test_cancel_link_does_not_overwrite_transaction_when_order_already_paid(self):
        user = SimpleNamespace(id=7, is_authenticated=True)
        pending_snapshot = SimpleNamespace(id=10, order_code='ORD-1', payment_status='pending', shipping_address={})
        paid_locked_order = SimpleNamespace(id=10, order_code='ORD-1', payment_status='paid', shipping_address={})
        tx_record = SimpleNamespace(id=20, order_id=10, order=pending_snapshot, status='pending', save=Mock())

        request = self.factory.post('/api/v1/payments/payos/cancel-link/', {'order_code': '123456'}, format='json')
        force_authenticate(request, user=user)

        module = 'apps.payments.views.payos_views.'
        with ExitStack() as stack:
            orders_cls = stack.enter_context(patch(module + 'Orders'))
            pt_cls = stack.enter_context(patch(module + 'PaymentTransactions'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            stack.enter_context(patch(module + 'PayOSService.get_payment_link_information', return_value={'status': 'success', 'data': {'status': 'PENDING'}}))
            stack.enter_context(patch(module + 'PayOSService.cancel_payment_link', return_value={'code': '00'}))

            pt_cls.objects.filter.return_value.select_related.return_value.first.return_value = tx_record
            orders_cls.objects.select_for_update.return_value.get.return_value = paid_locked_order
            pt_cls.objects.select_for_update.return_value.get.return_value = tx_record

            response = PayOSCancelPaymentLinkView.as_view()(request)

        self.assertEqual(response.status_code, 409)
        tx_record.save.assert_not_called()


class ConservationFundSecurityTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.admin = SimpleNamespace(id=1, role='system_admin', is_authenticated=True)

    def test_fund_admin_only_sums_paid_non_cancelled_ledger_entries(self):
        req = self.factory.get('/api/v1/payments/conservation-funds/')
        force_authenticate(req, user=self.admin)

        ledger_qs = MagicMock()
        ledger_qs.filter.return_value = ledger_qs
        ledger_qs.exclude.return_value = ledger_qs
        ledger_qs.aggregate.return_value = {'total': Decimal('1000000.00')}

        alloc_qs = MagicMock()
        alloc_qs.order_by.return_value = []
        alloc_qs.aggregate.return_value = {'total': Decimal('0.00')}

        with patch('apps.payments.views.admin_payment_views.LedgerEntries.objects', ledger_qs), \
             patch('apps.payments.views.admin_payment_views.ConservationAllocations.objects', alloc_qs):
            resp = ConservationFundAdminView.as_view()(req)

        self.assertEqual(resp.status_code, 200)
        ledger_qs.filter.assert_called_once_with(
            entry_type='sale',
            order_vendor__order__payment_status='paid',
        )
        self.assertEqual(ledger_qs.exclude.call_count, 2)
        self.assertEqual(resp.data['total_fund_accumulated'], 1000000)

    def test_allocate_rejects_negative_zero_invalid_or_over_budget_amounts(self):
        for bad_amount in (-500000, 0, 'not-a-number', 500000000):
            req = self.factory.post(
                '/api/v1/payments/conservation-funds/allocate/',
                {'project_name': 'Trồng rừng', 'amount': bad_amount},
                format='json',
            )
            force_authenticate(req, user=self.admin)
            with patch('apps.payments.views.admin_payment_views.transaction.atomic', side_effect=nullcontext), \
                 patch('apps.payments.views.admin_payment_views._get_conservation_fund_totals', return_value=(Decimal('250000000'), Decimal('0'), Decimal('250000000'))), \
                 patch('apps.payments.views.admin_payment_views.ConservationAllocations.objects.create') as create_alloc:
                resp = ConservationFundAllocateView.as_view()(req)
            self.assertEqual(resp.status_code, 400)
            create_alloc.assert_not_called()

    def test_allocate_accepts_positive_amount_within_remaining_fund(self):
        req = self.factory.post(
            '/api/v1/payments/conservation-funds/allocate/',
            {'project_name': 'Bảo vệ Voọc chà vá', 'amount': 50000000},
            format='json',
        )
        force_authenticate(req, user=self.admin)
        fake_alloc = SimpleNamespace(id=9, project_name='Bảo vệ Voọc chà vá', allocated_amount=Decimal('50000000'))
        with patch('apps.payments.views.admin_payment_views.transaction.atomic', side_effect=nullcontext), \
             patch('apps.payments.views.admin_payment_views._get_conservation_fund_totals', return_value=(Decimal('250000000'), Decimal('0'), Decimal('250000000'))), \
             patch('apps.payments.views.admin_payment_views.ConservationAllocations.objects.create', return_value=fake_alloc) as create_alloc:
            resp = ConservationFundAllocateView.as_view()(req)
        self.assertEqual(resp.status_code, 201)
        create_alloc.assert_called_once()


class RefundFifoAndVendorReconciliationTests(SimpleTestCase):
    def test_list_admin_refunds_orders_fifo_with_pending_first(self):
        from datetime import datetime, timezone as dt_tz
        from apps.payments.services.refund_service import list_admin_refunds

        t9 = datetime(2026, 12, 29, 9, 0, tzinfo=dt_tz.utc)
        t10 = datetime(2026, 12, 29, 10, 0, tzinfo=dt_tz.utc)
        t11 = datetime(2026, 12, 29, 11, 0, tzinfo=dt_tz.utc)

        def make_ov(ov_id, code, refund_status, requested_at, order_created_at):
            order = SimpleNamespace(
                id=ov_id + 100,
                order_code=code,
                grand_total=Decimal('230000'),
                shipping_address={},
                customer=SimpleNamespace(name='Khách', email='k@test.vn', phone='0901'),
                created_at=order_created_at,
            )
            return SimpleNamespace(
                id=ov_id,
                order_id=order.id,
                order=order,
                vendor=SimpleNamespace(brand_name='Sơn Trà Xanh'),
                scheduled_date=t10.date(),
                subtotal=Decimal('230000'),
                deposit_amount=None,
                deposit_percent=None,
                refunded_amount=Decimal('230000') if refund_status == 'refunded' else Decimal('0'),
                status='cancelled' if refund_status == 'refunded' else 'confirmed',
                refund_status=refund_status,
                refund_reason='Hủy',
                cancellation_reason='',
                refund_requested_at=requested_at,
                refunded_at=t11 if refund_status == 'refunded' else None,
                created_at=order_created_at,
                orderitems_set=SimpleNamespace(all=lambda: [SimpleNamespace(tour=SimpleNamespace(title='Tour A'))]),
            )

        # Out-of-order input: 11h pending, 11h refunded, 10h pending, 10h refunded
        ov_pending_11 = make_ov(4, 'ORD-P11', 'requested', t11, t10)
        ov_refunded_11 = make_ov(3, 'ORD-R11', 'refunded', t11, t9)
        ov_pending_10 = make_ov(2, 'ORD-P10', 'requested', t10, t9)
        ov_refunded_10 = make_ov(1, 'ORD-R10', 'refunded', t10, t9)

        ov_qs = MagicMock()
        ov_qs.select_related.return_value = ov_qs
        ov_qs.prefetch_related.return_value = ov_qs
        ov_qs.order_by.return_value = [ov_pending_11, ov_refunded_11, ov_pending_10, ov_refunded_10]

        with patch('apps.payments.services.refund_service.PaymentTransactions.objects.order_by', return_value=[]), \
             patch('apps.payments.services.refund_service.OrderVendors.objects', ov_qs):
            res = list_admin_refunds()

        self.assertEqual(
            [row['order_code'] for row in res['results']],
            ['ORD-P10', 'ORD-P11', 'ORD-R10', 'ORD-R11'],
        )
        self.assertIsNotNone(res['results'][0]['order_created_at'])

    def test_vendor_finance_keeps_refunded_and_cancelled_entries_with_status(self):
        from datetime import datetime, timezone as dt_tz
        from apps.vendors.services.vendor_finance import _reconciliation_entry_status, vendor_finance

        self.assertEqual(
            _reconciliation_entry_status({
                'order_vendor__refund_status': 'refunded',
                'order_vendor__status': 'cancelled',
                'payout_status': 'on_hold',
            }),
            'refunded',
        )
        self.assertEqual(
            _reconciliation_entry_status({
                'order_vendor__refund_status': 'none',
                'order_vendor__status': 'cancelled',
                'payout_status': 'recorded',
            }),
            'cancelled',
        )
        self.assertEqual(
            _reconciliation_entry_status({
                'order_vendor__refund_status': 'none',
                'order_vendor__status': 'completed',
                'payout_status': 'paid',
            }),
            'paid',
        )

        valid_qs = MagicMock()
        valid_qs.exclude.return_value = valid_qs
        valid_qs.aggregate.return_value = {
            'monthly_revenue': Decimal('230000'),
            'previous_month_revenue': Decimal('0'),
            'pending_amount': Decimal('0'),
            'on_hold_amount': Decimal('0'),
            'paid_amount': Decimal('184000'),
            'total_gross_amount': Decimal('230000'),
            'total_platform_fee': Decimal('23000'),
            'total_conservation_fund': Decimal('23000'),
            'total_vendor_net_amount': Decimal('184000'),
        }
        valid_qs.filter.return_value.annotate.return_value.values.return_value.annotate.return_value = []

        now = datetime(2026, 12, 29, 15, 0, tzinfo=dt_tz.utc)
        history_rows = [
            {
                'id': 2,
                'order_vendor__order__order_code': 'ORD-REFUND',
                'created_at': now,
                'payout_status': 'on_hold',
                'order_vendor__status': 'cancelled',
                'order_vendor__refund_status': 'refunded',
                'gross_amount': Decimal('230000'),
                'platform_fee': Decimal('23000'),
                'conservation_fund': Decimal('23000'),
                'vendor_net_amount': Decimal('184000'),
            },
            {
                'id': 1,
                'order_vendor__order__order_code': 'ORD-PAID',
                'created_at': now,
                'payout_status': 'paid',
                'order_vendor__status': 'completed',
                'order_vendor__refund_status': 'none',
                'gross_amount': Decimal('230000'),
                'platform_fee': Decimal('23000'),
                'conservation_fund': Decimal('23000'),
                'vendor_net_amount': Decimal('184000'),
            },
        ]
        history_qs = MagicMock()
        history_qs.values.return_value.order_by.return_value = history_rows

        payout_qs = MagicMock()
        payout_qs.values.return_value.order_by.return_value = []

        vendor = SimpleNamespace(
            id=5,
            user=SimpleNamespace(raw_user_meta_data={}),
            bank_name='MB Bank',
            bank_account_number='123456',
            bank_account_holder='TEST',
        )

        with patch('apps.vendors.services.vendor_finance.LedgerEntries.objects.filter', side_effect=[valid_qs, history_qs]), \
             patch('apps.vendors.services.vendor_finance.PayoutTransactions.objects.filter', return_value=payout_qs):
            _, _, recon = vendor_finance(5, '3m', vendor=vendor)

        self.assertEqual(recon['summary']['gross_amount'], '230000')
        self.assertEqual(
            [(e['order_code'], e['status']) for e in recon['entries']],
            [('ORD-REFUND', 'refunded'), ('ORD-PAID', 'paid')],
        )

    def test_revenue_report_includes_vendor_name_in_tours_breakdown(self):
        from datetime import datetime, timezone as dt_tz
        from apps.payments.services.admin_report_service import revenue_report

        vendor = SimpleNamespace(id=7, brand_name='Sơn Trà Xanh')
        order_vendor = SimpleNamespace(id=20, order_id=30, vendor=vendor)
        entry = SimpleNamespace(
            order_vendor_id=20,
            order_vendor=order_vendor,
            created_at=datetime(2026, 12, 15, 8, 0, tzinfo=dt_tz.utc),
            gross_amount=Decimal('230000'),
            vendor_net_amount=Decimal('184000'),
            conservation_fund=Decimal('23000'),
            platform_fee=Decimal('23000'),
        )
        item = SimpleNamespace(
            order_vendor_id=20,
            tour_id=9,
            tour=SimpleNamespace(title='Đỉnh Bàn Cờ', vendor=vendor),
            price_at_sale_time=Decimal('230000'),
        )

        ledger_qs = MagicMock()
        ledger_qs.exclude.return_value = ledger_qs
        ledger_qs.select_related.return_value = [entry]
        prev_qs = MagicMock()
        prev_qs.exclude.return_value = []
        order_items_qs = MagicMock()
        order_items_qs.select_related.return_value = [item]

        with patch('apps.payments.services.admin_report_service.LedgerEntries.objects.filter', side_effect=[ledger_qs, prev_qs]), \
             patch('apps.payments.services.admin_report_service.OrderItems.objects.filter', return_value=order_items_qs):
            report = revenue_report('month', start_date='2026-12-01', end_date='2026-12-29')

        self.assertEqual(len(report['tours_breakdown']), 1)
        self.assertEqual(report['tours_breakdown'][0]['tour_name'], 'Đỉnh Bàn Cờ')
        self.assertEqual(report['tours_breakdown'][0]['vendor_id'], 7)
        self.assertEqual(report['tours_breakdown'][0]['vendor_name'], 'Sơn Trà Xanh')
