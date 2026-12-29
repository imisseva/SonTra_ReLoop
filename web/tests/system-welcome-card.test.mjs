import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer as createHttpServer } from 'node:http'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createServer } from 'vite'

let server
let SystemWelcomeCard
let isSystemWelcomeMessage
let parseSystemWelcomeContent

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    cacheDir: 'node_modules/.cache/system-welcome-tests',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  })
  const mod = await server.ssrLoadModule(
    '/src/features/dashboard/components/SystemWelcomeCard.jsx'
  )
  SystemWelcomeCard = mod.default
  isSystemWelcomeMessage = mod.isSystemWelcomeMessage
  parseSystemWelcomeContent = mod.parseSystemWelcomeContent
})

after(async () => {
  await server?.close()
})

function render(message) {
  let renderer
  act(() => {
    renderer = TestRenderer.create(React.createElement(SystemWelcomeCard, { message }))
  })
  return renderer
}

test('isSystemWelcomeMessage detects system welcome variants and ignores normal text', () => {
  assert.equal(isSystemWelcomeMessage({ message_type: 'system_message' }), true)
  assert.equal(isSystemWelcomeMessage({ sender_type: 'system' }), true)
  assert.equal(isSystemWelcomeMessage({ sender_role: 'system' }), true)
  assert.equal(isSystemWelcomeMessage({ is_departure_notice: true }), true)
  assert.equal(
    isSystemWelcomeMessage({ message_type: 'text', sender_role: 'customer', is_departure_notice: false }),
    false
  )
  assert.equal(isSystemWelcomeMessage(null), false)
})

test('renders hero booking code, departure spotlight, 5 structured cards, timeline, guide contacts, and footer', () => {
  const content = [
    '1. Thông tin đơn đặt tour',
    '• Hành trình: Cung Đỉnh Bàn Cờ',
    '• Mã đặt chỗ / lịch: ORD-001',
    '• Độ khó: Trung bình',
    '• Quy mô đoàn: 4/15 khách',
    '• Ghi chú: Mang áo khoác nhẹ',
    '',
    '2. Ngày và giờ khởi hành',
    '• Khởi hành lúc 07:30 ngày 30/12/2026 (giờ Việt Nam) · Dự kiến kết thúc lúc 11:30.',
    '• Thời lượng dự kiến: 4 giờ',
    '',
    '3. Điểm tập trung',
    '• Bãi Đá Đen',
    '• Di chuyển: Xe trung chuyển',
    '',
    '4. Lịch trình chi tiết',
    '• Cự ly 5.5 km · Độ cao tăng 320 m',
    '• Trạm 1: Bãi Đá Đen',
    '• Trạm 2: Cây Đa Ngàn Năm',
    '• ... và 2 điểm dừng tiếp theo trên bản đồ lộ trình.',
    '',
    '5. Thông tin hướng dẫn viên',
    '• Họ tên: Hướng dẫn viên An',
    '• Số điện thoại: 0905111222',
    '• Email: hdv.an@sontra.vn',
    '• Số thẻ HDV: HDV-4301',
    '• Ngôn ngữ: Việt, Anh',
    '• Kinh nghiệm: 4 năm',
    '• Đánh giá: 4.9/5 (12 đánh giá)',
    '• Đơn vị phụ trách: Sơn Trà Eco',
  ].join('\n')

  const renderer = render({
    id: 'system-1',
    message_type: 'system_message',
    sender_type: 'system',
    system_label: 'Thông báo tự động từ hệ thống',
    content,
    created_at: '2026-12-29T10:15:00Z',
    time_formatted: '17:15',
  })

  const json = JSON.stringify(renderer.toJSON())
  assert.ok(json.includes('SONTRARELOOP'))
  assert.ok(json.includes('Thông báo tự động'))
  assert.ok(json.includes('Thông báo tự động từ hệ thống'))
  assert.ok(json.includes('ORD-001'))
  assert.ok(json.includes('07:30 – 11:30'))
  assert.ok(json.includes('30/12/2026'))
  assert.ok(json.includes('giờ Việt Nam'))
  assert.ok(json.includes('Mang áo khoác nhẹ'))
  assert.ok(json.includes('Xe trung chuyển'))
  assert.ok(json.includes('Cự ly 5.5 km'))
  assert.ok(json.includes('Độ cao tăng 320 m'))
  assert.ok(json.includes('Hướng dẫn viên An'))
  assert.ok(json.includes('4.9/5 (12 đánh giá)'))
  assert.ok(json.includes('Việt, Anh'))
  assert.ok(json.includes('HDV-4301'))
  assert.ok(json.includes('Sơn Trà Eco'))

  // 5 structured cards (booking, schedule, meeting, itinerary, guide)
  const sections = renderer.root.findAll(
    (node) => node.type === 'section' && String(node.props.className || '').includes('tc-sys-section')
  )
  assert.equal(sections.length, 5)

  // Timeline: 2 checkpoints + 1 overflow (+2) item
  const timelineItems = renderer.root.findAll(
    (node) => node.type === 'li' && String(node.props.className || '').includes('tc-sys-timeline-item')
  )
  assert.equal(timelineItems.length, 3)

  // Clickable guide phone & email links
  const links = renderer.root.findAllByType('a')
  assert.ok(links.some((a) => a.props.href === 'tel:0905111222'))
  assert.ok(links.some((a) => a.props.href === 'mailto:hdv.an@sontra.vn'))

  assert.equal(renderer.root.findAllByProps({ className: 'tc-sys-footer' }).length, 1)

  act(() => renderer.unmount())
})

