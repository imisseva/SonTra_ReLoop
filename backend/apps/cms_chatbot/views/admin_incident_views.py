import re
from django.db import connection, transaction
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from common.permissions import has_staff_permission, require_staff_permission

from apps.accounts.models.notification_models import Notifications
from apps.accounts.models.user_models import Staffs, Users
from apps.gamification.models.gamification_models import Feedbacks, PointsLedger


def _matches_incident_type(incident_type, type_filter):
    if not type_filter or type_filter == 'all':
        return True
    norm_type = (incident_type or '').lower()
    keyword_groups = {
        'trash': ('rác', 'trash', 'vệ sinh', 'ô nhiễm'),
        'landslide': ('sạt lở', 'đất đá', 'cây gãy', 'đường mòn', 'landslide'),
        'wildlife': ('bẫy', 'động vật', 'voọc', 'thú', 'wildlife'),
        'infrastructure': ('khói lửa', 'cháy', 'hạ tầng', 'checkpoint', 'infrastructure', 'khác'),
    }
    keywords = keyword_groups.get(str(type_filter).lower())
    if keywords:
        return any(kw in norm_type for kw in keywords)
    return norm_type == str(type_filter).lower()

_FEEDBACKS_HAS_GEO_COLUMNS = None


def _feedbacks_has_geo_columns():
    """Guard against unmanaged Feedbacks model fields missing from older DB tables."""
    global _FEEDBACKS_HAS_GEO_COLUMNS
    if _FEEDBACKS_HAS_GEO_COLUMNS is not None:
        return _FEEDBACKS_HAS_GEO_COLUMNS
    try:
        with connection.cursor() as cursor:
            cols = {
                col.name
                for col in connection.introspection.get_table_description(
                    cursor, Feedbacks._meta.db_table
                )
            }
        _FEEDBACKS_HAS_GEO_COLUMNS = 'latitude' in cols and 'longitude' in cols
        return _FEEDBACKS_HAS_GEO_COLUMNS
    except Exception:
        return False


def _extract_location_label(fb):
    content = (getattr(fb, 'content', '') or '').strip()
    match = re.search(r'Vị trí:\s*([^.\n]+)', content, re.IGNORECASE)
    if match:
        loc = match.group(1).strip()
        if loc:
            return loc[:100]
    return "Bán đảo Sơn Trà"


def _extract_coords(fb, has_geo_cols):
    if has_geo_cols and fb.latitude is not None and fb.longitude is not None:
        return [float(fb.latitude), float(fb.longitude)]
    match = re.search(r'GPS:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)', fb.content or '')
    if match:
        return [float(match.group(1)), float(match.group(2))]
    return [16.1154, 108.2690]


