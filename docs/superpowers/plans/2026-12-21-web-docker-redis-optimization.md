# Web Performance, Redis-Ready Cache & Backend Docker Optimization Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Optimize SonTra ReLoop web loading performance (CSS/bundle/assets/API waterfall), add Redis-compatible tour API caching with proper invalidation, containerize `backend` with Gunicorn + Redis Compose for Railway, and configure `web` for Netlify CDN deployment.

**Architecture:** Frontend (`web/`) stays a static + SSR-prerendered Vite build deployed to Netlify (`web/netlify.toml`) with portal CSS split into lazy layouts, scoped `GoogleOAuthProvider`, compressed logo, non-blocking fonts, and fewer tour API calls. Backend (`backend/`) runs in Docker via Gunicorn (`backend/Dockerfile`) with `CACHES` auto-switching between `LocMemCache` (local/testing) and `RedisCache` (when `REDIS_URL` is provided in Docker Compose or Railway), backed by versioned tour cache keys and invalidation on every tour/schedule/booking/review mutation.

**Tech Stack:** Django 5.2+, DRF, Gunicorn, `redis` (Python), `django.core.cache.backends.redis.RedisCache`, Docker / Docker Compose (`python:3.12-slim`, `redis:7-alpine`), React 18, Vite 5, `sharp`, Netlify (`netlify.toml`), Apache JMeter 5.6.3.

**Spec:** Approved design from conversation (Gộp 1 lượt: Backend-only Docker + Redis-ready + Netlify Web optimization + JMeter Before/After).

## Global Constraints

- Preserve `{"status": "success", "data": [...]}` response shape on `GET /api/v1/tours/` (Web and Mobile call `Array.isArray(res.data.data)`).
- Keep `_IS_TESTING` (`'test' in sys.argv`) using `LocMemCache`, never real Redis, so `cache.clear()` in tests cannot touch live Redis or fail when Redis is offline.
- Do not break SSR prerendering (`npm run build` in `web/`) or any existing tests in `web/tests/` (49 tests) and `backend/apps/tours/test_walking_route.py` (4 tests).
- Keep `tokens.css`, `ui.css`, `app.css`, `material.css`, and `motion.css` in `web/src/index.css` so `--sr-*` tokens and public pages render identically.

## Review Focus

- Missing `REDIS_URL` or offline Redis in local dev must seamlessly fall back to `LocMemCache` instead of crashing Django startup.
- Invalid `?limit=` query params (`limit=abc`, `limit=-5`, `limit=99999`) on `GET /api/v1/tours/` must be ignored or clamped cleanly without raising `ValueError`.
- Booking creation, refund slot release, schedule creation/ready transition, tour create/edit/delete, and admin/customer review moderation must all invalidate public tour cache so stale `remaining_slots` or hidden tours are never served past invalidation.
- Moving `GoogleOAuthProvider` out of `main.jsx` and `entry-server.jsx` into `AuthLayout.jsx` must keep `auth-render.test.mjs` and `seo-prerender.test.mjs` passing with 0 Google SDK initialization when `VITE_GOOGLE_CLIENT_ID` is empty.
- Netlify SPA fallback (`/* -> /index.html 200`) must NOT override prerendered static files (`/tour/index.html`, `/tour/<slug>/index.html`, `/partner/index.html`).

---

### Task 1: Backend `CACHES` Auto-Switch, `CSRF_TRUSTED_ORIGINS`, and Production Dependencies

**Files:**
- Modify: `backend/requirements.txt`
- Modify: `backend/.env.example`
- Modify: `backend/core/settings.py:22-145`
- Test: `backend/apps/tours/test_cache_settings.py`

**Interfaces:**
- Produces: `build_caches(redis_url: str, is_testing: bool) -> dict` in `backend/core/settings.py`.
- Produces: `CSRF_TRUSTED_ORIGINS` list in `backend/core/settings.py` from `CSRF_TRUSTED_ORIGINS` env var.

- [ ] **Step 1: Write the failing test in `backend/apps/tours/test_cache_settings.py`**

