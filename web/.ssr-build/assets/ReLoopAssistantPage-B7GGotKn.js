import { jsx, jsxs, Fragment } from "react/jsx-runtime";
import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, ClipboardList, Loader, Plus, Sparkles, Building2, Send, MessageSquare } from "lucide-react";
import { a as api } from "../entry-server.js";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, CartesianGrid, XAxis, YAxis, LineChart, Line, AreaChart, Area, BarChart, Bar } from "recharts";
import { R as RouteMapPicker } from "./RouteMapPicker-Bu7unOVz.js";
import { S as SaasSelect } from "./SaasPrimitives-fT6vyHJY.js";
import { e as extractErrorMessage } from "./apiError-CUML8set.js";
import { A as AdminPageShell } from "./AdminPageShell-DiQWu6rD.js";
import { u as usePageTitle } from "./PageTitleContext-0jNmOP_G.js";
import "react-dom/server";
import "react-router-dom/server.mjs";
import "axios";
import "@tanstack/react-query";
import "idb-keyval";
import "@supabase/supabase-js";
import "react-leaflet";
import "leaflet";
/* empty css                     */
import "react-dom";
const ENDPOINT = "/cms-chatbot/agent/chat/";
const HISTORY_ENDPOINT = "/cms-chatbot/agent/history/";
const SESSIONS_ENDPOINT = "/cms-chatbot/agent/sessions/";
async function sendChatMessage(message, sessionId) {
  const response = await api.post(ENDPOINT, {
    message,
    session_id: sessionId
  });
  return response.data;
}
async function loadChatHistory(sessionId) {
  const response = await api.get(HISTORY_ENDPOINT, { params: { session_id: sessionId } });
  return response.data;
}
async function listChatSessions() {
  const response = await api.get(SESSIONS_ENDPOINT);
  return response.data;
}
const DIFFICULTY_LABELS = {
  easy: "Dễ",
  moderate: "Trung bình",
  challenging: "Thử thách",
  expert: "Chuyên gia"
};
function difficultyLabel(value) {
  return DIFFICULTY_LABELS[value] || value || "—";
}
function normalizeParts(message, answer) {
  const parts = Array.isArray(message == null ? void 0 : message.parts) ? message.parts.filter((part) => part && typeof part === "object") : [];
  if (parts.length) return parts;
  return answer ? [{ type: "text", text: answer }] : [];
}
function normalizeBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];
  const normalized = [];
  for (const block of blocks) {
    if (!block || typeof block !== "object") continue;
    if (block.type === "tour_list") {
      const items = Array.isArray(block.items) ? block.items.filter((tour) => tour && tour.id != null) : [];
      if (items.length) normalized.push({ ...block, items });
    } else if (block.type === "draft_preview") {
      const items = Array.isArray(block.items) ? block.items.filter(
        (item) => item && typeof item === "object" && item.draft && typeof item.draft === "object"
      ) : [];
      if (items.length) normalized.push({ ...block, items });
    }
  }
  return normalized;
}
function hasRenderableContent(payload) {
  var _a;
  if (!payload) return false;
  if (typeof payload.answer === "string" && payload.answer.trim()) return true;
  return Array.isArray((_a = payload.message) == null ? void 0 : _a.parts) && payload.message.parts.length > 0;
}
function normalizeAssistantMessage(payload, { id, timestamp } = {}) {
  const answer = typeof (payload == null ? void 0 : payload.answer) === "string" ? payload.answer : "";
  return {
    id: id || `assistant-${Date.now()}`,
    role: "assistant",
    content: answer,
    parts: normalizeParts(payload == null ? void 0 : payload.message, answer),
    blocks: normalizeBlocks(payload == null ? void 0 : payload.blocks),
    timestamp: timestamp || (/* @__PURE__ */ new Date()).toISOString()
  };
}
function normalizeHistoryMessage(message) {
  if (!message || typeof message !== "object") return null;
  const content = typeof message.content === "string" ? message.content : "";
  if (message.role === "user") {
    return {
      id: message.id,
      role: "user",
      content,
      timestamp: message.timestamp
    };
  }
  if (message.role !== "assistant") return null;
  return {
    id: message.id,
    role: "assistant",
    content,
    parts: normalizeParts(message, content),
    blocks: normalizeBlocks(message.blocks),
    isError: Boolean(message.isError),
    timestamp: message.timestamp
  };
}
const ERROR_MESSAGES = {
  INVALID_REQUEST: "Tin nhắn không hợp lệ, vui lòng thử lại.",
  EMPTY_MODEL_RESPONSE: "Trợ lý không phản hồi được, thử lại sau.",
  MAX_LOOPS_REACHED: "Trợ lý đang gặp khó khăn, thử lại sau.",
  MODEL_PROVIDER_ERROR: "Dịch vụ trợ lý tạm gián đoạn.",
  PROVIDER_TIMEOUT: "Trợ lý phản hồi chậm, vui lòng thử lại.",
  AGENT_DISABLED: "Trợ lý đang bảo trì.",
  BACKEND_UNAVAILABLE: "Hệ thống đang bận, thử lại sau.",
  PROVIDER_NOT_CONFIGURED: "Trợ lý chưa sẵn sàng.",
  TOOL_CALL_LIMIT: "Trợ lý đang gặp khó khăn, thử lại sau.",
  MALFORMED_TOOL_CALL: "Trợ lý đang gặp khó khăn, thử lại sau.",
  UNKNOWN_TOOL: "Trợ lý đang gặp khó khăn, thử lại sau.",
  TOOL_TIMEOUT: "Trợ lý phản hồi chậm, vui lòng thử lại.",
  TOOL_RESULT_TOO_LARGE: "Trợ lý đang gặp khó khăn, thử lại sau.",
  INVALID_PROVIDER_RESPONSE: "Dịch vụ trợ lý tạm gián đoạn.",
  INVALID_CONFIGURATION: "Trợ lý chưa sẵn sàng.",
  RATE_LIMITED: "Bạn gửi quá nhanh, chờ một chút nhé.",
  NETWORK_ERROR: "Không thể kết nối, kiểm tra lại mạng.",
  UNAUTHENTICATED: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
  FORBIDDEN: "Bạn không có quyền sử dụng tính năng này.",
  CONFIRMATION_REQUIRED: "Cần xác nhận trước khi thực hiện thay đổi.",
  APPROVAL_EXPIRED: "Xác nhận đã hết hạn, vui lòng thực hiện lại.",
  DEFAULT: "Đã xảy ra lỗi, vui lòng thử lại."
};
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function generateSessionId() {
  return `web-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function getStoredSessionId() {
  const key = "reloop_chat_session_id";
  const stored = window.localStorage.getItem(key);
  if (stored) return stored;
  const generated = generateSessionId();
  window.localStorage.setItem(key, generated);
  return generated;
}
function mapError(error) {
  var _a, _b, _c, _d, _e;
  if (((_a = error == null ? void 0 : error.response) == null ? void 0 : _a.status) === 429) return ERROR_MESSAGES.RATE_LIMITED;
  if (((_b = error == null ? void 0 : error.response) == null ? void 0 : _b.status) === 401) return ERROR_MESSAGES.UNAUTHENTICATED;
  const code = (_e = (_d = (_c = error == null ? void 0 : error.response) == null ? void 0 : _c.data) == null ? void 0 : _d.error) == null ? void 0 : _e.code;
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  if ((error == null ? void 0 : error.code) === "ERR_NETWORK" || (error == null ? void 0 : error.code) === "ECONNABORTED") {
    return ERROR_MESSAGES.NETWORK_ERROR;
  }
  return ERROR_MESSAGES.DEFAULT;
}
function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const sessionIdRef = useRef(getStoredSessionId());
  const [sessionId, setSessionId] = useState(sessionIdRef.current);
  const loadTokenRef = useRef(0);
  const refreshSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const data = await listChatSessions();
      if ((data == null ? void 0 : data.ok) && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch {
    } finally {
      setSessionsLoading(false);
    }
  }, []);
  const loadSession = useCallback(async (id) => {
    const token = loadTokenRef.current + 1;
    loadTokenRef.current = token;
    setIsLoading(true);
    try {
      const data = await loadChatHistory(id);
      if (token !== loadTokenRef.current) return;
      if ((data == null ? void 0 : data.ok) && Array.isArray(data.messages)) {
        setMessages(data.messages.map(normalizeHistoryMessage).filter(Boolean));
      } else {
        setMessages([]);
      }
    } catch {
      if (token === loadTokenRef.current) setMessages([]);
    } finally {
      if (token === loadTokenRef.current) setIsLoading(false);
    }
  }, []);
  useEffect(() => {
    refreshSessions();
    loadSession(sessionIdRef.current);
  }, [refreshSessions, loadSession]);
  const selectSession = useCallback(
    (id) => {
      if (!id || id === sessionIdRef.current) return;
      sessionIdRef.current = id;
      setSessionId(id);
      window.localStorage.setItem("reloop_chat_session_id", id);
      loadSession(id);
    },
    [loadSession]
  );
  const sendMessage = useCallback(
    async (text) => {
      var _a;
      const trimmed = text.trim();
      if (!trimmed) return;
      const userMsg = {
        id: generateId(),
        role: "user",
        content: trimmed,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      try {
        const data = await sendChatMessage(trimmed, sessionIdRef.current);
        if ((data == null ? void 0 : data.ok) && hasRenderableContent(data)) {
          setMessages((prev) => [
            ...prev,
            normalizeAssistantMessage(data, {
              id: generateId(),
              timestamp: (/* @__PURE__ */ new Date()).toISOString()
            })
          ]);
        } else {
          const errorText = ((_a = data == null ? void 0 : data.error) == null ? void 0 : _a.message) || ERROR_MESSAGES.DEFAULT;
          setMessages((prev) => [
            ...prev,
            {
              id: generateId(),
              role: "assistant",
              content: errorText,
              parts: [],
              blocks: [],
              timestamp: (/* @__PURE__ */ new Date()).toISOString(),
              isError: true
            }
          ]);
        }
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: "assistant",
            content: mapError(err),
            parts: [],
            blocks: [],
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            isError: true
          }
        ]);
      } finally {
        setIsLoading(false);
        refreshSessions();
      }
    },
    [refreshSessions]
  );
  const resetChat = useCallback(() => {
    const next = generateSessionId();
    sessionIdRef.current = next;
    setSessionId(next);
    window.localStorage.setItem("reloop_chat_session_id", next);
    setMessages([]);
    refreshSessions();
  }, [refreshSessions]);
  return {
    messages,
    isLoading,
    sessions,
    sessionsLoading,
    sessionId,
    sendMessage,
    selectSession,
    refreshSessions,
    resetChat
  };
}
const SERIES_COLORS = ["#4a6b5d", "#8fae9c", "#c9a227", "#4f7cac", "#b4654a"];
const SUPPORTED_TYPES = /* @__PURE__ */ new Set(["bar", "line", "area", "pie"]);
const numberFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
function formatValue(value) {
  return typeof value === "number" && Number.isFinite(value) ? numberFormatter.format(value) : value;
}
function formatTick(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${(value / 1e9).toFixed(1)} tỷ`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(1)} tr`;
  if (abs >= 1e3) return `${Math.round(value / 1e3)}k`;
  return String(value);
}
function normalizeChart(input) {
  if (!input || typeof input !== "object") return null;
  const data = Array.isArray(input.data) ? input.data.filter((row) => row && typeof row === "object" && !Array.isArray(row)) : [];
  if (!data.length) return null;
  const rawType = String(input.type || "").toLowerCase();
  const type = SUPPORTED_TYPES.has(rawType) ? rawType : "bar";
  const xField = typeof input.xField === "string" && data[0][input.xField] !== void 0 ? input.xField : Object.keys(data[0])[0];
  const declaredSeries = Array.isArray(input.series) ? input.series : [];
  let series = declaredSeries.filter((item) => item && typeof item.field === "string" && data[0][item.field] !== void 0).map((item, index) => ({
    field: item.field,
    name: typeof item.name === "string" && item.name.trim() ? item.name : item.field,
    color: SERIES_COLORS[index % SERIES_COLORS.length]
  }));
  if (!series.length) {
    const fallbackField = Object.keys(data[0]).find(
      (key) => key !== xField && Number.isFinite(Number(data[0][key]))
    );
    if (!fallbackField) return null;
    series = [{ field: fallbackField, name: fallbackField, color: SERIES_COLORS[0] }];
  }
  return {
    type,
    title: typeof input.title === "string" ? input.title.trim() : "",
    description: typeof input.description === "string" ? input.description.trim() : "",
    xField,
    series,
    data
  };
}
function AxisChart({ model }) {
  const commonAxes = /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx(CartesianGrid, { stroke: "#e8eee9", strokeDasharray: "4 4", vertical: false }),
    /* @__PURE__ */ jsx(XAxis, { dataKey: model.xField, tick: { fill: "#6b7a72", fontSize: 11 }, axisLine: false, tickLine: false }),
    /* @__PURE__ */ jsx(YAxis, { tickFormatter: formatTick, tick: { fill: "#6b7a72", fontSize: 10 }, axisLine: false, tickLine: false, width: 52 }),
    /* @__PURE__ */ jsx(Tooltip, { formatter: (value, name) => [formatValue(value), name], contentStyle: { borderRadius: 10, borderColor: "#dce3dd", fontSize: 12 } }),
    model.series.length > 1 && /* @__PURE__ */ jsx(Legend, { wrapperStyle: { fontSize: 11 } })
  ] });
  if (model.type === "line") {
    return /* @__PURE__ */ jsxs(LineChart, { data: model.data, margin: { top: 8, right: 8, left: 0, bottom: 0 }, children: [
      commonAxes,
      model.series.map((item) => /* @__PURE__ */ jsx(
        Line,
        {
          type: "monotone",
          dataKey: item.field,
          name: item.name,
          stroke: item.color,
          strokeWidth: 2,
          dot: model.data.length <= 24
        },
        item.field
      ))
    ] });
  }
  if (model.type === "area") {
    return /* @__PURE__ */ jsxs(AreaChart, { data: model.data, margin: { top: 8, right: 8, left: 0, bottom: 0 }, children: [
      commonAxes,
      model.series.map((item) => /* @__PURE__ */ jsx(
        Area,
        {
          type: "monotone",
          dataKey: item.field,
          name: item.name,
          stroke: item.color,
          fill: item.color,
          fillOpacity: 0.18,
          strokeWidth: 2
        },
        item.field
      ))
    ] });
  }
  return /* @__PURE__ */ jsxs(BarChart, { data: model.data, margin: { top: 8, right: 8, left: 0, bottom: 0 }, children: [
    commonAxes,
    model.series.map((item) => /* @__PURE__ */ jsx(Bar, { dataKey: item.field, name: item.name, fill: item.color, radius: [6, 6, 0, 0], maxBarSize: 44 }, item.field))
  ] });
}
function PieChartView({ model }) {
  return /* @__PURE__ */ jsxs(PieChart, { children: [
    /* @__PURE__ */ jsx(
      Pie,
      {
        data: model.data,
        dataKey: model.series[0].field,
        nameKey: model.xField,
        outerRadius: "72%",
        stroke: "none",
        children: model.data.map((entry, index) => /* @__PURE__ */ jsx(Cell, { fill: SERIES_COLORS[index % SERIES_COLORS.length] }, `slice-${index}`))
      }
    ),
    /* @__PURE__ */ jsx(Tooltip, { formatter: (value, name) => [formatValue(value), name], contentStyle: { borderRadius: 10, borderColor: "#dce3dd", fontSize: 12 } }),
    /* @__PURE__ */ jsx(Legend, { wrapperStyle: { fontSize: 11 } })
  ] });
}
function DynamicChartRenderer({ chart }) {
  const model = React.useMemo(() => normalizeChart(chart), [chart]);
  if (!model) {
    return /* @__PURE__ */ jsx("div", { className: "reloop-chart-empty", children: "Chưa có dữ liệu biểu đồ." });
  }
  return /* @__PURE__ */ jsxs("figure", { className: "reloop-chart-card", role: "img", "aria-label": model.title || "Biểu đồ số liệu", children: [
    model.title && /* @__PURE__ */ jsx("figcaption", { className: "reloop-chart-title", children: model.title }),
    model.description && /* @__PURE__ */ jsx("p", { className: "reloop-chart-desc", children: model.description }),
    /* @__PURE__ */ jsx("div", { className: "reloop-chart-canvas", children: /* @__PURE__ */ jsx(ResponsiveContainer, { width: "100%", height: "100%", children: model.type === "pie" ? /* @__PURE__ */ jsx(PieChartView, { model }) : /* @__PURE__ */ jsx(AxisChart, { model }) }) })
  ] });
}
const INLINE_PATTERN = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*|_[^_\n]+_)/g;
function safeHref(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return null;
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (url.startsWith("/") || url.startsWith("#")) return url;
  return null;
}
function renderInline(text, keyPrefix) {
  const source = String(text ?? "");
  const nodes = [];
  const pattern = new RegExp(INLINE_PATTERN.source, "g");
  let lastIndex = 0;
  let tokenIndex = 0;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) nodes.push(source.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex++}`;
    if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(/* @__PURE__ */ jsx("strong", { children: renderInline(token.slice(2, -2), key) }, key));
    } else if (token.startsWith("`")) {
      nodes.push(
        /* @__PURE__ */ jsx("code", { className: "rounded bg-black/5 px-1 py-0.5 text-[0.9em]", children: token.slice(1, -1) }, key)
      );
    } else if (token.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const href = link ? safeHref(link[2]) : null;
      nodes.push(
        href ? /* @__PURE__ */ jsx(
          "a",
          {
            href,
            className: "underline text-[var(--sr-accent)]",
            target: href.startsWith("http") ? "_blank" : void 0,
            rel: href.startsWith("http") ? "noreferrer" : void 0,
            children: renderInline(link[1], key)
          },
          key
        ) : token
      );
    } else {
      nodes.push(/* @__PURE__ */ jsx("em", { children: renderInline(token.slice(1, -1), key) }, key));
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < source.length) nodes.push(source.slice(lastIndex));
  return nodes;
}
function parseBlocks(text) {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = null;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push({ type: "paragraph", lines: paragraph });
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    blocks.push(list);
    list = null;
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2] });
      continue;
    }
    const unordered = /^[-*+]\s+(.*)$/.exec(trimmed);
    const ordered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (unordered || ordered) {
      flushParagraph();
      const isOrdered = Boolean(ordered);
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { type: "list", ordered: isOrdered, items: [] };
      }
      list.items.push((unordered || ordered)[1]);
      continue;
    }
    flushList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return blocks;
}
function MarkdownText({ text, className = "" }) {
  const blocks = parseBlocks(text);
  if (!blocks.length) return null;
  return /* @__PURE__ */ jsx("div", { className: `reloop-markdown space-y-2 ${className}`.trim(), children: blocks.map((block, blockIndex) => {
    const key = `block-${blockIndex}`;
    if (block.type === "heading") {
      const Heading = block.level <= 2 ? "h3" : "h4";
      return /* @__PURE__ */ jsx(
        Heading,
        {
          className: "m-0 text-base font-semibold text-[var(--sr-text-primary)]",
          children: renderInline(block.text, key)
        },
        key
      );
    }
    if (block.type === "list") {
      const List = block.ordered ? "ol" : "ul";
      return /* @__PURE__ */ jsx(
        List,
        {
          className: block.ordered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5",
          children: block.items.map((item, itemIndex) => /* @__PURE__ */ jsx("li", { children: renderInline(item, `${key}-${itemIndex}`) }, `${key}-${itemIndex}`))
        },
        key
      );
    }
    return /* @__PURE__ */ jsx("p", { className: "m-0", children: block.lines.map((line, lineIndex) => /* @__PURE__ */ jsxs(React.Fragment, { children: [
      lineIndex > 0 && /* @__PURE__ */ jsx("br", {}),
      renderInline(line, `${key}-${lineIndex}`)
    ] }, `${key}-${lineIndex}`)) }, key);
  }) });
}
function AssistantParts({ parts, fallback }) {
  const list = Array.isArray(parts) ? parts : [];
  if (!list.length) {
    return fallback ? /* @__PURE__ */ jsx(MarkdownText, { text: fallback }) : null;
  }
  return /* @__PURE__ */ jsx(Fragment, { children: list.map((part, index) => {
    if (!part || typeof part !== "object") return null;
    if (part.type === "text" && part.text) {
      return /* @__PURE__ */ jsx(MarkdownText, { text: part.text }, `text-${index}`);
    }
    if (part.type === "chart") {
      return /* @__PURE__ */ jsx(DynamicChartRenderer, { chart: part.chart }, `chart-${index}`);
    }
    return null;
  }) });
}
const DEFAULT_COVER = "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80";
const DIFFICULTY_OPTIONS = [
  { value: "easy", label: "Dễ" },
  { value: "moderate", label: "Trung bình" },
  { value: "challenging", label: "Thử thách" }
];
const TIME_SLOT_OPTIONS = [
  { value: "06:00 - 10:30", label: "06:00 - 10:30 (Buổi sáng)" },
  { value: "07:30 - 11:30", label: "07:30 - 11:30 (Sáng muộn)" },
  { value: "13:30 - 17:30", label: "13:30 - 17:30 (Buổi chiều)" },
  { value: "14:30 - 18:30", label: "14:30 - 18:30 (Ngắm hoàng hôn)" }
];
const getUpcomingDate = (daysAhead = 2) => {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split("T")[0];
};
const STEPS = ["Thông tin", "Lộ trình", "Khởi hành"];
function hashDraft(draft) {
  const raw = JSON.stringify(draft || {});
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash << 5) + hash + raw.charCodeAt(i) >>> 0;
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
function TourDraftCard({
  draft = {},
  index = 0,
  messageIndex = 0,
  sessionId = "",
  isLatest = false
}) {
  const storageKey = useMemo(
    () => draftStorageKey(sessionId, messageIndex, index, draft),
    [sessionId, messageIndex, index, draft]
  );
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => ({
    title: draft.title || "",
    description: draft.description || "",
    difficulty_level: draft.difficulty_level || "moderate",
    duration_hours: draft.duration_hours ?? 4.5,
    price: draft.price ?? 45e4,
    max_capacity: draft.max_capacity ?? 15,
    cover_image_url: draft.cover_image_url || DEFAULT_COVER,
    start_point: "Chân dốc Hoàng Sa, Thọ Quang, Đà Nẵng",
    end_point: "Đỉnh Bàn Cờ (độ cao 700m)",
    total_distance_km: 4.5,
    elevation_gain_m: 350,
    checkpoints: [],
    coordinates: [],
    initial_date: getUpcomingDate(2),
    initial_time: "06:00 - 10:30",
    guide_id: ""
  }));
  const [guides, setGuides] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(() => readCreated(storageKey));
  useEffect(() => {
    const stored = readCreated(storageKey);
    if (stored) setCreated(stored);
  }, [storageKey]);
  useEffect(() => {
    let active = true;
    api.get("/vendors/guides/").then((response) => {
      var _a;
      if (active) {
        setGuides((((_a = response.data) == null ? void 0 : _a.data) || []).filter((g) => g.status === "active"));
      }
    }).catch(() => {
    });
    return () => {
      active = false;
    };
  }, []);
  const guideOptions = useMemo(
    () => [
      { value: "", label: "Chưa phân công HDV" },
      ...guides.map((g) => ({ value: String(g.id), label: g.name }))
    ],
    [guides]
  );
  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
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
    var _a;
    setError("");
    if (!String(form.title).trim()) {
      setError("Vui lòng nhập tên trải nghiệm.");
      return;
    }
    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 1e3) {
      setError("Giá tour phải từ 1.000 đ.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: String(form.title).trim(),
        description: String(form.description || "").trim() || "Trải nghiệm trekking sinh thái bán đảo Sơn Trà cùng hướng dẫn viên địa phương.",
        price,
        max_capacity: Number(form.max_capacity) || 15,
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
          guide_id: form.guide_id ? Number(form.guide_id) : null
        }
      };
      const response = await api.post("/vendors/tours/", payload);
      if (((_a = response.data) == null ? void 0 : _a.status) === "success") {
        const createdInfo = response.data.data || { title: payload.title };
        setCreated(createdInfo);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(createdInfo));
        } catch {
        }
      } else {
        setError(extractErrorMessage(response, "Không thể tạo trải nghiệm."));
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể tạo trải nghiệm. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };
  if (created) {
    return /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-2 p-4 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)]", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-sm font-semibold text-[var(--sr-text-primary)]", children: [
        /* @__PURE__ */ jsx(CheckCircle2, { size: 15, className: "text-[var(--sr-accent)]", "aria-hidden": "true" }),
        "Đã tạo trải nghiệm “",
        created.title || form.title,
        "”"
      ] }),
      /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-muted)] m-0", children: "Trải nghiệm đang chờ Ban Quản Lý phê duyệt." })
    ] });
  }
  if (!isLatest) {
    return /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-1 p-3 rounded-xl border border-dashed border-[var(--sr-border)] bg-[var(--sr-bg-page)] opacity-80", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-xs font-semibold text-[var(--sr-text-muted)]", children: [
        /* @__PURE__ */ jsx(ClipboardList, { size: 13, "aria-hidden": "true" }),
        "Bản nháp trải nghiệm"
      ] }),
      /* @__PURE__ */ jsx("div", { className: "text-sm font-semibold text-[var(--sr-text-primary)]", children: form.title || "Trải nghiệm mới" }),
      /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--sr-text-muted)]", children: [
        /* @__PURE__ */ jsx("span", { children: difficultyLabel(form.difficulty_level) }),
        /* @__PURE__ */ jsxs("span", { children: [
          form.duration_hours,
          " giờ"
        ] }),
        /* @__PURE__ */ jsxs("span", { children: [
          Number(form.price).toLocaleString("vi-VN"),
          " đ"
        ] }),
        /* @__PURE__ */ jsxs("span", { children: [
          "Tối đa ",
          form.max_capacity,
          " khách"
        ] })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-muted)] m-0", children: "Bản nháp đã cũ — hãy nhắn lại để tạo bản nháp mới." })
    ] });
  }
  return /* @__PURE__ */ jsxs(
    "div",
    {
      className: "flex flex-col gap-3 p-4 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)]",
      children: [
        /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-2", children: [
          /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
            /* @__PURE__ */ jsx("span", { className: "w-6 h-6 rounded-md bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center", children: /* @__PURE__ */ jsx(ClipboardList, { size: 13, "aria-hidden": "true" }) }),
            /* @__PURE__ */ jsx("span", { className: "text-sm font-semibold text-[var(--sr-text-primary)]", children: "Bản nháp trải nghiệm" })
          ] }),
          /* @__PURE__ */ jsxs("span", { className: "text-xs text-[var(--sr-text-muted)]", children: [
            "Bước ",
            step,
            "/3 · ",
            STEPS[step - 1]
          ] })
        ] }),
        step === 1 && /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-3", children: [
          /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
            "Tên trải nghiệm",
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                value: form.title,
                onChange: update("title"),
                placeholder: "Ví dụ: Trekking Bãi Bắc ngắm bình minh",
                className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
            "Mô tả",
            /* @__PURE__ */ jsx(
              "textarea",
              {
                value: form.description,
                onChange: update("description"),
                rows: 2,
                placeholder: "Mô tả ngắn về trải nghiệm",
                className: "px-3 py-2 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none resize-none"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-2", children: [
            /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
              "Độ khó",
              /* @__PURE__ */ jsx(
                "select",
                {
                  value: form.difficulty_level,
                  onChange: update("difficulty_level"),
                  className: "px-2 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none",
                  children: DIFFICULTY_OPTIONS.map((option) => /* @__PURE__ */ jsx("option", { value: option.value, children: option.label }, option.value))
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
              "Thời lượng (giờ)",
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "number",
                  min: "0.5",
                  step: "0.5",
                  value: form.duration_hours,
                  onChange: update("duration_hours"),
                  className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
              "Giá / khách (đ)",
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "number",
                  min: "1000",
                  step: "1000",
                  value: form.price,
                  onChange: update("price"),
                  className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
              "Sức chứa tối đa",
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "number",
                  min: "1",
                  max: "100",
                  value: form.max_capacity,
                  onChange: update("max_capacity"),
                  className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
                }
              )
            ] })
          ] })
        ] }),
        step === 2 && /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-3", children: [
          /* @__PURE__ */ jsxs("div", { className: "grid grid-cols-2 gap-2", children: [
            /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
              "Điểm xuất phát",
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "text",
                  value: form.start_point,
                  onChange: update("start_point"),
                  className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
              "Điểm kết thúc",
              /* @__PURE__ */ jsx(
                "input",
                {
                  type: "text",
                  value: form.end_point,
                  onChange: update("end_point"),
                  className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsx(
            RouteMapPicker,
            {
              checkpoints: form.checkpoints,
              onChange: (updatedCheckpoints) => setForm((prev) => ({ ...prev, checkpoints: updatedCheckpoints })),
              onDistanceChange: (km) => setForm((prev) => ({ ...prev, total_distance_km: km })),
              onElevationChange: (gain) => setForm((prev) => ({ ...prev, elevation_gain_m: gain })),
              onDetailedRoute: (coords) => setForm((prev) => ({ ...prev, coordinates: coords })),
              height: "300px"
            }
          )
        ] }),
        step === 3 && /* @__PURE__ */ jsxs("div", { className: "flex flex-col gap-3", children: [
          /* @__PURE__ */ jsxs("label", { className: "flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]", children: [
            "Ngày khởi hành đầu tiên",
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "date",
                value: form.initial_date,
                onChange: update("initial_date"),
                className: "px-3 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)] outline-none"
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "sr-field", children: [
            /* @__PURE__ */ jsx("span", { className: "sr-field-label text-xs text-[var(--sr-text-muted)]", children: "Khung giờ khởi hành" }),
            /* @__PURE__ */ jsx(
              SaasSelect,
              {
                label: "",
                value: form.initial_time,
                options: TIME_SLOT_OPTIONS,
                onChange: (val) => setForm((prev) => ({ ...prev, initial_time: val }))
              }
            )
          ] }),
          /* @__PURE__ */ jsxs("div", { className: "sr-field", children: [
            /* @__PURE__ */ jsx("span", { className: "sr-field-label text-xs text-[var(--sr-text-muted)]", children: "Hướng dẫn viên phụ trách" }),
            /* @__PURE__ */ jsx(
              SaasSelect,
              {
                label: "",
                value: String(form.guide_id || ""),
                options: guideOptions,
                onChange: (val) => setForm((prev) => ({ ...prev, guide_id: val }))
              }
            )
          ] })
        ] }),
        error && /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-danger,#b42318)] m-0", children: error }),
        /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between gap-2", children: [
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              className: "sr-btn sr-btn-secondary sr-btn-sm",
              onClick: goBack,
              disabled: step === 1 || saving,
              children: "Quay lại"
            }
          ),
          step < 3 ? /* @__PURE__ */ jsx("button", { type: "button", className: "sr-btn sr-btn-primary sr-btn-sm", onClick: goNext, children: "Tiếp tục" }) : /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              className: "sr-btn sr-btn-primary sr-btn-sm inline-flex items-center gap-1",
              onClick: handleCreate,
              disabled: saving,
              children: [
                saving ? /* @__PURE__ */ jsx(Loader, { size: 13, className: "animate-spin", "aria-hidden": "true" }) : /* @__PURE__ */ jsx(ClipboardList, { size: 13, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: saving ? "Đang tạo..." : "Tạo trải nghiệm" })
              ]
            }
          )
        ] })
      ]
    },
    index
  );
}
const TOUR_CARD_FALLBACK_IMAGE = "/images/trails/dinh-ban-co.jpg";
function formatSessionTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = /* @__PURE__ */ new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}
function ReLoopAssistantPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminRoute = location.pathname.startsWith("/admin");
  usePageTitle("Trợ lý AI REloop");
  const [draft, setDraft] = useState("");
  const { messages, isLoading, sessions, sessionsLoading, sendMessage, selectSession, resetChat, sessionId } = useChat();
  const historyEndRef = useRef(null);
  useEffect(() => {
    var _a;
    if (messages.length === 0 && !isLoading) return;
    (_a = historyEndRef.current) == null ? void 0 : _a.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);
  const handleSend = (event) => {
    if (event) event.preventDefault();
    if (!draft.trim() || isLoading) return;
    sendMessage(draft);
    setDraft("");
  };
  const handleSelectSession = (targetId) => {
    selectSession(targetId);
  };
  const renderSessionList = () => {
    if (sessionsLoading && sessions.length === 0) {
      return /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-muted)] px-1 py-1 m-0", children: "Đang tải hội thoại…" });
    }
    if (sessions.length === 0) {
      return /* @__PURE__ */ jsx("p", { className: "text-xs text-[var(--sr-text-muted)] px-1 py-1 m-0", children: "Chưa có hội thoại nào." });
    }
    return /* @__PURE__ */ jsx("div", { className: "flex flex-col gap-1 overflow-y-auto flex-1 min-h-0", children: sessions.map((session) => {
      const active = session.session_id === sessionId;
      return /* @__PURE__ */ jsxs(
        "button",
        {
          type: "button",
          onClick: () => handleSelectSession(session.session_id),
          "aria-current": active ? "true" : void 0,
          className: `px-2.5 py-2 rounded-lg text-left text-xs border-0 cursor-pointer transition-colors ${active ? "bg-[var(--sr-bg-subtle)] font-semibold text-[var(--sr-text-primary)]" : "bg-transparent hover:bg-[var(--sr-bg-hover)] text-[var(--sr-text-muted)]"}`,
          children: [
            /* @__PURE__ */ jsxs("span", { className: "flex items-center gap-1.5", children: [
              /* @__PURE__ */ jsx(MessageSquare, { size: 12, "aria-hidden": "true", className: "shrink-0" }),
              /* @__PURE__ */ jsx("span", { className: "truncate", children: session.title || "Cuộc hội thoại" })
            ] }),
            /* @__PURE__ */ jsxs("span", { className: "block text-xs text-[var(--sr-text-muted)] mt-0.5 pl-[18px]", children: [
              formatSessionTime(session.last_message_at),
              session.turn_count ? ` · ${session.turn_count} lượt` : ""
            ] })
          ]
        },
        session.session_id
      );
    }) });
  };
  const assistantContent = /* @__PURE__ */ jsxs("div", { className: "sr-chat-shell", children: [
    /* @__PURE__ */ jsxs("aside", { className: "sr-chat-rail hidden lg:flex flex-col gap-3 border-r border-[var(--sr-border)]", "aria-label": "Lịch sử hội thoại", children: [
      /* @__PURE__ */ jsxs("div", { className: "flex items-center justify-between", children: [
        /* @__PURE__ */ jsx("span", { className: "text-xs font-medium text-[var(--sr-text-muted)]", children: "Hội thoại gần đây" }),
        /* @__PURE__ */ jsx(
          "button",
          {
            type: "button",
            className: "sr-btn sr-btn-ghost sr-btn-sm",
            "aria-label": "Cuộc trò chuyện mới",
            onClick: resetChat,
            children: /* @__PURE__ */ jsx(Plus, { size: 14, "aria-hidden": "true" })
          }
        )
      ] }),
      renderSessionList()
    ] }),
    /* @__PURE__ */ jsxs("section", { className: "sr-ai-canvas min-h-0", "aria-label": "Trợ lý AI REloop", children: [
      /* @__PURE__ */ jsx("div", { className: "flex-1 overflow-y-auto min-h-0", children: /* @__PURE__ */ jsxs("div", { className: "sr-ai-column", children: [
        /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--sr-border)]", children: [
          /* @__PURE__ */ jsx("div", { className: "flex items-center gap-2 min-w-0", children: /* @__PURE__ */ jsx("span", { className: "w-7 h-7 rounded-lg bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center shrink-0", children: /* @__PURE__ */ jsx(Sparkles, { size: 14, "aria-hidden": "true" }) }) }),
          /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              className: "sr-btn sr-btn-secondary sr-btn-sm shrink-0",
              onClick: resetChat,
              children: [
                /* @__PURE__ */ jsx(Plus, { size: 14, "aria-hidden": "true" }),
                /* @__PURE__ */ jsx("span", { children: "Cuộc trò chuyện mới" })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxs("article", { className: "flex flex-col gap-4", children: [
          /* @__PURE__ */ jsx("p", { className: "text-base text-[var(--sr-text-primary)] leading-relaxed m-0", children: "Mình có thể gợi ý tuyến trekking Sơn Trà theo thể lực, ngân sách, thời tiết và giúp bạn kiểm tra ưu đãi hiện có." }),
          /* @__PURE__ */ jsx("div", { className: "sr-ai-tour-grid", children: [
            {
              key: "dinh-ban-co",
              title: "Gợi ý tuyến Đỉnh Bàn Cờ",
              meta: "Phù hợp người thích săn mây & toàn cảnh Đà Nẵng",
              prompt: "Gợi ý tour tuyến Đỉnh Bàn Cờ phù hợp lịch khởi hành gần nhất",
              img: "/images/trails/dinh-ban-co.jpg"
            },
            {
              key: "bai-bac",
              title: "Gợi ý tuyến Bãi Bấc · Cây Đa Di Sản",
              meta: "Nhẹ nhàng, phù hợp nhóm bạn và gia đình",
              prompt: "Gợi ý tour nhẹ nhàng đi Bãi Bấc và Cây Đa Di Sản",
              img: "/images/trails/bai-bac.jpg"
            }
          ].map((sample) => /* @__PURE__ */ jsxs(
            "button",
            {
              type: "button",
              onClick: () => sendMessage(sample.prompt),
              className: "flex flex-col gap-2 text-left bg-[var(--sr-bg-surface)] border border-[var(--sr-border)] rounded-2xl p-3 cursor-pointer hover:border-[var(--sr-accent)] transition-colors",
              children: [
                /* @__PURE__ */ jsx(
                  "img",
                  {
                    src: sample.img,
                    alt: sample.title,
                    className: "w-full h-36 object-cover rounded-xl bg-[var(--sr-bg-subtle)]"
                  }
                ),
                /* @__PURE__ */ jsx("div", { className: "font-semibold text-sm text-[var(--sr-text-primary)]", children: sample.title }),
                /* @__PURE__ */ jsx("div", { className: "text-xs text-[var(--sr-text-muted)]", children: sample.meta }),
                /* @__PURE__ */ jsx("div", { className: "flex items-center justify-between pt-1 w-full", children: /* @__PURE__ */ jsx("span", { className: "text-xs font-medium text-[var(--sr-accent)]", children: "Hỏi AI về tuyến này →" }) })
              ]
            },
            sample.key
          )) }),
          !isAdminRoute && /* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              onClick: () => navigate("/dashboard/trekking"),
              className: "sr-btn sr-btn-secondary sr-btn-sm",
              children: "Xem tất cả tuyến đang mở đặt chỗ"
            }
          ) })
        ] }),
        messages.map(
          (msg, messageIndex) => {
            var _a, _b;
            return msg.role === "user" ? /* @__PURE__ */ jsx("div", { className: "flex justify-end", children: /* @__PURE__ */ jsx("div", { className: "max-w-lg px-4 py-3 rounded-xl bg-[var(--sr-bg-page)] text-base text-[var(--sr-text-primary)] leading-relaxed", children: msg.content }) }, msg.id) : /* @__PURE__ */ jsxs("article", { className: "flex flex-col gap-4", children: [
              /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2", children: [
                /* @__PURE__ */ jsx("span", { className: "w-6 h-6 rounded-md bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center", children: /* @__PURE__ */ jsx(Sparkles, { size: 13, "aria-hidden": "true" }) }),
                /* @__PURE__ */ jsx("span", { className: "text-sm font-semibold", children: "Trợ lý REloop" })
              ] }),
              /* @__PURE__ */ jsx("div", { className: "text-base text-[var(--sr-text-primary)] leading-relaxed", children: /* @__PURE__ */ jsx(AssistantParts, { parts: msg.parts, fallback: msg.content }) }),
              (_a = msg.blocks) == null ? void 0 : _a.filter((block) => block.type === "tour_list").map((block) => /* @__PURE__ */ jsx("div", { className: "sr-ai-tour-grid", children: (block.items || []).map((tour) => /* @__PURE__ */ jsxs(
                "div",
                {
                  onClick: () => navigate(`/dashboard/trekking/${tour.id}`),
                  className: "flex flex-col gap-2 cursor-pointer",
                  children: [
                    /* @__PURE__ */ jsx(
                      "img",
                      {
                        src: tour.cover_image_url || TOUR_CARD_FALLBACK_IMAGE,
                        alt: tour.title,
                        onError: (e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = TOUR_CARD_FALLBACK_IMAGE;
                        },
                        className: "w-full h-36 object-cover rounded-xl bg-[var(--sr-bg-subtle)]"
                      }
                    ),
                    /* @__PURE__ */ jsx("div", { className: "font-semibold text-sm text-[var(--sr-text-primary)]", children: tour.title }),
                    /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 min-w-0", children: [
                      /* @__PURE__ */ jsxs("span", { className: "relative w-6 h-6 rounded-full overflow-hidden bg-[var(--sr-bg-subtle)] inline-flex items-center justify-center shrink-0", children: [
                        /* @__PURE__ */ jsx(
                          Building2,
                          {
                            size: 12,
                            className: "text-[var(--sr-text-muted)]",
                            "aria-hidden": "true"
                          }
                        ),
                        tour.vendor_logo_url && /* @__PURE__ */ jsx(
                          "img",
                          {
                            src: tour.vendor_logo_url,
                            alt: "",
                            className: "absolute inset-0 w-full h-full object-cover",
                            onError: (e) => {
                              e.currentTarget.style.display = "none";
                            }
                          }
                        )
                      ] }),
                      /* @__PURE__ */ jsx("span", { className: "text-xs text-[var(--sr-text-muted)] truncate", children: tour.vendor_name || "Đối tác Sơn Trà" })
                    ] }),
                    /* @__PURE__ */ jsxs("div", { className: "text-xs text-[var(--sr-text-muted)]", children: [
                      tour.duration_hours || "2.5",
                      " giờ ·",
                      " ",
                      difficultyLabel(tour.difficulty_level),
                      " · ",
                      tour.avg_rating || "4.8"
                    ] }),
                    /* @__PURE__ */ jsx("div", { className: "flex items-center justify-between pt-1", children: /* @__PURE__ */ jsx("span", { className: "text-xs font-medium text-[var(--sr-accent)]", children: "Xem chi tiết và đặt tuyến" }) })
                  ]
                },
                tour.id
              )) }, `${msg.id}-tours`)),
              (_b = msg.blocks) == null ? void 0 : _b.filter((block) => block.type === "draft_preview").flatMap((block) => block.items || []).map((item, index) => /* @__PURE__ */ jsx(
                TourDraftCard,
                {
                  draft: item.draft || {},
                  index,
                  messageIndex,
                  sessionId,
                  isLatest: messageIndex === messages.length - 1
                },
                `${msg.id}-draft-${index}`
              ))
            ] }, msg.id);
          }
        ),
        isLoading && /* @__PURE__ */ jsxs("div", { className: "flex items-center gap-2 text-xs text-[var(--sr-text-muted)]", children: [
          /* @__PURE__ */ jsx(Loader, { size: 14, className: "animate-spin", "aria-hidden": "true" }),
          /* @__PURE__ */ jsx("span", { children: "Đang tìm tuyến phù hợp..." })
        ] }),
        /* @__PURE__ */ jsx("div", { ref: historyEndRef })
      ] }) }),
      /* @__PURE__ */ jsx(
        "form",
        {
          onSubmit: handleSend,
          className: "px-4 py-4 border-t border-[var(--sr-border)] bg-[var(--sr-bg-surface)]",
          children: /* @__PURE__ */ jsxs("div", { className: "max-w-3xl mx-auto flex items-center gap-2 h-12 px-3 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)]", children: [
            /* @__PURE__ */ jsx(
              "input",
              {
                type: "text",
                "aria-label": "Hỏi Trợ lý REloop",
                placeholder: "Hỏi Trợ lý REloop về lịch khởi hành, độ khó hoặc voucher",
                value: draft,
                onChange: (e) => setDraft(e.target.value),
                className: "flex-1 bg-transparent border-0 text-base text-[var(--sr-text-primary)] outline-none"
              }
            ),
            /* @__PURE__ */ jsxs(
              "button",
              {
                type: "submit",
                className: "sr-btn sr-btn-primary sr-btn-sm",
                disabled: isLoading || !draft.trim(),
                children: [
                  /* @__PURE__ */ jsx(Send, { size: 13, "aria-hidden": "true" }),
                  /* @__PURE__ */ jsx("span", { children: "Gửi" })
                ]
              }
            )
          ] })
        }
      )
    ] })
  ] });
  return isAdminRoute ? /* @__PURE__ */ jsx(AdminPageShell, { className: "admin-assistant-shell", children: assistantContent }) : assistantContent;
}
export {
  ReLoopAssistantPage as default
};
