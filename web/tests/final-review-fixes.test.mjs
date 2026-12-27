import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import axios from 'axios'
import { QueryClient } from '@tanstack/react-query'
import { createServer } from 'vite'

let server
let axiosMod
let authServiceMod
let missionServiceMod
let rewardServiceMod
let queryKeys
let queryClientMod
let routePrefetchMod
let UserEcoContextMod
let ProfileFigmaPage
let UserDashboardLayout
let ProfilePage
let MarketplaceFigmaPage
let CertificateModal
let ProtectedRoute
let BookingsPage
let PayPalReturnPage
let BusinessPayoutsPage
let VendorCompanyProfile
let StaffDashboardPage
let AdminLayout
let AdminDashboardPage
let staffPermissionsMod
let originalApiGet
let originalApiPost
let originalApiPatch
let originalLogout
let originalAxiosPost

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

async function flushAsync(ms = 25) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/final-review-fixes-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js')
  authServiceMod = await server.ssrLoadModule('/src/features/auth/api/authService.js')
  missionServiceMod = await server.ssrLoadModule('/src/services/missionService.js')
  rewardServiceMod = await server.ssrLoadModule('/src/services/rewardService.js')
  queryKeys = await server.ssrLoadModule('/src/lib/queryKeys.js')
  queryClientMod = await server.ssrLoadModule('/src/lib/queryClient.jsx')
  routePrefetchMod = await server.ssrLoadModule('/src/lib/routePrefetch.js')
  UserEcoContextMod = await server.ssrLoadModule('/src/context/UserEcoContext.jsx')
  ;({ default: ProfileFigmaPage } = await server.ssrLoadModule('/src/features/dashboard/pages/ProfileFigmaPage.jsx'))
  ;({ default: UserDashboardLayout } = await server.ssrLoadModule('/src/layouts/UserDashboardLayout.jsx'))
  ;({ default: ProfilePage } = await server.ssrLoadModule('/src/features/dashboard/pages/ProfilePage.jsx'))
  ;({ default: MarketplaceFigmaPage } = await server.ssrLoadModule('/src/features/dashboard/pages/MarketplaceFigmaPage.jsx'))
  ;({ default: CertificateModal } = await server.ssrLoadModule('/src/features/dashboard/components/CertificateModal.jsx'))
  ;({ default: ProtectedRoute } = await server.ssrLoadModule('/src/routes/ProtectedRoute.jsx'))
  ;({ default: BookingsPage } = await server.ssrLoadModule('/src/features/dashboard/pages/BookingsPage.jsx'))
  ;({ default: PayPalReturnPage } = await server.ssrLoadModule('/src/features/payments/pages/PayPalReturnPage.jsx'))
  ;({ default: BusinessPayoutsPage } = await server.ssrLoadModule('/src/features/admin/pages/BusinessPayoutsPage.jsx'))
  ;({ default: VendorCompanyProfile } = await server.ssrLoadModule('/src/features/vendor/pages/VendorCompanyProfile.jsx'))
  ;({ default: StaffDashboardPage } = await server.ssrLoadModule('/src/features/staff/pages/StaffDashboardPage.jsx'))
  ;({ default: AdminLayout } = await server.ssrLoadModule('/src/layouts/AdminLayout.jsx'))
  ;({ default: AdminDashboardPage } = await server.ssrLoadModule('/src/features/admin/pages/AdminDashboardPage.jsx'))
  staffPermissionsMod = await server.ssrLoadModule('/src/lib/staffPermissions.js')

  originalApiGet = axiosMod.api.get
  originalApiPost = axiosMod.api.post
  originalApiPatch = axiosMod.api.patch
  originalLogout = authServiceMod.default.logout
  originalAxiosPost = axios.post
})

beforeEach(() => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  local.setItem('user_info', JSON.stringify({ id: 77, name: 'Eco Tester', email: 'eco77@example.com' }))
  local.setItem('access_token', 'tok-test-1234567890abcdef')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: local })
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: session })

  globalThis.window = {
    location: { href: 'http://localhost/dashboard/profile', origin: 'http://localhost' },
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
    axiosMod.api.post = originalApiPost
    axiosMod.api.patch = originalApiPatch
    axiosMod.clearApiCache()
  }
  if (authServiceMod) {
    authServiceMod.default.logout = originalLogout
  }
  if (originalAxiosPost) {
    axios.post = originalAxiosPost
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

test('ProfileFigmaPage logout awaits authService.logout() before assigning window.location.href', async () => {
  const events = []
  const logoutDeferred = makeDeferred()
  let currentHref = '/dashboard/profile'

  globalThis.window.location = {
    origin: 'http://localhost',
    get href() {
      return currentHref
    },
    set href(next) {
      events.push(`redirect:${next}`)
      currentHref = next
    },
  }

  authServiceMod.default.logout = () => {
    events.push('logout:start')
    return logoutDeferred.promise.then(() => {
      events.push('logout:resolved')
    })
  }

  axiosMod.api.get = async (url) => {
    if (url === '/gamification/my-badges/') return { status: 200, data: { results: [] } }
    return { status: 200, data: { id: 77, name: 'Eco Tester', email: 'eco77@example.com' } }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/profile'] },
            React.createElement(UserDashboardLayout)
          )
        )
      )
    )
    await flushAsync()
  })

  const avatarTrigger = renderer.root
    .findAllByType('button')
    .find((btn) => btn.props['aria-label'] === 'Tài khoản của bạn')
  assert.ok(avatarTrigger, 'Expected avatar menu trigger in UserDashboardLayout')
  act(() => {
    avatarTrigger.props.onClick()
  })

  const logoutBtn = renderer.root
    .findAllByType('button')
    .find((btn) => btn.props.role === 'menuitem' && collectText(btn).includes('Đăng xuất'))
  assert.ok(logoutBtn, 'Expected logout button in ProfileFigmaPage')

  let clickPromise
  await act(async () => {
    clickPromise = logoutBtn.props.onClick()
    await flushAsync(10)
  })

  assert.equal(currentHref, '/dashboard/profile', 'Must not redirect before authService.logout() resolves')
  assert.deepEqual(events, ['logout:start'])

  await act(async () => {
    logoutDeferred.resolve()
    await clickPromise
  })

  assert.equal(currentHref, '/login')
  assert.deepEqual(events, ['logout:start', 'logout:resolved', 'redirect:/login'])
})