```python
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `backend\venv\Scripts\python.exe backend\manage.py test apps.tours.test_cache_settings --verbosity=2`
Expected: FAIL with `ImportError: cannot import name 'build_caches' from 'core.settings'`.

- [ ] **Step 3: Update `backend/requirements.txt`, `backend/.env.example`, and `backend/core/settings.py`**

1. Append `redis>=5.0` and `gunicorn>=23.0` to `backend/requirements.txt`.
2. Add `REDIS_URL=` and `CSRF_TRUSTED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173` documentation lines to `backend/.env.example`.
3. In `backend/core/settings.py`, define `build_caches(redis_url: str, is_testing: bool) -> dict` returning `LocMemCache` when `is_testing` or `not redis_url.strip()`, and `django.core.cache.backends.redis.RedisCache` with `LOCATION: redis_url.strip()` otherwise; assign `CACHES = build_caches(os.getenv('REDIS_URL', ''), _IS_TESTING)`.
4. In `backend/core/settings.py`, add `CSRF_TRUSTED_ORIGINS` parsed from `os.getenv('CSRF_TRUSTED_ORIGINS', '')` (comma-separated, stripped).

- [ ] **Step 4: Install `redis` in `backend/venv` (if not present) and run test to verify it passes**

Run: `backend\venv\Scripts\pip.exe install "redis>=5.0" && backend\venv\Scripts\python.exe backend\manage.py test apps.tours.test_cache_settings --verbosity=2`
Expected: PASS (4 tests OK).

- [ ] **Step 5: Commit**

```bash
git add backend/requirements.txt backend/.env.example backend/core/settings.py backend/apps/tours/test_cache_settings.py
git commit -m "chore(backend): add Redis-ready CACHES auto-switch, CSRF env, and gunicorn/redis deps"
```

---

### Task 2: Public Tour API Versioned Caching, `?limit=`, `recent_reviews`, and Mutation Invalidation

**Files:**
- Create: `backend/apps/tours/services/tour_cache.py`
- Modify: `backend/apps/tours/services/tour_service.py` (`get_published_tours`, `get_recent_approved_reviews`, plus invalidation in `create_vendor_tour`, `update_vendor_tour`, `delete_vendor_tour`, `create_tour_schedule`, `book_tour_slot`, `create_tour_review`, `edit_tour_review`)
- Modify: `backend/apps/tours/services/tour_review_service.py:56-96` (`review`)
- Modify: `backend/apps/tours/services/customer_review_admin_service.py:213-290` (`moderate_review`)
- Modify: `backend/apps/tours/services/schedule_lifecycle.py:10-49` (`mark_schedule_ready`)
- Modify: `backend/apps/payments/services/refund_service.py:203-227` (`_release_booking_slots`)
- Modify: `backend/apps/tours/views/tour_views.py:37-106` (`PublicTourListView`, `PublicTourDetailView`, `PublicTourBySlugView`)
- Test: `backend/apps/tours/test_public_cache.py`

**Interfaces:**
- Produces in `backend/apps/tours/services/tour_cache.py`:
  - `TOUR_CACHE_TTL_SECONDS = 60`
  - `get_tour_cache_version() -> int`
  - `invalidate_public_tour_cache(tour_id=None, slug=None) -> int`
  - `build_list_cache_key(difficulty=None, search=None, tour_type=None, limit=None) -> str`
  - `build_detail_cache_key(tour_id) -> str`
  - `build_slug_cache_key(slug) -> str`
- Produces in `TourService`:
  - `get_published_tours(cls, difficulty=None, search=None, tour_type=None, limit=None) -> list[dict]`
  - `get_recent_approved_reviews(cls, tour_id, limit=5) -> list[dict]`

- [ ] **Step 1: Write the failing test in `backend/apps/tours/test_public_cache.py`**

```python
from unittest.mock import patch
from django.core.cache import cache
from django.test import SimpleTestCase
from rest_framework.test import APIRequestFactory

from apps.tours.services.tour_cache import (
    build_list_cache_key,
    get_tour_cache_version,
    invalidate_public_tour_cache,
)
from apps.tours.views.tour_views import (
    PublicTourBySlugView,
    PublicTourDetailView,
    PublicTourListView,
)


