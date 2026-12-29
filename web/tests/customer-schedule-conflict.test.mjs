import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer as createHttpServer } from 'node:http';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

let server;
let guideScheduleMod;
let axiosMod;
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

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  if (node.children) return node.children.map(collectText).join(' ');
  return '';
}

async function flushAsync(ms = 30) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/customer-schedule-conflict-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  guideScheduleMod = await server.ssrLoadModule('/src/utils/guideSchedule.js');
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js');
  rewardServiceMod = await server.ssrLoadModule('/src/services/rewardService.js');
  paypalServiceMod = await server.ssrLoadModule('/src/services/paypalService.js');
  vnpayServiceMod = await server.ssrLoadModule('/src/services/vnpayService.js');
  UserEcoContextMod = await server.ssrLoadModule('/src/context/UserEcoContext.jsx');
  TourCartContextMod = await server.ssrLoadModule('/src/context/TourCartContext.jsx');
  ({ default: TourCartDrawer } = await server.ssrLoadModule('/src/components/cart/TourCartDrawer.jsx'));

  originalApiGet = axiosMod.api.get;
  originalApiPost = axiosMod.api.post;
  originalFetchMyVouchers = rewardServiceMod.default.fetchMyVouchers;
  originalPaypalConfig = paypalServiceMod.paypalService.config;
  originalVnpayConfig = vnpayServiceMod.vnpayService.config;
});

beforeEach(() => {
  const local = createMemoryStorage();
  const session = createMemoryStorage();
  local.setItem('user_info', JSON.stringify({ id: 77, name: 'Phong Test', email: 'phong@example.com' }));
  local.setItem('access_token', 'tok-conflict-test');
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
      return { data: { id: 77, name: 'Phong Test', email: 'phong@example.com', total_eco_points: 0 } };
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
});

after(async () => {
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
  globalThis.localStorage = originalLocalStorage;
  globalThis.sessionStorage = originalSessionStorage;
  if (server) await server.close();
});

test('collectCustomerBookingSlots and findCustomerScheduleConflict ignore inactive bookings and allow back-to-back', () => {
  const { collectCustomerBookingSlots, findCustomerScheduleConflict } = guideScheduleMod;

  const bookings = [
    {
      order_code: 'ORD-ACTIVE',
      tour_id: 1,
      tour_title: 'Đỉnh Bàn Cờ',
      status: 'confirmed',
      payment_status: 'paid',
      refund_status: 'none',
      departure_date_raw: '2026-12-30',
      departure_date_formatted: '30/12/2026',
      schedules: [
        { id: 10, departure_date: '2026-12-30', formatted_date: '30/12/2026', start_time: '07:30', end_time: '11:30' },
      ],
    },
    {
      order_code: 'ORD-CANCELLED',
      tour_id: 2,
      tour_title: 'Hồ Xanh',
      status: 'cancelled',
      payment_status: 'pending',
      refund_status: 'none',
      departure_date_raw: '2026-12-30',
      time_slot: '13:00 - 17:00',
    },
    {
      order_code: 'ORD-REFUNDED',
      tour_id: 3,
      tour_title: 'Bãi Rạng',
      status: 'confirmed',
      payment_status: 'refunded',
      refund_status: 'refunded',
      departure_date_raw: '2026-12-30',
      time_slot: '13:00 - 17:00',
    },
  ];

  const slots = collectCustomerBookingSlots(bookings);
  assert.equal(slots.length, 1);
  assert.equal(slots[0].orderCode, 'ORD-ACTIVE');

  // Re-booking the exact same schedule_id (e.g. for friends) -> allowed
  assert.equal(
    findCustomerScheduleConflict(
      { id: 10, departure_date: '2026-12-30', start_time: '07:30:00', end_time: '11:30:00' },
      slots
    ),
    null
  );

  // Overlapping window on a DIFFERENT schedule (id: 20, 09:30 - 13:00) on 2026-12-30 -> conflict
  const conflict = findCustomerScheduleConflict(
    { id: 20, departure_date: '2026-12-30', start_time: '09:30:00', end_time: '13:00:00' },
    slots
  );
  assert.ok(conflict);
  assert.equal(conflict.orderCode, 'ORD-ACTIVE');

  // Back-to-back window (11:30 - 15:00) on 2026-12-30 -> allowed
  assert.equal(
    findCustomerScheduleConflict(
      { departure_date: '2026-12-30', start_time: '11:30:00', end_time: '15:00:00' },
      slots
    ),
    null
  );

  // Different day -> allowed
  assert.equal(
    findCustomerScheduleConflict(
      { departure_date: '2026-12-31', start_time: '08:00:00', end_time: '12:00:00' },
      slots
    ),
    null
  );
});

test('TourCartDrawer flags overlapping selected items and blocks checkout until resolved', async () => {
  axiosMod.api.post = async (url, payload) => {
    if (String(url).includes('/orders/cart-quote/')) {
      const sub = payload.items.reduce((s, it) => s + it.adults_count * 300000, 0);
      return { data: { status: 'success', data: { items: [], subtotal: sub, discount_amount: 0, grand_total: sub } } };
    }
    return { data: {} };
  };

  let cartApi;
  function Probe() {
    cartApi = TourCartContextMod.useTourCart();
    return null;
  }

  const renderer = TestRenderer.create(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/dashboard/trekking'] },
      React.createElement(
        UserEcoContextMod.UserEcoProvider,
        null,
        React.createElement(
          TourCartContextMod.TourCartProvider,
          { currentUser: { id: 77, name: 'Phong Test', email: 'phong@example.com' } },
          React.createElement(Probe),
          React.createElement(TourCartDrawer)
        )
      )
    )
  );
  mountedRenderers.add(renderer);

  await act(async () => {
    cartApi.addItem({
      tour_id: 1,
      schedule_id: 10,
      tour_title: 'Tour Sáng A',
      tour_type: 'shared',
      vendor_id: 10,
      departure_date: '30/12/2026',
      time_slot: '07:30 - 11:30',
      unit_price: 300000,
      remaining_slots: 5,
      adults_count: 1,
      children_count: 0,
    });
    cartApi.addItem({
      tour_id: 2,
      schedule_id: 20,
      tour_title: 'Tour Sáng B',
      tour_type: 'shared',
      vendor_id: 20,
      departure_date: '30/12/2026',
      time_slot: '09:30 - 13:30',
      unit_price: 350000,
      remaining_slots: 5,
      adults_count: 1,
      children_count: 0,
    });
    cartApi.openCart();
    await flushAsync(240);
  });

  const text = collectText(renderer.root);
  assert.ok(text.includes('Trùng khung giờ'));
  assert.ok(text.includes('bị trùng khung giờ'));
  const payBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán ('));
  assert.equal(payBtn.props.disabled, true);

  // Uncheck one conflicting item -> conflict clears and checkout re-enables
  const uncheckB = renderer.root.find((n) => n.type === 'input' && n.props['aria-label'] === 'Chọn Tour Sáng B');
  await act(async () => {
    uncheckB.props.onChange();
    await flushAsync(240);
  });

  const updatedText = collectText(renderer.root);
  assert.ok(!updatedText.includes('bị trùng khung giờ'));
  const payBtnAfter = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Thanh toán ('));
  assert.equal(payBtnAfter.props.disabled, false);
});
