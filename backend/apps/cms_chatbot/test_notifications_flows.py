from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone

from apps.accounts.models.notification_models import Notifications
from apps.accounts.models.user_models import Users
from apps.cms_chatbot.services.community_service import CommunityService
from apps.orders.models.order_models import OrderItems, OrderVendors, Orders
from apps.payments.models.payment_models import PaymentTransactions
from apps.payments.services.refund_service import process_admin_refund, request_customer_refund
from apps.tours.models.tour_models import TourSchedules, Tours
from apps.vendors.models.vendor_models import Vendors


class NotificationFlowStandardizationTests(TestCase):
    def setUp(self):
        self.admin = Users.objects.create(
            name='Admin BQL',
            email='admin-notif@example.com',
            role='system_admin',
            status='active',
        )
        self.vendor_user = Users.objects.create(
            name='Vendor Notif',
            email='vendor-notif@example.com',
            role='vendor_admin',
            status='active',
        )
        self.vendor = Vendors.objects.create(
            user=self.vendor_user,
            brand_name='Sơn Trà Eco',
            vendor_type='tour_operator',
            business_license_code='LIC-N1',
            status='approved',
        )
        self.customer = Users.objects.create(
            name='Khách Du Lịch',
            email='cust-notif@example.com',
            phone='0905999888',
            role='customer',
            status='active',
        )
        self.tour = Tours.objects.create(
            vendor=self.vendor,
            title='Tiên Sa Bình Minh',
            slug='tien-sa-binh-minh-notif',
            price=Decimal('300000'),
            duration_hours=Decimal('4.00'),
            status='published',
        )
        self.future_date = timezone.localdate() + timedelta(days=5)
        self.schedule = TourSchedules.objects.create(
            tour=self.tour,
            departure_date=self.future_date,
            max_capacity=15,
            booked_count=2,
            status='open',
        )
        self.order = Orders.objects.create(
            order_code='ORD-NOTIF-001',
            customer=self.customer,
            grand_total=Decimal('300000'),
            payment_status='paid',
            shipping_address={'payment_method': 'vnpay', 'customer_name': 'Khách Du Lịch'},
        )
        self.ov = OrderVendors.objects.create(
            order=self.order,
            vendor=self.vendor,
            scheduled_date=self.future_date,
            subtotal=Decimal('300000'),
            price_vendor_net=Decimal('300000'),
            status='confirmed',
            refund_status='none',
        )
        OrderItems.objects.create(
            order_vendor=self.ov,
            tour=self.tour,
            tour_schedule=self.schedule,
            item_type='tour',
            quantity=1,
            unit_price=Decimal('300000'),
            price_at_sale_time=Decimal('300000'),
        )
        PaymentTransactions.objects.create(
            order=self.order,
            payment_gateway='vnpay',
            transaction_code='VNPAY-NOTIF-1',
            amount=Decimal('300000'),
            status='paid',
            raw_response={'vnp_TransactionNo': '123456', 'vnp_PayDate': '20261228100000'},
        )

    def test_refund_request_and_approve_create_accurate_notifications_for_all_roles(self):
        request_customer_refund(self.customer, self.ov.id, 'Bận việc đột xuất')

        # 1. Customer sees "Đang xử lý hoàn tiền", NOT "Xác nhận đơn tour"
        cust_items = CommunityService.get_notifications(role='customer', user=self.customer)
        ord_items = [i for i in cust_items if 'ORD-NOTIF-001' in i['title']]
        self.assertEqual(len(ord_items), 1)
        self.assertEqual(ord_items[0]['category'], 'refund')
        self.assertEqual(ord_items[0]['link'], '/dashboard/bookings')
        self.assertIn('hoàn tiền', ord_items[0]['title'].lower())

        # 2. Admin sees pending refund linking straight to /admin/payouts?tab=refunds
        admin_items = CommunityService.get_notifications(role='admin', user=self.admin)
        admin_refund = next((i for i in admin_items if i['id'] == f'notif-refund-pending-{self.ov.id}'), None)
        self.assertIsNotNone(admin_refund)
        self.assertEqual(admin_refund['category'], 'refund')
        self.assertEqual(admin_refund['link'], '/admin/payouts?tab=refunds')

        # 3. Vendor sees refund request notification (without duplicate)
        vendor_items = CommunityService.get_notifications(role='vendor', user=self.vendor_user)
        vendor_refunds = [i for i in vendor_items if i['category'] == 'refund' and 'ORD-NOTIF-001' in i['title']]
        self.assertEqual(len(vendor_refunds), 1)
        self.assertEqual(vendor_refunds[0]['link'], '/vendor/bookings')

        # 4. Admin approves refund
        with patch(
            'apps.payments.services.refund_service.vnpay_service.refund_transaction',
            return_value={'refund_reference': 'VNP-REF-99', 'mode': 'vnpay_sandbox'},
        ):
            process_admin_refund(self.ov.id, 'approve', admin_note='Đã hoàn tiền')

        cust_after = CommunityService.get_notifications(role='customer', user=self.customer)
        self.assertTrue(
            any(
                i['category'] == 'refund'
                and 'ORD-NOTIF-001' in i['title']
                and 'đã hoàn tiền' in i['title'].lower()
                and i['link'] == '/dashboard/bookings'
                for i in cust_after
            )
        )
        self.assertFalse(any('xác nhận đơn tour' in i['title'].lower() for i in cust_after))

        vendor_after = CommunityService.get_notifications(role='vendor', user=self.vendor_user)
        self.assertTrue(
            any(
                i['category'] == 'refund'
                and 'ORD-NOTIF-001' in i['title']
                and 'hoàn tiền' in i['title'].lower()
                for i in vendor_after
            )
        )

        # Admin pending refund alert disappears once refunded
        admin_after = CommunityService.get_notifications(role='admin', user=self.admin)
        self.assertFalse(any(i['id'] == f'notif-refund-pending-{self.ov.id}' for i in admin_after))

        allowed_types = {
            'mission_assigned', 'mission_suggested', 'checkin_review_result',
            'points_awarded', 'reward_redeemed', 'system',
        }
        self.assertTrue(
            set(Notifications.objects.values_list('notification_type', flat=True)).issubset(allowed_types)
        )

    def test_refund_rejection_notifies_customer(self):
        request_customer_refund(self.customer, self.ov.id, 'Muốn hủy')
        process_admin_refund(self.ov.id, 'reject', admin_note='Quá hạn hoàn miễn phí')

        cust_items = CommunityService.get_notifications(role='customer', user=self.customer)
        rej = next((i for i in cust_items if 'từ chối hoàn tiền' in i['title'].lower()), None)
        self.assertIsNotNone(rej)
        self.assertEqual(rej['category'], 'refund')
        self.assertEqual(rej['link'], '/dashboard/bookings')
        self.assertIn('Quá hạn hoàn miễn phí', rej['content'])
        self.assertTrue(
            Notifications.objects.filter(user=self.customer, notification_type='system').exists()
        )

    def test_customer_receives_db_notifications_and_accurate_pending_order_status(self):
        Notifications.objects.create(
            user=self.customer,
            notification_type='mission_assigned',
            title='Bạn có nhiệm vụ xanh mới',
            body='Nhiệm vụ bắt buộc đã được thêm.',
        )
        pending_order = Orders.objects.create(
            order_code='ORD-PEND-002',
            customer=self.customer,
            grand_total=Decimal('200000'),
            payment_status='pending',
        )
        OrderVendors.objects.create(
            order=pending_order,
            vendor=self.vendor,
            scheduled_date=self.future_date,
            subtotal=Decimal('200000'),
            price_vendor_net=Decimal('200000'),
            status='waiting_payment',
        )

        cust_items = CommunityService.get_notifications(role='customer', user=self.customer)
        self.assertTrue(any(i['title'] == 'Bạn có nhiệm vụ xanh mới' and i['link'] == '/dashboard/tasks' for i in cust_items))
        pend = next((i for i in cust_items if 'ORD-PEND-002' in i['title']), None)
        self.assertIsNotNone(pend)
        self.assertIn('chờ thanh toán', pend['title'].lower())
        self.assertEqual(pend['link'], '/dashboard/bookings')

        # Vendor must NOT be notified for unpaid waiting_payment orders
        vendor_items = CommunityService.get_notifications(role='vendor', user=self.vendor_user)
        self.assertFalse(any('ORD-PEND-002' in i['title'] for i in vendor_items))