test('ProfileFigmaPage logout still redirects when authService.logout() rejects', async () => {
  let currentHref = '/dashboard/profile'
  globalThis.window.location = {
    origin: 'http://localhost',
    get href() {
      return currentHref
    },
    set href(next) {
      currentHref = next
    },
  }

  authServiceMod.default.logout = () => Promise.reject(new Error('idb failed'))
  axiosMod.api.get = async (url) => {
    if (url === '/gamification/my-badges/') return { status: 200, data: { results: [] } }
    return { status: 200, data: { id: 77, name: 'Eco Tester', email: 'eco77@example.com' } }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/profile'] },
            React.createElement(UserDashboardLayout)
          )
        )
      )
    )
    await flushAsync()
  })

  const avatarTrigger = renderer.root
    .findAllByType('button')
    .find((btn) => btn.props['aria-label'] === 'Tài khoản của bạn')
  assert.ok(avatarTrigger, 'Expected avatar menu trigger in UserDashboardLayout')
  act(() => {
    avatarTrigger.props.onClick()
  })

  const logoutBtn = renderer.root
    .findAllByType('button')
    .find((btn) => btn.props.role === 'menuitem' && collectText(btn).includes('Đăng xuất'))
  await act(async () => {
    await Promise.resolve(logoutBtn.props.onClick()).catch(() => {})
  })
  assert.equal(currentHref, '/login')
})

test('ProfilePage logout awaits authService.logout() before assigning window.location.href', async () => {
  const events = []
  const logoutDeferred = makeDeferred()
  let currentHref = '/dashboard/profile'

  globalThis.window.location = {
    origin: 'http://localhost',
    get href() {
      return currentHref
    },
    set href(next) {
      events.push(`redirect:${next}`)
      currentHref = next
    },
  }

  authServiceMod.default.logout = () => {
    events.push('logout:start')
    return logoutDeferred.promise.then(() => {
      events.push('logout:resolved')
    })
  }

  axiosMod.api.get = async (url) => {
    if (url === '/gamification/my-badges/') return { status: 200, data: { results: [] } }
    return { status: 200, data: { id: 77, name: 'Eco Tester', email: 'eco77@example.com' } }
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/dashboard/profile'] },
          React.createElement(ProfilePage)
        )
      )
    )
    await flushAsync()
  })

  const logoutBtn = renderer.root
    .findAllByType('button')
    .find((btn) => collectText(btn).includes('Đăng xuất'))
  assert.ok(logoutBtn, 'Expected logout button in ProfilePage')

  let clickPromise
  await act(async () => {
    clickPromise = logoutBtn.props.onClick()
    await flushAsync(10)
  })

  assert.equal(currentHref, '/dashboard/profile', 'Must not redirect before authService.logout() resolves')
  assert.deepEqual(events, ['logout:start'])

  await act(async () => {
    logoutDeferred.resolve()
    await clickPromise
  })

  assert.equal(currentHref, '/login')
  assert.deepEqual(events, ['logout:start', 'logout:resolved', 'redirect:/login'])
})

test('fetchMissions, fetchMyBadges, and fetchMyCertificates reject on HTTP errors and invalid envelopes', async () => {
  const cases = [
    ['fetchMissions', () => missionServiceMod.missionService.fetchMissions()],
    ['fetchMyBadges', () => rewardServiceMod.rewardService.fetchMyBadges()],
    ['fetchMyCertificates', () => rewardServiceMod.rewardService.fetchMyCertificates()],
  ]

  for (const [name, invoke] of cases) {
    axiosMod.api.get = async () => {
      const err = new Error(`500 on ${name}`)
      err.response = { status: 500 }
      throw err
    }
    await assert.rejects(invoke, /500/, `${name} should reject on HTTP 500`)

    for (const badData of [null, undefined, {}, { results: null }, { results: 'invalid' }, []]) {
      axiosMod.api.get = async () => ({ status: 200, data: badData })
      await assert.rejects(invoke, `${name} should reject on invalid envelope: ${JSON.stringify(badData)}`)
    }

    const expected = [{ id: 1, name: `valid-${name}` }]
    axiosMod.api.get = async () => ({ status: 200, data: { results: expected } })
    assert.deepEqual(await invoke(), expected)
  }
})

