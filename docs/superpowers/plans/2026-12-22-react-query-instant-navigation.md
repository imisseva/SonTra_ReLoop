# Instant Page Load & Persistent SWR Cache (TanStack Query) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver instant `0 ms` repeat navigation and reload (`F5` / tab reopen) rendering across Public, User, Vendor, Admin, and Staff web portals using `@tanstack/react-query` v5 with user-scoped `IndexedDB` + `sessionStorage` persistence, selective invalidation, and sidebar hover prefetching.

**Architecture:** `web/src/App.jsx` wraps the SPA in `<AppQueryProvider>` backed by a singleton `QueryClient` persisted to `IndexedDB` (`idb-keyval` with `localStorage` fallback) and seeded synchronously from a capped `sessionStorage` L1 snapshot on non-prerendered SPA routes. Pages consume cached server state via `useAppQuery` (or `useSyncedQueryState` for large pages with local optimistic array edits), falling back automatically to an isolated ephemeral `QueryClient` when rendered standalone in `entry-server.jsx` SSR or `react-test-renderer` unit tests. `axios.js` and `realtimeBus.js` trigger domain-scoped `invalidateQueries` on mutations and cross-tab events, while portal sidebars prefetch both lazy JS chunks and primary queries on hover/focus.

**Tech Stack:** React 18.2, Vite 5, `@tanstack/react-query` (`^5.66.0`), `@tanstack/react-query-persist-client` (`^5.66.0`), `idb-keyval` (`^6.2.1`), `axios` 1.6, Node `node:test` + `react-test-renderer`.

**Spec:** `docs/superpowers/specs/2026-12-22-react-query-instant-navigation-design.md`

## Global Constraints

- Strictly do NOT touch `mobile/` or `backend/` files.
- Keep React at `^18.2.0`; install `@tanstack/react-query@^5.66.0`, `@tanstack/react-query-persist-client@^5.66.0`, and `idb-keyval@^6.2.1` in `web/package.json`.
- Keep all 52 existing tests in `web/tests/*.test.mjs` and `cd web && npm run build` (client build + SSR build + `scripts/prerender.mjs`) passing with zero errors.
- Preserve `api`, `peekApiCache`, and `clearApiCache` exports in `web/src/lib/axios.js` so `web/tests/request-dedup.test.mjs` passes unchanged.
- Never persist queries marked `meta: { persist: false }` (`QUERY_TIERS.REALTIME`: payment status, live flash-sale active session, active chat messages, signed vendor license URLs).

## Review Focus

- **Account switch / logout on shared browser:** Logging out User A (`clearAuthSession` or portal logout button) and logging in User B must never show User A's cached data in memory, `sessionStorage`, `localStorage`, or `IndexedDB`.
- **Silent JWT access-token rotation on 401:** Refreshing `access_token` while `user_info.id` stays constant must keep `resolveAuthScope()` identical (`user:<id>`) so active cache entries do not miss.
- **SSR prerender & `hydrateRoot` safety:** Rendering `/`, `/tour`, `/tour/:slug`, and `/partner` in `entry-server.jsx` or hydrating prerendered HTML (`hasPrerenderedHtml === true`) must skip synchronous storage seeding so initial render matches prerendered HTML without hydration mismatch.
- **Restricted/stubbed storage environments:** Partial test stubs (`globalThis.localStorage = { getItem: ... }` without `setItem`/`removeItem` in `admin-tour-review.test.mjs`), missing `indexedDB` in Node, or `QuotaExceededError` must degrade silently without throwing.
- **Realtime/sensitive endpoints excluded from disk cache:** Queries using `QUERY_TIERS.REALTIME` (`meta: { persist: false }`) must be rejected by `shouldDehydrateQuery` and never written to persisted storage.

---

### Task 1: TanStack Query Core, Persister, Auth-Scoped Keys, and Selective Invalidation

