import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import { createServer } from 'vite'

let server, hasDetailedPolyline, routeMapLayers
const origWindow = globalThis.window
const origDocument = globalThis.document

before(async () => {
  globalThis.window = { screen: {}, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} }
  globalThis.document = {
    documentElement: { style: {} },
    createElement: () => ({ style: {}, getContext: () => null }),
    getElementsByTagName: () => [],
  }

  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/route-map-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ hasDetailedPolyline } = await server.ssrLoadModule('/src/components/common/RouteMapPreview.jsx'))
  ;({ routeMapLayers } = await server.ssrLoadModule('/src/components/common/routeMapLayers.js'))
})

after(async () => {
  await server?.close()
  globalThis.window = origWindow
  globalThis.document = origDocument
})

test('hasDetailedPolyline returns false when coordinates only match raw checkpoints', () => {
  const checkpoints = [
    { lat: 16.10, lng: 108.26 },
    { lat: 16.11, lng: 108.265 },
    { lat: 16.12, lng: 108.27 },
    { lat: 16.115, lng: 108.28 },
  ]
  const rawCoords = checkpoints.map((cp) => [cp.lat, cp.lng])
  assert.equal(hasDetailedPolyline(rawCoords, checkpoints), false)
  assert.equal(hasDetailedPolyline([], checkpoints), false)
  assert.equal(hasDetailedPolyline([[16.1, 108.26], [16.12, 108.27]], checkpoints), false)
})

test('hasDetailedPolyline returns true when coordinates include intermediate routed points', () => {
  const checkpoints = [
    { lat: 16.10, lng: 108.26 },
    { lat: 16.11, lng: 108.265 },
    { lat: 16.12, lng: 108.27 },
    { lat: 16.115, lng: 108.28 },
  ]
  const detailedCoords = [
    [16.10, 108.26],
    [16.103, 108.261],
    [16.106, 108.263],
    [16.11, 108.265],
    [16.12, 108.27],
    [16.115, 108.28],
  ]
  assert.equal(hasDetailedPolyline(detailedCoords, checkpoints), true)
})

test('the street map uses OpenStreetMap tiles and attribution', () => {
  assert.equal(routeMapLayers.roadmap.url, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png')
  assert.match(routeMapLayers.roadmap.attribution, /openstreetmap\.org\/copyright/)
  assert.equal(routeMapLayers.roadmap.maxNativeZoom, 19)
})
