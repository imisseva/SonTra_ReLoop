import logging

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.db.models import Count, Q
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from common.email_service import build_password_reset_email, send_email
from common.permissions import IsSystemAdmin
from ..services.auth_service import AuthService
from ..services.token_service import TokenService
from ..repositories.user_repository import UserRepository
from ..serializers.auth_serializers import (
    RegisterSerializer, LoginSerializer, SocialOAuthSerializer,
    TokenRefreshSerializer, ForgotPasswordSerializer, ResetPasswordSerializer,
    UserProfileSerializer, UserProfileUpdateSerializer
)
from ..models.user_models import Users

logger = logging.getLogger(__name__)


class UsersPasswordResetTokenGenerator(PasswordResetTokenGenerator):
    """Token generator adapted for custom Users model using password_hash."""

    def _make_hash_value(self, user, timestamp):
        return f"{user.pk}{user.password_hash or ''}{user.status}{timestamp}"


password_reset_token_generator = UsersPasswordResetTokenGenerator()

class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_register'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated_data = serializer.validated_data

        result = AuthService.register(
            email=validated_data['email'],
            password=validated_data['password'],
            name=validated_data['name'],
            phone=validated_data.get('phone'),
            role='customer'
        )
        return Response(result, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_login'

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated_data = serializer.validated_data

        result = AuthService.login(
            email=validated_data['email'],
            password=validated_data['password']
        )
        return Response(result, status=status.HTTP_200_OK)


class GoogleOAuthView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_oauth'

    def post(self, request):
        serializer = SocialOAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = serializer.validated_data['token']

        result = AuthService.login_with_google(token)
        return Response(result, status=status.HTTP_200_OK)


class FacebookOAuthView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_oauth'

    def post(self, request):
        serializer = SocialOAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = serializer.validated_data['token']

        result = AuthService.login_with_facebook(token)
        return Response(result, status=status.HTTP_200_OK)


class TokenRefreshView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_refresh'

    def post(self, request):
        serializer = TokenRefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = TokenService.refresh_access_token(serializer.validated_data['refresh'])
        return Response(result, status=status.HTTP_200_OK)


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_forgot_password'

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()

        user = UserRepository.get_by_email(email)
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = password_reset_token_generator.make_token(user)
            frontend_base = getattr(settings, 'FRONTEND_BASE_URL', 'http://localhost:5173').rstrip('/')
            reset_url = f"{frontend_base}/reset-password?uid={uid}&token={token}"
            subject, text_body, html_body = build_password_reset_email(user, reset_url)
            sent, err = send_email(email, subject, text_body, html_body=html_body)
            if not sent:
                logger.warning('Failed to send password reset email to user %s: %s', user.pk, err)

        return Response({
            'message': 'Chúng tôi đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư của bạn.'
        }, status=status.HTTP_200_OK)


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_forgot_password'

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        uid = serializer.validated_data['uid'].strip()
        token = serializer.validated_data['token'].strip()
        new_password = serializer.validated_data['new_password']

        user = None
        try:
            user_id = int(force_str(urlsafe_base64_decode(uid)))
            user = UserRepository.get_by_id(user_id)
        except (TypeError, ValueError, OverflowError):
            user = None

        if not user or not password_reset_token_generator.check_token(user, token):
            return Response(
                {'detail': 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        meta = dict(user.raw_user_meta_data) if isinstance(user.raw_user_meta_data, dict) else {}
        meta['token_version'] = TokenService.get_token_version(user) + 1
        if meta.get('must_change_password'):
            meta['must_change_password'] = False
        user.raw_user_meta_data = meta
        user.save()

        return Response(
            {'message': 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.'},
            status=status.HTTP_200_OK,
        )


class UserProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def patch(self, request):
        serializer = UserProfileUpdateSerializer(data=request.data, context={'user': request.user})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user = request.user

        # Update direct fields
        if 'name' in data and data['name']:
            user.name = data['name']
        if 'phone' in data:
            user.phone = data['phone'] or None
        if 'avatar_url' in data:
            user.avatar_url = data['avatar_url']
        for field in ['date_of_birth', 'height_cm', 'weight_kg', 'fitness_level']:
            if field in data:
                setattr(user, field, data[field] or None)

        # Update metadata
        meta = user.raw_user_meta_data or {}
        if not isinstance(meta, dict):
            meta = {}

        for meta_field in ['emergency_contact_name', 'emergency_contact_phone', 'medical_notes']:
            if meta_field in data:
                meta[meta_field] = data[meta_field]

        # Update password if provided and clear first-login forced change flag
        if data.get('new_password'):
            user.set_password(data['new_password'])
            meta['must_change_password'] = False
            meta['password_set_by_user'] = True
            try:
                meta['token_version'] = int(meta.get('token_version') or 1) + 1
            except (TypeError, ValueError):
                meta['token_version'] = 2

        user.raw_user_meta_data = meta

        avatar_name = None
        if 'avatar' in data:
            from ..services.avatar_service import save_avatar
            user.avatar_url, avatar_name = save_avatar(data['avatar'])
        try:
            user.save()
        except Exception:
            if avatar_name:
                from django.core.files.storage import default_storage
                default_storage.delete(avatar_name)
            raise

        profile_serializer = UserProfileSerializer(user)
        return Response({
            'message': 'Cập nhật hồ sơ thành công!',
            'user': profile_serializer.data
        }, status=status.HTTP_200_OK)


class AdminUserListView(APIView):
    """
    GET /api/v1/accounts/users/
    AD-02: Quản lý người dùng - Danh sách tài khoản khách hàng, vendor và staff
    """
    permission_classes = [IsAuthenticated, IsSystemAdmin]

    def get(self, request):
        role = request.query_params.get('role', 'all')
        status_param = request.query_params.get('status', 'all')
        search = (request.query_params.get('search') or '').strip()

        try:
            page = max(1, int(request.query_params.get('page', 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get('page_size', 50))))
        except (TypeError, ValueError):
            page_size = 50

        qs = Users.objects.filter(deleted_at__isnull=True).order_by('-id')

        if role != 'all':
            if role == 'customer':
                qs = qs.filter(role='customer')
            elif role in ['vendor', 'vendor_admin']:
                qs = qs.filter(role='vendor_admin')
            elif role in ['staff', 'system_admin']:
                qs = qs.filter(role__in=['staff', 'system_admin'])

        if status_param != 'all':
            qs = qs.filter(status=status_param)

        if search:
            qs = qs.filter(
                Q(name__icontains=search) |
                Q(email__icontains=search) |
                Q(phone__icontains=search) |
                Q(vendors__brand_name__icontains=search, vendors__deleted_at__isnull=True)
            ).distinct()

        from apps.vendors.models import Vendors

        total_filtered = qs.count()
        total_pages = max(1, (total_filtered + page_size - 1) // page_size)
        page = min(page, total_pages)
        offset = (page - 1) * page_size
        page_users = list(qs[offset:offset + page_size])
        user_ids = [u.id for u in page_users]
        vendor_map = {
            row['user_id']: row
            for row in Vendors.objects.filter(
                user_id__in=user_ids,
                deleted_at__isnull=True,
            ).values('user_id', 'brand_name', 'logo_url')
        }

        results = []
        for u in page_users:
            vendor_info = vendor_map.get(u.id)
            display_name = (
                (vendor_info.get('brand_name') if vendor_info else None)
                or u.name
                or (u.email.split('@')[0] if u.email else '')
                or f'Người dùng #{u.id}'
            )
            avatar_url = (
                (vendor_info.get('logo_url') if vendor_info else None)
                or u.avatar_url
                or ''
            )
            results.append({
                'id': u.id,
                'name': display_name,
                'email': u.email or '',
                'phone': u.phone or '',
                'role': u.role,
                'role_label': {
                    'customer': 'Du Khách Sinh Thái',
                    'vendor': 'Đơn Vị Lữ Hành (Vendor)',
                    'vendor_admin': 'Quản Trị Vendor',
                    'staff': 'Cán Bộ BQL Thực Địa',
                    'system_admin': 'Quản Trị BQL'
                }.get(u.role, u.role),
                'status': u.status or 'active',
                'total_eco_points': u.total_eco_points or 0,
                'avatar_url': avatar_url,
                'created_at': u.created_at.strftime('%d/%m/%Y') if u.created_at else 'Chưa ghi nhận'
            })

        counts = Users.objects.filter(deleted_at__isnull=True).aggregate(
            total_users=Count('id'),
            total_customers=Count('id', filter=Q(role='customer')),
            total_vendors=Count('id', filter=Q(role='vendor_admin')),
            total_staffs=Count('id', filter=Q(role__in=['staff', 'system_admin'])),
        )
        return Response({
            'count': len(results),
            'total_filtered': total_filtered,
            'page': page,
            'page_size': page_size,
            'total_pages': total_pages,
            'has_next': page < total_pages,
            'has_previous': page > 1,
            'total_users': int(counts.get('total_users') or 0),
            'total_customers': int(counts.get('total_customers') or 0),
            'total_vendors': int(counts.get('total_vendors') or 0),
            'total_staffs': int(counts.get('total_staffs') or 0),
            'results': results
        }, status=status.HTTP_200_OK)


class AdminUserToggleStatusView(APIView):
    """
    POST /api/v1/accounts/users/<int:pk>/toggle-status/
    AD-02: Khóa hoặc Mở khóa tài khoản người dùng
    """
    permission_classes = [IsAuthenticated, IsSystemAdmin]

    def post(self, request, pk):
        try:
            user = Users.objects.get(id=pk)
        except Users.DoesNotExist:
            return Response({'error': 'Không tìm thấy người dùng.'}, status=status.HTTP_404_NOT_FOUND)

        if user.id == request.user.id:
            return Response({'error': 'Không thể tự khóa tài khoản quản trị đang đăng nhập.'}, status=status.HTTP_400_BAD_REQUEST)

        new_status = 'banned' if user.status == 'active' else 'active'
        user.status = new_status
        user.save(update_fields=['status'])

        status_text = 'ĐÃ KHÓA' if new_status == 'banned' else 'ĐÃ MỞ KHÓA'
        return Response({
            'success': True,
            'message': f'{status_text} tài khoản {user.email} thành công!',
            'new_status': new_status
        }, status=status.HTTP_200_OK)
