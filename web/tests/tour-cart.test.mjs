import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCartItemKey,
  clearPendingCartOrderIfMatches,
  finalizePendingCartOrderPayment,
  getCartStorageKey,
  mergeCartItem,
  readPendingCartOrder,
  readStoredCart,
  removeCartItem,
  removeCartItems,
  replaceCartItemSchedule,
  toggleAllCartItemsSelected,
  toggleCartItemSelected,
  updateCartItemCounts,
  writePendingCartOrder,
  writeStoredCart,
} from '../src/utils/tourCartStorage.js';
import {
  computeVoucherDiscount,
  evaluateCartVoucherEligibility,
} from '../src/utils/voucherUtils.js';
import { extractErrorMessage } from '../src/utils/apiError.js';

test('extractErrorMessage ignores raw HTML error pages and returns fallback', () => {
  const html404 = {
    response: {
      status: 404,
      data: '<!DOCTYPE html><html lang="en"><head><title>Page not found</title></head></html>',
    },
  };
  assert.equal(
    extractErrorMessage(html404, 'Không thể kiểm tra giá giỏ hàng lúc này.'),
    'Không thể kiểm tra giá giỏ hàng lúc này.'
  );
});

test('getCartStorageKey namespaces per user id or email', () => {
  assert.equal(getCartStorageKey({ id: 42, email: 'a@b.com' }), 'sontra_tour_cart:42');
  assert.equal(getCartStorageKey({ email: 'a@b.com' }), 'sontra_tour_cart:a@b.com');
  assert.equal(getCartStorageKey(null), 'sontra_tour_cart:guest');
});

test('mergeCartItem merges matching tour and schedule and clamps to remaining_slots', () => {
  const first = mergeCartItem([], {
    tour_id: 1,
    schedule_id: 10,
    tour_title: 'Đỉnh Bàn Cờ',
    tour_type: 'shared',
    remaining_slots: 4,
    adults_count: 2,
    children_count: 1,
    unit_price: 300000,
  });
  assert.equal(first.items.length, 1);
  assert.equal(first.items[0].key, buildCartItemKey(1, 10));

  const merged = mergeCartItem(first.items, {
    tour_id: 1,
    schedule_id: 10,
    tour_title: 'Đỉnh Bàn Cờ',
    tour_type: 'shared',
    remaining_slots: 4,
    adults_count: 2,
    children_count: 1,
    unit_price: 300000,
  });
  assert.equal(merged.items.length, 1);
  assert.equal(merged.clamped, true);
  assert.equal(merged.items[0].adults_count + merged.items[0].children_count, 4);
});

test('mergeCartItem forces children_count to 0 for individual tours', () => {
  const res = mergeCartItem([], {
    tour_id: 5,
    schedule_id: 55,
    tour_type: 'individual',
    remaining_slots: 5,
    adults_count: 1,
    children_count: 2,
    unit_price: 500000,
  });
  assert.equal(res.items[0].children_count, 0);
});

test('updateCartItemCounts respects min/max bounds and removeCartItem removes entry', () => {
  const key = buildCartItemKey(2, 20);
  const items = [
    {
      key,
      tour_id: 2,
      schedule_id: 20,
      tour_type: 'family',
      remaining_slots: 3,
      adults_count: 1,
      children_count: 1,
    },
  ];
  const decAdultBlocked = updateCartItemCounts(items, key, 'adults_count', -1);
  assert.equal(decAdultBlocked[0].adults_count, 1);

  const incChild = updateCartItemCounts(items, key, 'children_count', 1);
  assert.equal(incChild[0].children_count, 2);

  const incOverCap = updateCartItemCounts(incChild, key, 'adults_count', 1);
  assert.equal(incOverCap[0].adults_count, 1);

  assert.equal(removeCartItem(incChild, key).length, 0);
});

test('toggleCartItemSelected, toggleAllCartItemsSelected, and removeCartItems manage partial checkout selection', () => {
  const k1 = buildCartItemKey(1, 10);
  const k2 = buildCartItemKey(2, 20);
  const start = [
    { key: k1, tour_id: 1, schedule_id: 10, selected: true },
    { key: k2, tour_id: 2, schedule_id: 20, selected: true },
  ];
  const oneUnchecked = toggleCartItemSelected(start, k2);
  assert.equal(oneUnchecked[0].selected, true);
  assert.equal(oneUnchecked[1].selected, false);

  const afterPartialPaid = removeCartItems(oneUnchecked, [k1]);
  assert.equal(afterPartialPaid.length, 1);
  assert.equal(afterPartialPaid[0].key, k2);

  const allChecked = toggleAllCartItemsSelected(start, false);
  assert.equal(allChecked.every((it) => it.selected === false), true);
});

