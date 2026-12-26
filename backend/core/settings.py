"""
Django settings for Son Tra Trail Quest (PBL6) project.
Enterprise modular DRF architecture configured for Supabase PostgreSQL.
"""

from pathlib import Path
import os
import secrets
import sys
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Add apps directory to Python sys.path for clean modular imports
sys.path.insert(0, os.path.join(BASE_DIR, 'apps'))

# Load environment variables from .env (see .env.example)
load_dotenv(BASE_DIR / '.env')

_IS_TESTING = 'test' in sys.argv

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = os.getenv('DEBUG', 'False').strip().lower() in ('true', '1', 'yes')

# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = os.getenv('SECRET_KEY', '').strip()
if not SECRET_KEY:
    if DEBUG or _IS_TESTING:
        SECRET_KEY = secrets.token_urlsafe(50)
    else:
        raise ImproperlyConfigured('SECRET_KEY environment variable must be set when DEBUG is False.')

ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv('ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')
    if host.strip()
]
if _IS_TESTING and 'testserver' not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append('testserver')

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third-party packages
    'rest_framework',
    'corsheaders',

    # Local Modular Apps (9 Modules)
    'apps.accounts',
    'apps.vendors',
    'apps.tours',
    'apps.orders',
    'apps.payments',
    'apps.challenging',
    'apps.gamification',
    'apps.flash_sales',
    'apps.cms_chatbot',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'core.wsgi.application'

def resolve_conn_max_age(db_host='', db_port='', raw_conn_max_age='', is_testing=False):
    """Release PgBouncer/Supabase pooler connections after each request unless overridden."""
    if is_testing:
        return 0
    clean_age = str(raw_conn_max_age or '').strip()
    if clean_age:
        return max(0, int(clean_age))
    host = str(db_host or '').strip().lower()
    port = str(db_port or '').strip()
    if port == '6543' or 'pooler.supabase.com' in host:
        return 0
    return 60


_DB_HOST = os.getenv('DB_HOST', '127.0.0.1')
_DB_PORT = os.getenv('DB_PORT', '5432')

# Database Settings for Supabase PostgreSQL
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'postgres'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        'HOST': _DB_HOST,
        'PORT': _DB_PORT,
        # Default to 0 when connecting via Supabase PgBouncer so slots are
        # returned immediately after each request instead of hitting EMAXCONNSESSION.
        'CONN_MAX_AGE': resolve_conn_max_age(
            _DB_HOST,
            _DB_PORT,
            os.getenv('DB_CONN_MAX_AGE', ''),
            _IS_TESTING,
        ),
        'CONN_HEALTH_CHECKS': True,
        'DISABLE_SERVER_SIDE_CURSORS': True,
        'OPTIONS': {
            'connect_timeout': int(os.getenv('DB_CONNECT_TIMEOUT', '10')),
        },
    }
}

def build_caches(redis_url='', is_testing=False):
    """Return RedisCache when REDIS_URL is configured outside tests, else LocMemCache."""
    clean_url = (redis_url or '').strip()
    if is_testing or not clean_url:
        return {
            'default': {
                'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
                'LOCATION': 'sontra-reloop-local',
            }
        }
    return {
        'default': {
            'BACKEND': 'django.core.cache.backends.redis.RedisCache',
            'LOCATION': clean_url,
        }
    }


CACHES = build_caches(os.getenv('REDIS_URL', ''), _IS_TESTING)


# Django REST Framework Settings
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'core.authentication.SupabaseJWTAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ),
    'DEFAULT_PAGINATION_CLASS': 'common.pagination.StandardResultsSetPagination',
    'EXCEPTION_HANDLER': 'common.exceptions.custom_exception_handler',
    'DEFAULT_THROTTLE_RATES': {
        'agent_chat': os.getenv('AI_AGENT_CHAT_RATE', '30/min'),
        'auth_login': os.getenv('AUTH_LOGIN_RATE', '10/min'),
        'auth_register': os.getenv('AUTH_REGISTER_RATE', '5/min'),
        'auth_forgot_password': os.getenv('AUTH_FORGOT_PASSWORD_RATE', '5/min'),
        'auth_oauth': os.getenv('AUTH_OAUTH_RATE', '10/min'),
        'auth_refresh': os.getenv('AUTH_REFRESH_RATE', '20/min'),
    },
}

# CORS Configuration
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000',
    ).split(',')
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv('CSRF_TRUSTED_ORIGINS', '').split(',')
    if origin.strip()
]

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Internationalization
LANGUAGE_CODE = 'vi-vn'
TIME_ZONE = 'Asia/Ho_Chi_Minh'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Media uploads
MEDIA_URL = '/media/'
MEDIA_ROOT = Path(os.getenv('MEDIA_ROOT', str(BASE_DIR / 'media')))
# Set these on the backend only; the service key must never reach the browser.
SUPABASE_STORAGE_URL = os.getenv('SUPABASE_STORAGE_URL', '').rstrip('/')
SUPABASE_SERVICE_ROLE_KEY = os.getenv('SUPABASE_SERVICE_ROLE_KEY', '')
SUPABASE_TOUR_BUCKET = os.getenv('SUPABASE_TOUR_BUCKET', 'tour-images')
COMMUNITY_MEDIA_ROOT = BASE_DIR / 'community_uploads'

# Frontend URL & Google Apps Script Email Delivery
FRONTEND_BASE_URL = os.getenv('FRONTEND_BASE_URL', 'http://localhost:5173').strip().rstrip('/')
GOOGLE_APPS_SCRIPT_URL = os.getenv('GOOGLE_APPS_SCRIPT_URL', '').strip()
GOOGLE_APPS_SCRIPT_SECRET = os.getenv('GOOGLE_APPS_SCRIPT_SECRET', '').strip()
EMAIL_SENDER_NAME = os.getenv('EMAIL_SENDER_NAME', 'Sơn Trà REloop').strip()

# Supabase Storage (Private bucket signed URL generation)
SUPABASE_URL = os.getenv('SUPABASE_URL', '').strip().rstrip('/')
SUPABASE_SECRET_KEY = (
    os.getenv('SUPABASE_SECRET_KEY') or os.getenv('SUPABASE_SERVICE_ROLE_KEY') or ''
).strip()

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Production HTTP & Cookie Security Hardening
if not DEBUG and not _IS_TESTING:
    SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '31536000'))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    X_FRAME_OPTIONS = 'DENY'
