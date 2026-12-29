import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, Loader, MessageSquare, Plus, Send, Sparkles } from "lucide-react";
import { useChat } from "../../../hooks/useChat";
import { difficultyLabel } from "../../../lib/chatMessage";
import AssistantParts from "../components/AssistantParts";
import TourDraftCard from "../components/TourDraftCard";
import { usePageTitle } from "../../../context/PageTitleContext";

const TOUR_CARD_FALLBACK_IMAGE = "/images/trails/dinh-ban-co.jpg";

const CUSTOMER_PROMPTS = [
  {
    key: "dinh-ban-co",
    title: "Gợi ý tuyến Đỉnh Bàn Cờ",
    meta: "Phù hợp người thích săn mây & toàn cảnh Đà Nẵng",
    prompt: "Gợi ý tour tuyến Đỉnh Bàn Cờ phù hợp lịch khởi hành gần nhất",
    img: "/images/trails/dinh-ban-co.jpg",
  },
  {
    key: "bai-bac",
    title: "Gợi ý tuyến Bãi Bấc · Cây Đa Di Sản",
    meta: "Nhẹ nhàng, phù hợp nhóm bạn và gia đình",
    prompt: "Gợi ý tour nhẹ nhàng đi Bãi Bấc và Cây Đa Di Sản",
    img: "/images/trails/bai-bac.jpg",
  },
];

const ROLE_CONFIG = {
  admin: {
    label: "Quản trị & vận hành",
    intro:
      "Mình có thể phân tích doanh thu theo tháng, theo tour và theo đối tác, cùng các chỉ số vận hành từ dữ liệu hệ thống.",
    placeholder: "Hỏi về doanh thu theo tour, theo đối tác hoặc vận hành...",
    loading: "Đang phân tích số liệu...",
    prompts: [
      {
        key: "admin-revenue-tour",
        title: "Doanh thu theo tour",
        meta: "So sánh doanh thu và tỷ trọng từng tuyến",
        prompt: "Phân tích doanh thu theo tour tháng này",
      },
      {
        key: "admin-revenue-vendor",
        title: "Doanh thu theo đối tác",
        meta: "Đóng góp và thực nhận của từng vendor",
        prompt: "Phân tích doanh thu theo đối tác tháng này",
      },
      {
        key: "admin-revenue-overview",
        title: "Tổng quan doanh thu",
        meta: "Doanh thu gộp, quỹ bảo tồn, phí nền tảng",
        prompt: "Tóm tắt doanh thu hệ thống tháng này",
      },
    ],
  },
  vendor: {
    label: "Kinh doanh đối tác",
    intro:
      "Mình có thể phân tích doanh thu theo thời gian, theo từng tour, hiệu quả đặt chỗ và gợi ý kinh doanh cho đối tác.",
    placeholder: "Hỏi về doanh thu theo tour, đặt chỗ hoặc khách hàng...",
    loading: "Đang phân tích số liệu...",
    prompts: [
      {
        key: "vendor-revenue-tour",
        title: "Doanh thu theo tour",
        meta: "Tour nào đang đóng góp nhiều nhất",
        prompt: "Phân tích doanh thu theo tour của tôi",
      },
      {
        key: "vendor-revenue-timeline",
        title: "Doanh thu 3 tháng gần nhất",
        meta: "Xu hướng và biến động theo thời gian",
        prompt: "Xem doanh thu 3 tháng gần nhất của tôi",
      },
      {
        key: "vendor-business-overview",
        title: "Tổng quan kinh doanh",
        meta: "Thực nhận, công nợ và đánh giá",
        prompt: "Tóm tắt doanh thu và tình hình kinh doanh của tôi",
      },
    ],
  },
  customer: {
    label: "Du khách",
    intro:
      "Mình có thể gợi ý tuyến trekking Sơn Trà theo thể lực, ngân sách, thời tiết và giúp bạn kiểm tra ưu đãi hiện có.",
    placeholder: "Hỏi Trợ lý REloop về lịch khởi hành, độ khó hoặc voucher",
    loading: "Đang tìm tuyến phù hợp...",
    prompts: CUSTOMER_PROMPTS,
  },
};

function formatSessionTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

