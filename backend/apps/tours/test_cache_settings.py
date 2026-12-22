from django.conf import settings
from django.test import SimpleTestCase

from core.settings import build_caches


class CacheSettingsTests(SimpleTestCase):
    def test_testing_always_uses_locmem_even_with_redis_url(self):
        cfg = build_caches('redis://localhost:6379/1', is_testing=True)
        self.assertEqual(
            cfg['default']['BACKEND'],
            'django.core.cache.backends.locmem.LocMemCache',
        )

    def test_empty_redis_url_falls_back_to_locmem(self):
        cfg = build_caches('', is_testing=False)
        self.assertEqual(
            cfg['default']['BACKEND'],
            'django.core.cache.backends.locmem.LocMemCache',
        )

    def test_non_empty_redis_url_uses_django_redis_cache_when_not_testing(self):
        cfg = build_caches('redis://redis:6379/1', is_testing=False)
        self.assertEqual(
            cfg['default']['BACKEND'],
            'django.core.cache.backends.redis.RedisCache',
        )
        self.assertEqual(cfg['default']['LOCATION'], 'redis://redis:6379/1')

    def test_active_settings_use_locmem_during_test_run(self):
        self.assertEqual(
            settings.CACHES['default']['BACKEND'],
            'django.core.cache.backends.locmem.LocMemCache',
        )