test('AppQueryProvider retains cached missions, badges, and certificates on failed refetch and does not cache [] on failed initial prefetch', async () => {
  const missions = [{ id: 1, title: 'Dọn rác Bãi Bắc', status: 'pending' }]
  const badges = [{ id: 2, badge_name: 'Người gác rừng', unlocked: true }]
  const certs = [{ id: 3, certificate_code: 'CERT-001', challenge_title: 'Xanh Sơn Trà' }]

  // 1. Failed initial prefetches must NOT cache []
  const emptyClient = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  axiosMod.api.get = async (url) => {
    if (
      url === '/challenging/missions/' ||
      url === '/gamification/my-badges/' ||
      url === '/gamification/my-certificates/'
    ) {
      throw new Error(`503 unavailable: ${url}`)
    }
    if (url === '/accounts/me/') {
      return { status: 200, data: { id: 77, name: 'Eco Tester', email: 'eco77@example.com' } }
    }
    return { status: 200, data: { results: [] } }
  }

  const prefetchPromises = []
  const origPrefetch = emptyClient.prefetchQuery.bind(emptyClient)
  emptyClient.prefetchQuery = (options) => {
    const p = origPrefetch(options)
    prefetchPromises.push(p)
    return p
  }

  routePrefetchMod.prefetchPortalRoute('/dashboard/tasks', emptyClient)
  routePrefetchMod.prefetchPortalRoute('/dashboard/profile', emptyClient)
  routePrefetchMod.prefetchPortalRoute('/dashboard/marketplace', emptyClient)
  await Promise.allSettled(prefetchPromises)

  assert.ok(prefetchPromises.length >= 3, 'Expected prefetchQuery calls for tasks, profile, and marketplace')
  assert.equal(emptyClient.getQueryData(queryKeys.qk.userMissions()), undefined)
  assert.equal(emptyClient.getQueryData(queryKeys.qk.userBadges()), undefined)
  assert.equal(emptyClient.getQueryData(queryKeys.qk.marketplace('my-certificates')), undefined)

  // 2. Populated cache retained when background refetch fails under mounted components
  const warmClient = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let shouldFail = false
  axiosMod.api.get = async (url) => {
    if (shouldFail && (
      url === '/challenging/missions/' ||
      url === '/gamification/my-badges/' ||
      url === '/gamification/my-certificates/'
    )) {
      throw new Error(`500 transient: ${url}`)
    }
    if (url === '/challenging/missions/') return { status: 200, data: { results: missions } }
    if (url === '/gamification/my-badges/') return { status: 200, data: { results: badges } }
    if (url === '/gamification/my-certificates/') return { status: 200, data: { results: certs } }
    if (url === '/gamification/stats/') return { status: 200, data: { points: 100, total_km: 5, total_trash_kg: 1 } }
    if (url === '/gamification/rewards/') return { status: 200, data: { results: [] } }
    if (url === '/gamification/my-vouchers/') return { status: 200, data: { results: [] } }
    if (url === '/gamification/points-ledger/') return { status: 200, data: { results: [] } }
    return { status: 200, data: { id: 77, name: 'Eco Tester', email: 'eco77@example.com' } }
  }

  let ecoValue
  function EcoProbe() {
    ecoValue = UserEcoContextMod.useUserEco()
    return null
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client: warmClient, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/profile'] },
            React.createElement(
              UserEcoContextMod.UserEcoProvider,
              null,
              React.createElement(EcoProbe),
              React.createElement(ProfileFigmaPage),
              React.createElement(MarketplaceFigmaPage)
            )
          )
        )
      )
    )
    await flushAsync(40)
  })

  assert.deepEqual(warmClient.getQueryData(queryKeys.qk.userMissions()), missions)
  assert.deepEqual(warmClient.getQueryData(queryKeys.qk.userBadges()), badges)
  assert.deepEqual(warmClient.getQueryData(queryKeys.qk.marketplace('my-certificates')), certs)
  assert.deepEqual(ecoValue.tasks, missions)
  assert.match(collectText(renderer.root), /Người gác rừng/)

  shouldFail = true
  await act(async () => {
    await Promise.allSettled([
      warmClient.refetchQueries({ queryKey: queryKeys.qk.userMissions() }),
      warmClient.refetchQueries({ queryKey: queryKeys.qk.userBadges() }),
      warmClient.refetchQueries({ queryKey: queryKeys.qk.marketplace('my-certificates') }),
    ])
    await flushAsync(20)
  })

  assert.deepEqual(warmClient.getQueryData(queryKeys.qk.userMissions()), missions)
  assert.deepEqual(warmClient.getQueryData(queryKeys.qk.userBadges()), badges)
  assert.deepEqual(warmClient.getQueryData(queryKeys.qk.marketplace('my-certificates')), certs)
  assert.ok(warmClient.getQueryState(queryKeys.qk.userMissions())?.error)
  assert.ok(warmClient.getQueryState(queryKeys.qk.userBadges())?.error)
  assert.ok(warmClient.getQueryState(queryKeys.qk.marketplace('my-certificates'))?.error)
  assert.deepEqual(ecoValue.tasks, missions)
  assert.match(collectText(renderer.root), /Người gác rừng/)
})

test('CertificateModal exits loading state cleanly when fetchMyCertificates rejects', async () => {
  axiosMod.api.get = async (url) => {
    if (url === '/gamification/my-certificates/') {
      throw new Error('500 certificates down')
    }
    return { status: 200, data: { results: [] } }
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/dashboard/profile'] },
          React.createElement(CertificateModal, { isOpen: true, onClose() {} })
        )
      )
    )
    await flushAsync(30)
  })

  const text = collectText(renderer.root)
  assert.doesNotMatch(text, /Đang tải chứng nhận/)
  assert.match(text, /chưa có chứng nhận điện tử/i)
})

