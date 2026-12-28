import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

let server
let guideScheduleUtils
let VendorGuidesPanel
let GuideSchedulePage
let VendorExperiencesPage
let api
let originalAdapter
let renderer

const originalStorage = globalThis.localStorage
const originalWindow = globalThis.window
const originalDocument = globalThis.document

const textOf = (node) => {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node.children) return node.children.map(textOf).join('')
  return ''
}

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/guide-schedule-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'isolate-maps-and-sidebar-in-guide-tests',
        enforce: 'pre',
        resolveId(source) {
          if (/\/(RouteMapPicker|RouteMapPreview|VendorSidebar)(\.jsx)?$/.test(source)) {
            return '\0guide-test-component'
          }
          if (source.endsWith('/lib/realtimeBus')) return '\0guide-test-realtime'
        },
        load(id) {
          if (id === '\0guide-test-component') return 'export default function Component() { return null }'
          if (id === '\0guide-test-realtime') return 'export const realtimeBus = { emit() {}, subscribe() { return () => {} } }'
        },
      },
    ],
  })

  guideScheduleUtils = await server.ssrLoadModule('/src/utils/guideSchedule.js')
  ;({ default: VendorGuidesPanel } = await server.ssrLoadModule('/src/features/vendor/components/VendorGuidesPanel.jsx'))
  ;({ default: GuideSchedulePage } = await server.ssrLoadModule('/src/features/guide/GuideSchedulePage.jsx'))
  ;({ default: VendorExperiencesPage } = await server.ssrLoadModule('/src/features/vendor/pages/VendorExperiencesPage.jsx'))
  ;({ api } = await server.ssrLoadModule('/src/lib/axios.js'))
  originalAdapter = api.defaults.adapter
})

beforeEach(() => {
  const storage = new Map([
    ['access_token', 'test-token'],
    ['user_name', 'Nguyễn Văn Hùng'],
    ['user_role', 'vendor_admin'],
  ])
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  }
  globalThis.window = {
    setTimeout: () => 1,
    setInterval: () => 1,
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.document = {
    addEventListener() {},
    removeEventListener() {},
  }
})

afterEach(() => {
  act(() => renderer?.unmount())
  renderer = null
  api.defaults.adapter = originalAdapter
  globalThis.localStorage = originalStorage
  globalThis.window = originalWindow
  globalThis.document = originalDocument
})

after(async () => {
  await server?.close()
})

test('guideSchedule helper detects overlapping slots and allows non-overlapping slots on the same day', () => {
  const { buildGuideSelectOptions, findGuideConflict } = guideScheduleUtils
  const guides = [
    { id: 1, name: 'Nguyễn Văn Hùng' },
    { id: 2, name: 'Trần Thị Mai' },
  ]
  const schedules = [
    {
      id: 101,
      tour_id: 10,
      tour_title: 'Tour Sáng Tiên Sa',
      guide_id: 1,
      departure_date: '2026-12-30',
      time_slot: '06:00 - 10:30',
      status: 'open',
    },
    {
      id: 102,
      tour_id: 11,
      tour_title: 'Tour Đã Hủy',
      guide_id: 2,
      departure_date: '2026-12-30',
      time_slot: '06:00 - 10:30',
      status: 'cancelled',
    },
  ]

  // Overlapping morning slot: guide 1 is busy/disabled, guide 2 (cancelled) is free
  const morningConflict = findGuideConflict(schedules, {
    guideId: 1,
    departureDate: '2026-12-30',
    timeSlot: '07:30 - 11:30',
  })
  assert.equal(morningConflict?.id, 101)

  const morningOptions = buildGuideSelectOptions(guides, schedules, {
    departureDate: '2026-12-30',
    timeSlot: '07:30 - 11:30',
  })
  const opt1 = morningOptions.find((o) => o.value === '1')
  const opt2 = morningOptions.find((o) => o.value === '2')
  assert.equal(opt1.disabled, true)
  assert.match(opt1.label, /Bận 06:00–10:30/)
  assert.equal(opt2.disabled, false)

  // Non-overlapping afternoon slot on the SAME day: guide 1 IS selectable!
  const afternoonOptions = buildGuideSelectOptions(guides, schedules, {
    departureDate: '2026-12-30',
    timeSlot: '13:30 - 17:30',
  })
  const afternoonOpt1 = afternoonOptions.find((o) => o.value === '1')
  assert.equal(afternoonOpt1.disabled, false)
  assert.match(afternoonOpt1.label, /Rảnh giờ này/)
  assert.match(afternoonOpt1.hint, /06:00–10:30/)

  // Exclude self when editing the same schedule
  const selfOptions = buildGuideSelectOptions(guides, schedules, {
    departureDate: '2026-12-30',
    timeSlot: '06:00 - 10:30',
    excludeScheduleId: 101,
  })
  assert.equal(selfOptions.find((o) => o.value === '1').disabled, false)
})

