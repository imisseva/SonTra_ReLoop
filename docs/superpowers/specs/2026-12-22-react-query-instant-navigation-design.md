# Instant Navigation & Persistent SWR Cache Design (`web/`)

**Date:** 2026-12-22
**Scope:** `web/` only (`mobile/` and `backend/` untouched)

## 1. Intent & Why

Users navigating across `SonTra_ReLoop` (`Public`, `User`, `Vendor`, `Admin`, `Staff`) currently experience repeated loading spinners/skeletons when revisiting pages, changing filters/date ranges, refreshing (`F5`), or reopening tabs—especially noticeable because the backend queries remote Supabase PostgreSQL (~300–1,000 ms round-trip).

The goal is Facebook/Instagram-like instant rendering:
- **Revisit in-session (`0 ms`):** Previously loaded screens render immediately from memory without blanking out or showing full-page spinners; if data is older than `staleTime`, it refreshes silently in the background.
- **Reload (`F5`) or reopen tab (`0 ms`):** Non-sensitive portal/catalog queries restore immediately from browser storage (`IndexedDB` + synchronous `sessionStorage` L1 snapshot for non-prerendered SPA routes), then revalidate in the background.
- **Hover/focus prefetch:** Hovering or focusing sidebar/navbar links warms both the lazy JS route chunk and its primary query before the click finishes.

## 2. Goals, Non-Goals, Anti-Goals

### Goals
- Adopt `@tanstack/react-query` v5 + `@tanstack/react-query-persist-client` + `idb-keyval` as the single long-term client cache & SWR layer in `web/`.
- Scope all query keys and persisted storage by authenticated user identity (`user:<id>` | `tok:<last16>` | `anon`) so token refreshes keep cache intact while account switches never leak data.
- Replace blanket `clearApiCache()` wipe-all behavior with targeted domain invalidation mapped from mutation URLs and `realtimeBus` cross-tab events.
- Migrate Public, User, Vendor, Admin, and Staff data views to render cached data immediately (`useAppQuery` / `useSyncedQueryState` + `keepPreviousData`) and prefetch on sidebar/navbar hover.

### Non-Goals
- Modifying `mobile/` (strictly excluded per user constraint) or `backend/` API payloads.
- Rewriting complex local form/modal state inside large pages (`TrekkingFigmaPage.jsx`, `VendorBookingsPage.jsx`, `VendorApprovalsPage.jsx`, etc.) beyond swapping their initial fetch/loading state to SWR cache hooks.

### Anti-Goals (Must Never Happen)
- Serving User A's cached bookings, profile, vendor metrics, or admin data to User B after logout/login on a shared browser.
- Persisting or serving stale payment verification statuses, live flash-sale slot counts, active chat thread messages, or signed license URLs from disk.
- Breaking SSR prerendering (`npm run build` / `entry-server.jsx`), causing React `hydrateRoot` mismatches on `/`, `/tour`, `/tour/:slug`, `/partner`, or breaking any of the 52 existing unit tests in `web/tests/*.test.mjs`.

## 3. Approaches Considered

1. **Extend custom `Map` cache in `web/src/lib/axios.js`:** Zero new dependencies, but requires hand-rolling `staleTime` vs `gcTime`, pagination `keepPreviousData`, race-condition cancellation on filter changes, IndexedDB async persistence, and versioned cache busting. Rejected for long-term maintenance risk.
2. **TanStack Query v5 + Persisted IndexedDB + L1 `sessionStorage` Snapshot (Selected):** Battle-tested SWR lifecycle, key-prefix invalidation, `keepPreviousData` on filter/tab switches, `prefetchQuery` on hover, ~15 kB gzip total footprint, and incremental compatibility with existing `axios` JWT interceptors and standalone `react-test-renderer` unit tests.
3. **Full Redux Toolkit / RTK Query migration:** Requires replacing the existing `axios` instance/interceptors and rewriting service modules across the app. Rejected as over-engineered.

## 4. Architecture & Key Decisions

### 4.1 Auth Scope & Multi-User Isolation (`web/src/lib/queryKeys.js`)
- `resolveAuthScope(storage)` reads `user_info.id` -> `'user:' + id`; falls back to `access_token` -> `'tok:' + token.slice(-16)` (supporting unit tests that only stub `access_token`); otherwise `'anon'`.
- Every query key starts with `[scope, domain, ...params]`.
- Rotating `access_token` during 401 refresh preserves `'user:' + id`, preventing unnecessary cache misses.
- `clearAuthSession()` in `axios.js` (and every portal logout handler) calls `resetAppQueryCache()`, wiping in-memory `QueryClient`, `sessionStorage` L1 snapshots, and `IndexedDB`/`localStorage` persisted blobs.

