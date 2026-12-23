import os
import sys
import unittest
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
import django

django.setup()

import jwt
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.throttling import ScopedRateThrottle

from apps.accounts.serializers.auth_serializers import RegisterSerializer, UserProfileUpdateSerializer
from apps.accounts.services.token_service import TokenService
from apps.accounts.views.auth_views import (
    FacebookOAuthView,
    ForgotPasswordView,
    GoogleOAuthView,
    LoginView,
    RegisterView,
    TokenRefreshView,
)
from common.image_utils import sanitize_uploaded_image
from core.authentication import SupabaseJWTAuthentication


class SecurityHardeningTests(unittest.TestCase):
    def test_sanitize_uploaded_image_rejects_spoofed_html_and_svg(self):
        html_fake = SimpleUploadedFile('evil.html', b'<script>alert(1)</script>', content_type='image/png')
        with self.assertRaises(ValidationError):
            sanitize_uploaded_image(html_fake)

        svg_fake = SimpleUploadedFile('evil.svg', b'<svg onload=alert(1)></svg>', content_type='image/svg+xml')
        with self.assertRaises(ValidationError):
            sanitize_uploaded_image(svg_fake)

    def test_sanitize_uploaded_image_accepts_valid_png_and_strips_metadata(self):
        buf = BytesIO()
        Image.new('RGB', (32, 32), color=(10, 120, 80)).save(buf, format='PNG')
        upload = SimpleUploadedFile('proof.png', buf.getvalue(), content_type='image/png')
        sanitized, ext, content_type = sanitize_uploaded_image(upload)
        self.assertIn(ext, ('.jpg', '.png'))
        self.assertIn(content_type, ('image/jpeg', 'image/png'))
        self.assertGreater(sanitized.size, 0)

    def test_jwt_lifetime_and_token_version_revocation(self):
        user = SimpleNamespace(
            id=42,
            auth_id=None,
            email='user@example.com',
            role='customer',
            name='Test User',
            phone=None,
            avatar_url=None,
            total_eco_points=0,
            status='active',
            raw_user_meta_data={'token_version': 1},
        )
        tokens = TokenService.generate_tokens_for_user(user)
        access_payload = jwt.decode(
            tokens['access'],
            TokenService._jwt_secret(),
            algorithms=['HS256'],
            options={'verify_aud': False},
        )
        self.assertEqual(access_payload['tv'], 1)
        self.assertLessEqual(access_payload['exp'] - access_payload['iat'], 30 * 60 + 5)

        # Simulate password change incrementing token_version to 2
        user.raw_user_meta_data['token_version'] = 2
        with patch('apps.accounts.services.token_service.UserRepository.get_by_id', return_value=user):
            with self.assertRaises(AuthenticationFailed):
                TokenService.refresh_access_token(tokens['refresh'])

        fake_request = SimpleNamespace(headers={'Authorization': f"Bearer {tokens['access']}"})
        with patch('core.authentication.Users.objects.filter') as mock_filter:
            mock_filter.return_value.first.return_value = user
            with self.assertRaises(AuthenticationFailed):
                SupabaseJWTAuthentication().authenticate(fake_request)

    def test_password_and_avatar_url_validation(self):
        weak_reg = RegisterSerializer(data={
            'email': 'test@example.com',
            'password': 'password123',
        })
        self.assertFalse(weak_reg.is_valid())
        self.assertIn('password', weak_reg.errors)

        bad_avatar = UserProfileUpdateSerializer(data={'avatar_url': 'javascript:alert(1)'})
        self.assertFalse(bad_avatar.is_valid())
        self.assertIn('avatar_url', bad_avatar.errors)

        good_avatar = UserProfileUpdateSerializer(data={'avatar_url': 'https://example.com/a.png'})
        self.assertTrue(good_avatar.is_valid(), good_avatar.errors)

    def test_auth_views_have_rate_limiting_scopes(self):
        rates = settings.REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']
        for view_cls in (
            RegisterView,
            LoginView,
            GoogleOAuthView,
            FacebookOAuthView,
            TokenRefreshView,
            ForgotPasswordView,
        ):
            self.assertIn(ScopedRateThrottle, view_cls.throttle_classes)
            self.assertIn(view_cls.throttle_scope, rates)


if __name__ == '__main__':
    unittest.main()