function makeJwt(expOffsetSeconds) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({ user_id: 77, role: 'customer', exp: Math.floor(Date.now() / 1000) + expOffsetSeconds })
  ).toString('base64url')
  return `${header}.${payload}.sig`
}

test('ProfileFigmaPage loads profile via authService without ReferenceError', async () => {
  let profileCalls = 0
  axiosMod.api.get = async (url) => {
    if (url === '/accounts/me/') {
      profileCalls += 1
      return { status: 200, data: { id: 77, name: 'Eco Profile', email: 'eco77@example.com', role: 'customer' } }
    }
    return { status: 200, data: { results: [] } }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/profile'] },
            React.createElement(
              UserEcoContextMod.UserEcoProvider,
              null,
              React.createElement(ProfileFigmaPage)
            )
          )
        )
      )
    )
    await flushAsync(40)
  })

  assert.equal(profileCalls, 1)
  assert.match(collectText(renderer.root), /Eco Profile/)
})

test('ProtectedRoute refreshes expired access token instead of hanging on loading screen', async () => {
  const expiredAccess = makeJwt(-60)
  const freshAccess = makeJwt(600)
  const validRefresh = makeJwt(3600)
  localStorage.setItem('access_token', expiredAccess)
  localStorage.setItem('refresh_token', validRefresh)
  localStorage.setItem('user_info', JSON.stringify({ id: 77, role: 'customer' }))

  let refreshCalls = 0
  axios.post = async (url, body) => {
    if (url.endsWith('/accounts/token/refresh/')) {
      refreshCalls += 1
      assert.equal(body.refresh, validRefresh)
      return { data: { access: freshAccess } }
    }
    throw new Error(`Unexpected post: ${url}`)
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/dashboard/home'] },
          React.createElement(
            Routes,
            null,
            React.createElement(
              Route,
              { element: React.createElement(ProtectedRoute, { allowedRoles: ['customer'] }) },
              React.createElement(Route, {
                path: '/dashboard/home',
                element: React.createElement('div', null, 'Protected Content OK'),
              })
            )
          )
        )
      )
    )
    await flushAsync(40)
  })

  assert.equal(refreshCalls, 1)
  assert.equal(localStorage.getItem('access_token'), freshAccess)
  assert.match(collectText(renderer.root), /Protected Content OK/)
})

test('MarketplaceFigmaPage formats reference_type and DD/MM/YYYY ledger dates without Invalid Date', async () => {
  axiosMod.api.get = async (url) => {
    if (url === '/gamification/points-ledger/') {
      return {
        status: 200,
        data: {
          results: [
            {
              id: 11,
              points_change: 150,
              reason: 'Hoàn thành nhiệm vụ xanh',
              reference_type: 'challenge_completion',
              created_at: '25/12/2026 10:30',
            },
          ],
        },
      }
    }
    if (url === '/gamification/rewards/' || url === '/gamification/my-vouchers/' || url === '/gamification/my-certificates/') {
      return { status: 200, data: { results: [] } }
    }
    return { status: 200, data: { results: [] } }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/dashboard/marketplace'] },
            React.createElement(
              UserEcoContextMod.UserEcoProvider,
              null,
              React.createElement(MarketplaceFigmaPage)
            )
          )
        )
      )
    )
    await flushAsync(40)
  })

  const text = collectText(renderer.root)
  assert.match(text, /Nhiệm vụ xanh/)
  assert.match(text, /25\/12\/2026/)
  assert.doesNotMatch(text, /Invalid Date/)
})

test('CertificateModal selects the requested initialCertificateId when opened', async () => {
  axiosMod.api.get = async (url) => {
    if (url === '/gamification/my-certificates/') {
      return {
        status: 200,
        data: {
          results: [
            { id: 1, certificate_code: 'CERT-001', challenge_title: 'First Cert', customer_name: 'Eco', issued_date: '20/12/2026', reward_points: 50 },
            { id: 2, certificate_code: 'CERT-002', challenge_title: 'Second Cert', customer_name: 'Eco', issued_date: '21/12/2026', reward_points: 90 },
          ],
        },
      }
    }
    return { status: 200, data: { results: [] } }
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/dashboard/profile'] },
          React.createElement(CertificateModal, { isOpen: true, onClose() {}, initialCertificateId: 2 })
        )
      )
    )
    await flushAsync(30)
  })

  const text = collectText(renderer.root)
  assert.match(text, /Second Cert/)
})

test('PayPalReturnPage links paid orders to /dashboard/bookings', async () => {
  axiosMod.api.get = async (url) => {
    if (url.includes('/payments/paypal/status/')) {
      return {
        status: 200,
        data: {
          data: {
            order_code: 'ORD-PAYPAL-1',
            payment_status: 'paid',
            amount_vnd: 450000,
            amount_usd: '18.00',
            fx_vnd_per_usd: 25000,
          },
        },
      }
    }
    return { status: 200, data: {} }
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/payment/paypal/return?order_id=12'] },
          React.createElement(PayPalReturnPage)
        )
      )
    )
    await flushAsync(30)
  })

  const links = renderer.root.findAll((node) => node.props?.to === '/dashboard/bookings')
  assert.equal(links.length, 1)
})

