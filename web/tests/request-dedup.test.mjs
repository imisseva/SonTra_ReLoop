import assert from 'node:assert/strict'
import { after, afterEach, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import { createServer } from 'vite'

let server, api, peekApiCache, clearApiCache, flashSaleService, invalidateActiveSessionCache, getSonTraWeather, originalAdapter
const originalFetch = globalThis.fetch

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/request-dedup-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ api, peekApiCache, clearApiCache } = await server.ssrLoadModule('/src/lib/axios.js'))
  ;({ default: flashSaleService, invalidateActiveSessionCache } = await server.ssrLoadModule('/src/services/flashSaleService.js'))
  ;({ getSonTraWeather } = await server.ssrLoadModule('/src/services/weatherService.js'))
  originalAdapter = api.defaults.adapter
})

afterEach(() => {
  api.defaults.adapter = originalAdapter
  globalThis.fetch = originalFetch
  clearApiCache()
  invalidateActiveSessionCache()
})

after(async () => {
  await server?.close()
})

test('api.get deduplicates concurrent in-flight requests and releases after completion', async () => {
  let hits = 0
  api.defaults.adapter = async (config) => {
    hits += 1
    await new Promise((r) => setTimeout(r, 15))
    return { status: 200, data: { ok: true, hits }, config, headers: {} }
  }

  const [a, b] = await Promise.all([
    api.get('/tours/', { params: { page: 1 } }),
    api.get('/tours/', { params: { page: 1 } }),
  ])
  assert.equal(hits, 1)
  assert.equal(a.data.hits, 1)
  assert.equal(b.data.hits, 1)

  const c = await api.get('/tours/', { params: { page: 1 } })
  assert.equal(hits, 2)
  assert.equal(c.data.hits, 2)
})

test('flashSaleService.getActiveSession caches briefly and invalidates on mutation', async () => {
  let hits = 0
  api.defaults.adapter = async (config) => {
    hits += 1
    return { status: 200, data: { data: { has_session: true, hits } }, config, headers: {} }
  }

  const [s1, s2] = await Promise.all([
    flashSaleService.getActiveSession(),
    flashSaleService.getActiveSession(),
  ])
  assert.equal(hits, 1)
  assert.equal(s1.hits, 1)
  assert.equal(s2.hits, 1)

  const s3 = await flashSaleService.getActiveSession()
  assert.equal(hits, 1)
  assert.equal(s3.hits, 1)

  invalidateActiveSessionCache()
  const s4 = await flashSaleService.getActiveSession()
  assert.equal(hits, 2)
  assert.equal(s4.hits, 2)
})

test('weatherService.getSonTraWeather caches responses within TTL', async () => {
  let fetchCount = 0
  globalThis.fetch = async () => {
    fetchCount += 1
    return {
      ok: true,
      json: async () => ({
        current: { temperature_2m: 27.4, relative_humidity_2m: 78, wind_speed_10m: 12, weather_code: 1 },
      }),
    }
  }

  const [w1, w2] = await Promise.all([getSonTraWeather(), getSonTraWeather()])
  assert.equal(fetchCount, 1)
  assert.equal(w1.temperature, 27)
  assert.equal(w2.temperature, 27)
})

test('peekApiCache stores GET responses and invalidates on mutations', async () => {
  api.defaults.adapter = async (config) => {
    if (config.method === 'post') {
      return { status: 201, data: { status: 'success' }, config, headers: {} }
    }
    return { status: 200, data: { status: 'success', data: [{ id: 1 }] }, config, headers: {} }
  }

  assert.equal(peekApiCache('/tours/my-bookings/'), null)
  await api.get('/tours/my-bookings/')
  assert.deepEqual(peekApiCache('/tours/my-bookings/'), { status: 'success', data: [{ id: 1 }] })

  await api.post('/tours/my-bookings/1/complete/')
  assert.equal(peekApiCache('/tours/my-bookings/'), null)
})
