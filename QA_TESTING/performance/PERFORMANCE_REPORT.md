# SonTra ReLoop — Performance, Docker & Netlify Optimization Report

- **Date:** 2026-12-21
- **Baseline JMeter evidence:** `QA_TESTING/performance/baseline/sontra-web-performance.jmx`, `QA_TESTING/performance/baseline/results.jtl`
- **Updated JMeter plan (v2):** `QA_TESTING/performance/sontra-web-performance.jmx`

## 1. Baseline Findings (JMeter 5.6.3 on Dev Server + SPA Build)

- **Workload:** 25 frontend users + 15 API users × 8 loops = **1,440 samples**, 0 errors, ~20.8s, **69.3 req/s**.
- **True API bottleneck identified from `baseline/results.jtl`:**
  - First-iteration requests per thread (`Public API 2-1`..`2-11`, `Connect = 1–2 ms`) took **413–566 ms** on `GET /api/v1/tours/`, while subsequent requests on the same threads dropped to **178–248 ms** (matching `GET /api/v1/tours/33/` at **174–243 ms**).
  - Cause: cold PostgreSQL/Supabase connection setup per `runserver` thread (`CONN_MAX_AGE = 60`), not N+1 ORM queries (`TourService._tours_with_relations()` already used `select_related` and `prefetch_related`).
- **Frontend baseline issues identified:**
  - Initial `index-*.css` bundled all portals (`385.31 kB` / `376.3 KiB` raw, `59.88 kB` gzip).
  - `GoogleOAuthProvider` wrapped the entire app in `main.jsx` and `entry-server.jsx`.
  - `/assets/logoTH.png` was `177.2 KB` unoptimized.
  - Google Fonts stylesheet blocked initial render in `web/index.html`.
  - `PublicTourDetailPage` chained a second sequential request (`/tours/:id/reviews/`), and `DashboardFigmaPage` fetched all tours to slice 4.

## 2. Implemented Optimizations

1. **Backend (`backend/`) — Docker + Gunicorn + Redis-ready Cache:**
   - `backend/core/settings.py`: `build_caches()` auto-selects `django.core.cache.backends.redis.RedisCache` when `REDIS_URL` is configured outside tests, and falls back to `LocMemCache` in tests (`_IS_TESTING`) or when `REDIS_URL` is empty. Added `CSRF_TRUSTED_ORIGINS` env parsing.
   - `backend/apps/tours/services/tour_cache.py` & `tour_views.py`: Versioned caching (`60s` TTL, `Cache-Control: public, max-age=30`) for `GET /api/v1/tours/`, `GET /api/v1/tours/<id>/`, and `GET /api/v1/tours/slug/<slug>/`, optional `?limit=` (clamped `1..50`), embedded `recent_reviews` (5 items) in detail/slug responses, and automatic version invalidation across tour/schedule/booking/refund/review mutations.
   - `backend/Dockerfile` + `docker-compose.yml`: `python:3.12-slim` running Gunicorn (`--workers 2 --threads 4`) + `redis:7-alpine`.
2. **Frontend (`web/`) — Netlify + Bundle/Asset Split:**
   - `web/netlify.toml`: `npm run build` (SSR prerender), immutable asset caching (`/assets/*`, `/images/*`), SPA fallback (`/* -> /index.html 200`).
   - Split portal CSS (`auth`, `user-*`, `trip-chat`, `vendor-saas`, `admin-*`) into lazy layouts/pages and scoped `GoogleOAuthProvider` to `AuthLayout.jsx`.
   - Compressed `/assets/logoTH.png` (`177.2 KB -> 18.3 KB`) + generated `/assets/logoTH.webp` (`18.6 KB`), switched Google Fonts to non-blocking load, removed review waterfall in `PublicTourDetailPage`, and passed `{ params: { limit: 4 } }` in `DashboardFigmaPage`.

## 3. Observed Before vs After Measurements

### Frontend Bundle & Assets (`web/dist`)

| Asset | Before | After | Reduction |
|---|---:|---:|---:|
| Initial `index-*.css` (raw) | `385.31 kB` | `147.60 kB` | **-61.7%** |
| Initial `index-*.css` (gzip) | `59.88 kB` | `24.83 kB` | **-58.5%** |
| Initial `index-*.js` (raw) | `174,260 B` | `172,456 B` | `-1.0%` |
| `/assets/logoTH.png` | `177.2 KB` | `18.3 KB` | **-89.7%** |

### Backend Public Tour API (15 concurrent clients × 8 loops = 120 requests/endpoint)

> **Note:** `jmeter` CLI is not installed on this Windows host, so the **After** numbers below were measured via a live Node.js 15-concurrency HTTP benchmark against `docker compose` (`Gunicorn` + `Redis 7`, localhost:8000) after warm-up, rather than JMeter.

| Endpoint | Baseline (JMeter `runserver`) | After (Docker Gunicorn + Redis, Node 15-concurrency) |
|---|---|---|
| `GET /api/v1/tours/` | Mean `237.9 ms`, p95 `483.6 ms`, Max `566 ms`, `7.55 req/s` | Mean `14.77 ms`, p95 `32.88 ms`, Max `42.28 ms`, `937.8 req/s` |
| `GET /api/v1/tours/33/` | Mean `203.7 ms`, p95 `238.0 ms`, Max `259 ms`, `7.70 req/s` | Mean `11.96 ms`, p95 `16.98 ms`, Max `18.76 ms`, `1,149.7 req/s` |
| `GET /api/v1/tours/?limit=4` | N/A | Mean `14.07 ms`, p95 `19.21 ms`, Max `20.31 ms`, `1,008.4 req/s` |
| `GET /api/v1/tours/slug/.../` | N/A | Mean `14.39 ms`, p95 `20.15 ms`, Max `25.76 ms`, `974.5 req/s` |

## 4. Reproduce & Deploy Notes

```powershell
# 1. Start Docker backend + Redis locally
docker compose up -d --build

# 2. (Optional, on a machine with JMeter 5.6.3) Run updated JMeter plan
cd web
npm run preview -- --port 4173 --strictPort
jmeter -n -t QA_TESTING/performance/sontra-web-performance.jmx `
  -l QA_TESTING/performance/results.jtl `
  -e -o QA_TESTING/performance/report
```

- **Railway (`backend/`):** Set `Root Directory = backend`, attach Railway Redis (`REDIS_URL=${{Redis.REDIS_URL}}`), and set `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `FRONTEND_BASE_URL` to your Netlify URL.
- **Netlify (`web/`):** Uses `web/netlify.toml`; set `VITE_API_BASE_URL` to your Railway HTTPS `/api/v1` endpoint before deploying.
