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
let UserEcoContextMod;
let VendorDataContextMod;
let BookingsPage;
let VendorBookingsPage;
let originalApiGet;
let originalApiPatch;
let originalApiPost;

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
    cacheDir: 'node_modules/.cache/vendor-complete-booking-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js');
  UserEcoContextMod = await server.ssrLoadModule('/src/context/UserEcoContext.jsx');
  VendorDataContextMod = await server.ssrLoadModule('/src/context/VendorDataContext.jsx');
  ({ default: BookingsPage } = await server.ssrLoadModule('/src/features/dashboard/pages/BookingsPage.jsx'));
  ({ default: VendorBookingsPage } = await server.ssrLoadModule('/src/features/vendor/pages/VendorBookingsPage.jsx'));

  originalApiGet = axiosMod.api.get;
  originalApiPatch = axiosMod.api.patch;
  originalApiPost = axiosMod.api.post;
});

beforeEach(() => {
  const local = createMemoryStorage();
  const session = createMemoryStorage();
  local.setItem('user_info', JSON.stringify({ id: 77, name: 'Test User', email: 'test@example.com' }));
  local.setItem('access_token', 'tok-vcomp');
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  globalThis.window = {
    localStorage: local,
    sessionStorage: session,
    location: { href: 'http://localhost:5173', assign() {} },
    setTimeout,
    clearTimeout,
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.document = {
    addEventListener() {},
    removeEventListener() {},
  };
});

afterEach(() => {
  for (const r of mountedRenderers) {
    act(() => {
      r.unmount();
    });
  }
  mountedRenderers.clear();
  axiosMod.api.get = originalApiGet;
  axiosMod.api.patch = originalApiPatch;
  axiosMod.api.post = originalApiPost;
});

after(async () => {
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
  globalThis.localStorage = originalLocalStorage;
  globalThis.sessionStorage = originalSessionStorage;
  if (server) await server.close();
});

test('BookingsPage hides customer self-complete button and unlocks review only when status is completed', async () => {
  const bookingList = [
    {
      id: 101,
      order_code: 'ORD-CUST-101',
      tour_id: 1,
      tour_title: 'Đỉnh Bàn Cờ',
      scheduled_date: '30/12/2026',
      time_slot: '06:00 - 10:30',
      adults_count: 1,
      children_count: 0,
      total_price: 300000,
      total_price_formatted: '300.000 đ',
      payment_method: 'payos',
      payment_status: 'paid',
      payment_status_label: 'Đã thanh toán',
      status: 'confirmed',
      status_label: 'Đã xác nhận',
      refund_status: 'none',
      has_reviewed: false,
    },
  ];
  axiosMod.api.get = async (url) => {
    if (String(url).includes('/tours/my-bookings/')) {
      return { data: { status: 'success', data: bookingList } };
    }
    return { data: { status: 'success', data: [] } };
  };

  const renderer = TestRenderer.create(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/dashboard/bookings'] },
      React.createElement(
        UserEcoContextMod.UserEcoProvider,
        null,
        React.createElement(BookingsPage)
      )
    )
  );
  mountedRenderers.add(renderer);
  await act(async () => { await flushAsync(40); });

  const text = collectText(renderer.root);
  assert.ok(!text.includes('Xác nhận đã hoàn thành chuyến đi'));
  assert.ok(text.includes('đơn vị lữ hành sẽ xác nhận hoàn thành'));
  assert.ok(!text.includes('Đánh giá chuyến đi'));
});

test('VendorBookingsPage marks confirmed booking completed via PATCH /vendors/bookings/:id/status/', async () => {
  const patchCalls = [];
  axiosMod.api.get = async (url) => {
    if (String(url).includes('/vendors/bookings/')) {
      return {
        data: {
          status: 'success',
          data: {
            bookings: [
              {
                id: 501,
                order_code: 'ORD-V501',
                customer_name: 'Nguyễn Văn A',
                customer_phone: '0905111222',
                customer_email: 'a@example.com',
                experience_name: 'Tour Suối Đá',
                booking_date: '2026-12-30',
                booking_date_formatted: '30/12/2026',
                time_slot: '06:00 - 10:30',
                adults_count: 2,
                children_count: 0,
                total_price: 600000,
                total_price_formatted: '600.000 đ',
                payment_status: 'paid',
                payment_status_label: 'Đã thanh toán',
                status: 'confirmed',
                status_label: 'Đã xác nhận',
                refund_status: 'none',
              },
            ],
          },
        },
      };
    }
    return { data: { status: 'success', data: [] } };
  };
  axiosMod.api.patch = async (url, body) => {
    patchCalls.push({ url, body });
    return {
      data: {
        status: 'success',
        data: { id: '501', status: 'completed', status_label: 'Hoàn thành' },
      },
    };
  };

  const renderer = TestRenderer.create(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/vendor/bookings'] },
      React.createElement(
        VendorDataContextMod.VendorDataProvider,
        null,
        React.createElement(VendorBookingsPage)
      )
    )
  );
  mountedRenderers.add(renderer);
  await act(async () => { await flushAsync(40); });

  const completeBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Đánh dấu hoàn thành')
  );
  await act(async () => {
    completeBtn.props.onClick();
    await flushAsync(40);
  });

  assert.equal(patchCalls.length, 1);
  assert.equal(patchCalls[0].url, '/vendors/bookings/501/status/');
  assert.deepEqual(patchCalls[0].body, { status: 'completed' });
  assert.ok(collectText(renderer.root).includes('Đã cập nhật đơn #501 thành "Đã hoàn thành"'));
  assert.equal(
    renderer.root.findAll((n) => n.type === 'button' && collectText(n).includes('Đánh dấu hoàn thành')).length,
    0
  );
});
