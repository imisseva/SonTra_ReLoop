from datetime import datetime, timedelta
from decimal import Decimal
from unittest.mock import Mock, patch
import urllib.parse

from django.test import SimpleTestCase, TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models.user_models import Users
from apps.orders.models import OrderVendors, Orders
from apps.payments.models import LedgerEntries, PaymentTransactions
from apps.payments.services import vnpay_service
from apps.payments.views.admin_payment_views import RefundProcessAdminView
from apps.payments.views.vnpay_views import (
    VNPayCancelView,
    VNPayConfigView,
    VNPayCreatePaymentView,
    VNPayIPNView,
    VNPayReturnVerifyView,
)
from apps.tours.models import TourSchedules, Tours
from apps.tours.services.tour_service import TourService
from apps.tours.views.tour_views import CustomerTourBookingRefundRequestView, TourBookingCreateView
from apps.vendors.models import Vendors


class VNPayTests(TestCase):
    def setUp(self):
        self.env = patch.dict(
            'os.environ',
            {
                'VNPAY_TMN_CODE': 'CTC8UOO8',
                'VNPAY_HASH_SECRET': 'TESTSECRETKEY1234567890ABCDEF',
                'VNPAY_PAYMENT_URL': 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html',
                'VNPAY_API_URL': 'https://sandbox.vnpaytest.vn/merchant_webapi/api/transaction',
                'VNPAY_FRONTEND_URL': 'http://localhost:5173',
                'VNPAY_REFUND_MODE': 'sandbox',
            },
        )
        self.env.start()
        self.addCleanup(self.env.stop)

        self.customer = Users.objects.create(name='VNPay Buyer', role='customer')
        owner = Users.objects.create(name='VNPay Vendor', role='vendor_admin')
        self.vendor = Vendors.objects.create(user=owner, brand_name='VNPay Vendor', status='approved')
        self.tour = Tours.objects.create(
            vendor=self.vendor,
            title='Tour Son Tra VNPay',
            slug='tour-son-tra-vnpay',
            price=450000,
            duration_hours=3,
            status='published',
        )
        self.schedule = TourSchedules.objects.create(
            tour=self.tour,
            departure_date=timezone.localdate() + timedelta(days=2),
            max_capacity=5,
            price=450000,
        )
        self.booking = {
            'tour_id': self.tour.id,
            'schedule_id': self.schedule.id,
            'adults_count': 1,
            'customer_name': 'VNPay Buyer',
            'customer_phone': '0901234567',
            'payment_method': 'vnpay',
            'health_declared': True,
        }

    def _signed_callback_params(self, payment, resp_code='00'):
        params = {
            'vnp_TmnCode': 'CTC8UOO8',
            'vnp_Amount': str(int(Decimal(payment.amount) * 100)),
            'vnp_BankCode': 'NCB',
            'vnp_BankTranNo': 'VNP14500001',
            'vnp_CardType': 'ATM',
            'vnp_OrderInfo': f'Thanh toan don tour {payment.order.order_code}',
            'vnp_PayDate': '20261127135000',
            'vnp_ResponseCode': resp_code,
            'vnp_TransactionNo': '14500001',
            'vnp_TransactionStatus': resp_code,
            'vnp_TxnRef': payment.transaction_code,
        }
        hash_data = vnpay_service.build_query_hash_data(params)
        params['vnp_SecureHash'] = vnpay_service._hmac_sha512(
            'TESTSECRETKEY1234567890ABCDEF', hash_data
        )
        return params

    def test_vnpay_config_and_create_payment_url_without_unpaid_ledger(self):
        cfg_req = APIRequestFactory().get('/api/v1/payments/vnpay/config/')
        force_authenticate(cfg_req, user=self.customer)
        cfg_resp = VNPayConfigView.as_view()(cfg_req)
        self.assertEqual(cfg_resp.status_code, 200)
        self.assertTrue(cfg_resp.data['available'])

        book_req = APIRequestFactory().post('/api/v1/orders/booking/', self.booking, format='json')
        force_authenticate(book_req, user=self.customer)
        book_resp = TourBookingCreateView.as_view()(book_req)
        self.assertEqual(book_resp.status_code, 201)
        booked = book_resp.data['data']
        self.assertEqual(LedgerEntries.objects.count(), 0)

        req = APIRequestFactory().post(
            '/api/v1/payments/vnpay/create-payment/',
            {'order_id': booked['order_id']},
            format='json',
        )
        force_authenticate(req, user=self.customer)
        resp = VNPayCreatePaymentView.as_view()(req)
        self.assertEqual(resp.status_code, 200)
        payment_url = resp.data['data']['payment_url']
        parsed = urllib.parse.urlparse(payment_url)
        qs = urllib.parse.parse_qs(parsed.query)
        self.assertEqual(parsed.hostname, 'sandbox.vnpaytest.vn')
        self.assertEqual(qs['vnp_TmnCode'][0], 'CTC8UOO8')
        self.assertEqual(qs['vnp_Amount'][0], '45000000')
        self.assertEqual(qs['vnp_Command'][0], 'pay')
        self.assertEqual(qs['vnp_BankCode'][0], 'NCB')
        self.assertIn('vnp_SecureHash', qs)
        self.assertEqual(PaymentTransactions.objects.filter(payment_gateway='vnpay', status='pending').count(), 1)

    def test_vnpay_rejects_amount_below_10000_vnd(self):
        small_tour = Tours.objects.create(
            vendor=self.vendor,
            title='Tour Nho',
            slug='tour-nho',
            price=5000,
            duration_hours=1,
            status='published',
        )
        small_sch = TourSchedules.objects.create(
            tour=small_tour,
            departure_date=timezone.localdate() + timedelta(days=3),
            max_capacity=5,
            price=5000,
        )
        booked = TourService.book_tour_slot(
            {**self.booking, 'tour_id': small_tour.id, 'schedule_id': small_sch.id},
            customer=self.customer,
        )
        req = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(req, user=self.customer)
        resp = VNPayCreatePaymentView.as_view()(req)
        self.assertEqual(resp.status_code, 400)

    def test_vnpay_return_and_ipn_confirm_once_and_store_transaction_history(self):
        booked = TourService.book_tour_slot(self.booking, customer=self.customer)
        create_req = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(create_req, user=self.customer)
        VNPayCreatePaymentView.as_view()(create_req)
        payment = PaymentTransactions.objects.get(payment_gateway='vnpay')

        params = self._signed_callback_params(payment, resp_code='00')
        ret_req = APIRequestFactory().post('/api/v1/payments/vnpay/return/', params, format='json')
        force_authenticate(ret_req, user=self.customer)
        ret_resp = VNPayReturnVerifyView.as_view()(ret_req)
        self.assertEqual(ret_resp.status_code, 200)
        self.assertEqual(ret_resp.data['data']['payment_status'], 'paid')
        self.assertEqual(ret_resp.data['data']['vnp_transaction_no'], '14500001')

        # Replay via IPN returns 02 Order already confirmed without duplicate ledger
        ipn_req = APIRequestFactory().get('/api/v1/payments/vnpay/ipn/', params)
        ipn_resp = VNPayIPNView.as_view()(ipn_req)
        self.assertEqual(ipn_resp.status_code, 200)
        self.assertEqual(ipn_resp.data['RspCode'], '02')
        self.assertEqual(LedgerEntries.objects.count(), 1)

        # Invalid checksum rejected with RspCode 97
        tampered = {**params, 'vnp_Amount': '100'}
        bad_ipn = VNPayIPNView.as_view()(APIRequestFactory().get('/api/v1/payments/vnpay/ipn/', tampered))
        self.assertEqual(bad_ipn.data['RspCode'], '97')

        # Transaction history surfaced in customer bookings
        bookings = TourService.get_customer_bookings(user=self.customer)
        self.assertEqual(len(bookings), 1)
        tx_info = bookings[0]['payment_transaction']
        self.assertEqual(tx_info['gateway'], 'vnpay')
        self.assertEqual(tx_info['vnp_transaction_no'], '14500001')
        self.assertEqual(tx_info['vnp_bank_code'], 'NCB')

    def test_vnpay_cancel_releases_seat(self):
        booked = TourService.book_tour_slot(self.booking, customer=self.customer)
        create_req = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(create_req, user=self.customer)
        VNPayCreatePaymentView.as_view()(create_req)

        cancel_req = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(cancel_req, user=self.customer)
        cancel_resp = VNPayCancelView.as_view()(cancel_req)
        self.assertEqual(cancel_resp.status_code, 200)
        self.assertTrue(cancel_resp.data['data']['cancelled'])
        self.assertEqual(cancel_resp.data['data']['order_payment_status'], 'failed')
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 0)
        self.assertEqual(self.schedule.status, 'open')

    def test_vnpay_refund_request_and_admin_approval_calls_vnpay_api(self):
        self.schedule.max_capacity = 3
        self.schedule.save(update_fields=['max_capacity'])
        booked = TourService.book_tour_slot(self.booking, customer=self.customer)
        create_req = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(create_req, user=self.customer)
        VNPayCreatePaymentView.as_view()(create_req)
        payment = PaymentTransactions.objects.get(payment_gateway='vnpay')

        params = self._signed_callback_params(payment, resp_code='00')
        ret_req = APIRequestFactory().post('/', params, format='json')
        force_authenticate(ret_req, user=self.customer)
        VNPayReturnVerifyView.as_view()(ret_req)

        ov = OrderVendors.objects.get(order_id=booked['order_id'])
        departure = timezone.make_aware(datetime.combine(
            self.schedule.departure_date, self.schedule.start_time,
        ))
        self.assertTrue(TourService.get_customer_bookings(user=self.customer)[0]['can_request_refund'])
        for now in (departure, departure + timedelta(days=1)):
            with patch('django.utils.timezone.now', return_value=now):
                history = TourService.get_customer_bookings(user=self.customer)
                self.assertFalse(history[0]['can_request_refund'])
                late_request = APIRequestFactory().post('/', {'reason': 'Đổi lịch trình'}, format='json')
                force_authenticate(late_request, user=self.customer)
                response = CustomerTourBookingRefundRequestView.as_view()(late_request, booking_id=ov.id)
                self.assertEqual(response.status_code, 400)
        ov.refresh_from_db()
        self.assertEqual(ov.refund_status, 'none')

        # VNPAY refund request does not require manual bank info
        refund_req = APIRequestFactory().post('/', {'reason': 'Đổi lịch trình'}, format='json')
        force_authenticate(refund_req, user=self.customer)
        refund_resp = CustomerTourBookingRefundRequestView.as_view()(refund_req, booking_id=ov.id)
        self.assertEqual(refund_resp.status_code, 200)
        self.assertEqual(refund_resp.data['data']['refund_status'], 'requested')

        staff = Users.objects.create(name='Staff', role='staff')
        for non_admin in (self.customer, staff, self.vendor.user):
            request = APIRequestFactory().post('/', {'decision': 'approve'}, format='json')
            force_authenticate(request, user=non_admin)
            self.assertEqual(RefundProcessAdminView.as_view()(request, order_vendor_id=ov.id).status_code, 403)
        ov.refresh_from_db()
        self.assertEqual(ov.refund_status, 'requested')

        admin = Users.objects.create(name='BQL Admin', role='system_admin')
        mock_http = Mock(status_code=200)
        mock_http.json.return_value = {'vnp_ResponseCode': '00', 'vnp_TransactionNo': 'REFVNP999'}

        with patch('apps.payments.services.vnpay_service.requests.post', return_value=mock_http) as post_call:
            proc_req = APIRequestFactory().post('/', {'decision': 'approve'}, format='json')
            force_authenticate(proc_req, user=admin)
            proc_resp = RefundProcessAdminView.as_view()(proc_req, order_vendor_id=ov.id)

        self.assertEqual(proc_resp.status_code, 200)
        self.assertEqual(proc_resp.data['provider_mode'], 'vnpay_sandbox')
        self.assertEqual(proc_resp.data['refund_reference'], 'REFVNP999')
        sent_payload = post_call.call_args.kwargs['json']
        self.assertEqual(sent_payload['vnp_Command'], 'refund')
        self.assertEqual(sent_payload['vnp_TransactionType'], '02')
        self.assertEqual(sent_payload['vnp_Amount'], 45000000)

        ov.refresh_from_db()
        self.assertEqual(ov.status, 'cancelled')
        self.assertEqual(ov.refund_status, 'refunded')
        self.assertEqual(Orders.objects.get(pk=ov.order_id).payment_status, 'refunded')
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 0)
        payment.refresh_from_db()
        self.assertEqual(payment.raw_response.get('refund_reference'), 'REFVNP999')
        self.assertEqual(self.schedule.status, 'open')
        rebooked = TourService.book_tour_slot(self.booking, customer=self.customer)
        self.assertNotEqual(rebooked['order_id'], booked['order_id'])
        self.schedule.refresh_from_db()
        self.assertEqual(self.schedule.booked_count, 1)

    def test_vnpay_refund_non_json_response_surfaces_http_status(self):
        booked = TourService.book_tour_slot(self.booking, customer=self.customer)
        create_req = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(create_req, user=self.customer)
        VNPayCreatePaymentView.as_view()(create_req)
        payment = PaymentTransactions.objects.get(payment_gateway='vnpay')

        params = self._signed_callback_params(payment, resp_code='00')
        ret_req = APIRequestFactory().post('/', params, format='json')
        force_authenticate(ret_req, user=self.customer)
        VNPayReturnVerifyView.as_view()(ret_req)

        ov = OrderVendors.objects.get(order_id=booked['order_id'])
        refund_req = APIRequestFactory().post('/', {'reason': 'Khach huy'}, format='json')
        force_authenticate(refund_req, user=self.customer)
        CustomerTourBookingRefundRequestView.as_view()(refund_req, booking_id=ov.id)

        admin = Users.objects.create(name='BQL Admin 2', role='system_admin')
        mock_http = Mock(status_code=404)
        mock_http.json.side_effect = ValueError('No JSON')

        with patch('apps.payments.services.vnpay_service.requests.post', return_value=mock_http):
            proc_req = APIRequestFactory().post('/', {'decision': 'approve'}, format='json')
            force_authenticate(proc_req, user=admin)
            proc_resp = RefundProcessAdminView.as_view()(proc_req, order_vendor_id=ov.id)

        self.assertEqual(proc_resp.status_code, 502)
        self.assertIn('HTTP 404', str(proc_resp.data))

    def test_create_checkout_reuses_valid_url_and_preserves_old_txn_ref_on_new_attempt(self):
        booked = TourService.book_tour_slot(self.booking, customer=self.customer)

        # 1. Repeated calls with same params reuse existing pending URL & transaction_code
        req1 = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(req1, user=self.customer)
        resp1 = VNPayCreatePaymentView.as_view()(req1)
        self.assertEqual(resp1.status_code, 200)
        first_txn_ref = resp1.data['data']['txn_ref']
        first_url = resp1.data['data']['payment_url']

        req2 = APIRequestFactory().post('/', {'order_id': booked['order_id']}, format='json')
        force_authenticate(req2, user=self.customer)
        resp2 = VNPayCreatePaymentView.as_view()(req2)
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2.data['data']['txn_ref'], first_txn_ref)
        self.assertEqual(resp2.data['data']['payment_url'], first_url)
        self.assertEqual(PaymentTransactions.objects.filter(order_id=booked['order_id'], payment_gateway='vnpay').count(), 1)

        # 2. New attempt (e.g. different bank_code) inserts a new row instead of overwriting old txn_ref
        req3 = APIRequestFactory().post('/', {'order_id': booked['order_id'], 'bank_code': 'VNBANK'}, format='json')
        force_authenticate(req3, user=self.customer)
        resp3 = VNPayCreatePaymentView.as_view()(req3)
        self.assertEqual(resp3.status_code, 200)
        second_txn_ref = resp3.data['data']['txn_ref']
        self.assertNotEqual(second_txn_ref, first_txn_ref)
        self.assertEqual(PaymentTransactions.objects.filter(order_id=booked['order_id'], payment_gateway='vnpay').count(), 2)

        # 3. Paying via the OLD URL still resolves and settles the order
        old_tx = PaymentTransactions.objects.get(payment_gateway='vnpay', transaction_code=first_txn_ref)
        old_params = self._signed_callback_params(old_tx, resp_code='00')
        ipn_resp = VNPayIPNView.as_view()(APIRequestFactory().get('/api/v1/payments/vnpay/ipn/', old_params))
        self.assertEqual(ipn_resp.status_code, 200)
        self.assertEqual(ipn_resp.data['RspCode'], '00')
        self.assertEqual(Orders.objects.get(pk=booked['order_id']).payment_status, 'paid')

    def test_deposit_refund_caps_at_collected_deposit_amount(self):
        from apps.payments.services.refund_service import list_admin_refunds

        group_tour = Tours.objects.create(
            vendor=self.vendor,
            title='Tour Doan Dat Coc',
            slug='tour-doan-dat-coc',
            tour_type='group',
            price=1000000,
            duration_hours=5,
            status='published',
        )
        group_sch = TourSchedules.objects.create(
            tour=group_tour,
            departure_date=timezone.localdate() + timedelta(days=4),
            max_capacity=10,
            price=1000000,
        )
        booked = TourService.book_tour_slot(
            {
                **self.booking,
                'tour_id': group_tour.id,
                'schedule_id': group_sch.id,
                'pay_deposit': True,
            },
            customer=self.customer,
        )
        order = Orders.objects.get(pk=booked['order_id'])
        ov = OrderVendors.objects.get(order=order)
        self.assertEqual(order.grand_total, Decimal('300000.00'))
        self.assertEqual(ov.subtotal, Decimal('1000000.00'))
        self.assertEqual(ov.deposit_amount, Decimal('300000.00'))

        create_req = APIRequestFactory().post('/', {'order_id': order.id}, format='json')
        force_authenticate(create_req, user=self.customer)
        VNPayCreatePaymentView.as_view()(create_req)
        payment = PaymentTransactions.objects.get(order=order, payment_gateway='vnpay')
        self.assertEqual(payment.amount, Decimal('300000.00'))

        params = self._signed_callback_params(payment, resp_code='00')
        ret_req = APIRequestFactory().post('/', params, format='json')
        force_authenticate(ret_req, user=self.customer)
        VNPayReturnVerifyView.as_view()(ret_req)

        refund_req = APIRequestFactory().post('/', {'reason': 'Khach huy don coc'}, format='json')
        force_authenticate(refund_req, user=self.customer)
        CustomerTourBookingRefundRequestView.as_view()(refund_req, booking_id=ov.id)

        refund_list = list_admin_refunds()
        row = next(r for r in refund_list['results'] if r['order_vendor_id'] == ov.id)
        self.assertEqual(row['max_refundable_amount'], 300000)
        self.assertTrue(row['is_deposit'])

        admin = Users.objects.create(name='BQL Admin Deposit', role='system_admin')
        # Exceeding collected deposit (e.g. requesting full tour subtotal) must be rejected
        over_req = APIRequestFactory().post('/', {'decision': 'approve', 'amount': '500000'}, format='json')
        force_authenticate(over_req, user=admin)
        over_resp = RefundProcessAdminView.as_view()(over_req, order_vendor_id=ov.id)
        self.assertEqual(over_resp.status_code, 400)

        # Default approval without explicit amount refunds only the 300,000 VND deposit
        mock_http = Mock(status_code=200)
        mock_http.json.return_value = {'vnp_ResponseCode': '00', 'vnp_TransactionNo': 'REFDEP300'}
        with patch('apps.payments.services.vnpay_service.requests.post', return_value=mock_http) as post_call:
            ok_req = APIRequestFactory().post('/', {'decision': 'approve'}, format='json')
            force_authenticate(ok_req, user=admin)
            ok_resp = RefundProcessAdminView.as_view()(ok_req, order_vendor_id=ov.id)

        self.assertEqual(ok_resp.status_code, 200)
        self.assertEqual(ok_resp.data['refunded_amount'], 300000)
        sent_payload = post_call.call_args.kwargs['json']
        self.assertEqual(sent_payload['vnp_Amount'], 30000000)


