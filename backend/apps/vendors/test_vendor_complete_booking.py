from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.notification_models import Notifications
from apps.accounts.models.user_models import Users
from apps.cms_chatbot.services.community_service import CommunityService
from apps.orders.models.order_models import OrderItems, OrderVendors, Orders, UserVouchers, Vouchers
from apps.tours.models.tour_models import TourSchedules, Tours
from apps.vendors.models.vendor_models import Vendors


class VendorCompleteBookingFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = Users.objects.create(
            name='Khách Hoàn Thành',
            email='cust-complete@example.com',
            phone='0905123123',
            role='customer',
            status='active',
        )
        self.vendor_user = Users.objects.create(
            name='Vendor Chính',
            email='vendor-complete@example.com',
            role='vendor_admin',
            status='active',
        )
        self.vendor = Vendors.objects.create(
            user=self.vendor_user,
            brand_name='Sơn Trà Trek',
            vendor_type='tour_operator',
            business_license_code='LIC-COMP-01',
            status='approved',
        )
        self.other_vendor_user = Users.objects.create(
            name='Vendor Khác',
            email='other-vendor-complete@example.com',
            role='vendor_admin',
            status='active',
        )
        self.other_vendor = Vendors.objects.create(
            user=self.other_vendor_user,
            brand_name='Other Trek',
            vendor_type='tour_operator',
            business_license_code='LIC-COMP-02',
            status='approved',
        )
        self.tour = Tours.objects.create(
            vendor=self.vendor,
            title='Tour Suối Đá',
            slug='tour-suoi-da-complete',
            tour_type='shared',
            price=Decimal('350000'),
            base_price=Decimal('350000'),
            duration_hours=Decimal('4.0'),
            status='published',
        )
        self.dep_date = timezone.localdate() + timedelta(days=2)
        self.schedule = TourSchedules.objects.create(
            tour=self.tour,
            departure_date=self.dep_date,
            max_capacity=12,
            booked_count=1,
            status='open',
        )
        self.order = Orders.objects.create(
            customer=self.customer,
            order_code='ORD-VCOMP-01',
            grand_total=Decimal('350000'),
            payment_status='paid',
            shipping_address={'payment_method': 'payos', 'customer_name': 'Khách Hoàn Thành'},
        )
        self.ov = OrderVendors.objects.create(
            order=self.order,
            vendor=self.vendor,
            scheduled_date=self.dep_date,
            subtotal=Decimal('350000'),
            price_vendor_net=Decimal('350000'),
            status='confirmed',
            refund_status='none',
        )
        OrderItems.objects.create(
            order_vendor=self.ov,
            tour=self.tour,
            tour_schedule=self.schedule,
            item_type='tour',
            quantity=1,
            unit_price=Decimal('350000'),
            price_at_sale_time=Decimal('350000'),
        )

    def test_customer_cannot_self_complete_and_review_state_never_exposes_self_complete(self):
        self.client.force_authenticate(user=self.customer)
        resp = self.client.post(f'/api/v1/tours/my-bookings/{self.ov.id}/complete/')
        self.assertEqual(resp.status_code, 404)

        reviews_resp = self.client.get(f'/api/v1/tours/{self.tour.id}/reviews/')
        self.assertEqual(reviews_resp.status_code, 200)
        state = reviews_resp.data['data']['user_review_state']
        self.assertFalse(state['can_complete_and_review'])
        self.assertFalse(state['can_review'])
        self.assertEqual(state['booking_status'], 'confirmed')

    def test_other_vendor_cannot_complete_booking_and_refund_or_cancelled_blocked(self):
        self.client.force_authenticate(user=self.other_vendor_user)
        other_resp = self.client.patch(
            f'/api/v1/vendors/bookings/{self.ov.id}/status/',
            {'status': 'completed'},
            format='json',
        )
        self.assertEqual(other_resp.status_code, 404)

        self.client.force_authenticate(user=self.vendor_user)
        self.ov.refund_status = 'requested'
        self.ov.save(update_fields=['refund_status'])
        refund_resp = self.client.patch(
            f'/api/v1/vendors/bookings/{self.ov.id}/status/',
            {'status': 'completed'},
            format='json',
        )
        self.assertEqual(refund_resp.status_code, 400)
        self.assertIn('hoàn tiền', refund_resp.data['message'])

    def test_vendor_completes_booking_unlocks_review_issues_voucher_and_notifies_customer(self):
        now = timezone.now()
        Vouchers.objects.create(
            code='EVENT-ORDER-DONE',
            title='Ưu đãi sau chuyến đi',
            vendor=self.vendor,
            funding_source='vendor',
            discount_amount=Decimal('30000'),
            effective_from=now - timedelta(days=1),
            effective_to=now + timedelta(days=30),
            approval_status='approved',
            is_active=True,
            trigger='order_completed',
            per_user_limit=1,
        )

        self.client.force_authenticate(user=self.vendor_user)
        resp = self.client.patch(
            f'/api/v1/vendors/bookings/{self.ov.id}/status/',
            {'status': 'completed'},
            format='json',
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['data']['status'], 'completed')

        self.ov.refresh_from_db()
        self.assertEqual(self.ov.status, 'completed')
        self.assertIsNotNone(self.ov.completed_at)

        notif = Notifications.objects.filter(
            user=self.customer, notification_type='system', title__icontains='Hoàn thành chuyến đi'
        ).first()
        self.assertIsNotNone(notif)
        self.assertIn(self.order.order_code, notif.title)

        cust_notifs = CommunityService.get_notifications(role='customer', user=self.customer)
        self.assertTrue(
            any(n['category'] == 'booking' and n['link'] == '/dashboard/bookings' and n['is_unread'] for n in cust_notifs)
        )

        self.assertTrue(
            UserVouchers.objects.filter(user=self.customer, voucher__code='EVENT-ORDER-DONE').exists()
        )

        self.client.force_authenticate(user=self.customer)
        reviews_resp = self.client.get(f'/api/v1/tours/{self.tour.id}/reviews/')
        self.assertEqual(reviews_resp.status_code, 200)
        state = reviews_resp.data['data']['user_review_state']
        self.assertTrue(state['can_review'])
        self.assertFalse(state['can_complete_and_review'])

        post_resp = self.client.post(
            f'/api/v1/tours/{self.tour.id}/reviews/',
            {'order_vendor_id': self.ov.id, 'rating': 5, 'comment': 'Vendor xác nhận hoàn thành rất mượt!'},
            format='json',
        )
        self.assertEqual(post_resp.status_code, 201)
