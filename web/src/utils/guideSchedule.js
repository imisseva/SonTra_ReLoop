export function normalizeDateISO(rawDate) {
  if (!rawDate || typeof rawDate !== 'string') return ''
  const trimmed = rawDate.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
  const dmyMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch
    return `${yyyy}-${mm}-${dd}`
  }
  return ''
}

function toMinutes(rawTime) {
  if (!rawTime || typeof rawTime !== 'string') return null
  const match = rawTime.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

function formatMinutes(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, '0')
  const m = String(mins % 60).padStart(2, '0')
  return `${h}:${m}`
}

export function parseTimeRangeMinutes(timeSlot, startTime, endTime) {
  if (timeSlot && typeof timeSlot === 'string') {
    const match = timeSlot.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/)
    if (match) {
      const s = toMinutes(match[1])
      const e = toMinutes(match[2])
      if (s !== null && e !== null && e > s) {
        return {
          startMinutes: s,
          endMinutes: e,
          timeLabel: `${formatMinutes(s)}–${formatMinutes(e)}`,
        }
      }
    }
  }
  const s = toMinutes(startTime)
  const e = toMinutes(endTime)
  if (s !== null && e !== null && e > s) {
    return {
      startMinutes: s,
      endMinutes: e,
      timeLabel: `${formatMinutes(s)}–${formatMinutes(e)}`,
    }
  }
  return null
}

export function timeRangesOverlap(a, b) {
  if (!a || !b) return false
  return a.startMinutes < b.endMinutes && a.endMinutes > b.startMinutes
}

export function extractSchedulesFromTours(tours = []) {
  const list = []
  for (const tour of tours || []) {
    for (const sch of tour?.schedules || []) {
      list.push({
        id: sch.id,
        tour_id: tour.id,
        tour_title: tour.title || '',
        guide_id: sch.guide_id ?? null,
        guide_name: sch.guide_name || '',
        departure_date: normalizeDateISO(sch.departure_date || sch.formatted_date),
        formatted_date: sch.formatted_date || sch.departure_date || '',
        start_time: sch.start_time || '',
        end_time: sch.end_time || '',
        time_slot: sch.time_slot || '',
        booked_count: sch.booked_count ?? 0,
        max_capacity: sch.max_capacity ?? tour.max_capacity ?? 15,
        status: sch.status || 'open',
      })
    }
  }
  return list
}

export function mergeGuideSchedules(primary = [], fallback = []) {
  const byId = new Map()
  for (const item of fallback || []) {
    if (item?.id != null) byId.set(String(item.id), item)
  }
  for (const item of primary || []) {
    if (item?.id != null) byId.set(String(item.id), item)
  }
  return Array.from(byId.values())
}

const NON_BLOCKING_STATUSES = new Set(['cancelled', 'canceled', 'completed'])

export function getGuideDaySchedules(
  schedules = [],
  { guideId, departureDate, excludeScheduleId = null } = {},
) {
  const targetGuideId = guideId != null && guideId !== '' ? String(guideId) : ''
  const targetDate = normalizeDateISO(departureDate)
  if (!targetGuideId || !targetDate) return []

  const results = []
  for (const sch of schedules || []) {
    if (sch?.guide_id == null || String(sch.guide_id) !== targetGuideId) continue
    if (excludeScheduleId != null && String(sch.id) === String(excludeScheduleId)) continue
    if (NON_BLOCKING_STATUSES.has(String(sch.status || '').toLowerCase())) continue
    if (normalizeDateISO(sch.departure_date || sch.formatted_date) !== targetDate) continue
    const range = parseTimeRangeMinutes(sch.time_slot, sch.start_time, sch.end_time)
    if (!range) continue
    results.push({
      ...sch,
      ...range,
      tourTitle: sch.tour_title || 'Chuyến khác',
    })
  }
  results.sort((a, b) => a.startMinutes - b.startMinutes)
  return results
}

export function findGuideConflict(
  schedules = [],
  { guideId, departureDate, timeSlot, startTime, endTime, excludeScheduleId = null } = {},
) {
  const targetRange = parseTimeRangeMinutes(timeSlot, startTime, endTime)
  if (!targetRange) return null
  const daySchedules = getGuideDaySchedules(schedules, {
    guideId,
    departureDate,
    excludeScheduleId,
  })
  return daySchedules.find((sch) => timeRangesOverlap(sch, targetRange)) || null
}

