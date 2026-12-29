import React, { useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import {
  Check,
  Coins,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import rewardService from "../../../services/rewardService";
import { useAppQuery } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { AdminPageHeader, AdminPageShell } from "../components/AdminPageShell";

const REDEEM_TYPE_OPTIONS = [
  { value: "discount", label: "Voucher giảm giá (Đổi điểm)" },
  { value: "gift", label: "Quà tặng sinh thái (Đổi điểm)" },
  { value: "experience", label: "Trải nghiệm xanh (Đổi điểm)" },
];

const AUTO_TYPE_OPTIONS = [
  { value: "welcome", label: "Chào mừng người mới (Tự động)" },
  { value: "first_trip", label: "Sau chuyến đi đầu tiên (Tự động)" },
  { value: "winback", label: "Níu chân khách quay lại (Tự động)" },
];

const ALL_TYPE_OPTIONS = [...REDEEM_TYPE_OPTIONS, ...AUTO_TYPE_OPTIONS];

const TYPE_BADGE_MAP = {
  discount: ["Giảm giá", "sr-badge-moss"],
  gift: ["Quà tặng", "sr-badge-moss"],
  experience: ["Trải nghiệm", "sr-badge-moss"],
  welcome: ["Người mới", "sr-badge-neutral"],
  first_trip: ["Chuyến đầu", "sr-badge-neutral"],
  winback: ["Giữ chân", "sr-badge-warn"],
};

const SOURCE_BADGE_MAP = {
  platform: ["Sàn", "bg-sky-50 text-sky-700 ring-1 ring-sky-200"],
  eco_budget: ["Quỹ Eco", "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"],
  vendor: ["NCC", "bg-amber-50 text-amber-800 ring-1 ring-amber-200"],
};

const STATUS_BADGE_MAP = {
  active: "bg-emerald-100 text-emerald-800",
  upcoming: "bg-sky-100 text-sky-800",
  expired: "bg-gray-200 text-gray-700",
  exhausted: "bg-amber-100 text-amber-800",
  inactive: "bg-red-100 text-red-700",
};

const AUTO_TYPES = new Set(["welcome", "first_trip", "winback"]);
const NON_DISCOUNT_TYPES = new Set(["gift", "experience"]);

const DEFAULT_TOUR_TYPES = [
  { value: "shared", label: "Tour ghép đoàn" },
  { value: "private", label: "Tour riêng" },
  { value: "family", label: "Tour gia đình" },
  { value: "group", label: "Tour nhóm" },
  { value: "organized", label: "Tour đoàn tổ chức" },
  { value: "individual", label: "Tour cá nhân" },
];

const DEFAULT_FUNDING_SOURCES = [
  { value: "platform", label: "Sàn tài trợ" },
  { value: "eco_budget", label: "Quỹ Eco tài trợ" },
  { value: "vendor", label: "Nhà cung cấp tài trợ" },
];

const formatVnd = (val) => `${Number(val || 0).toLocaleString("vi-VN")}đ`;

const toDatetimeLocal = (iso) => {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
};

const fromDatetimeLocal = (val) => {
  if (!val) return null;
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
};

const formatDateShort = (iso) => {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("vi-VN");
};

const buildDefaultForm = (policy) => {
  const now = new Date();
  const days = Number(policy?.default_validity_days || 30);
  const later = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const platformMaxPct = Number(policy?.max_percent_by_source?.platform || 5);
  const minFloor = Number(policy?.min_order_floor || 200000);

  return {
    title: "",
    points_required: "100",
    reward_type: "discount",
    funding_source: "platform",
    code: "",
    discount_type: "percent",
    discount_percent: String(platformMaxPct),
    discount_amount: "",
    max_discount: "25000",
    min_order_value: String(minFloor),
    quantity_total: "100",
    per_user_limit: "1",
    valid_days: "",
    effective_from: toDatetimeLocal(now.toISOString()),
    effective_to: toDatetimeLocal(later.toISOString()),
    applicable_tour_id: "",
    vendor_id: "",
    applicable_tour_types: [],
    stackable_with_flash: false,
    is_active: true,
    description: "",
    terms: "",
  };
};

const FIELD_STYLE = {
  minHeight: 40,
  borderRadius: 12,
};

export default function AdminVouchersPage() {
  const [filterType, setFilterType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingVoucher, setEditingVoucher] = useState(null);
  const [form, setForm] = useState(() => buildDefaultForm(null));
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingPointsId, setEditingPointsId] = useState(null);
  const [editingPointsValue, setEditingPointsValue] = useState("");
  const [showWinbackPanel, setShowWinbackPanel] = useState(false);
  const [winbackDays, setWinbackDays] = useState(60);
  const [runningWinback, setRunningWinback] = useState(false);
  const [actionFeedback, setFeedback] = useState({ type: "", text: "" });

  const vouchersQuery = useAppQuery({
    queryKey: qk.adminVouchers({ filterType }),
    queryFn: async () => rewardService.fetchAdminVoucherWorkspace(filterType),
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  const isQueryError = vouchersQuery.isError && vouchersQuery.data === undefined;
  const workspace = vouchersQuery.data;
  const vouchers = isQueryError ? [] : workspace?.results ?? [];
  const policy = workspace?.policy || null;
  const tourOptions = workspace?.tours ?? [];
  const vendorOptions = workspace?.vendors ?? [];
  const loading = vouchersQuery.isPending && vouchersQuery.data === undefined;

  const isEventVoucher = Boolean(editingVoucher?.trigger && editingVoucher.trigger !== "manual");
  const isWeatherComp = editingVoucher?.trigger === "weather_cancel";
  const isAutoType = AUTO_TYPES.has(form.reward_type) || isEventVoucher;
  const isDiscountType = !NON_DISCOUNT_TYPES.has(form.reward_type);

  const fundingSourceOptions = policy?.valid_funding_sources || DEFAULT_FUNDING_SOURCES;
  const tourTypeOptions = policy?.valid_tour_types || DEFAULT_TOUR_TYPES;
  const minOrderFloor = Number(policy?.min_order_floor || 200000);
  const maxPctForSource = isWeatherComp
    ? 100
    : Number(
        policy?.max_percent_by_source?.[form.funding_source] ??
          (form.funding_source === "vendor" ? 20 : form.funding_source === "eco_budget" ? 15 : 5)
      );
  const maxAmtForSource = isWeatherComp
    ? 1000000
    : Number(
        policy?.max_amount_by_source?.[form.funding_source] ??
          (form.funding_source === "vendor" ? 150000 : form.funding_source === "eco_budget" ? 100000 : 50000)
      );

  const feedback = actionFeedback.text
    ? actionFeedback
    : isQueryError
      ? {
          type: "error",
          text:
            vouchersQuery.error?.response?.data?.error ||
            "Không thể tải danh sách voucher.",
        }
      : { type: "", text: "" };

  const loadVouchers = async () => {
    await vouchersQuery.refetch();
  };

  const filteredVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (filterStatus && (v.runtime_status || (v.is_active ? "active" : "inactive")) !== filterStatus) {
        return false;
      }
      if (!q) return true;
      return (
        (v.title || "").toLowerCase().includes(q) ||
        (v.code || "").toLowerCase().includes(q) ||
        (v.applicable_tour_title || "").toLowerCase().includes(q)
      );
    });
  }, [vouchers, searchQuery, filterStatus]);

  const stats = useMemo(() => {
    const total = vouchers.length;
    const active = vouchers.filter((v) => (v.runtime_status || (v.is_active ? "active" : "inactive")) === "active").length;
    const redeemed = vouchers.reduce((sum, v) => sum + (v.quantity_redeemed || 0), 0);
    const used = vouchers.reduce((sum, v) => sum + (v.used_count || 0), 0);
    return { total, active, redeemed, used };
  }, [vouchers]);

  const startEdit = (v) => {
    setEditingVoucher(v);
    setShowAdvanced(true);
    setFeedback({ type: "", text: "" });
    const detectedDiscountType =
      v.discount_type === "percent" || (v.discount_percent && !v.discount_amount)
        ? "percent"
        : "fixed";
    setForm({
      title: v.title || "",
      points_required: String(v.points_required ?? 0),
      reward_type: v.reward_type || "discount",
      funding_source: v.funding_source || "platform",
      code: v.code || "",
      discount_type: detectedDiscountType,
      discount_percent: v.discount_percent != null ? String(v.discount_percent) : "",
      discount_amount: v.discount_amount != null ? String(Math.round(Number(v.discount_amount))) : "",
      max_discount: v.max_discount != null ? String(Math.round(Number(v.max_discount))) : "",
      min_order_value: v.min_order_value != null ? String(Math.round(Number(v.min_order_value))) : "",
      quantity_total: v.quantity_total != null ? String(v.quantity_total) : "",
      per_user_limit: String(v.per_user_limit || 1),
      valid_days: v.valid_days != null ? String(v.valid_days) : "",
      effective_from: toDatetimeLocal(v.effective_from),
      effective_to: toDatetimeLocal(v.effective_to),
      applicable_tour_id: v.applicable_tour_id != null ? String(v.applicable_tour_id) : "",
      vendor_id: v.vendor_id != null ? String(v.vendor_id) : "",
      applicable_tour_types: Array.isArray(v.applicable_tour_types) ? v.applicable_tour_types : [],
      stackable_with_flash: Boolean(v.stackable_with_flash),
      is_active: v.is_active !== false,
      description: v.description || "",
      terms: v.terms || "",
    });
  };

  const cancelEdit = () => {
    setEditingVoucher(null);
    setForm(buildDefaultForm(policy));
  };

  const handleDiscountTypeSwitch = (nextType) => {
    setForm((prev) => ({
      ...prev,
      discount_type: nextType,
      discount_percent: nextType === "percent" ? prev.discount_percent || String(maxPctForSource) : "",
      discount_amount: nextType === "fixed" ? prev.discount_amount || "10000" : "",
      max_discount:
        nextType === "percent"
          ? prev.max_discount || String(Math.min(25000, maxAmtForSource))
          : "",
    }));
  };

  const toggleTourType = (value) => {
    setForm((prev) => {
      const exists = prev.applicable_tour_types.includes(value);
      return {
        ...prev,
        applicable_tour_types: exists
          ? prev.applicable_tour_types.filter((t) => t !== value)
          : [...prev.applicable_tour_types, value],
      };
    });
  };

  const buildPayload = () => {
    const payload = {
      title: form.title.trim(),
      reward_type: form.reward_type,
      funding_source: form.funding_source,
      points_required: isAutoType ? 0 : Number(form.points_required || 0),
      quantity_total: form.quantity_total ? Number(form.quantity_total) : null,
      per_user_limit: Number(form.per_user_limit || 1),
      valid_days: form.valid_days ? Number(form.valid_days) : null,
      effective_from: fromDatetimeLocal(form.effective_from),
      effective_to: fromDatetimeLocal(form.effective_to),
      applicable_tour_id: form.applicable_tour_id ? Number(form.applicable_tour_id) : null,
      vendor_id: form.funding_source === "vendor" && form.vendor_id ? Number(form.vendor_id) : null,
      applicable_tour_types: form.applicable_tour_types,
      stackable_with_flash: Boolean(form.stackable_with_flash),
      is_active: Boolean(form.is_active),
      description: form.description.trim(),
      terms: form.terms.trim(),
    };

    if (!editingVoucher && form.code.trim()) {
      payload.code = form.code.trim().toUpperCase();
    }

    if (isDiscountType) {
      payload.discount_type = form.discount_type;
      if (form.discount_type === "percent") {
        payload.discount_percent = form.discount_percent ? Number(form.discount_percent) : null;
        payload.discount_amount = null;
        payload.max_discount = form.max_discount ? Number(form.max_discount) : null;
      } else {
        payload.discount_percent = null;
        payload.discount_amount = form.discount_amount ? Number(form.discount_amount) : null;
        payload.max_discount = form.max_discount ? Number(form.max_discount) : payload.discount_amount;
      }
      payload.min_order_value = form.min_order_value ? Number(form.min_order_value) : null;
    } else {
      payload.discount_percent = null;
      payload.discount_amount = null;
      payload.max_discount = null;
      payload.min_order_value = form.min_order_value ? Number(form.min_order_value) : null;
    }
    return payload;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const payload = buildPayload();
      if (editingVoucher) {
        await rewardService.updateAdminVoucher(editingVoucher.id, payload);
        setFeedback({
          type: "success",
          text: `Đã cập nhật voucher "${editingVoucher.code}" thành công.`,
        });
        setEditingVoucher(null);
      } else {
        await rewardService.createAdminVoucher(payload);
        setFeedback({
          type: "success",
          text: isAutoType
            ? "Đã tạo voucher tự động thành công."
            : "Đã tạo voucher đổi RE-Points thành công. Người dùng có thể đổi ngay trên ứng dụng.",
        });
      }
      setForm(buildDefaultForm(policy));
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || (editingVoucher ? "Cập nhật voucher thất bại." : "Tạo voucher thất bại."),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (v) => {
    try {
      await rewardService.updateAdminVoucher(v.id, { is_active: !v.is_active });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể cập nhật trạng thái.",
      });
    }
  };

  const handleSavePoints = async (v) => {
    const pts = Number(editingPointsValue);
    if (!Number.isInteger(pts) || pts <= 0) {
      setFeedback({
        type: "error",
        text: "Số RE-Points cần đổi phải là số nguyên dương (> 0).",
      });
      return;
    }
    try {
      await rewardService.updateAdminVoucher(v.id, { points_required: pts });
      setEditingPointsId(null);
      setFeedback({
        type: "success",
        text: `Đã cập nhật điểm đổi cho "${v.title}" thành ${pts.toLocaleString("vi-VN")} RE-Points.`,
      });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể cập nhật số điểm.",
      });
    }
  };

  const handleDelete = async (v) => {
    try {
      await rewardService.deleteAdminVoucher(v.id);
      if (editingVoucher?.id === v.id) {
        cancelEdit();
      }
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể xóa voucher.",
      });
    }
  };

  const handleRunWinback = async () => {
    setRunningWinback(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await rewardService.runWinbackCampaign(winbackDays);
      setFeedback({
        type: "success",
        text: `Chiến dịch giữ chân (${res.inactive_days} ngày không đặt tour): đã phát ${res.issued_count} voucher cho ${res.targeted_users} khách hàng.`,
      });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể chạy chiến dịch giữ chân.",
      });
    } finally {
      setRunningWinback(false);
    }
  };

  const recommendedMinForFixed = useMemo(() => {
    const amt = Number(form.discount_amount || 0);
    if (!amt || amt <= 0) return minOrderFloor;
    const rate = Number(policy?.platform_rate || 0.05);
    if (form.funding_source === "platform" && rate > 0) {
      return Math.max(minOrderFloor, Math.ceil(amt / rate / 1000) * 1000);
    }
    return Math.max(minOrderFloor, amt * 4);
  }, [form.discount_amount, form.funding_source, minOrderFloor, policy]);

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Quản lý Voucher"
        subtitle="Thiết lập điều kiện giảm giá an toàn (trần giảm, đơn tối thiểu, thời hạn, phạm vi áp dụng) đồng bộ với backend."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-card px-5 py-4 shadow-sm ring-1 ring-forest-900/5">
          <div className="text-xs font-medium text-[var(--sr-text-muted)]">Tổng voucher</div>
          <div className="text-2xl font-bold text-forest-900 mt-1 sr-tabular">{stats.total}</div>
        </div>
        <div className="rounded-2xl bg-surface-card px-5 py-4 shadow-sm ring-1 ring-forest-900/5">
          <div className="text-xs font-medium text-[var(--sr-text-muted)]">Đang áp dụng</div>
          <div className="text-2xl font-bold text-forest-600 mt-1 sr-tabular">{stats.active}</div>
        </div>
        <div className="rounded-2xl bg-surface-card px-5 py-4 shadow-sm ring-1 ring-forest-900/5">
          <div className="text-xs font-medium text-[var(--sr-text-muted)]">Lượt đã phát</div>
          <div className="text-2xl font-bold text-terra-600 mt-1 sr-tabular">{stats.redeemed}</div>
        </div>
        <div className="rounded-2xl bg-surface-card px-5 py-4 shadow-sm ring-1 ring-forest-900/5">
          <div className="text-xs font-medium text-[var(--sr-text-muted)]">Đã sử dụng</div>
          <div className="text-2xl font-bold text-forest-900 mt-1 sr-tabular">{stats.used}</div>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 rounded-2xl bg-surface-card p-6 shadow-sm ring-1 ring-forest-900/5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-forest-900/8">
            <div className="flex items-center gap-2 text-base font-bold text-forest-900">
              {editingVoucher ? (
                <Pencil className="h-4 w-4 text-terra-600" />
              ) : (
                <Plus className="h-4 w-4 text-forest-600" />
              )}
              <span>{editingVoucher ? `Sửa voucher: ${editingVoucher.code}` : "Tạo voucher mới"}</span>
            </div>
            {editingVoucher ? (
              <button
                type="button"
                onClick={cancelEdit}
                className="text-xs font-semibold text-red-600 hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                Hủy sửa
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-forest-700 bg-forest-50 ring-1 ring-forest-600/15 px-2.5 py-1 rounded-full">
                Kiểm soát trần lỗ
              </span>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                Tên voucher *
              </label>
              <input
                type="text"
                required
                placeholder="VD: Giảm 5% Tour Sinh Thái Sơn Trà"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                style={FIELD_STYLE}
                className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Loại chương trình
                </label>
                <select
                  value={form.reward_type}
                  onChange={(e) => setForm({ ...form, reward_type: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3 py-2 text-sm bg-white"
                >
                  <optgroup label="Đổi bằng RE-Points">
                    {REDEEM_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Phát tự động">
                    {AUTO_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Nguồn tài trợ
                </label>
                <select
                  value={form.funding_source}
                  onChange={(e) => {
                    const nextSource = e.target.value;
                    setForm({
                      ...form,
                      funding_source: nextSource,
                      vendor_id: nextSource === "vendor" ? form.vendor_id : "",
                    });
                  }}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3 py-2 text-sm bg-white"
                >
                  {fundingSourceOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {form.funding_source === "vendor" && (
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Đơn vị tổ chức tài trợ
                </label>
                <select
                  value={form.vendor_id}
                  onChange={(e) => setForm({ ...form, vendor_id: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3 py-2 text-sm bg-white"
                >
                  <option value="">Tất cả đơn vị (chưa gắn riêng)</option>
                  {vendorOptions.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>
                      {vendor.brand_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  {isEventVoucher
                    ? "RE-Points (Phát theo sự kiện)"
                    : isAutoType
                      ? "RE-Points (Tự động)"
                      : "Số RE-Points cần đổi *"}
                </label>
                <input
                  type="number"
                  min={isAutoType ? "0" : "1"}
                  required={!isAutoType}
                  disabled={isAutoType}
                  placeholder="100"
                  value={isAutoType ? "0" : form.points_required}
                  onChange={(e) => setForm({ ...form, points_required: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm font-semibold text-forest-700 disabled:bg-forest-50 disabled:text-[var(--sr-text-muted)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Mã voucher {editingVoucher ? "(cố định)" : "(tự sinh nếu trống)"}
                </label>
                <input
                  type="text"
                  disabled={Boolean(editingVoucher)}
                  placeholder="VD: ECO5"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm font-mono disabled:bg-forest-50"
                />
              </div>
            </div>

            {isDiscountType && (
              <div className="rounded-xl bg-forest-50/50 p-3.5 ring-1 ring-forest-900/8 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-forest-900">Hình thức giảm giá</span>
                  <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-forest-900/10">
                    <button
                      type="button"
                      onClick={() => handleDiscountTypeSwitch("percent")}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md border-0 cursor-pointer ${
                        form.discount_type === "percent"
                          ? "bg-forest-600 text-white"
                          : "bg-transparent text-[var(--sr-text-secondary)]"
                      }`}
                    >
                      Theo %
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDiscountTypeSwitch("fixed")}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md border-0 cursor-pointer ${
                        form.discount_type === "fixed"
                          ? "bg-forest-600 text-white"
                          : "bg-transparent text-[var(--sr-text-secondary)]"
                      }`}
                    >
                      Cố định (VNĐ)
                    </button>
                  </div>
                </div>

                {form.discount_type === "percent" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                        Phần trăm giảm * (tối đa {maxPctForSource}%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={maxPctForSource}
                        required
                        placeholder={String(maxPctForSource)}
                        value={form.discount_percent}
                        onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
                        style={FIELD_STYLE}
                        className="w-full border border-[var(--sr-border-strong)] bg-white px-3.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                        Giảm tối đa (VNĐ) *
                      </label>
                      <input
                        type="number"
                        min="1000"
                        max={maxAmtForSource}
                        required
                        placeholder="25000"
                        value={form.max_discount}
                        onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                        style={FIELD_STYLE}
                        className="w-full border border-[var(--sr-border-strong)] bg-white px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                        Số tiền giảm (VNĐ) *
                      </label>
                      <input
                        type="number"
                        min="1000"
                        max={maxAmtForSource}
                        required
                        placeholder="10000"
                        value={form.discount_amount}
                        onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                        style={FIELD_STYLE}
                        className="w-full border border-[var(--sr-border-strong)] bg-white px-3.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                        Trần giảm (mặc định = tiền giảm)
                      </label>
                      <input
                        type="number"
                        min="1000"
                        max={maxAmtForSource}
                        placeholder={form.discount_amount || "10000"}
                        value={form.max_discount}
                        onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                        style={FIELD_STYLE}
                        className="w-full border border-[var(--sr-border-strong)] bg-white px-3.5 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                    Đơn hàng tối thiểu (VNĐ) *
                  </label>
                  <input
                    type="number"
                    min={form.discount_type === "fixed" ? recommendedMinForFixed : minOrderFloor}
                    required
                    placeholder={String(minOrderFloor)}
                    value={form.min_order_value}
                    onChange={(e) => setForm({ ...form, min_order_value: e.target.value })}
                    style={FIELD_STYLE}
                    className="w-full border border-[var(--sr-border-strong)] bg-white px-3.5 py-2 text-sm"
                  />
                  <p className="text-[11px] text-[#6B7A72] mt-1 mb-0">
                    Giới hạn nguồn này: tối đa {maxPctForSource}% hoặc {formatVnd(maxAmtForSource)}.
                    {form.discount_type === "fixed" && Number(form.discount_amount || 0) > 0
                      ? ` Đơn tối thiểu khuyến nghị ≥ ${formatVnd(recommendedMinForFixed)}.`
                      : ` Đơn tối thiểu ≥ ${formatVnd(minOrderFloor)}.`}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Hiệu lực từ *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.effective_from}
                  onChange={(e) => setForm({ ...form, effective_from: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Hiệu lực đến *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.effective_to}
                  onChange={(e) => setForm({ ...form, effective_to: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Tổng lượt phát
                </label>
                <input
                  type="number"
                  min={editingVoucher?.quantity_redeemed ? Math.max(1, editingVoucher.quantity_redeemed) : 1}
                  placeholder="Không giới hạn"
                  value={form.quantity_total}
                  onChange={(e) => setForm({ ...form, quantity_total: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                  Lượt / khách hàng *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={form.per_user_limit}
                  onChange={(e) => setForm({ ...form, per_user_limit: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                Mô tả ngắn
              </label>
              <input
                type="text"
                placeholder="Áp dụng cho tour trekking sinh thái Sơn Trà"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                style={FIELD_STYLE}
                className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                className="text-xs font-semibold text-forest-600 hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                {showAdvanced
                  ? "− Ẩn phạm vi & quy tắc cộng dồn"
                  : "+ Phạm vi áp dụng, hạn sau khi lưu, Flash Sale & điều khoản"}
              </button>

              {showAdvanced && (
                <div className="space-y-3 mt-3 pt-3 border-t border-[#EEF2EF]">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                      Phạm vi tour áp dụng
                    </label>
                    <select
                      value={form.applicable_tour_id}
                      onChange={(e) => setForm({ ...form, applicable_tour_id: e.target.value })}
                      style={FIELD_STYLE}
                      className="w-full border border-[var(--sr-border-strong)] px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Toàn bộ tour đang mở bán</option>
                      {tourOptions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({formatVnd(t.price)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1.5">
                      Loại tour áp dụng (bỏ chọn hết = mọi loại tour)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {tourTypeOptions.map((opt) => {
                        const checked = form.applicable_tour_types.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => toggleTourType(opt.value)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                              checked
                                ? "bg-forest-600 text-white border-forest-600"
                                : "bg-white text-[var(--sr-text-secondary)] border-[var(--sr-border-strong)]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                        Hạn dùng sau khi lưu (ngày)
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="Theo ngày kết thúc"
                        value={form.valid_days}
                        onChange={(e) => setForm({ ...form, valid_days: e.target.value })}
                        style={FIELD_STYLE}
                        className="w-full border border-[var(--sr-border-strong)] px-3.5 py-2 text-sm"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-[var(--sr-text-secondary)] pb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.stackable_with_flash}
                        onChange={(e) =>
                          setForm({ ...form, stackable_with_flash: e.target.checked })
                        }
                      />
                      <span>Dùng chung Flash Sale</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--sr-text-secondary)] mb-1">
                      Điều khoản chi tiết
                    </label>
                    <textarea
                      rows={2}
                      placeholder="VD: Không áp dụng cộng dồn cùng voucher sàn khác."
                      value={form.terms}
                      onChange={(e) => setForm({ ...form, terms: e.target.value })}
                      className="w-full rounded-xl border border-[var(--sr-border-strong)] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest-600 px-5 py-2.5 text-sm font-semibold text-white border-0 cursor-pointer hover:bg-forest-700 disabled:opacity-60 transition-colors"
          >
            <Ticket className="h-4 w-4" />
            {submitting
              ? editingVoucher
                ? "Đang lưu..."
                : "Đang tạo..."
              : editingVoucher
                ? "Lưu thay đổi voucher"
                : "Tạo voucher"}
          </button>
        </form>

        <div className="xl:col-span-7 rounded-2xl bg-surface-card p-6 shadow-sm ring-1 ring-forest-900/5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-forest-900 m-0">
              Danh sách voucher ({filteredVouchers.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-4 w-4 text-[#6B7A72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Tìm tên, mã, tour..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ minHeight: 38, borderRadius: 10, paddingLeft: 34 }}
                  className="w-44 sm:w-48 border border-[var(--sr-border-strong)] pr-3 py-1.5 text-xs bg-white"
                />
              </div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                style={{ minHeight: 38, borderRadius: 10 }}
                className="border border-[var(--sr-border-strong)] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="">Tất cả loại</option>
                {ALL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{ minHeight: 38, borderRadius: 10 }}
                className="border border-[var(--sr-border-strong)] px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="">Mọi trạng thái</option>
                <option value="active">Đang áp dụng</option>
                <option value="upcoming">Chưa đến ngày</option>
                <option value="expired">Đã hết hạn</option>
                <option value="exhausted">Hết lượt</option>
                <option value="inactive">Đang tắt</option>
              </select>
              <button
                type="button"
                onClick={loadVouchers}
                style={{ width: 38, height: 38, borderRadius: 10 }}
                className="inline-flex items-center justify-center border border-[var(--sr-border-strong)] bg-white text-[var(--sr-text-secondary)] cursor-pointer hover:bg-[#F2F5F1]"
                aria-label="Làm mới"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-[var(--sr-text-secondary)]">Đang tải danh sách...</div>
          ) : filteredVouchers.length === 0 ? (
            <div className="rounded-2xl bg-forest-50/50 ring-1 ring-forest-900/5 py-12 px-4 text-center">
              <Ticket className="h-8 w-8 text-forest-600/70 mx-auto mb-2" />
              <div className="text-sm font-semibold text-forest-900">Không tìm thấy voucher phù hợp</div>
              <p className="text-xs text-[#6B7A72] mt-1 mb-0">
                Thử xóa bộ lọc hoặc tạo voucher mới ở khung bên trái.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#E6ECE8] text-xs text-[#6B7A72]">
                    <th className="py-2.5 pr-3">Voucher & Phạm vi</th>
                    <th className="py-2.5 pr-3">Điểm đổi</th>
                    <th className="py-2.5 pr-3">Ưu đãi & Điều kiện</th>
                    <th className="py-2.5 pr-3">Lượt & Hạn</th>
                    <th className="py-2.5 pr-3">Trạng thái</th>
                    <th className="py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVouchers.map((v) => {
                    const [typeLabel, badgeCls] = TYPE_BADGE_MAP[v.reward_type] || [
                      v.reward_type,
                      "sr-badge-neutral",
                    ];
                    const [srcLabel, srcCls] = SOURCE_BADGE_MAP[v.funding_source] || SOURCE_BADGE_MAP.platform;
                    const runtimeStatus = v.runtime_status || (v.is_active ? "active" : "inactive");
                    const runtimeLabel = v.runtime_status_label || (v.is_active ? "Đang bật" : "Đang tắt");
                    const statusCls = STATUS_BADGE_MAP[runtimeStatus] || STATUS_BADGE_MAP.inactive;
                    const isAuto = AUTO_TYPES.has(v.reward_type);
                    const isEditingPts = editingPointsId === v.id;

                    return (
                      <tr key={v.id} className="border-b border-[#F2F5F1] hover:bg-[#FAFBF9]">
                        <td className="py-3 pr-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-forest-600">
                              {v.code}
                            </span>
                            <span className={`sr-badge ${badgeCls}`}>{typeLabel}</span>
                            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${srcCls}`}>
                              {srcLabel}
                            </span>
                          </div>
                          <div className="font-medium text-[#191C1A] mt-0.5">{v.title}</div>
                          <div className="text-[11px] text-[#6B7A72] mt-0.5">
                            {v.applicable_tour_title
                              ? `Tour: ${v.applicable_tour_title}`
                              : "Toàn bộ tour"}
                            {Array.isArray(v.applicable_tour_types) && v.applicable_tour_types.length > 0
                              ? ` · ${v.applicable_tour_types.join(", ")}`
                              : ""}
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap align-top">
                          {isAuto ? (
                            <span className="text-xs text-[#6B7A72]">Tự động</span>
                          ) : isEditingPts ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                value={editingPointsValue}
                                onChange={(e) => setEditingPointsValue(e.target.value)}
                                style={{ minHeight: 30, borderRadius: 8 }}
                                className="w-16 border border-forest-600 px-2 py-0.5 text-xs font-semibold"
                              />
                              <button
                                type="button"
                                onClick={() => handleSavePoints(v)}
                                className="rounded-md bg-forest-600 hover:bg-forest-700 p-1 text-white border-0 cursor-pointer"
                                aria-label="Lưu điểm"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPointsId(null)}
                                className="rounded-md bg-forest-100 p-1 text-forest-900 border-0 cursor-pointer"
                                aria-label="Hủy"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <span className="inline-flex items-center gap-1 rounded-full bg-terra-50 ring-1 ring-terra-500/20 px-2.5 py-1 text-xs font-bold text-terra-600 sr-tabular">
                                <Coins className="h-3 w-3" />
                                {Number(v.points_required || 0).toLocaleString("vi-VN")}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPointsId(v.id);
                                  setEditingPointsValue(String(v.points_required || 0));
                                }}
                                className="rounded-md p-1 text-[var(--sr-text-muted)] hover:bg-forest-50 hover:text-forest-600 border-0 bg-transparent cursor-pointer"
                                title="Sửa nhanh số điểm"
                                aria-label={`Sửa điểm ${v.code}`}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-xs align-top">
                          <div className="font-semibold text-[#191C1A]">
                            {v.discount_percent
                              ? `Giảm ${v.discount_percent}%`
                              : v.discount_amount
                                ? `Giảm ${formatVnd(v.discount_amount)}`
                                : "Quà / Trải nghiệm"}
                          </div>
                          {v.discount_percent && v.max_discount ? (
                            <div className="text-[var(--sr-text-secondary)]">Tối đa {formatVnd(v.max_discount)}</div>
                          ) : null}
                          {v.min_order_value ? (
                            <div className="text-[#6B7A72]">Đơn từ {formatVnd(v.min_order_value)}</div>
                          ) : null}
                          {v.trigger && v.trigger !== "manual" ? (
                            <div className="text-[10px] font-medium text-amber-700">Sự kiện: {v.trigger}</div>
                          ) : null}
                        </td>
                        <td className="py-3 pr-3 text-xs text-[var(--sr-text-secondary)] whitespace-nowrap align-top">
                          <div>
                            Phát: <b>{v.quantity_redeemed}</b>
                            {v.quantity_total ? ` / ${v.quantity_total}` : ""}
                          </div>
                          <div>
                            Dùng: <b>{v.used_count}</b> · Tối đa <b>{v.per_user_limit || 1}</b>/khách
                          </div>
                          <div className="text-[11px] text-[#6B7A72]">
                            {formatDateShort(v.effective_from)} – {formatDateShort(v.effective_to)}
                          </div>
                        </td>
                        <td className="py-3 pr-3 align-top">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(v)}
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold border-0 cursor-pointer whitespace-nowrap ${statusCls}`}
                            title="Bấm để bật/tắt voucher"
                          >
                            {runtimeLabel}
                          </button>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap align-top">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(v)}
                              className="rounded-lg p-1.5 text-forest-700 hover:bg-forest-50 border-0 bg-transparent cursor-pointer"
                              title="Chỉnh sửa đầy đủ"
                              aria-label={`Sửa ${v.code}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(v)}
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                              title="Xóa voucher"
                              aria-label={`Xóa ${v.code}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-surface-card px-5 py-3.5 shadow-sm ring-1 ring-forest-900/5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[var(--sr-text-secondary)]">
            <span className="font-semibold text-forest-900">Chiến dịch tự động (tuỳ chọn):</span>{" "}
            Phát voucher giữ chân cho khách hàng lâu chưa quay lại đặt tour.
          </div>
          {!showWinbackPanel ? (
            <button
              type="button"
              onClick={() => setShowWinbackPanel(true)}
              className="text-xs font-semibold text-forest-600 hover:underline bg-transparent border-0 cursor-pointer"
            >
              Mở công cụ phát giữ chân
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-[var(--sr-text-secondary)]">Không đặt tour &gt;</label>
              <input
                type="number"
                min="7"
                value={winbackDays}
                onChange={(e) => setWinbackDays(Number(e.target.value || 60))}
                style={{ minHeight: 32, borderRadius: 8 }}
                className="w-16 border border-[var(--sr-border-strong)] px-2 py-1 text-xs bg-white"
              />
              <span className="text-xs text-[var(--sr-text-secondary)]">ngày</span>
              <button
                type="button"
                onClick={handleRunWinback}
                disabled={runningWinback}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest-600 px-3 py-1.5 text-xs font-semibold text-white border-0 cursor-pointer hover:bg-forest-700 disabled:opacity-60 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {runningWinback ? "Đang phát..." : "Chạy phát"}
              </button>
              <button
                type="button"
                onClick={() => setShowWinbackPanel(false)}
                className="text-xs text-[#6B7A72] hover:text-[#191C1A] bg-transparent border-0 cursor-pointer"
              >
                Ẩn
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminPageShell>
  );
}
