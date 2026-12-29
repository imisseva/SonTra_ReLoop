from contextlib import ExitStack, nullcontext
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models.challenge_models import ChallengeAttempts, ChallengeCheckpoints
from .views.challenge_views import MissionCompleteView, MissionReviewView


class MissionCompletionTests(SimpleTestCase):
    def test_checkpoint_model_uses_database_composite_key(self):
        self.assertEqual(ChallengeCheckpoints._meta.pk.field_names,
                         ('challenge_id', 'checkpoint_id'))
        sql = str(ChallengeCheckpoints.objects.all().query)
        self.assertNotIn('"challenge_checkpoints"."id"', sql)

    def _complete(self, completed=False):
        user = Mock(id=7, is_authenticated=True, total_eco_points=620)
        challenge = SimpleNamespace(
            id=3, title='Observation', reward_points=90, mission_type='observation',
            tour_id=None, vendor=None, badge_name='Green', badge_description='',
            description='Observe', banner_url='', badge_icon_url='',
        )
        attempt = Mock(status='completed' if completed else 'in_progress')
        request = APIRequestFactory().post('/', {'note': 'Experience'}, format='json')
        force_authenticate(request, user=user)
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            challenges = stack.enter_context(patch(module + 'Challenges'))
            users = stack.enter_context(patch(module + 'Users'))
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            checkpoints = stack.enter_context(patch(module + 'ChallengeCheckpoints'))
            ledger = stack.enter_context(patch(module + 'PointsLedger'))
            stack.enter_context(patch(module + 'Badges'))
            stack.enter_context(patch(module + 'CertificateService.issue_for_attempt', return_value=None))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            stack.enter_context(patch(module + 'transaction.set_rollback'))
            challenges.objects.get.return_value = challenge
            users.objects.select_for_update.return_value.get.return_value = user
            attempts.objects.filter.return_value.exists.side_effect = [completed, False]
            attempts.objects.get_or_create.return_value = (attempt, False)
            checkpoints.objects.filter.return_value.select_related.return_value.order_by.return_value.first.return_value = None
            response = MissionCompleteView.as_view()(request, pk=3)
        return response, ledger, user

    def test_completion_records_reward_and_evidence_snapshot(self):
        response, ledger, user = self._complete()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['new_total_points'], 620)
        self.assertEqual(ledger.objects.create.call_args.kwargs['points_change'], 90)
        self.assertEqual(ledger.objects.create.call_args.kwargs['rate_snapshot']['evidence']['note'], 'Experience')
        user.refresh_from_db.assert_called_once()

    def test_duplicate_does_not_award_points_again(self):
        response, ledger, _ = self._complete(completed=True)
        self.assertEqual(response.status_code, 400)
        ledger.objects.create.assert_not_called()

    def test_blocks_duplicate_completion_across_different_bookings(self):
        user = Mock(id=7, is_authenticated=True, total_eco_points=620)
        challenge = SimpleNamespace(
            id=3, title='GPS Trek', reward_points=90, mission_type='checkin_gps',
            tour_id=12, vendor=None, badge_name='Green', badge_description='',
            description='Trek', banner_url='', badge_icon_url='',
        )
        request = APIRequestFactory().post('/', {'order_vendor_id': 888}, format='json')
        force_authenticate(request, user=user)
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            challenges = stack.enter_context(patch(module + 'Challenges'))
            users = stack.enter_context(patch(module + 'Users'))
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            ledger = stack.enter_context(patch(module + 'PointsLedger'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            set_rollback = stack.enter_context(patch(module + 'transaction.set_rollback'))
            challenges.objects.get.return_value = challenge
            users.objects.select_for_update.return_value.get.return_value = user
            attempts.objects.filter.return_value.exists.return_value = True

            response = MissionCompleteView.as_view()(request, pk=3)

        self.assertEqual(response.status_code, 400)
        set_rollback.assert_called_once_with(True)
        attempts.objects.get_or_create.assert_not_called()
        ledger.objects.create.assert_not_called()

    def test_incomplete_checkin_gps_rolls_back_and_does_not_create_records(self):
        user = Mock(id=7, is_authenticated=True, total_eco_points=100)
        challenge = SimpleNamespace(
            id=3, title='GPS Trek', reward_points=90, mission_type='checkin_gps',
            tour_id=12, vendor=None, badge_name='Green', badge_description='',
            description='Trek', banner_url='', badge_icon_url='',
        )
        attempt = Mock(status='in_progress', order_vendor_id=55)
        request = APIRequestFactory().post('/', {'order_vendor_id': 55}, format='json')
        force_authenticate(request, user=user)
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            challenges = stack.enter_context(patch(module + 'Challenges'))
            users = stack.enter_context(patch(module + 'Users'))
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            order_vendors = stack.enter_context(patch(module + 'OrderVendors'))
            order_items = stack.enter_context(patch(module + 'OrderItems'))
            checkpoints = stack.enter_context(patch(module + 'ChallengeCheckpoints'))
            checkin_logs = stack.enter_context(patch(module + 'CheckinLogs'))
            trash_subs = stack.enter_context(patch(module + 'EcoTrashSubmissions'))
            ledger = stack.enter_context(patch(module + 'PointsLedger'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            set_rollback = stack.enter_context(patch(module + 'transaction.set_rollback'))

            challenges.objects.get.return_value = challenge
            users.objects.select_for_update.return_value.get.return_value = user
            attempts.objects.filter.return_value.exists.side_effect = [False, False]
            order_vendors.objects.filter.return_value.first.return_value = SimpleNamespace(id=55)
            order_items.objects.filter.return_value.exists.return_value = True
            attempts.objects.get_or_create.return_value = (attempt, True)
            checkpoints.objects.filter.return_value.select_related.return_value.order_by.return_value.first.return_value = None
            checkpoints.objects.filter.return_value.count.return_value = 2
            checkin_logs.objects.filter.return_value.count.return_value = 0

            response = MissionCompleteView.as_view()(request, pk=3)

        self.assertEqual(response.status_code, 400)
        set_rollback.assert_called_once_with(True)
        trash_subs.objects.create.assert_not_called()
        ledger.objects.create.assert_not_called()

    def test_gps_saves_each_checkpoint_before_awarding_points_once(self):
        user = Mock(id=7, is_authenticated=True, total_eco_points=100)
        challenge = SimpleNamespace(
            id=3, title='GPS Trek', reward_points=90, mission_type='checkin_gps', tour_id=12,
            vendor=None, badge_name='Green', badge_description='', badge_icon_url='',
            description='Trek', banner_url='',
        )
        attempt = Mock(status='in_progress', order_vendor_id=55)
        checkpoints = [
            SimpleNamespace(id=1, name='Trạm 1', latitude=16.1, longitude=108.2,
                            radius_tolerance_m=30, require_photo=False),
            SimpleNamespace(id=2, name='Trạm 2', latitude=16.2, longitude=108.2,
                            radius_tolerance_m=30, require_photo=False),
        ]
        approved = set()

        def save_checkin(*, challenge_attempt, checkpoint, defaults):
            approved.add(checkpoint.id)
            return SimpleNamespace(photo_url=None), True

        module = 'apps.challenging.views.challenge_views.'
        factory = APIRequestFactory()

        def submit(**data):
            request = factory.post('/', {'order_vendor_id': 55, 'latitude': 16.1, 'longitude': 108.2,
                                         'gps_accuracy_m': 10, **data}, format='json')
            force_authenticate(request, user=user)
            return MissionCompleteView.as_view()(request, pk=3)

        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            stack.enter_context(patch(module + 'transaction.set_rollback'))
            stack.enter_context(patch(module + 'Challenges')).objects.get.return_value = challenge
            stack.enter_context(patch(module + 'Users')).objects.select_for_update.return_value.get.return_value = user
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts')).objects
            attempts.filter.return_value.exists.side_effect = lambda: attempt.status == 'completed'
            attempts.get_or_create.return_value = (attempt, False)
            stack.enter_context(patch(module + 'OrderVendors')).objects.filter.return_value.first.return_value = SimpleNamespace(id=55)
            stack.enter_context(patch(module + 'OrderItems')).objects.filter.return_value.exists.return_value = True
            links = stack.enter_context(patch(module + 'ChallengeCheckpoints')).objects
            links.filter.return_value.select_related.return_value.order_by.return_value = [
                SimpleNamespace(checkpoint_id=checkpoint.id, checkpoint=checkpoint) for checkpoint in checkpoints
            ]
            checkins = stack.enter_context(patch(module + 'CheckinLogs')).objects
            checkins.filter.return_value.values_list.side_effect = lambda *args, **kwargs: list(approved)
            checkins.get_or_create.side_effect = save_checkin
            ledger = stack.enter_context(patch(module + 'PointsLedger')).objects
            stack.enter_context(patch(module + 'Badges'))
            stack.enter_context(patch(module + 'CertificateService.issue_for_attempt', return_value=None))

            for invalid in ({'is_mock_location': True}, {'gps_accuracy_m': 80}, {'latitude': 16.0},
                            {'checkpoint_id': 999}, {'latitude': 'NaN'}):
                with self.subTest(invalid=invalid):
                    self.assertEqual(submit(**invalid).status_code, 400)
            checkins.get_or_create.assert_not_called()
            checkpoints[0].require_photo = True
            self.assertEqual(submit().status_code, 400)
            checkpoints[0].require_photo = False

            first = submit()
            self.assertEqual(first.status_code, 202)
            self.assertEqual(first.data['task']['progress'], 50)
            self.assertEqual(approved, {1})
            ledger.create.assert_not_called()

            second = submit(latitude=16.2)
            self.assertEqual(second.status_code, 200)
            self.assertEqual(approved, {1, 2})
            self.assertEqual(submit(latitude=16.2).status_code, 400)
            ledger.create.assert_called_once()

    def test_mission_review_returns_404_on_missing_attempt(self):
        staff = SimpleNamespace(id=1, role='staff', is_authenticated=True)
        request = APIRequestFactory().post('/', {'decision': 'approved'}, format='json')
        force_authenticate(request, user=staff)
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            attempts.DoesNotExist = ChallengeAttempts.DoesNotExist
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            attempts.objects.select_for_update.return_value.select_related.return_value.get.side_effect = (
                ChallengeAttempts.DoesNotExist()
            )

            response = MissionReviewView.as_view()(request, pk=9999)

        self.assertEqual(response.status_code, 404)

    def test_non_numeric_order_vendor_id_returns_400_instead_of_500(self):
        user = Mock(id=7, is_authenticated=True, total_eco_points=100)
        challenge = SimpleNamespace(
            id=3, title='GPS Trek', reward_points=90, mission_type='checkin_gps',
            tour_id=12, vendor=None,
        )
        request = APIRequestFactory().post('/', {'order_vendor_id': 'invalid-id'}, format='json')
        force_authenticate(request, user=user)
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            challenges = stack.enter_context(patch(module + 'Challenges'))
            users = stack.enter_context(patch(module + 'Users'))
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            set_rollback = stack.enter_context(patch(module + 'transaction.set_rollback'))
            challenges.objects.get.return_value = challenge
            users.objects.select_for_update.return_value.get.return_value = user
            attempts.objects.filter.return_value.exists.return_value = False

            response = MissionCompleteView.as_view()(request, pk=3)

        self.assertEqual(response.status_code, 400)
        set_rollback.assert_called_once_with(True)

    def test_eco_action_proof_creates_pending_submission_and_returns_202(self):
        from decimal import Decimal
        from django.core.files.uploadedfile import SimpleUploadedFile

        user = Mock(id=7, is_authenticated=True, total_eco_points=100)
        challenge = SimpleNamespace(
            id=6, title='Thu gom rác nhựa', reward_points=100, mission_type='eco_action',
            eco_activity_type='trash_pickup', tour_id=None, vendor=None, badge_name='Green',
            badge_description='', description='', banner_url='', badge_icon_url='',
        )
        attempt = Mock(id=21, status='in_progress', started_at=None, order_vendor_id=None)
        proof = SimpleUploadedFile('proof.png', b'fake', content_type='image/png')
        request = APIRequestFactory().post('/', {'proof_file': proof, 'note': 'Cleaned'}, format='multipart')
        force_authenticate(request, user=user)
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            challenges = stack.enter_context(patch(module + 'Challenges'))
            users = stack.enter_context(patch(module + 'Users'))
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            trash_subs = stack.enter_context(patch(module + 'EcoTrashSubmissions'))
            storage = stack.enter_context(patch(module + 'default_storage'))
            stack.enter_context(patch('common.supabase_storage.upload_public_image', return_value=(None, None)))
            stack.enter_context(patch('common.image_utils.sanitize_uploaded_image', return_value=(proof, '.jpg', 'image/jpeg')))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            challenges.objects.get.return_value = challenge
            users.objects.select_for_update.return_value.get.return_value = user
            users.objects.filter.return_value.first.return_value = user
            attempts.objects.filter.return_value.exists.side_effect = [False, False]
            attempts.objects.get_or_create.return_value = (attempt, True)
            storage.save.return_value = 'mission-proofs/7/abc.jpg'
            storage.url.return_value = '/media/mission-proofs/7/abc.jpg'

            response = MissionCompleteView.as_view()(request, pk=6)

        self.assertEqual(response.status_code, 202)
        self.assertEqual(attempt.status, 'pending_review')
        self.assertEqual(trash_subs.objects.create.call_args.kwargs['status'], 'pending')
        self.assertEqual(trash_subs.objects.create.call_args.kwargs['total_weight_kg'], Decimal('0'))
        self.assertEqual(trash_subs.objects.create.call_args.kwargs['activity_type'], 'trash_pickup')

    def test_eco_action_proof_uses_supabase_url_when_configured(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        user = Mock(id=7, is_authenticated=True, total_eco_points=100)
        challenge = SimpleNamespace(
            id=6, title='Thu gom rác nhựa', reward_points=100, mission_type='eco_action',
            eco_activity_type='trash_pickup', tour_id=None, vendor=None, badge_name='Green',
            badge_description='', description='', banner_url='', badge_icon_url='',
        )
        attempt = Mock(id=21, status='in_progress', started_at=None, order_vendor_id=None)
        proof = SimpleUploadedFile('proof.png', b'fake', content_type='image/png')
        request = APIRequestFactory().post('/', {'proof_file': proof, 'note': 'Cleaned'}, format='multipart')
        force_authenticate(request, user=user)
        module = 'apps.challenging.views.challenge_views.'
        public_url = 'https://proj.supabase.co/storage/v1/object/public/community-images/mission-proofs/7/abc.jpg'
        with ExitStack() as stack:
            challenges = stack.enter_context(patch(module + 'Challenges'))
            users = stack.enter_context(patch(module + 'Users'))
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            trash_subs = stack.enter_context(patch(module + 'EcoTrashSubmissions'))
            storage = stack.enter_context(patch(module + 'default_storage'))
            stack.enter_context(patch('common.supabase_storage.upload_public_image', return_value=(public_url, None)))
            stack.enter_context(patch('common.image_utils.sanitize_uploaded_image', return_value=(proof, '.jpg', 'image/jpeg')))
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            challenges.objects.get.return_value = challenge
            users.objects.select_for_update.return_value.get.return_value = user
            users.objects.filter.return_value.first.return_value = user
            attempts.objects.filter.return_value.exists.side_effect = [False, False]
            attempts.objects.get_or_create.return_value = (attempt, True)

            response = MissionCompleteView.as_view()(request, pk=6)

        self.assertEqual(response.status_code, 202)
        storage.save.assert_not_called()
        self.assertEqual(trash_subs.objects.create.call_args.kwargs['evidence_photo_url'], public_url)

    def test_review_queue_resolves_relative_media_evidence_url(self):
        from .views.challenge_views import MissionReviewQueueView

        staff = SimpleNamespace(id=1, role='admin', is_authenticated=True)
        request = APIRequestFactory().get('/api/v1/challenging/missions/review-queue/')
        force_authenticate(request, user=staff)
        attempt = SimpleNamespace(
            id=11,
            challenge_id=6,
            challenge=SimpleNamespace(title='Thu gom rác nhựa'),
            customer_id=35,
            customer=SimpleNamespace(name='Ess Ch', email='ess@test.vn'),
            status='pending_review',
            updated_at=None,
            trash_submissions=SimpleNamespace(
                all=lambda: [
                    SimpleNamespace(id=1, evidence_photo_url='/media/mission-proofs/35/old.jpg'),
                    SimpleNamespace(id=2, evidence_photo_url='/media/mission-proofs/35/new.jpg'),
                ]
            ),
        )
        qs = Mock()
        qs.select_related.return_value.prefetch_related.return_value.order_by.return_value = [attempt]
        module = 'apps.challenging.views.challenge_views.'
        with ExitStack() as stack:
            attempts = stack.enter_context(patch(module + 'ChallengeAttempts'))
            attempts.objects.filter.return_value = qs
            resp = MissionReviewQueueView.as_view()(request)

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['count'], 1)
        self.assertEqual(
            resp.data['results'][0]['evidence'],
            'http://testserver/media/mission-proofs/35/new.jpg',
        )


class AdminMissionManagementTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()

    def test_non_bql_cannot_list_or_create_missions(self):
        from .views.admin_mission_views import AdminMissionListCreateView

        for role in (None, 'customer', 'vendor_admin'):
            with self.subTest(role=role):
                req = self.factory.post('/api/v1/challenging/missions/admin/', {'title': 'Test'}, format='json')
                if role:
                    force_authenticate(req, user=SimpleNamespace(id=5, role=role, is_authenticated=True))
                resp = AdminMissionListCreateView.as_view()(req)
                self.assertIn(resp.status_code, (401, 403))

    def test_admin_creates_eco_action_mission_auto_approved(self):
        from .views.admin_mission_views import AdminMissionListCreateView

        admin_user = SimpleNamespace(id=1, role='system_admin', is_authenticated=True)
        req = self.factory.post(
            '/api/v1/challenging/missions/admin/',
            {
                'title': 'Thu gom rác bãi Bụt',
                'description': 'Nhặt rác nhựa và chụp ảnh minh chứng.',
                'reward_points': 120,
                'mission_type': 'eco_action',
                'eco_activity_type': 'trash_pickup',
                'target_weight_kg': '2.5',
                'badge_name': 'Chiến binh Bãi Bụt',
            },
            format='json',
        )
        force_authenticate(req, user=admin_user)

        created_obj = SimpleNamespace(
            id=15,
            title='Thu gom rác bãi Bụt',
            description='Nhặt rác nhựa và chụp ảnh minh chứng.',
            banner_url='',
            reward_points=120,
            is_active=True,
            mission_type='eco_action',
            scope='open',
            eco_activity_type='trash_pickup',
            target_weight_kg=2.5,
            time_limit_minutes=None,
            badge_name='Chiến binh Bãi Bụt',
            badge_icon_url='',
            badge_description='',
            tour_id=None,
            tour=None,
            vendor_id=None,
            vendor=None,
            approval_status='approved',
            valid_from=None,
            valid_to=None,
            created_at=None,
        )

        module = 'apps.challenging.services.admin_mission_service.'
        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            challenges_cls = stack.enter_context(patch(module + 'Challenges'))
            challenges_cls.objects.create.return_value = created_obj

            resp = AdminMissionListCreateView.as_view()(req)

        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data['data']['id'], 15)
        self.assertEqual(resp.data['data']['approval_status'], 'approved')
        self.assertEqual(challenges_cls.objects.create.call_args.kwargs['approval_status'], 'approved')
        self.assertEqual(challenges_cls.objects.create.call_args.kwargs['scope'], 'open')

    def test_admin_toggles_and_soft_deletes_mission(self):
        from .views.admin_mission_views import AdminMissionDetailView

        admin_user = SimpleNamespace(id=1, role='staff', is_authenticated=True)
        challenge = SimpleNamespace(
            id=15,
            title='Thu gom rác',
            description='',
            banner_url='',
            reward_points=100,
            is_active=True,
            mission_type='eco_action',
            scope='open',
            eco_activity_type='trash_pickup',
            target_weight_kg=None,
            time_limit_minutes=None,
            badge_name='Huy hiệu Xanh',
            badge_icon_url='',
            badge_description='',
            tour_id=None,
            tour=None,
            vendor_id=None,
            vendor=None,
            approval_status='approved',
            valid_from=None,
            valid_to=None,
            deleted_at=None,
            created_at=None,
        )
        challenge.save = Mock()

        module = 'apps.challenging.services.admin_mission_service.'
        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            challenges_cls = stack.enter_context(patch(module + 'Challenges'))
            challenges_cls.objects.filter.return_value.select_related.return_value.first.return_value = challenge
            challenges_cls.objects.filter.return_value.first.return_value = challenge

            patch_req = self.factory.patch('/api/v1/challenging/missions/admin/15/', {'is_active': False}, format='json')
            force_authenticate(patch_req, user=admin_user)
            patch_resp = AdminMissionDetailView.as_view()(patch_req, pk=15)
            self.assertEqual(patch_resp.status_code, 200)
            self.assertFalse(challenge.is_active)

            del_req = self.factory.delete('/api/v1/challenging/missions/admin/15/')
            force_authenticate(del_req, user=admin_user)
            del_resp = AdminMissionDetailView.as_view()(del_req, pk=15)
            self.assertEqual(del_resp.status_code, 200)
            self.assertIsNotNone(challenge.deleted_at)

    def test_tours_routes_queryset_uses_valid_relation_names(self):
        from apps.tours.models import Tours

        sql = str(
            Tours.objects.filter(deleted_at__isnull=True, status='published')
            .select_related('vendor', 'routes')
            .prefetch_related('routes__checkpoints')
            .query
        )
        self.assertIn('"routes"', sql)

    def test_checkin_gps_clears_target_weight_kg(self):
        from .views.admin_mission_views import AdminMissionListCreateView

        admin_user = SimpleNamespace(id=1, role='system_admin', is_authenticated=True)
        tour = SimpleNamespace(id=6, title='Đỉnh Bàn Cờ', vendor=SimpleNamespace(id=5, brand_name='Son Tra Eco'))
        req = self.factory.post(
            '/api/v1/challenging/missions/admin/',
            {
                'title': 'Check-in Trạm 2',
                'mission_type': 'checkin_gps',
                'tour_id': 6,
                'reward_points': 100,
                'target_weight_kg': 2,
                'checkpoint_ids': [8],
            },
            format='json',
        )
        force_authenticate(req, user=admin_user)

        created_obj = SimpleNamespace(
            id=16,
            title='Check-in Trạm 2',
            description='',
            banner_url='',
            reward_points=100,
            is_active=True,
            mission_type='checkin_gps',
            scope='tour',
            eco_activity_type=None,
            target_weight_kg=None,
            time_limit_minutes=None,
            badge_name='Check-in Trạm 2',
            badge_icon_url='',
            badge_description='',
            tour_id=6,
            tour=tour,
            vendor_id=5,
            vendor=tour.vendor,
            approval_status='approved',
            valid_from=None,
            valid_to=None,
            created_at=None,
        )

        module = 'apps.challenging.services.admin_mission_service.'
        with ExitStack() as stack:
            stack.enter_context(patch(module + 'transaction.atomic', side_effect=nullcontext))
            tours_cls = stack.enter_context(patch(module + 'Tours'))
            challenges_cls = stack.enter_context(patch(module + 'Challenges'))
            checkpoints_cls = stack.enter_context(patch(module + 'Checkpoints'))
            links_cls = stack.enter_context(patch(module + 'ChallengeCheckpoints'))
            tours_cls.objects.select_related.return_value.filter.return_value.first.return_value = tour
            challenges_cls.objects.create.return_value = created_obj
            checkpoints_cls.objects.filter.return_value.values_list.return_value = [8]

            resp = AdminMissionListCreateView.as_view()(req)

        self.assertEqual(resp.status_code, 201)
        self.assertIsNone(challenges_cls.objects.create.call_args.kwargs['target_weight_kg'])
        links_cls.objects.create.assert_called_once_with(
            challenge=created_obj, checkpoint_id=8, order_index=1, is_required=True,
        )


class StationWeighInDbTests(TestCase):
    def test_station_weigh_in_context_and_submit_awards_points_badge_certificate_once(self):
        from decimal import Decimal
        from django.utils import timezone
        from apps.accounts.models import Users
        from apps.accounts.services.staff_service import StaffService
        from apps.vendors.models import Vendors
        from apps.tours.models import Tours
        from apps.orders.models import Orders, OrderVendors, OrderItems
        from apps.gamification.models.gamification_models import Badges, Certificates, EcoTrashSubmissions, PointsLedger
        from .models.challenge_models import ChallengeAttempts, Challenges
        from .views.challenge_views import StationWeighInContextView, StationWeighInSubmitView

        admin = Users.objects.create(name='Admin Station', email='admin-st@test.vn', role='system_admin', status='active')
        station_staff = StaffService.create_staff({
            'employee_code': 'ST-WEIGH-1',
            'name': 'Staff Can Rac',
            'email': 'staff-weigh@test.vn',
            'phone': '0903333333',
            'department': 'Đội kiểm lâm Sơn Trà',
            'position': 'Nhân viên trạm cân rác',
            'password': 'StrongPassword@123',
            'permissions': ['scan_waste', 'view_incidents'],
        }, creator_user=admin)
        collab_staff = StaffService.create_staff({
            'employee_code': 'CTV-WEIGH-1',
            'name': 'CTV',
            'email': 'ctv-weigh@test.vn',
            'phone': '0904444444',
            'department': 'Tổ truyền thông & Vận hành',
            'position': 'Cộng tác viên',
            'password': 'StrongPassword@123',
            'permissions': ['moderate_posts', 'manage_flash_sales'],
        }, creator_user=admin)

        customer = Users.objects.create(name='Du Khach A', email='khach-weigh@test.vn', role='customer', status='active')
        vendor_user = Users.objects.create(name='Vendor User', email='vendor-weigh@test.vn', role='vendor_admin', status='active')
        vendor = Vendors.objects.create(user=vendor_user, brand_name='Son Tra Eco', status='approved')
        tour = Tours.objects.create(vendor=vendor, title='Trekking Đỉnh Bàn Cờ', slug='trekking-ban-co-weigh', price=350000, duration_hours=3, status='published')

        order = Orders.objects.create(customer=customer, order_code='ORD-WEIGH-01', grand_total=Decimal('350000'), payment_status='paid')
        ov = OrderVendors.objects.create(order=order, vendor=vendor, subtotal=Decimal('350000'), status='confirmed')
        OrderItems.objects.create(order_vendor=ov, item_type='tour', tour=tour, quantity=1, unit_price=Decimal('350000'), price_at_sale_time=Decimal('350000'))

        mission = Challenges.objects.create(
            tour=tour,
            vendor=vendor,
            title='Nhặt rác tuyến Đỉnh Bàn Cờ',
            badge_name='Chiến binh Sơn Trà',
            badge_icon_url='',
            reward_points=150,
            is_active=True,
            mission_type='eco_action',
            scope='tour',
            eco_activity_type='trash_pickup',
            target_weight_kg=Decimal('1.00'),
            approval_status='approved',
        )

        factory = APIRequestFactory()

        # Collaborator without scan_waste is blocked
        ctv_req = factory.get('/api/v1/challenging/missions/station-context/')
        force_authenticate(ctv_req, user=collab_staff.user)
        self.assertEqual(StationWeighInContextView.as_view()(ctv_req).status_code, 403)

        # Station staff loads context
        ctx_req = factory.get('/api/v1/challenging/missions/station-context/')
        force_authenticate(ctx_req, user=station_staff.user)
        ctx_resp = StationWeighInContextView.as_view()(ctx_req)
        self.assertEqual(ctx_resp.status_code, 200)
        tours_data = ctx_resp.data['data']['tours']
        self.assertEqual(len(tours_data), 1)
        self.assertEqual(tours_data[0]['participants'][0]['customer_id'], customer.id)
        self.assertEqual(tours_data[0]['trash_missions'][0]['id'], mission.id)

        # Below target_weight_kg fails cleanly
        low_req = factory.post('/api/v1/challenging/missions/station-weigh-in/', {
            'tour_id': tour.id,
            'customer_id': customer.id,
            'order_vendor_id': ov.id,
            'challenge_id': mission.id,
            'weight_kg': 0.4,
        }, format='json')
        force_authenticate(low_req, user=station_staff.user)
        self.assertEqual(StationWeighInSubmitView.as_view()(low_req).status_code, 400)

        # Valid weigh-in completes mission, creates submission, points, badge, certificate
        ok_req = factory.post('/api/v1/challenging/missions/station-weigh-in/', {
            'tour_id': tour.id,
            'customer_id': customer.id,
            'order_vendor_id': ov.id,
            'challenge_id': mission.id,
            'weight_kg': 1.5,
            'note': 'Rác nhựa tại trạm',
        }, format='json')
        force_authenticate(ok_req, user=station_staff.user)
        ok_resp = StationWeighInSubmitView.as_view()(ok_req)
        self.assertEqual(ok_resp.status_code, 200)
        self.assertEqual(ok_resp.data['points_awarded'], 150)
        self.assertEqual(ok_resp.data['badge_name'], 'Chiến binh Sơn Trà')
        self.assertTrue(ok_resp.data['certificate_code'])

        self.assertEqual(ChallengeAttempts.objects.filter(customer=customer, challenge=mission, status='completed').count(), 1)
        sub = EcoTrashSubmissions.objects.get(customer=customer, status='approved')
        self.assertEqual(sub.total_weight_kg, Decimal('1.50'))
        self.assertEqual(sub.staff_id, station_staff.user_id)
        ledger_row = PointsLedger.objects.get(user=customer)
        self.assertIsNotNone(ledger_row.challenge_attempt_id)
        self.assertIsNone(ledger_row.eco_trash_submission_id)
        self.assertEqual(Badges.objects.filter(customer=customer, challenge=mission).count(), 1)
        self.assertEqual(Certificates.objects.filter(customer=customer).count(), 1)

        # Duplicate weigh-in for same completed mission is rejected
        dup_req = factory.post('/api/v1/challenging/missions/station-weigh-in/', {
            'tour_id': tour.id,
            'customer_id': customer.id,
            'order_vendor_id': ov.id,
            'challenge_id': mission.id,
            'weight_kg': 2.0,
        }, format='json')
        force_authenticate(dup_req, user=station_staff.user)
        self.assertEqual(StationWeighInSubmitView.as_view()(dup_req).status_code, 400)
