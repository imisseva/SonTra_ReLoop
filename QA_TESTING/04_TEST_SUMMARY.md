# SONTRARELOOP – Test Summary

## Execution date

2026-12-20 (Asia/Bangkok)

## Results

The Excel workbook contains 69 planned/executed evidence rows. The status totals are:

| Status | Count |
|---|---:|
| PASS | 34 |
| FAIL | 3 |
| BLOCKED | 32 |
| NOT TESTED | 0 |
| Total | 69 |

Functional success rate among executable cases (`PASS / (PASS + FAIL)`) is **91.9%**. Overall completion against the planned matrix is **49.3%** because role/database/browser execution is blocked by environment/tooling dependencies.

## Automated suites

- Web: 29 tests, 27 PASS, 2 FAIL.
- Backend: 351 tests discovered; test setup fails before execution because a PostgreSQL enum is missing.
- Mobile Flutter: 113 tests PASS.
- Web production build and SSR/prerender build: PASS.
- Django system check: PASS.
- HTTP smoke: backend `/` and frontend `/`, `/tour`: HTTP 200.

## Role coverage

- Admin: no real login; role flow BLOCKED by missing `.env.local` test password and the backend migration blocker. One admin review UI test fails.
- Vendor: no real login; role flow BLOCKED. One Flash Sale success-dialog UI test fails.
- Customer: no real login; role flow BLOCKED.
- Guide/mobile: automated Flutter tests PASS, but no connected-device/API-backed role session was executed.

## Highest-priority actions

1. Fix `challenge_attempt_status` migration on a clean PostgreSQL database.
2. Provide test-only role credentials through an ignored `.env.local` or process environment.
3. Install Playwright and execute browser flows with screenshots, console and network logs.
4. Resolve the two remaining web UI test failures.
5. Rerun backend 351-test suite and all three role journeys before demo acceptance.
