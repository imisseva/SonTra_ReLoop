import datetime
from django.db import transaction
from django.utils import timezone
from django.db.models import Q
from rest_framework.exceptions import NotFound, ValidationError
from apps.tours.models import TourSchedules

from apps.accounts.models.user_models import Users
from ..models.vendor_models import Guides, Vendors


class VendorGuideService:
    @staticmethod
    def list_guides(vendor_user_id):
        return Guides.objects.filter(
            vendor__user_id=vendor_user_id,
            vendor__deleted_at__isnull=True,
            user__deleted_at__isnull=True,
        ).select_related('user').order_by('-created_at')

    @classmethod
    def get_guide(cls, vendor_user_id, guide_id):
        guide = cls.list_guides(vendor_user_id).filter(id=guide_id).first()
        if guide is None:
            raise NotFound('Không tìm thấy hướng dẫn viên của doanh nghiệp.')
        return guide

    @classmethod
    def delete_guide(cls, vendor_user_id, guide_id):
        with transaction.atomic():
            guide = cls.list_guides(vendor_user_id).select_for_update(of=('self',)).filter(id=guide_id).first()
            if guide is None:
                raise NotFound('Không tìm thấy hướng dẫn viên của doanh nghiệp.')
            now = timezone.localtime()
            future = Q(departure_date__gt=now.date()) | Q(departure_date=now.date(), start_time__gte=now.time())
            if TourSchedules.objects.filter(guide=guide).filter(
                Q(status='in_progress') | (future & Q(status__in=['open', 'almost_full', 'full']))
            ).exists():
                raise ValidationError('Hướng dẫn viên đang có lịch sắp khởi hành hoặc đang dẫn tour. Hãy đổi phân công trước khi xóa.')
            guide.user.deleted_at = timezone.now()
            guide.user.save(update_fields=['deleted_at', 'updated_at'])

    @staticmethod
    def list_teammates(guide_user_id):
        guide = Guides.objects.filter(
            user_id=guide_user_id,
            user__role='guide',
            user__status='active',
            user__deleted_at__isnull=True,
            vendor__deleted_at__isnull=True,
        ).only('vendor_id').first()
        if guide is None:
            return None
        return Guides.objects.filter(
            vendor_id=guide.vendor_id,
            user__role='guide',
            user__status='active',
            user__deleted_at__isnull=True,
        ).select_related('user', 'vendor').order_by('user__name', 'id')

    @staticmethod
    def create_guide(vendor_user_id, data):
        with transaction.atomic():
            vendor = Vendors.objects.select_for_update().filter(
                user_id=vendor_user_id,
                status='approved',
                deleted_at__isnull=True,
            ).first()
            if vendor is None:
                return None

            user = Users(
                name=data['name'].strip(),
                email=data['email'],
                phone=data.get('phone'),
                role='guide',
                status='active',
            )
            user.set_password(data['password'])
            user.save()

            return Guides.objects.create(
                vendor=vendor,
                user=user,
                license_number=data.get('license_number', '').strip(),
                languages=data.get('languages', []),
                experience_years=data.get('experience_years', 0),
            )

    @classmethod
    def list_guide_schedules(
        cls,
        vendor_user_id,
        *,
        guide_id=None,
        date=None,
        date_from=None,
        date_to=None,
        include_past=False,
    ):
        guides_qs = cls.list_guides(vendor_user_id).filter(
            user__role='guide',
            user__status='active',
        ).order_by('user__name', 'id')
        guides = list(guides_qs)
        guide_ids = [g.id for g in guides]

        schedules_qs = (
            TourSchedules.objects.filter(
                tour__vendor__user_id=vendor_user_id,
                tour__vendor__deleted_at__isnull=True,
                tour__deleted_at__isnull=True,
                guide_id__in=guide_ids,
            )
            .exclude(status__in=('cancelled', 'canceled'))
            .select_related('tour', 'guide__user')
            .order_by('departure_date', 'start_time', 'id')
        )

        if guide_id not in (None, ''):
            try:
                schedules_qs = schedules_qs.filter(guide_id=int(guide_id))
            except (TypeError, ValueError) as exc:
                raise ValidationError({'guide_id': 'Mã hướng dẫn viên không hợp lệ.'}) from exc

        def _parse_iso_date(raw, field_name):
            try:
                return datetime.date.fromisoformat(str(raw).strip())
            except ValueError as exc:
                raise ValidationError({field_name: 'Định dạng ngày không hợp lệ (YYYY-MM-DD).'}) from exc

        if date:
            schedules_qs = schedules_qs.filter(departure_date=_parse_iso_date(date, 'date'))
        else:
            if date_from:
                schedules_qs = schedules_qs.filter(departure_date__gte=_parse_iso_date(date_from, 'date_from'))
            elif not include_past and not date_to:
                cutoff = timezone.localdate() - datetime.timedelta(days=7)
                schedules_qs = schedules_qs.filter(
                    Q(departure_date__gte=cutoff) | Q(status__in=('in_progress', 'running'))
                )
            if date_to:
                schedules_qs = schedules_qs.filter(departure_date__lte=_parse_iso_date(date_to, 'date_to'))

        guide_payload = [{
            'id': g.id,
            'name': g.user.name,
            'email': g.user.email,
            'phone': g.user.phone,
            'status': g.user.status,
            'license_number': g.license_number or '',
            'languages': g.languages or [],
            'experience_years': g.experience_years or 0,
        } for g in guides]

        schedule_payload = []
        for sch in schedules_qs:
            start_str = sch.start_time.strftime('%H:%M') if hasattr(sch.start_time, 'strftime') else str(sch.start_time)[:5]
            end_str = sch.end_time.strftime('%H:%M') if hasattr(sch.end_time, 'strftime') else str(sch.end_time)[:5]
            dep_iso = sch.departure_date.isoformat() if hasattr(sch.departure_date, 'isoformat') else str(sch.departure_date)
            dep_fmt = sch.departure_date.strftime('%d/%m/%Y') if hasattr(sch.departure_date, 'strftime') else dep_iso
            schedule_payload.append({
                'id': sch.id,
                'tour_id': sch.tour_id,
                'tour_title': sch.tour.title,
                'tour_code': getattr(sch.tour, 'tour_code', None),
                'schedule_code': getattr(sch, 'schedule_code', None),
                'guide_id': sch.guide_id,
                'guide_name': sch.guide.user.name if sch.guide_id and getattr(sch.guide, 'user', None) else '',
                'departure_date': dep_iso,
                'formatted_date': dep_fmt,
                'start_time': start_str,
                'end_time': end_str,
                'time_slot': f'{start_str} - {end_str}',
                'booked_count': max(0, int(sch.booked_count or 0)),
                'max_capacity': int(sch.max_capacity or 0),
                'status': sch.status,
                'special_notes': sch.special_notes or '',
            })

        return {
            'guides': guide_payload,
            'schedules': schedule_payload,
        }