**Files:**
- Modify: `web/package.json`
- Create: `web/src/lib/queryKeys.js`
- Create: `web/src/lib/queryPersister.js`
- Create: `web/src/lib/queryInvalidation.js`
- Create: `web/src/lib/queryClient.jsx`
- Modify: `web/src/lib/axios.js:19-148`
- Modify: `web/src/features/auth/api/authService.js:3-15,165-175`
- Modify: `web/src/main.jsx:9-28`
- Modify: `web/src/App.jsx:1-14`
- Test: `web/tests/query-cache-persistence.test.mjs`

**Interfaces:**
- Produces in `web/src/lib/queryKeys.js`:
  - `CACHE_BUSTER = 'sontra-rq-v1'`
  - `QUERY_TIERS`: `{ CATALOG, PORTAL, VOLATILE, REALTIME }` (each `{ staleTime, gcTime, meta: { persist: boolean } }`)
  - `resolveAuthScope(storage?: Storage) -> string` (`'user:<id>'` | `'tok:<last16>'` | `'anon'`)
  - `qk`: key builders `qk.publicTours(params?)`, `qk.publicTourSlug(slug)`, `qk.userProfile()`, `qk.userEcoStats()`, `qk.userMissions()`, `qk.userBookings()`, `qk.marketplace(section)`, `qk.userBadges()`, `qk.communityPosts(params)`, `qk.leaderboard()`, `qk.notifications()`, `qk.inboxTrips(role)`, `qk.vendorProfile()`, `qk.vendorDashboard(period)`, `qk.vendorBookings()`, `qk.vendorTours()`, `qk.vendorGuides()`, `qk.vendorReviews(params)`, `qk.vendorFlashRegistrations()`, `qk.adminBadges()`, `qk.adminDashboard(period)`, `qk.adminReviews(params)`, `qk.adminTourQueue(params)`, `qk.adminTourDetail(id)`, `qk.adminVendors(params)`, `qk.adminVendorStats()`, `qk.adminReports(range)`, `qk.adminPayouts()`, `qk.adminRefunds()`, `qk.adminFunds()`, `qk.adminUsers(role)`, `qk.adminContent(tab, params)`, `qk.adminCampaigns()`, `qk.adminVouchers(params)`, `qk.adminMissions()`, `qk.staffStats()` (all prefixed with `[resolveAuthScope(), domain, ...]`).
- Produces in `web/src/lib/queryPersister.js`:
  - `shouldDehydrateAppQuery(query) -> boolean`
  - `createAppPersister({ getScope, idbStore? }) -> { persistClient, restoreClient, removeClient }`
  - `saveSyncSnapshot(queryClient, scope, storage?) -> void`
  - `hydrateSyncSnapshot(queryClient, scope, storage?) -> boolean`
  - `clearAllPersistedCaches() -> Promise<void>`
- Produces in `web/src/lib/queryInvalidation.js`:
  - `getInvalidationDomainsForMutation(method: string, url: string) -> string[]`
  - `invalidateQueryDomains(queryClient, domains: string[]) -> Promise<void>`
  - `invalidateForRealtimeEvent(queryClient, eventType: string) -> Promise<void>`
- Produces in `web/src/lib/queryClient.jsx`:
  - `appQueryClient` (`QueryClient` singleton)
  - `AppQueryProvider({ children, client?, allowSyncHydrate? })`
  - `useAppQuery(options)` -> TanStack `UseQueryResult` (uses `AppQueryClientContext` or isolated per-mount fallback `QueryClient` with `retry: false, staleTime: 0, gcTime: 0`)
  - `useSyncedQueryState(options, initialValue)` -> `[state, setState, queryResult]`
  - `resetAppQueryCache() -> Promise<void>`
- Produces in `web/src/lib/axios.js`:
  - `clearAuthSession()` (exported; clears auth `localStorage` keys, `clearApiCache()`, and calls `resetAppQueryCache()`).

- [ ] **Step 1: Install dependencies in `web/`**

Run: `cd web && npm install @tanstack/react-query@^5.66.0 @tanstack/react-query-persist-client@^5.66.0 idb-keyval@^6.2.1`
Expected: Exit code `0`; `package.json` lists all three dependencies.