class VNPayUrlDefaultsTests(SimpleTestCase):
    def test_default_payment_url_uses_sandbox_vnpaytest_vn_and_reusable_check_matches_host(self):
        with patch.dict('os.environ', {'VNPAY_TMN_CODE': 'CTC8UOO8', 'VNPAY_HASH_SECRET': 'SECRET'}, clear=True):
            _, _, payment_url, _, _ = vnpay_service._credentials()
        self.assertEqual(payment_url, 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html')

        now_vn = datetime.now(vnpay_service.VN_TZ)
        exp_str = (now_vn + timedelta(minutes=10)).strftime('%Y%m%d%H%M%S')
        order = Mock(grand_total=Decimal('230000'))
        stale_tx = Mock(
            status='pending',
            amount=Decimal('230000'),
            raw_response={
                'payment_url': 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=23000000',
                'bank_code': 'NCB',
                'expire_date': exp_str,
            },
        )
        fresh_tx = Mock(
            status='pending',
            amount=Decimal('230000'),
            raw_response={
                'payment_url': 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html?vnp_Amount=23000000',
                'bank_code': 'NCB',
                'expire_date': exp_str,
            },
        )
        self.assertFalse(vnpay_service._is_reusable_pending(stale_tx, order, 'NCB', now_vn, payment_url))
        self.assertTrue(vnpay_service._is_reusable_pending(fresh_tx, order, 'NCB', now_vn, payment_url))
