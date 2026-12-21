from datetime import time, timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import Users
from apps.orders.models import OrderItems, Orders, OrderVendors
from apps.vendors.models import Guides, Vendors

from .models import Checkpoints, Routes, Tours, TourSchedules
from .services.chat_welcome_service import (
    GUIDE_PENDING_TEXT,
    SYSTEM_SENDER_NAME,
    trigger_welcome_for_order,
)
from .views.schedule_chat_views import ScheduleChatListView, ScheduleChatView


class ScheduleChatTests(TestCase):
    def test_system_welcome_uses_sontrareloop_identity_and_handles_missing_and_assigned_guide(self):
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        guide_user = Users.objects.create(
            name='Hướng dẫn viên An',
            role='guide',
            phone='0905111222',
            email='hdv.an@sontra.vn',
        )
        guide = Guides.objects.create(
            user=guide_user,
            vendor=vendor,
            license_number='HDV-4301',
            languages=['Việt', 'Anh'],
            experience_years=4,
            avg_rating=4.9,
        )
        tour = Tours.objects.create(
            vendor=vendor,
            title='Sơn Trà',
            slug='departure-notice',
            price=50000,
            duration_hours=3,
        )
        route = Routes.objects.create(
            tour=tour,
            start_latitude=16.1,
            start_longitude=108.2,
            end_latitude=16.12,
            end_longitude=108.25,
            total_distance_km=5.5,
            elevation_gain_m=320,
        )
        Checkpoints.objects.create(
            route=route,
            name='Bãi Đá Đen',
            latitude=16.1,
            longitude=108.2,
            order_index=1,
        )
        date = timezone.localdate() + timedelta(days=1)
        schedule = TourSchedules.objects.create(
            tour=tour,
            guide=None,
            departure_date=date,
            start_time=time(7, 30),
            end_time=time(11, 30),
            special_notes='Chuẩn bị áo khoác nhẹ',
        )
        buyer = Users.objects.create(name='Buyer', role='customer')
        order = Orders.objects.create(
            customer=buyer,
            order_code='NOTICE-001',
            grand_total=50000,
            payment_status='paid',
        )
        booking = OrderVendors.objects.create(
            order=order,
            vendor=vendor,
            subtotal=50000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=booking,
            item_type='tour',
            tour=tour,
            tour_schedule=schedule,
            unit_price=50000,
            price_at_sale_time=50000,
        )

        # Booking confirmed hook creates welcome message once and is idempotent.
        trigger_welcome_for_order(order)
        trigger_welcome_for_order(order)

        def messages():
            request = APIRequestFactory().get('/')
            force_authenticate(request, user=buyer)
            response = ScheduleChatView.as_view()(request, schedule_id=schedule.id)
            self.assertEqual(response.status_code, 200, response.data)
            return response.data['data']['messages']

        notice, = messages()
        self.assertTrue(notice['is_departure_notice'])
        self.assertEqual(notice['sender_type'], 'system')
        self.assertEqual(notice['message_type'], 'system_message')
        self.assertEqual(notice['sender_name'], SYSTEM_SENDER_NAME)
        self.assertEqual(notice['sender']['name'], SYSTEM_SENDER_NAME)
        self.assertIsNone(notice['sender']['id'])
        self.assertFalse(notice['is_mine'])
        self.assertNotIn('Lời chào đoàn', notice['content'])
        self.assertIn('1. Thông tin đơn đặt tour', notice['content'])
        self.assertIn('2. Ngày và giờ khởi hành', notice['content'])
        self.assertIn('3. Điểm tập trung', notice['content'])
        self.assertIn('4. Lịch trình chi tiết', notice['content'])
        self.assertIn('5. Thông tin hướng dẫn viên', notice['content'])
        self.assertIn('NOTICE-001', notice['content'])
        self.assertIn('Bãi Đá Đen', notice['content'])
        self.assertIn(f'07:30 ngày {date:%d/%m/%Y}', notice['content'])
        self.assertIn('11:30', notice['content'])
        self.assertIn(GUIDE_PENDING_TEXT, notice['content'])
        self.assertEqual(messages(), [notice])

        # Assigning guide & updating departure updates system notice without duplicating on repeated GETs.
        schedule.guide = guide
        schedule.start_time = time(8)
        schedule.save(update_fields=['guide', 'start_time'])
        updated, original = messages()
        self.assertIn('08:00', updated['content'])
        self.assertIn('Hướng dẫn viên An', updated['content'])
        self.assertIn('0905111222', updated['content'])
        self.assertIn('hdv.an@sontra.vn', updated['content'])
        self.assertIn('HDV-4301', updated['content'])
        self.assertIn('Việt, Anh', updated['content'])
        self.assertIn('4 năm', updated['content'])
        self.assertIn('4.9/5', updated['content'])
        self.assertEqual(original['id'], notice['id'])
        self.assertEqual(len(messages()), 2)

    def test_guide_admin_user_roles_and_system_message_anti_spoofing(self):
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        guide_user = Users.objects.create(name='HDV Minh', role='guide')
        guide = Guides.objects.create(user=guide_user, vendor=vendor)
        admin_user = Users.objects.create(name='Admin BQL', role='system_admin')
        tour = Tours.objects.create(
            vendor=vendor,
            title='Sơn Trà',
            slug='son-tra-chat-roles',
            price=50000,
            duration_hours=3,
        )
        date = timezone.localdate() + timedelta(days=2)
        schedule = TourSchedules.objects.create(tour=tour, guide=guide, departure_date=date)
        buyer = Users.objects.create(name='Alice', role='customer')
        order = Orders.objects.create(
            customer=buyer,
            order_code='ROLE-CHAT',
            grand_total=50000,
            payment_status='paid',
        )
        booking = OrderVendors.objects.create(
            order=order,
            vendor=vendor,
            subtotal=50000,
            status='confirmed',
        )
        OrderItems.objects.create(
            order_vendor=booking,
            item_type='tour',
            tour=tour,
            tour_schedule=schedule,
            unit_price=50000,
            price_at_sale_time=50000,
        )

        factory = APIRequestFactory()

        def post_msg(user, payload):
            req = factory.post('/', payload, format='json')
            force_authenticate(req, user=user)
            return ScheduleChatView.as_view()(req, schedule_id=schedule.id)

        # Customer cannot spoof system_message / sender_type='system'
        self.assertEqual(
            post_msg(
                buyer,
                {
                    'content': 'Fake system notice',
                    'sender_type': 'system',
                    'message_type': 'system_message',
                    'is_departure_notice': True,
                },
            ).status_code,
            201,
        )
        self.assertEqual(post_msg(guide_user, {'content': 'HDV chào cả đoàn!'}).status_code, 201)
        self.assertEqual(post_msg(admin_user, {'content': 'BQL hỗ trợ lộ trình'}).status_code, 201)

        # Admin sees group in ScheduleChatListView
        list_req = factory.get('/')
        force_authenticate(list_req, user=admin_user)
        list_resp = ScheduleChatListView.as_view()(list_req)
        self.assertEqual(list_resp.status_code, 200)
        self.assertTrue(any(item['schedule_id'] == schedule.id for item in list_resp.data['data']))

        get_req = factory.get('/')
        force_authenticate(get_req, user=buyer)
        msgs = ScheduleChatView.as_view()(get_req, schedule_id=schedule.id).data['data']['messages']

        by_content = {m['content']: m for m in msgs}
        spoofed = by_content['Fake system notice']
        self.assertEqual(spoofed['sender_type'], 'user')
        self.assertEqual(spoofed['message_type'], 'text')
        self.assertFalse(spoofed['is_departure_notice'])
        self.assertEqual(by_content['HDV chào cả đoàn!']['sender_type'], 'guide')
        self.assertEqual(by_content['BQL hỗ trợ lộ trình']['sender_type'], 'admin')

    def test_paid_bookers_share_their_exact_departure_and_refund_revokes_access(self):
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        tour = Tours.objects.create(
            vendor=vendor,
            title='Sơn Trà',
            slug='son-tra-chat',
            price=50000,
            duration_hours=3,
        )
        today = timezone.localdate()
        first = TourSchedules.objects.create(tour=tour, departure_date=today)
        second = TourSchedules.objects.create(tour=tour, departure_date=today, start_time=time(12))

        def book(name, schedule, payment_status='paid'):
            buyer = Users.objects.create(name=name, role='customer')
            order = Orders.objects.create(
                customer=buyer,
                order_code=name,
                grand_total=50000,
                payment_status=payment_status,
            )
            booking = OrderVendors.objects.create(
                order=order,
                vendor=vendor,
                subtotal=50000,
                status='confirmed',
            )
            OrderItems.objects.create(
                order_vendor=booking,
                item_type='tour',
                tour=tour,
                tour_schedule=schedule,
                unit_price=50000,
                price_at_sale_time=50000,
            )
            return buyer, booking

        alice, _ = book('Alice', first)
        bob, booking = book('Bob', first, 'pending')
        charlie, _ = book('Charlie', second)
        factory = APIRequestFactory()

        def request(user, schedule, content=None):
            req = factory.get('/') if content is None else factory.post('/', {'content': content}, format='json')
            force_authenticate(req, user=user)
            return ScheduleChatView.as_view()(req, schedule_id=schedule.id)

        self.assertEqual(request(bob, first).status_code, 403)
        self.assertEqual(request(bob, first, 'Chưa thanh toán').status_code, 403)
        self.assertEqual(request(alice, first, '  ').status_code, 400)
        self.assertEqual(request(alice, first, 'Hẹn gặp ở điểm tập trung!').status_code, 201)
        self.assertEqual(request(charlie, first).status_code, 403)
        self.assertEqual(request(charlie, second).data['data']['messages'], [])

        booking.order.payment_status = 'paid'
        booking.order.save(update_fields=['payment_status'])
        message, = request(bob, first).data['data']['messages']
        self.assertEqual(message['sender_name'], 'Alice')
        self.assertEqual(message['sender']['id'], alice.id)
        self.assertEqual(message['sender']['role'], 'customer')
        self.assertEqual(message['sender']['avatar_url'], alice.avatar_url)
        self.assertNotIn('email', message['sender'])
        self.assertNotIn('phone', message['sender'])
        self.assertEqual(message['content'], 'Hẹn gặp ở điểm tập trung!')
        self.assertFalse(message['is_mine'])
        self.assertEqual(request(bob, first, 'Đã rõ!').status_code, 201)

        booking.refund_status = 'refunded'
        booking.save(update_fields=['refund_status'])
        self.assertEqual(request(bob, first).status_code, 403)
        self.assertEqual(request(bob, first, 'Tin mới').status_code, 403)
