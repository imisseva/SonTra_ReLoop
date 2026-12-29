import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getTripStatus } from '../src/lib/tripChatStatus.js'

test('uses schedule status before scheduled date for trip chat badges', () => {
  const futureDate = '2099-12-31'
  assert.equal(getTripStatus({ schedule_status: 'open', scheduled_date: futureDate }).label, 'Sắp khởi hành')
  assert.equal(getTripStatus({ schedule_status: 'full', scheduled_date: futureDate }).key, 'upcoming')
  assert.equal(getTripStatus({ schedule_status: 'running', scheduled_date: futureDate }).label, 'Đang diễn ra')
  assert.equal(getTripStatus({ schedule_status: 'in_progress', scheduled_date: futureDate }).key, 'ongoing')
  assert.equal(getTripStatus({ schedule_status: 'completed', scheduled_date: futureDate }).label, 'Đã kết thúc')
  assert.equal(getTripStatus({ schedule_status: 'cancelled', scheduled_date: futureDate }).key, 'ended')
})

test('ended tour publication status overrides missing schedule status', () => {
  assert.equal(
    getTripStatus({ tour_status: 'closed', scheduled_date: '2099-12-31' }).key,
    'ended'
  )
})

test('falls back to scheduled date when schedule status is missing', () => {
  assert.equal(getTripStatus({ scheduled_date: '2099-12-31' }).key, 'upcoming')
  assert.equal(getTripStatus({ scheduled_date: '2000-01-01' }).key, 'ended')
})