class PublicTourCacheTests(SimpleTestCase):
    def setUp(self):
        cache.clear()
        self.factory = APIRequestFactory()

    @patch('apps.tours.views.tour_views.TourService.get_published_tours')
    def test_list_view_caches_response_and_forwards_valid_limit(self, mock_list):
        mock_list.return_value = [{'id': 1, 'title': 'Tour A'}]
        view = PublicTourListView.as_view()

        req1 = self.factory.get('/api/v1/tours/', {'limit': '4'})
        res1 = view(req1)
        req2 = self.factory.get('/api/v1/tours/', {'limit': '4'})
        res2 = view(req2)

        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data, {'status': 'success', 'data': [{'id': 1, 'title': 'Tour A'}]})
        self.assertEqual(res2.data, res1.data)
        self.assertIn('max-age=30', res1['Cache-Control'])
        mock_list.assert_called_once_with(difficulty=None, search=None, tour_type=None, limit=4)

    @patch('apps.tours.views.tour_views.TourService.get_published_tours')
    def test_list_view_ignores_invalid_limit(self, mock_list):
        mock_list.return_value = []
        view = PublicTourListView.as_view()
        view(self.factory.get('/api/v1/tours/', {'limit': 'abc'}))
        view(self.factory.get('/api/v1/tours/', {'limit': '-2'}))
        self.assertEqual(mock_list.call_args_list[0].kwargs['limit'], None)
        self.assertEqual(mock_list.call_args_list[1].kwargs['limit'], None)

    @patch('apps.tours.views.tour_views.TourService.get_recent_approved_reviews')
    @patch('apps.tours.views.tour_views.TourService.get_tour_detail')
    def test_detail_view_embeds_recent_reviews_and_caches(self, mock_detail, mock_reviews):
        mock_detail.return_value = {'id': 33, 'title': 'Bàn Cờ', 'is_expired': False}
        mock_reviews.return_value = [{'id': 9, 'rating': 5, 'comment': 'Đẹp'}]
        view = PublicTourDetailView.as_view()

        res1 = view(self.factory.get('/api/v1/tours/33/'), pk=33)
        res2 = view(self.factory.get('/api/v1/tours/33/'), pk=33)

        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data['data']['recent_reviews'], [{'id': 9, 'rating': 5, 'comment': 'Đẹp'}])
        self.assertEqual(res2.data, res1.data)
        mock_detail.assert_called_once_with(33)
        mock_reviews.assert_called_once_with(33, limit=5)

    @patch('apps.tours.views.tour_views.TourService.get_recent_approved_reviews')
    @patch('apps.tours.views.tour_views.TourService.get_published_tour_by_slug')
    def test_slug_view_embeds_recent_reviews_and_caches(self, mock_slug, mock_reviews):
        mock_slug.return_value = {'id': 33, 'slug': 'ban-co', 'title': 'Bàn Cờ'}
        mock_reviews.return_value = []
        view = PublicTourBySlugView.as_view()

        res1 = view(self.factory.get('/api/v1/tours/slug/ban-co/'), slug='ban-co')
        res2 = view(self.factory.get('/api/v1/tours/slug/ban-co/'), slug='ban-co')

        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data['data']['recent_reviews'], [])
        self.assertEqual(res2.data, res1.data)
        mock_slug.assert_called_once_with('ban-co')
        mock_reviews.assert_called_once_with(33, limit=5)

    def test_invalidation_bumps_version_and_changes_list_key(self):
        v1 = get_tour_cache_version()
        k1 = build_list_cache_key(difficulty='easy', limit=4)
        v2 = invalidate_public_tour_cache(tour_id=33, slug='ban-co')
        k2 = build_list_cache_key(difficulty='easy', limit=4)
        self.assertGreater(v2, v1)
        self.assertNotEqual(k1, k2)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `backend\venv\Scripts\python.exe backend\manage.py test apps.tours.test_public_cache --verbosity=2`
Expected: FAIL with `ModuleNotFoundError: No module named 'apps.tours.services.tour_cache'`.

- [ ] **Step 3: Implement `backend/apps/tours/services/tour_cache.py`**

