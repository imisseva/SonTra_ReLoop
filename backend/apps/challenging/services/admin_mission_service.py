from decimal import Decimal, InvalidOperation
from django.core.exceptions import ObjectDoesNotExist
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.exceptions import NotFound, ValidationError

from apps.accounts.models import Users
from apps.gamification.models.gamification_models import Badges, EcoTrashSubmissions, PointsLedger
from apps.gamification.services.certificate_service import CertificateService
from apps.orders.models import OrderItems, OrderVendors
from apps.tours.models import Checkpoints, Tours
from ..models.challenge_models import ChallengeAttempts, ChallengeCheckpoints, Challenges

ACTIVITY_LABELS = {
    'trash_pickup': 'Thu gom rác thải',
    'tree_planting': 'Trồng cây & phục hồi',
    'other': 'Hoạt động sinh thái khác',
}

MISSION_TYPE_LABELS = {
    'eco_action': 'Hành động xanh (Ảnh minh chứng)',
    'checkin_gps': 'Check-in GPS theo tour',
}


def _parse_optional_datetime(raw):
    if raw in (None, ''):
        return None
    if hasattr(raw, 'year'):
        return raw
    dt = parse_datetime(str(raw).strip())
    if dt is None:
        raise ValidationError('Định dạng thời gian hiệu lực không hợp lệ.')
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


