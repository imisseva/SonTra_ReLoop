import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer as createHttpServer } from 'node:http';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

let server;
let axiosMod;
let queryClientMod;
let queryKeysMod;
let ErrorBoundary;
let MissionReviewPage;
let originalApiGet;

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
const originalLocalStorage = globalThis.localStorage;
const originalSessionStorage = globalThis.sessionStorage;
const mountedRenderers = new Set();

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
    cacheDir: 'node_modules/.cache/mission-review-resilience-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js');
  queryClientMod = await server.ssrLoadModule('/src/lib/queryClient.jsx');
  queryKeysMod = await server.ssrLoadModule('/src/lib/queryKeys.js');
  ({ ErrorBoundary } = await server.ssrLoadModule('/src/components/common/ErrorBoundary.jsx'));
  ({ default: MissionReviewPage } = await server.ssrLoadModule('/src/features/admin/pages/MissionReviewPage.jsx'));
  originalApiGet = axiosMod.api.get;
});

beforeEach(() => {
  const throwingStorage = {
    getItem() { throw new Error('Storage disabled'); },
    setItem() { throw new Error('Storage disabled'); },
    removeItem() {},
    length: 0,
    key() { return null; },
  };
  globalThis.localStorage = throwingStorage;
  globalThis.sessionStorage = throwingStorage;
  globalThis.window = {
    localStorage: throwingStorage,
    sessionStorage: throwingStorage,
    location: { href: 'http://localhost:5173/admin/missions/review', assign() {}, reload() {} },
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
});

after(async () => {
  globalThis.window = originalWindow;
  globalThis.document = originalDocument;
  globalThis.localStorage = originalLocalStorage;
  globalThis.sessionStorage = originalSessionStorage;
  if (server) await server.close();
});

test('MissionReviewPage does not crash into ErrorBoundary when storage fails or bundle cache is malformed', async () => {
  // Temporarily allow localStorage read for system_admin role while keeping malformed cached bundle
  globalThis.localStorage = {
    getItem: (k) => (k === 'user_role' ? 'system_admin' : null),
    setItem() {},
    removeItem() {},
    length: 0,
    key: () => null,
  };
  globalThis.window.localStorage = globalThis.localStorage;

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(queryKeysMod.qk.adminMissions(), null);

  axiosMod.api.get = async (url) => {
    if (String(url).includes('review-queue')) return { data: { results: [] } };
    if (String(url).includes('/admin/')) {
      return {
        data: {
          status: 'success',
          data: {
            missions: [
              { id: 1, title: 'Dọn rác', mission_type: 'eco_action', reward_points: 100, checkpoints: null, is_active: true },
            ],
            tours: [{ id: 2, title: 'Đỉnh Bàn Cờ', vendor_name: 'Sơn Trà', checkpoints: null }],
          },
        },
      };
    }
    return { data: { status: 'success', data: { tours: null, global_trash_missions: null } } };
  };

  const renderer = TestRenderer.create(
    React.createElement(
      ErrorBoundary,
      null,
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client, allowSyncHydrate: false },
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/admin/missions/review'] },
          React.createElement(MissionReviewPage)
        )
      )
    )
  );
  mountedRenderers.add(renderer);
  await act(async () => { await flushAsync(40); });

  const initialText = collectText(renderer.root);
  assert.ok(!initialText.includes('Đã có sự cố hiển thị trang'));

  const createBtn = renderer.root.find((n) => n.type === 'button' && collectText(n).includes('Tạo nhiệm vụ xanh'));
  await act(async () => {
    createBtn.props.onClick();
    await flushAsync(20);
  });

  const modalText = collectText(renderer.root);
  assert.ok(modalText.includes('Tạo nhiệm vụ xanh mới'));
  assert.ok(!modalText.includes('Đã có sự cố hiển thị trang'));
});

test('ErrorBoundary triggers one-time reload on stale dynamic chunk import error', () => {
  let reloaded = 0;
  const sessionStore = new Map();
  globalThis.window.sessionStorage = {
    getItem: (k) => sessionStore.get(k) ?? null,
    setItem: (k, v) => sessionStore.set(k, v),
  };
  globalThis.window.location = {
    assign() {},
    reload() { reloaded += 1; },
  };

  function Bomb() {
    throw new TypeError('Failed to fetch dynamically imported module: https://example.com/assets/MissionReviewPage-old.js');
  }

  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const renderer = TestRenderer.create(
      React.createElement(ErrorBoundary, null, React.createElement(Bomb))
    );
    mountedRenderers.add(renderer);
    assert.equal(reloaded, 1);
    assert.ok(collectText(renderer.root).includes('Đã có sự cố hiển thị trang'));
  } finally {
    console.error = origConsoleError;
  }
});
