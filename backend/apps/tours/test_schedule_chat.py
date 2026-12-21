from datetime import time, timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import Users
from apps.orders.models import OrderItems, Orders, OrderVendors
from apps.vendors.models import Guides, Vendors

from .models import Tours, TourSchedules
from .views.schedule_chat_views import ScheduleChatView


class ScheduleChatTests(TestCase):
    def test_departure_notice_uses_assigned_guide_and_updates_after_reschedule(self):
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        guide_user = Users.objects.create(name='Hướng dẫn viên An', role='guide')
        guide = Guides.objects.create(user=guide_user, vendor=vendor)
        tour = Tours.objects.create(vendor=vendor, title='Sơn Trà', slug='departure-notice',
                                    price=50000, duration_hours=3)
        date = timezone.localdate() + timedelta(days=1)
        schedule = TourSchedules.objects.create(
            tour=tour, guide=guide, departure_date=date, start_time=time(7, 30),
            end_time=time(11, 30),
        )
        buyer = Users.objects.create(name='Buyer', role='customer')
        order = Orders.objects.create(customer=buyer, order_code='NOTICE', grand_total=50000,
                                      payment_status='paid')
        booking = OrderVendors.objects.create(order=order, vendor=vendor, subtotal=50000,
                                             status='confirmed')
        OrderItems.objects.create(order_vendor=booking, item_type='tour', tour=tour,
                                  tour_schedule=schedule, unit_price=50000, price_at_sale_time=50000)

        def messages():
            request = APIRequestFactory().get('/')
            force_authenticate(request, user=buyer)
            response = ScheduleChatView.as_view()(request, schedule_id=schedule.id)
            self.assertEqual(response.status_code, 200, response.data)
            return response.data['data']['messages']

        notice, = messages()
        self.assertTrue(notice['is_departure_notice'])
        self.assertEqual(notice['sender']['id'], guide_user.id)
        self.assertIn(f'07:30 ngày {date:%d/%m/%Y}', notice['content'])
        self.assertIn('11:30', notice['content'])
        self.assertEqual(messages(), [notice])

        schedule.start_time = time(8)
        schedule.save(update_fields=['start_time'])
        updated, original = messages()
        self.assertIn('08:00', updated['content'])
        self.assertEqual(original['id'], notice['id'])
        self.assertEqual(len(messages()), 2)

    def test_paid_bookers_share_their_exact_departure_and_refund_revokes_access(self):
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        tour = Tours.objects.create(vendor=vendor, title='Sơn Trà', slug='son-tra-chat',
                                    price=50000, duration_hours=3)
        today = timezone.localdate()
        first = TourSchedules.objects.create(tour=tour, departure_date=today)
        second = TourSchedules.objects.create(tour=tour, departure_date=today, start_time=time(12))

        def book(name, schedule, payment_status='paid'):
            buyer = Users.objects.create(name=name, role='customer')
            order = Orders.objects.create(customer=buyer, order_code=name, grand_total=50000,
                                          payment_status=payment_status)
            booking = OrderVendors.objects.create(order=order, vendor=vendor, subtotal=50000,
                                                 status='confirmed')
            OrderItems.objects.create(order_vendor=booking, item_type='tour', tour=tour,
                                      tour_schedule=schedule, unit_price=50000, price_at_sale_time=50000)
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