test('BusinessPayoutsPage opens refund modal and submits approve decision on Duyệt hoàn click', async () => {
  const posted = []
  axiosMod.api.get = async (url) => {
    if (url === '/payments/payouts/') {
      return {
        status: 200,
        data: {
          pending_payouts: [],
          batches_history: [],
          summary: { gross_amount: 0, vendor_net_amount: 0, platform_fee: 0, conservation_fund: 0 },
          pending_vendors_count: 0,
          capabilities: { execute: false, reason: 'Mock mode' },
        },
      }
    }
    if (url === '/payments/refunds/') {
      return {
        status: 200,
        data: {
          pending_count: 1,
          refunded_count: 0,
          results: [
            {
              id: 88,
              order_vendor_id: 88,
              order_code: 'ORD-2026-CRT964083',
              tour_title: 'Nguyễn Văn Mười',
              vendor_name: 'Công ty TNHH Du lịch Sinh thái Sơn Trà Xanh',
              customer_name: 'Phong Nguyễn',
              customer_phone: '0976555444',
              payment_gateway: 'vnpay',
              subtotal: 230000,
              max_refundable_amount: 230000,
              refund_status: 'requested',
              refund_status_label: 'Chờ duyệt hoàn tiền',
              refund_reason: 'Thay đổi lịch trình cá nhân',
            },
          ],
        },
      }
    }
    return { status: 200, data: {} }
  }
  axiosMod.api.post = async (url, body) => {
    posted.push({ url, body })
    return { status: 200, data: { success: true } }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/admin/payouts'] },
            React.createElement(BusinessPayoutsPage)
          )
        )
      )
    )
    await flushAsync(40)
  })

  const refundsTab = renderer.root.findAllByType('button').find((b) => collectText(b).includes('Yêu cầu hoàn tiền'))
  assert.ok(refundsTab)
  await act(async () => {
    refundsTab.props.onClick()
  })

  const approveBtn = renderer.root.findAllByType('button').find((b) => collectText(b).includes('Duyệt hoàn'))
  assert.ok(approveBtn)
  await act(async () => {
    approveBtn.props.onClick()
  })

  const modalTitle = renderer.root.findByProps({ id: 'refund-process-title' })
  assert.match(collectText(modalTitle), /Duyệt hoàn tiền #ORD-2026-CRT964083/)

  const form = renderer.root.findByType('form')
  await act(async () => {
    await form.props.onSubmit({ preventDefault() {} })
    await flushAsync(40)
  })

  assert.equal(posted.length, 1)
  assert.equal(posted[0].url, '/payments/refunds/88/process/')
  assert.deepEqual(posted[0].body, {
    decision: 'approve',
    admin_note: '',
    amount: '230000',
  })
  assert.match(collectText(renderer.root), /Đã hoàn tiền/)
})

test('BusinessPayoutsPage shows vendor bank info and executes both single and batch mock payouts', async () => {
  const posted = []
  axiosMod.api.get = async (url) => {
    if (url === '/payments/payouts/') {
      return {
        status: 200,
        data: {
          pending_payouts: [
            {
              vendor_id: 4,
              vendor_name: 'Sơn Trà Xanh',
              bank_name: 'Vietcombank',
              bank_account_number: '0123456789',
              bank_account_holder: 'SON TRA XANH',
              bank_details_complete: true,
              missing_bank_fields: [],
              unpaid_orders_count: 1,
              gross_amount: 500000,
              platform_fee: 50000,
              conservation_fund: 50000,
              vendor_net_amount: 400000,
              orders: [],
            },
          ],
          batches_history: [],
          summary: { gross_amount: 500000, vendor_net_amount: 400000, platform_fee: 50000, conservation_fund: 50000 },
          pending_vendors_count: 1,
          capabilities: { execute: true, simulated: true, reason: 'Chế độ mô phỏng' },
        },
      }
    }
    if (url === '/payments/refunds/') {
      return { status: 200, data: { pending_count: 0, refunded_count: 0, results: [] } }
    }
    return { status: 200, data: {} }
  }
  axiosMod.api.post = async (url, body) => {
    posted.push({ url, body })
    return { status: 200, data: { success: true, message: 'Đã giải ngân đợt #PAYOUT-20261227-ABC123.' } }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/admin/payouts'] },
            React.createElement(BusinessPayoutsPage)
          )
        )
      )
    )
    await flushAsync(40)
  })

  const pageText = collectText(renderer.root)
  assert.match(pageText, /Vietcombank/)
  assert.match(pageText, /0123456789/)

  const singleBtn = renderer.root.findAllByType('button').find((b) => collectText(b) === 'Chi trả')
  assert.ok(singleBtn)
  await act(async () => {
    await singleBtn.props.onClick()
    await flushAsync(40)
  })
  assert.deepEqual(posted[0], { url: '/payments/payouts/execute/', body: { vendor_ids: [4] } })

  const batchBtn = renderer.root.findAllByType('button').find((b) => collectText(b).includes('Giải ngân toàn bộ đợt'))
  assert.ok(batchBtn)
  await act(async () => {
    await batchBtn.props.onClick()
    await flushAsync(40)
  })
  assert.deepEqual(posted[1], { url: '/payments/payouts/execute/', body: {} })
  assert.match(collectText(renderer.root), /Đã giải ngân/)
})

