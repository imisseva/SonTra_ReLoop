import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient } from '@tanstack/react-query'
import { createServer } from 'vite'

let server
let queryKeys
let queryClientMod
let axiosMod
let BookingsPage
let PublicToursPage
let PublicTourDetailPage
let UserEcoContextMod
let DashboardFigmaPage
let routePrefetchMod
let originalApiGet

const originalWindow = globalThis.window
const originalDocument = globalThis.document
const originalLocalStorage = globalThis.localStorage
const originalSessionStorage = globalThis.sessionStorage
const createdClients = new Set()
const mountedRenderers = new Set()

function createMemoryStorage() {
  const map = new Map()
  return {
    get length() {
      return map.size
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
    setItem(key, value) {
      map.set(String(key), String(value))
    },
    removeItem(key) {
      map.delete(String(key))
    },
    clear() {
      map.clear()
    },
  }
}

function trackClient(client) {
  createdClients.add(client)
  return client
}

function trackRenderer(renderer) {
  mountedRenderers.add(renderer)
  return renderer
}

function collectText(node) {
  if (!node) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join(' ')
  if (node.children) return node.children.map(collectText).join(' ')
  return ''
}

function makeDeferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/portal-instant-swr-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  queryKeys = await server.ssrLoadModule('/src/lib/queryKeys.js')
  queryClientMod = await server.ssrLoadModule('/src/lib/queryClient.jsx')
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js')
  originalApiGet = axiosMod.api.get

  ;({ default: BookingsPage } = await server.ssrLoadModule('/src/features/dashboard/pages/BookingsPage.jsx'))
  ;({ default: PublicToursPage } = await server.ssrLoadModule('/src/features/trekking/pages/PublicToursPage.jsx'))
  ;({ default: PublicTourDetailPage } = await server.ssrLoadModule('/src/features/trekking/pages/PublicTourDetailPage.jsx'))
  UserEcoContextMod = await server.ssrLoadModule('/src/context/UserEcoContext.jsx')
  ;({ default: DashboardFigmaPage } = await server.ssrLoadModule('/src/features/dashboard/pages/DashboardFigmaPage.jsx'))
  routePrefetchMod = await server.ssrLoadModule('/src/lib/routePrefetch.js')
})

beforeEach(() => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  local.setItem('user_info', JSON.stringify({ id: 77, name: 'Eco Tester', email: 'eco77@example.com' }))
  local.setItem('access_token', 'tok-test-1234567890abcdef')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: local })
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: session })

  globalThis.window = {
    scrollTo() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  globalThis.document = {
    hidden: false,
    visibilityState: 'visible',
    addEventListener() {},
    removeEventListener() {},
    head: { querySelector: () => null, querySelectorAll: () => [], appendChild() {} },
    createElement: () => ({ setAttribute() {}, remove() {} }),
    querySelectorAll: () => [],
  }
})

afterEach(async () => {
  for (const renderer of mountedRenderers) {
    try {
      act(() => renderer.unmount())
    } catch {
      // ignore already unmounted
    }
  }
  mountedRenderers.clear()
  for (const client of createdClients) {
    client.clear()
  }
  createdClients.clear()
  if (axiosMod) {
    axiosMod.api.get = originalApiGet
    axiosMod.clearApiCache()
  }
  if (queryClientMod?.appQueryClient) {
    queryClientMod.appQueryClient.clear()
  }
  globalThis.window = originalWindow
  globalThis.document = originalDocument
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: originalLocalStorage })
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: originalSessionStorage })
})

after(async () => {
  await server?.close()
})

