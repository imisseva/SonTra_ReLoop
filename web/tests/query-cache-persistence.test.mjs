import assert from 'node:assert/strict'
import { after, afterEach, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { QueryClient } from '@tanstack/react-query'
import { createServer } from 'vite'

let server
let queryKeys
let queryPersister
let queryInvalidation
let queryClientMod
let axiosMod
let authServiceMod
let originalAdapter

const originalLocalStorage = globalThis.localStorage
const originalSessionStorage = globalThis.sessionStorage
const originalIndexedDB = globalThis.indexedDB
const createdClients = new Set()
const mountedRenderers = new Set()

function trackClient(client) {
  createdClients.add(client)
  return client
}

function trackRenderer(renderer) {
  mountedRenderers.add(renderer)
  return renderer
}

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

function createMemoryIdbStore() {
  const map = new Map()
  return {
    async get(key) {
      return map.get(key)
    },
    async set(key, value) {
      map.set(key, value)
    },
    async del(key) {
      map.delete(key)
    },
    async clear() {
      map.clear()
    },
    dump() {
      return map
    },
  }
}

function setGlobalStorage(local, session) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: local,
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    writable: true,
    value: session,
  })
}

function restoreGlobals() {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: originalLocalStorage,
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    writable: true,
    value: originalSessionStorage,
  })
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    writable: true,
    value: originalIndexedDB,
  })
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/query-cache-persistence-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  queryKeys = await server.ssrLoadModule('/src/lib/queryKeys.js')
  queryPersister = await server.ssrLoadModule('/src/lib/queryPersister.js')
  queryInvalidation = await server.ssrLoadModule('/src/lib/queryInvalidation.js')
  queryClientMod = await server.ssrLoadModule('/src/lib/queryClient.jsx')
  axiosMod = await server.ssrLoadModule('/src/lib/axios.js')
  authServiceMod = await server.ssrLoadModule('/src/features/auth/api/authService.js')
  originalAdapter = axiosMod.api.defaults.adapter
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
    axiosMod.api.defaults.adapter = originalAdapter
    axiosMod.clearApiCache()
  }
  if (queryClientMod?.appQueryClient) {
    queryClientMod.appQueryClient.clear()
  }
  restoreGlobals()
})

after(async () => {
  await server?.close()
})

test('resolveAuthScope prefers user_info.id across token rotation, falls back to tok:<last16>, then anon', () => {
  const { resolveAuthScope } = queryKeys
  const storage = createMemoryStorage()

  assert.equal(resolveAuthScope(storage), 'anon')

  storage.setItem('access_token', 'jwt-header.payload.1234567890abcdef')
  assert.equal(resolveAuthScope(storage), 'tok:1234567890abcdef')

  storage.setItem('user_info', JSON.stringify({ id: 42, email: 'u42@example.com' }))
  assert.equal(resolveAuthScope(storage), 'user:42')

  storage.setItem('access_token', 'jwt-header.rotated.zzzzzzzzzzzzzzzz')
  assert.equal(resolveAuthScope(storage), 'user:42')

  storage.clear()
  assert.equal(resolveAuthScope(storage), 'anon')
})

