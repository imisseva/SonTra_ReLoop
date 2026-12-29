from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.db import transaction
from django.db.models import Q, Sum
from django.core.files.storage import default_storage
from decimal import Decimal, InvalidOperation
from datetime import timedelta
from math import asin, cos, radians, sin, sqrt
import os
import uuid
from collections import defaultdict

from apps.accounts.models.user_models import Users
from apps.orders.models.order_models import OrderVendors, OrderItems
from apps.gamification.models.gamification_models import Badges
from apps.gamification.models.gamification_models import EcoTrashSubmissions, PointsLedger
from apps.gamification.services.certificate_service import CertificateService
from ..models.challenge_models import Challenges, ChallengeAttempts, ChallengeCheckpoints, CheckinLogs


def _distance_metres(lat1, lng1, lat2, lng2):
    """Return the great-circle distance between two GPS positions."""
    lat1, lng1, lat2, lng2 = map(radians, map(float, (lat1, lng1, lat2, lng2)))
    dlat, dlng = lat2 - lat1, lng2 - lng1
    value = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlng / 2) ** 2
    return 6371000 * 2 * asin(sqrt(min(1.0, value)))


def _record_gps_checkpoint(challenge, attempt, data, *, has_photo):
    try:
        lat, lng, accuracy = (Decimal(str(data.get(key))) for key in (
            'latitude', 'longitude', 'gps_accuracy_m',
        ))
        if not all(number.is_finite() for number in (lat, lng, accuracy)):
            raise ValueError
        if not (-90 <= lat <= 90 and -180 <= lng <= 180 and accuracy >= 0):
            raise ValueError
    except (InvalidOperation, ValueError):
        raise ValueError('Cần tọa độ GPS và sai số vị trí hợp lệ.') from None

    if str(data.get('is_mock_location', '')).lower() in ('true', '1'):
        raise ValueError('Vị trí giả lập không thể dùng để check-in.')
    if accuracy <= 0:
        raise ValueError('GPS chưa đủ chính xác. Hãy cập nhật vị trí và thử lại.')
    if data.get('captured_at'):
        now = timezone.now()
        try:
            captured = parse_datetime(str(data['captured_at']))
        except ValueError:
            captured = None
        if (captured is None or timezone.is_naive(captured)
                or not now - timedelta(minutes=2) <= captured <= now + timedelta(seconds=30)):
            raise ValueError('Vị trí GPS đã cũ hoặc không hợp lệ. Hãy cập nhật vị trí.')

    checkpoints = {
        link.checkpoint_id: link.checkpoint for link in ChallengeCheckpoints.objects.filter(
            challenge=challenge, is_required=True, checkpoint__route__tour_id=challenge.tour_id,
        ).select_related('checkpoint').order_by('order_index', 'checkpoint_id')
    }
    if not checkpoints:
        raise ValueError('Nhiệm vụ GPS chưa có checkpoint bắt buộc.')

    approved_ids = set(CheckinLogs.objects.filter(
        challenge_attempt=attempt, checkpoint_id__in=checkpoints,
        is_valid=True, review_status__in=('auto_approved', 'approved'),
    ).values_list('checkpoint_id', flat=True))
    checkpoint_id = data.get('checkpoint_id')
    if checkpoint_id is None:
        checkpoint_id = next((key for key in checkpoints if key not in approved_ids), next(iter(checkpoints)))
    else:
        try:
            checkpoint_id = int(str(checkpoint_id))
        except ValueError:
            raise ValueError('Checkpoint không hợp lệ.') from None
    if checkpoint_id not in checkpoints:
        raise ValueError('Checkpoint không thuộc nhiệm vụ này.')

    checkpoint = checkpoints[checkpoint_id]
    radius = checkpoint.radius_tolerance_m or 100
    distance = _distance_metres(lat, lng, checkpoint.latitude, checkpoint.longitude)
    if distance + float(accuracy) > radius:
        raise ValueError(f'GPS chưa xác nhận bạn ở trong bán kính {radius} m của {checkpoint.name}.')
    if checkpoint.require_photo and checkpoint_id not in approved_ids and not has_photo:
        raise ValueError(f'{checkpoint.name} yêu cầu ảnh minh chứng.')

    fields = {
        'latitude': lat, 'longitude': lng, 'gps_accuracy_m': accuracy,
        'distance_from_checkpoint_m': Decimal(str(round(distance, 2))),
        'is_mock_location': False, 'is_flagged_for_manual_review': False,
        'is_valid': True, 'review_status': 'auto_approved',
    }
    log, created = CheckinLogs.objects.get_or_create(
        challenge_attempt=attempt, checkpoint=checkpoint, defaults=fields,
    )
    if not created and checkpoint_id not in approved_ids:
        for field, value in fields.items():
            setattr(log, field, value)
        log.save(update_fields=list(fields))
    approved_ids.add(checkpoint_id)
    next_checkpoint = next((cp.name for key, cp in checkpoints.items() if key not in approved_ids), '')
    return log, len(approved_ids), len(checkpoints), next_checkpoint


