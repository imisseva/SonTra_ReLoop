import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createServer } from 'vite'

let server
let MarkdownText

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/markdown-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ default: MarkdownText } = await server.ssrLoadModule(
    '/src/features/dashboard/components/MarkdownText.jsx'
  ))
})

after(async () => {
  await server?.close()
})

function render(text) {
  let renderer
  act(() => {
    renderer = TestRenderer.create(React.createElement(MarkdownText, { text }))
  })
  return renderer
}

test('renders markdown bold instead of literal asterisks', () => {
  const renderer = render('Tour **abb** là lựa chọn nhẹ nhất.')
  const strong = renderer.root.findAllByType('strong')

  assert.equal(strong.length, 1)
  assert.equal(strong[0].children.join(''), 'abb')
  assert.ok(!JSON.stringify(renderer.toJSON()).includes('**'))

  act(() => renderer.unmount())
})

test('renders unordered and ordered lists as list elements', () => {
  const renderer = render('- Một\n- Hai\n\n1. Ba\n2. Bốn')

  assert.equal(renderer.root.findAllByType('ul').length, 1)
  assert.equal(renderer.root.findAllByType('ol').length, 1)
  assert.equal(renderer.root.findAllByType('li').length, 4)

  act(() => renderer.unmount())
})

test('keeps newlines as line breaks inside a paragraph', () => {
  const renderer = render('Dòng một\nDòng hai')

  assert.equal(renderer.root.findAllByType('br').length, 1)

  act(() => renderer.unmount())
})

test('does not render unsafe javascript links', () => {
  const renderer = render('[Bấm vào đây](javascript:alert(1))')

  assert.equal(renderer.root.findAllByType('a').length, 0)
  assert.ok(JSON.stringify(renderer.toJSON()).includes('javascript:alert(1)'))

  act(() => renderer.unmount())
})