test('VendorCompanyProfile allows updating bank account fields via PATCH /vendors/profile/', async () => {
  const patches = []
  axiosMod.api.get = async (url) => {
    if (url === '/vendors/profile/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: {
            id: 4,
            brand_name: 'Sơn Trà Xanh',
            business_license_code: '0401234567',
            phone: '0905111222',
            email: 'vendor@example.com',
            bank_name: '',
            bank_account_number: '',
            bank_account_holder: '',
            bank_details_complete: false,
            guides_count: 2,
            status: 'approved',
            created_at: '2026-12-01T00:00:00Z',
          },
        },
      }
    }
    return { status: 200, data: {} }
  }
  axiosMod.api.patch = async (url, body) => {
    patches.push({ url, body })
    return {
      status: 200,
      data: {
        status: 'success',
        data: {
          id: 4,
          brand_name: body.brand_name,
          business_license_code: body.business_license_code,
          phone: body.phone,
          email: body.email,
          bank_name: body.bank_name,
          bank_account_number: body.bank_account_number,
          bank_account_holder: body.bank_account_holder,
          bank_details_complete: true,
          guides_count: 2,
          status: 'approved',
          created_at: '2026-12-01T00:00:00Z',
        },
      },
    }
  }

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/vendor/profile'] },
            React.createElement(VendorCompanyProfile)
          )
        )
      )
    )
    await flushAsync(40)
  })

  const editBtn = renderer.root.findAllByType('button').find((b) => collectText(b).includes('Chỉnh sửa hồ sơ'))
  assert.ok(editBtn)
  await act(async () => {
    editBtn.props.onClick()
  })

  const inputs = renderer.root.findAllByType('input')
  const bankNameInput = inputs.find((i) => i.props.placeholder?.includes('Vietcombank'))
  const bankAccInput = inputs.find((i) => i.props.placeholder?.includes('0123456789'))
  const bankHolderInput = inputs.find((i) => i.props.placeholder?.includes('CONG TY SON TRA XANH'))
  assert.ok(bankNameInput && bankAccInput && bankHolderInput)

  await act(async () => {
    bankNameInput.props.onChange({ target: { value: 'Vietcombank' } })
    bankAccInput.props.onChange({ target: { value: '0123456789' } })
    bankHolderInput.props.onChange({ target: { value: 'SON TRA XANH' } })
  })

  const form = renderer.root.findByType('form')
  await act(async () => {
    await form.props.onSubmit({ preventDefault() {} })
    await flushAsync(40)
  })

  assert.equal(patches.length, 1)
  assert.equal(patches[0].url, '/vendors/profile/')
  assert.equal(patches[0].body.bank_name, 'Vietcombank')
  assert.equal(patches[0].body.bank_account_number, '0123456789')
  assert.equal(patches[0].body.bank_account_holder, 'SON TRA XANH')
  assert.match(collectText(renderer.root), /0123456789/)
})

test('staffPermissions separates station staff and collaborator routes and StaffDashboardPage modules', async () => {
  const stationPerms = ['scan_waste', 'view_incidents']
  const collabPerms = ['moderate_posts', 'manage_flash_sales', 'manage_vouchers']

  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/missions/review', '?tab=review', stationPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/content', '?tab=incidents', stationPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/content', '?tab=moderation', stationPerms, 'staff'), false)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/campaigns', '', stationPerms, 'staff'), false)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/payouts', '', stationPerms, 'staff'), false)

  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/content', '?tab=moderation', collabPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/campaigns', '', collabPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/vouchers', '', collabPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/missions/review', '', collabPerms, 'staff'), false)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/content', '?tab=incidents', collabPerms, 'staff'), false)

  axiosMod.api.get = async (url) => {
    if (url === '/challenging/staff/dashboard-stats/') {
      return { status: 200, data: { status: 'success', data: { pending_trash_count: 2, pending_trash_kg: 5, pending_incidents_count: 1, processed_today_count: 3, points_awarded_today: 150 } } }
    }
    return { status: 200, data: {} }
  }

  localStorage.setItem('user_role', 'staff')
  localStorage.setItem('user_info', JSON.stringify({ id: 91, name: 'CTV 1', staff_permissions: collabPerms }))
  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/staff/dashboard'] },
            React.createElement(StaffDashboardPage)
          )
        )
      )
    )
    await flushAsync(40)
  })

  const collabText = collectText(renderer.root)
  assert.match(collabText, /Kiểm duyệt bài viết/)
  assert.match(collabText, /Chiến dịch & Giờ vàng Flash Sale/)
  assert.doesNotMatch(collabText, /Duyệt rác Eco-Trash/)
})