test('VendorGuidesPanel renders guide schedules board and per-slot availability on selected date', async () => {
  api.defaults.adapter = async (config) => {
    if (config.url === '/vendors/guides/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: [
            { id: 1, name: 'Nguyễn Văn Hùng', email: 'hung@sontra.vn', phone: '0905111222', status: 'active' },
          ],
        },
        config,
        headers: {},
      }
    }
    if (config.url === '/vendors/guides/schedules/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: {
            guides: [{ id: 1, name: 'Nguyễn Văn Hùng', email: 'hung@sontra.vn', status: 'active' }],
            schedules: [
              {
                id: 50,
                tour_id: 6,
                tour_title: 'Tiên Sa Bình Minh',
                guide_id: 1,
                guide_name: 'Nguyễn Văn Hùng',
                departure_date: '2026-12-30',
                formatted_date: '30/12/2026',
                start_time: '06:00',
                end_time: '10:30',
                time_slot: '06:00 - 10:30',
                booked_count: 5,
                max_capacity: 15,
                status: 'open',
              },
            ],
          },
        },
        config,
        headers: {},
      }
    }
    throw new Error('Unexpected request: ' + config.url)
  }

  await act(async () => {
    renderer = TestRenderer.create(React.createElement(VendorGuidesPanel))
    await new Promise((r) => setTimeout(r, 30))
  })

  const fullText = textOf(renderer.root)
  assert.match(fullText, /Lịch phân công & khung giờ trống của hướng dẫn viên/)
  assert.match(fullText, /Tiên Sa Bình Minh/)
  assert.match(fullText, /06:00 - 10:30/)

  const dateInput = renderer.root.findByProps({ 'aria-label': 'Lọc lịch HDV theo ngày' })
  await act(async () => {
    dateInput.props.onChange({ target: { value: '2026-12-30' } })
  })

  const filteredText = textOf(renderer.root)
  assert.match(filteredText, /06:00–10:30: Bận/)
  assert.match(filteredText, /13:30–17:30: Trống/)
})