test('BookingsPage renders cached bookings synchronously on 2nd mount while silently revalidating when stale', async () => {
  const client = trackClient(
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  )

  let callCount = 0
  const secondFetch = makeDeferred()
  axiosMod.api.get = async (url) => {
    if (url === '/tours/my-bookings/') {
      callCount += 1
      if (callCount === 1) {
        return {
          status: 200,
          data: {
            status: 'success',
            data: [
              {
                id: 101,
                order_code: 'SR-INSTANT-101',
                tour_title: 'Đỉnh Bàn Cờ Bình Minh',
                scheduled_date: '2026-12-28',
                total_guests: 2,
                total_price: 900000,
                status: 'confirmed',
              },
            ],
          },
        }
      }
      return secondFetch.promise
    }
    return { status: 200, data: { status: 'success', data: [] } }
  }

  // First mount populates qk.userBookings()
  let r1
  await act(async () => {
    r1 = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/bookings'] },
            React.createElement(BookingsPage)
          )
        )
      )
    )
    await new Promise((resolve) => setTimeout(resolve, 25))
  })
  assert.match(collectText(r1.root), /SR-INSTANT-101/)
  assert.equal(callCount, 1)

  act(() => r1.unmount())
  mountedRenderers.delete(r1)

  // Mark cached bookings stale so 2nd mount triggers silent background revalidation
  await client.invalidateQueries({ queryKey: queryKeys.qk.userBookings() })

  // Second mount must show cached booking synchronously before secondFetch resolves
  let r2
  act(() => {
    r2 = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/bookings'] },
            React.createElement(BookingsPage)
          )
        )
      )
    )
  })

  const immediateText = collectText(r2.root)
  assert.match(immediateText, /SR-INSTANT-101/)
  assert.doesNotMatch(immediateText, /Đang tải danh sách đơn đặt tour/)

  // Allow query observer effect/microtask to kick off background revalidation while promise is still pending
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 15))
  })
  assert.equal(callCount, 2)
  assert.match(collectText(r2.root), /SR-INSTANT-101/)
  assert.doesNotMatch(collectText(r2.root), /Đang tải danh sách đơn đặt tour/)

  // Finish background revalidation and verify updated data appears
  await act(async () => {
    secondFetch.resolve({
      status: 200,
      data: {
        status: 'success',
        data: [
          {
            id: 101,
            order_code: 'SR-INSTANT-101',
            tour_title: 'Đỉnh Bàn Cờ Bình Minh (Đã cập nhật)',
            scheduled_date: '2026-12-28',
            total_guests: 2,
            total_price: 900000,
            status: 'confirmed',
          },
        ],
      },
    })
    await new Promise((resolve) => setTimeout(resolve, 25))
  })
  assert.match(collectText(r2.root), /Đã cập nhật/)
})

test('PublicToursPage and PublicTourDetailPage render immediately and share cached tour data via qk.publicTours() / qk.publicTourSlug(slug)', async () => {
  const client = trackClient(
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  )

  const listTour = {
    id: 55,
    slug: 'tuyen-cached-son-tra',
    title: 'Tuyến Cached Sơn Trà',
    summary: 'Hành trình chia sẻ cache giữa danh sách và chi tiết.',
    price: 550000,
    price_formatted: '550.000 đ',
    duration_hours: 4,
    difficulty_label: 'Mức Dễ',
    cover_image_url: '/images/trails/dinh-ban-co.jpg',
    schedules: [],
  }

  const detailDeferred = makeDeferred()
  const calls = []
  axiosMod.api.get = async (url) => {
    calls.push(url)
    if (url === '/tours/') {
      return { status: 200, data: { status: 'success', data: [listTour] } }
    }
    if (url === '/tours/slug/tuyen-cached-son-tra/') {
      return detailDeferred.promise
    }
    return { status: 200, data: { status: 'success', data: { results: [] } } }
  }

  // Mount PublicToursPage -> warms qk.publicTours()
  let listRenderer
  await act(async () => {
    listRenderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/tour'] },
            React.createElement(PublicToursPage)
          )
        )
      )
    )
    await new Promise((resolve) => setTimeout(resolve, 25))
  })
  assert.match(collectText(listRenderer.root), /Tuyến Cached Sơn Trà/)
  assert.ok(Array.isArray(client.getQueryData(queryKeys.qk.publicTours())))

  act(() => listRenderer.unmount())
  mountedRenderers.delete(listRenderer)

  // Mount PublicTourDetailPage -> displays cached list tour immediately before detailDeferred resolves
  let detailRenderer
  act(() => {
    detailRenderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/tour/tuyen-cached-son-tra'] },
            React.createElement(
              Routes,
              null,
              React.createElement(Route, {
                path: '/tour/:slug',
                element: React.createElement(PublicTourDetailPage),
              })
            )
          )
        )
      )
    )
  })
  assert.match(collectText(detailRenderer.root), /Tuyến Cached Sơn Trà/)

  // Resolve detail API with recent_reviews -> populates qk.publicTourSlug(slug) without extra reviews fetch
  await act(async () => {
    detailDeferred.resolve({
      status: 200,
      data: {
        status: 'success',
        data: {
          ...listTour,
          description: 'Mô tả chi tiết từ API slug',
          recent_reviews: [
            {
              id: 88,
              customer_name: 'Khách Cache',
              rating: 5,
              comment: 'Tải tức thì rất mượt',
              created_at: '22/12/2026',
            },
          ],
        },
      },
    })
    await new Promise((resolve) => setTimeout(resolve, 25))
  })

  const detailText = collectText(detailRenderer.root)
  assert.match(detailText, /Mô tả chi tiết từ API slug/)
  assert.match(detailText, /Khách Cache/)
  assert.equal(
    client.getQueryData(queryKeys.qk.publicTourSlug('tuyen-cached-son-tra'))?.description,
    'Mô tả chi tiết từ API slug'
  )
  assert.deepEqual(calls, ['/tours/', '/tours/slug/tuyen-cached-son-tra/'])
})