test('StaffDashboardPage renders station weigh-in form directly for station staff and submits weight', async () => {
  const posted = []
  axiosMod.api.get = async (url) => {
    if (url === '/challenging/staff/dashboard-stats/') {
      return { status: 200, data: { status: 'success', data: { pending_trash_count: 0, pending_trash_kg: 0, pending_incidents_count: 1, processed_today_count: 0, points_awarded_today: 0 } } }
    }
    if (url === '/challenging/missions/review-queue/') {
      return { status: 200, data: { count: 0, results: [] } }
    }
    if (url === '/challenging/missions/station-context/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: {
            tours: [
              {
                id: 7,
                title: 'Trekking Đỉnh Bàn Cờ',
                vendor_name: 'Sơn Trà Xanh',
                trash_missions: [
                  {
                    id: 19,
                    title: 'Nhặt rác tuyến Đỉnh Bàn Cờ',
                    reward_points: 150,
                    target_weight_kg: 1.0,
                    badge_name: 'Chiến binh Sơn Trà',
                  },
                ],
                participants: [
                  {
                    order_vendor_id: 301,
                    order_code: 'ORD-WEIGH-301',
                    scheduled_date: '28/12/2026',
                    customer_id: 55,
                    customer_name: 'Nguyễn Văn Khách',
                    completed_challenge_ids: [],
                  },
                ],
              },
            ],
            global_trash_missions: [],
          },
        },
      }
    }
    return { status: 200, data: {} }
  }
  axiosMod.api.post = async (url, body) => {
    posted.push({ url, body })
    return {
      status: 200,
      data: {
        status: 'success',
        message: 'Đã cân 1.50 kg rác cho Nguyễn Văn Khách và hoàn thành nhiệm vụ.',
        badge_name: 'Chiến binh Sơn Trà',
        certificate_code: 'CERT-WEIGH-1',
      },
    }
  }

  localStorage.setItem('user_role', 'staff')
  localStorage.setItem('user_info', JSON.stringify({ id: 90, name: 'Staff Rac', staff_permissions: ['scan_waste', 'view_incidents'] }))
  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/staff/dashboard'] },
            React.createElement(StaffDashboardPage)
          )
        )
      )
    )
    await flushAsync(50)
  })

  const pageText = collectText(renderer.root)
  assert.match(pageText, /Cân rác & xác nhận nhiệm vụ tại trạm/)
  assert.match(pageText, /Trekking Đỉnh Bàn Cờ/)
  assert.match(pageText, /Nguyễn Văn Khách/)

  const weightInput = renderer.root.findByProps({ id: 'station-weight-input' })
  await act(async () => {
    weightInput.props.onChange({ target: { value: '1.5' } })
  })
  const noteInput = renderer.root.findByProps({ id: 'station-note-input' })
  await act(async () => {
    noteInput.props.onChange({ target: { value: 'Cân tại trạm Bãi Nam' } })
  })

  const form = renderer.root.findByType('form')
  await act(async () => {
    await form.props.onSubmit({ preventDefault() {} })
    await flushAsync(40)
  })

  assert.equal(posted.length, 1)
  assert.equal(posted[0].url, '/challenging/missions/station-weigh-in/')
  assert.deepEqual(posted[0].body, {
    tour_id: 7,
    customer_id: 55,
    order_vendor_id: 301,
    challenge_id: 19,
    weight_kg: 1.5,
    note: 'Cân tại trạm Bãi Nam',
  })
  assert.match(collectText(renderer.root), /CERT-WEIGH-1/)
})

test('Collaborator staff uses trimmed AdminLayout and AdminDashboardPage without Admin-only API calls', async () => {
  const stationPerms = ['scan_waste', 'view_incidents']
  const collabPerms = ['moderate_posts', 'manage_flash_sales', 'manage_vouchers']

  assert.equal(staffPermissionsMod.isCollaboratorStaff(collabPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.isCollaboratorStaff(stationPerms, 'staff'), false)
  assert.equal(staffPermissionsMod.getHomePathForStaff(collabPerms, 'staff'), '/admin/dashboard')
  assert.equal(staffPermissionsMod.getHomePathForStaff(stationPerms, 'staff'), '/staff/dashboard')
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/dashboard', '', collabPerms, 'staff'), true)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/staff/dashboard', '', collabPerms, 'staff'), false)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/reports', '', collabPerms, 'staff'), false)
  assert.equal(staffPermissionsMod.canAccessAdminRoute('/admin/fund-allocation', '', collabPerms, 'staff'), false)

  const calledUrls = []
  axiosMod.api.get = async (url) => {
    calledUrls.push(url)
    if (url === '/cms-chatbot/community/admin/posts/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: [
            { id: 1, title: 'Dọn rác Bãi Bụt cuối tuần', author_name: 'Minh Anh', status: 'pending' },
            { id: 2, title: 'Ảnh voọc chà vá chân nâu', author_name: 'Lan Ngọc', status: 'approved' },
          ],
        },
      }
    }
    if (url === '/flash-sales/admin/campaigns/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: {
            metrics: { active_sessions: 2, pending_items_count: 1 },
            campaigns: [{ id: 10, title: 'Giờ vàng Cuối tuần' }],
            pending_items: [{ id: 99 }],
          },
        },
      }
    }
    if (url === '/gamification/admin/vouchers/') {
      return {
        status: 200,
        data: {
          results: [
            { id: 5, title: 'Giảm 15% Tour xanh', is_active: true },
            { id: 6, title: 'Voucher cũ', is_active: false },
          ],
        },
      }
    }
    return { status: 200, data: {} }
  }

  localStorage.setItem('user_role', 'staff')
  localStorage.setItem('user_name', 'Cộng tác viên Sơn Trà')
  localStorage.setItem(
    'user_info',
    JSON.stringify({ id: 92, name: 'Cộng tác viên Sơn Trà', role: 'staff', staff_permissions: collabPerms })
  )

  const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  let renderer
  await act(async () => {
    renderer = trackRenderer(
      TestRenderer.create(
        React.createElement(
          queryClientMod.AppQueryProvider,
          { client, allowSyncHydrate: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: ['/admin/dashboard'] },
            React.createElement(
              Routes,
              null,
              React.createElement(
                Route,
                { element: React.createElement(AdminLayout) },
                React.createElement(Route, { path: '/admin/dashboard', element: React.createElement(AdminDashboardPage) })
              )
            )
          )
        )
      )
    )
    await flushAsync(50)
  })

  const pageText = collectText(renderer.root)
  assert.match(pageText, /Tổng quan Cộng tác viên/)
  assert.match(pageText, /Cộng tác viên BQL/)
  assert.match(pageText, /Bài viết chờ duyệt/)
  assert.match(pageText, /Dọn rác Bãi Bụt cuối tuần/)
  assert.match(pageText, /Chiến dịch & Giờ vàng/)
  assert.match(pageText, /Voucher ưu đãi/)
  assert.match(pageText, /Tin tức & Kiểm duyệt bài/)

  assert.doesNotMatch(pageText, /Quỹ bảo tồn 10%/)
  assert.doesNotMatch(pageText, /Kiểm duyệt vendor/)
  assert.doesNotMatch(pageText, /Duyệt tour/)
  assert.doesNotMatch(pageText, /Đối soát & Payout/)
  assert.doesNotMatch(pageText, /Báo cáo & Thống kê/)
  assert.doesNotMatch(pageText, /Trạm công tác \(Staff\)/)

  assert.equal(calledUrls.includes('/gamification/admin/esg-metrics/'), false)
  assert.equal(calledUrls.includes('/payments/conservation-funds/'), false)
  assert.equal(calledUrls.includes('/vendors/applications/stats/'), false)
  assert.equal(calledUrls.includes('/tours/admin/review-queue/'), false)
  assert.equal(calledUrls.includes('/challenging/missions/review-queue/'), false)
  assert.equal(calledUrls.includes('/cms-chatbot/incidents/admin/'), false)
})

