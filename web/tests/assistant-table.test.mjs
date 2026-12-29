import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createServer } from 'vite'

let server
let AssistantParts

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/assistant-table-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ default: AssistantParts } = await server.ssrLoadModule(
    '/src/features/dashboard/components/AssistantParts.jsx'
  ))
})

after(async () => {
  await server?.close()
})

test('renders AI table part with title, headers and formatted numeric cells', () => {
  let renderer
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(AssistantParts, {
        parts: [
          { type: 'text', text: 'Doanh thu theo đối tác:' },
          {
            type: 'table',
            table: {
              title: 'Đóng góp của đối tác',
              description: 'Đơn vị: VND',
              columns: [
                { key: 'name', label: 'Đối tác', type: 'string', unit: '' },
                { key: 'revenue', label: 'Doanh thu', type: 'number', unit: 'VND' },
                { key: 'pct', label: 'Tỷ trọng', type: 'number', unit: '%' },
              ],
              rows: [{ name: 'Vendor X', revenue: 1713500, pct: 80.5 }],
            },
          },
        ],
      })
    )
  })

  const title = renderer.root.findAllByType('figcaption')
  assert.equal(title.length, 1)
  assert.equal(title[0].children.join(''), 'Đóng góp của đối tác')

  const headers = renderer.root.findAllByType('th')
  assert.deepEqual(
    headers.map((header) => header.children.join('')),
    ['Đối tác', 'Doanh thu', 'Tỷ trọng']
  )

  const cells = renderer.root.findAllByType('td')
  assert.deepEqual(
    cells.map((cell) => cell.children.join('')),
    ['Vendor X', '1.713.500 đ', '80,5%']
  )
  assert.ok(cells[1].props.className.includes('is-number'))

  act(() => renderer.unmount())
})

test('drops empty table parts without crashing the bubble', () => {
  let renderer
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(AssistantParts, {
        parts: [{ type: 'table', table: { title: 'Rỗng', rows: [], columns: [] } }],
        fallback: 'Nội dung thay thế',
      })
    )
  })

  assert.equal(renderer.root.findAllByType('table').length, 0)
  assert.ok(JSON.stringify(renderer.toJSON()).includes('Nội dung thay thế'))

  act(() => renderer.unmount())
})
