# Web Tour Shopping Cart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable customers on the Web portal to add multiple tours/departure schedules into a persistent browser cart and pay for all of them in a single transaction via PayOS VietQR, VNPay Sandbox, or PayPal Sandbox.

**Architecture:** Browser-scoped cart state (`localStorage` per authenticated user) exposed via `TourCartContext` inside `UserDashboardLayout`, paired with a topbar Cart button and right-side `TourCartDrawer` that quotes and checks out through new `POST /api/v1/orders/cart-quote/` and `POST /api/v1/orders/cart-checkout/` endpoints. Backend creates one `Orders` record for single-gateway payment and one `OrderVendors` + `OrderItems` per `(tour, schedule)` so existing bookings, QR check-in, guide, review, expiry, and partial refund flows continue to work unchanged.

**Tech Stack:** Python 3 / Django / DRF, React 18 / Vite 5 / Tailwind CSS v4 / Lucide React, Node test runner (`node --test`), Django SQLite test runner (`run_payment_tests.py`).

**Spec:** [2026-12-27-web-tour-cart-design.md](file:///d:/my-projects/pbl6/SonTra_ReLoop/docs/superpowers/specs/2026-12-27-web-tour-cart-design.md)

## Global Constraints

- Web only (`/dashboard/*`); Mobile (Flutter) is out of scope.
- Cart storage uses `localStorage` scoped by user; no new database tables or migrations.
- Cart checkout always collects 100% upfront; `pay_deposit` is disabled for cart checkout (single-tour booking keeps deposit support).
- Existing single-tour booking (`POST /api/v1/orders/booking/`) and `"Xác nhận & Thanh toán"` flow remain intact.
- Vietnamese (`vi`) UI copy and validation errors.

## Review Focus

- **Duplicate schedule in cart or request:** Adding the same `(tour_id, schedule_id)` merges quantities (clamped to `remaining_slots`), and backend rejects duplicate `schedule_id` payloads cleanly with 400.
- **Partial availability failure at checkout:** If 1 of N tours in the cart runs out of slots or fails `cutoff_hours` / `individual` children check, the entire `transaction.atomic()` rolls back so no other tour's slots are consumed.
- **Mixed-vendor cart with vendor/tour-specific voucher:** Vendor-specific or tour-specific vouchers are rejected with a clear Vietnamese message unless every item in the cart matches that vendor/tour; platform vouchers validate against the combined cart subtotal and allocate `platform_discount` proportionally across `OrderVendors`.
- **Flash Sale tier jump & per-customer quota:** `cart-checkout` locks `CampaignItems`, checks `max_per_customer`, validates `expected_total_price` (returning 409 `FLASH_SALE_PRICE_CHANGED` if mismatched), and releases `sold_quantity` if unpaid order expires/cancels.
- **Account switch isolation:** Cart items stored in `localStorage` are keyed by authenticated user ID/email so switching users never leaks another user's cart.

---

### Task 1: Backend Cart Quote & Checkout API

**Files:**
- Create: `backend/apps/orders/serializers/cart_serializers.py`
- Create: `backend/apps/orders/services/cart_service.py`
- Create: `backend/apps/orders/views/cart_views.py`
- Modify: `backend/apps/orders/urls.py`
- Test: `backend/apps/orders/test_cart_checkout.py`

**Interfaces:**
- Consumes: `TourService`, `calculate_tour_pricing`, `validate_booking_steps`, `calculate_tiered_quote`, `FlashSalePriceChangedError`, `resolve_and_validate_booking_vouchers`, `expire_unpaid_bookings`, `PayOSService.create_payment_link`, `PayPalClient`, `vnpay_service.is_configured`.
- Produces:
  - `POST /api/v1/orders/cart-quote/` -> `{ status: 'success', data: { items, subtotal, discount_amount, voucher_discount, points_discount, grand_total, voucher_code } }`
  - `POST /api/v1/orders/cart-checkout/` -> `{ status: 'success', message, data: { order_id, order_code, total_price, total_price_formatted, payment_method, payment_status, payos, payos_order_code, items_count, items } }`

- [ ] **Step 1: Write failing backend tests in `backend/apps/orders/test_cart_checkout.py`**

Cover:
1. `test_cart_quote_calculates_multi_tour_total_and_platform_voucher`: 2 tours from different vendors + platform voucher returns summed `subtotal`, `discount_amount`, and `grand_total` without consuming the voucher.
2. `test_cart_quote_rejects_vendor_voucher_on_mixed_vendor_cart`: 2 tours from different vendors + vendor voucher returns 400 with Vietnamese error.
3. `test_cart_checkout_creates_single_order_and_multiple_order_vendors`: 2 tours + 200 RE-Points discount (`use_points_discount=True`) creates 1 `Orders` (with summed `grand_total`), 2 `OrderVendors` (with proportional `platform_discount` summing to 40,000), 2 `OrderItems`, 1 `PointsLedger(-200)`, and 1 PayOS `create_payment_link` call for the combined `grand_total`.
4. `test_cart_checkout_rolls_back_when_second_tour_has_insufficient_slots`: 1st tour valid, 2nd tour `remaining_slots < guests` -> raises error before saving order/modifying 1st tour's `booked_count`.
5. `test_cart_checkout_flash_sale_price_mismatch_raises_409`: `expected_total_price` mismatch on Flash Sale cart returns 409 `FLASH_SALE_PRICE_CHANGED`.

- [ ] **Step 2: Run backend tests to verify failure**

Run: `.\venv\Scripts\python.exe run_payment_tests.py apps.orders.test_cart_checkout` (in `backend/`)
Expected: FAIL (`ModuleNotFoundError` / `ImportError`).

- [ ] **Step 3: Implement serializers in `backend/apps/orders/serializers/cart_serializers.py`**

Define `CartItemInputSerializer`, `CartQuoteSerializer`, and `CartCheckoutSerializer` with phone validation (9–15 digits), unique `schedule_id` validation, and `payment_method` choices `('payos', 'paypal', 'vnpay')`.

- [ ] **Step 4: Implement `CartService` in `backend/apps/orders/services/cart_service.py`**

Implement `quote_cart(data, *, customer)` and `checkout_cart(data, *, customer)`:
- Lock `TourSchedules` and `CampaignItems` sorted by `id` inside `transaction.atomic()`.
- Validate each item via `validate_booking_steps`, compute regular or Flash Sale tiered prices, allocate platform voucher + RE-Points discount proportionally across items (`grand_total = sum(item_grand_totals)`).
- Create 1 `Orders` (`hold_minutes`), N `OrderVendors`, N `OrderItems`, and `TourParticipants`.
- Create PayOS link + `PaymentTransactions` when `payment_method == 'payos'`.

- [ ] **Step 5: Implement `CartQuoteView` & `CartCheckoutView` in `backend/apps/orders/views/cart_views.py` and wire into `backend/apps/orders/urls.py`**

Map `cart-quote/` and `cart-checkout/` under `/api/v1/orders/`.

- [ ] **Step 6: Run backend tests to verify pass**

Run: `.\venv\Scripts\python.exe run_payment_tests.py apps.orders.test_cart_checkout apps.orders.test_booking_quote apps.payments.test_vnpay apps.payments.test_paypal`
Expected: PASS (0 failures).

---

### Task 2: Frontend Cart Context, Voucher Helper & Query Invalidation

**Files:**
- Create: `web/src/utils/voucherUtils.js`
- Create: `web/src/context/TourCartContext.jsx`
- Modify: `web/src/lib/queryInvalidation.js`
- Test: `web/tests/tour-cart.test.mjs`

**Interfaces:**
- Produces:
  - `computeVoucherDiscount(voucher, subtotal)`
  - `evaluateVoucherEligibility(voucher, subtotal, tour)`
  - `evaluateCartVoucherEligibility(voucher, subtotal, items)`
  - `getCartStorageKey(user)` / `mergeCartItem(items, newItem)` / `updateCartItemCounts(items, key, field, delta)` / `removeCartItem(items, key)` (pure helpers exported for unit testing)
  - `TourCartProvider`, `useTourCart()` -> `{ items, itemCount, isOpen, openCart, closeCart, addItem, updateItemCounts, removeItem, clearCart }`

- [ ] **Step 1: Write failing web unit tests in `web/tests/tour-cart.test.mjs`**

Test:
- `mergeCartItem` merges matching `(tour_id, schedule_id)` and clamps to `remaining_slots`, forces `children_count = 0` for `individual` tours.
- `updateCartItemCounts` respects min adults = 1, min children = 0, max = `remaining_slots`.
- `evaluateCartVoucherEligibility` rejects vendor/tour-specific vouchers on multi-vendor/multi-tour carts and allows platform vouchers meeting `min_order_value`.
- `getCartStorageKey` namespaces per user ID/email.

- [ ] **Step 2: Run web tests to verify failure**

Run: `node --test tests/tour-cart.test.mjs` (in `web/`)
Expected: FAIL (`ERR_MODULE_NOT_FOUND`).

- [ ] **Step 3: Implement `web/src/utils/voucherUtils.js`, `web/src/context/TourCartContext.jsx`, and update `web/src/lib/queryInvalidation.js`**

- [ ] **Step 4: Run web tests to verify pass**

Run: `node --test tests/tour-cart.test.mjs`
Expected: PASS.

---

### Task 3: Topbar Cart Button & Cart Drawer in `UserDashboardLayout.jsx`

**Files:**
- Create: `web/src/components/cart/TourCartDrawer.jsx`
- Modify: `web/src/layouts/UserDashboardLayout.jsx`

**Interfaces:**
- Consumes: `useTourCart()`, `PayOSPaymentModal`, `paypalService`, `openPayPalCheckout`, `vnpayService`, `openVNPayCheckout`, `rewardService`, `evaluateCartVoucherEligibility`, `computeVoucherDiscount`, `calculateClientTierQuote`.

- [ ] **Step 1: Implement `web/src/components/cart/TourCartDrawer.jsx`**

Includes:
- Item list with cover image, title, vendor name, departure date/time, +/- guest buttons, remove button, and per-item subtotal.
- Live quote sync via `POST /api/v1/orders/cart-quote/` whenever cart items, voucher, or RE-Points toggle change (with clear error banner if any item became unavailable).
- Contact form (prefilled from `currentUser`), health declaration checkbox, platform/eligible voucher picker, 200 RE-Points toggle, payment method selector (`payos`, `vnpay`, `paypal`).
- Submit to `POST /api/v1/orders/cart-checkout/`: opens `PayOSPaymentModal` on PayOS (clears cart and navigates to `/dashboard/bookings` on success; keeps cart if cancelled), or creates & redirects for VNPay / PayPal.

- [ ] **Step 2: Wire `TourCartProvider`, topbar Cart button with count badge, and `TourCartDrawer` in `web/src/layouts/UserDashboardLayout.jsx`**

---

### Task 4: Add "Thêm vào giỏ" Button in `TrekkingFigmaPage.jsx` & Final Verification

**Files:**
- Modify: `web/src/features/dashboard/pages/TrekkingFigmaPage.jsx`

**Interfaces:**
- Consumes: `useTourCart()`, `computeVoucherDiscount`, `evaluateVoucherEligibility` from `../../../utils/voucherUtils`.

- [ ] **Step 1: Replace duplicate voucher helpers in `TrekkingFigmaPage.jsx` with imports from `../../../utils/voucherUtils`**
- [ ] **Step 2: Add "Thêm vào giỏ" action & inline confirmation toast ("Đã thêm vào giỏ · Xem giỏ") next to "Xác nhận & Thanh toán" in `TrekkingFigmaPage.jsx`**
- [ ] **Step 3: Run full verification**

Run in `backend/`:
`.\venv\Scripts\python.exe run_payment_tests.py apps.orders.test_cart_checkout apps.orders.test_booking_quote apps.payments.test_vnpay apps.payments.test_paypal apps.tours.test_web_bugfixes`

Run in `web/`:
`npm test; npm run build:spa`

Expected: All backend and frontend tests pass and Vite SPA build succeeds cleanly.
