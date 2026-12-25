import hashlib
import json
import logging

from django.core.cache import cache

logger = logging.getLogger(__name__)

TOUR_CACHE_TTL_SECONDS = 60
_VERSION_KEY = 'tours:public:version'


def get_tour_cache_version():
    """Return the current public tour cache version, initializing if absent."""
    cache.add(_VERSION_KEY, 1, timeout=None)
    version = cache.get(_VERSION_KEY)
    try:
        return int(version) if version is not None else 1
    except (TypeError, ValueError):
        cache.set(_VERSION_KEY, 1, timeout=None)
        return 1


def invalidate_public_tour_cache(tour_id=None, slug=None):
    """Bump public tour cache version and delete optional detail/slug keys."""
    try:
        try:
            version = cache.incr(_VERSION_KEY)
        except ValueError:
            version = get_tour_cache_version() + 1
            cache.set(_VERSION_KEY, version, timeout=None)

        if tour_id is not None:
            cache.delete(build_detail_cache_key(tour_id, version=version))
        if slug:
            cache.delete(build_slug_cache_key(slug, version=version))
        return version
    except Exception:
        logger.warning("Failed to invalidate public tour cache", exc_info=True)
        return None


def build_list_cache_key(difficulty=None, search=None, tour_type=None, limit=None, *, version=None):
    """Build a deterministic cache key for public tour list queries."""
    ver = version if version is not None else get_tour_cache_version()
    payload = json.dumps(
        [
            str(difficulty or '').strip(),
            str(search or '').strip(),
            str(tour_type or '').strip(),
            int(limit) if limit is not None else None,
        ],
        ensure_ascii=False,
    )
    digest = hashlib.sha256(payload.encode('utf-8')).hexdigest()[:16]
    return f'tours:public:v{ver}:list:{digest}'


def build_detail_cache_key(tour_id, *, version=None):
    """Build cache key for public tour detail by numeric ID."""
    ver = version if version is not None else get_tour_cache_version()
    return f'tours:public:v{ver}:detail:{int(tour_id)}'


def build_slug_cache_key(slug, *, version=None):
    """Build cache key for public tour detail by slug."""
    ver = version if version is not None else get_tour_cache_version()
    digest = hashlib.sha256(str(slug or '').encode('utf-8')).hexdigest()[:16]
    return f'tours:public:v{ver}:slug:{digest}'
