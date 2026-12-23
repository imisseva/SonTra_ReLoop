import { jsxs, jsx, Fragment } from "react/jsx-runtime";
import { useState, useRef, useEffect } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Plus, Sparkles, MapPin, ShieldCheck, Award, EyeOff, Eye, Edit3, Trash2, Check, XCircle, X } from "lucide-react";
import { c as useSyncedQueryState, q as qk, a as api, Q as QUERY_TIERS } from "../entry-server.js";
import { e as extractErrorMessage } from "./apiError-CUML8set.js";
import { A as AdminPageShell, a as AdminPageHeader } from "./AdminPageShell-DiQWu6rD.js";
import "react-dom/server";
import "react-router-dom/server.mjs";
import "axios";
import "idb-keyval";
import "@supabase/supabase-js";
import "./PageTitleContext-0jNmOP_G.js";
const EMPTY_MISSIONS_BUNDLE = {
  queueItems: [],
  missions: [],
  tourOptions: []
};
const MISSION_TYPE_OPTIONS = [
  { value: "eco_action", label: "Hành động xanh (Ảnh minh chứng)" },
  { value: "checkin_gps", label: "Check-in GPS theo tuyến tour" }
];
const ECO_ACTIVITY_OPTIONS = [
  { value: "trash_pickup", label: "Thu gom rác thải" },
  { value: "tree_planting", label: "Trồng cây & phục hồi" },
  { value: "other", label: "Hoạt động sinh thái khác" }
];
const emptyForm = () => ({
  title: "",
  description: "",
  mission_type: "eco_action",
  eco_activity_type: "trash_pickup",
  tour_id: "",
  checkpoint_ids: [],
  reward_points: "100",
  target_weight_kg: "",
  time_limit_minutes: "",
  badge_name: "",
  badge_description: "",
  banner_url: "",
  valid_from: "",
  valid_to: "",
  is_active: true
});
function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}
function MissionReviewPage() {
  var _a;
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "review" ? "review" : "missions";
  const [activeTab, setActiveTab] = useState(initialTab);
  const autoSwitchedTabRef = useRef(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [rejectAttemptId, setRejectAttemptId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewingId, setReviewingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMissionId, setEditingMissionId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [togglingId, setTogglingId] = useState(null);
  const [bundle, setBundle, missionsQuery] = useSyncedQueryState(
    {
      queryKey: qk.adminMissions(),
      queryFn: async ({ signal }) => {
        var _a2;
        const [queueRes, adminMissionsRes] = await Promise.all([
          api.get("/challenging/missions/review-queue/", { signal }),
          api.get("/challenging/missions/admin/", { signal })
        ]);
        if (!queueRes.data || !Array.isArray(queueRes.data.results)) {
          throw new Error("Không thể tải dữ liệu hàng đợi duyệt nhiệm vụ.");
        }
        if (!((_a2 = adminMissionsRes.data) == null ? void 0 : _a2.data) || typeof adminMissionsRes.data.data !== "object") {
          throw new Error("Không thể tải dữ liệu nhiệm vụ xanh.");
        }
        return {
          queueItems: queueRes.data.results,
          missions: adminMissionsRes.data.data.missions || [],
          tourOptions: adminMissionsRes.data.data.tours || []
        };
      },
      ...QUERY_TIERS.PORTAL,
      placeholderData: keepPreviousData
    },
    EMPTY_MISSIONS_BUNDLE
  );
  const isMissionsError = missionsQuery.isError && missionsQuery.data === void 0;
  const queueItems = isMissionsError ? [] : bundle.queueItems || [];
  const missions = isMissionsError ? [] : bundle.missions || [];
  const tourOptions = isMissionsError ? [] : bundle.tourOptions || [];
  const loading = missionsQuery.isPending && missionsQuery.data === void 0;
  const error = actionError || (isMissionsError ? extractErrorMessage(missionsQuery.error, "Không thể tải dữ liệu nhiệm vụ xanh.") : "");
  const setError = setActionError;
  const setQueueItems = (updater) => {
    setBundle((prev) => ({
      ...prev,
      queueItems: typeof updater === "function" ? updater(prev.queueItems || []) : updater
    }));
  };
  const setMissions = (updater) => {
    setBundle((prev) => ({
      ...prev,
      missions: typeof updater === "function" ? updater(prev.missions || []) : updater
    }));
  };
  useEffect(() => {
    var _a2, _b;
    if (!autoSwitchedTabRef.current && !searchParams.get("tab") && (((_b = (_a2 = missionsQuery.data) == null ? void 0 : _a2.queueItems) == null ? void 0 : _b.length) || 0) > 0) {
      autoSwitchedTabRef.current = true;
      setActiveTab("review");
    }
  }, [missionsQuery.data, searchParams]);
  const loadAll = async () => {
    setActionError("");
    await missionsQuery.refetch();
  };
  const switchTab = (nextTab) => {
    setActiveTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", nextTab);
    setSearchParams(next, { replace: true });
  };
  const handleReviewAttempt = async (item, decision, reasonText = "") => {
    if (reviewingId) return;
    setReviewingId(item.id);
    setError("");
    setNotice("");
    try {
      await api.post(`/challenging/missions/attempts/${item.id}/review/`, {
        decision,
        reason: reasonText.trim()
      });
      setQueueItems((prev) => prev.filter((row) => row.id !== item.id));
      setRejectAttemptId(null);
      setRejectReason("");
      setNotice(
        decision === "approved" ? `Đã duyệt minh chứng "${item.title}" và cộng điểm cho du khách.` : `Đã từ chối minh chứng "${item.title}".`
      );
    } catch (e) {
      setError(extractErrorMessage(e, "Không thể xử lý minh chứng."));
    } finally {
      setReviewingId(null);
    }
  };
  const openCreateModal = () => {
    setEditingMissionId(null);
    setForm(emptyForm());
    setFormError("");
    setModalOpen(true);
  };
  const openEditModal = (mission) => {
    setEditingMissionId(mission.id);
    setForm({
      title: mission.title || "",
      description: mission.description || "",
      mission_type: mission.mission_type || "eco_action",
      eco_activity_type: mission.eco_activity_type || "trash_pickup",
      tour_id: mission.tour_id ? String(mission.tour_id) : "",
      checkpoint_ids: (mission.checkpoints || []).map((cp) => cp.id),
      reward_points: String(mission.reward_points ?? 100),
      target_weight_kg: mission.target_weight_kg != null ? String(mission.target_weight_kg) : "",
      time_limit_minutes: mission.time_limit_minutes != null ? String(mission.time_limit_minutes) : "",
      badge_name: mission.badge_name || "",
      badge_description: mission.badge_description || "",
      banner_url: mission.banner_url || "",
      valid_from: toDatetimeLocalValue(mission.valid_from),
      valid_to: toDatetimeLocalValue(mission.valid_to),
      is_active: Boolean(mission.is_active)
    });
    setFormError("");
    setModalOpen(true);
  };
  const handleSaveMission = async (e) => {
    var _a2;
    e.preventDefault();
    if (saving) return;
    setFormError("");
    setNotice("");
    if (!form.title.trim()) {
      setFormError("Vui lòng nhập tiêu đề nhiệm vụ xanh.");
      return;
    }
    if (form.mission_type === "checkin_gps" && !form.tour_id) {
      setFormError("Nhiệm vụ Check-in GPS cần chọn tuyến tour áp dụng.");
      return;
    }
    const showWeightGoal2 = form.mission_type === "eco_action" && form.eco_activity_type === "trash_pickup";
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      mission_type: form.mission_type,
      eco_activity_type: form.mission_type === "eco_action" ? form.eco_activity_type : null,
      tour_id: form.tour_id ? Number(form.tour_id) : null,
      checkpoint_ids: form.mission_type === "checkin_gps" ? form.checkpoint_ids : [],
      reward_points: Number(form.reward_points || 100),
      target_weight_kg: showWeightGoal2 && form.target_weight_kg !== "" ? Number(form.target_weight_kg) : null,
      time_limit_minutes: form.time_limit_minutes !== "" ? Number(form.time_limit_minutes) : null,
      badge_name: form.badge_name.trim(),
      badge_description: form.badge_description.trim(),
      banner_url: form.banner_url.trim(),
      valid_from: form.valid_from ? new Date(form.valid_from).toISOString() : null,
      valid_to: form.valid_to ? new Date(form.valid_to).toISOString() : null,
      is_active: Boolean(form.is_active)
    };
    setSaving(true);
    try {
      const res = editingMissionId ? await api.patch(`/challenging/missions/admin/${editingMissionId}/`, payload) : await api.post("/challenging/missions/admin/", payload);
      setNotice(
        ((_a2 = res.data) == null ? void 0 : _a2.message) || (editingMissionId ? "Đã cập nhật nhiệm vụ xanh." : "Đã tạo nhiệm vụ xanh mới.")
      );
      setModalOpen(false);
      await loadAll();
      setActiveTab("missions");
    } catch (err) {
      setFormError(extractErrorMessage(err, "Không thể lưu nhiệm vụ xanh."));
    } finally {
      setSaving(false);
    }
  };
  const handleToggleActive = async (mission) => {
    if (togglingId) return;
    setTogglingId(mission.id);
    setError("");
    setNotice("");
    try {
      const nextActive = !mission.is_active;
      await api.patch(`/challenging/missions/admin/${mission.id}/`, {
        is_active: nextActive
      });
      setMissions(
        (prev) => prev.map((m) => m.id === mission.id ? { ...m, is_active: nextActive } : m)
      );
      setNotice(
        nextActive ? `Đã mở lại nhiệm vụ "${mission.title}".` : `Đã tạm ẩn nhiệm vụ "${mission.title}".`
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể cập nhật trạng thái nhiệm vụ."));
    } finally {
      setTogglingId(null);
    }
  };
  const handleDeleteMission = async (mission) => {
    if (!window.confirm(`Bạn có chắc muốn gỡ nhiệm vụ "${mission.title}"?`)) return;
    setError("");
    setNotice("");
    try {
      await api.delete(`/challenging/missions/admin/${mission.id}/`);
      setMissions((prev) => prev.filter((m) => m.id !== mission.id));
      setNotice(`Đã gỡ nhiệm vụ "${mission.title}".`);
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể xóa nhiệm vụ xanh."));
    }
  };
  const activeMissionsCount = missions.filter((m) => m.is_active).length;
  const totalCompletedCount = missions.reduce(
    (sum, m) => sum + Number(m.completed_count || 0),
    0
  );
  const showWeightGoal = form.mission_type === "eco_action" && form.eco_activity_type === "trash_pickup";
  const selectedTourObj = tourOptions.find(
    (t) => String(t.id) === String(form.tour_id)
  );
  const selectedTourSelectOptions = [
    {
      value: "",
      label: form.mission_type === "eco_action" ? "Toàn Sơn Trà (Nhiệm vụ mở)" : "Chọn tuyến tour..."
    },
    ...tourOptions.map((t) => ({
      value: String(t.id),
      label: `${t.title} (${t.vendor_name})`
    }))
  ];
  const toggleCheckpoint = (cpId) => {
    setForm((prev) => {
      const exists = prev.checkpoint_ids.includes(cpId);
      return {
        ...prev,
        checkpoint_ids: exists ? prev.checkpoint_ids.filter((id) => id !== cpId) : [...prev.checkpoint_ids, cpId]
      };
    });
  };
  return /* @__PURE__ */ jsxs(AdminPageShell, { children: [
    /* @__PURE__ */ jsx(
      AdminPageHeader,
      {
        title: "Nhiệm vụ xanh Sơn Trà",
        subtitle: "Tạo nhiệm vụ bảo tồn cho du khách và duyệt minh chứng thực địa trước khi cộng RE-Points",
        actions: /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
          /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: loadAll,
              className: "sr-btn sr-btn-secondary sr-btn-sm",
              children: [
                /* @__PURE__ */ jsx(RefreshCw, { size: 14, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: "Làm mới" })
              ]
            }
          ),
          /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: openCreateModal,
              className: "sr-btn sr-btn-primary sr-btn-sm",
              children: [
                /* @__PURE__ */ jsx(Plus, { size: 15, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: "Tạo nhiệm vụ xanh" })
              ]
            }
          )
        ] })
      }
    ),
    error && /* @__PURE__ */ jsx("p", { role: "alert", className: "sr-callout sr-callout-urgent m-0", children: error }),
    notice && /* @__PURE__ */ jsx(
      "div",
      {
        role: "status",
        className: "rounded-xl border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--sr-accent-ink)]",
        children: notice
      }
    ),
    /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4", children: [
      /* @__PURE__ */ jsxs("section", { className: "sr-surface flex flex-col gap-1", children: [
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-muted)]", children: "Tổng nhiệm vụ xanh" }),
        /* @__PURE__ */ jsx("span", { className: "text-2xl font-bold text-[var(--sr-text-primary)] sr-tabular", children: missions.length }),
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-secondary)]", children: "Do BQL phát hành" })
      ] }),
      /* @__PURE__ */ jsxs("section", { className: "sr-surface flex flex-col gap-1", children: [
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-muted)]", children: "Đang mở cho du khách" }),
        /* @__PURE__ */ jsx("span", { className: "text-2xl font-bold text-[var(--sr-accent)] sr-tabular", children: activeMissionsCount }),
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-secondary)]", children: "Hiển thị trên mục Nhiệm vụ" })
      ] }),
      /* @__PURE__ */ jsxs("section", { className: "sr-surface flex flex-col gap-1", children: [
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-muted)]", children: "Minh chứng chờ duyệt" }),
        /* @__PURE__ */ jsx("span", { className: "text-2xl font-bold text-amber-700 sr-tabular", children: queueItems.length }),
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-secondary)]", children: "Cần xác nhận ảnh thực địa" })
      ] }),
      /* @__PURE__ */ jsxs("section", { className: "sr-surface flex flex-col gap-1", children: [
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-muted)]", children: "Lượt hoàn thành" }),
        /* @__PURE__ */ jsx("span", { className: "text-2xl font-bold text-[var(--sr-text-primary)] sr-tabular", children: totalCompletedCount }),
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-secondary)]", children: "Đã cộng RE-Points & huy hiệu" })
      ] })
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "sr-surface flex flex-col gap-4", children: [
      /* @__PURE__ */ jsxs("div", { className: "sr-tabs", role: "tablist", "aria-label": "Quản lý nhiệm vụ xanh", children: [
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === "missions",
            onClick: () => switchTab("missions"),
            className: `sr-tab ${activeTab === "missions" ? "is-selected" : ""}`,
            children: [
              "Danh sách & Tạo nhiệm vụ (",
              missions.length,
              ")"
            ]
          }
        ),
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === "review",
            onClick: () => switchTab("review"),
            className: `sr-tab ${activeTab === "review" ? "is-selected" : ""}`,
            children: [
              "Duyệt minh chứng (",
              queueItems.length,
              ")"
            ]
          }
        )
      ] }),
      loading ? /* @__PURE__ */ jsx(
        "p",
        {
          role: "status",
          className: "py-10 text-center text-sm text-[var(--sr-text-muted)]",
          children: "Đang tải dữ liệu nhiệm vụ xanh..."
        }
      ) : activeTab === "missions" ? !missions.length ? /* @__PURE__ */ jsxs("div", { className: "py-10 text-center flex flex-col items-center gap-3", children: [
        /* @__PURE__ */ jsx(Sparkles, { size: 28, className: "text-stone-300", "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("p", { className: "text-sm font-medium text-[var(--sr-text-primary)] m-0", children: "Chưa có nhiệm vụ xanh nào trong hệ thống" }),
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-muted)] m-0 max-w-md", children: "Admin có thể tạo nhiệm vụ thu gom rác, trồng cây hoặc check-in GPS để khuyến khích du khách tích điểm xanh." }),
        /* @__PURE__ */ jsxs(
          "button",
          {
            type: "button",
            onClick: openCreateModal,
            className: "sr-btn sr-btn-primary sr-btn-sm",
            children: [
              /* @__PURE__ */ jsx(Plus, { size: 14, "aria-hidden": "true" }),
              /* @__PURE__ */ jsx("span", { children: "Tạo nhiệm vụ đầu tiên" })
            ]
          }
        )
      ] }) : /* @__PURE__ */ jsx("div", { className: "flex flex-col gap-3", children: missions.map((mission) => /* @__PURE__ */ jsx(
        "article",
        {
          className: `rounded-xl border p-4 flex flex-col gap-3 ${mission.is_active ? "border-[var(--sr-border)] bg-[var(--sr-bg-page)]" : "border-stone-200 bg-stone-50/70 opacity-85"}`,
          children: /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-start justify-between gap-3", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1 min-w-0 flex-1", children: [
              /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
                /* @__PURE__ */ jsx("h2", { className: "text-sm font-bold text-[var(--sr-text-primary)] m-0", children: mission.title }),
                /* @__PURE__ */ jsxs(
                  "span",
                  {
                    className: `sr-badge ${mission.is_active ? "sr-badge-moss" : "sr-badge-neutral"}`,
                    children: [
                      /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
                      /* @__PURE__ */ jsx("span", { children: mission.is_active ? "Đang mở" : "Đang tạm ẩn" })
                    ]
                  }
                ),
                /* @__PURE__ */ jsx("span", { className: "rounded-full border border-[var(--sr-border)] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[var(--sr-text-secondary)]", children: mission.mission_type === "checkin_gps" ? /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1", children: [
                  /* @__PURE__ */ jsx(MapPin, { size: 11, "aria-hidden": "true" }),
                  "Check-in GPS"
                ] }) : /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1", children: [
                  /* @__PURE__ */ jsx(ShieldCheck, { size: 11, "aria-hidden": "true" }),
                  mission.eco_activity_label
                ] }) })
              ] }),
              mission.description && /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-secondary)] m-0 leading-relaxed", children: mission.description }),
              /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-3 text-xs text-[var(--sr-text-muted)] pt-1", children: [
                /* @__PURE__ */ jsxs("span", { className: "font-semibold text-[var(--sr-accent-ink)] sr-tabular", children: [
                  "+",
                  mission.reward_points,
                  " RE-Points"
                ] }),
                mission.badge_name && /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1", children: [
                  /* @__PURE__ */ jsx(Award, { size: 12, "aria-hidden": "true" }),
                  "Huy hiệu: ",
                  mission.badge_name
                ] }),
                mission.tour_title && /* @__PURE__ */ jsxs("span", { children: [
                  "Tuyến: ",
                  /* @__PURE__ */ jsx("strong", { children: mission.tour_title })
                ] }),
                mission.target_weight_kg != null && /* @__PURE__ */ jsxs("span", { children: [
                  "Mục tiêu: ",
                  mission.target_weight_kg,
                  " kg"
                ] }),
                /* @__PURE__ */ jsxs("span", { className: "sr-tabular", children: [
                  "Hoàn thành: ",
                  /* @__PURE__ */ jsx("strong", { children: mission.completed_count }),
                  " · Chờ duyệt:",
                  " ",
                  /* @__PURE__ */ jsx("strong", { children: mission.pending_count })
                ] })
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2 shrink-0", children: [
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  disabled: togglingId === mission.id,
                  onClick: () => handleToggleActive(mission),
                  className: "sr-btn sr-btn-secondary sr-btn-sm",
                  children: mission.is_active ? /* @__PURE__ */ jsxs(Fragment, { children: [
                    /* @__PURE__ */ jsx(EyeOff, { size: 13, "aria-hidden": "true" }),
                    /* @__PURE__ */ jsx("span", { children: "Tạm ẩn" })
                  ] }) : /* @__PURE__ */ jsxs(Fragment, { children: [
                    /* @__PURE__ */ jsx(Eye, { size: 13, "aria-hidden": "true" }),
                    /* @__PURE__ */ jsx("span", { children: "Mở lại" })
                  ] })
                }
              ),
              /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  onClick: () => openEditModal(mission),
                  className: "sr-btn sr-btn-secondary sr-btn-sm",
                  children: [
                    /* @__PURE__ */ jsx(Edit3, { size: 13, "aria-hidden": "true" }),
                    /* @__PURE__ */ jsx("span", { children: "Sửa" })
                  ]
                }
              ),
              /* @__PURE__ */ jsx(
                "button",
                {
                  type: "button",
                  onClick: () => handleDeleteMission(mission),
                  className: "sr-btn sr-btn-destructive-ghost sr-btn-sm",
                  "aria-label": `Xóa nhiệm vụ ${mission.title}`,
                  children: /* @__PURE__ */ jsx(Trash2, { size: 13, "aria-hidden": "true" })
                }
              )
            ] })
          ] })
        },
        mission.id
      )) }) : !queueItems.length ? /* @__PURE__ */ jsxs("div", { className: "py-10 text-center flex flex-col items-center gap-2", children: [
        /* @__PURE__ */ jsx(ShieldCheck, { size: 28, className: "text-stone-300", "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("p", { className: "m-0 text-sm font-medium text-[var(--sr-text-primary)]", children: "Không có minh chứng đang chờ duyệt" }),
        /* @__PURE__ */ jsx("p", { className: "m-0 text-xs text-[var(--sr-text-muted)]", children: "Khi du khách gửi ảnh hoàn thành nhiệm vụ xanh, yêu cầu duyệt sẽ xuất hiện tại đây." })
      ] }) : /* @__PURE__ */ jsx("div", { className: "sr-grid-2", children: queueItems.map((item) => {
        var _a2, _b;
        const isRejecting = rejectAttemptId === item.id;
        return /* @__PURE__ */ jsxs("article", { className: "sr-card justify-between", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex justify-between items-start gap-4", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1", children: [
              /* @__PURE__ */ jsx("h2", { className: "sr-h2 m-0", children: item.title }),
              /* @__PURE__ */ jsxs("p", { className: "text-xs text-[var(--sr-text-secondary)] m-0", children: [
                (_a2 = item.customer) == null ? void 0 : _a2.name,
                " · ",
                (_b = item.customer) == null ? void 0 : _b.email
              ] })
            ] }),
            item.evidence && /* @__PURE__ */ jsx(
              "a",
              {
                className: "sr-btn sr-btn-sm sr-btn-secondary shrink-0",
                href: item.evidence,
                target: "_blank",
                rel: "noreferrer",
                children: "Xem ảnh"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 pt-3 border-t border-[var(--sr-border)]", children: [
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                disabled: reviewingId === item.id,
                className: "sr-btn sr-btn-sm sr-btn-primary",
                onClick: () => handleReviewAttempt(item, "approved"),
                children: [
                  /* @__PURE__ */ jsx(Check, { size: 14, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsx("span", { children: "Duyệt" })
                ]
              }
            ),
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                disabled: reviewingId === item.id,
                className: "sr-btn sr-btn-sm sr-btn-destructive",
                onClick: () => {
                  if (isRejecting) {
                    setRejectAttemptId(null);
                    setRejectReason("");
                  } else {
                    setRejectAttemptId(item.id);
                    setRejectReason("");
                  }
                },
                children: [
                  /* @__PURE__ */ jsx(XCircle, { size: 14, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsx("span", { children: "Từ chối" })
                ]
              }
            )
          ] }),
          isRejecting && /* @__PURE__ */ jsxs(
            "form",
            {
              onSubmit: (e) => {
                e.preventDefault();
                handleReviewAttempt(item, "rejected", rejectReason);
              },
              className: "flex flex-col gap-2 pt-2 border-t border-[var(--sr-border)]",
              children: [
                /* @__PURE__ */ jsx(
                  "textarea",
                  {
                    rows: 2,
                    required: true,
                    value: rejectReason,
                    onChange: (e) => setRejectReason(e.target.value),
                    placeholder: "Nhập lý do từ chối minh chứng...",
                    className: "sr-textarea text-xs bg-white"
                  }
                ),
                /* @__PURE__ */ jsxs("div", { className: "flex justify-end gap-2", children: [
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => {
                        setRejectAttemptId(null);
                        setRejectReason("");
                      },
                      className: "sr-btn sr-btn-ghost sr-btn-sm",
                      children: "Hủy"
                    }
                  ),
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "submit",
                      disabled: reviewingId === item.id,
                      className: "sr-btn sr-btn-primary sr-btn-sm",
                      children: "Xác nhận từ chối"
                    }
                  )
                ] })
              ]
            }
          )
        ] }, item.id);
      }) })
    ] }),
    modalOpen && /* @__PURE__ */ jsx(
      "div",
      {
        className: "sr-modal-backdrop motion-backdrop-enter",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "mission-modal-title",
        children: /* @__PURE__ */ jsxs(
          "section",
          {
            className: "sr-modal-panel motion-modal-enter",
            style: { maxWidth: "42rem" },
            children: [
              /* @__PURE__ */ jsxs("header", { className: "shrink-0 bg-[var(--sr-bg-surface)] border-b border-[var(--sr-border)] px-6 py-4 flex items-center justify-between gap-4", children: [
                /* @__PURE__ */ jsxs("div", { children: [
                  /* @__PURE__ */ jsx("h2", { id: "mission-modal-title", className: "sr-h2 m-0", children: editingMissionId ? "Chỉnh sửa nhiệm vụ xanh" : "Tạo nhiệm vụ xanh mới" }),
                  /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-muted)] m-0 mt-0.5", children: "Nhiệm vụ được BQL phát hành sẽ hiển thị trực tiếp cho du khách tham gia." })
                ] }),
                /* @__PURE__ */ jsx(
                  "button",
                  {
                    type: "button",
                    "aria-label": "Đóng hộp thoại",
                    onClick: () => setModalOpen(false),
                    className: "sr-btn sr-btn-ghost sr-btn-sm shrink-0",
                    children: /* @__PURE__ */ jsx(X, { size: 18 })
                  }
                )
              ] }),
              /* @__PURE__ */ jsxs("form", { onSubmit: handleSaveMission, className: "flex-1 min-h-0 flex flex-col", children: [
                /* @__PURE__ */ jsxs("div", { className: "flex-1 min-h-0 overflow-y-auto p-6 flex flex-col gap-4", children: [
                  formError && /* @__PURE__ */ jsx("div", { role: "alert", className: "sr-callout sr-callout-urgent", children: formError }),
                  /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                    /* @__PURE__ */ jsxs("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: [
                      "Tiêu đề nhiệm vụ ",
                      /* @__PURE__ */ jsx("span", { className: "text-red-600", children: "*" })
                    ] }),
                    /* @__PURE__ */ jsx(
                      "input",
                      {
                        type: "text",
                        required: true,
                        maxLength: 255,
                        value: form.title,
                        onChange: (e) => setForm({ ...form, title: e.target.value }),
                        placeholder: "VD: Thu gom 1kg rác nhựa tại Bãi Bụt",
                        className: "sr-input text-sm"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4", children: [
                    /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                      /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Loại nhiệm vụ" }),
                      /* @__PURE__ */ jsx(
                        "select",
                        {
                          value: form.mission_type,
                          onChange: (e) => setForm({
                            ...form,
                            mission_type: e.target.value,
                            checkpoint_ids: [],
                            target_weight_kg: e.target.value === "eco_action" ? form.target_weight_kg : ""
                          }),
                          className: "sr-input text-sm",
                          children: MISSION_TYPE_OPTIONS.map((opt) => /* @__PURE__ */ jsx("option", { value: opt.value, children: opt.label }, opt.value))
                        }
                      )
                    ] }),
                    form.mission_type === "eco_action" ? /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                      /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Hoạt động sinh thái" }),
                      /* @__PURE__ */ jsx(
                        "select",
                        {
                          value: form.eco_activity_type,
                          onChange: (e) => setForm({
                            ...form,
                            eco_activity_type: e.target.value,
                            target_weight_kg: e.target.value === "trash_pickup" ? form.target_weight_kg : ""
                          }),
                          className: "sr-input text-sm",
                          children: ECO_ACTIVITY_OPTIONS.map((opt) => /* @__PURE__ */ jsx("option", { value: opt.value, children: opt.label }, opt.value))
                        }
                      )
                    ] }) : /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                      /* @__PURE__ */ jsxs("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: [
                        "Tuyến tour áp dụng ",
                        /* @__PURE__ */ jsx("span", { className: "text-red-600", children: "*" })
                      ] }),
                      /* @__PURE__ */ jsx(
                        "select",
                        {
                          value: form.tour_id,
                          onChange: (e) => setForm({ ...form, tour_id: e.target.value, checkpoint_ids: [] }),
                          className: "sr-input text-sm",
                          children: selectedTourSelectOptions.map((opt) => /* @__PURE__ */ jsx("option", { value: opt.value, children: opt.label }, opt.value))
                        }
                      )
                    ] })
                  ] }),
                  form.mission_type === "eco_action" && /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                    /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Phạm vi / Tuyến tour áp dụng (tùy chọn)" }),
                    /* @__PURE__ */ jsx(
                      "select",
                      {
                        value: form.tour_id,
                        onChange: (e) => setForm({ ...form, tour_id: e.target.value }),
                        className: "sr-input text-sm",
                        children: selectedTourSelectOptions.map((opt) => /* @__PURE__ */ jsx("option", { value: opt.value, children: opt.label }, opt.value))
                      }
                    )
                  ] }),
                  form.mission_type === "checkin_gps" && selectedTourObj && ((_a = selectedTourObj.checkpoints) == null ? void 0 : _a.length) > 0 && /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-2 rounded-xl border border-[var(--sr-border)] p-3.5 bg-[var(--sr-bg-page)]", children: [
                    /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-0.5", children: [
                      /* @__PURE__ */ jsxs("span", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: [
                        "Checkpoint GPS đích (chọn từ tuyến ",
                        selectedTourObj.title,
                        ")"
                      ] }),
                      /* @__PURE__ */ jsx("span", { className: "text-[11px] text-[var(--sr-text-muted)]", children: "Chọn trạm du khách cần tới để check-in GPS nhận thưởng." })
                    ] }),
                    /* @__PURE__ */ jsx("div", { className: "flex flex-wrap gap-2", children: selectedTourObj.checkpoints.map((cp) => {
                      const checked = form.checkpoint_ids.includes(cp.id);
                      return /* @__PURE__ */ jsxs(
                        "button",
                        {
                          type: "button",
                          onClick: () => toggleCheckpoint(cp.id),
                          className: `rounded-full border px-3 py-1 text-xs cursor-pointer transition ${checked ? "border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] font-semibold" : "border-[var(--sr-border)] bg-white text-[var(--sr-text-secondary)]"}`,
                          children: [
                            cp.order_index,
                            ". ",
                            cp.name
                          ]
                        },
                        cp.id
                      );
                    }) })
                  ] }),
                  /* @__PURE__ */ jsxs(
                    "div",
                    {
                      className: `grid grid-cols-1 gap-4 ${showWeightGoal ? "sm:grid-cols-3" : "sm:grid-cols-2"}`,
                      children: [
                        /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                          /* @__PURE__ */ jsxs("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: [
                            "Điểm thưởng (RE-Points) ",
                            /* @__PURE__ */ jsx("span", { className: "text-red-600", children: "*" })
                          ] }),
                          /* @__PURE__ */ jsx(
                            "input",
                            {
                              type: "number",
                              min: 1,
                              max: 1e4,
                              required: true,
                              value: form.reward_points,
                              onChange: (e) => setForm({ ...form, reward_points: e.target.value }),
                              className: "sr-input text-sm"
                            }
                          )
                        ] }),
                        showWeightGoal && /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                          /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Mục tiêu rác (kg, tùy chọn)" }),
                          /* @__PURE__ */ jsx(
                            "input",
                            {
                              type: "number",
                              min: 0,
                              step: "0.1",
                              value: form.target_weight_kg,
                              onChange: (e) => setForm({ ...form, target_weight_kg: e.target.value }),
                              placeholder: "VD: 1.5",
                              className: "sr-input text-sm"
                            }
                          )
                        ] }),
                        /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                          /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Tên huy hiệu đi kèm" }),
                          /* @__PURE__ */ jsx(
                            "input",
                            {
                              type: "text",
                              maxLength: 255,
                              value: form.badge_name,
                              onChange: (e) => setForm({ ...form, badge_name: e.target.value }),
                              placeholder: "Mặc định lấy theo tiêu đề",
                              className: "sr-input text-sm"
                            }
                          )
                        ] })
                      ]
                    }
                  ),
                  /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4", children: [
                    /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                      /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Hiệu lực từ (tùy chọn)" }),
                      /* @__PURE__ */ jsx(
                        "input",
                        {
                          type: "datetime-local",
                          value: form.valid_from,
                          onChange: (e) => setForm({ ...form, valid_from: e.target.value }),
                          className: "sr-input text-sm"
                        }
                      )
                    ] }),
                    /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                      /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Hết hạn lúc (tùy chọn)" }),
                      /* @__PURE__ */ jsx(
                        "input",
                        {
                          type: "datetime-local",
                          value: form.valid_to,
                          onChange: (e) => setForm({ ...form, valid_to: e.target.value }),
                          className: "sr-input text-sm"
                        }
                      )
                    ] })
                  ] }),
                  /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                    /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Mô tả & hướng dẫn thực hiện" }),
                    /* @__PURE__ */ jsx(
                      "textarea",
                      {
                        rows: 3,
                        value: form.description,
                        onChange: (e) => setForm({ ...form, description: e.target.value }),
                        placeholder: "Hướng dẫn chi tiết cách du khách thực hiện và chụp ảnh minh chứng...",
                        className: "sr-textarea text-sm"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1.5", children: [
                    /* @__PURE__ */ jsx("label", { className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Ảnh banner URL (tùy chọn)" }),
                    /* @__PURE__ */ jsx(
                      "input",
                      {
                        type: "url",
                        value: form.banner_url,
                        onChange: (e) => setForm({ ...form, banner_url: e.target.value }),
                        placeholder: "https://...",
                        className: "sr-input text-sm"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ jsxs("label", { className: "inline-flex items-center gap-2 text-xs font-medium text-[var(--sr-text-primary)] cursor-pointer select-none", children: [
                    /* @__PURE__ */ jsx(
                      "input",
                      {
                        type: "checkbox",
                        checked: form.is_active,
                        onChange: (e) => setForm({ ...form, is_active: e.target.checked })
                      }
                    ),
                    /* @__PURE__ */ jsx("span", { children: "Kích hoạt và hiển thị ngay cho du khách" })
                  ] })
                ] }),
                /* @__PURE__ */ jsxs("footer", { className: "shrink-0 flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--sr-border)] bg-[var(--sr-bg-surface)]", children: [
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "button",
                      onClick: () => setModalOpen(false),
                      className: "sr-btn sr-btn-ghost sr-btn-sm",
                      children: "Hủy"
                    }
                  ),
                  /* @__PURE__ */ jsx(
                    "button",
                    {
                      type: "submit",
                      disabled: saving,
                      className: "sr-btn sr-btn-primary sr-btn-sm",
                      children: saving ? "Đang lưu..." : editingMissionId ? "Lưu thay đổi" : "Tạo nhiệm vụ xanh"
                    }
                  )
                ] })
              ] })
            ]
          }
        )
      }
    )
  ] });
}
export {
  MissionReviewPage as default
};