test('handles missing guide text and empty content fallbacks safely', () => {
  const missingGuideRenderer = render({
    id: 'system-2',
    message_type: 'system_message',
    content: [
      '1. Thông tin đơn đặt tour',
      '• Hành trình: Sơn Trà',
      '',
      '5. Thông tin hướng dẫn viên',
      '• Thông tin hướng dẫn viên sẽ được cập nhật sau.',
    ].join('\n'),
  })
  assert.ok(
    JSON.stringify(missingGuideRenderer.toJSON()).includes(
      'Thông tin hướng dẫn viên sẽ được cập nhật sau.'
    )
  )
  assert.equal(
    missingGuideRenderer.root.findAllByProps({ className: 'tc-sys-guide-pending' }).length,
    1
  )
  act(() => missingGuideRenderer.unmount())

  const emptyRenderer = render({
    id: 'system-3',
    message_type: 'system_message',
    content: '   ',
  })
  assert.ok(
    JSON.stringify(emptyRenderer.toJSON()).includes('Thông tin chuyến đi đang được cập nhật.')
  )
  act(() => emptyRenderer.unmount())
})

test('renders custom title and preserves unrecognized extra bullet lines', () => {
  const parsed = parseSystemWelcomeContent(
    'Thông báo khởi hành Sơn Trà\n\n1. Thông tin đơn đặt tour\n• Hành trình: Bàn Cờ\n• Phụ kiện: Gậy leo núi'
  )
  assert.equal(parsed.customTitle, 'Thông báo khởi hành Sơn Trà')
  assert.equal(parsed.sections.length, 1)
  assert.equal(parsed.sections[0].heading, '1. Thông tin đơn đặt tour')

  const renderer = render({
    id: 'system-4',
    message_type: 'system_message',
    content: 'Thông báo khởi hành Sơn Trà\n\n1. Thông tin đơn đặt tour\n• Hành trình: Bàn Cờ\n• Phụ kiện: Gậy leo núi',
  })
  const titles = renderer.root.findAllByProps({ className: 'tc-sys-title' })
  assert.equal(titles.length, 1)
  assert.equal(titles[0].children.join(''), 'Thông báo khởi hành Sơn Trà')

  const json = JSON.stringify(renderer.toJSON())
  assert.ok(json.includes('Phụ kiện'))
  assert.ok(json.includes('Gậy leo núi'))

  act(() => renderer.unmount())
})
