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
let VendorDataContextMod;
let VendorBookingsPage;
let VendorTripAttendanceModal;
let originalApiGet;
let originalApiPost;
let originalApiPatch;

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
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (node.children) return node.children.map(collectText).join('');
  return '';
}

async function flushAsync(ms = 35) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function todayVnIso() {
  const vn = new Date(Date.now() + 7 * 3600 * 1000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/vendor-trip-attendance-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js');
  VendorDataContextMod = await server.ssrLoadModule('/src/context/VendorDataContext.jsx');
  ({ default: VendorBookingsPage } = await server.ssrLoadModule('/src/features/vendor/pages/VendorBookingsPage.jsx'));
  ({ default: VendorTripAttendanceModal } = await server.ssrLoadModule('/src/features/vendor/components/VendorTripAttendanceModal.jsx'));

  originalApiGet = axiosMod.api.get;
  originalApiPost = axiosMod.api.post;
  originalApiPatch = axiosMod.api.patch;
});

beforeEach(() => {
  const local = createMemoryStorage();
  const session = createMemoryStorage();
  local.setItem('user_info', JSON.stringify({ id: 88, name: 'Vendor Test', email: 'v@example.com' }));
  local.setItem('access_token', 'tok-vatt');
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
  axiosMod.api.post = originalApiPost;
  axiosMod.api.patch = originalApiPatch;
});

after(async () => {
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
  globalThis.localStorage = originalLocalStorage;
  globalThis.sessionStorage = originalSessionStorage;
  if (server) await server.close();
});