### 4.2 Freshness Tiers
- `QUERY_TIERS.CATALOG` (`staleTime: 5 * 60_000`, `gcTime: 24 * 60 * 60_000`, `persist: true`): public tours, tour detail by slug, leaderboard, badges, certificates, weather.
- `QUERY_TIERS.PORTAL` (`staleTime: 60_000`, `gcTime: 24 * 60 * 60_000`, `persist: true`): user profile/eco stats/missions/bookings/marketplace/community, vendor profile/dashboard/bookings/tours/guides/reviews, admin dashboard/reviews/tours/vendors/reports/payouts/funds/users/content/campaigns/vouchers/missions, staff stats.
- `QUERY_TIERS.VOLATILE` (`staleTime: 15_000`, `gcTime: 30 * 60_000`, `persist: true`): inbox channel lists, notification bell list, admin sidebar badge counts.
- `QUERY_TIERS.REALTIME` (`staleTime: 0`, `gcTime: 5 * 60_000`, `persist: false`): active flash-sale session/slots, payment status endpoints, active chat messages, signed license file URLs.

### 4.3 Dual Persistence (`web/src/lib/queryPersister.js`)
- **L2 Async Store (`IndexedDB` via `idb-keyval`, fallback `localStorage`):** Used by `PersistQueryClientProvider` with `buster: 'sontra-rq-v1'`, `maxAge: 24h`, `throttleTime: 1000ms`, and `shouldDehydrateQuery` filtering out non-success queries and `meta.persist === false`.
- **L1 Sync Snapshot (`sessionStorage`, non-prerendered SPA routes only):** Lightweight JSON mirror (capped at `350 KB`, newest successful queries for current `scope`) hydrated synchronously when `createAppQueryClient({ allowSyncHydrate })` runs on non-prerendered SPA routes (`!hasPrerenderedHtml`), eliminating even the 10–20 ms async IndexedDB flash on `F5` reload in `/dashboard/*`, `/vendor/*`, and `/admin/*`, while keeping `hydrateRoot` on prerendered public routes 100% deterministic.

### 4.4 Standalone Test & SSR Compatibility (`web/src/lib/queryClient.jsx`)
- `AppQueryProvider` wraps `<Router>` in `App.jsx` and provides `AppQueryClientContext`.
- `useAppQuery(options)` and `useSyncedQueryState(options, initialValue)` detect `AppQueryClientContext`:
  - Inside `AppQueryProvider`: bind to shared persisted `appQueryClient`.
  - Outside `AppQueryProvider` (existing `web/tests/*.test.mjs` mounting individual pages in `TestRenderer` or `entry-server.jsx` `renderToString`): bind to a per-mount isolated `QueryClient` (`retry: false, staleTime: 0, gcTime: 0`), guaranteeing zero cross-test state pollution and zero changes needed to existing unit test harnesses.

### 4.5 Selective Mutation & Cross-Tab Invalidation (`web/src/lib/queryInvalidation.js`)
- `axios` response interceptor calls `invalidateForMutation(method, url)` on non-GET 2xx responses instead of wiping unrelated domains, while keeping `peekApiCache`/`clearApiCache` contract intact for `request-dedup.test.mjs`.
- `AppQueryProvider` subscribes to `realtimeBus` events (`POST_CREATED`, `POST_STATUS_CHANGED`, `INCIDENT_REPORTED`, `ORDER_BOOKED`, `TOUR_REVIEWED`, etc.) and invalidates only affected domain keys across tabs.

### 4.6 Sidebar & Navbar Route Prefetching (`web/src/lib/routePrefetch.js`)
- Unified `prefetchPortalRoute(path)` triggers both the lazy `import()` chunk and `appQueryClient.prefetchQuery(...)` on `onMouseEnter` / `onFocus` in `UserDashboardLayout`, `VendorDashboardLayout` / `VendorSidebar`, `AdminLayout`, and `PublicNavbar`. Because `prefetchQuery` respects `staleTime`, hovering a warm link costs 0 network calls.
