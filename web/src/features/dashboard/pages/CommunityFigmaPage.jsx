import React, { useCallback, useEffect, useRef, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import {
  AlertTriangle,
  Heart,
  ImagePlus,
  Leaf,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "../../../lib/axios";
import { useAppQuery } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { realtimeBus } from "../../../lib/realtimeBus";
import { PageHeader } from "../../../components/ui/SaasPrimitives";
import { extractErrorMessage } from "../../../utils/apiError";
import { uploadImageToSupabase, validateImageFile } from "../../../utils/imageUpload";
import IncidentReportModal from "../components/IncidentReportModal";

const FEED_TABS = [
  { id: "all", label: "Tất cả" },
  { id: "bql", label: "Thông báo BQL" },
  { id: "user", label: "Nhật ký Du khách" },
];

export default function CommunityFigmaPage() {
  const [feedType, setFeedType] = useState("all");

  const leadersQuery = useAppQuery({
    queryKey: qk.leaderboard(),
    queryFn: async () => {
      const res = await api.get("/cms-chatbot/community/leaderboard/");
      return Array.isArray(res.data?.data) ? res.data.data.slice(0, 5) : [];
    },
    ...QUERY_TIERS.CATALOG,
  });

  const postsQuery = useAppQuery({
    queryKey: qk.communityPosts(feedType),
    queryFn: async () => {
      const res = await api.get(`/cms-chatbot/community/posts/?feed_type=${feedType}&location=all`);
      if (!Array.isArray(res.data?.data)) {
        throw new Error("Không thể tải bảng tin cộng đồng lúc này.");
      }
      return {
        items: res.data.data,
        can_post: typeof res.data?.can_post === "boolean" ? res.data.can_post : true,
      };
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  const [postOverridesByTab, setPostOverridesByTab] = useState({});
  const leaders = Array.isArray(leadersQuery.data) ? leadersQuery.data : [];
  const serverPosts = Array.isArray(postsQuery.data?.items) ? postsQuery.data.items : [];
  const posts =
    !postsQuery.isPlaceholderData && postOverridesByTab[feedType]
      ? postOverridesByTab[feedType]
      : serverPosts;
  const canPost = typeof postsQuery.data?.can_post === "boolean" ? postsQuery.data.can_post : true;

  useEffect(() => {
    if (postsQuery.isPlaceholderData || postsQuery.data === undefined) return;
    setPostOverridesByTab((prev) => {
      if (!(feedType in prev)) return prev;
      const next = { ...prev };
      delete next[feedType];
      return next;
    });
  }, [feedType, postsQuery.data, postsQuery.dataUpdatedAt, postsQuery.isPlaceholderData]);

  const setPostsForTab = useCallback(
    (targetTab, updater) => {
      setPostOverridesByTab((prev) => {
        const prevItems = prev[targetTab] ?? serverPosts;
        const nextItems = typeof updater === "function" ? updater(prevItems) : updater;
        return { ...prev, [targetTab]: nextItems };
      });
    },
    [serverPosts]
  );
  const loading = postsQuery.isPending && postsQuery.data === undefined;
  const feedError =
    !loading && postsQuery.data === undefined && postsQuery.isError
      ? extractErrorMessage(
          postsQuery.error,
          "Không thể tải bảng tin cộng đồng lúc này. Vui lòng thử lại."
        )
      : "";
  const [toast, setToast] = useState("");

  // Create Post modal
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postFormError, setPostFormError] = useState("");
  const [postImageFile, setPostImageFile] = useState(null);
  const [postImagePreview, setPostImagePreview] = useState("");
  const postImageInputRef = useRef(null);
  const [newPost, setNewPost] = useState({
    title: "",
    content: "",
    collected_kg: "",
    location_tag: "Đỉnh Bàn Cờ",
    thumbnail_url: "",
  });

  const closePostModal = useCallback(() => {
    if (submittingPost) return;
    setPostFormError("");
    setPostModalOpen(false);
  }, [submittingPost]);

  useEffect(() => {
    if (!postModalOpen || typeof window === "undefined") return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") closePostModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [postModalOpen, closePostModal]);

  // Incident modal
  const [incidentOpen, setIncidentOpen] = useState(false);

  // Comments state
  const [openCommentPostId, setOpenCommentPostId] = useState(null);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [submittingCommentId, setSubmittingCommentId] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 4000);
  };

  const loadCommunity = useCallback(
    async (_activeTab = feedType, { force = false } = {}) => {
      await Promise.allSettled([
        postsQuery.refetch(),
        ...(force ? [leadersQuery.refetch()] : []),
      ]);
    },
    [feedType, postsQuery.refetch, leadersQuery.refetch]
  );

  useEffect(() => {
    const unsubscribe = realtimeBus.subscribe((event) => {
      if (event.type === "POST_STATUS_CHANGED" || event.type === "POST_CREATED") {
        loadCommunity(feedType, { force: true });
      }
    });
    return () => unsubscribe();
  }, [feedType, loadCommunity]);

  const handleLike = async (postId) => {
    if (postsQuery.isPlaceholderData) return;
    const targetTab = feedType;
    const previous = posts;
    setPostsForTab(targetTab, (current) =>
      current.map((post) =>
        post.id === postId
          ? {
              ...post,
              is_liked: !post.is_liked,
              likes_count: Math.max(0, Number(post.likes_count || 0) + (post.is_liked ? -1 : 1)),
            }
          : post
      )
    );
    try {
      const response = await api.post(`/cms-chatbot/community/posts/${postId}/like/`);
      const updated = response.data?.data || response.data;
      if (updated && typeof updated.likes_count === "number") {
        setPostsForTab(targetTab, (current) =>
          current.map((post) => (post.id === postId ? { ...post, ...updated } : post))
        );
      }
    } catch {
      setPostsForTab(targetTab, previous);
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    if (postsQuery.isPlaceholderData) return;
    const targetTab = feedType;
    const content = (commentDrafts[postId] || "").trim();
    if (!content || submittingCommentId === postId) return;
    setSubmittingCommentId(postId);
    try {
      const res = await api.post(`/cms-chatbot/community/posts/${postId}/comments/`, { content });
      const created = res.data?.data;
      if (created) {
        setPostsForTab(targetTab, (current) =>
          current.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  comments_count: Number(p.comments_count || 0) + 1,
                  comments: [...(Array.isArray(p.comments) ? p.comments : []), created],
                }
              : p
          )
        );
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      }
    } catch (err) {
      showToast(extractErrorMessage(err, "Vui lòng đăng nhập để bình luận bài viết."));
    } finally {
      setSubmittingCommentId(null);
    }
  };

  const handleSelectPostImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setPostFormError(err);
      return;
    }
    if (postImagePreview) URL.revokeObjectURL(postImagePreview);
    setPostFormError("");
    setPostImageFile(file);
    setPostImagePreview(URL.createObjectURL(file));
    setNewPost((prev) => ({ ...prev, thumbnail_url: "" }));
  };

  const handleClearPostImage = () => {
    if (postImagePreview) URL.revokeObjectURL(postImagePreview);
    setPostImageFile(null);
    setPostImagePreview("");
    setNewPost((prev) => ({ ...prev, thumbnail_url: "" }));
    if (postImageInputRef.current) postImageInputRef.current.value = "";
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (submittingPost) return;
    setPostFormError("");

    if (!newPost.content.trim() && !postImageFile && !newPost.thumbnail_url.trim()) {
      setPostFormError("Vui lòng nhập nội dung chia sẻ hoặc chọn ảnh.");
      return;
    }

    const kgVal = newPost.collected_kg === "" ? 0 : Number(newPost.collected_kg);
    if (Number.isNaN(kgVal) || kgVal < 0 || kgVal > 500) {
      setPostFormError("Số kg rác thu gom phải từ 0 đến 500 kg.");
      return;
    }

    setSubmittingPost(true);
    try {
      const titleVal = newPost.title.trim() || `Nhật ký xanh tại ${newPost.location_tag}`;
      let uploadedUrl = newPost.thumbnail_url.trim();
      if (postImageFile) {
        const supaUrl = await uploadImageToSupabase(postImageFile, "community-posts");
        if (supaUrl) uploadedUrl = supaUrl;
      }

      let res;
      if (postImageFile && !uploadedUrl) {
        const formData = new FormData();
        formData.append("post_type", "user_story");
        formData.append("title", titleVal);
        formData.append("content", newPost.content.trim());
        formData.append("collected_kg", String(kgVal));
        formData.append("location_tag", newPost.location_tag);
        formData.append("image", postImageFile);
        res = await api.post("/cms-chatbot/community/posts/create/", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        res = await api.post("/cms-chatbot/community/posts/create/", {
          post_type: "user_story",
          title: titleVal,
          content: newPost.content.trim(),
          collected_kg: kgVal,
          location_tag: newPost.location_tag,
          thumbnail_url: uploadedUrl,
        });
      }

      setPostModalOpen(false);
      if (postImagePreview) URL.revokeObjectURL(postImagePreview);
      setPostImageFile(null);
      setPostImagePreview("");
      if (postImageInputRef.current) postImageInputRef.current.value = "";
      setNewPost({
        title: "",
        content: "",
        collected_kg: "",
        location_tag: "Đỉnh Bàn Cờ",
        thumbnail_url: "",
      });
      realtimeBus.emit("POST_CREATED", res.data?.data || {});
      showToast(
        "Đã đăng bài viết! Bài đăng sẽ hiển thị sau khi được duyệt (thưởng +10 RE-Points/kg rác)."
      );
      loadCommunity(feedType);
    } catch (err) {
      setPostFormError(extractErrorMessage(err, "Không thể đăng bài viết lúc này."));
    } finally {
      setSubmittingPost(false);
    }
  };

  return (
    <div className="sr-page">
      <PageHeader title="Cộng đồng Sơn Trà ReLoop" />

      {/* Unified Control Card: Description + Actions + Filter Tabs */}
      <section className="sr-surface p-5 md:p-6 flex flex-col gap-4" aria-label="Điều khiển bảng tin cộng đồng">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <p className="text-base text-[var(--sr-text-secondary)] m-0 leading-relaxed max-w-2xl">
            Chia sẻ nhật ký trekking xanh, theo dõi thông báo từ Ban Quản Lý và phản ánh sự cố thực địa.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIncidentOpen(true)}
              className="sr-btn sr-btn-secondary"
            >
              <AlertTriangle size={15} aria-hidden="true" />
              <span>Báo cáo sự cố</span>
            </button>
            <button
              type="button"
              disabled={!canPost}
              title={
                canPost
                  ? "Đăng bài chia sẻ cộng đồng"
                  : "Bạn cần hoàn thành ít nhất 1 chuyến trekking để đăng bài"
              }
              onClick={() => setPostModalOpen(true)}
              className="sr-btn sr-btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={15} aria-hidden="true" />
              <span>Đăng bài chia sẻ</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--sr-border)]">
          <div className="sr-tabs" role="tablist" aria-label="Lọc bảng tin cộng đồng">
            {FEED_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={feedType === t.id}
                onClick={() => setFeedType(t.id)}
                className={`sr-tab ${feedType === t.id ? "is-selected" : ""}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!canPost && (
        <div className="sr-callout sr-callout-warn text-sm">
          <span>
            Bạn cần hoàn thành ít nhất <strong>1 chuyến trekking</strong> trên Sơn Trà ReLoop để mở khóa tính năng đăng bài chia sẻ cộng đồng.
          </span>
        </div>
      )}

      {toast && (
        <div role="status" className="sr-callout sr-callout-moss justify-between">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast("")}
            className="sr-btn sr-btn-sm sr-btn-ghost"
            aria-label="Đóng thông báo"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="sr-split-detail">
        {/* Main Feed */}
        <section className="flex flex-col gap-4 min-w-0">
          {loading ? (
            <div className="sr-surface text-sm text-[var(--sr-text-muted)]" role="status">
              Đang tải bảng tin cộng đồng Sơn Trà...
            </div>
          ) : feedError ? (
            <div className="sr-surface flex flex-col items-start gap-3 text-sm" role="alert">
              <div className="flex items-center gap-2 font-semibold text-amber-800">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{feedError}</span>
              </div>
              <button
                type="button"
                onClick={() => loadCommunity(feedType, { force: true })}
                className="sr-btn sr-btn-secondary sr-btn-sm"
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : posts.length === 0 ? (
            <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
              Chưa có bài viết nào trong mục này. Hãy là người đầu tiên chia sẻ hành trình!
            </div>
          ) : (
            posts.map((post) => {
              const commentsOpen = openCommentPostId === post.id;
              const postComments = Array.isArray(post.comments) ? post.comments : [];
              return (
                <article key={post.id} className="sr-surface flex flex-col gap-3">
                  <header className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-full bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] text-xs font-bold flex items-center justify-center shrink-0">
                        {post.author_initials || "ST"}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-[15px] font-bold text-[var(--sr-text-primary)]">
                            {post.author_name || "Du khách Sơn Trà"}
                          </strong>
                          <span className="sr-badge sr-badge-neutral">{post.role_badge}</span>
                          {post.is_pinned && (
                            <span className="sr-badge sr-badge-warn">
                              <ShieldAlert size={11} aria-hidden="true" />
                              <span>Ghim BQL</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--sr-text-muted)] m-0">
                          {post.location_tag || "Bán đảo Sơn Trà"} · {post.created_at || post.time_ago}
                        </p>
                      </div>
                    </div>
                    {post.points_reward && (
                      <span className="sr-terra-pill px-2.5 py-1 rounded-full text-xs font-semibold shrink-0">
                        {post.points_reward}
                      </span>
                    )}
                  </header>

                  {post.title && (
                    <h3 className="text-lg md:text-xl font-bold text-[var(--sr-text-primary)] m-0 leading-snug">
                      {post.title}
                    </h3>
                  )}
                  <p className="text-[15px] leading-relaxed text-[var(--sr-text-secondary)] m-0 whitespace-pre-line">
                    {post.content}
                  </p>

                  {post.thumbnail_url && (
                    <img
                      src={post.thumbnail_url}
                      alt={post.title || "Ảnh cộng đồng Sơn Trà"}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                      className="w-full max-h-72 object-cover rounded-xl bg-[var(--sr-bg-subtle)]"
                    />
                  )}

                  <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--sr-border)]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLike(post.id)}
                        className={`sr-btn sr-btn-sm ${
                          post.is_liked ? "sr-btn-primary" : "sr-btn-secondary"
                        }`}
                      >
                        <Heart size={13} aria-hidden="true" />
                        <span>{post.likes_count || 0}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenCommentPostId(commentsOpen ? null : post.id)}
                        className="sr-btn sr-btn-sm sr-btn-secondary"
                      >
                        <MessageCircle size={13} aria-hidden="true" />
                        <span>{post.comments_count || postComments.length || 0} bình luận</span>
                      </button>
                    </div>
                    {Number(post.collected_kg || 0) > 0 && (
                      <span className="text-xs font-medium text-[var(--sr-accent)]">
                        Thu gom {post.collected_kg} kg rác
                      </span>
                    )}
                  </footer>

                  {commentsOpen && (
                    <div className="pt-2 border-t border-[var(--sr-border)] flex flex-col gap-2.5">
                      {postComments.length === 0 ? (
                        <p className="text-xs text-[var(--sr-text-muted)] m-0">
                          Chưa có bình luận nào. Hãy để lại lời động viên đầu tiên!
                        </p>
                      ) : (
                        postComments.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg bg-[var(--sr-bg-page)] px-3 py-2 text-xs flex flex-col gap-0.5"
                          >
                            <div className="flex items-center justify-between">
                              <strong className="text-[var(--sr-text-primary)]">{c.author_name}</strong>
                              <span className="text-[var(--sr-text-muted)]">{c.created_at}</span>
                            </div>
                            <p className="text-[var(--sr-text-secondary)] m-0">{c.content}</p>
                          </div>
                        ))
                      )}
                      <form
                        onSubmit={(e) => handleAddComment(e, post.id)}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ""}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Viết bình luận..."
                          className="sr-input flex-1 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={submittingCommentId === post.id || !(commentDrafts[post.id] || "").trim()}
                          className="sr-btn sr-btn-primary sr-btn-sm disabled:opacity-50"
                        >
                          <Send size={13} aria-hidden="true" />
                          <span>Gửi</span>
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>

        {/* Right Sidebar: Eco-Hero Leaderboard */}
        <aside className="sr-surface p-5 md:p-6 flex flex-col gap-4" aria-label="Bảng xếp hạng Eco-Hero">
          <div className="flex items-center gap-2.5">
            <Sparkles size={19} className="text-[var(--sr-terra)]" aria-hidden="true" />
            <h2 className="sr-h2 m-0">Bảng xếp hạng Eco-Hero</h2>
          </div>
          <p className="text-sm text-[var(--sr-text-secondary)] m-0 leading-relaxed">
            Top thành viên tích lũy RE-Points bảo tồn bán đảo Sơn Trà.
          </p>
          {leaders.length === 0 ? (
            <p className="text-sm text-[var(--sr-text-muted)] m-0">Chưa có dữ liệu xếp hạng.</p>
          ) : (
            <div className="flex flex-col">
              {leaders.map((leader, index) => (
                <div
                  key={leader.id || leader.rank || index}
                  className="flex items-center justify-between gap-3 py-3 border-b border-[var(--sr-border)] last:border-b-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-sm font-extrabold text-[var(--sr-accent)] w-7 sr-tabular shrink-0">
                      #{leader.rank || index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-[var(--sr-text-primary)] truncate">
                        {leader.name || leader.user_name}
                      </div>
                      <div className="text-xs text-[var(--sr-text-muted)] mt-0.5 truncate">
                        {leader.stats}
                      </div>
                    </div>
                  </div>
                  <span className="sr-terra-pill px-2.5 py-1 rounded-full text-xs font-bold sr-tabular shrink-0">
                    {Number(leader.points || 0).toLocaleString("vi-VN")} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* Modal: Create Post */}
      {postModalOpen && (() => {
        const parsedKg = Number(newPost.collected_kg);
        const estimatedPoints =
          newPost.collected_kg !== "" && !Number.isNaN(parsedKg) && parsedKg > 0 && parsedKg <= 500
            ? Math.round(parsedKg * 10)
            : 0;
        const previewSrc = postImagePreview || newPost.thumbnail_url.trim();
        return (
          <div
            className="sr-modal-backdrop motion-backdrop-enter"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-post-title"
            onClick={closePostModal}
          >
            <form
              onSubmit={handleCreatePost}
              onClick={(e) => e.stopPropagation()}
              className="sr-modal-panel max-w-xl motion-dialog-enter"
            >
              <header className="sr-modal-header items-center">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-xl bg-[var(--sr-accent-soft)] border border-[var(--sr-accent-border)] text-[var(--sr-accent)] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Leaf size={18} strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="create-post-title"
                      className="m-0 text-base font-semibold text-[var(--sr-text-primary)]"
                    >
                      Chia sẻ nhật ký xanh
                    </h2>
                    <p className="m-0 mt-0.5 text-xs text-[var(--sr-text-muted)]">
                      Ghi lại hành trình bảo tồn và lan tỏa cảm hứng xanh tại Sơn Trà
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closePostModal}
                  disabled={submittingPost}
                  aria-label="Đóng hộp thoại đăng bài"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-secondary)] hover:bg-[var(--sr-bg-subtle)] cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </header>

              <div className="sr-modal-body flex flex-col gap-4">
                <div className="sr-field">
                  <label className="sr-field-label" htmlFor="post-title">
                    <span>Tiêu đề bài viết</span>
                    <span className="font-normal text-[var(--sr-text-muted)]">(tùy chọn)</span>
                  </label>
                  <input
                    id="post-title"
                    className="sr-input"
                    value={newPost.title}
                    onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                    placeholder="Ví dụ: Dọn sạch 3kg rác nhựa ven tuyến Đỉnh Bàn Cờ"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sr-field">
                    <label className="sr-field-label" htmlFor="post-loc">
                      Khu vực
                    </label>
                    <div className="sr-input-group">
                      <MapPin
                        size={15}
                        className="text-[var(--sr-accent)] shrink-0"
                        aria-hidden="true"
                      />
                      <input
                        id="post-loc"
                        value={newPost.location_tag}
                        onChange={(e) => setNewPost({ ...newPost, location_tag: e.target.value })}
                        placeholder="Nhập địa điểm tại Sơn Trà"
                      />
                    </div>
                  </div>

                  <div className="sr-field">
                    <label className="sr-field-label" htmlFor="post-kg">
                      <span>Số kg rác thu gom</span>
                      <span className="font-normal text-[var(--sr-text-muted)]">(tùy chọn)</span>
                    </label>
                    <div className="sr-input-group">
                      <input
                        id="post-kg"
                        type="number"
                        step="0.1"
                        min="0"
                        max="500"
                        value={newPost.collected_kg}
                        onChange={(e) => setNewPost({ ...newPost, collected_kg: e.target.value })}
                        placeholder="0"
                      />
                      <span className="text-xs font-medium text-[var(--sr-text-muted)] shrink-0">
                        kg
                      </span>
                    </div>
                    <p className="m-0 text-xs text-[var(--sr-text-muted)]">
                      {estimatedPoints > 0 ? (
                        <span className="font-medium text-[var(--sr-accent)]">
                          {`Ước tính +${estimatedPoints.toLocaleString("vi-VN")} RE-Points`}
                        </span>
                      ) : (
                        "Cộng +10 RE-Points cho mỗi kg rác thu gom"
                      )}
                    </p>
                  </div>
                </div>

                <div className="sr-field">
                  <label className="sr-field-label" htmlFor="post-content">
                    <span>Nội dung chia sẻ</span>
                    <span className="text-[var(--sr-urgent)]" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <textarea
                    id="post-content"
                    rows={4}
                    required
                    className="sr-textarea"
                    value={newPost.content}
                    onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
                    placeholder="Kể lại trải nghiệm cung đường, cảnh báo thiên nhiên hoặc thành quả dọn rác của bạn..."
                  />
                </div>

                <div className="sr-field">
                  <label className="sr-field-label" htmlFor="post-img-file">
                    <span>Ảnh minh họa</span>
                    <span className="font-normal text-[var(--sr-text-muted)]">(tối đa 8 MB)</span>
                  </label>
                  <div className="rounded-xl border border-dashed border-[var(--sr-border-strong)] bg-[var(--sr-bg-page)] p-3 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="post-img-file"
                        className="sr-btn sr-btn-secondary sr-btn-sm cursor-pointer shrink-0"
                      >
                        <ImagePlus size={14} aria-hidden="true" />
                        <span>{postImageFile ? "Đổi ảnh khác" : "Tải ảnh lên"}</span>
                      </label>
                      <input
                        ref={postImageInputRef}
                        id="post-img-file"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleSelectPostImage}
                      />
                      <input
                        id="post-img"
                        className="sr-input flex-1 min-w-[180px] !bg-[var(--sr-bg-surface)]"
                        placeholder="Hoặc dán link ảnh (tùy chọn)"
                        value={newPost.thumbnail_url}
                        onChange={(e) => {
                          setNewPost({ ...newPost, thumbnail_url: e.target.value });
                          if (e.target.value.trim()) {
                            if (postImagePreview) URL.revokeObjectURL(postImagePreview);
                            setPostImageFile(null);
                            setPostImagePreview("");
                            if (postImageInputRef.current) postImageInputRef.current.value = "";
                          }
                        }}
                      />
                    </div>
                    {previewSrc && (
                      <div className="relative overflow-hidden rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)]">
                        <img
                          src={previewSrc}
                          alt="Xem trước ảnh bài viết"
                          className="w-full max-h-48 object-cover block"
                        />
                        <button
                          type="button"
                          onClick={handleClearPostImage}
                          aria-label="Xóa ảnh minh họa"
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 text-white border-0 inline-flex items-center justify-center hover:bg-black/80 cursor-pointer"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {postFormError && (
                  <div role="alert" className="sr-callout sr-callout-urgent text-xs">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{postFormError}</span>
                  </div>
                )}
              </div>

              <footer className="sr-modal-footer">
                <button
                  type="button"
                  onClick={closePostModal}
                  disabled={submittingPost}
                  className="sr-btn sr-btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={submittingPost} className="sr-btn sr-btn-primary">
                  <Send size={14} aria-hidden="true" />
                  <span>{submittingPost ? "Đang đăng..." : "Đăng"}</span>
                </button>
              </footer>
            </form>
          </div>
        );
      })()}

      <IncidentReportModal
        isOpen={incidentOpen}
        onClose={() => setIncidentOpen(false)}
        onSuccess={(inc) => {
          showToast(`Đã gửi báo cáo sự cố #${inc?.id || ""} tới Ban Quản Lý Sơn Trà!`);
        }}
      />
    </div>
  );
}