test('finalizePendingCartOrderPayment removes paid keys and clearPendingCartOrderIfMatches keeps cart', () => {
  const prevWindow = globalThis.window;
  const map = new Map();
  const storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(String(k)),
  };
  globalThis.window = { localStorage: storage };

  try {
    const user = { id: 88, email: 'u88@example.com' };
    storage.setItem('user_info', JSON.stringify(user));
    const cartKey = getCartStorageKey(user);
    writeStoredCart(cartKey, [
      { key: '1:10', tour_id: 1, schedule_id: 10 },
      { key: '2:20', tour_id: 2, schedule_id: 20 },
    ]);
    writePendingCartOrder(user, { orderId: 500, keys: ['1:10'] });
    assert.equal(readPendingCartOrder(user).orderId, 500);

    // Cancel clears pending pointer without deleting cart items
    assert.equal(clearPendingCartOrderIfMatches(500, user), true);
    assert.equal(readPendingCartOrder(user), null);
    assert.equal(readStoredCart(cartKey).length, 2);

    // Paid confirmation deletes only the paid keys
    writePendingCartOrder(user, { orderId: 501, keys: ['1:10'] });
    assert.equal(finalizePendingCartOrderPayment(501, user), true);
    assert.equal(readPendingCartOrder(user), null);
    assert.deepEqual(readStoredCart(cartKey).map((it) => it.key), ['2:20']);
  } finally {
    globalThis.window = prevWindow;
  }
});

test('replaceCartItemSchedule switches schedule, clamps guests, and merges if target schedule already exists', () => {
  const k1 = buildCartItemKey(1, 10);
  const k2 = buildCartItemKey(1, 11);
  const start = [
    {
      key: k1,
      tour_id: 1,
      schedule_id: 10,
      tour_type: 'shared',
      departure_date: '28/12/2026',
      unit_price: 300000,
      remaining_slots: 5,
      adults_count: 3,
      children_count: 0,
      selected: true,
    },
  ];

  // Switch to schedule 12 with only 2 slots -> clamps to 2
  const switched = replaceCartItemSchedule(start, k1, {
    id: 12,
    formatted_date: '30/12/2026',
    start_time: '08:00:00',
    end_time: '12:00:00',
    remaining_slots: 2,
    price: 350000,
  });
  assert.equal(switched.merged, false);
  assert.equal(switched.clamped, true);
  assert.equal(switched.items[0].key, buildCartItemKey(1, 12));
  assert.equal(switched.items[0].adults_count, 2);
  assert.equal(switched.items[0].unit_price, 350000);

  // Switch k1 when k2 already exists in cart -> merges and removes duplicate row
  const twoDates = [
    ...start,
    {
      key: k2,
      tour_id: 1,
      schedule_id: 11,
      tour_type: 'shared',
      departure_date: '29/12/2026',
      unit_price: 320000,
      remaining_slots: 6,
      adults_count: 1,
      children_count: 0,
      selected: true,
    },
  ];
  const merged = replaceCartItemSchedule(twoDates, k1, {
    id: 11,
    formatted_date: '29/12/2026',
    remaining_slots: 6,
    price: 320000,
  });
  assert.equal(merged.merged, true);
  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].adults_count, 4);
});

test('evaluateCartVoucherEligibility scopes vendor voucher to matching vendor subtotal and allows platform voucher', () => {
  const cartItems = [
    { tour_id: 1, vendor_id: 10, vendor_name: 'Vendor A', unit_price: 300000, adults_count: 1, children_count: 0, campaign_item_id: null },
    { tour_id: 2, vendor_id: 20, vendor_name: 'Vendor B', unit_price: 400000, adults_count: 1, children_count: 0, campaign_item_id: null },
  ];

  const vendorVoucher = {
    code: 'V10-10P',
    vendor_id: 10,
    vendor_name: 'Vendor A',
    funding_source: 'vendor',
    discount_percent: 10,
    min_order_value: 200000,
  };
  const vendorRes = evaluateCartVoucherEligibility(vendorVoucher, 700000, cartItems);
  assert.equal(vendorRes.eligible, true);
  assert.equal(vendorRes.eligibleSubtotal, 300000);
  assert.equal(vendorRes.scopedVendorName, 'Vendor A');
  assert.equal(computeVoucherDiscount(vendorVoucher, vendorRes.eligibleSubtotal), 30000);

  // Vendor voucher with min_order_value above Vendor A's subtotal (300k) must NOT use Vendor B's subtotal
  const highMinVendorVoucher = { ...vendorVoucher, min_order_value: 500000 };
  const highMinRes = evaluateCartVoucherEligibility(highMinVendorVoucher, 700000, cartItems);
  assert.equal(highMinRes.eligible, false);

  // Unmatched vendor voucher is rejected
  const otherVendorVoucher = { ...vendorVoucher, vendor_id: 30, vendor_name: 'Vendor C' };
  assert.equal(evaluateCartVoucherEligibility(otherVendorVoucher, 700000, cartItems).eligible, false);

  const platformVoucher = {
    code: 'ECO20',
    vendor_id: null,
    funding_source: 'platform',
    discount_amount: 20000,
    min_order_value: 500000,
  };
  const platformRes = evaluateCartVoucherEligibility(platformVoucher, 700000, cartItems);
  assert.equal(platformRes.eligible, true);
  assert.equal(platformRes.eligibleSubtotal, 700000);
  assert.equal(computeVoucherDiscount(platformVoucher, platformRes.eligibleSubtotal), 20000);
});
