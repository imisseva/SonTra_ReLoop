import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, ImagePlus, Loader, Upload } from "lucide-react";
import RouteMapPicker from "../../../components/common/RouteMapPicker";
import { SaasSelect } from "../../../components/ui/SaasPrimitives";
import { api } from "../../../lib/axios";
import { extractErrorMessage } from "../../../utils/apiError";
import { resolveMediaUrl, validateImageFile } from "../../../utils/imageUpload";
import { buildGuideSelectOptions, findGuideConflict } from "../../../utils/guideSchedule";
import { difficultyLabel } from "../../../lib/chatMessage";

const DEFAULT_COVER =
  "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80";

const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Dễ" },
  { value: "moderate", label: "Trung bình" },
  { value: "challenging", label: "Thử thách" },
];

const TOUR_TYPE_OPTIONS = [
  { value: "shared", label: "A. Ghép đoàn (6–15 khách)" },
  { value: "private", label: "B. Riêng (1–3 khách)" },
  { value: "family", label: "C. Gia đình (2–6 khách)" },
  { value: "group", label: "D. Nhóm bạn (10–15 khách)" },
  { value: "organized", label: "E. Đoàn tổ chức (từ 16 khách)" },
];

const TOUR_TYPE_PAX_DEFAULTS = {
  shared: { min_pax: 6, max_capacity: 15 },
  private: { min_pax: 1, max_capacity: 3 },
  family: { min_pax: 2, max_capacity: 6, difficulty_level: "easy" },
  group: { min_pax: 10, max_capacity: 15 },
  organized: { min_pax: 16, max_capacity: 30 },
};

const ALLOWED_ROUTE_OPTIONS = [
  { value: "TS", label: "TS – Tiên Sa – Suối Ôm – Đỉnh Bàn Cờ" },
  { value: "BB", label: "BB – Đỉnh Bàn Cờ – Bãi Bắc" },
  { value: "CD", label: "CD – Ngã ba Bãi Bắc – Cây Đa Di sản" },
];

const TIME_SLOT_OPTIONS = [
  { value: "06:00 - 10:30", label: "06:00 - 10:30 (Buổi sáng)" },
  { value: "07:30 - 11:30", label: "07:30 - 11:30 (Sáng muộn)" },
  { value: "13:30 - 17:30", label: "13:30 - 17:30 (Buổi chiều)" },
  { value: "14:30 - 18:30", label: "14:30 - 18:30 (Ngắm hoàng hôn)" },
];

const getUpcomingDate = (daysAhead = 2) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split("T")[0];
};

const DEFAULT_TOUR_FORM = {
  title: "",
  description: "",
  price: 230000,
  floor_price: 170000,
  min_pax: 6,
  max_capacity: 15,
  min_age: 6,
  tour_type: "shared",
  route_code: "TS",
  difficulty_level: "moderate",
  duration_hours: 4.5,
  cover_image_url: DEFAULT_COVER,
  start_point: "Chân dốc Hoàng Sa, Thọ Quang, Đà Nẵng",
  end_point: "Đỉnh Bàn Cờ (độ cao 700m)",
  total_distance_km: 4.5,
  elevation_gain_m: 350,
  checkpoints: [],
  coordinates: [],
  initial_date: getUpcomingDate(2),
  initial_time: "06:00 - 10:30",
  guide_id: "",
};

const STEPS = ["Thông tin", "Lộ trình", "Khởi hành"];

