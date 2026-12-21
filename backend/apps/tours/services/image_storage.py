from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

import requests
from django.conf import settings
from django.core.files.storage import FileSystemStorage
from rest_framework.exceptions import APIException


class ImageStorageUnavailable(APIException):
    status_code = 503
    default_detail = 'Không thể lưu ảnh lúc này. Vui lòng thử lại sau.'


def save_tour_image(upload, extension):
    """Store once and return a URL shared by web and mobile."""
    filename = f'tour_{uuid4().hex[:16]}{extension}'
    origin = settings.SUPABASE_STORAGE_URL
    key = settings.SUPABASE_SERVICE_ROLE_KEY
    if origin or key:
        if not (origin and key):
            raise ImageStorageUnavailable('Kho ảnh chưa được cấu hình đầy đủ.')
        object_path = quote(f'{settings.SUPABASE_TOUR_BUCKET}/tours/{filename}', safe='/')
        try:
            response = requests.post(
                f'{origin}/storage/v1/object/{object_path}',
                headers={'Authorization': f'Bearer {key}', 'apikey': key,
                         'Content-Type': upload.content_type or 'application/octet-stream',
                         'x-upsert': 'false'},
                data=upload.read(), timeout=30,
            )
            response.raise_for_status()
        except requests.RequestException as exc:
            # Do not silently save to an ephemeral server when cloud storage fails.
            raise ImageStorageUnavailable() from exc
        return {'url': f'{origin}/storage/v1/object/public/{object_path}',
                'path': f'tours/{filename}', 'filename': filename}

    storage = FileSystemStorage(location=Path(settings.MEDIA_ROOT) / 'tours',
                                base_url=f"{settings.MEDIA_URL.rstrip('/')}/tours/")
    saved = storage.save(filename, upload)
    # A relative path avoids persisting localhost in the shared database.
    return {'url': storage.url(saved), 'path': storage.url(saved), 'filename': saved}