class PublicMissionListView(APIView):
    """
    Public / Authenticated API:
    Lists all active green missions & challenges with user's personal completion status.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        now = timezone.now()
        challenges = Challenges.objects.filter(
            is_active=True,
            deleted_at__isnull=True,
            approval_status='approved',
        ).filter(
            Q(valid_from__isnull=True) | Q(valid_from__lte=now),
            Q(valid_to__isnull=True) | Q(valid_to__gte=now),
        ).order_by('id')
        user = request.user if request.user and request.user.is_authenticated else None

        attempts_map = {}
        eligible_ov_by_tour = {}
        required_checkpoints = defaultdict(set)
        approved_checkpoints = defaultdict(set)
        if user:
            user_attempts = ChallengeAttempts.objects.filter(customer=user).order_by('id')
            for att in user_attempts:
                attempts_map[att.challenge_id] = att
            tour_ids = [c.tour_id for c in challenges if c.tour_id]
            valid_bookings = defaultdict(set)
            if tour_ids:
                for tid, ov_id in OrderItems.objects.filter(
                    order_vendor__order__customer=user,
                    order_vendor__order__payment_status='paid',
                    order_vendor__status__in=['confirmed', 'in_progress', 'completed'],
                    tour_id__in=tour_ids,
                ).exclude(order_vendor__refund_status='refunded').order_by('-order_vendor_id').values_list('tour_id', 'order_vendor_id'):
                    eligible_ov_by_tour.setdefault(tid, ov_id)
                    valid_bookings[tid].add(ov_id)

            gps_tours = {c.id: c.tour_id for c in challenges if c.mission_type == 'checkin_gps'}
            for att in ChallengeAttempts.objects.filter(customer=user, challenge__in=challenges).order_by('id'):
                if (att.challenge_id in gps_tours and att.status != 'completed'
                        and att.order_vendor_id not in valid_bookings[gps_tours[att.challenge_id]]):
                    continue
                previous = attempts_map.get(att.challenge_id)
                if not previous or previous.status != 'completed':
                    attempts_map[att.challenge_id] = att

            gps_attempts = [att for cid, att in attempts_map.items() if cid in gps_tours and att.status == 'in_progress']
            if gps_attempts:
                for cid, checkpoint_id, tour_id in ChallengeCheckpoints.objects.filter(
                    challenge_id__in=[att.challenge_id for att in gps_attempts], is_required=True,
                ).values_list('challenge_id', 'checkpoint_id', 'checkpoint__route__tour_id'):
                    if gps_tours[cid] == tour_id:
                        required_checkpoints[cid].add(checkpoint_id)
                for attempt_id, checkpoint_id in CheckinLogs.objects.filter(
                    challenge_attempt_id__in=[att.id for att in gps_attempts],
                    is_valid=True, review_status__in=('auto_approved', 'approved'),
                ).values_list('challenge_attempt_id', 'checkpoint_id'):
                    approved_checkpoints[attempt_id].add(checkpoint_id)

        results = []
        for c in challenges:
            att = attempts_map.get(c.id)
            is_completed = att.status == 'completed' if att else False
            progress = 100 if is_completed else (50 if att and att.status == 'pending_review' else 0)
            required = required_checkpoints.get(c.id)
            if att and required:
                progress = len(required & approved_checkpoints[att.id]) * 100 // len(required)
            booking_id = None
            if c.mission_type == 'checkin_gps':
                booking_id = att.order_vendor_id if att else eligible_ov_by_tour.get(c.tour_id)
            
            results.append({
                'id': c.id,
                'title': c.title,
                'points': c.reward_points,
                'status': att.status if att else 'available',
                'progress': progress,
                'mission_type': c.mission_type,
                'scope': c.scope,
                'requires_evidence': c.mission_type == 'eco_action',
                'tour_id': c.tour_id,
                'order_vendor_id': booking_id,
                'tag': c.badge_name or 'Nhiệm vụ Xanh',
                'desc': c.description or '',
                'completedDate': att.completed_at.strftime('%d/%m/%Y') if (att and att.completed_at) else None,
                'proofUrl': c.banner_url or c.badge_icon_url or '',
                'badge_name': c.badge_name,
                'badge_icon_url': c.badge_icon_url,
            })

        return Response({
            'count': len(results),
            'results': results
        }, status=status.HTTP_200_OK)


class MissionCompleteView(APIView):
    """
    Protected API:
    Completes a challenge mission, awards RE-Points, updates ChallengeAttempt,
    and logs transparently to PointsLedger within an atomic transaction.
    PostgreSQL trigger private.sync_eco_points() updates users.total_eco_points.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        proof_file = request.FILES.get('proof_file')
        sanitized_proof = None
        sanitized_proof_ext = '.jpg'
        sanitized_proof_ctype = 'image/jpeg'
        if proof_file:
            from common.image_utils import sanitize_uploaded_image
            sanitized_proof, sanitized_proof_ext, sanitized_proof_ctype = sanitize_uploaded_image(
                proof_file,
                max_bytes=8 * 1024 * 1024,
                field_name='proof_file',
            )

        try:
            now = timezone.now()
            challenge = Challenges.objects.get(
                Q(valid_from__isnull=True) | Q(valid_from__lte=now),
                Q(valid_to__isnull=True) | Q(valid_to__gte=now),
                id=pk, is_active=True, deleted_at__isnull=True, approval_status='approved',
            )
        except Challenges.DoesNotExist:
            return Response({'error': 'Nhiệm vụ không tồn tại hoặc đã đóng.'}, status=status.HTTP_404_NOT_FOUND)

        with transaction.atomic():
            user = Users.objects.select_for_update().get(id=request.user.id)
            if ChallengeAttempts.objects.filter(
                customer=user, challenge=challenge, status='completed'
            ).exists():
                transaction.set_rollback(True)
                return Response({
                    'success': False,
                    'message': 'Bạn đã hoàn thành nhiệm vụ này trước đó rồi!',
                    'new_total_points': user.total_eco_points
                }, status=status.HTTP_400_BAD_REQUEST)

            if ChallengeAttempts.objects.filter(
                customer=user, challenge=challenge, status='pending_review'
            ).exists():
                transaction.set_rollback(True)
                return Response({'success': False, 'message': 'Minh chứng đang chờ duyệt.'}, status=status.HTTP_409_CONFLICT)

            if challenge.mission_type == 'eco_action' and not proof_file:
                transaction.set_rollback(True)
                return Response({'error': 'Nhiệm vụ xanh cần ảnh minh chứng.'}, status=status.HTTP_400_BAD_REQUEST)

            order_vendor = None
            order_vendor_id = request.data.get('order_vendor_id')
            if challenge.mission_type == 'checkin_gps':
                if not challenge.tour_id or not order_vendor_id:
                    transaction.set_rollback(True)
                    return Response({'error': 'Nhiệm vụ GPS cần booking tour hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
                if not str(order_vendor_id).strip().isdigit():
                    transaction.set_rollback(True)
                    return Response({'error': 'Mã booking (order_vendor_id) không hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
                order_vendor = OrderVendors.objects.filter(
                    id=int(str(order_vendor_id).strip()), order__customer=user,
                    order__payment_status='paid',
                    status__in=['confirmed', 'in_progress', 'completed']
                ).first()
                if (not order_vendor or getattr(order_vendor, 'refund_status', None) == 'refunded'
                        or not OrderItems.objects.filter(order_vendor=order_vendor, tour_id=challenge.tour_id).exists()):
                    transaction.set_rollback(True)
                    return Response({'error': 'Booking không thuộc tour của nhiệm vụ.'}, status=status.HTTP_400_BAD_REQUEST)
                attempt, created = ChallengeAttempts.objects.get_or_create(
                    customer=user, challenge=challenge, order_vendor=order_vendor,
                    defaults={'status': 'in_progress', 'started_at': timezone.now(), 'assignment_source': 'self_join'},
                )
            else:
                attempt, created = ChallengeAttempts.objects.get_or_create(
                    customer=user, challenge=challenge, order_vendor=None,
                    defaults={'status': 'in_progress', 'started_at': timezone.now(), 'assignment_source': 'self_join'},
                )

            if attempt.status == 'completed':
                transaction.set_rollback(True)
                return Response({
                    'success': False,
                    'message': 'Bạn đã hoàn thành nhiệm vụ này trước đó rồi!',
                    'new_total_points': user.total_eco_points
                }, status=status.HTTP_400_BAD_REQUEST)

            if attempt.status == 'pending_review':
                transaction.set_rollback(True)
                return Response({'success': False, 'message': 'Minh chứng đang chờ duyệt.'}, status=status.HTTP_409_CONFLICT)

            if order_vendor and attempt.order_vendor_id != order_vendor.id:
                attempt.order_vendor = order_vendor

            latitude = request.data.get('latitude')
            longitude = request.data.get('longitude')
            gps_accuracy = request.data.get('gps_accuracy_m')

            checkin_log = None
            checked = required = 0
            if challenge.mission_type == 'checkin_gps':
                try:
                    checkin_log, checked, required, next_checkpoint = _record_gps_checkpoint(
                        challenge, attempt, request.data, has_photo=sanitized_proof is not None,
                    )
                except ValueError as exc:
                    transaction.set_rollback(True)
                    return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

            # Persist the optional proof uploaded by the user only after all validations succeed.
            proof_url = (checkin_log.photo_url or '') if checkin_log else ''
            if sanitized_proof and not proof_url:
                from common.supabase_storage import upload_public_image

                object_rel_path = f"mission-proofs/{user.id}/{uuid.uuid4().hex}{sanitized_proof_ext}"
                sanitized_proof.seek(0)
                proof_url, storage_err = upload_public_image(
                    sanitized_proof.read(),
                    object_rel_path,
                    content_type=sanitized_proof_ctype,
                )
                if storage_err:
                    transaction.set_rollback(True)
                    return Response({'error': storage_err}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
                if not proof_url:
                    sanitized_proof.seek(0)
                    proof_path = default_storage.save(object_rel_path, sanitized_proof)
                    proof_url = default_storage.url(proof_path)
                if checkin_log and not checkin_log.photo_url:
                    checkin_log.photo_url = proof_url
                    checkin_log.save(update_fields=['photo_url'])
            if sanitized_proof and not checkin_log:
                reviewer = Users.objects.filter(
                    role__in=['staff', 'system_admin'],
                    status='active',
                    deleted_at__isnull=True,
                ).first() or user
                EcoTrashSubmissions.objects.create(
                    customer=user,
                    staff=reviewer,
                    total_weight_kg=Decimal('0'),
                    trash_details={
                        'source': 'challenge_completion',
                        'challenge_id': challenge.id,
                        'challenge_title': challenge.title,
                        'note': request.data.get('note', ''),
                        'latitude': latitude,
                        'longitude': longitude,
                        'gps_accuracy_m': gps_accuracy,
                    },
                    evidence_photo_url=proof_url,
                    points_awarded=0,
                    status='pending',
                    activity_type=challenge.eco_activity_type or 'trash_pickup',
                    challenge_attempt=attempt,
                )

            if checked < required:
                attempt.status = 'in_progress'
                attempt.started_at = attempt.started_at or timezone.now()
                attempt.save(update_fields=['status', 'started_at', 'updated_at'])
                return Response({
                    'success': True,
                    'message': f'Đã ghi nhận {checked}/{required} checkpoint. Trạm kế tiếp: {next_checkpoint}.',
                    'status': 'in_progress',
                    'task': {
                        'id': challenge.id, 'title': challenge.title, 'status': 'in_progress',
                        'progress': checked * 100 // required, 'points': challenge.reward_points,
                    },
                }, status=status.HTTP_202_ACCEPTED)

            if challenge.mission_type == 'eco_action':
                attempt.status = 'pending_review'
                attempt.started_at = attempt.started_at or timezone.now()
                attempt.save(update_fields=['status', 'started_at', 'order_vendor', 'updated_at'])
                return Response({'success': True, 'message': 'Đã gửi minh chứng, đang chờ staff duyệt.', 'status': 'pending_review', 'task': {'id': challenge.id, 'status': 'pending_review'}}, status=status.HTTP_202_ACCEPTED)

            attempt.status = 'completed'
            attempt.completed_at = timezone.now()
            attempt.save(update_fields=['status', 'completed_at', 'order_vendor', 'updated_at'])

            reward = challenge.reward_points or 0

            # Write ledger -> Automatically triggers PostgreSQL private.sync_eco_points() to update user.total_eco_points
            PointsLedger.objects.create(
                user=user,
                vendor=None,
                points_change=reward,
                reason=f"Hoàn thành nhiệm vụ: {challenge.title}",
                reference_type="challenge_completion",
                rate_snapshot={
                    'challenge_id': challenge.id,
                    'reward_points': reward,
                    'evidence': {
                        'photo_url': proof_url,
                        'note': request.data.get('note', ''),
                        'latitude': latitude,
                        'longitude': longitude,
                        'gps_accuracy_m': gps_accuracy,
                    },
                },
                challenge_attempt=attempt
            )

            # Refresh user from database to read updated balance from trigger
            user.refresh_from_db()

            Badges.objects.get_or_create(customer=user, challenge=challenge, defaults={
                'vendor': challenge.vendor, 'badge_name': challenge.badge_name,
                'badge_icon_url': challenge.badge_icon_url, 'badge_description': challenge.badge_description,
            })
            cert = CertificateService.issue_for_attempt(attempt, user)

            return Response({
                'success': True,
                'message': f'Chúc mừng! Bạn đã hoàn thành "{challenge.title}" và nhận +{reward} RE-Points! 🎉',
                'new_total_points': user.total_eco_points,
                'points_awarded': reward,
                'certificate_code': cert.certificate_code if cert else None,
                'evidence': {
                    'photo_url': proof_url,
                    'gps_recorded': checkin_log is not None,
                    'note': request.data.get('note', ''),
                },
                'task': {
                    'id': challenge.id,
                    'title': challenge.title,
                    'points': reward,
                    'status': 'completed',
                    'progress': 100,
                    'tag': challenge.badge_name or 'Nhiệm vụ Xanh',
                    'desc': challenge.description,
                    'completedDate': attempt.completed_at.strftime('%d/%m/%Y'),
                    'proofUrl': challenge.banner_url or challenge.badge_icon_url,
                }
            }, status=status.HTTP_200_OK)


def _staff_or_admin(request):
    return request.user.is_authenticated and request.user.role in ('staff', 'system_admin', 'admin')


def _can_review_waste(request):
    from common.permissions import has_staff_permission
    return request.user.is_authenticated and (
        request.user.role == 'admin' or has_staff_permission(request.user, 'scan_waste')
    )


class MissionReviewQueueView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _can_review_waste(request):
            return Response({'detail': 'Bạn không có quyền duyệt minh chứng.'}, status=status.HTTP_403_FORBIDDEN)
        attempts = (
            ChallengeAttempts.objects.filter(status='pending_review')
            .select_related('customer', 'challenge')
            .prefetch_related('trash_submissions')
            .order_by('assigned_at')
        )
        results = []
        for a in attempts:
            submissions = sorted(a.trash_submissions.all(), key=lambda s: s.id, reverse=True)
            evidence = next((s.evidence_photo_url for s in submissions if s.evidence_photo_url), None)
            if evidence and evidence.startswith('/'):
                evidence = request.build_absolute_uri(evidence)
            results.append({
                'id': a.id, 'challenge_id': a.challenge_id, 'title': a.challenge.title,
                'customer': {'id': a.customer_id, 'name': a.customer.name, 'email': a.customer.email},
                'status': a.status, 'submitted_at': a.updated_at,
                'evidence': evidence,
            })
        return Response({'count': len(results), 'results': results})


class MissionReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not _can_review_waste(request):
            return Response({'detail': 'Bạn không có quyền duyệt minh chứng.'}, status=status.HTTP_403_FORBIDDEN)
        decision = request.data.get('decision')
        if decision not in ('approved', 'rejected'):
            return Response({'error': 'decision phải là approved hoặc rejected.'}, status=status.HTTP_400_BAD_REQUEST)

        raw_weight = request.data.get('weight_kg')
        weight_dec = None
        if decision == 'approved' and raw_weight not in (None, ''):
            try:
                weight_dec = Decimal(str(raw_weight)).quantize(Decimal('0.01'))
            except Exception:
                return Response({'error': 'Số kg rác không hợp lệ.'}, status=status.HTTP_400_BAD_REQUEST)
            if not weight_dec.is_finite() or weight_dec <= Decimal('0') or weight_dec > Decimal('500'):
                return Response({'error': 'Số kg rác phải lớn hơn 0 và không vượt quá 500 kg.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            try:
                attempt = ChallengeAttempts.objects.select_for_update().select_related('challenge', 'customer').get(id=pk, status='pending_review')
            except ChallengeAttempts.DoesNotExist:
                return Response({'error': 'Không tìm thấy minh chứng đang chờ duyệt.'}, status=status.HTTP_404_NOT_FOUND)
            submission = attempt.trash_submissions.select_for_update().order_by('-id').first()
            if decision == 'rejected':
                attempt.status = 'rejected'; attempt.save(update_fields=['status', 'updated_at'])
                if submission: submission.status = 'rejected'; submission.rejection_reason = request.data.get('reason', ''); submission.save(update_fields=['status', 'rejection_reason'])
                return Response({'success': True, 'status': 'rejected'})

            from ..services.admin_mission_service import AdminMissionService
            reward_res = AdminMissionService.complete_trash_attempt_and_reward(
                attempt=attempt,
                staff_user=request.user,
                weight_kg=weight_dec,
                source='app_review',
                existing_submission=submission,
            )
            return Response({
                'success': True,
                'status': 'completed',
                'new_total_points': reward_res['new_total_points'],
                'certificate_code': reward_res['certificate_code'],
            })


class StationWeighInContextView(APIView):
    """GET /api/v1/challenging/missions/station-context/"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _can_review_waste(request):
            return Response({'detail': 'Bạn không có quyền truy cập trạm cân rác.'}, status=status.HTTP_403_FORBIDDEN)
        from ..services.admin_mission_service import AdminMissionService
        return Response({'status': 'success', 'data': AdminMissionService.station_weigh_in_context()}, status=status.HTTP_200_OK)


class StationWeighInSubmitView(APIView):
    """POST /api/v1/challenging/missions/station-weigh-in/"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not _can_review_waste(request):
            return Response({'detail': 'Bạn không có quyền xác nhận cân rác tại trạm.'}, status=status.HTTP_403_FORBIDDEN)
        from rest_framework.exceptions import ValidationError as DRFValidationError
        from ..services.admin_mission_service import AdminMissionService
        try:
            result = AdminMissionService.record_station_weigh_in(
                staff_user=request.user,
                tour_id=request.data.get('tour_id', ''),
                customer_id=request.data.get('customer_id', ''),
                weight_kg=request.data.get('weight_kg'),
                challenge_id=request.data.get('challenge_id'),
                order_vendor_id=request.data.get('order_vendor_id'),
                note=request.data.get('note', ''),
            )
            return Response({'status': 'success', **result}, status=status.HTTP_200_OK)
        except DRFValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) and exc.detail else str(exc.detail)
            return Response({'error': str(detail)}, status=status.HTTP_400_BAD_REQUEST)


class StaffDashboardStatsView(APIView):
    """
    GET /api/v1/challenging/staff/dashboard-stats/
    Thống kê thực tế từ DB cho trạm công tác nhân viên BQL.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not _staff_or_admin(request):
            return Response({'detail': 'Bạn không có quyền xem thống kê nhân viên.'}, status=status.HTTP_403_FORBIDDEN)

        from apps.gamification.models.gamification_models import Feedbacks

        today = timezone.localdate()
        pending_attempts_count = ChallengeAttempts.objects.filter(status='pending_review').count()
        pending_trash_agg = EcoTrashSubmissions.objects.filter(status='pending').aggregate(
            total_kg=Sum('total_weight_kg')
        )
        pending_trash_kg = float(pending_trash_agg['total_kg'] or 0)

        incident_qs = Feedbacks.objects.filter(
            feedback_type__in=['environmental_issue', 'safety_violation'],
        )
        if getattr(request.user, 'role', '') == 'staff':
            incident_qs = incident_qs.filter(handled_by_staff_id=request.user.id)

        pending_incidents_count = incident_qs.filter(
            status__in=['pending', 'in_investigation'],
        ).count()

        from django.db.models import Q
        approved_today_qs = EcoTrashSubmissions.objects.filter(
            status='approved',
        ).filter(
            Q(challenge_attempt__completed_at__date=today)
            | Q(challenge_attempt__isnull=True, created_at__date=today)
        )
        processed_today_count = approved_today_qs.count() + incident_qs.filter(
            status='resolved',
            updated_at__date=today,
        ).count()
        points_awarded_today = int(
            approved_today_qs.aggregate(total_pts=Sum('points_awarded'))['total_pts'] or 0
        )

        return Response({
            'status': 'success',
            'data': {
                'pending_trash_count': pending_attempts_count,
                'pending_trash_kg': round(pending_trash_kg, 1),
                'pending_incidents_count': pending_incidents_count,
                'processed_today_count': processed_today_count,
                'points_awarded_today': points_awarded_today,
            },
        }, status=status.HTTP_200_OK)