test('VendorBookingsPage Calendar runs mobile-parity 3-step attendance flow and finishes trip', async () => {
  const todayIso = todayVnIso();
  const [y, m, d] = todayIso.split('-');
  const todayDmy = `${d}/${m}/${y}`;

  let scheduleStatus = 'open';
  let actualStartedAt = null;
  let actualEndedAt = null;
  let tripReport = null;
  let participantLogs = [];
  const apiCalls = [];

  axiosMod.api.get = async (url) => {
    const path = String(url);
    if (path.includes('/vendors/bookings/')) {
      return {
        data: {
          status: 'success',
          data: {
            bookings: [
              {
                id: '601',
                order_code: 'ORD-TRIP-601',
                tour_schedule_id: 901,
                schedule_status: scheduleStatus,
                guide_id: 12,
                guide_name: 'HDV Minh',
                customer_name: 'Nguyen Thanh Long',
                customer_phone: '0987654326',
                customer_email: 'long@example.com',
                experience_name: 'Trekking Tiên Sa',
                booking_date: todayDmy,
                booking_date_formatted: todayDmy,
                time_slot: '00:00 - 23:59',
                adults_count: 1,
                children_count: 0,
                total_price: 413999,
                total_price_formatted: '413.999 đ',
                payment_status: 'paid',
                payment_status_label: 'Đã thanh toán',
                status: scheduleStatus === 'completed' ? 'completed' : 'confirmed',
                status_label: scheduleStatus === 'completed' ? 'Hoàn thành' : 'Đã xác nhận',
                refund_status: 'none',
              },
            ],
          },
        },
      };
    }
    if (path.includes('/vendors/schedules/901/trip/')) {
      const latest = participantLogs[0] || null;
      return {
        data: {
          status: 'success',
          data: {
            schedule: {
              id: 901,
              tour_id: 55,
              tour_title: 'Trekking Tiên Sa',
              departure_date: todayIso,
              start_time: '00:00:00',
              end_time: '23:59:00',
              time_slot: '00:00 - 23:59',
              status: scheduleStatus,
              booked_count: 1,
              max_capacity: 10,
              actual_started_at: actualStartedAt,
              actual_ended_at: actualEndedAt,
              trip_report: tripReport,
              duration_hours: '4.0',
              guide_id: 12,
              guide_name: 'HDV Minh',
              guide_phone: '0905111000',
              fallback_guide_id: 12,
              fallback_guide_name: 'HDV Minh',
            },
            route: { total_distance_km: 5.5, elevation_gain_m: 320, checkpoints: [] },
            participants: [
              {
                id: 7001,
                order_item_id: 8001,
                participant_no: 1,
                full_name: 'Nguyen Thanh Long',
                phone: '0987654326',
                emergency_contact_name: '',
                emergency_contact_phone: '',
                special_notes: '',
                latest_attendance: latest,
                attendance_logs: participantLogs,
              },
            ],
            available_guides: [{ id: 12, name: 'HDV Minh', phone: '0905111000' }],
            booking_summary: {
              total_bookings: 1,
              completable_count: scheduleStatus === 'completed' ? 0 : 1,
              completed_count: scheduleStatus === 'completed' ? 1 : 0,
              blocked_count: 0,
            },
          },
        },
      };
    }
    return { data: { status: 'success', data: [] } };
  };

  axiosMod.api.post = async (url, body) => {
    const path = String(url);
    apiCalls.push({ path, body });
    if (path.endsWith('/attendance/')) {
      const log = {
        stage: body.attendance_stage,
        status: body.participant_status,
        checkpoint_id: body.checkpoint_id ?? null,
        confirmed_at: new Date().toISOString(),
        note: body.note ?? null,
      };
      participantLogs = [log, ...participantLogs];
      return { data: { status: 'success', data: log } };
    }
    if (path.endsWith('/start/')) {
      scheduleStatus = 'in_progress';
      actualStartedAt = new Date().toISOString();
      return { data: { status: 'success', message: 'Chuyến đã được bắt đầu.', data: { status: 'in_progress' } } };
    }
    if (path.endsWith('/finish/')) {
      scheduleStatus = 'completed';
      actualEndedAt = new Date().toISOString();
      tripReport = body.trip_report;
      return {
        data: {
          status: 'success',
          message: 'Đã kết thúc chuyến và hoàn thành 1 đơn đặt.',
          data: { status: 'completed', completed_bookings_count: 1, skipped_bookings_count: 0 },
        },
      };
    }
    return { data: { status: 'success' } };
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
  await act(async () => { await flushAsync(50); });

  // Switch to Lịch khởi hành tab
  const calendarTab = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).trim() === 'Lịch khởi hành'
  );
  await act(async () => {
    calendarTab.props.onClick();
    await flushAsync(40);
  });

  // Click "Điểm danh từng người" in calendar sidebar
  const openAttendanceBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Điểm danh từng người')
  );
  await act(async () => {
    openAttendanceBtn.props.onClick();
    await flushAsync(50);
  });

  const modalText = collectText(renderer.root);
  assert.ok(modalText.includes('Nguyen Thanh Long'));
  assert.ok(modalText.includes('0/1 có mặt lúc xuất phát'));

  // 1. Mark departure attendance ("Điểm danh" -> "Lưu điểm danh")
  const markBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).trim() === 'Điểm danh'
  );
  await act(async () => {
    markBtn.props.onClick();
    await flushAsync(20);
  });
  const attForm = renderer.root.find(
    (n) => n.type === 'form' && collectText(n).includes('Lưu điểm danh')
  );
  await act(async () => {
    await attForm.props.onSubmit({ preventDefault() {} });
    await flushAsync(50);
  });

  // 2. Switch to Overview & Start trip
  const overviewTab = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Tổng quan & Chốt chuyến')
  );
  await act(async () => {
    overviewTab.props.onClick();
    await flushAsync(20);
  });
  const startBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Bắt đầu chuyến đi')
  );
  await act(async () => {
    startBtn.props.onClick();
    await flushAsync(20);
  });
  const confirmStartBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Xác nhận bắt đầu')
  );
  await act(async () => {
    confirmStartBtn.props.onClick();
    await flushAsync(50);
  });
  assert.equal(scheduleStatus, 'in_progress');

  // 3. Switch back to People & mark return attendance
  const peopleTab = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Thành viên & Điểm danh')
  );
  await act(async () => {
    peopleTab.props.onClick();
    await flushAsync(20);
  });
  const returnBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Xác nhận về / rời đoàn')
  );
  await act(async () => {
    returnBtn.props.onClick();
    await flushAsync(20);
  });
  const returnForm = renderer.root.find(
    (n) => n.type === 'form' && collectText(n).includes('Lưu điểm danh')
  );
  await act(async () => {
    await returnForm.props.onSubmit({ preventDefault() {} });
    await flushAsync(50);
  });

  // 4. Switch to Overview & Finish trip with report
  const overviewTab2 = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Tổng quan & Chốt chuyến')
  );
  await act(async () => {
    overviewTab2.props.onClick();
    await flushAsync(20);
  });
  const finishOpenBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Kết thúc chuyến & Hoàn thành toàn bộ đơn')
  );
  await act(async () => {
    finishOpenBtn.props.onClick();
    await flushAsync(20);
  });
  const reportInput = renderer.root.find((n) => n.type === 'textarea');
  await act(async () => {
    reportInput.props.onChange({ target: { value: 'Đoàn về an toàn, đủ người.' } });
    await flushAsync(10);
  });
  const finishForm = renderer.root.find(
    (n) => n.type === 'form' && collectText(n).includes('Xác nhận kết thúc & Hoàn thành')
  );
  await act(async () => {
    await finishForm.props.onSubmit({ preventDefault() {} });
    await flushAsync(50);
  });

  assert.equal(scheduleStatus, 'completed');
  assert.equal(apiCalls.length, 4);
  assert.equal(apiCalls[0].body.attendance_stage, 'departure');
  assert.equal(apiCalls[0].body.participant_status, 'present');
  assert.equal(apiCalls[1].path, '/vendors/schedules/901/start/');
  assert.equal(apiCalls[2].body.attendance_stage, 'return');
  assert.equal(apiCalls[2].body.participant_status, 'returned');
  assert.equal(apiCalls[3].path, '/vendors/schedules/901/finish/');
  assert.equal(apiCalls[3].body.trip_report, 'Đoàn về an toàn, đủ người.');
});