test('shouldDehydrateAppQuery accepts success persistable queries and rejects REALTIME, error, and pending', async () => {
  const { QUERY_TIERS } = queryKeys
  const { shouldDehydrateAppQuery } = queryPersister
  const qc = trackClient(new QueryClient())

  qc.setQueryData(['user:42', 'user-bookings'], [{ id: 1 }])
  await qc.fetchQuery({
    queryKey: ['user:42', 'portal-ok'],
    queryFn: async () => ({ ok: true }),
    ...QUERY_TIERS.PORTAL,
  })
  await qc.fetchQuery({
    queryKey: ['user:42', 'realtime-payments'],
    queryFn: async () => ({ status: 'paid' }),
    ...QUERY_TIERS.REALTIME,
  })
  await qc
    .fetchQuery({
      queryKey: ['user:42', 'failed-query'],
      queryFn: async () => {
        throw new Error('boom')
      },
      retry: false,
      ...QUERY_TIERS.PORTAL,
    })
    .catch(() => {})

  qc.getQueryCache().build(qc, {
    queryKey: ['user:42', 'pending-query'],
    ...QUERY_TIERS.PORTAL,
  })

  const cache = qc.getQueryCache()
  const portalQuery = cache.find({ queryKey: ['user:42', 'portal-ok'] })
  const realtimeQuery = cache.find({ queryKey: ['user:42', 'realtime-payments'] })
  const failedQuery = cache.find({ queryKey: ['user:42', 'failed-query'] })
  const pendingQuery = cache.find({ queryKey: ['user:42', 'pending-query'] })

  assert.equal(shouldDehydrateAppQuery(portalQuery), true)
  assert.equal(shouldDehydrateAppQuery(realtimeQuery), false)
  assert.equal(shouldDehydrateAppQuery(failedQuery), false)
  assert.equal(shouldDehydrateAppQuery(pendingQuery), false)
})

test('persister and sync L1 snapshot restore User A across reload, isolate User B, and degrade safely on partial/quota storage', async () => {
  const { CACHE_BUSTER, QUERY_TIERS } = queryKeys
  const { createAppPersister, saveSyncSnapshot, hydrateSyncSnapshot } = queryPersister

  const session = createMemoryStorage()
  const idbStore = createMemoryIdbStore()

  // Populate User A cache including one REALTIME query that must not be persisted
  const qcA = trackClient(new QueryClient())
  await qcA.fetchQuery({
    queryKey: ['user:42', 'user-bookings'],
    queryFn: async () => [{ id: 101, owner: 'A' }],
    ...QUERY_TIERS.PORTAL,
  })
  await qcA.fetchQuery({
    queryKey: ['user:42', 'payment-status'],
    queryFn: async () => ({ paid: true }),
    ...QUERY_TIERS.REALTIME,
  })

  // L1 save & restore into fresh client for User A
  saveSyncSnapshot(qcA, 'user:42', session)
  const qcAReload = trackClient(new QueryClient())
  assert.equal(hydrateSyncSnapshot(qcAReload, 'user:42', session), true)
  assert.deepEqual(qcAReload.getQueryData(['user:42', 'user-bookings']), [{ id: 101, owner: 'A' }])
  assert.equal(qcAReload.getQueryData(['user:42', 'payment-status']), undefined)

  // L1 isolation for User B
  const qcB = trackClient(new QueryClient())
  assert.equal(hydrateSyncSnapshot(qcB, 'user:99', session), false)
  assert.equal(qcB.getQueryData(['user:42', 'user-bookings']), undefined)

  // L2 persister save & restore for User A, isolation for User B
  let activeScope = 'user:42'
  const persister = createAppPersister({ getScope: () => activeScope, idbStore })
  await persister.persistClient({
    buster: CACHE_BUSTER,
    timestamp: Date.now(),
    clientState: {
      mutations: [],
      queries: [
        {
          queryKey: ['user:42', 'user-bookings'],
          queryHash: '["user:42","user-bookings"]',
          meta: { persist: true },
          state: { status: 'success', data: [{ id: 202, owner: 'A' }], dataUpdatedAt: Date.now() },
        },
        {
          queryKey: ['user:42', 'realtime-secret'],
          queryHash: '["user:42","realtime-secret"]',
          meta: { persist: false },
          state: { status: 'success', data: { signedUrl: 'https://secret' }, dataUpdatedAt: Date.now() },
        },
      ],
    },
  })

  const restoredA = await persister.restoreClient()
  assert.equal(restoredA?.clientState?.queries?.length, 1)
  assert.deepEqual(restoredA.clientState.queries[0].state.data, [{ id: 202, owner: 'A' }])

  activeScope = 'user:99'
  const restoredB = await persister.restoreClient()
  assert.equal(restoredB, undefined)

  // Degrade safely when localStorage only defines { getItem: () => null } and indexedDB is undefined
  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    writable: true,
    value: undefined,
  })
  setGlobalStorage({ getItem: () => null }, { getItem: () => null })
  const partialPersister = createAppPersister({ getScope: () => 'user:42' })
  await assert.doesNotReject(() =>
    partialPersister.persistClient({
      buster: CACHE_BUSTER,
      timestamp: Date.now(),
      clientState: { mutations: [], queries: [] },
    })
  )
  assert.equal(await partialPersister.restoreClient(), undefined)
  assert.doesNotThrow(() => saveSyncSnapshot(qcA, 'user:42'))
  assert.equal(hydrateSyncSnapshot(new QueryClient(), 'user:42'), false)

  // Degrade safely when storage throws QuotaExceededError
  const quotaStorage = {
    getItem: () => null,
    setItem() {
      const err = new Error('Storage full')
      err.name = 'QuotaExceededError'
      throw err
    },
    removeItem() {},
  }
  setGlobalStorage(quotaStorage, quotaStorage)
  const quotaPersister = createAppPersister({ getScope: () => 'user:42' })
  await assert.doesNotReject(() =>
    quotaPersister.persistClient({
      buster: CACHE_BUSTER,
      timestamp: Date.now(),
      clientState: {
        mutations: [],
        queries: [
          {
            queryKey: ['user:42', 'user-bookings'],
            queryHash: '["user:42","user-bookings"]',
            meta: { persist: true },
            state: { status: 'success', data: [{ id: 1 }], dataUpdatedAt: Date.now() },
          },
        ],
      },
    })
  )
  assert.doesNotThrow(() => saveSyncSnapshot(qcA, 'user:42', quotaStorage))
})