function hashDraft(draft) {
  const raw = JSON.stringify(draft || {});
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function draftStorageKey(sessionId, messageIndex, index, draft) {
  return `reloop_tour_draft_created:${sessionId || "anon"}:${messageIndex}:${index}:${hashDraft(draft)}`;
}

function readCreated(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function buildInitialForm(draft) {
  const difficulty = DIFFICULTY_OPTIONS.some((option) => option.value === draft.difficulty_level)
    ? draft.difficulty_level
    : DEFAULT_TOUR_FORM.difficulty_level;
  const maxCapacity = Number(draft.max_capacity) > 0 ? Number(draft.max_capacity) : DEFAULT_TOUR_FORM.max_capacity;
  const tourType = TOUR_TYPE_OPTIONS.some((option) => option.value === draft.tour_type)
    ? draft.tour_type
    : DEFAULT_TOUR_FORM.tour_type;
  return {
    ...DEFAULT_TOUR_FORM,
    checkpoints: [],
    coordinates: [],
    tour_type: tourType,
    title: draft.title || "",
    description: draft.description || "",
    difficulty_level: difficulty,
    duration_hours: draft.duration_hours ?? DEFAULT_TOUR_FORM.duration_hours,
    price: draft.price ?? DEFAULT_TOUR_FORM.price,
    max_capacity: maxCapacity,
    min_pax: draft.min_pax ?? Math.min(DEFAULT_TOUR_FORM.min_pax, maxCapacity),
    min_age: draft.min_age ?? DEFAULT_TOUR_FORM.min_age,
    floor_price: draft.floor_price ?? DEFAULT_TOUR_FORM.floor_price,
    route_code: draft.route_code || DEFAULT_TOUR_FORM.route_code,
    cover_image_url: draft.cover_image_url || DEFAULT_TOUR_FORM.cover_image_url,
  };
}

function createErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (data?.code) {
    const fieldHint = data.field ? ` (${data.field})` : "";
    return `[${data.code}] ${data.message || fallback}${fieldHint}`;
  }
  return extractErrorMessage(error, fallback);
}

/**
 * Bản nháp trải nghiệm hiển thị ngay trong chat.
 * Cho phép vendor hoàn thiện đủ 3 bước tạo giống form tạo trải nghiệm thường
 * (thông tin → lộ trình/checkpoint → ngày giờ khởi hành) ngay trong chatbox;
 * chỉ gọi API tạo tour khi bấm "Tạo trải nghiệm".
 * Chỉ hiện nút hành động khi đây là message mới nhất và chưa tạo.
 * Trạng thái "đã tạo" được lưu localStorage để reload/điều hướng không mở lại form.
 */
export default function TourDraftCard({
  draft = {},
  index = 0,
  messageIndex = 0,
  sessionId = "",
  isLatest = false,
}) {
  const storageKey = useMemo(
    () => draftStorageKey(sessionId, messageIndex, index, draft),
    [sessionId, messageIndex, index, draft],
  );
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => buildInitialForm(draft));
  const [guides, setGuides] = useState([]);
  const [guideSchedules, setGuideSchedules] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverUploadError, setCoverUploadError] = useState("");
  const [created, setCreated] = useState(() => readCreated(storageKey));

  useEffect(() => {
    const stored = readCreated(storageKey);
    if (stored) setCreated(stored);
  }, [storageKey]);

  useEffect(() => {
    let active = true;
    api
      .get("/vendors/guides/")
      .then((response) => {
        if (active) {
          setGuides((response.data?.data || []).filter((g) => g.status === "active"));
        }
      })
      .catch(() => {});
    api
      .get("/vendors/guides/schedules/")
      .then((response) => {
        if (active && Array.isArray(response.data?.data?.schedules)) {
          setGuideSchedules(response.data.data.schedules);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const guideOptions = useMemo(
    () =>
      buildGuideSelectOptions(guides, guideSchedules, {
        departureDate: form.initial_date,
        timeSlot: form.initial_time,
      }),
    [guides, guideSchedules, form.initial_date, form.initial_time],
  );

  const selectedGuideConflict = useMemo(
    () =>
      form.guide_id
        ? findGuideConflict(guideSchedules, {
            guideId: form.guide_id,
            departureDate: form.initial_date,
            timeSlot: form.initial_time,
          })
        : null,
    [guideSchedules, form.guide_id, form.initial_date, form.initial_time],
  );

  const update = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleTourTypeChange = (value) => {
    const defaults = TOUR_TYPE_PAX_DEFAULTS[value] || {};
    setForm((prev) => ({
      ...prev,
      tour_type: value,
      ...defaults,
    }));
  };

  const handleCoverImageChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setCoverUploadError(validationError);
      return;
    }

    setUploadingCover(true);
    setCoverUploadError("");
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await api.post("/vendors/tours/upload-image/", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploadedUrl = res.data?.data?.url || res.data?.url || "";
      if (!uploadedUrl) {
        throw new Error("Không nhận được đường dẫn ảnh sau khi tải lên.");
      }
      setForm((prev) => ({ ...prev, cover_image_url: uploadedUrl }));
    } catch (err) {
      setCoverUploadError(
        extractErrorMessage(err, "Không thể tải ảnh lên. Vui lòng thử lại.")
      );
    } finally {
      setUploadingCover(false);
    }
  };

  const goNext = () => {
    setError("");
    if (step === 1 && !String(form.title).trim()) {
      setError("Vui lòng nhập tên trải nghiệm.");
      return;
    }
    setStep((current) => Math.min(3, current + 1));
  };

  const goBack = () => {
    setError("");
    setStep((current) => Math.max(1, current - 1));
  };

  const handleCreate = async () => {
    setError("");
    if (!String(form.title).trim()) {
      setError("Vui lòng nhập tên trải nghiệm.");
      return;
    }
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 1000) {
      setError("Giá tour phải từ 1.000 đ.");
      return;
    }
    if (selectedGuideConflict) {
      setError(
        `HDV đang bận lịch "${selectedGuideConflict.tourTitle}" (${selectedGuideConflict.timeLabel}). Vui lòng chọn HDV khác hoặc đổi khung giờ.`,
      );
      return;
    }
    setSaving(true);
    try {
      const selectedGuide = guides.find((g) => String(g.id) === String(form.guide_id));
      const payload = {
        title: String(form.title).trim(),
        description:
          String(form.description || "").trim() ||
          "Trải nghiệm trekking sinh thái bán đảo Sơn Trà cùng hướng dẫn viên địa phương.",
        price,
        base_price: price,
        floor_price: Number(form.floor_price || 170000),
        min_pax: Number(form.min_pax || 1),
        max_pax: Number(form.max_capacity || 15),
        min_age: Number(form.min_age || 6),
        max_capacity: Number(form.max_capacity || 15),
        tour_type: form.tour_type || "shared",
        route_code: form.route_code || "TS",
        difficulty_level: form.difficulty_level,
        duration_hours: Number(form.duration_hours) || 4.5,
        cover_image_url: form.cover_image_url || DEFAULT_COVER,
        start_point: form.start_point,
        end_point: form.end_point,
        total_distance_km: Number(form.total_distance_km) || 4.5,
        elevation_gain_m: Number(form.elevation_gain_m) || 0,
        checkpoints: form.checkpoints || [],
        coordinates: form.coordinates || [],
        initial_schedule: {
          departure_date: String(form.initial_date).split("-").reverse().join("/"),
          time_slot: form.initial_time,
          guide_id: form.guide_id ? Number(form.guide_id) : null,
          guide_name: selectedGuide?.name || "",
        },
      };
      const response = await api.post("/vendors/tours/", payload);
      if (response.data?.status === "success") {
        const createdInfo = response.data.data || { title: payload.title };
        setCreated(createdInfo);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(createdInfo));
        } catch {
          // localStorage unavailable: in-session state still prevents duplicates.
        }
      } else {
        setError(createErrorMessage(response, "Không thể tạo trải nghiệm."));
      }
    } catch (err) {
      setError(createErrorMessage(err, "Không thể tạo trải nghiệm. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };

  // Đã tạo: chỉ hiện xác nhận, không còn nút tạo.
  if (created) {
    return (
      <div className="flex flex-col gap-2 p-4 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)]">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sr-text-primary)]">
          <CheckCircle2 size={15} className="text-[var(--sr-accent)]" aria-hidden="true" />
          Đã tạo trải nghiệm “{created.title || form.title}”
        </div>
        <p className="text-xs text-[var(--sr-text-muted)] m-0">
          Trải nghiệm đang chờ Ban Quản Lý phê duyệt.
        </p>
      </div>
    );
  }

  // Message cũ hơn (đã có tin nhắn mới) hoặc không phải message mới nhất:
  // bỏ toàn bộ nút hành động, chỉ hiện tóm tắt.
  if (!isLatest) {
    return (
      <div className="flex flex-col gap-1 p-3 rounded-xl border border-dashed border-[var(--sr-border)] bg-[var(--sr-bg-page)] opacity-80">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sr-text-muted)]">
          <ClipboardList size={13} aria-hidden="true" />
          Bản nháp trải nghiệm
        </div>
        <div className="text-sm font-semibold text-[var(--sr-text-primary)]">
          {form.title || "Trải nghiệm mới"}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--sr-text-muted)]">
          <span>{difficultyLabel(form.difficulty_level)}</span>
          <span>{form.duration_hours} giờ</span>
          <span>{Number(form.price).toLocaleString("vi-VN")} đ</span>
          <span>Tối đa {form.max_capacity} khách</span>
          <span>Tuyến {form.route_code}</span>
        </div>
        <p className="text-xs text-[var(--sr-text-muted)] m-0">
          Bản nháp đã cũ — hãy nhắn lại để tạo bản nháp mới.
        </p>
      </div>
    );
  }

  return (
    <div
      key={index}
      className="flex flex-col gap-3 p-4 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center">
            <ClipboardList size={13} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold text-[var(--sr-text-primary)]">
            Bản nháp trải nghiệm
          </span>
        </div>
        <span className="text-xs text-[var(--sr-text-muted)]">
          Bước {step}/3 · {STEPS[step - 1]}
        </span>
      </div>

      {step === 1 && (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
            Tên trải nghiệm
            <input
              type="text"
              value={form.title}
              onChange={update("title")}
              placeholder="Ví dụ: Chinh phục Đỉnh Bàn Cờ - Rừng sương sớm"
              className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Giá niêm yết (VND)
              <input
                type="number"
                min="50000"
                value={form.price}
                onChange={update("price")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Sức chứa tối đa
              <input
                type="number"
                min="1"
                max="50"
                value={form.max_capacity}
                onChange={update("max_capacity")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
            <div className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              <span>Cấp độ khó</span>
              <SaasSelect
                label=""
                value={form.difficulty_level}
                options={DIFFICULTY_OPTIONS}
                onChange={(val) => setForm((prev) => ({ ...prev, difficulty_level: val }))}
              />
            </div>
            <div className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              <span>Phân loại tour</span>
              <SaasSelect
                label=""
                value={form.tour_type}
                options={TOUR_TYPE_OPTIONS}
                onChange={handleTourTypeChange}
              />
            </div>
            <div className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              <span>Tuyến được phép (Sơn Trà)</span>
              <SaasSelect
                label=""
                value={form.route_code}
                options={ALLOWED_ROUTE_OPTIONS}
                onChange={(val) => setForm((prev) => ({ ...prev, route_code: val }))}
              />
            </div>
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Giá sàn (VNĐ/khách)
              <input
                type="number"
                step="1000"
                min="170000"
                value={form.floor_price}
                onChange={update("floor_price")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Số khách tối thiểu
              <input
                type="number"
                min="1"
                value={form.min_pax}
                onChange={update("min_pax")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Tuổi tối thiểu
              <input
                type="number"
                min="6"
                value={form.min_age}
                onChange={update("min_age")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Thời lượng (giờ)
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={form.duration_hours}
                onChange={update("duration_hours")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
            Mô tả trải nghiệm
            <textarea
              value={form.description}
              onChange={update("description")}
              rows={3}
              placeholder="Mô tả lộ trình, điểm nổi bật sinh thái và lưu ý an toàn..."
              className="px-3 py-2 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none resize-none"
            />
          </label>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-[var(--sr-text-muted)]">Ảnh bìa trải nghiệm</span>
            <div className="flex flex-col sm:flex-row gap-3 items-start rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-3">
              <div className="w-full sm:w-40 h-24 rounded-lg overflow-hidden border border-[var(--sr-border)] bg-[var(--sr-bg-page)] shrink-0 flex items-center justify-center">
                {form.cover_image_url ? (
                  <img
                    src={resolveMediaUrl(form.cover_image_url)}
                    alt="Xem trước ảnh bìa"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus size={20} className="text-[var(--sr-text-muted)]" />
                )}
              </div>
              <div className="flex-1 w-full flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-btn sr-btn-secondary sr-btn-sm cursor-pointer relative overflow-hidden">
                    <Upload size={14} aria-hidden="true" />
                    <span>{uploadingCover ? "Đang tải ảnh..." : "Tải ảnh lên"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      disabled={uploadingCover}
                      onChange={handleCoverImageChange}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-[var(--sr-text-muted)]">
                    JPG, PNG, WebP (tối đa 8 MB)
                  </span>
                </div>
                <input
                  type="url"
                  value={form.cover_image_url}
                  onChange={(e) => {
                    setCoverUploadError("");
                    update("cover_image_url")(e);
                  }}
                  placeholder="Hoặc dán URL ảnh bìa (https://...)"
                  className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] text-xs text-[var(--sr-text-primary)] outline-none"
                />
                {coverUploadError && (
                  <p className="text-xs text-[var(--sr-danger,#b42318)] m-0" role="alert">
                    {coverUploadError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Điểm xuất phát
              <input
                type="text"
                value={form.start_point}
                onChange={update("start_point")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
              Điểm kết thúc
              <input
                type="text"
                value={form.end_point}
                onChange={update("end_point")}
                className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              />
            </label>
          </div>
          <RouteMapPicker
            checkpoints={form.checkpoints}
            onChange={(updatedCheckpoints) =>
              setForm((prev) => ({ ...prev, checkpoints: updatedCheckpoints }))
            }
            onDistanceChange={(km) => setForm((prev) => ({ ...prev, total_distance_km: km }))}
            onElevationChange={(gain) =>
              setForm((prev) => ({ ...prev, elevation_gain_m: gain }))
            }
            onDetailedRoute={(coords) => setForm((prev) => ({ ...prev, coordinates: coords }))}
            height="300px"
          />
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
            Ngày khởi hành đầu tiên
            <input
              type="date"
              value={form.initial_date}
              onChange={update("initial_date")}
              className="px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
            />
          </label>
          <div className="sr-field">
            <span className="sr-field-label text-xs text-[var(--sr-text-muted)]">
              Khung giờ khởi hành
            </span>
            <SaasSelect
              label=""
              value={form.initial_time}
              options={TIME_SLOT_OPTIONS}
              onChange={(val) => setForm((prev) => ({ ...prev, initial_time: val }))}
            />
          </div>
          <div className="sr-field">
            <span className="sr-field-label text-xs text-[var(--sr-text-muted)]">
              Hướng dẫn viên phụ trách
            </span>
            <SaasSelect
              label=""
              value={String(form.guide_id || "")}
              options={guideOptions}
              onChange={(val) => setForm((prev) => ({ ...prev, guide_id: val }))}
            />
            {selectedGuideConflict && (
              <p className="text-xs text-[var(--sr-danger,#b42318)] m-0" role="alert">
                Trùng lịch với "{selectedGuideConflict.tourTitle}" ({selectedGuideConflict.timeLabel}).
              </p>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-[var(--sr-danger,#b42318)] m-0" role="alert">{error}</p>}

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="sr-btn sr-btn-secondary sr-btn-sm"
          onClick={goBack}
          disabled={step === 1 || saving}
        >
          Quay lại
        </button>
        {step < 3 ? (
          <button
            type="button"
            className="sr-btn sr-btn-primary sr-btn-sm"
            onClick={goNext}
            disabled={uploadingCover}
          >
            Tiếp tục
          </button>
        ) : (
          <button
            type="button"
            className="sr-btn sr-btn-primary sr-btn-sm inline-flex items-center gap-1"
            onClick={handleCreate}
            disabled={saving || uploadingCover}
          >
            {saving ? (
              <Loader size={13} className="animate-spin" aria-hidden="true" />
            ) : (
              <ClipboardList size={13} aria-hidden="true" />
            )}
            <span>{saving ? "Đang tạo..." : "Tạo trải nghiệm"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