- [ ] **Step 2: Write the failing test in `web/tests/query-cache-persistence.test.mjs`**

Cover all 5 Review Focus cases + selective invalidation:
1. `resolveAuthScope` prefers `user_info.id` (`user:42`), stays `user:42` when `access_token` rotates on refresh, falls back to `tok:<last16>` when only `access_token` exists, and returns `anon` when logged out.
2. `shouldDehydrateAppQuery` allows ` status === 'success'` with `QUERY_TIERS.PORTAL`, and rejects `QUERY_TIERS.REALTIME` (`meta: { persist: false }`) or failed/pending queries.
3. `createAppPersister` + `saveSyncSnapshot` / `hydrateSyncSnapshot` restores User A's cached query data across a fresh `QueryClient` reload, never leaks User A's snapshot into User B's scope (`user:99`), and degrades without throwing when `localStorage` only defines `{ getItem: () => null }` or throws `QuotaExceededError`.
4. `getInvalidationDomainsForMutation('post', '/cms-chatbot/community/notifications/mark-read/')` returns `['notifications']` without invalidating `'user-bookings'` or `'vendor-dashboard'`, whereas `POST /tours/my-bookings/1/complete/` invalidates `'user-bookings'`, `'vendor-bookings'`, `'vendor-dashboard'`, `'public-tours'`.
5. `AppQueryProvider` with `allowSyncHydrate={false}` (prerendered hydration path) does NOT synchronously pre-populate `sessionStorage` data before mount, preventing SSR hydration mismatch.

- [ ] **Step 3: Run test to verify it fails**

Run: `cd web && node --test tests/query-cache-persistence.test.mjs`
Expected: FAIL with module-not-found on `/src/lib/queryKeys.js`.

- [ ] **Step 4: Implement `queryKeys.js`, `queryPersister.js`, `queryInvalidation.js`, `queryClient.jsx`, and wire `axios.js`, `authService.js`, `main.jsx`, `App.jsx`**

1. Implement `web/src/lib/queryKeys.js` with `CACHE_BUSTER`, `QUERY_TIERS`, `resolveAuthScope`, and `qk` builders.
2. Implement `web/src/lib/queryPersister.js` wrapping `idb-keyval` (`get`/`set`/`del`/`clear`) with `localStorage` fallback when `typeof indexedDB === 'undefined'` and `typeof localStorage?.setItem === 'function'`, plus `sessionStorage` L1 snapshot (`sontra-rq-l1:${CACHE_BUSTER}:${scope}`, max `350_000` chars).
3. Implement `web/src/lib/queryInvalidation.js` mapping mutation URLs & `realtimeBus` event types (`POST_CREATED`, `POST_STATUS_CHANGED`, `INCIDENT_REPORTED`, `ORDER_BOOKED`, `TOUR_REVIEWED`) to domain prefixes (`query.queryKey[1]`).
4. Implement `web/src/lib/queryClient.jsx` with `appQueryClient`, `AppQueryProvider` (using `PersistQueryClientProvider`, `realtimeBus.subscribe`, and `queryCache.subscribe` throttled L1 snapshot writer), `useAppQuery` (using `keepPreviousData` opt-in & standalone fallback client), `useSyncedQueryState`, and `resetAppQueryCache`.
5. In `web/src/lib/axios.js`: export `clearAuthSession()` calling `resetAppQueryCache()`; in the response interceptor, call `invalidateQueryDomains(appQueryClient, getInvalidationDomainsForMutation(method, response?.config?.url || ''))` on non-GET responses while keeping `clearApiCache()` behavior for `peekApiCache`.
6. In `web/src/features/auth/api/authService.js`: call `resetAppQueryCache()` in `persistAuthSession` when user ID changes and call `clearAuthSession()` in `logout()`.
7. In `web/src/main.jsx` & `web/src/App.jsx`: pass `allowSyncHydrate={!hasPrerenderedHtml}` to `<App allowSyncHydrate={...} />` -> `<AppQueryProvider allowSyncHydrate={allowSyncHydrate}>`.