test('VendorTripAttendanceModal allows starting future schedule without 2-hour window restriction', async () => {
  const future = new Date(Date.now() + (5 * 24 + 7) * 3600 * 1000);
  const futureIso = `${future.getUTCFullYear()}-${String(future.getUTCMonth() + 1).padStart(2, '0')}-${String(future.getUTCDate()).padStart(2, '0')}`;
  axiosMod.api.get = async (url) => {
    if (String(url).includes('/vendors/schedules/902/trip/')) {
      return {
        data: {
          status: 'success',
          data: {
            schedule: {
              id: 902,
              tour_id: 55,
              tour_title: 'Trekking Tương Lai',
              departure_date: futureIso,
              start_time: '08:00:00',
              end_time: '12:00:00',
              time_slot: '08:00 - 12:00',
              status: 'open',
              booked_count: 1,
              max_capacity: 10,
              duration_hours: '4.0',
              guide_id: 12,
              guide_name: 'HDV Minh',
            },
            route: { checkpoints: [] },
            participants: [
              {
                id: 7002,
                order_item_id: 8002,
                participant_no: 1,
                full_name: 'Tran Future',
                phone: '0905123456',
                latest_attendance: { stage: 'departure', status: 'present' },
                attendance_logs: [{ stage: 'departure', status: 'present' }],
              },
            ],
            available_guides: [{ id: 12, name: 'HDV Minh', phone: '0905111000' }],
          },
        },
      };
    }
    return { data: { status: 'success', data: [] } };
  };

  const renderer = TestRenderer.create(
    React.createElement(VendorTripAttendanceModal, { scheduleId: 902, onClose() {} })
  );
  mountedRenderers.add(renderer);
  await act(async () => { await flushAsync(50); });

  const peopleText = collectText(renderer.root);
  assert.ok(!peopleText.includes('2 giờ trước giờ xuất phát'));

  const overviewTab = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Tổng quan & Chốt chuyến')
  );
  await act(async () => {
    overviewTab.props.onClick();
    await flushAsync(20);
  });

  const overviewText = collectText(renderer.root);
  assert.ok(!overviewText.includes('2 giờ trước giờ xuất phát'));

  const startBtn = renderer.root.find(
    (n) => n.type === 'button' && collectText(n).includes('Bắt đầu chuyến đi')
  );
  assert.equal(startBtn.props.disabled, false);
});
