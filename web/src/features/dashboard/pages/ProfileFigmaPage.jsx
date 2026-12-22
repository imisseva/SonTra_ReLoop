import React, { useEffect, useState } from "react";
import { Award, ChevronRight, Clock3, Leaf, LogOut, Plus, Settings, Ticket } from "lucide-react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useAppQuery, useSyncedQueryState } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import authService from "../../auth/api/authService";
import ProfileEditModal from "../components/ProfileEditModal";
import CertificateModal from "../components/CertificateModal";
import rewardService from "../../../services/rewardService";
import { useUserEco } from "../../../context/UserEcoContext";
import { PageHeader } from "../../../components/ui/SaasPrimitives";
import { UserEmptyState } from "../../../components/ui/UserPrimitives";
import { resolveMediaUrl } from "../../../utils/imageUpload";

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

const FITNESS_LABELS = {
  fit: "Khỏe",
  normal: "Bình thường",
  low_fitness: "Yếu",
};

export default function ProfileFigmaPage() {
  const navigate = useNavigate();
  const outlet = useOutletContext() || {};
  const { totalKm = 0, totalTrashKg = 0, rank } = useUserEco();
  const [user, setUser, profileQuery] = useSyncedQueryState(
    {
      queryKey: qk.userProfile(),
      queryFn: async () => {
        const data = await authService.getProfile();
        if (!data) throw new Error("Empty profile response");
        return data;
      },
      ...QUERY_TIERS.PORTAL,
    },
    () => {
      if (outlet.currentUser) return outlet.currentUser;
      try {
        return JSON.parse(localStorage.getItem("user_info") || "null");
      } catch {
        return null;
      }
    }
  );
  const badgesQuery = useAppQuery({
    queryKey: qk.userBadges(),
    queryFn: () => rewardService.fetchMyBadges(),
    ...QUERY_TIERS.CATALOG,
  });
  const loadingProfile = profileQuery.isPending && !user;
  const [editOpen, setEditOpen] = useState(false);
  const [certsOpen, setCertsOpen] = useState(false);
  const badges = Array.isArray(badgesQuery.data) ? badgesQuery.data : [];
  const badgesLoading = badgesQuery.isPending && badgesQuery.data === undefined;
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    const data = profileQuery.data;
    if (!data) return;
    outlet.setCurrentUser?.(data);
    if (data.total_eco_points !== undefined) {
      outlet.updateUserPoints?.(data.total_eco_points);
    }
  }, [profileQuery.data, profileQuery.dataUpdatedAt]);

  const displayName =
    user?.name || user?.full_name || user?.email?.split("@")[0] || (loadingProfile ? "Đang tải..." : "Thành viên Sơn Trà");
  const age = calculateAge(user?.date_of_birth);
  const initials =
    user?.avatarText ||
    (user?.name || user?.full_name || user?.email?.split("@")[0] || "ST")
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .slice(-2)
      .join("")
      .toUpperCase();
  const avatarSrc = resolveMediaUrl(user?.avatar_url || user?.avatarUrl || "");
  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);
  const points = Number(user?.total_eco_points ?? outlet.userPoints ?? 0);
  const memberRank = rank && rank !== "—" ? rank : "Thành viên Xanh";

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      window.location.href = "/login";
    }
  };

  const handleUpdated = (next) => {
    setUser(next);
    outlet.setCurrentUser?.(next);
  };

  const healthItems = [
    {
      label: "Ngày sinh",
      value: user?.date_of_birth
        ? `${new Date(`${user.date_of_birth}T00:00:00`).toLocaleDateString("vi-VN")}${age !== null ? ` (${age} tuổi)` : ""}`
        : "Chưa cập nhật",
    },
    {
      label: "Chiều cao",
      value: user?.height_cm ? `${user.height_cm} cm` : "Chưa cập nhật",
    },
    {
      label: "Cân nặng",
      value: user?.weight_kg ? `${user.weight_kg} kg` : "Chưa cập nhật",
    },
    {
      label: "Thể lực",
      value: FITNESS_LABELS[user?.fitness_level] || "Chưa cập nhật",
    },
  ];

  const kpiCards = [
    { label: "Chiều dài trekking", value: `${Number(totalKm || 0).toLocaleString("vi-VN")} km` },
    { label: "Rác nhựa đã thu gom", value: `${Number(totalTrashKg || 0).toLocaleString("vi-VN")} kg` },
    { label: "RE-Points hiện có", value: points.toLocaleString("vi-VN") },
  ];

  const quickLinks = [
    {
      key: "bookings",
      label: "Đơn đặt & Lịch sử chuyến đi",
      desc: "Xem trạng thái, lịch khởi hành và hóa đơn",
      icon: Clock3,
      onClick: () => navigate("/dashboard/bookings"),
    },
    {
      key: "vouchers",
      label: "Ví Voucher & Điểm thưởng",
      desc: "Quản lý mã ưu đãi và đổi quà RE-Points",
      icon: Ticket,
      onClick: () => navigate("/dashboard/marketplace"),
    },
    {
      key: "tasks",
      label: "Nhiệm vụ Xanh",
      desc: "Tham gia thử thách bảo vệ thiên nhiên Sơn Trà",
      icon: Leaf,
      onClick: () => navigate("/dashboard/tasks"),
    },
    {
      key: "certs",
      label: "Chứng nhận điện tử",
      desc: "Xem và tải bằng chứng nhận eco-trekking",
      icon: Award,
      onClick: () => setCertsOpen(true),
    },
    {
      key: "settings",
      label: "Cài đặt tài khoản & sức khỏe",
      desc: "Cập nhật thông tin cá nhân và ảnh đại diện",
      icon: Settings,
      onClick: () => setEditOpen(true),
    },
  ];

  return (
    <div className="sr-page">
      <PageHeader
        title="Hồ sơ cá nhân"
        subtitle="Quản lý thông tin sức khỏe, huy hiệu thành tích và quyền lợi thành viên Sơn Trà ReLoop"
        actions={
          <button type="button" className="sr-btn sr-btn-primary" onClick={() => setEditOpen(true)}>
            Chỉnh sửa hồ sơ
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Profile Summary Card */}
        <section
          aria-label="Thông tin cá nhân"
          className="lg:col-span-4 sr-surface flex flex-col gap-5 p-6"
        >
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] border border-[var(--sr-accent-border)] inline-flex items-center justify-center text-2xl font-bold shrink-0">
              {avatarSrc && !avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <h2 className="m-0 text-lg font-semibold text-[var(--sr-text-primary)] truncate">
                {displayName}
              </h2>
              {user?.email && (
                <p className="m-0 mt-0.5 text-xs text-[var(--sr-text-muted)] truncate">{user.email}</p>
              )}
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--sr-sand-soft)] text-[var(--sr-sand-ink)] border border-[#ead5ad]">
              <Leaf size={13} aria-hidden="true" />
              <span>{memberRank}</span>
            </span>
          </div>

          <div className="border-t border-[var(--sr-border)] pt-4">
            <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--sr-text-secondary)]">
              Thông tin sức khỏe
            </h3>
            <dl className="grid grid-cols-2 gap-2.5 m-0">
              {healthItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[var(--sr-bg-page)] border border-[var(--sr-border)] px-3 py-2.5"
                >
                  <dt className="text-xs text-[var(--sr-text-muted)] m-0">{item.label}</dt>
                  <dd className="text-sm font-medium text-[var(--sr-text-primary)] m-0 mt-0.5">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="sr-btn sr-btn-secondary w-full justify-center"
          >
            Cập nhật thông tin hồ sơ
          </button>
        </section>

        {/* Right Main Content Stack */}
        <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
          {/* KPI Stats Row */}
          <section aria-label="Chỉ số hành trình" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {kpiCards.map((stat) => (
              <article key={stat.label} className="sr-surface p-5 flex flex-col gap-1">
                <span className="text-xs font-medium text-[var(--sr-text-secondary)]">{stat.label}</span>
                <strong className="text-2xl font-bold text-[var(--sr-text-primary)] sr-tabular">
                  {stat.value}
                </strong>
              </article>
            ))}
          </section>

          {/* Badge Collection */}
          <section aria-label="Bộ sưu tập huy hiệu" className="sr-surface p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-base font-semibold text-[var(--sr-text-primary)]">
                Bộ sưu tập huy hiệu
              </h2>
              <span className="text-xs font-medium text-[var(--sr-text-muted)] sr-tabular">
                {badges.filter((b) => b.unlocked).length}/{badges.length} đã mở
              </span>
            </div>

            {badgesLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" aria-busy="true">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="sr-skeleton-card p-4">
                    <span className="sr-skeleton-line w-10 h-10 rounded-full mx-auto" />
                    <span className="sr-skeleton-line h-3 w-2/3 mx-auto" />
                  </div>
                ))}
              </div>
            ) : badges.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {badges.slice(0, 6).map((b) => (
                  <article
                    key={b.id}
                    title={b.badge_description}
                    className={`rounded-xl border p-3.5 flex flex-col items-center text-center gap-2 ${
                      b.unlocked
                        ? "bg-[var(--sr-accent-soft)] border-[var(--sr-accent-border)] text-[var(--sr-text-primary)]"
                        : "bg-[var(--sr-bg-page)] border-[var(--sr-border)] text-[var(--sr-text-muted)]"
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-full inline-flex items-center justify-center ${
                        b.unlocked
                          ? "bg-[var(--sr-accent)] text-white"
                          : "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-subtle)]"
                      }`}
                    >
                      {b.unlocked ? <Award size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                    </span>
                    <span className="text-xs font-medium leading-snug">
                      {b.unlocked ? b.badge_name : `${b.badge_name} (Chưa mở)`}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <UserEmptyState
                icon={Award}
                title="Chưa có huy hiệu nào"
                description="Hoàn thành các nhiệm vụ xanh và chuyến trekking để mở khóa bộ sưu tập huy hiệu."
                action={
                  <button
                    type="button"
                    onClick={() => navigate("/dashboard/tasks")}
                    className="sr-btn sr-btn-secondary sr-btn-sm"
                  >
                    Xem nhiệm vụ xanh
                  </button>
                }
                className="border-0 bg-[var(--sr-bg-page)] py-8"
              />
            )}
          </section>

          {/* Navigation Shortcuts */}
          <section aria-label="Tiện ích tài khoản" className="sr-surface overflow-hidden p-0">
            <nav className="flex flex-col divide-y divide-[var(--sr-border)]">
              {quickLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.key}
                    type="button"
                    onClick={link.onClick}
                    className="w-full flex items-center gap-3.5 px-5 py-3.5 text-left bg-transparent border-0 cursor-pointer hover:bg-[var(--sr-bg-hover)] transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-[var(--sr-bg-page)] border border-[var(--sr-border)] text-[var(--sr-accent)] inline-flex items-center justify-center shrink-0">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-[var(--sr-text-primary)]">
                        {link.label}
                      </span>
                      <span className="block text-xs text-[var(--sr-text-muted)] mt-0.5">
                        {link.desc}
                      </span>
                    </span>
                    <ChevronRight size={16} className="text-[var(--sr-text-subtle)] shrink-0" aria-hidden="true" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-3.5 px-5 py-3.5 text-left bg-transparent border-0 cursor-pointer hover:bg-[var(--sr-urgent-soft)] transition-colors"
              >
                <span className="w-9 h-9 rounded-xl bg-[var(--sr-urgent-soft)] text-[var(--sr-urgent)] inline-flex items-center justify-center shrink-0">
                  <LogOut size={17} aria-hidden="true" />
                </span>
                <span className="flex-1 text-sm font-medium text-[var(--sr-urgent)]">Đăng xuất</span>
                <ChevronRight size={16} className="text-[var(--sr-urgent)] opacity-70 shrink-0" aria-hidden="true" />
              </button>
            </nav>
          </section>
        </div>
      </div>

      <ProfileEditModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        currentUser={user}
        onProfileUpdated={handleUpdated}
      />
      <CertificateModal isOpen={certsOpen} onClose={() => setCertsOpen(false)} />
    </div>
  );
}