class AdminMissionService:
    """Nghiệp vụ Admin / BQL tạo, cập nhật, bật-tắt và quản lý Nhiệm vụ xanh."""

    @staticmethod
    def serialize_mission(challenge, stats=None, checkpoints=None):
        st = stats or {}
        return {
            'id': challenge.id,
            'title': challenge.title,
            'description': challenge.description or '',
            'banner_url': challenge.banner_url or '',
            'reward_points': int(challenge.reward_points or 0),
            'is_active': bool(challenge.is_active),
            'mission_type': challenge.mission_type,
            'mission_type_label': MISSION_TYPE_LABELS.get(challenge.mission_type, challenge.mission_type),
            'scope': challenge.scope,
            'eco_activity_type': challenge.eco_activity_type or '',
            'eco_activity_label': ACTIVITY_LABELS.get(challenge.eco_activity_type or '', 'Chưa phân loại'),
            'target_weight_kg': float(challenge.target_weight_kg) if challenge.target_weight_kg is not None else None,
            'time_limit_minutes': challenge.time_limit_minutes,
            'badge_name': challenge.badge_name or '',
            'badge_icon_url': challenge.badge_icon_url or '',
            'badge_description': challenge.badge_description or '',
            'tour_id': challenge.tour_id,
            'tour_title': challenge.tour.title if getattr(challenge, 'tour', None) else None,
            'vendor_id': challenge.vendor_id,
            'vendor_name': challenge.vendor.brand_name if getattr(challenge, 'vendor', None) else None,
            'approval_status': challenge.approval_status,
            'valid_from': challenge.valid_from.isoformat() if challenge.valid_from else None,
            'valid_to': challenge.valid_to.isoformat() if challenge.valid_to else None,
            'checkpoints': checkpoints or [],
            'attempts_count': int(st.get('attempts_count', 0)),
            'completed_count': int(st.get('completed_count', 0)),
            'pending_count': int(st.get('pending_count', 0)),
            'created_at': challenge.created_at.strftime('%d/%m/%Y %H:%M') if challenge.created_at else '',
        }

    @classmethod
    def list_missions_and_options(cls):
        challenges = list(
            Challenges.objects.filter(deleted_at__isnull=True)
            .select_related('tour', 'vendor')
            .order_by('-created_at', '-id')
        )
        challenge_ids = [c.id for c in challenges]

        stats_map = {}
        if challenge_ids:
            for row in (
                ChallengeAttempts.objects.filter(challenge_id__in=challenge_ids)
                .values('challenge_id')
                .annotate(
                    attempts_count=Count('id'),
                    completed_count=Count('id', filter=Q(status='completed')),
                    pending_count=Count('id', filter=Q(status='pending_review')),
                )
            ):
                stats_map[row['challenge_id']] = row

        cp_map = {}
        if challenge_ids:
            for link in (
                ChallengeCheckpoints.objects.filter(challenge_id__in=challenge_ids)
                .select_related('checkpoint')
                .order_by('order_index')
            ):
                cp_map.setdefault(link.challenge_id, []).append({
                    'id': link.checkpoint_id,
                    'name': link.checkpoint.name if link.checkpoint else f'Checkpoint #{link.checkpoint_id}',
                    'order_index': link.order_index,
                })

        tours_list = []
        for tour in (
            Tours.objects.filter(deleted_at__isnull=True, status='published')
            .select_related('vendor', 'routes')
            .prefetch_related('routes__checkpoints')
            .order_by('title', 'id')
        ):
            try:
                route = tour.routes
            except ObjectDoesNotExist:
                route = None
            checkpoints = []
            if route:
                for cp in sorted(route.checkpoints.all(), key=lambda x: (x.order_index, x.id)):
                    checkpoints.append({
                        'id': cp.id,
                        'name': cp.name,
                        'order_index': cp.order_index,
                    })
            tours_list.append({
                'id': tour.id,
                'title': tour.title,
                'vendor_name': tour.vendor.brand_name if tour.vendor else 'Đối tác Sơn Trà',
                'checkpoints': checkpoints,
            })

        return {
            'missions': [
                cls.serialize_mission(c, stats=stats_map.get(c.id), checkpoints=cp_map.get(c.id))
                for c in challenges
            ],
            'tours': tours_list,
        }

    @classmethod
    def _validate_payload(cls, data, existing=None):
        title = str(data.get('title') if 'title' in data else (existing.title if existing else '') or '').strip()
        if not title:
            raise ValidationError({'title': 'Vui lòng nhập tiêu đề nhiệm vụ xanh.'})
        if len(title) > 255:
            raise ValidationError({'title': 'Tiêu đề nhiệm vụ tối đa 255 ký tự.'})

        mission_type = str(
            data.get('mission_type')
            if 'mission_type' in data
            else (existing.mission_type if existing else 'eco_action')
        ).strip()
        if mission_type not in ('eco_action', 'checkin_gps'):
            raise ValidationError({'mission_type': 'Loại nhiệm vụ phải là eco_action hoặc checkin_gps.'})

        raw_points = data.get('reward_points') if 'reward_points' in data else (existing.reward_points if existing else 100)
        try:
            reward_points = int(raw_points)
        except (TypeError, ValueError):
            raise ValidationError({'reward_points': 'Điểm thưởng phải là số nguyên.'})
        if reward_points < 1 or reward_points > 10000:
            raise ValidationError({'reward_points': 'Điểm thưởng phải từ 1 đến 10.000 RE-Points.'})

        raw_tour_id = data.get('tour_id') if 'tour_id' in data else (existing.tour_id if existing else None)
        tour = None
        if mission_type == 'checkin_gps':
            if not raw_tour_id or not str(raw_tour_id).isdigit():
                raise ValidationError({'tour_id': 'Nhiệm vụ Check-in GPS cần chọn tuyến tour áp dụng.'})
            tour = Tours.objects.select_related('vendor').filter(id=int(raw_tour_id), deleted_at__isnull=True).first()
            if not tour:
                raise ValidationError({'tour_id': 'Không tìm thấy tuyến tour đã chọn.'})
        elif raw_tour_id and str(raw_tour_id).isdigit():
            tour = Tours.objects.select_related('vendor').filter(id=int(raw_tour_id), deleted_at__isnull=True).first()

        scope = 'tour' if tour else 'open'

        eco_activity = str(
            data.get('eco_activity_type')
            if 'eco_activity_type' in data
            else (existing.eco_activity_type if existing else 'trash_pickup')
        ).strip()
        if mission_type == 'eco_action':
            if eco_activity not in ('trash_pickup', 'tree_planting', 'other', ''):
                raise ValidationError({'eco_activity_type': 'Loại hoạt động xanh không hợp lệ.'})
            eco_activity = eco_activity or 'trash_pickup'
        else:
            eco_activity = None

        raw_weight = data.get('target_weight_kg') if 'target_weight_kg' in data else (existing.target_weight_kg if existing else None)
        target_weight = None
        if mission_type == 'eco_action' and eco_activity == 'trash_pickup' and raw_weight not in (None, ''):
            try:
                target_weight = Decimal(str(raw_weight))
            except (InvalidOperation, ValueError):
                raise ValidationError({'target_weight_kg': 'Mục tiêu khối lượng (kg) không hợp lệ.'})
            if target_weight < 0:
                raise ValidationError({'target_weight_kg': 'Mục tiêu khối lượng không được âm.'})

        raw_limit = data.get('time_limit_minutes') if 'time_limit_minutes' in data else (existing.time_limit_minutes if existing else None)
        time_limit = None
        if raw_limit not in (None, ''):
            try:
                time_limit = int(raw_limit)
            except (TypeError, ValueError):
                raise ValidationError({'time_limit_minutes': 'Giới hạn thời gian phải là số nguyên (phút).'})
            if time_limit <= 0:
                raise ValidationError({'time_limit_minutes': 'Giới hạn thời gian phải lớn hơn 0 phút.'})

        valid_from = _parse_optional_datetime(data['valid_from']) if 'valid_from' in data else (existing.valid_from if existing else None)
        valid_to = _parse_optional_datetime(data['valid_to']) if 'valid_to' in data else (existing.valid_to if existing else None)
        if valid_from and valid_to and valid_to < valid_from:
            raise ValidationError({'valid_to': 'Thời điểm kết thúc phải sau thời điểm bắt đầu.'})

        badge_name = str(
            data.get('badge_name')
            if 'badge_name' in data
            else (existing.badge_name if existing else '')
        ).strip() or title[:80]

        is_active = bool(data.get('is_active')) if 'is_active' in data else (bool(existing.is_active) if existing else True)

        checkpoint_ids = None
        if 'checkpoint_ids' in data:
            raw_ids = data.get('checkpoint_ids') or []
            if not isinstance(raw_ids, list) or any(not str(cid).isdigit() for cid in raw_ids):
                raise ValidationError({'checkpoint_ids': 'Danh sách checkpoint không hợp lệ.'})
            checkpoint_ids = list(dict.fromkeys(int(cid) for cid in raw_ids))
        if mission_type == 'checkin_gps':
            requires_new_checkpoints = not existing or existing.tour_id != tour.id or existing.mission_type != mission_type
            if (requires_new_checkpoints or checkpoint_ids is not None) and not checkpoint_ids:
                raise ValidationError({'checkpoint_ids': 'Chọn ít nhất một checkpoint của tour cho nhiệm vụ GPS.'})
            if checkpoint_ids is not None:
                valid_ids = set(Checkpoints.objects.filter(
                    id__in=checkpoint_ids, route__tour=tour,
                ).values_list('id', flat=True))
                if valid_ids != set(checkpoint_ids):
                    raise ValidationError({'checkpoint_ids': 'Checkpoint phải thuộc tour đã chọn.'})

        return {
            'title': title,
            'description': str(data.get('description') if 'description' in data else (existing.description if existing else '') or '').strip(),
            'banner_url': str(data.get('banner_url') if 'banner_url' in data else (existing.banner_url if existing else '') or '').strip(),
            'reward_points': reward_points,
            'is_active': is_active,
            'mission_type': mission_type,
            'scope': scope,
            'eco_activity_type': eco_activity,
            'target_weight_kg': target_weight,
            'time_limit_minutes': time_limit,
            'valid_from': valid_from,
            'valid_to': valid_to,
            'badge_name': badge_name[:255],
            'badge_icon_url': str(data.get('badge_icon_url') if 'badge_icon_url' in data else (existing.badge_icon_url if existing else '') or '').strip(),
            'badge_description': str(data.get('badge_description') if 'badge_description' in data else (existing.badge_description if existing else '') or '').strip(),
            'tour': tour,
            'vendor': tour.vendor if tour else None,
            'checkpoint_ids': checkpoint_ids,
        }

    @classmethod
    def create_mission(cls, data, actor):
        cleaned = cls._validate_payload(data)
        checkpoint_ids = cleaned.pop('checkpoint_ids')

        with transaction.atomic():
            challenge = Challenges.objects.create(
                **cleaned,
                approval_status='approved',
                approved_by_admin=actor,
                approved_at=timezone.now(),
            )
            if cleaned['mission_type'] == 'checkin_gps':
                cls._save_checkpoints(challenge, checkpoint_ids)
        return cls.serialize_mission(challenge)

    @classmethod
    def update_mission(cls, mission_id, data):
        challenge = Challenges.objects.filter(id=int(mission_id), deleted_at__isnull=True).select_related('tour', 'vendor').first()
        if not challenge:
            raise NotFound('Không tìm thấy nhiệm vụ xanh.')

        # Support fast toggle of is_active without requiring all fields
        if set(data.keys()) <= {'is_active'}:
            with transaction.atomic():
                challenge.is_active = bool(data.get('is_active'))
                challenge.save(update_fields=['is_active', 'updated_at'])
            return cls.serialize_mission(challenge)

        cleaned = cls._validate_payload(data, existing=challenge)
        checkpoint_ids = cleaned.pop('checkpoint_ids')

        with transaction.atomic():
            for field, val in cleaned.items():
                setattr(challenge, field, val)
            challenge.save()

            if checkpoint_ids is not None:
                ChallengeCheckpoints.objects.filter(challenge=challenge).delete()
                if cleaned['mission_type'] == 'checkin_gps':
                    cls._save_checkpoints(challenge, checkpoint_ids)

        return cls.serialize_mission(challenge)

    @staticmethod
    def _save_checkpoints(challenge, checkpoint_ids):
        for order, checkpoint_id in enumerate(checkpoint_ids, start=1):
            ChallengeCheckpoints.objects.create(
                challenge=challenge, checkpoint_id=checkpoint_id, order_index=order, is_required=True,
            )

    @classmethod
    def delete_mission(cls, mission_id):
        challenge = Challenges.objects.filter(id=int(mission_id), deleted_at__isnull=True).first()
        if not challenge:
            raise NotFound('Không tìm thấy nhiệm vụ xanh.')
        challenge.deleted_at = timezone.now()
        challenge.is_active = False
        challenge.save(update_fields=['deleted_at', 'is_active', 'updated_at'])

    @staticmethod
    def _serialize_trash_mission_option(challenge):
        return {
            'id': challenge.id,
            'title': challenge.title,
            'tour_id': challenge.tour_id,
            'reward_points': int(challenge.reward_points or 0),
            'target_weight_kg': float(challenge.target_weight_kg) if challenge.target_weight_kg is not None else None,
            'badge_name': challenge.badge_name or '',
        }

    @staticmethod
    def _trash_missions_queryset():
        return Challenges.objects.filter(
            deleted_at__isnull=True,
            is_active=True,
        ).filter(
            Q(eco_activity_type='trash_pickup')
            | Q(title__icontains='rác')
            | Q(title__icontains='trash')
        )

    @classmethod
    def station_weigh_in_context(cls):
        """Return published tours with paid bookings and active trash-pickup missions for station weigh-in."""
        trash_missions = list(cls._trash_missions_queryset().order_by('-created_at', '-id'))
        missions_by_tour = {}
        global_trash_missions = []
        for mission in trash_missions:
            serialized = cls._serialize_trash_mission_option(mission)
            if mission.tour_id:
                missions_by_tour.setdefault(mission.tour_id, []).append(serialized)
            else:
                global_trash_missions.append(serialized)
        if not global_trash_missions and trash_missions:
            global_trash_missions = [cls._serialize_trash_mission_option(m) for m in trash_missions]

        paid_items = list(
            OrderItems.objects.filter(
                item_type='tour',
                tour__isnull=False,
                tour__deleted_at__isnull=True,
                order_vendor__order__payment_status='paid',
                order_vendor__status__in=['confirmed', 'in_progress', 'completed'],
            ).exclude(
                order_vendor__refund_status='refunded',
            )
            .select_related('tour', 'tour__vendor', 'order_vendor', 'order_vendor__order', 'order_vendor__order__customer')
            .order_by('-order_vendor__created_at', '-id')
        )

        customer_ids = {
            item.order_vendor.order.customer_id
            for item in paid_items
            if item.order_vendor_id and item.order_vendor.order_id and item.order_vendor.order.customer_id
        }
        attempt_status_by_customer = {}
        if customer_ids and trash_missions:
            trash_ids = [m.id for m in trash_missions]
            for att in ChallengeAttempts.objects.filter(
                customer_id__in=customer_ids,
                challenge_id__in=trash_ids,
            ).values('customer_id', 'challenge_id', 'status'):
                bucket = attempt_status_by_customer.setdefault(att['customer_id'], {
                    'completed': set(),
                    'pending_review': set(),
                    'in_progress': set(),
                })
                if att['status'] in bucket:
                    bucket[att['status']].add(att['challenge_id'])

        tours_map = {}
        for item in paid_items:
            ov = item.order_vendor
            order = ov.order
            customer = order.customer
            if not customer or getattr(customer, 'deleted_at', None) is not None:
                continue
            tour = item.tour
            tour_entry = tours_map.setdefault(tour.id, {
                'id': tour.id,
                'title': tour.title,
                'vendor_name': tour.vendor.brand_name if tour.vendor else 'Đối tác Sơn Trà',
                'trash_missions': missions_by_tour.get(tour.id, []),
                'participants': [],
                '_seen_keys': set(),
            })
            dedup_key = (ov.id, customer.id)
            if dedup_key in tour_entry['_seen_keys']:
                continue
            tour_entry['_seen_keys'].add(dedup_key)
            shipping = order.shipping_address if isinstance(order.shipping_address, dict) else {}
            status_sets = attempt_status_by_customer.get(customer.id, {})
            tour_entry['participants'].append({
                'order_vendor_id': ov.id,
                'order_code': order.order_code,
                'scheduled_date': ov.scheduled_date.strftime('%d/%m/%Y') if ov.scheduled_date else '',
                'booking_status': ov.status,
                'customer_id': customer.id,
                'customer_name': shipping.get('customer_name') or customer.name or customer.email,
                'customer_email': customer.email or shipping.get('customer_email') or '',
                'customer_phone': customer.phone or shipping.get('customer_phone') or '',
                'completed_challenge_ids': sorted(status_sets.get('completed', set())),
                'pending_challenge_ids': sorted(status_sets.get('pending_review', set())),
                'in_progress_challenge_ids': sorted(status_sets.get('in_progress', set())),
            })

        tours_out = []
        for entry in sorted(tours_map.values(), key=lambda row: row['title'].lower()):
            entry.pop('_seen_keys', None)
            tours_out.append(entry)

        return {
            'tours': tours_out,
            'global_trash_missions': global_trash_missions,
        }

    @staticmethod
    def complete_trash_attempt_and_reward(
        attempt,
        staff_user,
        weight_kg=None,
        note='',
        source='app_review',
        existing_submission=None,
        extra_details=None,
    ):
        """Complete a ChallengeAttempt, record/approve EcoTrashSubmissions, award points, badge, and certificate."""
        now = timezone.now()
        challenge = attempt.challenge
        customer = attempt.customer
        reward_points = int(challenge.reward_points or 0)

        attempt.status = 'completed'
        attempt.completed_at = now
        attempt.save(update_fields=['status', 'completed_at', 'order_vendor', 'updated_at'])

        submission = existing_submission
        if submission is not None:
            details = dict(submission.trash_details) if isinstance(submission.trash_details, dict) else {}
            if note:
                details['staff_note'] = note
            if extra_details:
                details.update(extra_details)
            submission.staff = staff_user
            submission.status = 'approved'
            submission.points_awarded = reward_points
            submission.trash_details = details
            update_fields = ['staff', 'status', 'points_awarded', 'trash_details']
            if weight_kg is not None:
                submission.total_weight_kg = weight_kg
                update_fields.append('total_weight_kg')
            submission.save(update_fields=update_fields)
        elif weight_kg is not None:
            details = {
                'source': source,
                'challenge_id': challenge.id,
                'challenge_title': challenge.title,
            }
            if note:
                details['note'] = note
            if extra_details:
                details.update(extra_details)
            submission = EcoTrashSubmissions.objects.create(
                customer=customer,
                staff=staff_user,
                total_weight_kg=weight_kg,
                trash_details=details,
                evidence_photo_url='',
                points_awarded=reward_points,
                status='approved',
                activity_type='trash_pickup',
                challenge_attempt=attempt,
            )

        if reward_points > 0 and not PointsLedger.objects.filter(challenge_attempt=attempt).exists():
            PointsLedger.objects.create(
                user=customer,
                points_change=reward_points,
                reason=f'Hoàn thành nhiệm vụ: {challenge.title}',
                reference_type='challenge_completion',
                challenge_attempt=attempt,
            )

        Badges.objects.get_or_create(
            customer=customer,
            challenge=challenge,
            defaults={
                'vendor': challenge.vendor,
                'badge_name': challenge.badge_name,
                'badge_icon_url': challenge.badge_icon_url,
                'badge_description': challenge.badge_description,
            },
        )
        cert = CertificateService.issue_for_attempt(attempt, customer)
        customer.refresh_from_db()
        return {
            'attempt_id': attempt.id,
            'challenge_id': challenge.id,
            'challenge_title': challenge.title,
            'points_awarded': reward_points,
            'new_total_points': customer.total_eco_points,
            'badge_name': challenge.badge_name,
            'certificate_code': cert.certificate_code if cert else None,
            'weight_kg': float(submission.total_weight_kg) if submission and submission.total_weight_kg is not None else None,
        }

    @classmethod
    def record_station_weigh_in(
        cls,
        staff_user,
        tour_id,
        customer_id,
        weight_kg,
        challenge_id=None,
        order_vendor_id=None,
        note='',
    ):
        try:
            weight_dec = Decimal(str(weight_kg)).quantize(Decimal('0.01'))
        except (InvalidOperation, TypeError, ValueError):
            raise ValidationError('Số kg rác cân được không hợp lệ.')
        if not weight_dec.is_finite() or weight_dec <= Decimal('0') or weight_dec > Decimal('500'):
            raise ValidationError('Số kg rác phải lớn hơn 0 và không vượt quá 500 kg.')

        if not str(tour_id).isdigit() or not str(customer_id).isdigit():
            raise ValidationError('Vui lòng chọn đầy đủ tour và du khách.')

        tour = Tours.objects.filter(id=int(tour_id), deleted_at__isnull=True).first()
        if not tour:
            raise ValidationError('Không tìm thấy tour đã chọn.')

        booking_qs = OrderVendors.objects.filter(
            order__customer_id=int(customer_id),
            order__payment_status='paid',
            status__in=['confirmed', 'in_progress', 'completed'],
            orderitems__tour=tour,
        ).exclude(refund_status='refunded').select_related('order').distinct()
        if order_vendor_id and str(order_vendor_id).isdigit():
            booking_qs = booking_qs.filter(id=int(order_vendor_id))
        order_vendor = booking_qs.order_by('-created_at').first()
        if not order_vendor:
            raise ValidationError('Du khách này chưa có đơn đặt tour hợp lệ cho tuyến tour đã chọn.')

        mission_qs = cls._trash_missions_queryset()
        if challenge_id and str(challenge_id).isdigit():
            challenge = mission_qs.filter(id=int(challenge_id)).first()
        else:
            challenge = (
                mission_qs.filter(tour=tour).order_by('-created_at', '-id').first()
                or mission_qs.filter(tour__isnull=True).order_by('-created_at', '-id').first()
                or mission_qs.order_by('-created_at', '-id').first()
            )

        if challenge and challenge.target_weight_kg is not None and weight_dec < Decimal(str(challenge.target_weight_kg)):
            raise ValidationError(
                f'Số rác cân được ({weight_dec} kg) chưa đạt mục tiêu tối thiểu ({challenge.target_weight_kg} kg) của nhiệm vụ "{challenge.title}".'
            )

        clean_note = (note or '').strip()

        with transaction.atomic():
            customer = Users.objects.select_for_update().filter(
                id=int(customer_id),
                deleted_at__isnull=True,
            ).first()
            if not customer:
                raise ValidationError('Không tìm thấy tài khoản du khách.')

            if not challenge:
                reward_points = max(10, int((weight_dec * Decimal('50')).quantize(Decimal('1'))))
                details = {
                    'source': 'station_weigh_in',
                    'tour_id': tour.id,
                    'tour_title': tour.title,
                    'order_vendor_id': order_vendor.id,
                    'order_code': order_vendor.order.order_code,
                }
                if clean_note:
                    details['note'] = clean_note
                submission = EcoTrashSubmissions.objects.create(
                    customer=customer,
                    staff=staff_user,
                    total_weight_kg=weight_dec,
                    trash_details=details,
                    evidence_photo_url='',
                    points_awarded=reward_points,
                    status='approved',
                    activity_type='trash_pickup',
                    challenge_attempt=None,
                )
                PointsLedger.objects.create(
                    user=customer,
                    points_change=reward_points,
                    reason=f'Thu gom {weight_dec} kg rác tại trạm (Tour: {tour.title})',
                    reference_type='eco_trash_station',
                    eco_trash_submission=submission,
                )
                customer.refresh_from_db()
                return {
                    'success': True,
                    'message': f'Đã cân {weight_dec} kg rác cho {customer.name} (+{reward_points} RE-Points).',
                    'attempt_id': None,
                    'challenge_id': None,
                    'challenge_title': None,
                    'points_awarded': reward_points,
                    'new_total_points': customer.total_eco_points,
                    'badge_name': '',
                    'certificate_code': None,
                    'weight_kg': float(weight_dec),
                }

            if ChallengeAttempts.objects.filter(
                customer=customer,
                challenge=challenge,
                status='completed',
            ).exists():
                raise ValidationError(f'Du khách {customer.name} đã hoàn thành nhiệm vụ "{challenge.title}" trước đó rồi.')

            attempt = (
                ChallengeAttempts.objects.select_for_update()
                .filter(customer=customer, challenge=challenge)
                .exclude(status='completed')
                .order_by('-id')
                .first()
            )
            now = timezone.now()
            if attempt is None:
                attempt = ChallengeAttempts.objects.create(
                    challenge=challenge,
                    customer=customer,
                    order_vendor=order_vendor,
                    started_at=now,
                    assignment_source='auto_booking',
                    status='in_progress',
                )
            else:
                if not attempt.order_vendor_id:
                    attempt.order_vendor = order_vendor
                attempt.started_at = attempt.started_at or now

            existing_submission = (
                attempt.trash_submissions.select_for_update().order_by('-id').first()
            )
            result = cls.complete_trash_attempt_and_reward(
                attempt=attempt,
                staff_user=staff_user,
                weight_kg=weight_dec,
                note=clean_note,
                source='station_weigh_in',
                existing_submission=existing_submission,
                extra_details={
                    'tour_id': tour.id,
                    'tour_title': tour.title,
                    'order_vendor_id': order_vendor.id,
                    'order_code': order_vendor.order.order_code,
                },
            )

        return {
            'success': True,
            'message': (
                f'Đã cân {weight_dec} kg rác cho {customer.name} và hoàn thành nhiệm vụ "{challenge.title}" '
                f'(+{result["points_awarded"]} RE-Points).'
            ),
            **result,
        }
