import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { createServer } from 'vite'

let server
let ProfileEditModal
let api
let originalAdapter
let requests = []
let renderer
const originalWindow = globalThis.window

function collectText(node) {
  if (!node) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectText).join(' ')
  if (node.children) return node.children.map(collectText).join(' ')
  return ''
}

function findButtonByText(root, label) {
  return root.findAll((n) => n.type === 'button' && collectText(n).includes(label))[0]
}

before(async () => {
  const root = fileURLToPath(new URL('..', import.meta.url))
  server = await createServer({
    root,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })

  globalThis.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) {
      this.type = type
      this.detail = init.detail
    }
  }

  ;({ default: ProfileEditModal } = await server.ssrLoadModule(
    '/src/features/dashboard/components/ProfileEditModal.jsx'
  ))
  ;({ api } = await server.ssrLoadModule('/src/lib/axios.js'))
  originalAdapter = api.defaults.adapter
})

beforeEach(() => {
  requests = []
  api.defaults.adapter = async (config) => {
    requests.push({ url: config.url, method: config.method, data: config.data })
    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: {
        message: 'Cập nhật hồ sơ thành công!',
        user: {
          id: 1,
          name: 'Phong Updated',
          email: 'lubo11892@gmail.com',
          phone: '0905123456',
          avatar_url: JSON.parse(config.data).avatar_url || '',
        },
      },
    }
  }
})

after(async () => {
  if (renderer) {
    await act(async () => {
      renderer.unmount()
    })
  }
  if (api && originalAdapter) api.defaults.adapter = originalAdapter
  globalThis.window = originalWindow
  if (server) await server.close()
})

const sampleUser = {
  id: 1,
  name: 'Phong Nguyễn',
  email: 'lubo11892@gmail.com',
  phone: '',
  avatar_url: 'https://example.com/current-avatar.jpg',
}

test('ProfileEditModal renders simplified Facebook-style layout, tabs, and readonly email', async () => {
  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(ProfileEditModal, {
        isOpen: true,
        onClose: () => {},
        currentUser: sampleUser,
      })
    )
  })

  const text = collectText(renderer.root)
  assert.match(text, /Chỉnh sửa trang cá nhân/)
  assert.doesNotMatch(text, /Cập nhật thông tin nhận diện/)
  assert.doesNotMatch(text, /Khóa bảo mật/)
  assert.match(text, /Thông tin cá nhân/)
  assert.match(text, /Thông tin an toàn/)
  assert.match(text, /Đổi mật khẩu/)
  assert.match(text, /Ảnh đại diện/)
  assert.match(text, /Chỉnh sửa/)
  assert.match(text, /Email không thể thay đổi\./)

  const phoneInput = renderer.root.find((n) => n.type === 'input' && n.props.name === 'phone')
  assert.equal(phoneInput.props.placeholder, 'Nhập số điện thoại')

  const emailInput = renderer.root.find((n) => n.type === 'input' && n.props.type === 'email')
  assert.equal(emailInput.props.disabled, true)
})

test('Avatar picker flow preserves form edits, hides URL input until toggled, opens crop view, and supports preset/remove', async () => {
  let closed = false
  await act(async () => {
    renderer = TestRenderer.create(
      React.createElement(ProfileEditModal, {
        isOpen: true,
        onClose: () => {
          closed = true
        },
        currentUser: sampleUser,
      })
    )
  })

  // Edit name first to ensure switching views preserves form input
  const nameInput = renderer.root.find((n) => n.type === 'input' && n.props.name === 'name')
  await act(async () => {
    nameInput.props.onChange({ target: { name: 'name', value: 'Phong Updated' } })
  })

  // Open avatar picker
  const editAvatarBtn = findButtonByText(renderer.root, 'Chỉnh sửa')
  await act(async () => {
    editAvatarBtn.props.onClick()
  })

  let text = collectText(renderer.root)
  assert.match(text, /Cập nhật ảnh đại diện/)
  const pickerWrapper = renderer.root.find((n) => n.type === 'div' && String(n.props.className || '').includes('motion-slide-in-right'))
  assert.ok(pickerWrapper, 'Forward navigation into avatar picker should slide in from right')
  assert.match(text, /Tải ảnh lên/)
  assert.match(text, /Sử dụng liên kết ảnh/)
  assert.match(text, /Ảnh đại diện gợi ý/)
  assert.match(text, /Voọc chà vá/)
  assert.match(text, /Xóa ảnh đại diện/)
  assert.equal(renderer.root.findAll((n) => n.type === 'input' && n.props.type === 'url').length, 0)

  // Toggle URL form -> submit -> enters "Chỉnh sửa ảnh đại diện" crop view
  const urlToggleBtn = findButtonByText(renderer.root, 'Sử dụng liên kết ảnh')
  await act(async () => {
    urlToggleBtn.props.onClick()
  })
  const urlInput = renderer.root.find((n) => n.type === 'input' && n.props.type === 'url')
  await act(async () => {
    urlInput.props.onChange({ target: { value: 'https://images.unsplash.com/photo-1540573133985-87b6da6d54a9' } })
  })
  const urlForm = renderer.root.find((n) => n.type === 'form')
  await act(async () => {
    urlForm.props.onSubmit({ preventDefault: () => {} })
  })

  text = collectText(renderer.root)
  assert.match(text, /Chỉnh sửa ảnh đại diện/)
  assert.match(text, /Kéo ảnh để điều chỉnh vị trí\./)
  assert.match(text, /Đặt lại/)
  assert.doesNotMatch(text, /Xác nhận cắt ảnh/)

  // Go back to picker, confirm remove avatar -> clears avatar & returns to profile with edited name intact
  const cancelCropBtn = findButtonByText(renderer.root, 'Hủy')
  await act(async () => {
    cancelCropBtn.props.onClick()
  })
  const removeBtn = findButtonByText(renderer.root, 'Xóa ảnh đại diện')
  await act(async () => {
    removeBtn.props.onClick()
  })
  const confirmRemoveBtn = findButtonByText(renderer.root, 'Xác nhận xóa')
  await act(async () => {
    confirmRemoveBtn.props.onClick()
  })

  text = collectText(renderer.root)
  assert.match(text, /Chỉnh sửa trang cá nhân/)
  const preservedNameInput = renderer.root.find((n) => n.type === 'input' && n.props.name === 'name')
  assert.equal(preservedNameInput.props.value, 'Phong Updated')

  // Save profile -> submits empty avatar_url and updated name
  const profileForm = renderer.root.find((n) => n.type === 'form')
  await act(async () => {
    await profileForm.props.onSubmit({ preventDefault: () => {} })
  })
  assert.equal(requests.length, 1)
  const sentPayload = JSON.parse(requests[0].data)
  assert.equal(sentPayload.name, 'Phong Updated')
  assert.equal(sentPayload.avatar_url, '')
  assert.equal(closed, false)
})