class AdminIncidentListView(APIView):
    """
    GET /api/v1/cms-chatbot/incidents/admin/
    AD-08: Tiếp nhận & Quản lý toàn bộ danh sách báo cáo sự cố thực địa trực tiếp từ DB
    """
    permission_classes = [IsAuthenticated, require_staff_permission('view_incidents')]

    def get(self, request):
        if str(request.query_params.get('summary_only', '')).strip().lower() in ('1', 'true', 'yes'):
            qs = Feedbacks.objects.filter(
                feedback_type__in=['environmental_issue', 'safety_violation'],
                target_type='admin_bql',
            )
            statuses = list(qs.values_list('id', 'status').order_by('-created_at'))
            pending_count = sum(1 for _, st in statuses if st == 'pending')
            latest_id = f'INC-{statuses[0][0]}' if statuses else None
            return Response({
                'total_incidents': len(statuses),
                'pending_count': pending_count,
                'results': [{'id': latest_id}] if latest_id else [],
            }, status=status.HTTP_200_OK)

        status_filter = request.query_params.get('status', 'all')
        type_filter = request.query_params.get('type', 'all')
        assigned_to = str(request.query_params.get('assigned_to', '') or '').strip().lower()
        has_geo_cols = _feedbacks_has_geo_columns()

        qs = Feedbacks.objects.filter(
            feedback_type__in=['environmental_issue', 'safety_violation'],
            target_type='admin_bql'
        ).select_related('customer', 'handled_by_staff').order_by('-created_at')
        if assigned_to == 'me':
            qs = qs.filter(handled_by_staff_id=request.user.id)
        if not has_geo_cols:
            qs = qs.defer('latitude', 'longitude')

        feedback_list = list(qs)
        reward_map = {}
        if feedback_list:
            for entry in PointsLedger.objects.filter(reference_type='incident_report_reward'):
                snap = entry.rate_snapshot if isinstance(entry.rate_snapshot, dict) else {}
                fb_key = snap.get('feedback_id')
                if fb_key is not None:
                    reward_map[int(fb_key)] = int(entry.points_change or 0)

        incidents = []
        for fb in feedback_list:
            st = fb.status
            mapped_status = 'resolved' if st == 'resolved' else ('in_progress' if st == 'in_investigation' else 'pending')
            status_label = 'Chờ BQL tiếp nhận' if st == 'pending' else ('Đang xử lý thực địa' if st == 'in_investigation' else 'Đã giải quyết')
            
            severity = 'urgent' if 'sạt lở' in fb.title.lower() or 'quấy rối' in fb.title.lower() else (
                'low' if 'thùng rác' in fb.title.lower() else 'medium'
            )
            severity_label = 'Khẩn cấp' if severity == 'urgent' else ('Thấp' if severity == 'low' else 'Trung bình')

            images_list = fb.images if isinstance(fb.images, list) else []
            photo = images_list[0] if images_list else "https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80"

            coords = _extract_coords(fb, has_geo_cols)

            incidents.append({
                "id": f"INC-{fb.id}",
                "reporter_name": fb.customer.name if fb.customer else "Du khách",
                "reporter_phone": fb.customer.phone or "0912345678" if fb.customer else "0912345678",
                "incident_type": fb.title,
                "severity": severity,
                "severity_label": severity_label,
                "location_name": _extract_location_label(fb),
                "coordinates": coords,
                "description": fb.content,
                "photo_url": photo,
                "status": mapped_status,
                "status_label": status_label,
                "assigned_staff": fb.handled_by_staff.name if fb.handled_by_staff else "Chưa phân công",
                "assigned_staff_id": str(fb.handled_by_staff_id) if fb.handled_by_staff_id else "",
                "resolution_notes": fb.resolution_notes or "",
                "points_awarded": reward_map.get(fb.id, 50 if st == 'resolved' else 0),
                "created_at": fb.created_at.strftime('%d/%m/%Y %H:%M') if fb.created_at else "Hôm nay"
            })

        staff_users = list(
            Users.objects.filter(
                role__in=['staff', 'system_admin'],
                status='active',
                deleted_at__isnull=True,
            ).order_by('id')
        )
        staff_profiles = {
            s.user_id: s
            for s in Staffs.objects.filter(user_id__in=[u.id for u in staff_users])
        }
        staff_options = []
        for u in staff_users:
            if u.role == 'staff':
                profile = staff_profiles.get(u.id)
                if profile is not None:
                    perms = [str(p) for p in (profile.permissions or [])] if profile.is_active else []
                    u._cached_staff_permissions = perms
                if not has_staff_permission(u, 'view_incidents'):
                    continue
            staff_options.append({
                'value': str(u.id),
                'label': f"{u.name} ({'Cán bộ BQL' if u.role == 'staff' else 'Quản trị viên'})",
                'name': u.name,
            })

        filtered = incidents
        if status_filter == 'active':
            filtered = [inc for inc in filtered if inc.get('status') in ('pending', 'in_progress')]
        elif status_filter != 'all':
            filtered = [inc for inc in filtered if inc.get('status') == status_filter]
        if type_filter != 'all':
            filtered = [inc for inc in filtered if _matches_incident_type(inc.get('incident_type'), type_filter)]

        return Response({
            'count': len(filtered),
            'total_incidents': len(incidents),
            'active_count': len([i for i in incidents if i.get('status') in ('pending', 'in_progress')]),
            'pending_count': len([i for i in incidents if i.get('status') == 'pending']),
            'in_progress_count': len([i for i in incidents if i.get('status') == 'in_progress']),
            'resolved_count': len([i for i in incidents if i.get('status') == 'resolved']),
            'assigned_to_me_count': len([
                i for i in incidents if i.get('assigned_staff_id') == str(request.user.id)
            ]),
            'staff_options': staff_options,
            'results': filtered
        }, status=status.HTTP_200_OK)