test('StaffDashboardPage embeds incidents workflow scoped to dispatched issues only', async () => {
  let statsFetchCount = 0
  let patchedBody = null
  const requestedUrls = []
  axiosMod.api.get = async (url) => {
    requestedUrls.push(String(url))
    if (url === '/challenging/staff/dashboard-stats/') {
      statsFetchCount += 1
      return {
        status: 200,
        data: {
          status: 'success',
          data: {
            pending_trash_count: 0,
            pending_trash_kg: 0,
            pending_incidents_count: statsFetchCount > 1 ? 0 : 1,
            processed_today_count: 0,
            points_awarded_today: 0,
          },
        },
      }
    }
    if (url === '/challenging/missions/review-queue/') {
      return { status: 200, data: { count: 0, results: [] } }
    }
    if (url === '/challenging/missions/station-context/') {
      return { status: 200, data: { status: 'success', data: { tours: [], global_trash_missions: [] } } }
    }
    if (String(url).startsWith('/cms-chatbot/incidents/admin/')) {
      return {
        status: 200,
        data: {
          total_incidents: 1,
          active_count: 1,
          pending_count: 0,
          in_progress_count: 1,
          resolved_count: 0,
          results: [
            {
              id: 501,
              incident_type: 'trash',
              severity: 'medium',
              status: 'in_progress',
              assigned_staff: 'Staff Rac',
              assigned_staff_id: '90',
              location_name: 'Bãi Đá Đen',
              reporter_name: 'Lê Minh',
              description: 'Phát hiện túi rác lớn gần điểm dừng chân',
              created_at_formatted: '28/12/2026',
            },
          ],
        },
      }
    }
    return { status: 200, data: {} }
  }
  const origPatch = axiosMod.api.patch
  axiosMod.api.patch = async (url, body) => {
    if (url === '/cms-chatbot/incidents/admin/501/') {
      patchedBody = body
      return { status: 200, data: { success: true } }
    }
    return { status: 200, data: {} }
  }

  try {
    localStorage.setItem('user_role', 'staff')
    localStorage.setItem(
      'user_info',
      JSON.stringify({ id: 90, name: 'Staff Rac', staff_permissions: ['scan_waste', 'view_incidents'] })
    )
    const client = trackClient(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
    let renderer
    await act(async () => {
      renderer = trackRenderer(
        TestRenderer.create(
          React.createElement(
            queryClientMod.AppQueryProvider,
            { client, allowSyncHydrate: false },
            React.createElement(
              MemoryRouter,
              { initialEntries: ['/staff/dashboard'] },
              React.createElement(StaffDashboardPage)
            )
          )
        )
      )
      await flushAsync(50)
    })

    const pageText = collectText(renderer.root)
    assert.match(pageText, /Nghiệp vụ bổ sung/)
    assert.match(pageText, /Tiếp nhận & xử lý sự cố thực địa/)
    assert.match(pageText, /Bãi Đá Đen/)
    assert.match(pageText, /Vấn đề cần xử lý\s*\(\s*1\s*\)/)
    assert.match(pageText, /Đã xử lý\s*\(\s*0\s*\)/)
    assert.doesNotMatch(pageText, /Tất cả\s*\(/)
    assert.doesNotMatch(pageText, /Cán bộ \/ đội phụ trách/)
    assert.doesNotMatch(pageText, /Thưởng Green Points cho người báo cáo/)
    assert.doesNotMatch(pageText, /Mở danh sách sự cố Sơn Trà/)
    assert.ok(requestedUrls.some((u) => u.includes('assigned_to=me') && u.includes('status=active')))

    const incidentForm = renderer.root.findAllByType('form').find((node) =>
      collectText(node).includes('Cập nhật kết quả xử lý')
    )
    assert.ok(incidentForm)
    await act(async () => {
      await incidentForm.props.onSubmit({ preventDefault() {} })
      await flushAsync(50)
    })

    assert.ok(patchedBody)
    assert.ok(statsFetchCount >= 2)
  } finally {
    axiosMod.api.patch = origPatch
  }
})
