import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Flag,
  MapPin,
  Phone,
  Play,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "../../../lib/axios";
import { extractErrorMessage } from "../../../utils/apiError";

const TRIP_LABELS = {
  open: ["Sắp diễn ra", "sr-badge-moss"],
  almost_full: ["Sắp diễn ra", "sr-badge-moss"],
  full: ["Đã đủ chỗ", "sr-badge-moss"],
  ready: ["Sẵn sàng", "sr-badge-moss"],
  in_progress: ["Đang đi", "sr-badge-warn"],
  running: ["Đang đi", "sr-badge-warn"],
  completed: ["Đã kết thúc", "sr-badge-neutral"],
  cancelled: ["Đã hủy", "sr-badge-urgent"],
  canceled: ["Đã hủy", "sr-badge-urgent"],
};

const ATTENDANCE_LABELS = {
  present: "Có mặt",
  absent: "Vắng",
  late: "Đến trễ",
  cancelled: "Hủy tham gia",
  left_group: "Rời đoàn / cần hỗ trợ",
  returned: "Đã về",
  early_return: "Về sớm / đã bàn giao",
};

const STAGE_LABELS = {
  departure: "Xuất phát",
  checkpoint: "Checkpoint",
  return: "Khi về",
};

const STAGE_CHOICES = {
  departure: ["present", "absent", "late", "cancelled"],
  checkpoint: ["present", "left_group"],
  return: ["returned", "early_return", "left_group"],
};

function makeRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const hex = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function normalizeText(value) {
  return String(value || "")
    .replace(/\[DEMO\]/gi, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function formatViDate(rawDate) {
  if (!rawDate) return "";
  const parts = String(rawDate).split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return String(rawDate);
}

function formatDateTime(value) {
  if (!value) return "Chưa ghi nhận";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(d);
}

function canStartScheduleAt(schedule, nowDate = new Date()) {
  if (!schedule) return false;
  const status = String(schedule.status || "").toLowerCase();
  if (["completed", "cancelled", "canceled", "in_progress", "running"].includes(status)) {
    return false;
  }
  const dateParts = String(schedule.departure_date || "").split("-").map(Number);
  if (dateParts.length !== 3 || dateParts.some(Number.isNaN)) return true;
  const [year, month, day] = dateParts;
  const timeParts = String(schedule.start_time || "06:00").split(":").map(Number);
  const hour = Number.isFinite(timeParts[0]) ? timeParts[0] : 6;
  const minute = Number.isFinite(timeParts[1]) ? timeParts[1] : 0;

  const vnNowMs = nowDate.getTime() + 7 * 3600 * 1000;
  const vnNow = new Date(vnNowMs);
  const todayVnMs = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate());
  const depDayMs = Date.UTC(year, month - 1, day);
  if (todayVnMs < depDayMs) return false;
  const startVnMs = Date.UTC(year, month - 1, day, hour, minute);
  return vnNowMs >= startVnMs - 2 * 3600 * 1000;
}

function isParticipantResolved(p) {
  const latest = p.latest_attendance;
  if (!latest) return false;
  if (latest.stage === "departure" && ["absent", "cancelled"].includes(latest.status)) return true;
  if (latest.stage === "return" && ["returned", "early_return"].includes(latest.status)) return true;
  return false;
}

function statusBadgeClass(status) {
  if (status === "present" || status === "returned") return "sr-badge-moss";
  if (status === "left_group") return "sr-badge-urgent";
  if (status === "late" || status === "early_return") return "sr-badge-warn";
  return "sr-badge-neutral";
}

function participantName(p) {
  return (p.full_name || "").trim() || `Thành viên #${p.id}`;
}

export const VendorTripAttendanceModal = ({ scheduleId, onClose, onTripChanged }) => {
  const [tab, setTab] = useState("people");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [tripData, setTripData] = useState(null);

  const [query, setQuery] = useState("");
  const [peopleSort, setPeopleSort] = useState("pending");
  const [peopleFilter, setPeopleFilter] = useState("all");
  const [selectedGuideId, setSelectedGuideId] = useState("");

  // Active inline attendance form: { participantId, stage, checkpointId, status, note }
  const [attForm, setAttForm] = useState(null);
  // Active inline participant edit form: { id, full_name, phone, emergency_contact_name, emergency_contact_phone, special_notes }
  const [editForm, setEditForm] = useState(null);
  const [expandedLogsId, setExpandedLogsId] = useState(null);
  const [confirmStart, setConfirmStart] = useState(false);
  const [finishFormOpen, setFinishFormOpen] = useState(false);
  const [tripReport, setTripReport] = useState("");

  const loadTrip = useCallback(async () => {
    if (!scheduleId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/vendors/schedules/${scheduleId}/trip/`);
      const payload = res.data?.data;
      setTripData(payload);
      const sch = payload?.schedule;
      if (sch) {
        setSelectedGuideId(
          sch.guide_id
            ? String(sch.guide_id)
            : sch.fallback_guide_id
            ? String(sch.fallback_guide_id)
            : ""
        );
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể tải dữ liệu điểm danh của chuyến đi."));
    } finally {
      setLoading(false);
    }
  }, [scheduleId]);

  useEffect(() => {
    if (!scheduleId) return;
    setTab("people");
    setAttForm(null);
    setEditForm(null);
    setConfirmStart(false);
    setFinishFormOpen(false);
    setTripReport("");
    setFeedback("");
    void loadTrip();
  }, [scheduleId, loadTrip]);

  const schedule = tripData?.schedule || null;
  const participants = useMemo(() => tripData?.participants || [], [tripData]);
  const checkpoints = useMemo(() => {
    const raw = tripData?.route?.checkpoints || [];
    return [...raw].sort((a, b) => Number(a.order_index || 0) - Number(b.order_index || 0));
  }, [tripData]);
  const availableGuides = tripData?.available_guides || [];
  const bookingSummary = tripData?.booking_summary || null;

  const statusKey = String(schedule?.status || "open").toLowerCase();
  const isActive = statusKey === "in_progress" || statusKey === "running";
  const isClosed = ["completed", "cancelled", "canceled"].includes(statusKey);
  const [tripLabel, tripBadgeCls] = TRIP_LABELS[statusKey] || [schedule?.status || "", "sr-badge-neutral"];

  const stats = useMemo(() => {
    const departed = participants.filter((p) =>
      (p.attendance_logs || []).some(
        (l) => l.stage === "departure" && ["present", "late"].includes(l.status)
      )
    ).length;
    const returned = participants.filter(
      (p) =>
        p.latest_attendance?.stage === "return" &&
        ["returned", "early_return"].includes(p.latest_attendance?.status)
    ).length;
    const pending = participants.filter((p) => !p.latest_attendance).length;
    const unresolved = participants.filter((p) => !isParticipantResolved(p)).length;
    return { departed, returned, pending, unresolved };
  }, [participants]);

  const filteredPeople = useMemo(() => {
    const q = normalizeText(query);
    const list = participants.filter((p) => {
      const hay = normalizeText(`${participantName(p)} ${p.phone || ""}`);
      if (q && !hay.includes(q)) return false;
      const latestStatus = p.latest_attendance?.status;
      if (peopleFilter === "pending") return !p.latest_attendance;
      if (peopleFilter === "present") return latestStatus === "present" || latestStatus === "late";
      if (peopleFilter === "resolved") return isParticipantResolved(p);
      return true;
    });

    const compareName = (a, b) =>
      normalizeText(participantName(a)).localeCompare(normalizeText(participantName(b)));

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (peopleSort === "name") cmp = compareName(a, b);
      else if (peopleSort === "name_desc") cmp = compareName(b, a);
      else if (peopleSort === "booking") {
        cmp = Number(a.order_item_id || 0) - Number(b.order_item_id || 0);
      } else {
        cmp = (a.latest_attendance ? 1 : 0) - (b.latest_attendance ? 1 : 0);
      }
      if (cmp !== 0) return cmp;
      const nameCmp = compareName(a, b);
      return nameCmp !== 0 ? nameCmp : Number(a.id) - Number(b.id);
    });
  }, [participants, query, peopleFilter, peopleSort]);

  if (!scheduleId) return null;

  const canStart = canStartScheduleAt(schedule);

  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    if (!attForm || busy) return;
    if (["early_return", "left_group"].includes(attForm.status) && !attForm.note.trim()) {
      setError("Vui lòng nhập ghi chú tình trạng hoặc người nhận bàn giao.");
      return;
    }
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const payload = {
        request_id: makeRequestId(),
        participant_id: attForm.participantId,
        attendance_stage: attForm.stage,
        participant_status: attForm.status,
        note: attForm.note.trim() || undefined,
      };
      if (attForm.checkpointId) payload.checkpoint_id = attForm.checkpointId;
      if (!schedule?.guide_id && selectedGuideId) payload.guide_id = Number(selectedGuideId);
      await api.post(`/vendors/schedules/${scheduleId}/attendance/`, payload);
      setAttForm(null);
      setFeedback("Đã lưu điểm danh trên hệ thống.");
      await loadTrip();
      onTripChanged?.();
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể lưu điểm danh."));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveParticipant = async (e) => {
    e.preventDefault();
    if (!editForm || busy) return;
    if (!editForm.full_name.trim()) {
      setError("Vui lòng nhập họ tên thành viên.");
      return;
    }
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await api.patch(`/vendors/schedules/${scheduleId}/participants/${editForm.id}/`, {
        full_name: editForm.full_name.trim(),
        phone: editForm.phone.trim(),
        emergency_contact_name: editForm.emergency_contact_name.trim(),
        emergency_contact_phone: editForm.emergency_contact_phone.trim(),
        special_notes: editForm.special_notes.trim(),
      });
      setEditForm(null);
      setFeedback("Đã cập nhật thông tin thành viên.");
      await loadTrip();
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể cập nhật thông tin thành viên."));
    } finally {
      setBusy(false);
    }
  };

  const handleStartTrip = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await api.post(`/vendors/schedules/${scheduleId}/start/`);
      setConfirmStart(false);
      setFeedback(res.data?.message || "Chuyến đã được bắt đầu.");
      await loadTrip();
      onTripChanged?.();
    } catch (err) {
      setError(extractErrorMessage(err, "Chưa thể bắt đầu chuyến đi."));
    } finally {
      setBusy(false);
    }
  };

  const handleFinishTrip = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!tripReport.trim()) {
      setError("Vui lòng nhập báo cáo kết thúc chuyến trước khi hoàn thành.");
      return;
    }
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const res = await api.post(`/vendors/schedules/${scheduleId}/finish/`, {
        trip_report: tripReport.trim(),
      });
      setFinishFormOpen(false);
      setFeedback(res.data?.message || "Đã kết thúc chuyến và hoàn thành đơn đặt.");
      await loadTrip();
      onTripChanged?.(res.data?.message);
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể kết thúc chuyến đi."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-attendance-title"
    >
      <div className="sr-surface !p-0 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Modal Header */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--sr-border)] px-5 py-4 bg-[var(--sr-bg-surface)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="sr-eyebrow">Điểm danh &amp; Điều hành chuyến</span>
              {schedule && (
                <span className={`sr-badge ${tripBadgeCls}`}>
                  <span className="sr-badge-dot" aria-hidden="true" />
                  <span>{tripLabel}</span>
                </span>
              )}
            </div>
            <h2 id="trip-attendance-title" className="sr-h2 mt-1 truncate">
              {schedule?.tour_title || `Chuyến #${scheduleId}`}
            </h2>
            {schedule && (
              <p className="text-xs text-[var(--sr-text-muted)] mt-0.5 mb-0 sr-tabular">
                {formatViDate(schedule.departure_date)} · {schedule.time_slot}
                {schedule.guide_name
                  ? ` · HDV: ${schedule.guide_name}`
                  : schedule.fallback_guide_name
                  ? ` · HDV đại diện: ${schedule.fallback_guide_name}`
                  : " · Chưa có HDV"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadTrip}
              disabled={loading || busy}
              className="sr-btn sr-btn-sm sr-btn-secondary"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="sr-btn sr-btn-sm sr-btn-ghost"
              aria-label="Đóng cửa sổ điểm danh"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Sub-navigation tabs matching Mobile */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sr-border)] px-5 py-2.5 bg-[var(--sr-bg-page)]/50">
          <div className="sr-tabs" role="tablist" aria-label="Các mục quản lý chuyến">
            {[
              ["people", `Thành viên & Điểm danh (${participants.length})`],
              ["overview", "Tổng quan & Chốt chuyến"],
              ["route", `Lộ trình & Checkpoint (${checkpoints.length})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`sr-tab ${tab === key ? "is-selected" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>

          {!isClosed && !schedule?.guide_id && availableGuides.length > 0 && (
            <label className="flex items-center gap-1.5 text-xs text-[var(--sr-text-secondary)]">
              <span>Ghi nhận qua HDV:</span>
              <select
                className="sr-input !w-auto !min-h-[1.85rem] !py-0.5 text-xs"
                value={selectedGuideId}
                onChange={(e) => setSelectedGuideId(e.target.value)}
              >
                {availableGuides.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {error && (
            <div role="alert" className="sr-callout sr-callout-urgent">
              <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          {feedback && (
            <div role="status" className="sr-callout sr-callout-moss">
              <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {!loading && schedule && !schedule.guide_id && availableGuides.length === 0 && !isClosed && (
            <div className="sr-callout sr-callout-warn">
              <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
              <span>
                Chuyến chưa được gán hướng dẫn viên và đơn vị chưa có hướng dẫn viên nào đang hoạt động.
                Vui lòng tạo hướng dẫn viên ở mục <strong>Hướng dẫn viên</strong> hoặc gán cho chuyến trước khi điểm danh.
              </span>
            </div>
          )}

          {loading && !tripData ? (
            <p role="status" className="py-12 text-center text-sm text-[var(--sr-text-muted)]">
              Đang tải thông tin đoàn &amp; điểm danh...
            </p>
          ) : !tripData ? null : tab === "overview" ? (
            <div className="flex flex-col gap-4">
              {/* Mobile-style Overview Progress Card */}
              <section className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-accent-soft)]/35 p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[var(--sr-text-primary)]">
                    <Users size={16} className="text-[var(--sr-accent)]" aria-hidden="true" />
                    <span>Tiến độ điểm danh đoàn</span>
                  </div>
                  <strong className="text-sm sr-tabular">
                    {participants.length} thành viên · {schedule.booked_count ?? 0} vé đã thanh toán
                  </strong>
                </div>
                <p className="text-xs text-[var(--sr-text-secondary)] m-0 sr-tabular">
                  {stats.departed} có mặt lúc xuất phát · {stats.returned} đã về · {stats.unresolved} người chưa xác nhận tình trạng kết thúc
                </p>
                <div className="h-2 rounded-full bg-[var(--sr-border)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--sr-accent)] transition-all"
                    style={{
                      width: `${
                        participants.length
                          ? Math.round(
                              ((participants.length - stats.unresolved) / participants.length) * 100
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </section>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="sr-kv-row">
                  <span className="text-[var(--sr-text-muted)] inline-flex items-center gap-1">
                    <Calendar size={12} aria-hidden="true" /> Khởi hành
                  </span>
                  <strong className="sr-tabular">
                    {formatViDate(schedule.departure_date)} · {schedule.time_slot}
                  </strong>
                </div>
                <div className="sr-kv-row">
                  <span className="text-[var(--sr-text-muted)] inline-flex items-center gap-1">
                    <Clock size={12} aria-hidden="true" /> Thời lượng dự kiến
                  </span>
                  <strong>{schedule.duration_hours ?? "—"} giờ</strong>
                </div>
                <div className="sr-kv-row">
                  <span className="text-[var(--sr-text-muted)]">Xuất phát thực tế</span>
                  <strong className="sr-tabular">{formatDateTime(schedule.actual_started_at)}</strong>
                </div>
                <div className="sr-kv-row">
                  <span className="text-[var(--sr-text-muted)]">Kết thúc thực tế</span>
                  <strong className="sr-tabular">{formatDateTime(schedule.actual_ended_at)}</strong>
                </div>
              </div>

              {bookingSummary && (
                <div className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Tổng đơn hợp lệ thuộc chuyến:{" "}
                    <strong>{bookingSummary.total_bookings}</strong> (chờ chốt:{" "}
                    <strong>{bookingSummary.completable_count}</strong>, đã hoàn thành:{" "}
                    <strong>{bookingSummary.completed_count}</strong>
                    {bookingSummary.blocked_count > 0
                      ? `, tạm bỏ qua do chưa thanh toán/đang hoàn tiền: ${bookingSummary.blocked_count}`
                      : ""}
                    )
                  </span>
                </div>
              )}

              {isClosed && schedule.trip_report && (
                <div className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-3.5 text-xs">
                  <strong className="block mb-1 text-[var(--sr-text-primary)]">
                    Báo cáo chuyến đi
                  </strong>
                  <p className="m-0 whitespace-pre-wrap text-[var(--sr-text-secondary)]">
                    {schedule.trip_report}
                  </p>
                </div>
              )}

              {/* Step 1 -> Step 2: Start Trip */}
              {!isClosed && !isActive && (
                <div className="border-t border-[var(--sr-border)] pt-4 flex flex-col gap-2.5">
                  {!confirmStart ? (
                    <button
                      type="button"
                      disabled={busy || !canStart || participants.length === 0 || stats.pending > 0 || stats.departed === 0}
                      onClick={() => setConfirmStart(true)}
                      className="sr-btn sr-btn-primary self-start"
                    >
                      <Play size={15} aria-hidden="true" />
                      <span>Bắt đầu chuyến đi</span>
                    </button>
                  ) : (
                    <div className="rounded-[var(--sr-radius-md)] border border-[var(--sr-accent)] bg-[var(--sr-accent-soft)]/30 p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium">
                        Kiểm tra điểm danh từng người (kể cả khách vắng/hủy). Đoàn đã sẵn sàng xuất phát?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmStart(false)}
                          className="sr-btn sr-btn-sm sr-btn-secondary"
                        >
                          Quay lại
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleStartTrip}
                          className="sr-btn sr-btn-sm sr-btn-primary"
                        >
                          {busy ? "Đang xử lý..." : "Xác nhận bắt đầu"}
                        </button>
                      </div>
                    </div>
                  )}

                  {!canStart && (
                    <p className="text-xs text-[var(--sr-text-muted)] m-0">
                      Chỉ có thể điểm danh xuất phát và bắt đầu chuyến trong ngày khởi hành (tối đa 2 giờ trước giờ xuất phát).
                    </p>
                  )}
                  {canStart && (stats.pending > 0 || stats.departed === 0) && (
                    <p className="text-xs text-[var(--sr-warn)] m-0">
                      Cần điểm danh toàn bộ thành viên và có ít nhất 1 người có mặt/đến trễ trước khi bắt đầu chuyến.
                    </p>
                  )}
                </div>
              )}

              {/* Step 3: Finish Trip */}
              {!isClosed && isActive && (
                <div className="border-t border-[var(--sr-border)] pt-4 flex flex-col gap-3">
                  {!finishFormOpen ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (stats.unresolved > 0) {
                            setError(
                              `Còn ${stats.unresolved} người chưa xác nhận đã về, bàn giao hoặc không tham gia.`
                            );
                            return;
                          }
                          setError("");
                          setFinishFormOpen(true);
                        }}
                        className="sr-btn sr-btn-primary"
                      >
                        <Flag size={15} aria-hidden="true" />
                        <span>Kết thúc chuyến &amp; Hoàn thành toàn bộ đơn</span>
                      </button>
                      {stats.unresolved > 0 && (
                        <span className="text-xs text-[var(--sr-warn)]">
                          Còn {stats.unresolved} thành viên cần xác nhận ở tab Thành viên.
                        </span>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={handleFinishTrip}
                      className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-4 flex flex-col gap-3"
                    >
                      <label className="sr-field">
                        <span className="sr-field-label">Báo cáo kết thúc chuyến</span>
                        <textarea
                          rows={3}
                          className="sr-input"
                          placeholder="Tình hình đoàn, sự cố và nội dung bàn giao..."
                          value={tripReport}
                          onChange={(e) => setTripReport(e.target.value)}
                          maxLength={3000}
                        />
                      </label>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setFinishFormOpen(false)}
                          className="sr-btn sr-btn-sm sr-btn-secondary"
                        >
                          Hủy
                        </button>
                        <button type="submit" disabled={busy} className="sr-btn sr-btn-sm sr-btn-primary">
                          <Check size={14} aria-hidden="true" />
                          <span>{busy ? "Đang hoàn thành..." : "Xác nhận kết thúc & Hoàn thành"}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          ) : tab === "people" ? (
            <div className="flex flex-col gap-3.5">
              {/* Mobile-style Member Progress Header */}
              <div className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-accent-soft)]/35 p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--sr-text-primary)]">
                    {stats.departed}/{participants.length} có mặt lúc xuất phát · {stats.pending} chưa điểm danh
                  </span>
                  <strong className="sr-tabular">
                    {stats.unresolved === 0 && participants.length > 0
                      ? "Đủ điều kiện kết thúc"
                      : `Còn ${stats.unresolved} chưa chốt`}
                  </strong>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--sr-border)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--sr-accent)] transition-all"
                    style={{
                      width: `${
                        participants.length
                          ? Math.round((stats.departed / participants.length) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {!isClosed && !isActive && !canStart && schedule && (
                <div className="sr-callout sr-callout-warn text-xs">
                  <Clock size={15} className="shrink-0" aria-hidden="true" />
                  <span>
                    Chuyến khởi hành ngày <strong>{formatViDate(schedule.departure_date)}</strong> ({schedule.time_slot}).
                    Điểm danh xuất phát sẽ mở trong ngày đi (tối đa 2 giờ trước giờ xuất phát); hiện tại bạn có thể xem và chỉnh sửa thông tin từng thành viên.
                  </span>
                </div>
              )}

              {/* Search + Sort + Filter chips matching Mobile */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="sr-search-box !flex flex-1 min-w-[14rem]">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Tìm tên hoặc số điện thoại"
                    placeholder="Tìm tên hoặc số điện thoại..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Sắp xếp thành viên"
                  className="sr-input !w-auto !min-h-[2.125rem] !py-1 text-xs"
                  value={peopleSort}
                  onChange={(e) => setPeopleSort(e.target.value)}
                >
                  <option value="pending">Chưa điểm danh trước</option>
                  <option value="name">Họ tên: A → Z</option>
                  <option value="name_desc">Họ tên: Z → A</option>
                  <option value="booking">Theo nhóm đặt vé</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  ["all", `Tất cả (${participants.length})`],
                  ["pending", `Chưa điểm danh (${stats.pending})`],
                  ["present", "Có mặt"],
                  ["resolved", "Đã xác nhận kết thúc"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPeopleFilter(key)}
                    className={`sr-btn sr-btn-sm ${
                      peopleFilter === key ? "sr-btn-primary" : "sr-btn-secondary"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredPeople.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--sr-text-muted)]">
                  Chưa có thành viên nào thuộc đơn đã thanh toán trên chuyến này.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {filteredPeople.map((person) => {
                    const latest = person.latest_attendance;
                    const latestLabel = latest?.status
                      ? ATTENDANCE_LABELS[latest.status] || latest.status
                      : "Chưa điểm danh";
                    const isAttOpen = attForm?.participantId === person.id && attForm?.stage !== "checkpoint";
                    const isEditOpen = editForm?.id === person.id;
                    const logsOpen = expandedLogsId === person.id;
                    const targetStage = isActive ? "return" : "departure";
                    const stageChoices = STAGE_CHOICES[targetStage];

                    return (
                      <article
                        key={person.id}
                        className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-3.5 flex flex-col gap-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm text-[var(--sr-text-primary)]">
                                {participantName(person)}
                              </strong>
                              <span className={`sr-badge ${statusBadgeClass(latest?.status)}`}>
                                <span className="sr-badge-dot" aria-hidden="true" />
                                <span>{latestLabel}</span>
                              </span>
                            </div>
                            <div className="text-xs text-[var(--sr-text-muted)] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                              <span>
                                Nhóm #{person.order_item_id} · Khách {person.participant_no}
                              </span>
                              {person.phone && (
                                <span className="inline-flex items-center gap-1 sr-tabular">
                                  <Phone size={11} aria-hidden="true" /> {person.phone}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {!isClosed && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setEditForm(null);
                                    setAttForm(
                                      isAttOpen
                                        ? null
                                        : {
                                            participantId: person.id,
                                            stage: targetStage,
                                            checkpointId: null,
                                            status: stageChoices[0],
                                            note: "",
                                          }
                                    );
                                  }}
                                  className="sr-btn sr-btn-sm sr-btn-primary"
                                >
                                  <UserCheck size={13} aria-hidden="true" />
                                  <span>{isActive ? "Xác nhận về / rời đoàn" : "Điểm danh"}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setAttForm(null);
                                    setEditForm(
                                      isEditOpen
                                        ? null
                                        : {
                                            id: person.id,
                                            full_name: person.full_name || "",
                                            phone: person.phone || "",
                                            emergency_contact_name: person.emergency_contact_name || "",
                                            emergency_contact_phone: person.emergency_contact_phone || "",
                                            special_notes: person.special_notes || "",
                                          }
                                    );
                                  }}
                                  className="sr-btn sr-btn-sm sr-btn-secondary"
                                  title="Cập nhật thông tin thành viên"
                                >
                                  <Edit3 size={13} aria-hidden="true" />
                                </button>
                              </>
                            )}
                            {(person.attendance_logs || []).length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedLogsId(logsOpen ? null : person.id)}
                                className="sr-btn sr-btn-sm sr-btn-ghost"
                              >
                                Lịch sử ({person.attendance_logs.length})
                              </button>
                            )}
                          </div>
                        </div>

                        {isAttOpen && (
                          <form
                            onSubmit={handleSaveAttendance}
                            className="rounded-[var(--sr-radius-md)] border border-[var(--sr-accent)]/40 bg-[var(--sr-bg-page)] p-3 flex flex-col gap-2.5"
                          >
                            <div className="flex flex-wrap gap-1.5">
                              {stageChoices.map((choice) => (
                                <button
                                  key={choice}
                                  type="button"
                                  onClick={() => setAttForm({ ...attForm, status: choice })}
                                  className={`sr-btn sr-btn-sm ${
                                    attForm.status === choice ? "sr-btn-primary" : "sr-btn-secondary"
                                  }`}
                                >
                                  {ATTENDANCE_LABELS[choice]}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              className="sr-input text-xs"
                              placeholder={
                                attForm.status === "early_return"
                                  ? "Ghi rõ người nhận bàn giao, thời gian và lý do về sớm (bắt buộc)"
                                  : attForm.status === "left_group"
                                  ? "Ghi rõ lý do hoặc tình trạng thành viên (bắt buộc)"
                                  : "Ghi chú điểm danh (không bắt buộc)"
                              }
                              value={attForm.note}
                              onChange={(e) => setAttForm({ ...attForm, note: e.target.value })}
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAttForm(null)}
                                className="sr-btn sr-btn-sm sr-btn-secondary"
                              >
                                Hủy
                              </button>
                              <button type="submit" disabled={busy} className="sr-btn sr-btn-sm sr-btn-primary">
                                {busy ? "Đang lưu..." : "Lưu điểm danh"}
                              </button>
                            </div>
                          </form>
                        )}

                        {isEditOpen && (
                          <form
                            onSubmit={handleSaveParticipant}
                            className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-3 grid gap-2 sm:grid-cols-2"
                          >
                            <input
                              type="text"
                              className="sr-input text-xs"
                              placeholder="Họ tên thành viên *"
                              value={editForm.full_name}
                              onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                            />
                            <input
                              type="text"
                              className="sr-input text-xs"
                              placeholder="Số điện thoại"
                              value={editForm.phone}
                              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                            />
                            <input
                              type="text"
                              className="sr-input text-xs"
                              placeholder="Người liên hệ khẩn cấp"
                              value={editForm.emergency_contact_name}
                              onChange={(e) =>
                                setEditForm({ ...editForm, emergency_contact_name: e.target.value })
                              }
                            />
                            <input
                              type="text"
                              className="sr-input text-xs"
                              placeholder="SĐT khẩn cấp"
                              value={editForm.emergency_contact_phone}
                              onChange={(e) =>
                                setEditForm({ ...editForm, emergency_contact_phone: e.target.value })
                              }
                            />
                            <input
                              type="text"
                              className="sr-input text-xs sm:col-span-2"
                              placeholder="Ghi chú sức khỏe / lưu ý"
                              value={editForm.special_notes}
                              onChange={(e) => setEditForm({ ...editForm, special_notes: e.target.value })}
                            />
                            <div className="sm:col-span-2 flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditForm(null)}
                                className="sr-btn sr-btn-sm sr-btn-secondary"
                              >
                                Hủy
                              </button>
                              <button type="submit" disabled={busy} className="sr-btn sr-btn-sm sr-btn-primary">
                                {busy ? "Đang lưu..." : "Lưu thông tin"}
                              </button>
                            </div>
                          </form>
                        )}

                        {logsOpen && (
                          <div className="border-t border-[var(--sr-border)] pt-2 flex flex-col gap-1 text-[11px] text-[var(--sr-text-secondary)]">
                            {(person.attendance_logs || []).map((log, idx) => (
                              <div key={`${log.confirmed_at || idx}_${idx}`} className="flex flex-wrap justify-between gap-2">
                                <span>
                                  <strong>{STAGE_LABELS[log.stage] || log.stage}</strong>:{" "}
                                  {ATTENDANCE_LABELS[log.status] || log.status}
                                  {log.note ? ` — ${log.note}` : ""}
                                </span>
                                <span className="sr-tabular text-[var(--sr-text-muted)]">
                                  {formatDateTime(log.confirmed_at)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Route & Checkpoint tab matching Mobile _route() */
            <div className="flex flex-col gap-3">
              {tripData.route && (
                <div className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-3 text-xs flex flex-wrap gap-4">
                  <span>
                    Quãng đường: <strong>{tripData.route.total_distance_km ?? "—"} km</strong>
                  </span>
                  <span>
                    Độ cao tăng: <strong>{tripData.route.elevation_gain_m ?? "—"} m</strong>
                  </span>
                </div>
              )}

              {checkpoints.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--sr-text-muted)]">
                  Tuyến tour chưa thiết lập checkpoint chi tiết.
                </p>
              ) : (
                checkpoints.map((cp) => {
                  const cpId = Number(cp.id);
                  const arrivedCount = participants.filter((p) =>
                    (p.attendance_logs || []).some(
                      (l) => Number(l.checkpoint_id) === cpId && l.status === "present"
                    )
                  ).length;
                  const unresolvedPeople = participants.filter((p) => !isParticipantResolved(p));

                  return (
                    <div
                      key={cp.id}
                      className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-3.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-xs">
                          <MapPin size={14} className="text-[var(--sr-accent)]" aria-hidden="true" />
                          <span>
                            {cp.order_index}. {cp.name}
                          </span>
                        </div>
                        <span className="text-xs sr-tabular text-[var(--sr-text-muted)]">
                          {arrivedCount}/{participants.length} người đã đến
                        </span>
                      </div>
                      {cp.description && (
                        <p className="text-xs text-[var(--sr-text-muted)] m-0">{cp.description}</p>
                      )}
                      {isActive && !isClosed && unresolvedPeople.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {unresolvedPeople.map((person) => {
                            const arrived = (person.attendance_logs || []).some(
                              (l) => Number(l.checkpoint_id) === cpId && l.status === "present"
                            );
                            const isCpFormOpen =
                              attForm?.participantId === person.id &&
                              attForm?.stage === "checkpoint" &&
                              attForm?.checkpointId === cpId;
                            return (
                              <div key={person.id} className="flex flex-col gap-1">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    setAttForm(
                                      isCpFormOpen
                                        ? null
                                        : {
                                            participantId: person.id,
                                            stage: "checkpoint",
                                            checkpointId: cpId,
                                            status: "present",
                                            note: "",
                                          }
                                    )
                                  }
                                  className={`sr-btn sr-btn-sm ${
                                    arrived ? "sr-btn-primary" : "sr-btn-secondary"
                                  }`}
                                >
                                  {arrived && <Check size={12} aria-hidden="true" />}
                                  <span>{participantName(person)}</span>
                                </button>
                                {isCpFormOpen && (
                                  <form
                                    onSubmit={handleSaveAttendance}
                                    className="rounded-[var(--sr-radius-md)] border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2 flex flex-wrap items-center gap-1.5"
                                  >
                                    {STAGE_CHOICES.checkpoint.map((choice) => (
                                      <button
                                        key={choice}
                                        type="button"
                                        onClick={() => setAttForm({ ...attForm, status: choice })}
                                        className={`sr-btn sr-btn-sm ${
                                          attForm.status === choice ? "sr-btn-primary" : "sr-btn-secondary"
                                        }`}
                                      >
                                        {ATTENDANCE_LABELS[choice]}
                                      </button>
                                    ))}
                                    <input
                                      type="text"
                                      className="sr-input text-xs !w-44"
                                      placeholder="Ghi chú"
                                      value={attForm.note}
                                      onChange={(e) => setAttForm({ ...attForm, note: e.target.value })}
                                    />
                                    <button type="submit" disabled={busy} className="sr-btn sr-btn-sm sr-btn-primary">
                                      Lưu
                                    </button>
                                  </form>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Footer quick shortcut between People & Overview */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sr-border)] px-5 py-3 bg-[var(--sr-bg-surface)]">
          <span className="text-xs text-[var(--sr-text-muted)]">
            Luồng 3 bước đồng bộ Mobile: Điểm danh xuất phát → Bắt đầu chuyến → Điểm danh về &amp; Kết thúc.
          </span>
          <div className="flex items-center gap-2">
            {tab !== "overview" && (
              <button
                type="button"
                onClick={() => setTab("overview")}
                className="sr-btn sr-btn-sm sr-btn-primary"
              >
                {isActive ? "Sang bước Kết thúc chuyến" : "Sang bước Bắt đầu chuyến"}
              </button>
            )}
            <button type="button" onClick={onClose} className="sr-btn sr-btn-sm sr-btn-secondary">
              Đóng
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default VendorTripAttendanceModal;