export function buildGuideSelectOptions(
  guides = [],
  schedules = [],
  {
    departureDate,
    timeSlot,
    startTime,
    endTime,
    excludeScheduleId = null,
    emptyLabel = 'Chưa phân công HDV',
  } = {},
) {
  const targetRange = parseTimeRangeMinutes(timeSlot, startTime, endTime)
  const targetDate = normalizeDateISO(departureDate)

  const options = [{ value: '', label: emptyLabel }]
  for (const guide of guides || []) {
    const gId = String(guide.id)
    if (!targetDate || !targetRange) {
      options.push({ value: gId, label: guide.name })
      continue
    }
    const daySchedules = getGuideDaySchedules(schedules, {
      guideId: gId,
      departureDate: targetDate,
      excludeScheduleId,
    })
    const conflict = daySchedules.find((sch) => timeRangesOverlap(sch, targetRange))
    if (conflict) {
      options.push({
        value: gId,
        label: `${guide.name} — Bận ${conflict.timeLabel}`,
        hint: `Đang dẫn: ${conflict.tourTitle}`,
        disabled: true,
        conflict,
      })
    } else if (daySchedules.length > 0) {
      const otherSlots = daySchedules.map((s) => s.timeLabel).join(', ')
      options.push({
        value: gId,
        label: `${guide.name} — Rảnh giờ này`,
        hint: `Ca khác trong ngày: ${otherSlots}`,
        disabled: false,
      })
    } else {
      options.push({
        value: gId,
        label: guide.name,
        hint: 'Rảnh trong ngày',
        disabled: false,
      })
    }
  }
  return options
}

const INACTIVE_CUSTOMER_ORDER_STATUSES = new Set(['cancelled', 'canceled', 'completed'])
const INACTIVE_CUSTOMER_PAYMENT_STATUSES = new Set(['failed', 'refunded'])

function resolveItemDateAndRange(item) {
  if (!item || typeof item !== 'object') return null
  const dateISO = normalizeDateISO(
    item.departure_date_raw || item.departure_date || item.formatted_date || item.scheduled_date || ''
  )
  const range = parseTimeRangeMinutes(item.time_slot, item.start_time, item.end_time)
  if (!dateISO || !range) return null
  return { dateISO, range }
}

/**
 * Extract active scheduled slots from `/tours/my-bookings/` records so the UI can flag
 * overlapping tours for the logged-in customer.
 */
export function collectCustomerBookingSlots(bookings = []) {
  const slots = []
  for (const booking of bookings || []) {
    if (!booking || typeof booking !== 'object') continue
    const status = String(booking.status || '').toLowerCase()
    const payStatus = String(booking.payment_status || '').toLowerCase()
    const refundStatus = String(booking.refund_status || '').toLowerCase()
    if (
      INACTIVE_CUSTOMER_ORDER_STATUSES.has(status) ||
      INACTIVE_CUSTOMER_PAYMENT_STATUSES.has(payStatus) ||
      refundStatus === 'refunded'
    ) {
      continue
    }

    const baseMeta = {
      orderCode: booking.order_code || '',
      tourId: booking.tour_id ?? null,
      tourTitle: booking.tour_title || 'Tour đã đặt',
    }

    const nestedSchedules = Array.isArray(booking.schedules) && booking.schedules.length > 0
      ? booking.schedules
      : [booking]

    for (const entry of nestedSchedules) {
      const resolved = resolveItemDateAndRange(entry)
      if (!resolved) continue
      slots.push({
        ...baseMeta,
        scheduleId: entry.id ?? entry.schedule_id ?? booking.schedule_id ?? null,
        dateISO: resolved.dateISO,
        dateLabel: entry.formatted_date || booking.departure_date_formatted || booking.scheduled_date || resolved.dateISO,
        startMinutes: resolved.range.startMinutes,
        endMinutes: resolved.range.endMinutes,
        timeLabel: resolved.range.timeLabel,
      })
    }
  }
  return slots
}

/**
 * Check whether a candidate schedule (or cart item) overlaps any *other* existing customer booking
 * slot on the same date. Re-booking the exact same schedule_id and back-to-back boundaries are allowed.
 */
export function findCustomerScheduleConflict(candidate, activeSlots = []) {
  const resolved = resolveItemDateAndRange(candidate)
  if (!resolved) return null
  const candidateScheduleId = candidate?.id ?? candidate?.schedule_id ?? null
  for (const slot of activeSlots || []) {
    if (!slot || slot.dateISO !== resolved.dateISO) continue
    if (
      candidateScheduleId != null &&
      slot.scheduleId != null &&
      String(slot.scheduleId) === String(candidateScheduleId)
    ) {
      continue
    }
    if (timeRangesOverlap(resolved.range, slot)) {
      return slot
    }
  }
  return null
}

/**
 * Detect overlapping date/time windows across selected items in the tour cart.
 */
export function findCartScheduleOverlaps(cartItems = []) {
  const conflictKeys = new Set()
  const pairs = []
  const normalized = []

  for (const item of cartItems || []) {
    const resolved = resolveItemDateAndRange(item)
    if (!resolved) continue
    normalized.push({ item, ...resolved })
  }

  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      const a = normalized[i]
      const b = normalized[j]
      if (a.dateISO === b.dateISO && timeRangesOverlap(a.range, b.range)) {
        if (a.item.key) conflictKeys.add(String(a.item.key))
        if (b.item.key) conflictKeys.add(String(b.item.key))
        pairs.push({
          aKey: a.item.key,
          bKey: b.item.key,
          aTitle: a.item.tour_title || 'Chuyến 1',
          bTitle: b.item.tour_title || 'Chuyến 2',
          dateLabel: a.item.departure_date || a.dateISO,
          windowA: a.range.timeLabel,
          windowB: b.range.timeLabel,
        })
      }
    }
  }

  return { conflictKeys, pairs }
}