test('getInvalidationDomainsForMutation maps notifications and booking complete selectively', () => {
  const { getInvalidationDomainsForMutation } = queryInvalidation

  const notifDomains = getInvalidationDomainsForMutation('post', '/cms-chatbot/community/notifications/mark-read/')
  assert.deepEqual(notifDomains, ['notifications'])
  assert.equal(notifDomains.includes('user-bookings'), false)
  assert.equal(notifDomains.includes('vendor-dashboard'), false)

  const completeDomains = getInvalidationDomainsForMutation('POST', '/tours/my-bookings/1/complete/')
  for (const domain of ['user-bookings', 'vendor-bookings', 'vendor-dashboard', 'public-tours']) {
    assert.ok(completeDomains.includes(domain), `expected ${domain} in ${JSON.stringify(completeDomains)}`)
  }
  assert.equal(completeDomains.includes('notifications'), false)

  assert.deepEqual(getInvalidationDomainsForMutation('get', '/tours/my-bookings/1/complete/'), [])
})

test('AppQueryProvider with allowSyncHydrate=false does not synchronously pre-populate sessionStorage data before mount', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  local.setItem('user_info', JSON.stringify({ id: 42 }))
  setGlobalStorage(local, session)

  const seedClient = trackClient(new QueryClient())
  seedClient.setQueryData(['user:42', 'user-bookings'], [{ id: 777 }])
  queryPersister.saveSyncSnapshot(seedClient, 'user:42', session)

  const providerClientNoHydrate = trackClient(new QueryClient())
  let observedDuringFirstRender = 'unset'
  function Probe() {
    if (observedDuringFirstRender === 'unset') {
      observedDuringFirstRender = providerClientNoHydrate.getQueryData(['user:42', 'user-bookings'])
    }
    return React.createElement('div', null, 'probe')
  }

  let renderer
  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client: providerClientNoHydrate, allowSyncHydrate: false },
        React.createElement(Probe)
      )
    )
  })
  assert.equal(observedDuringFirstRender, undefined)
  act(() => {
    renderer.unmount()
  })

  // Contrast: allowSyncHydrate=true hydrates synchronously before first child render
  const providerClientHydrate = trackClient(new QueryClient())
  let observedHydrated = 'unset'
  function ProbeHydrated() {
    if (observedHydrated === 'unset') {
      observedHydrated = providerClientHydrate.getQueryData(['user:42', 'user-bookings'])
    }
    return React.createElement('div', null, 'probe')
  }

  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client: providerClientHydrate, allowSyncHydrate: true },
        React.createElement(ProbeHydrated)
      )
    )
  })
  assert.deepEqual(observedHydrated, [{ id: 777 }])
  act(() => {
    renderer.unmount()
  })
})