- [ ] **Step 5: Run new and existing tests + build**

Run: `cd web && node --test tests/query-cache-persistence.test.mjs tests/request-dedup.test.mjs tests/seo-prerender.test.mjs`
Expected: PASS (all tests 0 failures).

- [ ] **Step 6: Commit**

```bash
git add web/package.json web/package-lock.json web/src/lib/queryKeys.js web/src/lib/queryPersister.js web/src/lib/queryInvalidation.js web/src/lib/queryClient.jsx web/src/lib/axios.js web/src/features/auth/api/authService.js web/src/main.jsx web/src/App.jsx web/tests/query-cache-persistence.test.mjs
git commit -m "feat(web): add user-scoped TanStack Query client, storage persister, and selective invalidation"
```

---

### Task 2: Public & User Portal Instant SWR Migration + Route Prefetching

**Files:**
- Create: `web/src/lib/routePrefetch.js`
- Modify: `web/src/features/trekking/pages/PublicToursPage.jsx`
- Modify: `web/src/features/trekking/pages/PublicTourDetailPage.jsx`
- Modify: `web/src/components/PublicNavbar.jsx`
- Modify: `web/src/context/UserEcoContext.jsx`
- Modify: `web/src/layouts/UserDashboardLayout.jsx`
- Modify: `web/src/components/notifications/NotificationBell.jsx`
- Modify: `web/src/features/dashboard/pages/DashboardFigmaPage.jsx`
- Modify: `web/src/features/dashboard/pages/BookingsPage.jsx`
- Modify: `web/src/features/dashboard/pages/CommunityFigmaPage.jsx`
- Modify: `web/src/features/dashboard/pages/MarketplaceFigmaPage.jsx`
- Modify: `web/src/features/dashboard/pages/ProfileFigmaPage.jsx`
- Modify: `web/src/features/dashboard/pages/TrekkingFigmaPage.jsx` (initial `/tours/` catalog load only)
- Modify: `web/src/features/dashboard/pages/UserTripChatPage.jsx` (inbox channel list `/tours/inbox/trips/` only; active messages stay realtime unpersisted)
- Test: `web/tests/portal-instant-swr.test.mjs`

**Interfaces:**
- Consumes: `useAppQuery`, `useSyncedQueryState`, `appQueryClient`, `qk`, `QUERY_TIERS` from Task 1.
- Produces in `web/src/lib/routePrefetch.js`:
  - `prefetchPortalRoute(pathname: string, queryClient?: QueryClient) -> void` (prefetches both lazy JS chunk and primary route query when stale).

- [ ] **Step 1: Write failing tests in `web/tests/portal-instant-swr.test.mjs`**