Implement `TOUR_CACHE_TTL_SECONDS = 60`, `get_tour_cache_version()`, `invalidate_public_tour_cache(tour_id=None, slug=None)`, `build_list_cache_key(...)` (SHA256 hash of normalized filter tuple), `build_detail_cache_key(tour_id)`, and `build_slug_cache_key(slug)` using `django.core.cache.cache` (`cache.add` / `cache.incr` with fallback `cache.set` on `ValueError`).

- [ ] **Step 4: Implement `limit` + `get_recent_approved_reviews` + invalidation hooks**

1. In `backend/apps/tours/services/tour_service.py`:
   - Update `get_published_tours(cls, difficulty=None, search=None, tour_type=None, limit=None)` to slice `qs = qs[:limit]` when `limit` is a positive int (`1 <= int(limit) <= 50`).
   - Add `get_recent_approved_reviews(cls, tour_id, limit=5)` querying `Reviews.objects.filter(tour_id=int(tour_id), status='approved').select_related('customer', 'guide__user').order_by('-created_at', '-id')[:limit]` and returning list of review dicts (`id`, `tour_id`, `customer_name` masked via `mask_customer_name`, `rating`, `tour_rating`, `guide_rating`, `guide_id`, `guide_name`, `tour_tags`, `guide_tags`, `low_rating_reasons`, `edited_at`, `comment`, `images`, `vendor_reply`, `replied_at`, `created_at`).
   - Call `invalidate_public_tour_cache(...)` after successful DB write in `create_vendor_tour`, `update_vendor_tour`, `delete_vendor_tour`, `create_tour_schedule`, `book_tour_slot`, `create_tour_review`, `edit_tour_review`.
2. Call `invalidate_public_tour_cache(...)` after successful DB commit/write in `TourReviewService.review`, `CustomerReviewAdminService.moderate_review`, `mark_schedule_ready`, and `_release_booking_slots`.
3. In `backend/apps/tours/views/tour_views.py`:
   - `PublicTourListView.get`: parse optional `limit` query param (positive int clamped `1..50`, invalid values -> `None`), check `cache.get(key)`, on miss call `TourService.get_published_tours(..., limit=limit)` and `cache.set(key, tours, TOUR_CACHE_TTL_SECONDS)`, return `Response` with `Cache-Control: public, max-age=30`.
   - `PublicTourDetailView.get` and `PublicTourBySlugView.get`: check `cache.get(key)`, on miss fetch tour, embed `recent_reviews = TourService.get_recent_approved_reviews(tour['id'], limit=5)` on a copy, `cache.set(key, tour, TOUR_CACHE_TTL_SECONDS)` (only when found & not expired), return `Response` with `Cache-Control: public, max-age=30`.

- [ ] **Step 5: Run backend tests to verify they pass**

Run: `backend\venv\Scripts\python.exe backend\manage.py test apps.tours.test_cache_settings apps.tours.test_public_cache apps.tours.test_walking_route --verbosity=2`
Expected: PASS (all tests pass).

- [ ] **Step 6: Commit**

```bash
git add backend/apps/tours/services/tour_cache.py backend/apps/tours/services/tour_service.py backend/apps/tours/services/tour_review_service.py backend/apps/tours/services/customer_review_admin_service.py backend/apps/tours/services/schedule_lifecycle.py backend/apps/payments/services/refund_service.py backend/apps/tours/views/tour_views.py backend/apps/tours/test_public_cache.py
git commit -m "perf(tours): add versioned public tour cache, limit query, recent_reviews, and invalidation"
```

---

### Task 3: Backend Dockerization (`backend/Dockerfile`, `.dockerignore`, `docker-compose.yml`)

**Files:**
- Create: `backend/Dockerfile`
- Create: `backend/.dockerignore`
- Create: `docker-compose.yml`

**Interfaces:**
- Produces: Docker image for `backend` serving `core.wsgi:application` via Gunicorn on `0.0.0.0:${PORT:-8000}`.
- Produces: Local `docker-compose.yml` running `redis` (`redis:7-alpine`) + `backend` (`REDIS_URL=redis://redis:6379/1`, port `8000:8000`).

- [ ] **Step 1: Create `backend/.dockerignore`**

Exclude `venv/`, `.venv/`, `__pycache__/`, `*.pyc`, `*.pyo`, `.env`, `.env.*`, `qa_backend*.log`, `media/`, `community_uploads/`, `.pytest_cache/`.

