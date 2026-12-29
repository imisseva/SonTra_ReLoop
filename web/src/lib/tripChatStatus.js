const SCHEDULE_STATUS_META = {
  open: { key: 'upcoming', label: 'Sắp khởi hành', className: 'is-upcoming' },
  almost_full: { key: 'upcoming', label: 'Sắp khởi hành', className: 'is-upcoming' },
  full: { key: 'upcoming', label: 'Sắp khởi hành', className: 'is-upcoming' },
  ready: { key: 'upcoming', label: 'Sắp khởi hành', className: 'is-upcoming' },
  running: { key: 'ongoing', label: 'Đang diễn ra', className: 'is-ongoing' },
  in_progress: { key: 'ongoing', label: 'Đang diễn ra', className: 'is-ongoing' },
  completed: { key: 'ended', label: 'Đã kết thúc', className: 'is-ended' },
  cancelled: { key: 'ended', label: 'Đã kết thúc', className: 'is-ended' },
  canceled: { key: 'ended', label: 'Đã kết thúc', className: 'is-ended' },
};

const ENDED_TOUR_STATUSES = new Set(['closed', 'archived', 'cancelled', 'canceled']);

const getLocalTodayIso = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * Trạng thái phòng chat chuyến đi ưu tiên lấy theo status của lịch chuyến
 * (TourSchedules.status). Chỉ fallback theo ngày khi dữ liệu cũ chưa có status.
 */
export function getTripStatus(trip) {
  const scheduleStatus = String(trip?.schedule_status || '').trim().toLowerCase();
  if (scheduleStatus && SCHEDULE_STATUS_META[scheduleStatus]) {
    return SCHEDULE_STATUS_META[scheduleStatus];
  }

  const tourStatus = String(trip?.tour_status || '').trim().toLowerCase();
  if (tourStatus && ENDED_TOUR_STATUSES.has(tourStatus)) {
    return { key: 'ended', label: 'Đã kết thúc', className: 'is-ended' };
  }

  const today = getLocalTodayIso();
  const raw = String(trip?.scheduled_date || '').slice(0, 10);
  if (trip?.is_today || (raw && raw === today)) {
    return { key: 'ongoing', label: 'Đang diễn ra', className: 'is-ongoing' };
  }
  if (raw && raw > today) {
    return { key: 'upcoming', label: 'Sắp khởi hành', className: 'is-upcoming' };
  }
  return { key: 'ended', label: 'Đã kết thúc', className: 'is-ended' };
}