test('useAppQuery falls back to an isolated per-mount QueryClient outside AppQueryProvider', async () => {
  let calls = 0
  function Standalone() {
    const q = queryClientMod.useAppQuery({
      queryKey: ['anon', 'public-tours'],
      queryFn: async () => {
        calls += 1
        return { calls }
      },
    })
    return React.createElement('span', null, q.data ? String(q.data.calls) : 'loading')
  }

  let r1, r2
  await act(async () => {
    r1 = trackRenderer(TestRenderer.create(React.createElement(Standalone)))
  })
  await act(async () => {
    r2 = trackRenderer(TestRenderer.create(React.createElement(Standalone)))
  })

  assert.equal(calls, 2)
  assert.equal(r1.toJSON().children[0], '1')
  assert.equal(r2.toJSON().children[0], '2')

  act(() => {
    r1.unmount()
    r2.unmount()
  })
})

test('useSyncedQueryState keeps optimistic local edits and syncs on query data updates', async () => {
  const client = trackClient(new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  }))
  let version = 1
  let setExternalState

  function BookingsProbe() {
    const [items, setItems, query] = queryClientMod.useSyncedQueryState(
      {
        queryKey: ['user:42', 'user-bookings'],
        queryFn: async () => [{ id: version, title: `v${version}` }],
      },
      []
    )
    setExternalState = { setItems, refetch: query.refetch }
    return React.createElement('div', null, JSON.stringify(items))
  }

  let renderer
  await act(async () => {
    renderer = trackRenderer(TestRenderer.create(
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client, allowSyncHydrate: false },
        React.createElement(BookingsProbe)
      )
    ))
  })
  assert.equal(renderer.toJSON().children[0], JSON.stringify([{ id: 1, title: 'v1' }]))

  // Local optimistic edit is retained while query data has not changed
  act(() => {
    setExternalState.setItems([{ id: 1, title: 'optimistic' }])
  })
  assert.equal(renderer.toJSON().children[0], JSON.stringify([{ id: 1, title: 'optimistic' }]))

  // Background refetch syncs state to latest server data
  version = 2
  await act(async () => {
    await setExternalState.refetch()
  })
  assert.equal(renderer.toJSON().children[0], JSON.stringify([{ id: 2, title: 'v2' }]))

  act(() => {
    renderer.unmount()
  })
})

test('clearAuthSession and authService.logout clear tokens, api cache, appQueryClient, and L1 snapshots', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  local.setItem('access_token', 'tok-1234567890abcdef')
  local.setItem('refresh_token', 'ref-123')
  local.setItem('user_info', JSON.stringify({ id: 42 }))
  local.setItem('user_role', 'user')
  local.setItem('user_name', 'User 42')
  local.setItem('user_eco_stats', '{}')
  setGlobalStorage(local, session)

  queryClientMod.appQueryClient.setQueryData(['user:42', 'user-bookings'], [{ id: 1 }])
  queryPersister.saveSyncSnapshot(queryClientMod.appQueryClient, 'user:42', session)

  axiosMod.api.defaults.adapter = async (config) => ({
    status: 200,
    data: { ok: true },
    config,
    headers: {},
  })
  await axiosMod.api.get('/tours/my-bookings/')
  assert.deepEqual(axiosMod.peekApiCache('/tours/my-bookings/'), { ok: true })

  await axiosMod.clearAuthSession()
  assert.equal(local.getItem('access_token'), null)
  assert.equal(local.getItem('user_info'), null)
  assert.equal(axiosMod.peekApiCache('/tours/my-bookings/'), null)
  assert.equal(queryClientMod.appQueryClient.getQueryData(['user:42', 'user-bookings']), undefined)
  assert.equal(
    session.getItem(`sontra-rq-l1:${queryKeys.CACHE_BUSTER}:user:42`),
    null
  )

  // Verify authService.logout delegates to clearAuthSession
  local.setItem('access_token', 'tok-after')
  local.setItem('user_info', JSON.stringify({ id: 99 }))
  queryClientMod.appQueryClient.setQueryData(['user:99', 'user-profile'], { id: 99 })
  await authServiceMod.authService.logout()
  assert.equal(local.getItem('access_token'), null)
  assert.equal(queryClientMod.appQueryClient.getQueryData(['user:99', 'user-profile']), undefined)
})