test('prefetchPortalRoute warms qk.userBookings() once and respects staleTime', async () => {
  const client = trackClient(
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  )

  let calls = 0
  axiosMod.api.get = async (url) => {
    if (url === '/tours/my-bookings/') {
      calls += 1
      return {
        status: 200,
        data: {
          status: 'success',
          data: [{ id: 501, order_code: 'SR-PREFETCH-501', tour_title: 'Mũi Nghê', status: 'confirmed' }],
        },
      }
    }
    return { status: 200, data: { status: 'success', data: [] } }
  }

  routePrefetchMod.prefetchPortalRoute('/dashboard/bookings', client)
  await new Promise((resolve) => setTimeout(resolve, 30))

  assert.equal(calls, 1)
  assert.equal(client.getQueryData(queryKeys.qk.userBookings())?.[0]?.order_code, 'SR-PREFETCH-501')

  // Second hover/focus within staleTime issues 0 additional network calls
  routePrefetchMod.prefetchPortalRoute('/dashboard/bookings', client)
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(calls, 1)
})

test('UserEcoContext does not reset isLoadingEco=true on revisit when cached, and Dashboard flash session is unpersisted', async () => {
  const client = trackClient(
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  )

  client.setQueryData(queryKeys.qk.userProfile(), { id: 77, name: 'Eco Warm', email: 'eco77@example.com' })
  client.setQueryData(queryKeys.qk.userEcoStats(), { points: 320, totalKm: 12, totalTrashKg: 2.5, rank: 'Chiến binh Xanh', rankNumber: 4 })
  client.setQueryData(queryKeys.qk.userMissions(), [{ id: 1, title: 'Nhặt rác Bãi Bắc', status: 'open' }])
  await client.invalidateQueries({ queryKey: queryKeys.qk.userProfile() })

  axiosMod.api.get = async (url) => {
    if (url === '/accounts/me/') return { status: 200, data: { id: 77, name: 'Eco Warm', email: 'eco77@example.com' } }
    if (url === '/gamification/stats/') return { status: 200, data: { points: 320, total_km: 12, total_trash_kg: 2.5, rank: 'Chiến binh Xanh', rank_number: 4 } }
    if (url === '/challenging/missions/') return { status: 200, data: { results: [] } }
    if (url === '/tours/') return { status: 200, data: { status: 'success', data: [] } }
    if (url === '/tours/my-bookings/') return { status: 200, data: { status: 'success', data: [] } }
    if (url === '/flash-sales/active-session/') return { status: 200, data: { data: { has_session: false } } }
    return { status: 200, data: {} }
  }

  let initialLoadingState = null
  function Probe() {
    const eco = UserEcoContextMod.useUserEco()
    if (initialLoadingState === null) initialLoadingState = eco.isLoadingEco
    return React.createElement(DashboardFigmaPage)
  }

  await act(async () => {
    trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/home'] },
            React.createElement(UserEcoContextMod.UserEcoProvider, null, React.createElement(Probe))
          )
        )
      )
    )
    await new Promise((resolve) => setTimeout(resolve, 30))
  })

  assert.equal(initialLoadingState, false)
  const flashQuery = client.getQueryCache().findAll().find((q) => q.queryKey.includes('flash-active-session'))
  assert.ok(flashQuery, 'Expected flash active session query to exist')
  assert.equal(flashQuery.meta?.persist, false)
})
