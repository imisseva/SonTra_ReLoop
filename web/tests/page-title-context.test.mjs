import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createServer } from 'vite'

let server
let PageTitleProvider
let PageHeader
let usePageTitleValue

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/page-title-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ PageTitleProvider, usePageTitleValue } = await server.ssrLoadModule(
    '/src/context/PageTitleContext.jsx'
  ))
  ;({ PageHeader } = await server.ssrLoadModule('/src/components/ui/SaasPrimitives.jsx'))
})

after(async () => {
  await server?.close()
})

function Probe() {
  const context = usePageTitleValue() || {}
  return React.createElement('span', { id: 'page-title-probe' }, context.pageTitle || '')
}

test('layout provider receives the page title and the header no longer renders h1', () => {
  let renderer
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(
        PageTitleProvider,
        null,
        React.createElement(PageHeader, {
          title: 'Don dat cua toi',
          subtitle: 'Theo doi trang thai thanh toan',
          actions: React.createElement('button', null, 'Loc'),
        }),
        React.createElement(Probe)
      )
    )
  })

  assert.equal(renderer.root.findByProps({ id: 'page-title-probe' }).children.join(''), 'Don dat cua toi')
  assert.equal(renderer.root.findAllByType('h1').length, 0)
  assert.ok(renderer.root.findAllByType('button').length > 0)

  act(() => renderer.unmount())
})

test('page header keeps its h1 fallback when rendered outside a layout provider', () => {
  let renderer
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(PageHeader, {
        title: 'Don dat cua toi',
        subtitle: 'Theo doi trang thai thanh toan',
      })
    )
  })

  const heading = renderer.root.findByType('h1')
  assert.equal(heading.children.join(''), 'Don dat cua toi')

  act(() => renderer.unmount())
})