Test inside `<AppQueryProvider client={client}>`:
1. Mounting `BookingsPage` twice across route transitions renders the cached bookings list synchronously on the 2nd mount (`loading === false`, booking order code immediately in output before network promise resolves) while silently revalidating when stale.
2. `PublicToursPage` and `PublicTourDetailPage` render catalog/cached data immediately and share cached tour data via `qk.publicTours()` / `qk.publicTourSlug(slug)`.
3. `prefetchPortalRoute('/dashboard/bookings', client)` warms `qk.userBookings()` once and does not refetch again while within `staleTime`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && node --test tests/portal-instant-swr.test.mjs`
Expected: FAIL (`routePrefetch.js` missing).

- [ ] **Step 3: Implement `routePrefetch.js` and migrate Public & User pages**

1. Create `web/src/lib/routePrefetch.js` handling `/tour`, `/dashboard/*`, `/vendor/*` (`/partner/*`), and `/admin/*` chunk + query prefetching (respecting `staleTime`).
2. Migrate `PublicToursPage.jsx` (`qk.publicTours()`, `QUERY_TIERS.CATALOG`, `initialData` / `placeholderData` from `PUBLIC_TOURS_CATALOG`) and `PublicTourDetailPage.jsx` (`qk.publicTourSlug(slug)`, `QUERY_TIERS.CATALOG`); trigger `prefetchPortalRoute('/tour')` on `PublicNavbar.jsx` link hover/focus.
3. Migrate `UserEcoContext.jsx` (`qk.userProfile()`, `qk.userEcoStats()`, `qk.userMissions()` with `QUERY_TIERS.PORTAL`) so `tasks`, `user`, and `ecoStats` render immediately on revisit/reload without flashing `isLoadingEco = true` when cached data exists.
4. Replace manual `peekApiCache` initialization with `useSyncedQueryState` / `useAppQuery` (`keepPreviousData`) in `BookingsPage.jsx`, `DashboardFigmaPage.jsx` (using `QUERY_TIERS.REALTIME` for `/flash-sales/active-session/`), `CommunityFigmaPage.jsx`, `MarketplaceFigmaPage.jsx`, `ProfileFigmaPage.jsx`, `TrekkingFigmaPage.jsx` (`/tours/` catalog), `NotificationBell.jsx` (`QUERY_TIERS.VOLATILE`), and `UserTripChatPage.jsx` (`/tours/inbox/trips/` channel list with `QUERY_TIERS.VOLATILE`).
5. Update `UserDashboardLayout.jsx` sidebar hover/focus handler to call `prefetchPortalRoute(path)`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd web && node --test tests/portal-instant-swr.test.mjs tests/tour-detail-reviews.test.mjs tests/profile-edit-modal.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/routePrefetch.js web/src/features/trekking/pages/PublicToursPage.jsx web/src/features/trekking/pages/PublicTourDetailPage.jsx web/src/components/PublicNavbar.jsx web/src/context/UserEcoContext.jsx web/src/layouts/UserDashboardLayout.jsx web/src/components/notifications/NotificationBell.jsx web/src/features/dashboard/pages/ web/tests/portal-instant-swr.test.mjs
git commit -m "feat(web): migrate public and user portal views to persistent TanStack Query SWR and route prefetch"
```

---

### Task 3: Vendor Portal Instant SWR Migration, Sidebar Prefetch & Logout Cleanup

**Files:**
- Modify: `web/src/layouts/VendorDashboardLayout.jsx`
- Modify: `web/src/features/vendor/components/VendorSidebar.jsx`
- Modify: `web/src/features/vendor/pages/VendorDashboardPage.jsx`
- Modify: `web/src/features/vendor/pages/VendorBookingsPage.jsx`
- Modify: `web/src/features/vendor/pages/VendorExperiencesPage.jsx`
- Modify: `web/src/features/vendor/pages/VendorCompanyProfile.jsx`
- Modify: `web/src/features/vendor/components/VendorGuidesPanel.jsx`
- Modify: `web/src/features/vendor/components/VendorReviewsPanel.jsx`
- Modify: `web/src/features/vendor/pages/VendorInboxPage.jsx` (channel list `/vendors/inbox/trips/` only)
- Modify: `web/tests/portal-instant-swr.test.mjs`

**Interfaces:**
- Consumes: `useAppQuery`, `useSyncedQueryState`, `clearAuthSession`, `qk`, `QUERY_TIERS`, `prefetchPortalRoute` from Tasks 1–2.

- [ ] **Step 1: Add failing Vendor SWR tests to `web/tests/portal-instant-swr.test.mjs`**

Test:
1. `VendorDashboardPage` inside `<AppQueryProvider>` keeps displaying previous period metrics (`placeholderData: keepPreviousData`) when switching `activePeriod` from `'3m'` to `'30d'` (never blanking to loading state) and renders cached `'3m'` data synchronously (`0` network calls within `staleTime`) when unmounted and remounted.
2. `VendorCompanyProfile` shares `qk.vendorProfile()` with `VendorDashboardLayout` so opening `/vendor/profile` after layout mount renders immediately with `0` duplicate `/vendors/profile/` calls.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && node --test tests/portal-instant-swr.test.mjs`
Expected: FAIL (remounting `VendorDashboardPage` still refetches / starts with `dashboardData === null`).

- [ ] **Step 3: Migrate Vendor layout, pages, and panels**

1. `VendorDashboardLayout.jsx` & `VendorSidebar.jsx`: fetch `/vendors/profile/` via `useAppQuery` (`qk.vendorProfile()`, `QUERY_TIERS.PORTAL`), add `onMouseEnter` / `onFocus` -> `prefetchPortalRoute(item.to)` on nav links, and replace manual `localStorage.removeItem(...)` in logout handlers with `clearAuthSession()`.
2. `VendorDashboardPage.jsx`: migrate `/vendors/dashboard/` (`params: { period: activePeriod }`) to `useSyncedQueryState` with `qk.vendorDashboard(activePeriod)`, `QUERY_TIERS.PORTAL`, and `placeholderData: keepPreviousData` so switching periods or returning to `/vendor/dashboard` never flashes `null`.
3. `VendorBookingsPage.jsx` (`qk.vendorBookings()`, `qk.vendorTours()`), `VendorExperiencesPage.jsx` (`qk.vendorTours()`, `qk.vendorGuides()`, `qk.vendorFlashRegistrations()`), `VendorCompanyProfile.jsx` (`qk.vendorProfile()`), `VendorGuidesPanel.jsx` (`qk.vendorGuides()`), `VendorReviewsPanel.jsx` (`qk.vendorReviews(params)` with `keepPreviousData`), and `VendorInboxPage.jsx` (`qk.inboxTrips('vendor')`, `QUERY_TIERS.VOLATILE`): migrate initial data loads to `useSyncedQueryState` / `useAppQuery` so cached lists appear at `0 ms` on tab revisit or `F5`.

- [ ] **Step 4: Run Vendor & SWR tests**

Run: `cd web && node --test tests/portal-instant-swr.test.mjs tests/vendor-dashboard-reviews.test.mjs tests/vendor-flash-sale.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/layouts/VendorDashboardLayout.jsx web/src/features/vendor/ web/tests/portal-instant-swr.test.mjs
git commit -m "feat(web): migrate vendor portal to TanStack Query SWR with sidebar hover prefetch"
```

---

### Task 4: Admin & Staff Portal Instant SWR Migration, Filter `keepPreviousData` & Logout Cleanup

**Files:**
- Modify: `web/src/layouts/AdminLayout.jsx`
- Modify: `web/src/routes/ProtectedRoute.jsx`
- Modify: `web/src/features/admin/pages/AdminDashboardPage.jsx`
- Modify: `web/src/features/admin/pages/AdminReviewsPage.jsx`
- Modify: `web/src/features/admin/pages/TourReviewPage.jsx`
- Modify: `web/src/features/admin/pages/VendorApprovalsPage.jsx`
- Modify: `web/src/features/admin/pages/BusinessReportsPage.jsx`
- Modify: `web/src/features/admin/pages/BusinessPayoutsPage.jsx`
- Modify: `web/src/features/admin/pages/FundAllocationPage.jsx`
- Modify: `web/src/features/admin/pages/UserManagementPage.jsx`
- Modify: `web/src/features/admin/pages/AdminContentPage.jsx`
- Modify: `web/src/features/admin/pages/CampaignListPage.jsx`
- Modify: `web/src/features/admin/pages/AdminVouchersPage.jsx`
- Modify: `web/src/features/admin/pages/MissionReviewPage.jsx`
- Modify: `web/src/features/staff/pages/StaffDashboardPage.jsx`
- Modify: `web/tests/portal-instant-swr.test.mjs`

**Interfaces:**
- Consumes: `useAppQuery`, `useSyncedQueryState`, `clearAuthSession`, `qk`, `QUERY_TIERS`, `prefetchPortalRoute` from Tasks 1–2.

- [ ] **Step 1: Add failing Admin SWR & `keepPreviousData` tests to `web/tests/portal-instant-swr.test.mjs`**

Test:
1. `AdminReviewsPage` and `BusinessReportsPage` inside `<AppQueryProvider>` render cached data synchronously (`loading === false`) on remount and keep previous results visible (`keepPreviousData`) while switching tabs or date ranges instead of resetting `data` to `null`.
2. Logging out from `AdminLayout` / `StaffDashboardPage` via `clearAuthSession()` clears `appQueryClient` cache so subsequent mounts do not read previous admin data.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd web && node --test tests/portal-instant-swr.test.mjs`
Expected: FAIL (`BusinessReportsPage` still calls `setData(null)` and refetches on remount).

- [ ] **Step 3: Migrate Admin, Staff, and `ProtectedRoute` session cleanup**

1. `AdminLayout.jsx`: migrate sidebar badge query to `useAppQuery` (`qk.adminBadges()`, `QUERY_TIERS.VOLATILE`, `refetchInterval: 60_000`, `refetchIntervalInBackground: false`), add `onMouseEnter` / `onFocus` -> `prefetchPortalRoute(item.path)` on sidebar items, and use `clearAuthSession()` on logout.
2. `ProtectedRoute.jsx` & `StaffDashboardPage.jsx`: replace manual `localStorage.removeItem('access_token')` session clearing with `clearAuthSession()`, and migrate `StaffDashboardPage.jsx` stats to `useAppQuery` (`qk.staffStats()`, `QUERY_TIERS.PORTAL`).
3. Migrate Admin pages to `useSyncedQueryState` / `useAppQuery` (`QUERY_TIERS.PORTAL`, `placeholderData: keepPreviousData`), removing `setData(null)` screen-blanking resets:
   - `AdminDashboardPage.jsx` (`qk.adminDashboard(period)`)
   - `AdminReviewsPage.jsx` (`qk.adminReviews({ tab, vendorFilter, tourFilter, starFilter, search })`)
   - `TourReviewPage.jsx` (`qk.adminTourQueue({ status: filter, search, page })` + detail `qk.adminTourDetail(selectedId)`)
   - `VendorApprovalsPage.jsx` (`qk.adminVendors({ status: activeTab, search: searchQuery })` + `qk.adminVendorStats()`, keeping license signed URL unpersisted)
   - `BusinessReportsPage.jsx` (`qk.adminReports(dateRange)`)
   - `BusinessPayoutsPage.jsx` (`qk.adminPayouts()`, `qk.adminRefunds()`)
   - `FundAllocationPage.jsx` (`qk.adminFunds()`)
   - `UserManagementPage.jsx` (`qk.adminUsers(role)`)
   - `AdminContentPage.jsx` (`qk.adminContent(activeTab, filterParams)`, `refetchInterval: 30_000`, `refetchIntervalInBackground: false`)
   - `CampaignListPage.jsx` (`qk.adminCampaigns()`)
   - `AdminVouchersPage.jsx` (`qk.adminVouchers({ filterType })`)
   - `MissionReviewPage.jsx` (`qk.adminMissions()`)

- [ ] **Step 4: Run Admin & full unit test suite + SSR prerender build**

Run: `cd web && npm run build && npm test`
Expected:
- `npm run build` succeeds (client Vite bundle + `.ssr-build/entry-server.js` + prerendered `/`, `/tour`, `/partner`, `/tour/*`, `/404`).
- `npm test` passes 100% (all 52 existing tests + new tests in `query-cache-persistence.test.mjs` and `portal-instant-swr.test.mjs`, `fail 0`).
- `git status --short mobile/` outputs nothing (and no `backend/` files are modified by Tasks 1–4).

- [ ] **Step 5: Commit**

```bash
git add web/src/layouts/AdminLayout.jsx web/src/routes/ProtectedRoute.jsx web/src/features/admin/ web/src/features/staff/StaffDashboardPage.jsx web/tests/portal-instant-swr.test.mjs
git commit -m "feat(web): migrate admin and staff portals to TanStack Query SWR and route prefetch"
```
