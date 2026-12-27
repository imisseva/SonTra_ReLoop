import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer as createHttpServer } from 'node:http';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

let server;
let axiosMod;
let authServiceMod;
let rewardServiceMod;
let paypalServiceMod;
let vnpayServiceMod;
let UserEcoContextMod;
let TourCartContextMod;
let TourCartDrawer;
let originalApiGet;
let originalApiPost;
let originalFetchMyVouchers;
let originalPaypalConfig;
let originalVnpayConfig;
let originalVnpayCreate;
let tourCartStorageMod;

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
const originalLocalStorage = globalThis.localStorage;
const originalSessionStorage = globalThis.sessionStorage;
const mountedRenderers = new Set();

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key(index) { return Array.from(map.keys())[index] ?? null; },
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(String(key), String(value)); },
    removeItem(key) { map.delete(String(key)); },
    clear() { map.clear(); },
  };
}

function trackRenderer(renderer) {
  mountedRenderers.add(renderer);
  return renderer;
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  if (node.children) return node.children.map(collectText).join(' ');
  return '';
}

function makeDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushAsync(ms = 30) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/cart-checklist-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js');
  authServiceMod = await server.ssrLoadModule('/src/features/auth/api/authService.js');
  rewardServiceMod = await server.ssrLoadModule('/src/services/rewardService.js');
  paypalServiceMod = await server.ssrLoadModule('/src/services/paypalService.js');
  vnpayServiceMod = await server.ssrLoadModule('/src/services/vnpayService.js');
  tourCartStorageMod = await server.ssrLoadModule('/src/utils/tourCartStorage.js');
  UserEcoContextMod = await server.ssrLoadModule('/src/context/UserEcoContext.jsx');
  TourCartContextMod = await server.ssrLoadModule('/src/context/TourCartContext.jsx');
  ({ default: TourCartDrawer } = await server.ssrLoadModule('/src/components/cart/TourCartDrawer.jsx'));

  originalApiGet = axiosMod.api.get;
  originalApiPost = axiosMod.api.post;
  originalFetchMyVouchers = rewardServiceMod.default.fetchMyVouchers;
  originalPaypalConfig = paypalServiceMod.paypalService.config;
  originalVnpayConfig = vnpayServiceMod.vnpayService.config;
  originalVnpayCreate = vnpayServiceMod.vnpayService.create;
});

beforeEach(() => {
  const local = createMemoryStorage();
  const session = createMemoryStorage();
  local.setItem('user_info', JSON.stringify({ id: 77, name: 'Phong Test', email: 'phong@example.com', phone: '0905111222' }));
  local.setItem('access_token', 'tok-test-cart');
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  globalThis.window = {
    localStorage: local,
    sessionStorage: session,
    location: { href: 'http://localhost:5173/dashboard/trekking', assign() {} },
    setTimeout,
    clearTimeout,
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.document = {
    addEventListener() {},
    removeEventListener() {},
  };

  axiosMod.api.get = async (url) => {
    if (String(url).includes('/accounts/me/')) {
      return { data: { id: 77, name: 'Phong Test', email: 'phong@example.com', phone: '0905111222', total_eco_points: 300 } };
    }
    return { data: { status: 'success', data: [] } };
  };
  rewardServiceMod.default.fetchMyVouchers = async () => [];
  paypalServiceMod.paypalService.config = async () => ({ available: true });
  vnpayServiceMod.vnpayService.config = async () => ({ available: true });
});

afterEach(() => {
  for (const r of mountedRenderers) {
    act(() => {
      r.unmount();
    });
  }
  mountedRenderers.clear();
  axiosMod.api.get = originalApiGet;
  axiosMod.api.post = originalApiPost;
  rewardServiceMod.default.fetchMyVouchers = originalFetchMyVouchers;
  paypalServiceMod.paypalService.config = originalPaypalConfig;
  vnpayServiceMod.vnpayService.config = originalVnpayConfig;
  vnpayServiceMod.vnpayService.create = originalVnpayCreate;
});

after(async () => {
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
  globalThis.localStorage = originalLocalStorage;
  globalThis.sessionStorage = originalSessionStorage;
  if (server) await server.close();
});

function renderCartHarness({ initialUser = { id: 77, name: 'Phong Test', email: 'phong@example.com', phone: '0905111222' }, onOrderSuccess } = {}) {
  let cartApi;
  function Probe() {
    cartApi = TourCartContextMod.useTourCart();
    return null;
  }
  const App = ({ userProp }) =>
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/dashboard/trekking'] },
      React.createElement(
        UserEcoContextMod.UserEcoProvider,
        null,
        React.createElement(
          TourCartContextMod.TourCartProvider,
          { currentUser: userProp },
          React.createElement(Probe),
          React.createElement(TourCartDrawer, { onOrderSuccess })
        )
      )
    );

  const renderer = trackRenderer(
    TestRenderer.create(React.createElement(App, { userProp: initialUser }))
  );
  return {
    renderer,
    getCart: () => cartApi,
    rerenderUser: (nextUser) =>
      act(() => {
        renderer.update(React.createElement(App, { userProp: nextUser }));
      }),
  };
}

