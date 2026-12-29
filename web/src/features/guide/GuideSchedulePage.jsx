import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, LogOut, MapPin, RefreshCw, Users } from 'lucide-react';
import { api, clearAuthSession } from '../../lib/axios';
import { useAppQuery } from '../../lib/queryClient';
import { QUERY_TIERS, qk } from '../../lib/queryKeys';
import { extractErrorMessage } from '../../utils/apiError';
import { normalizeDateISO } from '../../utils/guideSchedule';
import BrandLogo from '../../components/BrandLogo';
import '../../styles/user-saas.css';
import '../../styles/vendor-saas.css';

const FILTER_TABS = [
  { id: 'upcoming', label: 'Sắp đi' },
  { id: 'active', label: 'Đang dẫn' },
  { id: 'completed', label: 'Lịch sử' },
  { id: 'all', label: 'Tất cả' },
];

const STATUS_META = {
  in_progress: ['Đang diễn ra', 'sr-badge-warn'],
  running: ['Đang diễn ra', 'sr-badge-warn'],
  completed: ['Đã hoàn thành', 'sr-badge-neutral'],
  ready: ['Sẵn sàng', 'sr-badge-moss'],
  full: ['Đã đủ đoàn', 'sr-badge-moss'],
  almost_full: ['Sắp đủ chỗ', 'sr-badge-moss'],
  open: ['Sắp khởi hành', 'sr-badge-moss'],
};

