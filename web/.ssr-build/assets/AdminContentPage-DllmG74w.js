import { jsxs, jsx, Fragment } from "react/jsx-runtime";
import { useState, useEffect, useMemo } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, CheckCircle2, X, Search, MapPin, User, Camera, Trash2, Check, Clock, AlertTriangle, ShieldCheck, Recycle, ShieldAlert, Plus, XCircle, RotateCcw, Pin, Users } from "lucide-react";
import { a as api, u as useAppQuery, Q as QUERY_TIERS, q as qk, d as realtimeBus } from "../entry-server.js";
import { S as SaasSelect } from "./SaasPrimitives-fT6vyHJY.js";
import { a as AdminPageHeader, A as AdminPageShell } from "./AdminPageShell-DiQWu6rD.js";
import { A as AdminStatCard } from "./AdminPrimitives-BU5DfpSq.js";
import "react-dom/server";
import "react-router-dom/server.mjs";
import "axios";
import "idb-keyval";
import "@supabase/supabase-js";
import "react-dom";
import "./PageTitleContext-0jNmOP_G.js";
const STATUS_OPTIONS = [
  { value: "pending", label: "Chờ BQL tiếp nhận" },
  { value: "in_progress", label: "Đang xử lý thực địa" },
  { value: "resolved", label: "Đã giải quyết khắc phục" }
];
const STAFF_OPTIONS = [
  { value: "Đội tuần tra rừng số 2", label: "Đội tuần tra rừng số 2" },
  { value: "Hạt Kiểm lâm Liên Chiểu - Sơn Trà", label: "Hạt Kiểm lâm Liên Chiểu - Sơn Trà" },
  { value: "Đội vệ sinh môi trường Bãi Bụt", label: "Đội vệ sinh môi trường Bãi Bụt" },
  { value: "Trung Tâm Cứu Hộ Động Vật Sơn Trà", label: "Trung tâm cứu hộ động vật Sơn Trà" }
];
const TYPE_FILTER_OPTIONS = [
  { value: "all", label: "Tất cả loại sự cố" },
  { value: "trash", label: "Rác thải & Eco-Trash" },
  { value: "landslide", label: "Sạt lở & Đường mòn" },
  { value: "wildlife", label: "Động vật hoang dã" },
  { value: "infrastructure", label: "Hạ tầng checkpoint" }
];
const AdminIncidentsPage = ({ embedded = false }) => {
  const [incidents, setIncidents] = useState([]);
  const [staffOptions, setStaffOptions] = useState(STAFF_OPTIONS);
  const [statusCounts, setStatusCounts] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    resolved: 0
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    status: "in_progress",
    assigned_staff: STAFF_OPTIONS[0].value,
    resolution_notes: "",
    points_awarded: 50
  });
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4e3);
  };
  const resolveAssignedStaffValue = (inc, availableOptions) => {
    var _a;
    const opts = availableOptions && availableOptions.length > 0 ? availableOptions : STAFF_OPTIONS;
    if (inc == null ? void 0 : inc.assigned_staff_id) {
      const byId = opts.find((opt) => String(opt.value) === String(inc.assigned_staff_id));
      if (byId) return byId.value;
    }
    if ((inc == null ? void 0 : inc.assigned_staff) && inc.assigned_staff !== "Chưa phân công") {
      const byNameOrValue = opts.find(
        (opt) => opt.value === inc.assigned_staff || opt.name === inc.assigned_staff
      );
      if (byNameOrValue) return byNameOrValue.value;
      return inc.assigned_staff;
    }
    return ((_a = opts[0]) == null ? void 0 : _a.value) || "";
  };
  const selectIncidentForInspect = (inc, availableOptions = staffOptions) => {
    setSelectedIncident(inc);
    setUpdateForm({
      status: inc.status || "in_progress",
      assigned_staff: resolveAssignedStaffValue(inc, availableOptions),
      resolution_notes: inc.resolution_notes || "",
      points_awarded: inc.points_awarded || 50
    });
  };
  const fetchIncidents = async (targetIncidentId = selectedIncident == null ? void 0 : selectedIncident.id) => {
    var _a;
    setLoading(true);
    try {
      const res = await api.get(
        `/cms-chatbot/incidents/admin/?status=${statusFilter}&type=${typeFilter}`
      );
      if ((_a = res.data) == null ? void 0 : _a.results) {
        const nextStaffOptions = Array.isArray(res.data.staff_options) && res.data.staff_options.length > 0 ? res.data.staff_options : STAFF_OPTIONS;
        setStaffOptions(nextStaffOptions);
        setStatusCounts({
          total: Number(res.data.total_incidents ?? res.data.results.length),
          pending: Number(res.data.pending_count ?? 0),
          in_progress: Number(res.data.in_progress_count ?? 0),
          resolved: Number(res.data.resolved_count ?? 0)
        });
        setIncidents(res.data.results);
        if (targetIncidentId) {
          const refreshed = res.data.results.find((item) => item.id === targetIncidentId);
          if (refreshed) {
            selectIncidentForInspect(refreshed, nextStaffOptions);
          } else if (res.data.results.length > 0) {
            selectIncidentForInspect(res.data.results[0], nextStaffOptions);
          } else {
            setSelectedIncident(null);
          }
        } else if (res.data.results.length > 0) {
          selectIncidentForInspect(res.data.results[0], nextStaffOptions);
        } else {
          setSelectedIncident(null);
        }
        window.dispatchEvent(new Event("incidents-updated"));
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchIncidents();
  }, [statusFilter, typeFilter]);
  const handleSaveUpdate = async (e) => {
    var _a, _b, _c, _d;
    e.preventDefault();
    if (!selectedIncident) return;
    setIsUpdating(true);
    try {
      const res = await api.patch(
        `/cms-chatbot/incidents/admin/${selectedIncident.id}/`,
        updateForm
      );
      if ((_a = res.data) == null ? void 0 : _a.success) {
        showToast(`Đã cập nhật sự cố #${selectedIncident.id} thành công!`);
        await fetchIncidents(selectedIncident.id);
        window.dispatchEvent(new Event("incidents-updated"));
      } else {
        showToast(((_b = res.data) == null ? void 0 : _b.error) || "Không thể cập nhật trạng thái sự cố!");
      }
    } catch (err) {
      showToast(((_d = (_c = err == null ? void 0 : err.response) == null ? void 0 : _c.data) == null ? void 0 : _d.error) || "Lỗi khi cập nhật trạng thái sự cố!");
    } finally {
      setIsUpdating(false);
    }
  };
  const handleDeleteIncident = async () => {
    var _a, _b, _c, _d;
    if (!selectedIncident) return;
    if (!window.confirm(`Bạn có chắc chắn muốn xóa sự cố ${selectedIncident.id} khỏi hệ thống?`)) {
      return;
    }
    setIsUpdating(true);
    try {
      const res = await api.delete(`/cms-chatbot/incidents/admin/${selectedIncident.id}/`);
      if ((_a = res.data) == null ? void 0 : _a.success) {
        showToast(`Đã xóa sự cố ${selectedIncident.id} thành công!`);
        setSelectedIncident(null);
        await fetchIncidents(null);
        window.dispatchEvent(new Event("incidents-updated"));
      } else {
        showToast(((_b = res.data) == null ? void 0 : _b.error) || "Không thể xóa sự cố!");
      }
    } catch (err) {
      showToast(((_d = (_c = err == null ? void 0 : err.response) == null ? void 0 : _c.data) == null ? void 0 : _d.error) || "Lỗi khi xóa sự cố!");
    } finally {
      setIsUpdating(false);
    }
  };
  const filteredIncidents = incidents.filter((inc) => {
    var _a, _b, _c;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return String(inc.id || "").toLowerCase().includes(q) || ((_a = inc.location_name) == null ? void 0 : _a.toLowerCase().includes(q)) || ((_b = inc.reporter_name) == null ? void 0 : _b.toLowerCase().includes(q)) || ((_c = inc.description) == null ? void 0 : _c.toLowerCase().includes(q));
  });
  const effectiveStaffOptions = updateForm.assigned_staff && !staffOptions.some((opt) => opt.value === updateForm.assigned_staff) ? [
    ...staffOptions,
    { value: updateForm.assigned_staff, label: updateForm.assigned_staff }
  ] : staffOptions;
  const getSeverityBadge = (sev) => {
    if (sev === "urgent") {
      return /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-urgent", children: [
        /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("span", { children: "Khẩn cấp" })
      ] });
    }
    if (sev === "medium") {
      return /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-warn", children: [
        /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("span", { children: "Trung bình" })
      ] });
    }
    return /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-neutral", children: [
      /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
      /* @__PURE__ */ jsx("span", { children: "Thấp" })
    ] });
  };
  const getStatusBadge = (st) => {
    if (st === "resolved") {
      return /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-moss", children: [
        /* @__PURE__ */ jsx(Check, { size: 12, "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("span", { children: "Đã giải quyết" })
      ] });
    }
    if (st === "in_progress") {
      return /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-warn", children: [
        /* @__PURE__ */ jsx(Clock, { size: 12, "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("span", { children: "Đang xử lý" })
      ] });
    }
    return /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-urgent", children: [
      /* @__PURE__ */ jsx(AlertTriangle, { size: 12, "aria-hidden": "true" }),
      /* @__PURE__ */ jsx("span", { children: "Chờ tiếp nhận" })
    ] });
  };
  const statusFilterBar = /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2", children: [
    /* @__PURE__ */ jsx("div", { className: "sr-segment-group", role: "group", "aria-label": "Lọc trạng thái sự cố", children: [
      { id: "all", label: `Tất cả (${statusCounts.total})` },
      { id: "pending", label: `Chờ tiếp nhận (${statusCounts.pending})` },
      { id: "in_progress", label: `Đang xử lý (${statusCounts.in_progress})` },
      { id: "resolved", label: `Đã xử lý (${statusCounts.resolved})` }
    ].map((tab) => /* @__PURE__ */ jsx(
      "button",
      {
        type: "button",
        "aria-pressed": statusFilter === tab.id,
        onClick: () => setStatusFilter(tab.id),
        className: `sr-segment-btn ${statusFilter === tab.id ? "is-selected" : ""}`,
        children: tab.label
      },
      tab.id
    )) }),
    /* @__PURE__ */ jsxs(
      "button",
      {
        type: "button",
        onClick: () => fetchIncidents(),
        disabled: loading,
        className: "sr-btn sr-btn-sm sr-btn-secondary",
        children: [
          /* @__PURE__ */ jsx(RefreshCw, { size: 14, className: loading ? "animate-spin" : "", "aria-hidden": "true" }),
          /* @__PURE__ */ jsx("span", { children: "Làm mới" })
        ]
      }
    )
  ] });
  const content = /* @__PURE__ */ jsxs(Fragment, { children: [
    toastMessage && /* @__PURE__ */ jsxs("div", { role: "status", className: "sr-callout sr-callout-moss justify-between", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 font-medium", children: [
        /* @__PURE__ */ jsx(CheckCircle2, { size: 16, "aria-hidden": "true" }),
        /* @__PURE__ */ jsx("span", { children: toastMessage })
      ] }),
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          "aria-label": "Đóng thông báo",
          onClick: () => setToastMessage(""),
          className: "sr-btn-ghost p-1 rounded cursor-pointer",
          children: /* @__PURE__ */ jsx(X, { size: 14 })
        }
      )
    ] }),
    embedded ? statusFilterBar : /* @__PURE__ */ jsx(
      AdminPageHeader,
      {
        title: "Điều phối & xử lý sự cố thực địa",
        subtitle: "Tiếp nhận phản ánh theo tọa độ GPS, phân đội tuần tra và cộng thưởng Green Points",
        actions: statusFilterBar
      }
    ),
    /* @__PURE__ */ jsxs("div", { className: "sr-toolbar", children: [
      /* @__PURE__ */ jsxs("div", { className: "sr-toolbar-group", children: [
        /* @__PURE__ */ jsxs("div", { className: "sr-toolbar-search", children: [
          /* @__PURE__ */ jsx(Search, { size: 14, "aria-hidden": "true" }),
          /* @__PURE__ */ jsx(
            "input",
            {
              type: "text",
              "aria-label": "Tìm theo mã, vị trí, người gửi",
              placeholder: "Tìm mã INC, tuyến, nội dung...",
              value: searchQuery,
              onChange: (e) => setSearchQuery(e.target.value)
            }
          )
        ] }),
        /* @__PURE__ */ jsx(
          SaasSelect,
          {
            label: "Loại",
            value: typeFilter,
            options: TYPE_FILTER_OPTIONS,
            onChange: setTypeFilter
          }
        )
      ] }),
      /* @__PURE__ */ jsxs("span", { className: "text-xs text-[var(--sr-text-muted)]", children: [
        "Hiển thị ",
        filteredIncidents.length,
        " sự cố thực địa"
      ] })
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "sr-grid-split", "aria-label": "Danh sách và chi tiết điều phối sự cố", children: [
      /* @__PURE__ */ jsx("div", { className: "sr-table-card", children: loading ? /* @__PURE__ */ jsx("p", { role: "status", className: "p-8 text-center text-sm text-[var(--sr-text-muted)]", children: "Đang tải dữ liệu sự cố thực địa..." }) : filteredIncidents.length === 0 ? /* @__PURE__ */ jsx("p", { className: "p-8 text-center text-sm text-[var(--sr-text-muted)]", children: "Không tìm thấy sự cố nào phù hợp với bộ lọc hiện tại." }) : /* @__PURE__ */ jsx("div", { className: "sr-table-scroll", children: /* @__PURE__ */ jsxs("table", { className: "sr-table", children: [
        /* @__PURE__ */ jsx("caption", { className: "sr-only", children: "Danh sách báo cáo sự cố thực địa" }),
        /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
          /* @__PURE__ */ jsx("th", { scope: "col", children: "Mã & Mô tả sự cố" }),
          /* @__PURE__ */ jsx("th", { scope: "col", children: "Vị trí / Người gửi" }),
          /* @__PURE__ */ jsx("th", { scope: "col", children: "Đội phụ trách" }),
          /* @__PURE__ */ jsx("th", { scope: "col", children: "Mức độ" }),
          /* @__PURE__ */ jsx("th", { scope: "col", children: "Trạng thái" })
        ] }) }),
        /* @__PURE__ */ jsx("tbody", { children: filteredIncidents.map((inc) => {
          const isSelected = (selectedIncident == null ? void 0 : selectedIncident.id) === inc.id;
          return /* @__PURE__ */ jsxs(
            "tr",
            {
              onClick: () => selectIncidentForInspect(inc),
              className: `is-interactive ${isSelected ? "is-selected" : ""}`,
              children: [
                /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-0.5", children: [
                  /* @__PURE__ */ jsxs("span", { className: "text-xs font-semibold text-[var(--sr-accent-ink)]", children: [
                    "#",
                    inc.id,
                    " · ",
                    inc.incident_type
                  ] }),
                  /* @__PURE__ */ jsx("span", { className: "font-medium line-clamp-2", children: inc.description })
                ] }) }),
                /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-0.5 text-xs", children: [
                  /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1 font-medium", children: [
                    /* @__PURE__ */ jsx(MapPin, { size: 12, "aria-hidden": "true" }),
                    inc.location_name
                  ] }),
                  /* @__PURE__ */ jsxs("span", { className: "inline-flex items-center gap-1 text-[var(--sr-text-muted)]", children: [
                    /* @__PURE__ */ jsx(User, { size: 12, "aria-hidden": "true" }),
                    inc.reporter_name
                  ] })
                ] }) }),
                /* @__PURE__ */ jsx("td", { className: "text-xs text-[var(--sr-text-secondary)]", children: inc.assigned_staff || "Chưa phân công" }),
                /* @__PURE__ */ jsx("td", { children: getSeverityBadge(inc.severity) }),
                /* @__PURE__ */ jsx("td", { children: getStatusBadge(inc.status) })
              ]
            },
            inc.id
          );
        }) })
      ] }) }) }),
      /* @__PURE__ */ jsx("aside", { className: "sr-card", "aria-label": "Bảng điều phối chi tiết sự cố", children: selectedIncident ? /* @__PURE__ */ jsxs("form", { onSubmit: handleSaveUpdate, className: "flex flex-col gap-4", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-2", children: [
          getSeverityBadge(selectedIncident.severity),
          /* @__PURE__ */ jsxs("span", { className: "text-xs font-semibold text-[var(--sr-text-muted)]", children: [
            "#",
            selectedIncident.id
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1", children: [
          /* @__PURE__ */ jsx("h2", { className: "sr-h2 m-0", children: selectedIncident.incident_type }),
          /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-secondary)] m-0", children: selectedIncident.description })
        ] }),
        selectedIncident.photo_url ? /* @__PURE__ */ jsx(
          "img",
          {
            src: selectedIncident.photo_url,
            alt: "Hiện trường sự cố",
            className: "w-full h-40 object-cover rounded-lg border border-[var(--sr-border)]"
          }
        ) : /* @__PURE__ */ jsxs("div", { className: "h-24 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] flex items-center justify-center gap-2 text-xs text-[var(--sr-text-muted)]", children: [
          /* @__PURE__ */ jsx(Camera, { size: 16, "aria-hidden": "true" }),
          /* @__PURE__ */ jsx("span", { children: "Chưa có ảnh hiện trường" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "p-3 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] flex flex-col gap-2 text-xs", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex justify-between gap-2", children: [
            /* @__PURE__ */ jsx("span", { className: "text-[var(--sr-text-muted)]", children: "Vị trí hiện trường" }),
            /* @__PURE__ */ jsx("span", { className: "font-semibold text-right", children: selectedIncident.location_name })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex justify-between gap-2", children: [
            /* @__PURE__ */ jsx("span", { className: "text-[var(--sr-text-muted)]", children: "Người báo cáo" }),
            /* @__PURE__ */ jsx("span", { className: "font-semibold text-right", children: selectedIncident.reporter_name })
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "flex justify-between gap-2", children: [
            /* @__PURE__ */ jsx("span", { className: "text-[var(--sr-text-muted)]", children: "Thời gian tiếp nhận" }),
            /* @__PURE__ */ jsx("span", { className: "font-semibold text-right", children: selectedIncident.created_at })
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "sr-field", children: [
          /* @__PURE__ */ jsx("span", { className: "sr-field-label", children: "Trạng thái xử lý" }),
          /* @__PURE__ */ jsx(
            SaasSelect,
            {
              value: updateForm.status,
              options: STATUS_OPTIONS,
              onChange: (val) => setUpdateForm({ ...updateForm, status: val }),
              className: "w-full"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "sr-field", children: [
          /* @__PURE__ */ jsx("span", { className: "sr-field-label", children: "Cán bộ / đội phụ trách" }),
          /* @__PURE__ */ jsx(
            SaasSelect,
            {
              value: updateForm.assigned_staff,
              options: effectiveStaffOptions,
              onChange: (val) => setUpdateForm({ ...updateForm, assigned_staff: val }),
              className: "w-full"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "sr-field", children: [
          /* @__PURE__ */ jsx("label", { htmlFor: "inc-points", className: "sr-field-label", children: "Thưởng Green Points cho người báo cáo" }),
          /* @__PURE__ */ jsx(
            "input",
            {
              id: "inc-points",
              type: "number",
              min: "0",
              step: "10",
              value: updateForm.points_awarded,
              onChange: (e) => setUpdateForm({
                ...updateForm,
                points_awarded: parseInt(e.target.value, 10) || 0
              }),
              className: "sr-input"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "sr-field", children: [
          /* @__PURE__ */ jsx("label", { htmlFor: "inc-notes", className: "sr-field-label", children: "Ghi chú xử lý hiện trường" }),
          /* @__PURE__ */ jsx(
            "textarea",
            {
              id: "inc-notes",
              rows: 3,
              value: updateForm.resolution_notes,
              onChange: (e) => setUpdateForm({ ...updateForm, resolution_notes: e.target.value }),
              placeholder: "Nhập chi tiết biện pháp đã xử lý thực địa...",
              className: "sr-textarea"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 pt-3 border-t border-[var(--sr-border)]", children: [
          /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: handleDeleteIncident,
              disabled: isUpdating,
              className: "sr-btn sr-btn-sm sr-btn-destructive",
              children: [
                /* @__PURE__ */ jsx(Trash2, { size: 14, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: "Xóa" })
              ]
            }
          ),
          /* @__PURE__ */ jsxs(
            "button",
            {
              type: "submit",
              disabled: isUpdating,
              className: "sr-btn sr-btn-sm sr-btn-primary flex-1",
              children: [
                /* @__PURE__ */ jsx(Check, { size: 14, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: isUpdating ? "Đang lưu..." : "Cập nhật & Điều phối" })
              ]
            }
          )
        ] })
      ] }) : /* @__PURE__ */ jsx("div", { className: "py-12 text-center text-xs text-[var(--sr-text-muted)]", children: "Chọn một sự cố trong danh sách để xem tọa độ GPS và điều phối đội tuần tra." }) })
    ] })
  ] });
  if (embedded) {
    return /* @__PURE__ */ jsx("div", { className: "flex flex-col gap-4", children: content });
  }
  return /* @__PURE__ */ jsx(AdminPageShell, { children: content });
};
const VALID_TABS = /* @__PURE__ */ new Set(["moderation", "alerts", "campaigns", "incidents"]);
function AdminContentPage() {
  var _a, _b;
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = VALID_TABS.has(searchParams.get("tab")) ? searchParams.get("tab") : "moderation";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [showModal, setShowModal] = useState(false);
  const [optimisticPostStatuses, setOptimisticPostStatuses] = useState({});
  const [moderationFilter, setModerationFilter] = useState("draft");
  const [moderationSearch, setModerationSearch] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [toastNotification, setToastNotification] = useState(null);
  const moderationQuery = useAppQuery({
    queryKey: qk.adminContent("moderation", { status: "all" }),
    queryFn: async ({ signal }) => {
      var _a2;
      const res = await api.get("/cms-chatbot/community/admin/posts/", {
        params: { status: "all" },
        signal
      });
      if (((_a2 = res.data) == null ? void 0 : _a2.status) === "success" && Array.isArray(res.data.data)) {
        return res.data.data;
      }
      throw new Error("Không tải được danh sách bài viết kiểm duyệt.");
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
    refetchInterval: 3e4,
    refetchIntervalInBackground: false
  });
  const alertsQuery = useAppQuery({
    queryKey: qk.adminContent("alerts", { feed_type: "bql" }),
    queryFn: async ({ signal }) => {
      var _a2;
      const res = await api.get("/cms-chatbot/community/posts/", {
        params: { feed_type: "bql" },
        signal
      });
      if (((_a2 = res.data) == null ? void 0 : _a2.status) === "success" && Array.isArray(res.data.data)) {
        return res.data.data;
      }
      throw new Error("Không tải được danh sách cảnh báo BQL.");
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData
  });
  const campaignsQuery = useAppQuery({
    queryKey: qk.adminContent("campaigns"),
    queryFn: async ({ signal }) => {
      var _a2;
      const res = await api.get("/cms-chatbot/community/events/", { signal });
      if (((_a2 = res.data) == null ? void 0 : _a2.status) === "success" && Array.isArray(res.data.data)) {
        return res.data.data;
      }
      throw new Error("Không tải được danh sách chiến dịch dọn rác.");
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData
  });
  const incidentCountQuery = useAppQuery({
    queryKey: qk.adminContent("incidents", { summary_only: 1 }),
    queryFn: async ({ signal }) => {
      const res = await api.get("/cms-chatbot/incidents/admin/", {
        params: { summary_only: 1 },
        signal
      });
      if (res.data && typeof res.data === "object") {
        return Number(res.data.pending_count ?? 0);
      }
      throw new Error("Không tải được số lượng sự cố chờ xử lý.");
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData
  });
  const isModerationError = moderationQuery.isError && moderationQuery.data === void 0;
  const isAlertsError = alertsQuery.isError && alertsQuery.data === void 0;
  const isCampaignsError = campaignsQuery.isError && campaignsQuery.data === void 0;
  const allModerationPosts = useMemo(() => {
    const base = isModerationError ? [] : moderationQuery.data ?? [];
    return base.map(
      (p) => optimisticPostStatuses[p.id] ? { ...p, ...optimisticPostStatuses[p.id] } : p
    );
  }, [isModerationError, moderationQuery.data, optimisticPostStatuses]);
  const alerts = isAlertsError ? [] : alertsQuery.data ?? [];
  const campaigns = isCampaignsError ? [] : campaignsQuery.data ?? [];
  const incidentPendingCount = incidentCountQuery.data ?? 0;
  const loading = activeTab === "moderation" && moderationQuery.isFetching || activeTab === "alerts" && alertsQuery.isFetching || activeTab === "campaigns" && campaignsQuery.isFetching;
  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => setToastNotification(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (VALID_TABS.has(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams, activeTab]);
  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    if (nextTab === "moderation") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: nextTab }, { replace: true });
    }
  };
  useEffect(() => {
    const handleIncidentsUpdated = () => {
      void incidentCountQuery.refetch();
    };
    window.addEventListener("incidents-updated", handleIncidentsUpdated);
    return () => window.removeEventListener("incidents-updated", handleIncidentsUpdated);
  }, [incidentCountQuery.refetch]);
  const moderationMetrics = useMemo(() => {
    const total_pending = allModerationPosts.filter((p) => p.status === "draft").length;
    const total_published = allModerationPosts.filter((p) => p.status === "published").length;
    const total_archived = allModerationPosts.filter((p) => p.status === "archived").length;
    return {
      total_pending,
      total_published,
      total_archived,
      total_all: total_pending + total_published + total_archived
    };
  }, [allModerationPosts]);
  const filteredModerationPosts = useMemo(() => {
    let result = allModerationPosts;
    if (moderationFilter !== "all") {
      result = result.filter((p) => p.status === moderationFilter);
    }
    if (moderationSearch.trim()) {
      const q = moderationSearch.toLowerCase().trim();
      result = result.filter(
        (p) => p.title && p.title.toLowerCase().includes(q) || p.content && p.content.toLowerCase().includes(q) || p.author_name && p.author_name.toLowerCase().includes(q) || p.location_tag && p.location_tag.toLowerCase().includes(q)
      );
    }
    return result;
  }, [allModerationPosts, moderationFilter, moderationSearch]);
  const [rejectModal, setRejectModal] = useState({
    isOpen: false,
    post: null,
    reasonPreset: "Vi phạm quy định bảo vệ động vật hoang dã",
    reasonCustom: ""
  });
  const [alertForm, setAlertForm] = useState({
    title: "",
    content: "",
    location_tag: "Bán đảo Sơn Trà",
    alert_level: "warning",
    is_pinned: true
  });
  const [campaignForm, setCampaignForm] = useState({
    title: "",
    organizer: "Ban quản lý bán đảo Sơn Trà & Đoàn TN",
    event_date: "",
    target_kg: "80 kg rác tái chế",
    max_participants: 40,
    reward_points: "+100 RE-Points",
    image: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80"
  });
  const fetchData = () => {
    void alertsQuery.refetch();
    void campaignsQuery.refetch();
  };
  const fetchModerationData = () => {
    void moderationQuery.refetch();
  };
  useEffect(() => {
    const unsubscribe = realtimeBus.subscribe((event) => {
      if (event.type === "POST_CREATED" || event.type === "POST_STATUS_CHANGED") {
        void moderationQuery.refetch();
        void alertsQuery.refetch();
        void campaignsQuery.refetch();
      }
    });
    return () => {
      unsubscribe();
    };
  }, [moderationQuery.refetch, alertsQuery.refetch, campaignsQuery.refetch]);
  const handleReviewPost = async (postId, action, customReason = "") => {
    var _a2, _b2;
    setActionLoadingId(postId);
    let optimisticPatch = null;
    if (action === "approve") {
      optimisticPatch = { status: "published", status_label: "Đã phê duyệt" };
    } else if (action === "reject") {
      optimisticPatch = { status: "archived", status_label: "Đã gỡ bỏ" };
    } else if (action === "restore") {
      optimisticPatch = { status: "draft", status_label: "Chờ kiểm duyệt" };
    }
    if (optimisticPatch) {
      setOptimisticPostStatuses((prev) => ({ ...prev, [postId]: optimisticPatch }));
    }
    realtimeBus.emit("POST_STATUS_CHANGED", { postId, action });
    try {
      const payload = {
        action,
        rejection_reason: customReason
      };
      const res = await api.patch(`/cms-chatbot/community/admin/posts/${postId}/review/`, payload);
      if (((_a2 = res.data) == null ? void 0 : _a2.status) === "success") {
        let msg = "Đã cập nhật trạng thái bài viết thành công!";
        if (action === "approve") {
          msg = `${((_b2 = res.data.data) == null ? void 0 : _b2.message) || "Đã phê duyệt bài viết công khai thành công!"}`;
        } else if (action === "reject") {
          msg = "Đã gỡ bỏ bài viết khỏi Bảng tin cộng đồng.";
        } else if (action === "restore") {
          msg = "Đã đưa bài viết về hàng đợi chờ kiểm duyệt.";
        }
        setToastNotification({ text: msg, type: action === "reject" ? "warning" : "success" });
        await Promise.all([moderationQuery.refetch(), alertsQuery.refetch(), campaignsQuery.refetch()]);
      } else {
        setToastNotification({ text: "Có lỗi xảy ra khi xử lý kiểm duyệt.", type: "error" });
      }
    } catch (err) {
      console.error("Error reviewing post:", err);
      setToastNotification({ text: "Lỗi kết nối tới máy chủ khi kiểm duyệt.", type: "error" });
    } finally {
      setOptimisticPostStatuses((prev) => {
        if (!(postId in prev)) return prev;
        const next = { ...prev };
        delete next[postId];
        return next;
      });
      setActionLoadingId(null);
    }
  };
  const confirmReject = () => {
    if (!rejectModal.post) return;
    const finalReason = rejectModal.reasonCustom.trim() || rejectModal.reasonPreset;
    handleReviewPost(rejectModal.post.id, "reject", finalReason);
    setRejectModal({
      isOpen: false,
      post: null,
      reasonPreset: "Vi phạm quy định bảo vệ động vật hoang dã",
      reasonCustom: ""
    });
  };
  const handleCreateAlert = async (e) => {
    var _a2;
    e.preventDefault();
    if (!alertForm.title || !alertForm.content) {
      alert("Vui lòng điền đầy đủ tiêu đề và nội dung thông báo!");
      return;
    }
    try {
      const res = await api.post("/cms-chatbot/community/posts/create/", {
        title: alertForm.title,
        content: alertForm.content,
        location_tag: alertForm.location_tag,
        post_type: "bql_alert",
        alert_level: alertForm.alert_level,
        is_pinned: alertForm.is_pinned
      });
      if (((_a2 = res.data) == null ? void 0 : _a2.status) === "success") {
        alert("Đã xuất bản thông báo BQL thành công và phát cảnh báo đến ứng dụng Mobile!");
        setShowModal(false);
        setAlertForm({
          title: "",
          content: "",
          location_tag: "Bán đảo Sơn Trà",
          alert_level: "warning",
          is_pinned: true
        });
        fetchData();
        fetchModerationData();
      } else {
        alert("Có lỗi xảy ra khi tạo thông báo!");
      }
    } catch (err) {
      console.error("Error submitting alert:", err);
      alert("Không thể kết nối tới Backend!");
    }
  };
  const handleCreateCampaign = async (e) => {
    var _a2;
    e.preventDefault();
    if (!campaignForm.title || !campaignForm.event_date) {
      alert("Vui lòng điền tiêu đề và thời gian diễn ra chiến dịch dọn rác!");
      return;
    }
    try {
      const res = await api.post("/cms-chatbot/community/events/", campaignForm);
      if (((_a2 = res.data) == null ? void 0 : _a2.status) === "success") {
        alert("Đã khởi tạo chiến dịch dọn dẹp cộng đồng thành công! Du khách có thể ghi danh trên app.");
        setShowModal(false);
        setCampaignForm({
          title: "",
          organizer: "Ban quản lý bán đảo Sơn Trà & Đoàn TN",
          event_date: "",
          target_kg: "80 kg rác tái chế",
          max_participants: 40,
          reward_points: "+100 RE-Points",
          image: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80"
        });
        fetchData();
      } else {
        alert("Có lỗi xảy ra khi tạo chiến dịch!");
      }
    } catch (err) {
      console.error("Error submitting campaign:", err);
      alert("Không thể kết nối tới Backend!");
    }
  };
  return /* @__PURE__ */ jsxs(AdminPageShell, { children: [
    /* @__PURE__ */ jsx(
      AdminPageHeader,
      {
        title: "Tin tức, sự kiện & sự cố",
        subtitle: "Kiểm duyệt bài đăng cộng đồng, phát hành cảnh báo BQL, chiến dịch dọn rác và điều phối sự cố thực địa.",
        actions: /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
          /* @__PURE__ */ jsxs("div", { className: "sr-segment-group", role: "group", "aria-label": "Phân mục nội dung", children: [
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                "aria-pressed": activeTab === "moderation",
                onClick: () => handleTabChange("moderation"),
                className: `sr-segment-btn inline-flex items-center gap-1.5 ${activeTab === "moderation" ? "is-selected" : ""}`,
                children: [
                  /* @__PURE__ */ jsx(ShieldCheck, { size: 13, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsxs("span", { children: [
                    "Kiểm duyệt bài viết (",
                    moderationMetrics.total_pending,
                    ")"
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                "aria-pressed": activeTab === "alerts",
                onClick: () => handleTabChange("alerts"),
                className: `sr-segment-btn inline-flex items-center gap-1.5 ${activeTab === "alerts" ? "is-selected" : ""}`,
                children: [
                  /* @__PURE__ */ jsx(AlertTriangle, { size: 13, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsxs("span", { children: [
                    "Cảnh báo BQL (",
                    alerts.length,
                    ")"
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                "aria-pressed": activeTab === "campaigns",
                onClick: () => handleTabChange("campaigns"),
                className: `sr-segment-btn inline-flex items-center gap-1.5 ${activeTab === "campaigns" ? "is-selected" : ""}`,
                children: [
                  /* @__PURE__ */ jsx(Recycle, { size: 13, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsxs("span", { children: [
                    "Chiến dịch dọn rác (",
                    campaigns.length,
                    ")"
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "button",
                "aria-pressed": activeTab === "incidents",
                onClick: () => handleTabChange("incidents"),
                className: `sr-segment-btn inline-flex items-center gap-1.5 ${activeTab === "incidents" ? "is-selected" : ""}`,
                children: [
                  /* @__PURE__ */ jsx(ShieldAlert, { size: 13, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsxs("span", { children: [
                    "Báo cáo sự cố (",
                    incidentPendingCount,
                    ")"
                  ] })
                ]
              }
            )
          ] }),
          activeTab !== "incidents" && /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: () => {
                fetchData();
                fetchModerationData();
              },
              className: "sr-btn sr-btn-sm sr-btn-secondary",
              title: "Làm mới",
              children: [
                /* @__PURE__ */ jsx(RefreshCw, { size: 14, className: loading ? "animate-spin" : "", "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: "Làm mới" })
              ]
            }
          ),
          (activeTab === "alerts" || activeTab === "campaigns") && /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: () => setShowModal(true),
              className: "sr-btn sr-btn-sm sr-btn-primary",
              children: [
                /* @__PURE__ */ jsx(Plus, { size: 14, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: activeTab === "alerts" ? "Tạo cảnh báo mới" : "Tạo chiến dịch mới" })
              ]
            }
          )
        ] })
      }
    ),
    activeTab === "moderation" && isModerationError && /* @__PURE__ */ jsxs("div", { role: "alert", className: "sr-callout sr-callout-urgent justify-between", children: [
      /* @__PURE__ */ jsx("span", { children: "Không tải được danh sách bài viết kiểm duyệt. Vui lòng thử lại." }),
      /* @__PURE__ */ jsx("button", { type: "button", onClick: fetchModerationData, className: "sr-btn sr-btn-sm sr-btn-secondary", children: "Thử lại" })
    ] }),
    activeTab === "alerts" && isAlertsError && /* @__PURE__ */ jsxs("div", { role: "alert", className: "sr-callout sr-callout-urgent justify-between", children: [
      /* @__PURE__ */ jsx("span", { children: "Không tải được danh sách cảnh báo BQL. Vui lòng thử lại." }),
      /* @__PURE__ */ jsx("button", { type: "button", onClick: fetchData, className: "sr-btn sr-btn-sm sr-btn-secondary", children: "Thử lại" })
    ] }),
    activeTab === "campaigns" && isCampaignsError && /* @__PURE__ */ jsxs("div", { role: "alert", className: "sr-callout sr-callout-urgent justify-between", children: [
      /* @__PURE__ */ jsx("span", { children: "Không tải được danh sách chiến dịch dọn rác. Vui lòng thử lại." }),
      /* @__PURE__ */ jsx("button", { type: "button", onClick: fetchData, className: "sr-btn sr-btn-sm sr-btn-secondary", children: "Thử lại" })
    ] }),
    activeTab === "moderation" ? /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsxs("section", { className: "admin-stat-grid", "aria-label": "Thống kê kiểm duyệt bài viết", children: [
        /* @__PURE__ */ jsx(AdminStatCard, { label: "Chờ duyệt", value: moderationMetrics.total_pending, helper: "Nội dung cần kiểm duyệt", tone: "warning" }),
        /* @__PURE__ */ jsx(AdminStatCard, { label: "Đã xuất bản", value: moderationMetrics.total_published, helper: "Đang hiển thị công khai", tone: "success" }),
        /* @__PURE__ */ jsx(AdminStatCard, { label: "Đã gỡ bỏ", value: moderationMetrics.total_archived, helper: `${moderationMetrics.total_all} nội dung trong hệ thống`, tone: "danger" })
      ] }),
      /* @__PURE__ */ jsxs("section", { className: "sr-table-card", children: [
        /* @__PURE__ */ jsxs("div", { className: "p-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sr-border)]", children: [
          /* @__PURE__ */ jsx("div", { className: "sr-segment-group", role: "group", "aria-label": "Lọc trạng thái bài viết", children: [
            { id: "draft", label: `Chờ duyệt (${moderationMetrics.total_pending})` },
            { id: "published", label: `Đã xuất bản (${moderationMetrics.total_published})` },
            { id: "archived", label: `Đã gỡ bỏ (${moderationMetrics.total_archived})` },
            { id: "all", label: `Tất cả bài viết (${moderationMetrics.total_all})` }
          ].map((tab) => /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              "aria-pressed": moderationFilter === tab.id,
              onClick: () => setModerationFilter(tab.id),
              className: `sr-segment-btn ${moderationFilter === tab.id ? "is-selected" : ""}`,
              children: tab.label
            },
            tab.id
          )) }),
          /* @__PURE__ */ jsxs("div", { className: "sr-toolbar-search", children: [
            /* @__PURE__ */ jsx(Search, { size: 14, "aria-hidden": "true" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "search",
                "aria-label": "Tìm tiêu đề, tác giả, nội dung",
                placeholder: "Tìm tiêu đề, tác giả, nội dung...",
                value: moderationSearch,
                onChange: (e) => setModerationSearch(e.target.value)
              }
            )
          ] })
        ] }),
        filteredModerationPosts.length === 0 ? /* @__PURE__ */ jsx("p", { className: "p-8 text-center text-sm text-[var(--sr-text-muted)] m-0", children: moderationFilter === "draft" ? "Không có bài viết nào đang chờ kiểm duyệt." : "Không tìm thấy bài viết phù hợp với bộ lọc hiện tại." }) : /* @__PURE__ */ jsx("div", { className: "divide-y divide-[var(--sr-border)]", children: filteredModerationPosts.map((post) => {
          const isDraft = post.status === "draft";
          const isPublished = post.status === "published";
          const isArchived = post.status === "archived";
          return /* @__PURE__ */ jsxs("article", { className: "p-5 space-y-4", children: [
            /* @__PURE__ */ jsxs("div", { className: "flex items-start justify-between gap-4 flex-wrap", children: [
              /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-3", children: [
                /* @__PURE__ */ jsx("span", { className: "sr-avatar", "aria-hidden": "true", children: post.author_initials || "ST" }),
                /* @__PURE__ */ jsxs("div", { children: [
                  /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
                    /* @__PURE__ */ jsx("span", { className: "font-semibold text-sm text-[var(--sr-text-primary)]", children: post.author_name }),
                    /* @__PURE__ */ jsx("span", { className: "sr-badge sr-badge-neutral", children: post.role_badge })
                  ] }),
                  /* @__PURE__ */ jsxs("div", { className: "text-xs text-[var(--sr-text-muted)] flex items-center gap-2 mt-0.5", children: [
                    /* @__PURE__ */ jsx("span", { children: post.created_at }),
                    /* @__PURE__ */ jsx("span", { children: "·" }),
                    /* @__PURE__ */ jsxs("span", { className: "flex items-center gap-1 text-[var(--sr-accent-ink)] font-medium", children: [
                      /* @__PURE__ */ jsx(MapPin, { className: "w-3 h-3" }),
                      post.location_tag
                    ] })
                  ] })
                ] })
              ] }),
              /* @__PURE__ */ jsxs("div", { children: [
                isDraft && /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-warn", children: [
                  /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
                  /* @__PURE__ */ jsx("span", { children: "Chờ BQL duyệt" })
                ] }),
                isPublished && /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-moss", children: [
                  /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
                  /* @__PURE__ */ jsx("span", { children: "Đã phê duyệt" })
                ] }),
                isArchived && /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-urgent", children: [
                  /* @__PURE__ */ jsx("span", { className: "sr-badge-dot", "aria-hidden": "true" }),
                  /* @__PURE__ */ jsx("span", { children: "Đã gỡ bỏ" })
                ] })
              ] })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-1 md:grid-cols-4 gap-4 items-start", children: [
              /* @__PURE__ */ jsxs("div", { className: "md:col-span-3 space-y-2", children: [
                /* @__PURE__ */ jsx("h4", { className: "font-semibold text-[var(--sr-text-primary)] text-sm leading-snug m-0", children: post.title }),
                /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-secondary)] leading-relaxed whitespace-pre-line m-0", children: post.content }),
                post.collected_kg > 0 && /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-moss", children: [
                  /* @__PURE__ */ jsx(Recycle, { className: "w-3.5 h-3.5" }),
                  /* @__PURE__ */ jsxs("span", { children: [
                    "Hành động xanh: đã thu gom ",
                    post.collected_kg,
                    " kg rác (+",
                    post.collected_kg * 10,
                    " RE-Points)"
                  ] })
                ] })
              ] }),
              post.thumbnail_url && /* @__PURE__ */ jsx("div", { className: "md:col-span-1 rounded-xl overflow-hidden border border-[var(--sr-border)] h-28 w-full bg-[var(--sr-bg-subtle)]", children: /* @__PURE__ */ jsx(
                "img",
                {
                  src: post.thumbnail_url,
                  alt: "Ảnh đính kèm bài viết",
                  className: "w-full h-full object-cover",
                  onError: (e) => {
                    e.target.onerror = null;
                    e.target.src = "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=400&q=80";
                  }
                }
              ) })
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between pt-2 text-xs", children: [
              /* @__PURE__ */ jsxs("span", { className: "text-[var(--sr-text-muted)]", children: [
                "Mã bài viết: ",
                /* @__PURE__ */ jsxs("strong", { className: "font-mono text-[var(--sr-text-primary)]", children: [
                  "#",
                  post.id
                ] })
              ] }),
              /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
                isDraft && /* @__PURE__ */ jsxs(Fragment, { children: [
                  /* @__PURE__ */ jsxs(
                    "button",
                    {
                      type: "button",
                      disabled: actionLoadingId === post.id,
                      onClick: () => handleReviewPost(post.id, "approve"),
                      className: "sr-btn sr-btn-sm sr-btn-primary",
                      children: [
                        /* @__PURE__ */ jsx(Check, { size: 14, "aria-hidden": "true" }),
                        /* @__PURE__ */ jsx("span", { children: "Phê duyệt công khai" })
                      ]
                    }
                  ),
                  /* @__PURE__ */ jsxs(
                    "button",
                    {
                      type: "button",
                      disabled: actionLoadingId === post.id,
                      onClick: () => setRejectModal({
                        isOpen: true,
                        post,
                        reasonPreset: "Vi phạm quy định bảo vệ động vật hoang dã",
                        reasonCustom: ""
                      }),
                      className: "sr-btn sr-btn-sm sr-btn-destructive",
                      children: [
                        /* @__PURE__ */ jsx(XCircle, { size: 14, "aria-hidden": "true" }),
                        /* @__PURE__ */ jsx("span", { children: "Từ chối" })
                      ]
                    }
                  )
                ] }),
                isPublished && /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    disabled: actionLoadingId === post.id,
                    onClick: () => setRejectModal({
                      isOpen: true,
                      post,
                      reasonPreset: "Hình ảnh không phù hợp hoặc xả rác",
                      reasonCustom: ""
                    }),
                    className: "sr-btn sr-btn-sm sr-btn-destructive",
                    children: [
                      /* @__PURE__ */ jsx(ShieldAlert, { size: 14, "aria-hidden": "true" }),
                      /* @__PURE__ */ jsx("span", { children: "Gỡ bỏ bài viết" })
                    ]
                  }
                ),
                isArchived && /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    disabled: actionLoadingId === post.id,
                    onClick: () => handleReviewPost(post.id, "restore"),
                    className: "sr-btn sr-btn-sm sr-btn-secondary",
                    children: [
                      /* @__PURE__ */ jsx(RotateCcw, { size: 14, "aria-hidden": "true" }),
                      /* @__PURE__ */ jsx("span", { children: "Khôi phục về chờ duyệt" })
                    ]
                  }
                )
              ] })
            ] })
          ] }, post.id);
        }) })
      ] })
    ] }) : activeTab === "alerts" ? /* @__PURE__ */ jsx("div", { className: "sr-grid-2", children: alerts.map((item) => /* @__PURE__ */ jsxs("article", { className: "sr-card justify-between", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-start justify-between gap-3", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
          item.is_pinned && /* @__PURE__ */ jsxs("span", { className: "sr-badge sr-badge-warn", children: [
            /* @__PURE__ */ jsx(Pin, { className: "w-3 h-3" }),
            /* @__PURE__ */ jsx("span", { children: "Ghim ưu tiên" })
          ] }),
          /* @__PURE__ */ jsx("span", { className: `sr-badge ${item.alert_level === "warning" ? "sr-badge-urgent" : item.alert_level === "success" ? "sr-badge-moss" : "sr-badge-neutral"}`, children: item.alert_level === "warning" ? "Nguy cơ sạt lở / Hạn chế" : item.alert_level === "success" ? "Đã khắc phục xong" : "Thông báo hướng dẫn" })
        ] }),
        /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-muted)] shrink-0", children: item.created_at })
      ] }),
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsx("h3", { className: "sr-h2 m-0", children: item.title }),
        /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-secondary)] mt-1.5 leading-relaxed line-clamp-3 m-0", children: item.content })
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between pt-3 border-t border-[var(--sr-border)] text-xs text-[var(--sr-text-muted)]", children: [
        /* @__PURE__ */ jsxs("span", { className: "flex items-center gap-1 font-semibold text-[var(--sr-accent-ink)]", children: [
          /* @__PURE__ */ jsx(MapPin, { className: "w-3.5 h-3.5" }),
          item.location_tag
        ] }),
        /* @__PURE__ */ jsxs("span", { children: [
          item.likes_count,
          " lượt tương tác · ",
          item.comments_count,
          " phản hồi"
        ] })
      ] })
    ] }, item.id)) }) : /* @__PURE__ */ jsx("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4", children: campaigns.map((ev) => /* @__PURE__ */ jsxs("article", { className: "sr-table-card overflow-hidden flex flex-col justify-between", children: [
      /* @__PURE__ */ jsxs("div", { children: [
        /* @__PURE__ */ jsxs("div", { className: "h-40 w-full overflow-hidden relative", children: [
          /* @__PURE__ */ jsx("img", { src: ev.image, alt: ev.title, className: "w-full h-full object-cover" }),
          /* @__PURE__ */ jsx("span", { className: "sr-badge sr-badge-moss absolute top-3 right-3", children: ev.reward_points })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "p-5 space-y-2", children: [
          /* @__PURE__ */ jsx("h3", { className: "sr-h2 m-0", children: ev.title }),
          /* @__PURE__ */ jsxs("p", { className: "text-xs text-[var(--sr-text-secondary)] flex items-center gap-1.5 m-0", children: [
            /* @__PURE__ */ jsx(Users, { className: "w-3.5 h-3.5 text-[var(--sr-accent)]" }),
            "Đơn vị tổ chức: ",
            ev.organizer
          ] }),
          /* @__PURE__ */ jsxs("p", { className: "text-xs text-[var(--sr-text-secondary)] flex items-center gap-1.5 m-0", children: [
            /* @__PURE__ */ jsx(Clock, { className: "w-3.5 h-3.5 text-[var(--sr-accent)]" }),
            "Thời gian: ",
            ev.event_date
          ] }),
          /* @__PURE__ */ jsxs("p", { className: "text-xs text-[var(--sr-text-secondary)] flex items-center gap-1.5 m-0", children: [
            /* @__PURE__ */ jsx(Recycle, { className: "w-3.5 h-3.5 text-[var(--sr-accent)]" }),
            "Mục tiêu: ",
            ev.target_kg
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsx("div", { className: "px-5 pb-5 pt-0", children: /* @__PURE__ */ jsxs("div", { className: "p-3 bg-[var(--sr-bg-page)] rounded-xl border border-[var(--sr-border)] flex items-center justify-between text-xs", children: [
        /* @__PURE__ */ jsx("span", { className: "text-[var(--sr-text-secondary)]", children: "Đã ghi danh:" }),
        /* @__PURE__ */ jsxs("span", { className: "font-bold text-[var(--sr-accent)]", children: [
          ev.participants_count,
          " / ",
          ev.max_participants,
          " Tình nguyện viên"
        ] })
      ] }) })
    ] }, ev.id)) }),
    activeTab === "incidents" && /* @__PURE__ */ jsx(AdminIncidentsPage, { embedded: true }),
    showModal && /* @__PURE__ */ jsx("div", { role: "dialog", "aria-modal": "true", "aria-label": "Biểu mẫu nội dung quản trị", className: "fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 motion-backdrop-enter", children: /* @__PURE__ */ jsxs("div", { className: "bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl motion-modal-enter", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex justify-between items-center pb-3 border-b border-[var(--sr-border)]", children: [
        /* @__PURE__ */ jsx("h2", { className: "text-lg font-bold text-[var(--sr-text-primary)]", children: activeTab === "alerts" ? "Phát cảnh báo / thông báo mới" : "Tạo chiến dịch dọn rác cộng đồng" }),
        /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            "aria-label": "Đóng biểu mẫu",
            onClick: () => setShowModal(false),
            className: "sr-btn sr-btn-sm sr-btn-ghost",
            children: /* @__PURE__ */ jsx(X, { size: 16 })
          }
        )
      ] }),
      activeTab === "alerts" ? /* @__PURE__ */ jsxs("form", { onSubmit: handleCreateAlert, className: "space-y-4 text-xs", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Tiêu đề thông báo *" }),
          /* @__PURE__ */ jsx(
            "input",
            {
              type: "text",
              required: true,
              placeholder: "Ví dụ: Cảnh báo sạt lở đá cung đường Hoàng Sa...",
              value: alertForm.title,
              onChange: (e) => setAlertForm({ ...alertForm, title: e.target.value }),
              className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Mức độ cảnh báo" }),
          /* @__PURE__ */ jsx(
            SaasSelect,
            {
              value: alertForm.alert_level,
              options: [
                { value: "warning", label: "Nguy cơ sạt lở / hạn chế lưu thông (cảnh báo đỏ)" },
                { value: "info", label: "Thông báo hướng dẫn chung (xanh dương)" },
                { value: "success", label: "Thông báo đã khắc phục xong (xanh lá)" }
              ],
              onChange: (val) => setAlertForm({ ...alertForm, alert_level: val }),
              className: "w-full"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Khu vực áp dụng" }),
          /* @__PURE__ */ jsx(
            "input",
            {
              type: "text",
              value: alertForm.location_tag,
              onChange: (e) => setAlertForm({ ...alertForm, location_tag: e.target.value }),
              className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Nội dung chi tiết thông báo *" }),
          /* @__PURE__ */ jsx(
            "textarea",
            {
              rows: 4,
              required: true,
              placeholder: "Nhập nội dung thông báo gửi đến toàn thể du khách và các đơn vị lữ hành...",
              value: alertForm.content,
              onChange: (e) => setAlertForm({ ...alertForm, content: e.target.value }),
              className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ jsx(
            "input",
            {
              type: "checkbox",
              id: "is_pinned",
              checked: alertForm.is_pinned,
              onChange: (e) => setAlertForm({ ...alertForm, is_pinned: e.target.checked }),
              className: "w-4 h-4 text-[var(--sr-accent)] rounded"
            }
          ),
          /* @__PURE__ */ jsx("label", { htmlFor: "is_pinned", className: "text-xs font-semibold text-[var(--sr-text-primary)]", children: "Ghim lên đầu trang cộng đồng & phát chuông thông báo" })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex justify-end gap-3 pt-3 border-t border-[var(--sr-border)]", children: [
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              onClick: () => setShowModal(false),
              className: "px-4 py-2 border border-[var(--sr-border)] text-[var(--sr-text-secondary)] rounded-xl font-bold hover:bg-[var(--sr-bg-page)]",
              children: "Hủy"
            }
          ),
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "submit",
              className: "px-5 py-2 bg-[var(--sr-accent)] text-white rounded-xl font-bold hover:bg-[var(--sr-accent-hover)]",
              children: "Xuất bản ngay"
            }
          )
        ] })
      ] }) : /* @__PURE__ */ jsxs("form", { onSubmit: handleCreateCampaign, className: "space-y-4 text-xs", children: [
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Tên chiến dịch *" }),
          /* @__PURE__ */ jsx(
            "input",
            {
              type: "text",
              required: true,
              placeholder: "Ví dụ: Chủ nhật xanh - làm sạch Bãi Nam...",
              value: campaignForm.title,
              onChange: (e) => setCampaignForm({ ...campaignForm, title: e.target.value }),
              className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-3", children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Thời gian diễn ra *" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                required: true,
                placeholder: "06:30 Chủ nhật hàng tuần",
                value: campaignForm.event_date,
                onChange: (e) => setCampaignForm({ ...campaignForm, event_date: e.target.value }),
                className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Số TNV tối đa" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "number",
                value: campaignForm.max_participants,
                onChange: (e) => setCampaignForm({ ...campaignForm, max_participants: parseInt(e.target.value) || 30 }),
                className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-3", children: [
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Mục tiêu thu gom" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                value: campaignForm.target_kg,
                onChange: (e) => setCampaignForm({ ...campaignForm, target_kg: e.target.value }),
                className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { children: [
            /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Điểm thưởng RE-Points" }),
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                value: campaignForm.reward_points,
                onChange: (e) => setCampaignForm({ ...campaignForm, reward_points: e.target.value }),
                className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Link ảnh bìa sự kiện" }),
          /* @__PURE__ */ jsx(
            "input",
            {
              type: "url",
              value: campaignForm.image,
              onChange: (e) => setCampaignForm({ ...campaignForm, image: e.target.value }),
              className: "w-full p-3 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex justify-end gap-3 pt-3 border-t border-[var(--sr-border)]", children: [
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              onClick: () => setShowModal(false),
              className: "px-4 py-2 border border-[var(--sr-border)] text-[var(--sr-text-secondary)] rounded-xl font-bold hover:bg-[var(--sr-bg-page)]",
              children: "Hủy"
            }
          ),
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "submit",
              className: "px-5 py-2 bg-[var(--sr-accent)] text-white rounded-xl font-bold hover:bg-[var(--sr-accent-hover)]",
              children: "Khởi tạo sự kiện"
            }
          )
        ] })
      ] })
    ] }) }),
    rejectModal.isOpen && /* @__PURE__ */ jsx("div", { role: "dialog", "aria-modal": "true", "aria-label": "Xác nhận kiểm duyệt nội dung", className: "fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 motion-backdrop-enter", children: /* @__PURE__ */ jsxs("div", { className: "bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl motion-modal-enter", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex justify-between items-center pb-3 border-b border-[var(--sr-border)]", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-[var(--sr-urgent-ink)] font-bold text-base", children: [
          /* @__PURE__ */ jsx(ShieldAlert, { className: "w-5 h-5" }),
          /* @__PURE__ */ jsx("span", { children: "Từ chối / gỡ bỏ bài viết" })
        ] }),
        /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            "aria-label": "Đóng hộp thoại từ chối",
            onClick: () => setRejectModal({ ...rejectModal, isOpen: false, post: null }),
            className: "sr-btn sr-btn-sm sr-btn-ghost",
            children: /* @__PURE__ */ jsx(X, { size: 16 })
          }
        )
      ] }),
      /* @__PURE__ */ jsxs("div", { className: "space-y-3 text-xs", children: [
        /* @__PURE__ */ jsxs("p", { className: "text-[var(--sr-text-secondary)] m-0", children: [
          "Bạn đang từ chối hoặc gỡ bài viết ",
          /* @__PURE__ */ jsxs("strong", { className: "text-[var(--sr-text-primary)]", children: [
            "#",
            (_a = rejectModal.post) == null ? void 0 : _a.id
          ] }),
          " của ",
          /* @__PURE__ */ jsx("strong", { className: "text-[var(--sr-text-primary)]", children: (_b = rejectModal.post) == null ? void 0 : _b.author_name }),
          "."
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1.5", children: "Lý do từ chối *" }),
          /* @__PURE__ */ jsx("div", { className: "space-y-2", children: [
            "Vi phạm quy định bảo vệ động vật hoang dã (tiếp cận, cho ăn voọc)",
            "Hình ảnh không phù hợp hoặc có hành vi xả rác bừa bãi",
            "Cung cấp thông tin sai lệch về thời tiết / cảnh báo sạt lở",
            "Quảng cáo dịch vụ trái phép hoặc không đúng sự thật"
          ].map((preset) => /* @__PURE__ */ jsxs("label", { className: "flex items-start gap-2 p-2 rounded-xl border border-[var(--sr-border)] hover:bg-[var(--sr-bg-page)] cursor-pointer", children: [
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "radio",
                name: "rejection_preset",
                checked: rejectModal.reasonPreset === preset,
                onChange: () => setRejectModal({ ...rejectModal, reasonPreset: preset }),
                className: "mt-0.5 text-[var(--sr-accent)]"
              }
            ),
            /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-primary)]", children: preset })
          ] }, preset)) })
        ] }),
        /* @__PURE__ */ jsxs("div", { children: [
          /* @__PURE__ */ jsx("label", { className: "font-bold text-[var(--sr-text-primary)] block mb-1", children: "Ghi chú bổ sung (tùy chọn)" }),
          /* @__PURE__ */ jsx(
            "textarea",
            {
              rows: 3,
              placeholder: "Ghi chú chi tiết gửi cho tác giả...",
              value: rejectModal.reasonCustom,
              onChange: (e) => setRejectModal({ ...rejectModal, reasonCustom: e.target.value }),
              className: "w-full p-2.5 border border-[var(--sr-border)] rounded-xl focus:outline-none focus:border-[var(--sr-accent)] text-xs"
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "flex justify-end gap-3 pt-3 border-t border-[var(--sr-border)]", children: [
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              onClick: () => setRejectModal({ ...rejectModal, isOpen: false, post: null }),
              className: "px-4 py-2 border border-[var(--sr-border)] text-[var(--sr-text-secondary)] rounded-xl font-bold hover:bg-[var(--sr-bg-page)]",
              children: "Hủy"
            }
          ),
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              onClick: confirmReject,
              className: "px-4 py-2 bg-[var(--sr-urgent)] hover:bg-[var(--sr-urgent)] text-white rounded-xl font-bold transition-colors",
              children: "Xác nhận gỡ bài"
            }
          )
        ] })
      ] })
    ] }) })
  ] });
}
export {
  AdminContentPage as default
};
