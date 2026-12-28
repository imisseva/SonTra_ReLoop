import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

let server
let NotificationBell
let BusinessPayoutsPage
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
    cacheDir: 'node_modules/.cache/notification-flow-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ default: NotificationBell } = await server.ssrLoadModule('/src/components/notifications/NotificationBell.jsx'))
  ;({ default: BusinessPayoutsPage } = await server.ssrLoadModule('/src/features/admin/pages/BusinessPayoutsPage.jsx'))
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
    hidden: false,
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

test('NotificationBell renders refund badges with distinct completed/pending/rejected styles', async () => {
  api.defaults.adapter = async (config) => {
    if (config.url.startsWith('/cms-chatbot/community/notifications/')) {
      return {
        status: 200,
        data: {
          status: 'success',
          data: [
            {
              id: 'notif-refund-1',
              category: 'refund',
              category_label: 'Hoàn Tiền',
              title: 'Đã hoàn tiền 300.000 đ · Đơn #ORD-1',
              content: 'Hoàn thành công.',
              timestamp: 'Vừa xong',
              is_read: false,
              link: '/dashboard/bookings',
            },
            {
              id: 'notif-refund-2',
              category: 'refund',
              category_label: 'Yêu Cầu Hoàn Tiền',
              title: 'Yêu cầu hoàn tiền đơn #ORD-2',
              content: 'Đang chờ BQL xử lý.',
              timestamp: '1 phút trước',
              is_read: false,
              link: '/admin/payouts?tab=refunds',
            },
          ],
        },
        config,
        headers: {},
      }
    }
    throw new Error('Unexpected request: ' + config.url)
  }

  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(MemoryRouter, null, React.createElement(NotificationBell, { role: 'customer' }))
    )
    await new Promise((r) => setTimeout(r, 30))
  })

  const bellBtn = renderer.root.findByProps({ 'aria-label': 'Thông báo' })
  await act(async () => {
    bellBtn.props.onClick()
  })

  const fullText = textOf(renderer.root)
  assert.match(fullText, /Đã hoàn tiền 300\.000 đ/)
  assert.match(fullText, /Yêu cầu hoàn tiền đơn #ORD-2/)
  const badges = renderer.root.findAllByType('span').filter((s) => textOf(s) === 'Hoàn Tiền' || textOf(s) === 'Yêu Cầu Hoàn Tiền')
  assert.equal(badges.length, 2)
  assert.match(badges[0].props.className, /emerald/)
  assert.match(badges[1].props.className, /amber/)
})

test('BusinessPayoutsPage opens refunds tab directly when ?tab=refunds is in URL', async () => {
  api.defaults.adapter = async (config) => {
    if (config.url === '/payments/payouts/') {
      return {
        status: 200,
        data: { pending_payouts: [], batches_history: [], summary: {}, capabilities: { execute: false } },
        config,
        headers: {},
      }
    }
    if (config.url === '/payments/refunds/') {
      return {
        status: 200,
        data: {
          pending_count: 1,
          refunded_count: 0,
          results: [
            {
              id: 77,
              order_code: 'ORD-REF-77',
              tour_title: 'Tiên Sa',
              vendor_name: 'Sơn Trà Eco',
              customer_name: 'Khách A',
              refund_status: 'requested',
              refund_status_label: 'Chờ duyệt hoàn tiền',
              subtotal: 300000,
              max_refundable_amount: 300000,
            },
          ],
        },
        config,
        headers: {},
      }
    }
    throw new Error('Unexpected request: ' + config.url)
  }

  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/admin/payouts?tab=refunds'] },
        React.createElement(BusinessPayoutsPage)
      )
    )
    await new Promise((r) => setTimeout(r, 40))
  })

  const fullText = textOf(renderer.root)
  assert.match(fullText, /ORD-REF-77/)
  assert.match(fullText, /Chờ duyệt hoàn tiền/)
})
