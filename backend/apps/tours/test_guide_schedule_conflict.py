from datetime import date, time, timedelta
from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models.user_models import Users
from apps.tours.models.tour_models import AllowedRoutes, TourSchedules, Tours
from apps.tours.services.tour_service import TourService
from apps.tours.services.tour_validation import TourValidationError
from apps.vendors.models.vendor_models import Guides, Vendors


class GuideScheduleConflictTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.vendor_user = Users.objects.create(
            name='Vendor Owner',
            email='vendor@example.com',
            role='vendor_admin',
            status='active',
        )
        self.vendor = Vendors.objects.create(
            user=self.vendor_user,
            brand_name='Sơn Trà Eco',
            vendor_type='tour_operator',
            business_license_code='LIC-001',
            status='approved',
        )
        self.other_vendor_user = Users.objects.create(
            name='Other Vendor',
            email='other-vendor@example.com',
            role='vendor_admin',
            status='active',
        )
        self.other_vendor = Vendors.objects.create(
            user=self.other_vendor_user,
            brand_name='Other Co',
            vendor_type='tour_operator',
            business_license_code='LIC-002',
            status='approved',
        )

        self.guide1_user = Users.objects.create(
            name='Nguyễn Văn Hùng',
            email='hung@example.com',
            phone='0905111222',
            role='guide',
            status='active',
        )
        self.guide1 = Guides.objects.create(
            vendor=self.vendor,
            user=self.guide1_user,
            license_number='HDV-01',
            languages=['Tiếng Việt', 'English'],
            experience_years=4,
        )
        self.guide2_user = Users.objects.create(
            name='Trần Thị Mai',
            email='mai@example.com',
            phone='0905333444',
            role='guide',
            status='active',
        )
        self.guide2 = Guides.objects.create(
            vendor=self.vendor,
            user=self.guide2_user,
            license_number='HDV-02',
            languages=['Tiếng Việt'],
            experience_years=2,
        )

        self.allowed_route = AllowedRoutes.objects.create(
            code='TS',
            name='Tiên Sa - Đỉnh Bàn Cờ',
            difficulty_level='moderate',
            season_windows=[{'months': list(range(1, 13)), 'open': '05:00', 'close': '19:30'}],
        )
        self.tour_a = Tours.objects.create(
            vendor=self.vendor,
            tour_code='ST-SH-TS-S-001',
            allowed_route=self.allowed_route,
            title='Trekking Tiên Sa Buổi Sáng',
            slug='trekking-tien-sa-sang',
            price=Decimal('450000'),
            base_price=Decimal('450000'),
            floor_price=Decimal('170000'),
            duration_hours=Decimal('4.50'),
            status='published',
        )
        self.tour_b = Tours.objects.create(
            vendor=self.vendor,
            tour_code='ST-SH-TS-C-002',
            allowed_route=self.allowed_route,
            title='Trekking Đỉnh Bàn Cờ',
            slug='trekking-dinh-ban-co',
            price=Decimal('500000'),
            base_price=Decimal('500000'),
            floor_price=Decimal('170000'),
            duration_hours=Decimal('4.00'),
            status='published',
        )
        self.other_tour = Tours.objects.create(
            vendor=self.other_vendor,
            tour_code='ST-SH-TS-S-099',
            allowed_route=self.allowed_route,
            title='Tour Đơn Vị Khác',
            slug='tour-don-vi-khac',
            price=Decimal('450000'),
            base_price=Decimal('450000'),
            floor_price=Decimal('170000'),
            duration_hours=Decimal('4.00'),
            status='published',
        )
        self.future_date = timezone.localdate() + timedelta(days=3)
        self.morning_schedule = TourSchedules.objects.create(
            tour=self.tour_a,
            guide=self.guide1,
            schedule_code='ST-SH-TS-S-001-MORN',
            departure_date=self.future_date,
            start_time=time(6, 0),
            end_time=time(10, 30),
            max_capacity=15,
            booked_count=3,
            status='open',
        )

    def test_assign_overlapping_schedule_returns_409_and_allows_non_overlapping(self):
        self.client.force_authenticate(user=self.vendor_user)
        overlapping = TourSchedules.objects.create(
            tour=self.tour_b,
            guide=None,
            departure_date=self.future_date,
            start_time=time(7, 30),
            end_time=time(11, 30),
            max_capacity=15,
            status='open',
        )
        res = self.client.patch(
            f'/api/v1/tours/vendor/schedules/{overlapping.id}/guide/',
            {'guide_id': self.guide1.id},
            format='json',
        )
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data['code'], 'GUIDE_SCHEDULE_CONFLICT')
        self.assertIn('Nguyễn Văn Hùng', res.data['message'])
        overlapping.refresh_from_db()
        self.assertIsNone(overlapping.guide_id)

        # Same day, afternoon slot (non-overlapping) MUST succeed for guide1
        afternoon = TourSchedules.objects.create(
            tour=self.tour_b,
            guide=None,
            departure_date=self.future_date,
            start_time=time(13, 30),
            end_time=time(17, 30),
            max_capacity=15,
            status='open',
        )
        res_ok = self.client.patch(
            f'/api/v1/tours/vendor/schedules/{afternoon.id}/guide/',
            {'guide_id': self.guide1.id},
            format='json',
        )
        self.assertEqual(res_ok.status_code, 200)
        afternoon.refresh_from_db()
        self.assertEqual(afternoon.guide_id, self.guide1.id)

        # Back-to-back boundary (10:30 - 13:30) does NOT overlap 06:00-10:30 or 13:30-17:30
        midday = TourSchedules.objects.create(
            tour=self.tour_b,
            guide=None,
            departure_date=self.future_date,
            start_time=time(10, 30),
            end_time=time(13, 30),
            max_capacity=15,
            status='open',
        )
        res_boundary = self.client.patch(
            f'/api/v1/tours/vendor/schedules/{midday.id}/guide/',
            {'guide_id': self.guide1.id},
            format='json',
        )
        self.assertEqual(res_boundary.status_code, 200)

    def test_reassign_same_schedule_to_same_guide_does_not_self_conflict(self):
        self.client.force_authenticate(user=self.vendor_user)
        res = self.client.patch(
            f'/api/v1/tours/vendor/schedules/{self.morning_schedule.id}/guide/',
            {'guide_id': self.guide1.id},
            format='json',
        )
        self.assertEqual(res.status_code, 200)

    def test_cancelled_or_completed_schedules_do_not_block_guide(self):
        self.client.force_authenticate(user=self.vendor_user)
        self.morning_schedule.status = 'cancelled'
        self.morning_schedule.save(update_fields=['status'])

        same_slot = TourSchedules.objects.create(
            tour=self.tour_b,
            guide=None,
            departure_date=self.future_date,
            start_time=time(6, 0),
            end_time=time(10, 30),
            max_capacity=15,
            status='open',
        )
        res = self.client.patch(
            f'/api/v1/tours/vendor/schedules/{same_slot.id}/guide/',
            {'guide_id': self.guide1.id},
            format='json',
        )
        self.assertEqual(res.status_code, 200)

    def test_create_tour_schedule_rejects_overlapping_guide_and_allows_other_slot(self):
        self.client.force_authenticate(user=self.vendor_user)
        res_conflict = self.client.post(
            f'/api/v1/vendors/tours/{self.tour_b.id}/schedules/',
            {
                'departure_date': self.future_date.isoformat(),
                'time_slot': '07:30 - 11:30',
                'max_capacity': 12,
                'price': 450000,
                'guide_id': self.guide1.id,
            },
            format='json',
        )
        self.assertEqual(res_conflict.status_code, 409)
        self.assertEqual(res_conflict.data['code'], 'GUIDE_SCHEDULE_CONFLICT')

        res_ok = self.client.post(
            f'/api/v1/vendors/tours/{self.tour_b.id}/schedules/',
            {
                'departure_date': self.future_date.isoformat(),
                'time_slot': '13:30 - 17:30',
                'max_capacity': 12,
                'price': 450000,
                'guide_id': self.guide1.id,
            },
            format='json',
        )
        self.assertEqual(res_ok.status_code, 201)
        self.assertEqual(res_ok.data['data']['guide_id'], self.guide1.id)

    def test_create_vendor_tour_initial_schedule_rolls_back_on_guide_conflict(self):
        before_count = Tours.objects.count()
        with self.assertRaises(TourValidationError) as ctx:
            TourService.create_vendor_tour(
                self.vendor.id,
                {
                    'title': 'Tour Mới Trùng Lịch HDV',
                    'price': 230000,
                    'base_price': 230000,
                    'floor_price': 170000,
                    'min_pax': 6,
                    'max_pax': 15,
                    'max_capacity': 15,
                    'tour_type': 'shared',
                    'route_code': 'TS',
                    'difficulty_level': 'moderate',
                    'duration_hours': 4.5,
                    'initial_schedule': {
                        'departure_date': self.future_date.isoformat(),
                        'time_slot': '06:00 - 10:30',
                        'guide_id': self.guide1.id,
                    },
                },
            )
        self.assertEqual(ctx.exception.code, 'GUIDE_SCHEDULE_CONFLICT')
        self.assertEqual(Tours.objects.count(), before_count)

    def test_vendor_guide_schedules_endpoint_scopes_and_filters(self):
        other_guide_user = Users.objects.create(
            name='Other Guide',
            email='other-guide@example.com',
            role='guide',
            status='active',
        )
        other_guide = Guides.objects.create(vendor=self.other_vendor, user=other_guide_user)
        TourSchedules.objects.create(
            tour=self.other_tour,
            guide=other_guide,
            departure_date=self.future_date,
            start_time=time(6, 0),
            end_time=time(10, 30),
            max_capacity=10,
            status='open',
        )
        afternoon = TourSchedules.objects.create(
            tour=self.tour_b,
            guide=self.guide2,
            departure_date=self.future_date + timedelta(days=1),
            start_time=time(13, 30),
            end_time=time(17, 30),
            max_capacity=12,
            status='open',
        )

        self.client.force_authenticate(user=self.vendor_user)
        res = self.client.get('/api/v1/vendors/guides/schedules/')
        self.assertEqual(res.status_code, 200)
        payload = res.data['data']
        self.assertEqual({g['id'] for g in payload['guides']}, {self.guide1.id, self.guide2.id})
        self.assertEqual({s['id'] for s in payload['schedules']}, {self.morning_schedule.id, afternoon.id})

        res_filtered = self.client.get(
            f'/api/v1/vendors/guides/schedules/?guide_id={self.guide1.id}&date={self.future_date.isoformat()}'
        )
        self.assertEqual(res_filtered.status_code, 200)
        self.assertEqual([s['id'] for s in res_filtered.data['data']['schedules']], [self.morning_schedule.id])

    def test_guide_schedule_list_returns_assigned_and_optional_history(self):
        completed = TourSchedules.objects.create(
            tour=self.tour_b,
            guide=self.guide1,
            schedule_code='ST-SH-TS-C-002-HIST',
            departure_date=timezone.localdate() - timedelta(days=2),
            start_time=time(6, 0),
            end_time=time(10, 30),
            max_capacity=12,
            status='completed',
        )
        self.client.force_authenticate(user=self.guide1_user)
        res_default = self.client.get('/api/v1/tours/guide/schedules/')
        self.assertEqual(res_default.status_code, 200)
        self.assertEqual([s['id'] for s in res_default.data['data']], [self.morning_schedule.id])
        self.assertEqual(res_default.data['data'][0]['time_slot'], '06:00 - 10:30')
        self.assertEqual(res_default.data['data'][0]['vendor_name'], 'Sơn Trà Eco')

        res_hist = self.client.get('/api/v1/tours/guide/schedules/?include_history=1')
        self.assertEqual(res_hist.status_code, 200)
        self.assertEqual({s['id'] for s in res_hist.data['data']}, {self.morning_schedule.id, completed.id})