- [ ] **Step 2: Create `backend/Dockerfile`**

- Base image: `python:3.12-slim`
- Env: `PYTHONDONTWRITEBYTECODE=1`, `PYTHONUNBUFFERED=1`, `PORT=8000`, `GUNICORN_WORKERS=2`
- `WORKDIR /app`
- Install OS runtime deps needed only if `psycopg2-binary`/`Pillow` require (`libpq5` + clean apt lists), copy `requirements.txt`, `pip install --no-cache-dir -r requirements.txt`
- Copy `backend/` source, create non-root user `appuser`, switch `USER appuser`
- `EXPOSE 8000`
- `HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.getenv(\"PORT\", \"8000\")}/', timeout=3)" || exit 1`
- `CMD ["sh", "-c", "gunicorn core.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers ${GUNICORN_WORKERS:-2} --threads 4 --timeout 60 --access-logfile -"]`

- [ ] **Step 3: Create `docker-compose.yml` at repository root**

Define 2 services (`redis` using `redis:7-alpine` with healthcheck `redis-cli ping`, and `backend` built from `./backend` with `env_file: ./backend/.env`, `REDIS_URL=redis://redis:6379/1`, `ports: ["8000:8000"]`, `depends_on: redis: condition: service_healthy`).

- [ ] **Step 4: Validate Compose config and build/verify backend container**

Run: `docker compose config`
Expected: Valid YAML output with `redis` and `backend` services.
Run: `docker compose up -d --build` (if Docker Desktop daemon is running) and probe `http://localhost:8000/api/v1/tours/` twice with `Invoke-WebRequest` to confirm 200 OK and Redis cache populated.

- [ ] **Step 5: Commit**

```bash
git add backend/Dockerfile backend/.dockerignore docker-compose.yml
git commit -m "build(docker): containerize Django backend with Gunicorn and Redis Compose"
```

---

### Task 4: Netlify Config & Frontend Asset/Font/API-Waterfall Optimizations

**Files:**
- Create: `web/netlify.toml`
- Modify: `web/index.html:29-36`
- Modify: `web/scripts/optimize-images.mjs`
- Modify: `web/src/components/BrandLogo.jsx`
- Modify: `web/src/features/trekking/pages/PublicTourDetailPage.jsx:100-118`
- Modify: `web/src/features/dashboard/pages/DashboardFigmaPage.jsx:101-110`
- Test: `web/tests/tour-detail-reviews.test.mjs`, `web/tests/seo-prerender.test.mjs`

**Interfaces:**
- Produces: `web/netlify.toml` with `base = "web"`, `command = "npm run build"`, `publish = "dist"`, immutable cache headers for `/assets/*` and `/images/*`, SPA fallback `/* -> /index.html` (`status = 200`).
- Produces: Optimized `/assets/logoTH.webp` and compressed `/assets/logoTH.png` (<= 25 KB) rendered via `<BrandLogo />`.

- [ ] **Step 1: Write the failing test in `web/tests/tour-detail-reviews.test.mjs`**

Test that `PublicTourDetailPage` uses `payload.recent_reviews` when provided by `/tours/slug/:slug/` without triggering an extra `GET /tours/:id/reviews/` call, and still calls `GET /tours/:id/reviews/` when `recent_reviews` is absent. Also verify in `web/tests/seo-prerender.test.mjs` that `/assets/logoTH.webp` exists and `logoTH.png` is smaller than before (`< 30 * 1024` bytes).

- [ ] **Step 2: Run tests to verify failure**

Run: `Push-Location web; node --test tests/tour-detail-reviews.test.mjs; Pop-Location`
Expected: FAIL because `PublicTourDetailPage` still unconditionally fires `/tours/:id/reviews/`.

- [ ] **Step 3: Create `web/netlify.toml` and update `web/index.html`**

1. Write `web/netlify.toml`:
   - `[build]` `base = "web"`, `command = "npm run build"`, `publish = "dist"`
   - `[[headers]]` for `/assets/*` and `/images/*` (`Cache-Control = "public, max-age=31536000, immutable"`)
   - `[[headers]]` for `/*.html` (`Cache-Control = "public, max-age=0, must-revalidate"`)
   - `[[redirects]]` `from = "/*"`, `to = "/index.html"`, `status = 200`
