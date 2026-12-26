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

---

## 5. Extended Verification (2026-12-26): Concurrency (10/25/50), Flash Sale `active-session`, Checkout, Check-in GPS & Lighthouse SEO

- **Environment:** Docker Compose (`backend` Gunicorn `--workers 2 --threads 4` + `redis:7-alpine` + `booking-expiry`) connected to Supabase PostgreSQL Transaction Pooler (`DB_PORT=6543`, `CONN_MAX_AGE=0`, `DISABLE_SERVER_SIDE_CURSORS=True`); frontend served from prerendered `web/dist` via `vite preview` (`127.0.0.1:4173`).
- **Automated scripts & raw outputs:**
  - `QA_TESTING/performance/run_benchmarks.py` -> `QA_TESTING/performance/benchmark_results.json`
  - `QA_TESTING/performance/run_lighthouse.mjs` -> `QA_TESTING/performance/lighthouse_results.json`

### 5.1. Concurrent Read & Flash Sale `active-session` Stability (0 HTTP 500 / 0 `EMAXCONNSESSION`)

| Endpoint & Concurrency | Samples | HTTP 200 | HTTP 500 | RPS | Mean (ms) | P50 (ms) | P95 (ms) | Max (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/v1/tours/` (c=10, 5 loops) | 50 | 50 | **0** | 133.13 | 72.80 | 17.94 | 361.08 | 362.82 |
| `GET /api/v1/tours/` (c=25, 4 loops) | 100 | 100 | **0** | 771.92 | 26.68 | 26.64 | 39.19 | 45.26 |
| `GET /api/v1/tours/` (c=50, 4 loops) | 200 | 200 | **0** | 675.70 | 57.67 | 52.03 | 109.80 | 115.38 |
| `GET /api/v1/tours/33/` (c=25, 4 loops) | 100 | 100 | **0** | 598.00 | 36.02 | 35.27 | 53.81 | 63.65 |
| `GET /api/v1/flash-sales/active-session/` (c=10, 5 loops) | 50 | 50 | **0** | 635.76 | 13.08 | 11.90 | 23.30 | 26.20 |
| `GET /api/v1/flash-sales/active-session/` (c=25, 4 loops) | 100 | 100 | **0** | 760.71 | 26.06 | 27.74 | 38.77 | 42.21 |
| `GET /api/v1/flash-sales/active-session/` (c=50, 4 loops) | 200 | 200 | **0** | 818.58 | 49.10 | 53.72 | 74.07 | 86.03 |
| `GET /api/v1/flash-sales/active-session/?include_sessions=true` (c=25, 4 loops) | 100 | 100 | **0** | 773.68 | 26.08 | 27.52 | 39.19 | 56.34 |

### 5.2. Booking Quote, VNPay Checkout & GPS Check-in Latency

| Flow / Endpoint | Workload | Statuses | Mean (ms) | P50 (ms) | P95 (ms) | Max (ms) |
|---|---|---|---:|---:|---:|---:|
| `POST /api/v1/orders/booking/quote/` | c=10, 5 loops (50 req) | 50/50 HTTP 200 | 838.21 | 685.41 | 1250.46 | 1323.64 |
| `POST /api/v1/tours/booking/` (VNPay) | 5 sequential E2E runs | 5/5 HTTP 201 | 1214.02 | 1207.62 | 1265.86 | 1265.86 |
| `POST /api/v1/payments/vnpay/create-payment/` | 5 sequential E2E runs | 5/5 HTTP 200 | 718.83 | 720.91 | 734.03 | 734.03 |
| `POST /api/v1/challenging/missions/5/complete/` (GPS Haversine validation) | c=5, 4 loops (20 req, same user row lock) | 20/20 HTTP 400 (0 HTTP 500) | 3963.62 | 4263.95 | 4705.12 | 5108.46 |

### 5.3. Lighthouse Audit (`web/dist` prerendered via headless Edge)

| Route | Performance | SEO | Accessibility | Best Practices | FCP (ms) | LCP (ms) | CLS | TBT (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | 92 | **100** | 100 | 96 | 1628 | 3283 | 0 | 33 |
| `/tour` | 89 | **100** | 95 | 96 | 1640 | 3695 | 0 | 30 |
| `/tour/trekking-dinh-ban-co` | 88 | **100** | 96 | 96 | 1542 | 3019 | 0.1501 | 50 |
