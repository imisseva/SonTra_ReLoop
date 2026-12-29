"""
Helpers for generating short-lived signed URLs for private Supabase Storage buckets.
"""

import logging
import os
from urllib.parse import quote

from django.conf import settings
import requests

logger = logging.getLogger(__name__)

_SUPABASE_SCHEME = 'supabase://'


def parse_private_storage_ref(value):
    """
    Parse a private storage reference formatted as `supabase://<bucket>/<object_path>`.
    Returns `(bucket, object_path)` or `(None, None)` if invalid or not a Supabase ref.
    """
    raw = (value or '').strip()
    if not raw.startswith(_SUPABASE_SCHEME):
        return None, None

    remainder = raw[len(_SUPABASE_SCHEME):].lstrip('/')
    if '/' not in remainder:
        return None, None

    bucket, object_path = remainder.split('/', 1)
    bucket = bucket.strip()
    object_path = object_path.strip().lstrip('/')
    if not bucket or not object_path:
        return None, None
    if '..' in object_path.split('/'):
        return None, None
    return bucket, object_path


def create_signed_url(bucket, object_path, expires_in=300):
    """
    Create a temporary signed URL for a private Supabase Storage object.
    Returns `(signed_url: str | None, error: str | None)`.
    """
    supabase_url = (
        getattr(settings, 'SUPABASE_URL', '') or os.getenv('SUPABASE_URL', '')
    ).strip().rstrip('/')
    secret_key = (
        getattr(settings, 'SUPABASE_SECRET_KEY', '')
        or os.getenv('SUPABASE_SECRET_KEY', '')
        or os.getenv('SUPABASE_SERVICE_ROLE_KEY', '')
    ).strip()

    if not supabase_url or not secret_key:
        return None, 'Chưa cấu hình SUPABASE_URL hoặc SUPABASE_SECRET_KEY trên máy chủ backend.'

    encoded_bucket = quote(bucket, safe='')
    encoded_path = quote(object_path, safe='/')
    endpoint = f'{supabase_url}/storage/v1/object/sign/{encoded_bucket}/{encoded_path}'

    try:
        response = requests.post(
            endpoint,
            json={'expiresIn': int(expires_in)},
            headers={
                'apikey': secret_key,
                'Authorization': f'Bearer {secret_key}',
                'Content-Type': 'application/json',
            },
            timeout=10,
        )
    except requests.RequestException:
        logger.warning('Supabase Storage signed URL request failed due to network/timeout error.')
        return None, 'Không thể kết nối tới Supabase Storage để lấy liên kết xem tệp.'

    if response.status_code >= 400:
        logger.warning('Supabase Storage sign returned HTTP %s for bucket=%s', response.status_code, bucket)
        return None, f'Supabase Storage từ chối cấp liên kết tạm thời (HTTP {response.status_code}).'

    try:
        data = response.json()
    except ValueError:
        return None, 'Phản hồi từ Supabase Storage không hợp lệ.'

    signed_path = (data.get('signedURL') or data.get('signedUrl') or '').strip()
    if not signed_path:
        return None, 'Supabase Storage không trả về đường dẫn ký tạm thời.'

    if signed_path.startswith('http://') or signed_path.startswith('https://'):
        return signed_path, None
    if signed_path.startswith('/storage/v1/'):
        return f'{supabase_url}{signed_path}', None
    if not signed_path.startswith('/'):
        signed_path = f'/{signed_path}'
    return f'{supabase_url}/storage/v1{signed_path}', None


def upload_public_image(data_bytes, object_path, content_type='image/jpeg'):
    """
    Upload an image to the configured public Supabase Storage bucket.
    Returns `(public_url: str | None, error: str | None)`.
    Returns `(None, None)` when Supabase Storage is not configured so callers can fall back to local storage.
    """
    origin = (getattr(settings, 'SUPABASE_STORAGE_URL', '') or os.getenv('SUPABASE_STORAGE_URL', '')).strip().rstrip('/')
    key = (
        getattr(settings, 'SUPABASE_SERVICE_ROLE_KEY', '')
        or os.getenv('SUPABASE_SERVICE_ROLE_KEY', '')
        or os.getenv('SUPABASE_SECRET_KEY', '')
    ).strip()
    if not origin and not key:
        return None, None
    if not origin or not key:
        return None, 'Kho ảnh Supabase chưa được cấu hình đầy đủ.'

    bucket = (getattr(settings, 'SUPABASE_TOUR_BUCKET', '') or 'community-images').strip()
    clean_path = quote(f'{bucket}/{object_path.lstrip("/")}', safe='/')
    try:
        response = requests.post(
            f'{origin}/storage/v1/object/{clean_path}',
            headers={
                'Authorization': f'Bearer {key}',
                'apikey': key,
                'Content-Type': content_type or 'application/octet-stream',
                'x-upsert': 'false',
            },
            data=data_bytes,
            timeout=30,
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        logger.warning('Supabase Storage public upload failed for %s: %s', clean_path, exc)
        return None, 'Không thể tải ảnh minh chứng lên kho lưu trữ. Vui lòng thử lại sau.'

    return f'{origin}/storage/v1/object/public/{clean_path}', None