test('axios mutation interceptor and realtimeBus helper invalidate only affected domains', async () => {
  const { appQueryClient } = queryClientMod
  const { invalidateForRealtimeEvent } = queryInvalidation

  appQueryClient.setQueryData(['user:42', 'notifications'], [{ id: 1 }])
  appQueryClient.setQueryData(['user:42', 'user-bookings'], [{ id: 2 }])
  appQueryClient.setQueryData(['user:42', 'vendor-dashboard'], { total: 5 })

  axiosMod.api.defaults.adapter = async (config) => ({
    status: 200,
    data: { ok: true },
    config,
    headers: {},
  })

  await axiosMod.api.post('/cms-chatbot/community/notifications/mark-read/', { ids: [1] })

  assert.equal(appQueryClient.getQueryState(['user:42', 'notifications'])?.isInvalidated, true)
  assert.equal(appQueryClient.getQueryState(['user:42', 'user-bookings'])?.isInvalidated, false)
  assert.equal(appQueryClient.getQueryState(['user:42', 'vendor-dashboard'])?.isInvalidated, false)

  await invalidateForRealtimeEvent(appQueryClient, 'ORDER_BOOKED')
  assert.equal(appQueryClient.getQueryState(['user:42', 'user-bookings'])?.isInvalidated, true)
  assert.equal(appQueryClient.getQueryState(['user:42', 'vendor-dashboard'])?.isInvalidated, true)
})

test('authService.loginWithEmail resets cache on user switch and keeps cache for same user', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  local.setItem('user_info', JSON.stringify({ id: 42 }))
  local.setItem('access_token', 'old-token')
  setGlobalStorage(local, session)

  queryClientMod.appQueryClient.setQueryData(['user:42', 'user-bookings'], [{ id: 10 }])

  let nextUser = { id: 42, email: 'a@example.com', role: 'user' }
  axiosMod.api.defaults.adapter = async (config) => ({
    status: 200,
    data: { access: 'new-token', refresh: 'new-refresh', user: nextUser },
    config,
    headers: {},
  })

  await authServiceMod.authService.loginWithEmail('a@example.com', 'pw')
  assert.deepEqual(queryClientMod.appQueryClient.getQueryData(['user:42', 'user-bookings']), [{ id: 10 }])

  nextUser = { id: 99, email: 'b@example.com', role: 'user' }
  await authServiceMod.authService.loginWithEmail('b@example.com', 'pw')
  assert.equal(queryClientMod.appQueryClient.getQueryData(['user:42', 'user-bookings']), undefined)
})

