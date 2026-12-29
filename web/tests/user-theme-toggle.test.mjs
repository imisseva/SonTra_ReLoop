import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createServer } from 'vite'

let server
let ThemeSlideToggle
let readStoredUserTheme
let persistUserTheme
let useUserTheme
let USER_THEME_STORAGE_KEY

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/user-theme-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  ;({ default: ThemeSlideToggle } = await server.ssrLoadModule(
    '/src/components/ui/ThemeSlideToggle.jsx'
  ))
  ;({
    readStoredUserTheme,
    persistUserTheme,
    useUserTheme,
    USER_THEME_STORAGE_KEY,
  } = await server.ssrLoadModule('/src/hooks/useUserTheme.js'))
})

after(async () => {
  await server?.close()
})

test('readStoredUserTheme defaults to light and reads persisted dark/light values', () => {
  const prevWindow = globalThis.window
  const store = new Map()
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
  }

  try {
    assert.equal(readStoredUserTheme(), 'light')
    persistUserTheme('dark')
    assert.equal(store.get(USER_THEME_STORAGE_KEY), 'dark')
    assert.equal(readStoredUserTheme(), 'dark')

    persistUserTheme('light')
    assert.equal(readStoredUserTheme(), 'light')

    store.set(USER_THEME_STORAGE_KEY, 'unexpected')
    assert.equal(readStoredUserTheme(), 'light')
  } finally {
    globalThis.window = prevWindow
  }
})

test('ThemeSlideToggle renders accessible sliding switch and toggles state', () => {
  function Harness() {
    const { theme, isDark, toggleTheme } = useUserTheme()
    return React.createElement(
      'div',
      { 'data-theme': theme },
      React.createElement(ThemeSlideToggle, { isDark, onToggle: toggleTheme })
    )
  }

  let renderer
  act(() => {
    renderer = TestRenderer.create(React.createElement(Harness))
  })

  const btn = renderer.root.findByType('button')
  assert.equal(btn.props.role, 'switch')
  assert.equal(btn.props['aria-checked'], false)
  assert.equal(btn.props.className.includes('is-dark'), false)

  act(() => {
    btn.props.onClick()
  })

  const updatedBtn = renderer.root.findByType('button')
  const wrapper = renderer.root.findByType('div')
  assert.equal(updatedBtn.props['aria-checked'], true)
  assert.equal(updatedBtn.props.className.includes('is-dark'), true)
  assert.equal(wrapper.props['data-theme'], 'dark')

  act(() => renderer.unmount())
})

test('useUserTheme safely ignores incomplete mocked document without documentElement', () => {
  const prevDocument = globalThis.document
  globalThis.document = {}
  try {
    function SafeHarness() {
      const { theme } = useUserTheme()
      return React.createElement('span', { 'data-theme': theme })
    }
    let renderer
    act(() => {
      renderer = TestRenderer.create(React.createElement(SafeHarness))
    })
    assert.equal(renderer.root.findByType('span').props['data-theme'], 'light')
    act(() => renderer.unmount())
  } finally {
    globalThis.document = prevDocument
  }
})
