import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

let server
let imageUpload
let mediaUrl
let supabaseMod
let vendorApplicationService
let api
let originalAdapter
let originalStorageDescriptor
let requests = []

before(async () => {
  // Ensure supabase client initializes even when web/.env is absent (e.g. fresh CI/clone).
  if (!process.env.VITE_SUPABASE_URL) process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
  if (!process.env.VITE_SUPABASE_ANON_KEY) process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'

  const root = fileURLToPath(new URL('..', import.meta.url))
  server = await createServer({
    root,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  })

  imageUpload = await server.ssrLoadModule('/src/utils/imageUpload.js')
  mediaUrl = await server.ssrLoadModule('/src/utils/mediaUrl.js')
  supabaseMod = await server.ssrLoadModule('/src/lib/supabase.js')
  ;({ vendorApplicationService } = await server.ssrLoadModule('/src/services/vendorApplicationService.js'))
  ;({ api } = await server.ssrLoadModule('/src/lib/axios.js'))

  originalAdapter = api.defaults.adapter
  originalStorageDescriptor = supabaseMod.supabase
    ? Object.getOwnPropertyDescriptor(supabaseMod.supabase, 'storage')
    : null
})

beforeEach(() => {
  requests = []
  api.defaults.adapter = async (config) => {
    requests.push({
      url: config.url,
      method: config.method,
      data: config.data,
      headers: config.headers,
    })
    return {
      status: 201,
      statusText: 'Created',
      headers: {},
      config,
      data: {
        status: 'success',
        data: {
          id: 99,
          brand_name: 'Eco Test',
          logo_url: typeof config.data === 'string' ? JSON.parse(config.data).logo_url : '/media/vendor_logos/fallback.jpg',
        },
      },
    }
  }
})

after(async () => {
  if (api && originalAdapter) api.defaults.adapter = originalAdapter
  if (supabaseMod?.supabase && originalStorageDescriptor) {
    Object.defineProperty(supabaseMod.supabase, 'storage', originalStorageDescriptor)
  }
  if (server) await server.close()
})

