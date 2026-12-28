import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

let server
let flashSessionUtils
let FlashSaleFigmaPage
let api
let originalAdapter
let renderer

const originalStorage = globalThis.localStorage
const originalWindow = globalThis.window
const originalDocument = globalThis.document

const textOf = (node) => {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node.children) return node.children.map(textOf).join('')
  return ''
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/flash-session-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'isolate-map-preview-in-flash-tests',
        enforce: 'pre',
        resolveId(source) {
          if (/\/RouteMapPreview(\.jsx)?$/.test(source)) return '\0flash-test-map'
        },
        load(id) {
          if (id === '\0flash-test-map') return 'export default function RouteMapPreview() { return null }'
        },
      },
    ],
  })

  flashSessionUtils = await server.ssrLoadModule('/src/utils/flashSaleSession.js')
  ;({ default: FlashSaleFigmaPage } = await server.ssrLoadModule('/src/features/dashboard/pages/FlashSaleFigmaPage.jsx'))
  ;({ api } = await server.ssrLoadModule('/src/lib/axios.js'))
  originalAdapter = api.defaults.adapter
})

beforeEach(() => {
  const storage = new Map([['access_token', 'test-token']])
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  }
  globalThis.window = {
    setTimeout: () => 1,
    setInterval: () => 1,
    clearTimeout() {},
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.document = {
    visibilityState: 'visible',
    addEventListener() {},
    removeEventListener() {},
  }
})

afterEach(() => {
  act(() => renderer?.unmount())
  renderer = null
  api.defaults.adapter = originalAdapter
  globalThis.localStorage = originalStorage
  globalThis.window = originalWindow
  globalThis.document = originalDocument
})

after(async () => {
  await server?.close()
})

test('resolveRealFlashSession follows the actual live/upcoming session without fake slots', () => {
  const { formatRealtimeCountdown, resolveRealFlashSession } = flashSessionUtils
  const nowMs = Date.parse('2026-12-28T06:14:00.000Z') // 13:14 +07:00
  const endedSession = {
    id: 1,
    session_name: 'Phiên sáng',
    start_time: '2026-12-28T00:00:00.000Z',
    end_time: '2026-12-28T04:00:00.000Z',
    status: 'active',
  }
  const liveSession = {
    id: 2,
    session_name: 'Giờ vàng trưa',
    start_time: '2026-12-28T06:00:00.000Z',
    end_time: '2026-12-28T08:00:00.000Z',
    status: 'active',
  }
  const upcomingSession = {
    id: 3,
    session_name: 'Giờ vàng chiều',
    start_time: '2026-12-28T08:30:00.000Z',
    end_time: '2026-12-28T10:30:00.000Z',
    status: 'upcoming',
  }

  const res = resolveRealFlashSession(
    { session: liveSession, sessions: [endedSession, liveSession, upcomingSession] },
    nowMs,
  )
  assert.equal(res.phase, 'live')
  assert.equal(res.currentSession.id, 2)
  assert.equal(res.nextSession.id, 3)

  // Once liveSession's end_time passes, phase flips automatically to upcoming session 3
  const afterEndMs = Date.parse('2026-12-28T08:05:00.000Z')
  const resAfter = resolveRealFlashSession(
    { session: liveSession, sessions: [endedSession, liveSession, upcomingSession] },
    afterEndMs,
  )
  assert.equal(resAfter.phase, 'upcoming')
  assert.equal(resAfter.currentSession.id, 3)

  assert.equal(formatRealtimeCountdown(3661), '01:01:01')
  assert.equal(formatRealtimeCountdown(90061), '1 ngày 01:01:01')
})

test('FlashSaleFigmaPage renders fixed real session from backend with no manual fake slot tabs', async () => {
  const now = Date.now()
  const liveSession = {
    id: 16,
    session_name: 'Giờ vàng 13:00',
    start_time: new Date(now - 15 * 60 * 1000).toISOString(),
    end_time: new Date(now + 45 * 60 * 1000).toISOString(),
    is_live: true,
    is_upcoming: false,
    is_ended: false,
    status: 'active',
    items: [
      {
        id: 88,
        tour_id: 6,
        tour_title: 'Nguyễn Tuấn Phong',
        tour_type: 'shared',
        tour_difficulty: 'moderate',
        tour_duration: 4.5,
        original_price: '230000.00',
        promo_price: '172500.00',
        discount_percent: 25,
        slot_quantity: 10,
        sold_quantity: 1,
        remaining_slots: 9,
        is_sold_out: false,
        status: 'approved',
      },
    ],
  }

  api.defaults.adapter = async (config) => {
    if (config.url === '/tours/') {
      return { status: 200, data: { status: 'success', data: [] }, config, headers: {} }
    }
    if (config.url.startsWith('/flash-sales/active-session/')) {
      return {
        status: 200,
        data: {
          status: 'success',
          data: {
            has_session: true,
            session_type: 'live',
            session: liveSession,
            sessions: [liveSession],
          },
        },
        config,
        headers: {},
      }
    }
    if (config.url === '/gamification/my-vouchers/') {
      return { status: 200, data: { status: 'success', data: [] }, config, headers: {} }
    }
    if (config.url.includes('/config/')) {
      return { status: 200, data: { status: 'success', data: {} }, config, headers: {} }
    }
    throw new Error('Unexpected request: ' + config.url)
  }

  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(MemoryRouter, null, React.createElement(FlashSaleFigmaPage))
    )
    await new Promise((r) => setTimeout(r, 40))
  })

  const fullText = textOf(renderer.root)
  assert.match(fullText, /Giờ vàng 13:00/)
  assert.match(fullText, /Đang diễn ra/)
  assert.match(fullText, /Kết thúc sau/)
  assert.match(fullText, /Nguyễn Tuấn Phong/)
  // Must NOT render fake 07:00 / 09:00 / 11:00 / 15:00 slot tabs
  assert.equal(renderer.root.findAllByProps({ role: 'tab' }).length, 0)
  assert.doesNotMatch(fullText, /Phiên 07:00/)
})