test('L1 snapshot preserves isInvalidated when an inactive query is invalidated under AppQueryProvider', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  local.setItem('user_info', JSON.stringify({ id: 42 }))
  setGlobalStorage(local, session)

  const client = trackClient(new QueryClient())
  await client.fetchQuery({
    queryKey: ['user:42', 'user-bookings'],
    queryFn: async () => [{ id: 1, status: 'pending' }],
    ...queryKeys.QUERY_TIERS.PORTAL,
  })

  let renderer
  await act(async () => {
    renderer = trackRenderer(TestRenderer.create(
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client, allowSyncHydrate: false },
        React.createElement('div', null, 'host')
      )
    ))
  })

  await client.invalidateQueries({ queryKey: ['user:42', 'user-bookings'] })
  await new Promise((r) => setTimeout(r, 320))

  const raw = session.getItem(`sontra-rq-l1:${queryKeys.CACHE_BUSTER}:user:42`)
  assert.ok(raw, 'expected L1 snapshot to be written after invalidation')
  const parsed = JSON.parse(raw)
  assert.equal(parsed.queries[0].state.isInvalidated, true)

  const reloaded = trackClient(new QueryClient())
  assert.equal(queryPersister.hydrateSyncSnapshot(reloaded, 'user:42', session), true)
  assert.equal(reloaded.getQueryState(['user:42', 'user-bookings'])?.isInvalidated, true)

  act(() => {
    renderer.unmount()
  })
})

test('L1 snapshot writer throttles instead of debouncing during a burst of query updates', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  const writeTimes = []
  const origSetItem = session.setItem.bind(session)
  session.setItem = (k, v) => {
    writeTimes.push(Date.now())
    return origSetItem(k, v)
  }
  local.setItem('user_info', JSON.stringify({ id: 42 }))
  setGlobalStorage(local, session)

  const client = trackClient(new QueryClient())
  let renderer
  await act(async () => {
    renderer = trackRenderer(TestRenderer.create(
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client, allowSyncHydrate: false },
        React.createElement('div', null, 'host')
      )
    ))
  })

  // Fire query successes every 90ms (continuous burst shorter than the 250ms window)
  const start = Date.now()
  for (let i = 1; i <= 4; i += 1) {
    await client.fetchQuery({
      queryKey: ['user:42', `burst-${i}`],
      queryFn: async () => ({ i }),
      ...queryKeys.QUERY_TIERS.PORTAL,
    })
    if (i < 4) await new Promise((r) => setTimeout(r, 90))
  }

  // At ~270ms elapsed, the last event was <10ms ago; a throttle must already have flushed once
  assert.ok(writeTimes.length >= 1, `expected throttled flush during burst, got ${writeTimes.length} writes after ${Date.now() - start}ms`)
  await new Promise((r) => setTimeout(r, 300))

  act(() => {
    renderer.unmount()
  })
})

test('resetAppQueryCache does not leave a stray snapshot timer after clearing a non-empty cache', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  let writesAfterReset = 0
  let removesAfterReset = 0
  let resetDone = false
  const origSetItem = session.setItem.bind(session)
  const origRemoveItem = session.removeItem.bind(session)
  session.setItem = (k, v) => {
    if (resetDone) writesAfterReset += 1
    return origSetItem(k, v)
  }
  session.removeItem = (k) => {
    if (resetDone) removesAfterReset += 1
    return origRemoveItem(k)
  }
  local.setItem('user_info', JSON.stringify({ id: 42 }))
  setGlobalStorage(local, session)

  const { appQueryClient } = queryClientMod
  let renderer
  await act(async () => {
    renderer = trackRenderer(TestRenderer.create(
      React.createElement(
        queryClientMod.AppQueryProvider,
        { client: appQueryClient, allowSyncHydrate: false },
        React.createElement('div', null, 'host')
      )
    ))
  })

  appQueryClient.setQueryData(['user:42', 'user-bookings'], [{ id: 1 }])
  await queryClientMod.resetAppQueryCache()
  resetDone = true

  await new Promise((r) => setTimeout(r, 320))
  assert.equal(writesAfterReset, 0)
  assert.equal(removesAfterReset, 0)
  assert.equal(session.getItem(`sontra-rq-l1:${queryKeys.CACHE_BUSTER}:user:42`), null)

  act(() => {
    renderer.unmount()
  })
})