function formatDateVi(rawDate) {
  const iso = normalizeDateISO(rawDate);
  if (!iso) return rawDate || '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export default function GuideSchedulePage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('upcoming');
  const [dateFilter, setDateFilter] = useState('');

  const guideName =
    (typeof localStorage !== 'undefined' && localStorage.getItem('user_name')) ||
    'Hướng dẫn viên';

  const schedulesQuery = useAppQuery({
    queryKey: qk.guideSchedules(),
    queryFn: async ({ signal }) => {
      const response = await api.get('/tours/guide/schedules/', {
        params: { include_history: 1 },
        signal,
      });
      if (response.data?.status === 'success' && Array.isArray(response.data.data)) {
        return response.data.data;
      }
      throw new Error('Không thể tải lịch trình hướng dẫn viên.');
    },
    ...QUERY_TIERS.VOLATILE,
  });

  const schedules = useMemo(
    () => (Array.isArray(schedulesQuery.data) ? schedulesQuery.data : []),
    [schedulesQuery.data]
  );

  const filteredSchedules = useMemo(() => {
    const normalizedFilter = normalizeDateISO(dateFilter);
    return schedules.filter((sch) => {
      const status = String(sch.status || '').toLowerCase();
      const isActive = status === 'in_progress' || status === 'running';
      const isCompleted = status === 'completed';

      if (tab === 'upcoming' && (isActive || isCompleted)) return false;
      if (tab === 'active' && !isActive) return false;
      if (tab === 'completed' && !isCompleted) return false;

      if (normalizedFilter && normalizeDateISO(sch.departure_date) !== normalizedFilter) {
        return false;
      }
      return true;
    });
  }, [schedules, tab, dateFilter]);

  const counts = useMemo(() => {
    let upcoming = 0;
    let active = 0;
    let completed = 0;
    for (const sch of schedules) {
      const status = String(sch.status || '').toLowerCase();
      if (status === 'in_progress' || status === 'running') active += 1;
      else if (status === 'completed') completed += 1;
      else upcoming += 1;
    }
    return { upcoming, active, completed, all: schedules.length };
  }, [schedules]);

  const handleLogout = () => {
    void clearAuthSession();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--sr-bg-page)] text-[var(--sr-text-primary)]">
      <header className="relative border-b border-[var(--sr-border)] bg-[var(--sr-bg-surface)] px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo className="w-9 h-9 rounded-xl object-contain border border-[var(--sr-border)] bg-white" alt="Logo Sơn Trà REloop" />
            <div>
              <h1 className="text-base font-bold m-0">Lịch dẫn tour của {guideName}</h1>
              <p className="text-xs text-[var(--sr-text-muted)] m-0">
                Đồng bộ trực tiếp từ điều phối của đơn vị tổ chức
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => schedulesQuery.refetch()}
              disabled={schedulesQuery.isFetching}
              className="sr-btn sr-btn-sm sr-btn-secondary"
            >
              <RefreshCw size={14} className={schedulesQuery.isFetching ? 'animate-spin' : ''} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="sr-btn sr-btn-sm sr-btn-ghost"
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
        <div className="sr-topbar-accent-bar" aria-hidden="true" />
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-6 flex flex-col gap-5">
        <section className="sr-surface flex flex-wrap items-center justify-between gap-3">
          <div className="sr-tabs" role="tablist" aria-label="Lọc trạng thái lịch dẫn">
            {FILTER_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`sr-tab ${tab === item.id ? 'is-selected' : ''}`}
              >
                <span>{item.label}</span>
                <span className="sr-tabular opacity-80">({counts[item.id]})</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="Lọc theo ngày khởi hành"
              className="sr-input !w-auto !py-1.5 text-xs"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="sr-btn sr-btn-sm sr-btn-ghost"
              >
                Xóa lọc ngày
              </button>
            )}
          </div>
        </section>

        {schedulesQuery.isPending && schedulesQuery.data === undefined ? (
          <div className="sr-surface py-12 text-center text-sm text-[var(--sr-text-muted)]" role="status">
            Đang tải lịch phân công của bạn...
          </div>
        ) : schedulesQuery.isError ? (
          <div role="alert" className="sr-callout sr-callout-urgent">
            <span>{extractErrorMessage(schedulesQuery.error, 'Không thể tải lịch trình.')}</span>
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="sr-surface py-12 text-center flex flex-col items-center gap-2">
            <Calendar size={24} className="text-[var(--sr-text-muted)]" aria-hidden="true" />
            <p className="text-sm font-semibold m-0">Chưa có chuyến nào trong mục này</p>
            <p className="text-xs text-[var(--sr-text-muted)] m-0">
              Khi đơn vị điều phối phân công bạn vào lịch mới, chuyến đi sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredSchedules.map((sch) => {
              const statusKey = String(sch.status || 'open').toLowerCase();
              const [stLabel, stClass] = STATUS_META[statusKey] || [sch.status || 'Đã phân công', 'sr-badge-neutral'];
              const timeLabel =
                sch.time_slot ||
                `${String(sch.start_time || '').slice(0, 5)} - ${String(sch.end_time || '').slice(0, 5)}`;
              return (
                <article
                  key={sch.id}
                  className="sr-surface flex flex-col gap-3 justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[var(--sr-text-primary)] m-0">
                        {sch.tour_title}
                      </h2>
                      {(sch.vendor_name || sch.schedule_code) && (
                        <p className="text-xs text-[var(--sr-text-muted)] mt-0.5 mb-0">
                          {[sch.vendor_name, sch.schedule_code].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className={`sr-badge ${stClass} shrink-0`}>{stLabel}</span>
                  </div>

                  <div className="grid gap-1.5 text-xs text-[var(--sr-text-secondary)]">
                    <div className="flex items-center gap-2 sr-tabular">
                      <Calendar size={14} className="shrink-0 text-[var(--sr-accent)]" aria-hidden="true" />
                      <span className="font-semibold text-[var(--sr-text-primary)]">
                        {formatDateVi(sch.departure_date)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 sr-tabular">
                      <Clock size={14} className="shrink-0 text-[var(--sr-accent)]" aria-hidden="true" />
                      <span>{timeLabel}</span>
                    </div>
                    {sch.first_location && (
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="shrink-0 text-[var(--sr-accent)]" aria-hidden="true" />
                        <span>{sch.first_location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 sr-tabular">
                      <Users size={14} className="shrink-0 text-[var(--sr-accent)]" aria-hidden="true" />
                      <span>
                        {sch.booked_count ?? 0}/{sch.max_capacity ?? 0} khách
                        {Number(sch.participant_count || 0) > 0
                          ? ` · Điểm danh ${sch.present_count ?? 0}/${sch.participant_count}`
                          : ''}
                      </span>
                    </div>
                  </div>

                  {sch.special_notes && (
                    <p className="text-xs text-[var(--sr-text-muted)] rounded-lg bg-[var(--sr-bg-page)] px-3 py-2 m-0">
                      Ghi chú: {sch.special_notes}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