2. In `web/index.html`, convert Google Fonts `<link rel="stylesheet">` to non-blocking `media="print" onload="this.media='all'"` + `<noscript>` fallback.

- [ ] **Step 4: Optimize `logoTH.png` and update `BrandLogo.jsx`**

1. Extend `web/scripts/optimize-images.mjs` to resize/compress `public/assets/logoTH.png` (max width 256px, optimized PNG + `logoTH.webp`) and include it in `imageManifest.json`. Run `Push-Location web; npm run optimize-images; Pop-Location`.
2. Update `web/src/components/BrandLogo.jsx` to render `<picture><source type="image/webp" srcSet="/assets/logoTH.webp" /><img src="/assets/logoTH.png" width="48" height="48" decoding="async" ... /></picture>`.

- [ ] **Step 5: Eliminate waterfall in `PublicTourDetailPage.jsx` & add `?limit=4` in `DashboardFigmaPage.jsx`**

1. In `web/src/features/trekking/pages/PublicTourDetailPage.jsx`, if `Array.isArray(payload.recent_reviews)`, set `setReviews(payload.recent_reviews.slice(0, 5))` and skip `/tours/${payload.id}/reviews/`; otherwise keep the existing fallback request.
2. In `web/src/features/dashboard/pages/DashboardFigmaPage.jsx`, pass `{ params: { limit: 4 } }` to `api.get("/tours/", ...)`.

- [ ] **Step 6: Run tests and verify**

Run: `Push-Location web; npm test; Pop-Location`
Expected: All web tests PASS.

- [ ] **Step 7: Commit**

```bash
git add web/netlify.toml web/index.html web/scripts/optimize-images.mjs web/public/assets/logoTH.png web/public/assets/logoTH.webp web/src/data/imageManifest.json web/src/components/BrandLogo.jsx web/src/features/trekking/pages/PublicTourDetailPage.jsx web/src/features/dashboard/pages/DashboardFigmaPage.jsx web/tests/tour-detail-reviews.test.mjs web/tests/seo-prerender.test.mjs
git commit -m "perf(web): add Netlify SPA/cache config, compress logo, non-blocking fonts, and cut tour waterfall"
```

---

### Task 5: Split Portal CSS & Scope `GoogleOAuthProvider` Out of Public Entry

**Files:**
- Modify: `web/src/index.css:1-16`
- Modify: `web/src/main.jsx:1-33`
- Modify: `web/src/entry-server.jsx:1-76`
- Modify: `web/src/layouts/AuthLayout.jsx:1-9`
- Modify: `web/src/layouts/UserDashboardLayout.jsx:1-35`
- Modify: `web/src/features/dashboard/pages/UserTripChatPage.jsx:1-30`
- Modify: `web/src/layouts/VendorDashboardLayout.jsx:1-35`
- Modify: `web/src/layouts/AdminLayout.jsx:1-35`

**Interfaces:**
- Produces: Slim `web/src/index.css` importing only `tailwindcss`, `tokens.css`, `ui.css`, `app.css`, `material.css`, `motion.css`.
- Produces: Lazy portal CSS loaded strictly inside `AuthLayout`, `UserDashboardLayout`, `UserTripChatPage`, `VendorDashboardLayout`, and `AdminLayout`.

- [ ] **Step 1: Record current CSS bundle size before change**

Run: `Get-ChildItem -Path "web\dist\assets\*.css" | Select-Object Name, Length`
Note the baseline `index-*.css` size (`~376 KB`).

- [ ] **Step 2: Move portal CSS imports and `GoogleOAuthProvider`**

