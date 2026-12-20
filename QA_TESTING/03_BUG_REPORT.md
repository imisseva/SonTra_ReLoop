# SONTRARELOOP – Bug Report

## BUG-001 – Admin review data is not available at the first assertion

- Severity: Medium
- Role: Admin
- Area: `AdminReviewsPage`
- Status: FAIL
- Evidence: `web/tests/admin-customer-reviews.test.mjs:128`
- Steps: mount `/admin/reviews` with the mocked review API; immediately serialize the rendered tree; search for `Tuyến Bàn Cờ`.
- Expected: watchlist, review data and approval action are rendered after the mocked API response.
- Actual: page tree does not contain `Tuyến Bàn Cờ` at the assertion point.
- Impact: review queue can appear empty/loading during the first render timing window; the automated contract is flaky or the UI state transition is not synchronized.
- Recommendation: make the loading/data transition deterministic and add an explicit wait for the API state in the test/browser contract.

## BUG-002 – Flash Sale dialog remains after successful registration

- Severity: Medium
- Role: Vendor
- Area: `VendorExperiencesPage`
- Status: FAIL
- Evidence: `web/tests/vendor-flash-sale.test.mjs:116`
- Steps: open a published tour, choose session 16, submit valid promo data, wait for the mocked 201 response.
- Expected: dialog closes and success feedback remains visible.
- Actual: the test still finds one dialog with `aria-label="Đăng ký Flash Sale"` after successful submission.
- Impact: vendor may see stale modal state after registration even though the request completed.
- Recommendation: keep modal visibility and selected tour state in one source of truth, and add a browser-level assertion for focus/toast after submit.

## BUG-003 – Backend test database migration references a missing PostgreSQL enum

- Severity: Blocker / Critical
- Role: All roles / Backend
- Area: Database migration
- Status: FAIL
- Evidence: `python manage.py test --noinput`; `backend/apps/challenging/migrations/0001_challenge_attempt_status_enum.py:6`.
- Steps: run the full Django test suite against a clean test database.
- Expected: migrations create all required types and 351 tests execute.
- Actual: migration executes `ALTER TYPE public.challenge_attempt_status ...` before that enum exists; test setup stops with `psycopg2.errors.UndefinedObject`.
- Impact: backend regression suite cannot run; role/API/database acceptance is not certifiable.
- Recommendation: make the enum migration create the type when absent or order the initial model migration before the enum alteration; verify on a clean PostgreSQL database.

## BUG-004 – Role-based end-to-end login is blocked by missing test secrets

- Severity: High
- Role: Admin, Vendor, Customer
- Area: Test environment
- Status: BLOCKED
- Evidence: no `.env.local` exists in root, `web/`, or `backend/`.
- Steps: resolve the requested `TEST_ADMIN_PASSWORD`, `TEST_VENDOR_PASSWORD`, and `TEST_USER_PASSWORD` from the repository environment.
- Expected: credentials are available to run non-destructive login tests.
- Actual: only placeholder names were supplied; no local secret file exists.
- Impact: real login, role redirects, permissions and authenticated API flows were not executed.
- Recommendation: provide test-only credentials through an ignored local secret file or environment variables.

## BUG-005 – Browser E2E evidence is unavailable in this environment

- Severity: Medium
- Role: All roles
- Area: QA tooling
- Status: BLOCKED
- Evidence: Playwright package and Python module are not installed.
- Impact: no real browser screenshots, console-error capture, responsive viewport test or network trace could be collected.
- Recommendation: install Playwright and browsers, then rerun role flows at desktop, tablet and mobile viewports.

## Historical issues verified as fixed

- `SaasSelect` DOM guard: no longer reproduces in the current web suite.
- Login/register copy mismatch: current auth render tests pass.
- Flash Sale tier quote extra fields: current pricing test passes.