test('VendorExperiencesPage disables busy guide for overlapping slot and keeps non-overlapping slot selectable', async () => {
  const tourA = {
    id: 10,
    title: 'Tour Sáng',
    price: 450000,
    status: 'published',
    route: {},
    schedules: [
      {
        id: 201,
        tour_id: 10,
        departure_date: '2026-12-30',
        formatted_date: '30/12/2026',
        time_slot: '06:00 - 10:30',
        start_time: '06:00:00',
        end_time: '10:30:00',
        booked_count: 2,
        max_capacity: 15,
        guide_id: 1,
        guide_name: 'Nguyễn Văn Hùng',
        status: 'open',
      },
    ],
  }
  const tourB = {
    id: 11,
    title: 'Tour Bàn Cờ',
    price: 500000,
    status: 'published',
    route: {},
    schedules: [
      {
        id: 202,
        tour_id: 11,
        departure_date: '2026-12-30',
        formatted_date: '30/12/2026',
        time_slot: '07:30 - 11:30',
        start_time: '07:30:00',
        end_time: '11:30:00',
        booked_count: 1,
        max_capacity: 15,
        guide_id: null,
        guide_name: '',
        status: 'open',
      },
      {
        id: 203,
        tour_id: 11,
        departure_date: '2026-12-30',
        formatted_date: '30/12/2026',
        time_slot: '13:30 - 17:30',
        start_time: '13:30:00',
        end_time: '17:30:00',
        booked_count: 0,
        max_capacity: 15,
        guide_id: null,
        guide_name: '',
        status: 'open',
      },
    ],
  }

  api.defaults.adapter = async (config) => {
    if (config.url === '/vendors/tours/') {
      return { status: 200, data: { status: 'success', data: [tourA, tourB] }, config, headers: {} }
    }
    if (config.url === '/vendors/guides/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: [
            { id: 1, name: 'Nguyễn Văn Hùng', status: 'active' },
            { id: 2, name: 'Trần Thị Mai', status: 'active' },
          ],
        },
        config,
        headers: {},
      }
    }
    if (config.url === '/vendors/guides/schedules/') {
      return {
        status: 200,
        data: { status: 'success', data: { guides: [], schedules: [] } },
        config,
        headers: {},
      }
    }
    throw new Error('Unexpected request: ' + config.url)
  }

  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(MemoryRouter, null, React.createElement(VendorExperiencesPage))
    )
    await new Promise((r) => setTimeout(r, 30))
  })

  // Open detail modal for Tour B (second tour card)
  const manageBtns = renderer.root.findAllByType('button').filter((b) =>
    textOf(b).includes('Quản lý chuyến')
  )
  assert.equal(manageBtns.length, 2, 'Expected Quản lý chuyến button on each tour card')
  await act(async () => {
    manageBtns[1].props.onClick()
    await new Promise((r) => setTimeout(r, 20))
  })

  // In the detail modal, check the two rows (07:30-11:30 overlaps, 13:30-17:30 does not)
  const selects = renderer.root.findAll((n) => n.type?.name === 'SaasSelect')
  const rowSelects = selects.filter((s) =>
    Array.isArray(s.props.options) && s.props.options.some((o) => o.value === '1')
  )
  assert.equal(rowSelects.length, 2)
  const morningOpt1 = rowSelects[0].props.options.find((o) => o.value === '1')
  const afternoonOpt1 = rowSelects[1].props.options.find((o) => o.value === '1')
  assert.equal(morningOpt1.disabled, true)
  assert.equal(afternoonOpt1.disabled, false)
})

test('GuideSchedulePage renders assigned schedules for guides with status tabs', async () => {
  api.defaults.adapter = async (config) => {
    if (config.url === '/tours/guide/schedules/') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: [
            {
              id: 301,
              tour_id: 6,
              tour_title: 'Tiên Sa Sáng',
              vendor_name: 'Sơn Trà Eco',
              departure_date: '2026-12-30',
              time_slot: '06:00 - 10:30',
              first_location: 'Cổng Tiên Sa',
              booked_count: 4,
              max_capacity: 15,
              status: 'open',
            },
            {
              id: 302,
              tour_id: 7,
              tour_title: 'Bãi Bắc Đã Xong',
              vendor_name: 'Sơn Trà Eco',
              departure_date: '2026-12-20',
              time_slot: '13:30 - 17:30',
              booked_count: 8,
              max_capacity: 12,
              status: 'completed',
            },
          ],
        },
        config,
        headers: {},
      }
    }
    throw new Error('Unexpected request: ' + config.url)
  }

  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(MemoryRouter, null, React.createElement(GuideSchedulePage))
    )
    await new Promise((r) => setTimeout(r, 30))
  })

  // Default tab is Sắp đi -> shows 301, hides 302
  assert.match(textOf(renderer.root), /Tiên Sa Sáng/)
  assert.doesNotMatch(textOf(renderer.root), /Bãi Bắc Đã Xong/)

  // Switch to Lịch sử tab -> shows 302
  const historyTab = renderer.root.findAllByType('button').find((b) => textOf(b).includes('Lịch sử'))
  await act(async () => {
    historyTab.props.onClick()
  })
  assert.match(textOf(renderer.root), /Bãi Bắc Đã Xong/)
})