export default function ReLoopAssistantPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminRoute = location.pathname.startsWith("/admin");
  const isVendorRoute =
    location.pathname.startsWith("/vendor") || location.pathname.startsWith("/partner");
  const assistantRole = isAdminRoute ? "admin" : isVendorRoute ? "vendor" : "customer";
  const roleConfig = ROLE_CONFIG[assistantRole];
  usePageTitle("Trợ lý AI REloop");
  const [draft, setDraft] = useState("");
  const { messages, isLoading, sessions, sessionsLoading, sendMessage, selectSession, resetChat, sessionId } = useChat();
  const historyEndRef = useRef(null);
  const messagesScrollRef = useRef(null);
  const latestMessageRef = useRef(null);

  useEffect(() => {
    if (messages.length === 0 && !isLoading) return;
    const scroller = messagesScrollRef.current;
    if (!scroller) return;
    const lastMessage = messages[messages.length - 1];
    const hasDraftPreview =
      lastMessage?.role === "assistant" &&
      lastMessage.blocks?.some((block) => block.type === "draft_preview");
    const latestEl = latestMessageRef.current;
    if (hasDraftPreview && latestEl) {
      const top =
        latestEl.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        12;
      scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      return;
    }
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" });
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
      return <p className="text-xs text-[var(--sr-text-muted)] px-1 py-1 m-0">Đang tải hội thoại…</p>;
    }
    if (sessions.length === 0) {
      return <p className="text-xs text-[var(--sr-text-muted)] px-1 py-1 m-0">Chưa có hội thoại nào.</p>;
    }
    return (
      <div className="flex flex-col gap-1 overflow-y-auto flex-1 min-h-0">
        {sessions.map((session) => {
          const active = session.session_id === sessionId;
          return (
            <button
              key={session.session_id}
              type="button"
              onClick={() => handleSelectSession(session.session_id)}
              aria-current={active ? "true" : undefined}
              className={`px-2.5 py-2 rounded-lg text-left text-xs border-0 cursor-pointer transition-colors ${
                active
                  ? "bg-[var(--sr-bg-subtle)] font-semibold text-[var(--sr-text-primary)]"
                  : "bg-transparent hover:bg-[var(--sr-bg-hover)] text-[var(--sr-text-muted)]"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <MessageSquare size={12} aria-hidden="true" className="shrink-0" />
                <span className="truncate">{session.title || "Cuộc hội thoại"}</span>
              </span>
              <span className="block text-xs text-[var(--sr-text-muted)] mt-0.5 pl-[18px]">
                {formatSessionTime(session.last_message_at)}
                {session.turn_count ? ` · ${session.turn_count} lượt` : ""}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  const assistantContent = (
    <div className="sr-chat-shell">
      {/* Secondary Conversation History Sidebar */}
      <aside className="sr-chat-rail hidden lg:flex flex-col gap-3 border-r border-[var(--sr-border)]" aria-label="Lịch sử hội thoại">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--sr-text-muted)]">Hội thoại gần đây</span>
          <button
            type="button"
            className="sr-btn sr-btn-ghost sr-btn-sm"
            aria-label="Cuộc trò chuyện mới"
            onClick={resetChat}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
        {renderSessionList()}
      </aside>

      {/* Spacious Centered AI Conversation Canvas */}
      <section className="sr-ai-canvas min-h-0" aria-label="Trợ lý AI REloop">
        <div ref={messagesScrollRef} className="flex-1 overflow-y-auto min-h-0 overscroll-contain">
          <div className="sr-ai-column">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--sr-border)]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center shrink-0">
                  <Sparkles size={14} aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-[var(--sr-text-primary)] truncate">Trợ lý REloop</span>
                <span className="text-xs text-[var(--sr-text-muted)] truncate">· {roleConfig.label}</span>
              </div>
              <button
                type="button"
                className="sr-btn sr-btn-secondary sr-btn-sm shrink-0"
                onClick={resetChat}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Cuộc trò chuyện mới</span>
              </button>
            </div>

            {/* Welcome Editorial Response (role-aware suggestions; customer cards never navigate to hardcoded tour IDs) */}
            <article className="flex flex-col gap-4">
              <p className="text-base text-[var(--sr-text-primary)] leading-relaxed m-0">
                {roleConfig.intro}
              </p>

              {assistantRole === "customer" ? (
                <div className="sr-ai-tour-grid">
                  {CUSTOMER_PROMPTS.map((sample) => (
                    <button
                      key={sample.key}
                      type="button"
                      onClick={() => sendMessage(sample.prompt)}
                      className="flex flex-col gap-2 text-left bg-[var(--sr-bg-surface)] border border-[var(--sr-border)] rounded-2xl p-3 cursor-pointer hover:border-[var(--sr-accent)] transition-colors"
                    >
                      <img
                        src={sample.img}
                        alt={sample.title}
                        className="w-full h-36 object-cover rounded-xl bg-[var(--sr-bg-subtle)]"
                      />
                      <div className="font-semibold text-sm text-[var(--sr-text-primary)]">
                        {sample.title}
                      </div>
                      <div className="text-xs text-[var(--sr-text-muted)]">{sample.meta}</div>
                      <div className="flex items-center justify-between pt-1 w-full">
                        <span className="text-xs font-medium text-[var(--sr-accent)]">
                          Hỏi AI về tuyến này →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {roleConfig.prompts.map((sample) => (
                    <button
                      key={sample.key}
                      type="button"
                      onClick={() => sendMessage(sample.prompt)}
                      className="flex flex-col gap-1.5 text-left bg-[var(--sr-bg-surface)] border border-[var(--sr-border)] rounded-2xl p-3.5 cursor-pointer hover:border-[var(--sr-accent)] transition-colors"
                    >
                      <span className="font-semibold text-sm text-[var(--sr-text-primary)]">
                        {sample.title}
                      </span>
                      <span className="text-xs text-[var(--sr-text-muted)] leading-relaxed">{sample.meta}</span>
                      <span className="text-xs font-medium text-[var(--sr-accent)] pt-1.5">
                        Hỏi AI ngay →
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {assistantRole === "customer" && (
                <div>
                  <button
                    type="button"
                    onClick={() => navigate("/dashboard/trekking")}
                    className="sr-btn sr-btn-secondary sr-btn-sm"
                  >
                    Xem tất cả tuyến đang mở đặt chỗ
                  </button>
                </div>
              )}
            </article>

            {/* Live Messages from useChat */}
            {messages.map((msg, messageIndex) =>
              msg.role === "user" ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-lg px-4 py-3 rounded-xl bg-[var(--sr-bg-page)] text-base text-[var(--sr-text-primary)] leading-relaxed">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <article
                  key={msg.id}
                  ref={messageIndex === messages.length - 1 ? latestMessageRef : undefined}
                  className="flex flex-col gap-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center">
                      <Sparkles size={13} aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold">Trợ lý REloop</span>
                  </div>

                  <div className="text-base text-[var(--sr-text-primary)] leading-relaxed">
                    <AssistantParts parts={msg.parts} fallback={msg.content} />
                  </div>

                  {msg.blocks
                    ?.filter((block) => block.type === "tour_list")
                    .map((block) => (
                      <div key={`${msg.id}-tours`} className="sr-ai-tour-grid">
                        {(block.items || []).map((tour) => (
                          <div
                            key={tour.id}
                            onClick={() => navigate(`/dashboard/trekking/${tour.id}`)}
                            className="flex flex-col gap-2 cursor-pointer"
                          >
                            <img
                              src={tour.cover_image_url || TOUR_CARD_FALLBACK_IMAGE}
                              alt={tour.title}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = TOUR_CARD_FALLBACK_IMAGE;
                              }}
                              className="w-full h-36 object-cover rounded-xl bg-[var(--sr-bg-subtle)]"
                            />
                            <div className="font-semibold text-sm text-[var(--sr-text-primary)]">
                              {tour.title}
                            </div>
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="relative w-6 h-6 rounded-full overflow-hidden bg-[var(--sr-bg-subtle)] inline-flex items-center justify-center shrink-0">
                                <Building2
                                  size={12}
                                  className="text-[var(--sr-text-muted)]"
                                  aria-hidden="true"
                                />
                                {tour.vendor_logo_url && (
                                  <img
                                    src={tour.vendor_logo_url}
                                    alt=""
                                    className="absolute inset-0 w-full h-full object-cover"
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                    }}
                                  />
                                )}
                              </span>
                              <span className="text-xs text-[var(--sr-text-muted)] truncate">
                                {tour.vendor_name || "Đối tác Sơn Trà"}
                              </span>
                            </div>
                            <div className="text-xs text-[var(--sr-text-muted)]">
                              {tour.duration_hours || "2.5"} giờ ·{" "}
                              {difficultyLabel(tour.difficulty_level)} · {tour.avg_rating || "4.8"}
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-xs font-medium text-[var(--sr-accent)]">
                                Xem chi tiết và đặt tuyến
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}

                  {msg.blocks
                    ?.filter((block) => block.type === "draft_preview")
                    .flatMap((block) => block.items || [])
                    .map((item, index) => (
                      <TourDraftCard
                        key={`${msg.id}-draft-${index}`}
                        draft={item.draft || {}}
                        index={index}
                        messageIndex={messageIndex}
                        sessionId={sessionId}
                        isLatest={messageIndex === messages.length - 1}
                      />
                    ))}
                </article>
              )
            )}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-[var(--sr-text-muted)]">
                <Loader size={14} className="animate-spin" aria-hidden="true" />
                <span>{roleConfig.loading}</span>
              </div>
            )}

            <div ref={historyEndRef} />
          </div>
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="px-4 py-4 border-t border-[var(--sr-border)] bg-[var(--sr-bg-surface)]"
        >
          <div className="max-w-3xl mx-auto flex items-center gap-2 h-12 px-3 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)]">
            <input
              type="text"
              aria-label="Hỏi Trợ lý REloop"
              placeholder={roleConfig.placeholder}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="flex-1 bg-transparent border-0 text-base text-[var(--sr-text-primary)] outline-none"
            />
            <button
              type="submit"
              className="sr-btn sr-btn-primary sr-btn-sm"
              disabled={isLoading || !draft.trim()}
            >
              <Send size={13} aria-hidden="true" />
              <span>Gửi</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );

  return assistantContent;
}