test('resolveMediaUrl is shared consistently between imageUpload and mediaUrl', () => {
  assert.equal(imageUpload.resolveMediaUrl, mediaUrl.resolveMediaUrl)
  assert.equal(imageUpload.resolveMediaUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg')
  assert.equal(imageUpload.resolveMediaUrl('/media/tours/a.jpg').endsWith('/media/tours/a.jpg'), true)
})

test('uploadImageToSupabase uploads Blob and File to community-images bucket and handles errors', async () => {
  const uploadCalls = []
  Object.defineProperty(supabaseMod.supabase, 'storage', {
    configurable: true,
    value: {
      from(bucket) {
        return {
          async upload(path, file, options) {
            uploadCalls.push({ bucket, path, file, options })
            return { data: { path }, error: null }
          },
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/community-images/${path}` } }
          },
        }
      },
    },
  })

  const blob = new Blob(['jpeg-bytes'], { type: 'image/png' })
  const url = await imageUpload.uploadImageToSupabase(blob, '/avatars/')
  assert.equal(uploadCalls.length, 1)
  assert.equal(uploadCalls[0].bucket, 'community-images')
  assert.match(uploadCalls[0].path, /^avatars\/.*\.png$/)
  assert.equal(uploadCalls[0].options.contentType, 'image/png')
  assert.equal(url, `https://example.supabase.co/storage/v1/object/public/community-images/${uploadCalls[0].path}`)

  // When storage fails, returns null instead of throwing
  Object.defineProperty(supabaseMod.supabase, 'storage', {
    configurable: true,
    value: {
      from() {
        return {
          async upload() {
            return { data: null, error: { message: 'RLS denied' } }
          },
        }
      },
    },
  })
  const failedUrl = await imageUpload.uploadImageToSupabase(blob, 'avatars')
  assert.equal(failedUrl, null)
})

test('vendorApplicationService.submit sends JSON logo_url when Supabase upload succeeds and falls back to FormData when it fails', async () => {
  const fakeLogo = new File(['png-bytes'], 'logo.png', { type: 'image/png' })

  // 1. Supabase succeeds -> JSON with logo_url
  Object.defineProperty(supabaseMod.supabase, 'storage', {
    configurable: true,
    value: {
      from() {
        return {
          async upload(path) {
            return { data: { path }, error: null }
          },
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/community-images/${path}` } }
          },
        }
      },
    },
  })

  await vendorApplicationService.submit({
    businessName: 'Eco Test',
    serviceType: 'Trekking',
    hotline: '0905123456',
    email: 'eco@test.vn',
    logoFile: fakeLogo,
    safetyCommitment: true,
    esgFundCommitment: true,
  })

  assert.equal(requests.length, 1)
  assert.equal(typeof requests[0].data, 'string')
  const parsedBody = JSON.parse(requests[0].data)
  assert.match(parsedBody.logo_url, /^https:\/\/example\.supabase\.co\/.*vendor-logos\/.*\.png$/)

  // 2. Supabase fails -> fallback to FormData with logo file
  requests = []
  Object.defineProperty(supabaseMod.supabase, 'storage', {
    configurable: true,
    value: {
      from() {
        return {
          async upload() {
            return { data: null, error: { message: 'bucket missing' } }
          },
        }
      },
    },
  })

  await vendorApplicationService.submit({
    businessName: 'Eco Test',
    serviceType: 'Trekking',
    hotline: '0905123456',
    email: 'eco@test.vn',
    logoFile: fakeLogo,
    safetyCommitment: true,
    esgFundCommitment: true,
  })

  assert.equal(requests.length, 1)
  assert.equal(requests[0].data instanceof FormData, true)
  assert.equal(requests[0].data.get('logo').name, 'logo.png')
})

test('uploadLicenseToSupabase uploads PDF to vendor-licenses private bucket and submit sends license_file_url', async () => {
  const bucketCalls = []
  Object.defineProperty(supabaseMod.supabase, 'storage', {
    configurable: true,
    value: {
      from(bucket) {
        return {
          async upload(path, file, options) {
            bucketCalls.push({ bucket, path, options })
            return { data: { path }, error: null }
          },
          getPublicUrl(path) {
            return { data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/${bucket}/${path}` } }
          },
        }
      },
    },
  })

  const pdfFile = new File(['%PDF-1.4'], 'gpkd.pdf', { type: 'application/pdf' })
  const ref = await imageUpload.uploadLicenseToSupabase(pdfFile, 'pending')
  assert.match(ref, /^supabase:\/\/vendor-licenses\/pending\/.*\.pdf$/)
  assert.equal(bucketCalls[0].bucket, 'vendor-licenses')
  assert.equal(bucketCalls[0].options.contentType, 'application/pdf')

  await vendorApplicationService.submit({
    businessName: 'Eco License Test',
    serviceType: 'Trekking',
    hotline: '0905123456',
    email: 'license@test.vn',
    licenseFile: pdfFile,
    safetyCommitment: true,
    esgFundCommitment: true,
  })

  assert.equal(requests.length, 1)
  const body = JSON.parse(requests[0].data)
  assert.match(body.license_file_url, /^supabase:\/\/vendor-licenses\/pending\/.*\.pdf$/)
})

test('computeCropGeometry covers circle cleanly and clamps pan offsets within bounds', async () => {
  const { computeCropGeometry, CROP_CIRCLE_SIZE, CROP_OUTPUT_SIZE } = await server.ssrLoadModule(
    '/src/features/dashboard/components/AvatarCropModal.jsx'
  )

  // Wide 1600x800 photo at zoom=1 -> height fits 220px, width=440px, maxOffsetX=(440-220)/2=110
  const wide = computeCropGeometry(1600, 800, 1, 500, 500)
  assert.ok(Math.abs(wide.renderedHeight - CROP_CIRCLE_SIZE) < 1e-9)
  assert.ok(Math.abs(wide.renderedWidth - 440) < 1e-9)
  assert.ok(Math.abs(wide.offsetX - 110) < 1e-9)
  assert.ok(Math.abs(wide.offsetY) < 1e-9)
  assert.ok(Math.abs(wide.drawHeight - CROP_OUTPUT_SIZE) < 1e-9)
  assert.ok(Math.abs(wide.drawWidth - 800) < 1e-9)

  // Square 1000x1000 photo at zoom=2, centered -> output is 800x800 centered at (-200, -200)
  const zoomed = computeCropGeometry(1000, 1000, 2, 0, 0)
  assert.equal(zoomed.drawWidth, CROP_OUTPUT_SIZE * 2)
  assert.equal(zoomed.drawX, -200)
  assert.equal(zoomed.drawY, -200)
})