1. Remove `@import './styles/auth.css'`, `user-figma.css`, `user-dashboard.css`, `user-saas.css`, `trip-chat.css`, `vendor-saas.css`, `admin-saas.css`, `admin-figma.css` from `web/src/index.css`.
2. In `web/src/layouts/AuthLayout.jsx`, import `'../styles/auth.css'` and wrap `{children}` with `<GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>`.
3. Remove `GoogleOAuthProvider` wrapper/import from `web/src/main.jsx` and `web/src/entry-server.jsx`.
4. Import `'../styles/user-figma.css'`, `'../styles/user-dashboard.css'`, `'../styles/user-saas.css'` in `web/src/layouts/UserDashboardLayout.jsx`.
5. Import `'../../../styles/trip-chat.css'` in `web/src/features/dashboard/pages/UserTripChatPage.jsx`.
6. Import `'../styles/vendor-saas.css'` in `web/src/layouts/VendorDashboardLayout.jsx`.
7. Import `'../styles/admin-saas.css'` and `'../styles/admin-figma.css'` in `web/src/layouts/AdminLayout.jsx`.

- [ ] **Step 3: Rebuild and run full web test suite (including `auth-render.test.mjs` and `seo-prerender.test.mjs`)**

Run: `Push-Location web; npm run build; npm test; Pop-Location`
Expected: Build succeeds, all tests PASS, and `web/dist/assets/index-*.css` shrinks significantly compared to `376.3 KB`.

- [ ] **Step 4: Commit**

```bash
git add web/src/index.css web/src/main.jsx web/src/entry-server.jsx web/src/layouts/AuthLayout.jsx web/src/layouts/UserDashboardLayout.jsx web/src/features/dashboard/pages/UserTripChatPage.jsx web/src/layouts/VendorDashboardLayout.jsx web/src/layouts/AdminLayout.jsx
git commit -m "perf(web): split portal CSS into lazy layouts and scope GoogleOAuthProvider to auth"
```

---

### Task 6: Organize JMeter Evidence, Upgrade Test Plan, Re-Benchmark Docker + Web, and Update Report

**Files:**
- Create: `QA_TESTING/performance/baseline/sontra-web-performance.jmx` (copy of `d:\sontra-web-performance.jmx`)
- Create: `QA_TESTING/performance/baseline/results.jtl` (copy of `d:\results.jtl`)
- Create: `QA_TESTING/performance/sontra-web-performance.jmx`
- Create/Update: `QA_TESTING/performance/PERFORMANCE_REPORT.md` (and sync `d:\PERFORMANCE_REPORT.md` if desired)

- [ ] **Step 1: Archive original baseline files into `QA_TESTING/performance/baseline/`**

Copy `d:\sontra-web-performance.jmx` and `d:\results.jtl` into `QA_TESTING/performance/baseline/`.

- [ ] **Step 2: Author improved `QA_TESTING/performance/sontra-web-performance.jmx`**

- Add `SetupThreadGroup` (`1` thread, `1` loop) calling `GET /api/v1/tours/` to warm up DB/Redis before measurements.
- Move `UniformRandomTimer` under page samplers only (not before `Main JS asset` / `Main CSS asset`).
- Update `JSONPostProcessor` for `TOUR_ID` to `match_numbers=0` (random tour from `$.data[*].id`) and add `JSONPathAssertion` asserting `$.status == "success"`.
- Remove silent `IfController` skipping on `NOT_FOUND` so missing tour ID fails visibly.

- [ ] **Step 3: Run Docker Backend (`docker compose up -d --build`) + Vite Preview (`npm run preview -- --port 4173 --strictPort`) and run JMeter**

Run JMeter (if installed on the host) against `QA_TESTING/performance/sontra-web-performance.jmx` writing `QA_TESTING/performance/results.jtl` and `QA_TESTING/performance/report/`. Record exact bundle sizes (`web/dist/assets`) and JMeter Before vs After metrics.

- [ ] **Step 4: Write accurate `QA_TESTING/performance/PERFORMANCE_REPORT.md`**

Include:
- Exact baseline findings (including the true root cause of `413–566 ms` first-iteration cold DB connection in `results.jtl`).
- Exact post-optimization bundle sizes (`index-*.css`, `logoTH`, initial JS) and JMeter Before vs After numbers (observed from tool output only).
- Netlify + Railway + Docker deployment checklist (`VITE_API_BASE_URL`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `REDIS_URL`).

- [ ] **Step 5: Commit**

```bash
git add QA_TESTING/performance/
git commit -m "docs(qa): archive JMeter baseline, upgrade test plan, and publish Before/After report"
```