test('TC 1 & 13: Add and remove tour updates badge/total and shows empty state when cart is empty', async () => {
  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const sub = payload.items.reduce((s, it) => s + it.adults_count * 300000, 0);
      return { data: { status: 'success', data: { items: payload.items.map((it) => ({ ...it, subtotal: it.adults_count * 300000, remaining_slots: 5 })), subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    return { data: { status: 'success', data: {} } };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => { await flushAsync(20); });

  // TC 13: initially empty
  assert.equal(getCart().itemCount, 0);
  assert.ok(collectText(renderer.root).includes('Giỏ hàng đang trống'));
  assert.equal(renderer.root.findAll((n) => n.type === 'button' && collectText(n).includes('Thanh toán (')).length, 0);

  // TC 1: add 1 tour then remove it
  await act(async () => {
    getCart().addItem({
      tour_id: 1,
      schedule_id: 10,
      tour_title: 'Đỉnh Bàn Cờ',
      tour_type: 'shared',
      vendor_id: 10,
      vendor_name: 'Sơn Trà Xanh',
      departure_date: '28/12/2026',
      time_slot: '07:30 - 11:30',
      unit_price: 300000,
      remaining_slots: 5,
      adults_count: 1,
      children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  assert.equal(getCart().itemCount, 1);
  assert.ok(collectText(renderer.root).includes('Đỉnh Bàn Cờ'));
  assert.ok(collectText(renderer.root).includes('300.000 đ'));

  const removeBtn = renderer.root.find((n) => n.type === 'button' && n.props['aria-label'] === 'Xóa Đỉnh Bàn Cờ');
  await act(async () => {
    removeBtn.props.onClick();
    await flushAsync(30);
  });
  assert.equal(getCart().itemCount, 0);
  assert.ok(collectText(renderer.root).includes('Giỏ hàng đang trống'));
});

test('TC 2, 3 & 7: Same vendor vs multi-vendor tours and duplicate schedule merge vs different date split', async () => {
  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const items = payload.items.map((it) => ({
        ...it,
        subtotal: it.adults_count * (it.tour_id === 1 ? 300000 : 450000),
        remaining_slots: 6,
      }));
      const sub = items.reduce((s, x) => s + x.subtotal, 0);
      return { data: { status: 'success', data: { items, subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    return { data: {} };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => { await flushAsync(20); });

  await act(async () => {
    // Vendor A - Tour 1 - Date 1
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Tour A1', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 6, adults_count: 1, children_count: 0,
    });
    // TC 7a: Duplicate (same tour_id & schedule_id) merges to 2 adults
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Tour A1', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 6, adults_count: 1, children_count: 0,
    });
    // TC 7b: Same tour_id but different schedule_id (different date) stays separate
    getCart().addItem({
      tour_id: 1, schedule_id: 11, tour_title: 'Tour A1', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '29/12/2026',
      unit_price: 300000, remaining_slots: 6, adults_count: 1, children_count: 0,
    });
    // TC 3: Vendor B - Tour 2
    getCart().addItem({
      tour_id: 2, schedule_id: 20, tour_title: 'Tour B1', tour_type: 'shared',
      vendor_id: 20, vendor_name: 'Vendor B', departure_date: '30/12/2026',
      unit_price: 450000, remaining_slots: 6, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  assert.equal(getCart().itemCount, 3);
  assert.equal(getCart().items[0].adults_count, 2);
  const txt = collectText(renderer.root);
  assert.ok(txt.includes('Vendor A'));
  assert.ok(txt.includes('Vendor B'));
  // 2*300k + 1*300k + 1*450k = 1.350.000 đ
  assert.ok(txt.includes('1.350.000 đ'));
});

test('TC 5 & 6: Increment/decrement guest counts updates total live and blocks exceeding remaining slots', async () => {
  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const items = payload.items.map((it) => ({
        ...it,
        subtotal: it.adults_count * 250000 + Math.floor(250000 * 0.7) * it.children_count,
        remaining_slots: 2,
      }));
      const sub = items.reduce((s, x) => s + x.subtotal, 0);
      return { data: { status: 'success', data: { items, subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    return { data: {} };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => {
    getCart().addItem({
      tour_id: 3, schedule_id: 30, tour_title: 'Hồ Xanh', tour_type: 'family',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 250000, remaining_slots: 2, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  assert.ok(collectText(renderer.root).includes('250.000 đ'));

  const incAdultBtn = renderer.root.find((n) => n.type === 'button' && n.props['aria-label'] === 'Tăng người lớn');
  assert.equal(incAdultBtn.props.disabled, false);

  await act(async () => {
    incAdultBtn.props.onClick();
    await flushAsync(240);
  });

  assert.equal(getCart().items[0].adults_count, 2);
  assert.ok(collectText(renderer.root).includes('500.000 đ'));

  // TC 6: now 2 == remaining_slots (2), both + buttons must be disabled and cannot reach 3
  const incAdultAfter = renderer.root.find((n) => n.type === 'button' && n.props['aria-label'] === 'Tăng người lớn');
  const incChildAfter = renderer.root.find((n) => n.type === 'button' && n.props['aria-label'] === 'Tăng trẻ em');
  assert.equal(incAdultAfter.props.disabled, true);
  assert.equal(incChildAfter.props.disabled, true);
  await act(async () => {
    getCart().updateItemCounts('3:30', 'adults_count', 1);
    await flushAsync(20);
  });
  assert.equal(getCart().items[0].adults_count, 2);
});

test('TC 4, 12 (PayOS cancel) & 16 (double click): Checkout submits once, keeps cart on cancel, clears on PayOS success', async () => {
  const checkoutDeferred = makeDeferred();
  let checkoutCalls = 0;

  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const sub = payload.items.reduce((s, it) => s + it.adults_count * 300000, 0);
      return { data: { status: 'success', data: { items: payload.items.map((it) => ({ ...it, subtotal: it.adults_count * 300000, remaining_slots: 5 })), subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    if (String(url).includes('/orders/cart-checkout/')) {
      checkoutCalls += 1;
      return checkoutDeferred.promise;
    }
    return { data: {} };
  };

  let successMsg = '';
  const { renderer, getCart } = renderCartHarness({ onOrderSuccess: (m) => { successMsg = m; } });
  await act(async () => {
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Tour A', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().addItem({
      tour_id: 2, schedule_id: 20, tour_title: 'Tour B', tour_type: 'shared',
      vendor_id: 20, vendor_name: 'Vendor B', departure_date: '29/12/2026',
      unit_price: 300000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  // Check health declaration checkbox
  const checkboxes = renderer.root.findAll((n) => n.type === 'input' && n.props.type === 'checkbox');
  const healthCheckbox = checkboxes[checkboxes.length - 1];
  await act(async () => {
    healthCheckbox.props.onChange({ target: { checked: true } });
    await flushAsync(10);
  });

  // TC 16: Double-click checkout rapidly -> only 1 POST /orders/cart-checkout/
  const payBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán ('));
  await act(async () => {
    payBtn.props.onClick();
    payBtn.props.onClick();
    await flushAsync(10);
  });
  assert.equal(checkoutCalls, 1);
  const payBtnWhileLoading = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Đang tạo đơn'));
  assert.equal(payBtnWhileLoading.props.disabled, true);

  await act(async () => {
    checkoutDeferred.resolve({
      data: {
        status: 'success',
        data: {
          order_id: 99,
          order_code: 'ORD-CART-99',
          total_price: 600000,
          payos_order_code: 99123,
          payos: { qrCode: 'QR_DATA', orderCode: 99123, amount: 600000 },
        },
      },
    });
    await flushAsync(30);
  });

  // TC 12: If PayOS modal is cancelled before paying, cart items remain intact
  const payosModal = renderer.root.find((n) => n.props && 'onPaymentSuccess' in n.props && 'onCancelled' in n.props);
  await act(async () => {
    payosModal.props.onCancelled();
    payosModal.props.onClose();
    await flushAsync(20);
  });
  assert.equal(getCart().itemCount, 2);

  // TC 4: Retry checkout & when PayOS payment succeeds, cart is cleared and success callback fires
  const retryPayBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán (2 chuyến)'));
  await act(async () => {
    retryPayBtn.props.onClick();
    await flushAsync(30);
  });
  await act(async () => {
    payosModal.props.onPaymentSuccess();
    await flushAsync(20);
  });
  assert.equal(getCart().itemCount, 0);
  assert.ok(successMsg.includes('Thanh toán giỏ hàng thành công'));
});

test('TC 14: Cart persists across reload (remount) and logout + login back into same account', async () => {
  axiosMod.api.post = async () => ({ data: { status: 'success', data: { items: [], subtotal: 300000, discount_amount: 0, grand_total: 300000 } } });

  const firstMount = renderCartHarness();
  await act(async () => {
    firstMount.getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Đỉnh Bàn Cờ', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 5, adults_count: 2, children_count: 0,
    });
    await flushAsync(20);
  });
  assert.equal(firstMount.getCart().itemCount, 1);

  // Simulate F5 reload (unmount + remount)
  act(() => { firstMount.renderer.unmount(); });
  mountedRenderers.delete(firstMount.renderer);

  const reloaded = renderCartHarness();
  await act(async () => { await flushAsync(20); });
  assert.equal(reloaded.getCart().itemCount, 1);
  assert.equal(reloaded.getCart().items[0].adults_count, 2);

  // Simulate logout (clearAuthSession + user -> null) then login back as user 77
  await authServiceMod.default.logout();
  reloaded.rerenderUser(null);
  assert.equal(reloaded.getCart().itemCount, 0); // guest has empty cart

  reloaded.rerenderUser({ id: 77, name: 'Phong Test', email: 'phong@example.com' });
  assert.equal(reloaded.getCart().itemCount, 1);
  assert.equal(reloaded.getCart().items[0].adults_count, 2);
});

test('TC 15: Tour unavailable/price error from server quote disables checkout and displays alert', async () => {
  axiosMod.api.post = async (url) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const err = new Error('Quote failed');
      err.response = { status: 400, data: { message: 'Tour #1 không còn mở bán hoặc đã hết chỗ.' } };
      throw err;
    }
    return { data: {} };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => {
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Đỉnh Bàn Cờ', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  const alertNode = renderer.root.find((n) => n.props?.role === 'alert');
  assert.ok(collectText(alertNode).includes('Tour #1 không còn mở bán'));
  const payBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán ('));
  assert.equal(payBtn.props.disabled, true);
});

test('TC 9: Partial checkout via checkboxes pays only checked tours and keeps unchecked tours in cart', async () => {
  let lastCheckoutItems = null;
  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const items = payload.items.map((it) => ({
        ...it,
        subtotal: it.adults_count * (it.tour_id === 1 ? 300000 : 450000),
        remaining_slots: 5,
      }));
      const sub = items.reduce((s, x) => s + x.subtotal, 0);
      return { data: { status: 'success', data: { items, subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    if (String(url).includes('/orders/cart-checkout/')) {
      lastCheckoutItems = payload.items;
      return {
        data: {
          status: 'success',
          data: {
            order_id: 105,
            order_code: 'ORD-PARTIAL-105',
            total_price: 300000,
            payos_order_code: 10511,
            payos: { qrCode: 'QR_PARTIAL', orderCode: 10511, amount: 300000 },
          },
        },
      };
    }
    return { data: {} };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => {
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Tour A', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().addItem({
      tour_id: 2, schedule_id: 20, tour_title: 'Tour B', tour_type: 'shared',
      vendor_id: 20, vendor_name: 'Vendor B', departure_date: '29/12/2026',
      unit_price: 450000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  // Uncheck Tour B, keep Tour A checked
  const tourBCheckbox = renderer.root.find((n) => n.type === 'input' && n.props['aria-label'] === 'Chọn Tour B');
  await act(async () => {
    tourBCheckbox.props.onChange();
    await flushAsync(240);
  });

  assert.ok(collectText(renderer.root).includes('Thanh toán (1 chuyến)'));
  assert.ok(collectText(renderer.root).includes('300.000 đ'));

  // Check health declaration and submit partial checkout
  const checkboxes = renderer.root.findAll((n) => n.type === 'input' && n.props.type === 'checkbox');
  const healthCheckbox = checkboxes[checkboxes.length - 1];
  await act(async () => {
    healthCheckbox.props.onChange({ target: { checked: true } });
    await flushAsync(10);
  });

  const payBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán (1 chuyến)'));
  await act(async () => {
    payBtn.props.onClick();
    await flushAsync(30);
  });

  assert.equal(lastCheckoutItems.length, 1);
  assert.equal(lastCheckoutItems[0].tour_id, 1);

  const payosModal = renderer.root.find((n) => n.props && 'onPaymentSuccess' in n.props);
  await act(async () => {
    payosModal.props.onPaymentSuccess();
    await flushAsync(20);
  });

  // Only Tour A was removed; unchecked Tour B stays in cart
  assert.equal(getCart().itemCount, 1);
  assert.equal(getCart().items[0].tour_id, 2);
});

test('TC 12 (VNPAY): Keeps cart before redirect, reuses order on gateway create retry, and removes only after paid', async () => {
  let checkoutCount = 0;
  let vnpayCreateCount = 0;
  let redirectedUrl = '';
  globalThis.window.location.assign = (href) => {
    redirectedUrl = href;
  };

  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const sub = payload.items.reduce((s, it) => s + it.adults_count * 300000, 0);
      return { data: { status: 'success', data: { items: payload.items.map((it) => ({ ...it, subtotal: 300000, remaining_slots: 5 })), subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    if (String(url).includes('/orders/cart-checkout/')) {
      checkoutCount += 1;
      return { data: { status: 'success', data: { order_id: 777, order_code: 'ORD-VNP-777', total_price: 300000 } } };
    }
    return { data: {} };
  };

  vnpayServiceMod.vnpayService.create = async (orderId) => {
    vnpayCreateCount += 1;
    if (vnpayCreateCount === 1) {
      throw new Error('Lỗi mạng tạm thời');
    }
    return { payment_url: `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?order_id=${orderId}` };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => {
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Tour VNPAY', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026',
      unit_price: 300000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  // Switch payment method to VNPAY and accept health declaration
  const vnpayBtn = renderer.root.find((n) => n.type === 'button' && collectText(n) === 'VNPAY');
  await act(async () => {
    vnpayBtn.props.onClick();
    await flushAsync(10);
  });
  const checkboxes = renderer.root.findAll((n) => n.type === 'input' && n.props.type === 'checkbox');
  await act(async () => {
    checkboxes[checkboxes.length - 1].props.onChange({ target: { checked: true } });
    await flushAsync(10);
  });

  // 1st click: cart-checkout succeeds (777), vnpay.create fails
  const payBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán (1 chuyến)'));
  await act(async () => {
    payBtn.props.onClick();
    await flushAsync(30);
  });
  assert.equal(checkoutCount, 1);
  assert.equal(vnpayCreateCount, 1);
  assert.equal(getCart().itemCount, 1);

  // 2nd click: reuses order 777 without calling cart-checkout again; redirects while keeping cart until paid
  await act(async () => {
    payBtn.props.onClick();
    await flushAsync(30);
  });
  assert.equal(checkoutCount, 1);
  assert.equal(vnpayCreateCount, 2);
  assert.ok(redirectedUrl.includes('order_id=777'));
  assert.equal(getCart().itemCount, 1);
  assert.equal(tourCartStorageMod.readPendingCartOrder().orderId, 777);
});

test('TC 8: Edit departure schedule directly inside Cart Drawer updates date, slot, and quoted price', async () => {
  axiosMod.api.get = async (url) => {
    if (String(url).includes('/accounts/me/')) {
      return { data: { id: 77, name: 'Phong Test', email: 'phong@example.com', total_eco_points: 0 } };
    }
    if (String(url).includes('/tours/1/')) {
      return {
        data: {
          status: 'success',
          data: {
            id: 1,
            schedules: [
              { id: 10, formatted_date: '28/12/2026', start_time: '07:30:00', end_time: '11:30:00', remaining_slots: 5, status: 'open', price: 300000 },
              { id: 12, formatted_date: '31/12/2026', start_time: '13:30:00', end_time: '17:00:00', remaining_slots: 4, status: 'open', price: 380000 },
            ],
          },
        },
      };
    }
    return { data: { status: 'success', data: [] } };
  };

  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const items = payload.items.map((it) => ({
        ...it,
        subtotal: it.schedule_id === 12 ? 380000 : 300000,
        remaining_slots: it.schedule_id === 12 ? 4 : 5,
      }));
      const sub = items.reduce((s, x) => s + x.subtotal, 0);
      return { data: { status: 'success', data: { items, subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    return { data: {} };
  };

  const { renderer, getCart } = renderCartHarness();
  await act(async () => {
    getCart().addItem({
      tour_id: 1, schedule_id: 10, tour_title: 'Đỉnh Bàn Cờ', tour_type: 'shared',
      vendor_id: 10, vendor_name: 'Vendor A', departure_date: '28/12/2026', time_slot: '07:30 - 11:30',
      unit_price: 300000, remaining_slots: 5, adults_count: 1, children_count: 0,
    });
    getCart().openCart();
    await flushAsync(240);
  });

  const changeBtn = renderer.root.find((n) => n.type === 'button' && collectText(n) === 'Đổi lịch');
  await act(async () => {
    changeBtn.props.onClick();
    await flushAsync(40);
  });

  const selectNode = renderer.root.find((n) => n.type === 'select' && n.props['aria-label'] === 'Chọn lịch mới cho Đỉnh Bàn Cờ');
  await act(async () => {
    selectNode.props.onChange({ target: { value: '12' } });
    await flushAsync(240);
  });

  assert.equal(getCart().items[0].schedule_id, 12);
  assert.equal(getCart().items[0].departure_date, '31/12/2026');
  assert.equal(getCart().items[0].time_slot, '13:30 - 17:00');
  assert.ok(collectText(renderer.root).includes('380.000 đ'));
});