class AdminIncidentUpdateView(APIView):
    """
    PATCH /api/v1/cms-chatbot/incidents/admin/<str:incident_id>/
    AD-08: Cập nhật trạng thái xử lý, phân công cán bộ BQL vào DB PostgreSQL
    """
    permission_classes = [IsAuthenticated, require_staff_permission('view_incidents')]

    def patch(self, request, incident_id):
        # Extract numeric id from INC-123 or raw number
        nums = re.findall(r'\d+', str(incident_id))
        if not nums:
            return Response({'error': f'Mã sự cố không hợp lệ: {incident_id}'}, status=status.HTTP_400_BAD_REQUEST)

        fb_id = int(nums[0])
        data = request.data
        new_status = data.get('status')
        assigned_staff_name = data.get('assigned_staff')
        resolution_notes = data.get('resolution_notes')
        points_awarded = 0

        try:
            with transaction.atomic():
                fb = Feedbacks.objects.defer('latitude', 'longitude').select_for_update().get(id=fb_id)
                previous_staff_id = fb.handled_by_staff_id

                if new_status:
                    # Map 'in_progress' to DB enum 'in_investigation'
                    db_status = 'in_investigation' if new_status == 'in_progress' else (
                        'resolved' if new_status == 'resolved' else 'pending'
                    )
                    fb.status = db_status
                    if db_status == 'resolved':
                        if not fb.resolved_at:
                            fb.resolved_at = timezone.now()
                    else:
                        fb.resolved_at = None

                if resolution_notes is not None:
                    fb.resolution_notes = resolution_notes

                if assigned_staff_name:
                    staff_qs = Users.objects.filter(role__in=['staff', 'system_admin'])
                    staff_user = None
                    raw_staff = str(assigned_staff_name).strip()
                    if raw_staff.isdigit():
                        staff_user = staff_qs.filter(id=int(raw_staff)).first()
                    if not staff_user:
                        staff_user = (
                            staff_qs.filter(name__iexact=raw_staff).first()
                            or staff_qs.filter(name__icontains=raw_staff).first()
                            or staff_qs.filter(email__iexact=raw_staff).first()
                        )
                    fb.handled_by_staff = staff_user or request.user

                if fb.status == 'resolved' and fb.customer_id:
                    try:
                        requested_points = int(data.get('points_awarded', 50) or 0)
                    except (TypeError, ValueError):
                        requested_points = 50
                    requested_points = max(0, requested_points)
                    if requested_points > 0:
                        already_awarded = PointsLedger.objects.filter(
                            user_id=fb.customer_id,
                            reference_type='incident_report_reward',
                            rate_snapshot__feedback_id=fb.id,
                        ).exists()
                        if not already_awarded:
                            PointsLedger.objects.create(
                                user_id=fb.customer_id,
                                vendor=None,
                                points_change=requested_points,
                                reason=f"Thưởng báo cáo sự cố #{fb.id}: {(fb.title or '')[:80]}",
                                reference_type='incident_report_reward',
                                rate_snapshot={'feedback_id': fb.id, 'points': requested_points},
                            )
                            points_awarded = requested_points

                fb.save()
                if (
                    fb.handled_by_staff_id
                    and fb.handled_by_staff_id != previous_staff_id
                    and fb.handled_by_staff_id != getattr(request.user, 'id', None)
                ):
                    loc = _extract_location_label(fb)
                    Notifications.objects.create(
                        user_id=fb.handled_by_staff_id,
                        notification_type='mission_assigned',
                        title=f"Điều phối đến {loc}: {(fb.title or 'Sự cố thực địa')[:65]} (#{fb.id})",
                        body=(
                            f"{getattr(request.user, 'name', 'BQL')} đã điều phối bạn đến {loc} "
                            f"để xử lý sự cố #{fb.id}. Chi tiết: {(fb.content or '')[:140]}"
                        ),
                    )
        except Feedbacks.DoesNotExist:
            return Response({'error': f'Không tìm thấy sự cố #{fb_id} trong cơ sở dữ liệu'}, status=status.HTTP_404_NOT_FOUND)

        return Response({
            'success': True,
            'message': f'Đã cập nhật sự cố {incident_id} thành công vào Database!',
            'data': {
                'id': incident_id,
                'status': new_status,
                'assigned_staff': fb.handled_by_staff.name if fb.handled_by_staff else None,
                'assigned_staff_id': str(fb.handled_by_staff_id) if fb.handled_by_staff_id else '',
                'resolution_notes': fb.resolution_notes,
                'points_awarded': points_awarded,
            }
        }, status=status.HTTP_200_OK)

    def delete(self, request, incident_id):
        """
        DELETE /api/v1/cms-chatbot/incidents/admin/<str:incident_id>/
        Xóa sự cố khỏi Database
        """
        nums = re.findall(r'\d+', str(incident_id))
        if not nums:
            return Response({'error': f'Mã sự cố không hợp lệ: {incident_id}'}, status=status.HTTP_400_BAD_REQUEST)

        fb_id = int(nums[0])
        try:
            fb = Feedbacks.objects.defer('latitude', 'longitude').get(id=fb_id)
            fb.delete()
            return Response({
                'success': True,
                'message': f'Đã xóa sự cố #{fb_id} thành công khỏi Database!'
            }, status=status.HTTP_200_OK)
        except Feedbacks.DoesNotExist:
            return Response({'error': f'Không tìm thấy sự cố #{fb_id} trong cơ sở dữ liệu'}, status=status.HTTP_404_NOT_FOUND)

