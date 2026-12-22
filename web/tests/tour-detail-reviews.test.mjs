import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createServer } from 'vite'

let server, PublicTourDetailPage, api, originalApiGet, renderer

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/tour-detail-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ default: PublicTourDetailPage } = await server.ssrLoadModule('/src/features/trekking/pages/PublicTourDetailPage.jsx'))
  ;({ api } = await server.ssrLoadModule('/src/lib/axios.js'))
  originalApiGet = api.get
})

beforeEach(() => {
  globalThis.window = { scrollTo() {} }
  globalThis.document = {
    head: { querySelector: () => null, querySelectorAll: () => [], appendChild() {} },
    createElement: () => ({ setAttribute() {}, remove() {} }),
    querySelectorAll: () => [],
  }
})

afterEach(() => {
  act(() => renderer?.unmount())
  renderer = null
  api.get = originalApiGet
})

after(async () => {
  await server?.close()
})

async function renderSlug(slug) {
  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(
        MemoryRouter,
        {
          initialEntries: [`/tour/${slug}`],
          future: { v7_startTransition: true, v7_relativeSplatPath: true },
        },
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
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

test('PublicTourDetailPage uses embedded recent_reviews without extra reviews request', async () => {
  const calls = []
  api.get = async (url) => {
    calls.push(url)
    if (url.startsWith('/tours/slug/')) {
      return {
        data: {
          status: 'success',
          data: {
            id: 33,
            slug: 'trekking-dinh-ban-co',
            title: 'Trekking Đỉnh Bàn Cờ',
            price: 450000,
            schedules: [],
            recent_reviews: [
              {
                id: 901,
                customer_name: 'Minh T.',
                rating: 5,
                comment: 'Cung đường đẹp và sạch sẽ',
                created_at: '20/12/2026',
              },
            ],
          },
        },
      }
    }
    return { data: { status: 'success', data: { results: [] } } }
  }

  await renderSlug('trekking-dinh-ban-co')
  const text = JSON.stringify(renderer.toJSON())
  assert.ok(text.includes('Minh T.'))
  assert.ok(text.includes('Cung đường đẹp và sạch sẽ'))
  assert.deepEqual(calls, ['/tours/slug/trekking-dinh-ban-co/'])
})

test('PublicTourDetailPage falls back to /tours/:id/reviews/ when recent_reviews is absent', async () => {
  const calls = []
  api.get = async (url) => {
    calls.push(url)
    if (url.startsWith('/tours/slug/')) {
      return {
        data: {
          status: 'success',
          data: {
            id: 33,
            slug: 'trekking-dinh-ban-co',
            title: 'Trekking Đỉnh Bàn Cờ',
            price: 450000,
            schedules: [],
          },
        },
      }
    }
    return {
      data: {
        status: 'success',
        data: {
          results: [
            {
              id: 902,
              customer_name: 'Lan A.',
              rating: 4,
              comment: 'HDV nhiệt tình',
              created_at: '19/12/2026',
            },
          ],
        },
      },
    }
  }

  await renderSlug('trekking-dinh-ban-co')
  const text = JSON.stringify(renderer.toJSON())
  assert.ok(text.includes('Lan A.'))
  assert.deepEqual(calls, ['/tours/slug/trekking-dinh-ban-co/', '/tours/33/reviews/'])
})
