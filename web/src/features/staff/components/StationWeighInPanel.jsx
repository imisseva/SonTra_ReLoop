import React, { useEffect, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { Check, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { api } from "../../../lib/axios";
import { useAppQuery } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { extractErrorMessage } from "../../../utils/apiError";
import { resolveMediaUrl } from "../../../utils/mediaUrl";

export default function StationWeighInPanel({
  queueItems: externalQueueItems = null,
  onAfterReview = null,
  onAfterWeighIn = null,
}) {
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const [stationTourId, setStationTourId] = useState("");
  const [stationBookingKey, setStationBookingKey] = useState("");
  const [stationMissionId, setStationMissionId] = useState("");
  const [stationWeight, setStationWeight] = useState("");
  const [stationNote, setStationNote] = useState("");
  const [submittingWeighIn, setSubmittingWeighIn] = useState(false);

  const [rejectAttemptId, setRejectAttemptId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [attemptWeights, setAttemptWeights] = useState({});
  const [reviewingId, setReviewingId] = useState(null);

  const usesExternalQueue = Array.isArray(externalQueueItems);

  const stationQuery = useAppQuery({
    queryKey: [...qk.adminMissions(), "station-context"],
    queryFn: async ({ signal }) => {
      const res = await api.get("/challenging/missions/station-context/", { signal });
      if (res.data?.data && typeof res.data.data === "object") {
        return {
          tours: Array.isArray(res.data.data.tours) ? res.data.data.tours : [],
          global_trash_missions: Array.isArray(res.data.data.global_trash_missions)
            ? res.data.data.global_trash_missions
            : [],
        };
      }
      return { tours: [], global_trash_missions: [] };
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  const internalQueueQuery = useAppQuery({
    queryKey: [...qk.adminMissions(), "station-review-queue"],
    enabled: !usesExternalQueue,
    queryFn: async ({ signal }) => {
      const res = await api.get("/challenging/missions/review-queue/", { signal });
      return Array.isArray(res.data?.results) ? res.data.results : [];
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  const queueItems = usesExternalQueue
    ? externalQueueItems
    : Array.isArray(internalQueueQuery.data)
      ? internalQueueQuery.data
      : [];

  const stationTours = Array.isArray(stationQuery.data?.tours) ? stationQuery.data.tours : [];
  const globalTrashMissions = Array.isArray(stationQuery.data?.global_trash_missions)
    ? stationQuery.data.global_trash_missions
    : [];
  const selectedStationTour =
    stationTours.find((t) => String(t.id) === String(stationTourId)) || stationTours[0] || null;
  const stationParticipants = Array.isArray(selectedStationTour?.participants)
    ? selectedStationTour.participants
    : [];
  const stationMissions =
    Array.isArray(selectedStationTour?.trash_missions) && selectedStationTour.trash_missions.length
      ? selectedStationTour.trash_missions
      : globalTrashMissions;
  const selectedStationMission =
    stationMissions.find((m) => String(m.id) === String(stationMissionId)) ||
    stationMissions[0] ||
    null;
  const selectedParticipant =
    stationParticipants.find(
      (p) => `${p.order_vendor_id}:${p.customer_id}` === String(stationBookingKey)
    ) ||
    stationParticipants[0] ||
    null;
  const participantCompletedIds = Array.isArray(selectedParticipant?.completed_challenge_ids)
    ? selectedParticipant.completed_challenge_ids
    : [];
  const participantAlreadyCompleted = Boolean(
    selectedParticipant &&
      selectedStationMission &&
      participantCompletedIds.includes(selectedStationMission.id)
  );

  useEffect(() => {
    if (
      stationTours.length > 0 &&
      !stationTours.some((t) => String(t.id) === String(stationTourId))
    ) {
      setStationTourId(String(stationTours[0].id));
    }
  }, [stationTours, stationTourId]);

  useEffect(() => {
    if (!selectedStationTour) {
      setStationBookingKey("");
      return;
    }
    const list = selectedStationTour.participants || [];
    const exists = list.some(
      (p) => `${p.order_vendor_id}:${p.customer_id}` === String(stationBookingKey)
    );
    if (!exists) {
      const first = list[0];
      setStationBookingKey(first ? `${first.order_vendor_id}:${first.customer_id}` : "");
    }
  }, [selectedStationTour, stationBookingKey]);

  useEffect(() => {
    if (
      stationMissions.length > 0 &&
      !stationMissions.some((m) => String(m.id) === String(stationMissionId))
    ) {
      setStationMissionId(String(stationMissions[0].id));
    } else if (stationMissions.length === 0 && stationMissionId) {
      setStationMissionId("");
    }
  }, [stationMissions, stationMissionId]);

  const refreshStationData = async () => {
    setActionError("");
    await Promise.all([
      stationQuery.refetch(),
      !usesExternalQueue ? internalQueueQuery.refetch() : Promise.resolve(),
    ]);
  };

  const handleStationWeighInSubmit = async (e) => {
    e.preventDefault();
    if (submittingWeighIn) return;
    setActionError("");
    setNotice("");

    if (!selectedStationTour || !selectedParticipant) {
      setActionError("Vui lòng chọn tour và du khách đã đặt tour.");
      return;
    }
    const parsedWeight = Number(stationWeight);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setActionError("Vui lòng nhập số kg rác lớn hơn 0.");
      return;
    }

    setSubmittingWeighIn(true);
    try {
      const res = await api.post("/challenging/missions/station-weigh-in/", {
        tour_id: selectedStationTour.id,
        customer_id: selectedParticipant.customer_id,
        order_vendor_id: selectedParticipant.order_vendor_id,
        ...(selectedStationMission ? { challenge_id: selectedStationMission.id } : {}),
        weight_kg: parsedWeight,
        note: stationNote.trim(),
      });
      const data = res.data || {};
      const certPart = data.certificate_code ? ` · Chứng nhận: ${data.certificate_code}` : "";
      const badgePart = data.badge_name ? ` · Huy hiệu: ${data.badge_name}` : "";
      setNotice(
        (data.message || "Đã xác nhận cân rác và hoàn thành nhiệm vụ cho du khách.") +
          badgePart +
          certPart
      );
      setStationWeight("");
      setStationNote("");
      await refreshStationData();
      if (typeof onAfterWeighIn === "function") {
        await onAfterWeighIn(data);
      }
    } catch (err) {
      setActionError(extractErrorMessage(err, "Không thể ghi nhận cân rác tại trạm."));
    } finally {
      setSubmittingWeighIn(false);
    }
  };

  const handleReviewAttempt = async (item, decision, reasonText = "") => {
    if (reviewingId) return;
    setReviewingId(item.id);
    setActionError("");
    setNotice("");
    try {
      await api.post(`/challenging/missions/attempts/${item.id}/review/`, {
        decision,
        reason: reasonText.trim(),
        ...(decision === "approved" && String(attemptWeights[item.id] || "").trim()
          ? { weight_kg: String(attemptWeights[item.id]).trim() }
          : {}),
      });
      setRejectAttemptId(null);
      setRejectReason("");
      setNotice(
        decision === "approved"
          ? `Đã duyệt minh chứng "${item.title}" và cộng điểm cho du khách.`
          : `Đã từ chối minh chứng "${item.title}".`
      );
      if (typeof onAfterReview === "function") {
        await onAfterReview(item, decision);
      }
      await refreshStationData();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Không thể xử lý minh chứng."));
    } finally {
      setReviewingId(null);
    }
  };

  const displayError =
    actionError ||
    (stationQuery.isError && stationQuery.data === undefined
      ? extractErrorMessage(
          stationQuery.error,
          "Không tải được danh sách tour & du khách (kiểm tra backend đã khởi động lại chưa)."
        )
      : "");

  return (
    <div className="flex flex-col gap-5">
      {displayError && (
        <p role="alert" className="sr-callout sr-callout-urgent m-0">
          {displayError}
        </p>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--sr-accent-ink)]"
        >
          {notice}
        </div>
      )}

      <form
        onSubmit={handleStationWeighInSubmit}
        className="rounded-2xl border border-[var(--sr-border)] bg-white p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--sr-border)]">
          <div>
            <h3 className="text-lg font-bold text-[var(--sr-text-primary)] m-0">
              Cân rác &amp; xác nhận nhiệm vụ tại trạm
            </h3>
            <p className="m-0 mt-1 text-xs text-[var(--sr-text-secondary)]">
              Chọn tour du khách tham gia, chọn du khách và nhập số kg rác cân được để xác nhận hoàn thành nhiệm vụ nhặt rác, cộng RE-Points &amp; mở khóa huy hiệu ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshStationData}
            className="sr-btn sr-btn-secondary sr-btn-sm shrink-0"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Làm mới danh sách</span>
          </button>
        </div>

        {!stationTours.length ? (
          <p className="m-0 text-xs text-[var(--sr-text-muted)]">
            {stationQuery.isPending
              ? "Đang tải danh sách tour và du khách..."
              : "Chưa có tour nào có du khách đặt vé đã thanh toán."}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="sr-field">
              <label htmlFor="station-tour-select" className="sr-field-label">
                1. Chọn tuyến tour *
              </label>
              <select
                id="station-tour-select"
                className="sr-input !bg-white !border-[var(--sr-border-strong)]"
                value={selectedStationTour ? String(selectedStationTour.id) : ""}
                onChange={(e) => setStationTourId(e.target.value)}
              >
                {stationTours.map((tour) => (
                  <option key={tour.id} value={String(tour.id)}>
                    {tour.title} ({tour.participants?.length || 0} lượt khách)
                  </option>
                ))}
              </select>
            </div>

            <div className="sr-field">
              <label htmlFor="station-participant-select" className="sr-field-label">
                2. Chọn du khách trong tour *
              </label>
              <select
                id="station-participant-select"
                className="sr-input !bg-white !border-[var(--sr-border-strong)]"
                value={
                  selectedParticipant
                    ? `${selectedParticipant.order_vendor_id}:${selectedParticipant.customer_id}`
                    : ""
                }
                onChange={(e) => setStationBookingKey(e.target.value)}
              >
                {stationParticipants.map((p) => {
                  const key = `${p.order_vendor_id}:${p.customer_id}`;
                  const done =
                    selectedStationMission &&
                    (p.completed_challenge_ids || []).includes(selectedStationMission.id);
                  return (
                    <option key={key} value={key}>
                      {p.customer_name} · #{p.order_code}
                      {p.scheduled_date ? ` (${p.scheduled_date})` : ""}
                      {done ? " — Đã hoàn thành" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="sr-field">
              <label htmlFor="station-mission-select" className="sr-field-label">
                3. Nhiệm vụ nhặt rác áp dụng *
              </label>
              {stationMissions.length ? (
                <>
                  <select
                    id="station-mission-select"
                    className="sr-input !bg-white !border-[var(--sr-border-strong)]"
                    value={selectedStationMission ? String(selectedStationMission.id) : ""}
                    onChange={(e) => setStationMissionId(e.target.value)}
                  >
                    {stationMissions.map((m) => (
                      <option key={m.id} value={String(m.id)}>
                        {m.title} (+{m.reward_points} RE-Points
                        {m.target_weight_kg != null ? `, tối thiểu ${m.target_weight_kg} kg` : ""})
                      </option>
                    ))}
                  </select>
                  {selectedStationMission?.badge_name && (
                    <span className="text-[11px] text-[var(--sr-accent-ink)]">
                      Huy hiệu: <strong>{selectedStationMission.badge_name}</strong>
                    </span>
                  )}
                </>
              ) : (
                <p className="m-0 text-xs text-amber-700">
                  Tour này và hệ thống chưa có nhiệm vụ Thu gom rác thải nào đang mở.
                </p>
              )}
            </div>

            <div className="sr-field">
              <label htmlFor="station-weight-input" className="sr-field-label">
                4. Số kg rác cân được (kg) *
              </label>
              <input
                id="station-weight-input"
                type="number"
                step="0.1"
                min="0.01"
                max="500"
                required
                disabled={participantAlreadyCompleted}
                value={stationWeight}
                onChange={(e) => setStationWeight(e.target.value)}
                placeholder="VD: 1.5"
                className="sr-input !bg-white !border-[var(--sr-border-strong)] disabled:!bg-[#f2f4f0]"
              />
            </div>

            <div className="sr-field md:col-span-2">
              <label htmlFor="station-note-input" className="sr-field-label">
                Ghi chú tại trạm (tùy chọn)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="station-note-input"
                  type="text"
                  disabled={participantAlreadyCompleted}
                  value={stationNote}
                  onChange={(e) => setStationNote(e.target.value)}
                  placeholder="VD: Cân tại trạm Bãi Nam, rác nhựa tái chế..."
                  className="sr-input !bg-white !border-[var(--sr-border-strong)] flex-1 min-w-[14rem] disabled:!bg-[#f2f4f0]"
                />
                <button
                  type="submit"
                  disabled={
                    submittingWeighIn ||
                    participantAlreadyCompleted ||
                    !selectedStationTour ||
                    !selectedParticipant
                  }
                  className="sr-btn sr-btn-primary shrink-0"
                >
                  <Check size={15} aria-hidden="true" />
                  <span>
                    {submittingWeighIn
                      ? "Đang ghi nhận..."
                      : participantAlreadyCompleted
                        ? "Du khách đã hoàn thành nhiệm vụ"
                        : selectedStationMission
                          ? "Xác nhận cân rác & hoàn thành nhiệm vụ"
                          : "Ghi nhận cân rác"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </form>

      <div className="bg-white rounded-2xl px-5 py-4 border border-[var(--sr-border)] shadow-2xs flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold m-0 text-[var(--sr-text-primary)]">
            Minh chứng du khách gửi qua ứng dụng ({queueItems.length})
          </h4>
          {!queueItems.length && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sr-text-muted)]">
              <ShieldCheck size={15} className="text-stone-400" aria-hidden="true" />
              <span>Không có minh chứng gửi từ ứng dụng đang chờ duyệt</span>
            </span>
          )}
        </div>

        {queueItems.length > 0 && (
          <div className="sr-grid-2">
            {queueItems.map((item) => {
              const isRejecting = rejectAttemptId === item.id;
              const evidenceUrl = resolveMediaUrl(item.evidence);
              return (
                <article key={item.id} className="sr-card justify-between">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex flex-col gap-1">
                      <h2 className="sr-h2 m-0">{item.title}</h2>
                      <p className="text-xs text-[var(--sr-text-secondary)] m-0">
                        {item.customer?.name} · {item.customer?.email}
                      </p>
                    </div>
                    {evidenceUrl && (
                      <a
                        className="sr-btn sr-btn-sm sr-btn-secondary shrink-0"
                        href={evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Xem ảnh
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--sr-border)]">
                    <input
                      type="number"
                      step="0.1"
                      min="0.01"
                      max="500"
                      aria-label={`Số kg rác thực tế cho ${item.customer?.name || item.title}`}
                      placeholder="Số kg (tùy chọn)"
                      value={attemptWeights[item.id] ?? ""}
                      onChange={(e) =>
                        setAttemptWeights((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="sr-input bg-white w-36 text-xs"
                    />
                    <button
                      type="button"
                      disabled={reviewingId === item.id}
                      className="sr-btn sr-btn-sm sr-btn-primary"
                      onClick={() => handleReviewAttempt(item, "approved")}
                    >
                      <Check size={14} aria-hidden="true" />
                      <span>Duyệt</span>
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === item.id}
                      className="sr-btn sr-btn-sm sr-btn-destructive"
                      onClick={() => {
                        if (isRejecting) {
                          setRejectAttemptId(null);
                          setRejectReason("");
                        } else {
                          setRejectAttemptId(item.id);
                          setRejectReason("");
                        }
                      }}
                    >
                      <XCircle size={14} aria-hidden="true" />
                      <span>Từ chối</span>
                    </button>
                  </div>

                  {isRejecting && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleReviewAttempt(item, "rejected", rejectReason);
                      }}
                      className="flex flex-col gap-2 pt-2 border-t border-[var(--sr-border)]"
                    >
                      <textarea
                        rows={2}
                        required
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Nhập lý do từ chối minh chứng..."
                        className="sr-textarea text-xs bg-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectAttemptId(null);
                            setRejectReason("");
                          }}
                          className="sr-btn sr-btn-ghost sr-btn-sm"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          disabled={reviewingId === item.id}
                          className="sr-btn sr-btn-primary sr-btn-sm"
                        >
                          Xác nhận từ chối
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
