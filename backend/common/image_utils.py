from io import BytesIO
from django.core.files.base import ContentFile
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError


def sanitize_uploaded_image(
    upload,
    *,
    max_bytes=8 * 1024 * 1024,
    max_pixels=24_000_000,
    max_dimension=None,
    allow_gif=False,
    field_name='image',
):
    """
    Validate an uploaded image by decoding its actual bytes with Pillow,
    stripping EXIF/metadata, and re-encoding to a safe raster format.
    Returns (ContentFile, safe_extension_with_dot, content_type).
    """
    if getattr(upload, 'size', 0) > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise ValidationError({field_name: f'Ảnh không được vượt quá {limit_mb} MB.'})

    formats = ('JPEG', 'PNG', 'WEBP', 'GIF') if allow_gif else ('JPEG', 'PNG', 'WEBP')
    try:
        upload.seek(0)
        with Image.open(upload, formats=formats) as source:
            if source.width * source.height > max_pixels:
                raise ValidationError({field_name: 'Ảnh có độ phân giải quá lớn.'})

            if allow_gif and source.format == 'GIF':
                source.load()
                upload.seek(0)
                raw = upload.read()
                return ContentFile(raw, name='image.gif'), '.gif', 'image/gif'

            image = ImageOps.exif_transpose(source)
            if max_dimension:
                image.thumbnail((max_dimension, max_dimension))

            has_alpha = image.mode in ('RGBA', 'LA') or (
                image.mode == 'P' and 'transparency' in image.info
            )
            image.info.clear()
            output = BytesIO()
            if has_alpha:
                image = image.convert('RGBA')
                image.save(output, format='PNG', optimize=True)
                return ContentFile(output.getvalue(), name='image.png'), '.png', 'image/png'

            image = image.convert('RGB')
            image.save(output, format='JPEG', quality=88, optimize=True)
            return ContentFile(output.getvalue(), name='image.jpg'), '.jpg', 'image/jpeg'
    except ValidationError:
        raise
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        allowed_label = 'JPG, PNG, WebP hoặc GIF' if allow_gif else 'JPG, PNG hoặc WebP'
        raise ValidationError({field_name: f'Hãy chọn ảnh {allowed_label} hợp lệ.'}) from exc
