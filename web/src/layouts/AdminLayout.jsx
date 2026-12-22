import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { api, clearAuthSession } from "../lib/axios";
import { useAppQuery } from "../lib/queryClient";
import { QUERY_TIERS, qk } from "../lib/queryKeys";
import { prefetchPortalRoute } from "../lib/routePrefetch";
import { vendorApplicationService } from "../services/vendorApplicationService";
import NotificationBell from "../components/notifications/NotificationBell";
import AdminProfileModal from "../features/admin/components/AdminProfileModal";
import BrandLogo from "../components/BrandLogo";
import { useSidebarCollapse } from "../hooks/useSidebarCollapse";
import { SidebarRailTooltip } from "../components/ui/SaasPrimitives";
import "../styles/admin-saas.css";
import "../styles/admin-figma.css";
import { PageTitleProvider, usePageTitleValue } from "../context/PageTitleContext";

const PAGE_TITLES = {
  "/admin/dashboard": "Tổng quan",
  "/admin/incidents": "Báo cáo sự cố thực địa",
  "/admin/fund-allocation": "Quỹ bảo tồn",
  "/admin/vendors": "Kiểm duyệt đối tác",
  "/admin/tours": "Duyệt & xuất bản tour",
  "/admin/reviews": "Kiểm duyệt & giám sát đánh giá",
  "/admin/payouts": "Đối soát & payout",
  "/admin/reports": "Báo cáo & thống kê",
  "/admin/content": "Tin tức, sự kiện & sự cố",
  "/admin/campaigns": "Chiến dịch & giờ vàng",
  "/admin/vouchers": "Quản lý Voucher",
  "/admin/users": "Quản lý tài khoản",
  "/admin/missions/review": "Nhiệm vụ xanh",
  "/admin/assistant": "REloop Assistant",
};

export default function AdminLayout() {
  return (
    <PageTitleProvider>
      <AdminLayoutContent />
    </PageTitleProvider>
  );
}

function AdminLayoutContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed, toggleCollapsed, tooltip, showTooltip, hideTooltip } = useSidebarCollapse(
    "sr_admin_sidebar_collapsed"
  );
  const [globalSearch, setGlobalSearch] = useState("");
  const [lastReadIncidentId, setLastReadIncidentId] = useState(() => {
    try {
      return localStorage.getItem("admin_last_read_incident_id");
    } catch {
      return null;
    }
  });

  const userRole = (localStorage.getItem("user_role") || "").toLowerCase();
  const isSystemAdmin = userRole === "system_admin";
  const [userName, setUserName] = useState(
    () => localStorage.getItem("user_name") || "Nguyễn Tuấn Phong"
  );
  const [profileOpen, setProfileOpen] = useState(false);

  const handleProfileUpdated = (updatedUser) => {
    const nextName = updatedUser?.name || updatedUser?.email;
    if (nextName) setUserName(nextName);
  };
  const initials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "AD";

  const { pageTitle: contextPageTitle } = usePageTitleValue() || {};
  const pageTitle = contextPageTitle || PAGE_TITLES[location.pathname] || "Cổng quản trị BQL";

  const badgesQuery = useAppQuery({
    queryKey: qk.adminBadges(),
    queryFn: async () => {
      const [incResult, vStatsResult, toursResult, reviewsResult] = await Promise.allSettled([
        api.get("/cms-chatbot/incidents/admin/", { params: { summary_only: 1 } }),
        vendorApplicationService.getStats(),
        api.get("/tours/admin/review-queue/", { params: { page_size: 1 } }),
        api.get("/tours/admin/customer-reviews/", { params: { tab: "pending_approval", summary_only: 1 } }),
      ]);

      if (
        incResult.status === "rejected" &&
        vStatsResult.status === "rejected" &&
        toursResult.status === "rejected" &&
        reviewsResult.status === "rejected"
      ) {
        throw new Error("Không thể tải số lượng thông báo quản trị.");
      }

      const incData = incResult.status === "fulfilled" ? incResult.value.data : null;
      const vStats = vStatsResult.status === "fulfilled" ? vStatsResult.value : null;

      return {
        pendingIncidents: incData?.pending_count || 0,
        totalIncidents: incData?.total_incidents ?? (incData?.results?.length || 0),
        latestIncidentId: incData?.results?.[0]?.id ?? null,
        pendingApprovalsCount:
          vStats && typeof vStats.pending === "number" ? vStats.pending : 0,
        pendingToursCount:
          toursResult.status === "fulfilled"
            ? toursResult.value.data?.metrics?.pending_approval || 0
            : 0,
        pendingReviewsCount:
          reviewsResult.status === "fulfilled"
            ? reviewsResult.value.data?.data?.summary?.attention_count || 0
            : 0,
      };
    },
    ...QUERY_TIERS.VOLATILE,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const isOnIncidentsView =
    location.pathname === "/admin/incidents" ||
    (location.pathname === "/admin/content" && location.search.includes("tab=incidents"));
  const badgeData = badgesQuery.data;
  const pendingApprovalsCount = badgeData?.pendingApprovalsCount || 0;
  const pendingToursCount = badgeData?.pendingToursCount || 0;
  const pendingReviewsCount = badgeData?.pendingReviewsCount || 0;
  const hasUnreadIncidents = Boolean(
    badgeData &&
      badgeData.totalIncidents > 0 &&
      badgeData.pendingIncidents > 0 &&
      !isOnIncidentsView &&
      badgeData.latestIncidentId &&
      lastReadIncidentId !== String(badgeData.latestIncidentId)
  );

  const markIncidentsAsRead = () => {
    const latestId = badgeData?.latestIncidentId;
    if (latestId) {
      const next = String(latestId);
      setLastReadIncidentId(next);
      try {
        localStorage.setItem("admin_last_read_incident_id", next);
      } catch {
        /* Ignore storage errors */
      }
    }
    api
      .get("/cms-chatbot/incidents/admin/")
      .then((res) => {
        const latest = res.data?.results?.[0];
        if (latest) {
          const next = String(latest.id);
          setLastReadIncidentId(next);
          localStorage.setItem("admin_last_read_incident_id", next);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    const handleUpdate = () => {
      void badgesQuery.refetch();
    };
    window.addEventListener("incidents-updated", handleUpdate);
    window.addEventListener("vendor-applications-updated", handleUpdate);
    window.addEventListener("tour-reviews-updated", handleUpdate);
    window.addEventListener("customer-reviews-updated", handleUpdate);

    return () => {
      window.removeEventListener("incidents-updated", handleUpdate);
      window.removeEventListener("vendor-applications-updated", handleUpdate);
      window.removeEventListener("tour-reviews-updated", handleUpdate);
      window.removeEventListener("customer-reviews-updated", handleUpdate);
    };
  }, [badgesQuery.refetch]);

  useEffect(() => {
    if (isOnIncidentsView && badgeData?.latestIncidentId) {
      const next = String(badgeData.latestIncidentId);
      setLastReadIncidentId(next);
      try {
        localStorage.setItem("admin_last_read_incident_id", next);
      } catch {
        /* Ignore storage errors */
      }
    }
  }, [isOnIncidentsView, badgeData?.latestIncidentId]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const handleLogout = () => {
    if (!window.confirm("Bạn có chắc chắn muốn đăng xuất khỏi Cổng quản trị BQL?")) return;
    void clearAuthSession();
    navigate("/bql-portal/login", { replace: true });
  };

  const navGroups = [
    {
      title: "Tổng quan & Bảo tồn",
      items: [
        ...(userRole === "staff"
          ? [{ label: "Trạm kiểm lâm (Staff)", path: "/staff/dashboard", icon: LayoutDashboard }]
          : []),
        { label: "Tổng quan", path: "/admin/dashboard", icon: LayoutDashboard },
        { label: "Quỹ bảo tồn", path: "/admin/fund-allocation", icon: ShieldCheck },
      ],
    },
    {
      title: "Đối tác & Doanh thu",
      items: [
        { label: "Kiểm duyệt vendor", path: "/admin/vendors", icon: Building2, badge: pendingApprovalsCount },
        { label: "Duyệt tour", path: "/admin/tours", icon: Compass, badge: pendingToursCount },
        { label: "Đánh giá & Chất lượng", path: "/admin/reviews", icon: Star, badge: pendingReviewsCount },
        ...(isSystemAdmin ? [{ label: "Đối soát & Payout", path: "/admin/payouts", icon: Wallet }] : []),
        { label: "Báo cáo & Thống kê", path: "/admin/reports", icon: TrendingUp },
      ],
    },
    {
      title: "Nội dung & Hệ thống",
      items: [
        { label: "Nhiệm vụ xanh", path: "/admin/missions/review", icon: ShieldCheck },
        { label: "Tin tức, Sự kiện & Sự cố", path: "/admin/content", icon: FileText, hasDot: hasUnreadIncidents },
        { label: "Chiến dịch & Giờ vàng", path: "/admin/campaigns", icon: Zap },
        { label: "Quản lý Voucher", path: "/admin/vouchers", icon: Ticket },
        ...(isSystemAdmin ? [{ label: "Quản lý tài khoản", path: "/admin/users", icon: Users }] : []),
        { label: "REloop Assistant", path: "/admin/assistant", icon: Sparkles },
      ],
    },
  ];

  const mobileTabs = [
    { id: "dashboard", label: "Tổng quan", icon: LayoutDashboard, path: userRole === "staff" ? "/staff/dashboard" : "/admin/dashboard" },
    { id: "incidents", label: "Sự cố", icon: AlertTriangle, path: "/admin/content?tab=incidents" },
    { id: "tours", label: "Duyệt tour", icon: Compass, path: "/admin/tours" },
    ...(isSystemAdmin ? [{ id: "payouts", label: "Đối soát", icon: Wallet, path: "/admin/payouts" }] : []),
    { id: "reports", label: "Báo cáo", icon: TrendingUp, path: "/admin/reports" },
  ];

  const isFlushPage = location.pathname === "/admin/assistant";
  const isMobileTabActive = (tab) => {
    if (tab.id === "incidents") {
      return location.pathname === "/admin/content" && new URLSearchParams(location.search).get("tab") === "incidents";
    }
    return location.pathname === tab.path;
  };

  return (
    <div className="sr-shell">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Đóng thanh điều hướng quản trị"
          className="sr-drawer-backdrop motion-backdrop-enter"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        aria-label="Điều hướng cổng quản trị BQL"
        className={`sr-sidebar ${sidebarOpen ? "is-open motion-drawer-enter" : ""} ${collapsed ? "is-collapsed" : ""}`}
      >
        <div className="sr-sidebar-top">
          <div className="sr-brand-row">
            <Link
              to="/admin/dashboard"
              className="sr-brand-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sr-brand-mark overflow-hidden bg-transparent" aria-hidden="true">
                <BrandLogo className="w-full h-full object-contain" alt="" />
              </span>
              <span className="sr-brand-copy">
                <span className="sr-brand-name">Sơn Trà REloop</span>
                <span className="sr-brand-sub">Cổng quản trị BQL</span>
              </span>
            </Link>

            <button
              type="button"
              aria-label="Đóng menu quản trị"
              className="sr-drawer-close"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <nav className="sr-nav-groups" aria-label="Danh mục nghiệp vụ BQL">
            {navGroups.map((group) => (
              <div key={group.title} className="sr-nav-group">
                <p className="sr-nav-group-title">{group.title}</p>
                {group.items.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      aria-label={collapsed ? item.label : undefined}
                      onMouseEnter={(e) => {
                        showTooltip(item.label, e.currentTarget);
                        prefetchPortalRoute(item.path);
                      }}
                      onMouseLeave={hideTooltip}
                      onFocus={(e) => {
                        showTooltip(item.label, e.currentTarget);
                        prefetchPortalRoute(item.path);
                      }}
                      onBlur={hideTooltip}
                      onClick={() => {
                        setSidebarOpen(false);
                        if (item.path === "/admin/content" || item.path === "/admin/incidents") {
                          markIncidentsAsRead();
                        }
                      }}
                      className={({ isActive }) =>
                        `sr-nav-item ${isActive ? "is-selected" : ""}`
                      }
                    >
                      <IconComp size={15} className="sr-nav-icon" aria-hidden="true" />
                      <span className="sr-nav-label flex-1 truncate">{item.label}</span>
                      {item.hasDot ? (
                        <span
                          className="sr-nav-badge-dot"
                          title="Có báo cáo sự cố mới chưa đọc"
                          aria-label="Có sự cố mới"
                        />
                      ) : item.badge > 0 ? (
                        <span className="sr-nav-badge-count">{item.badge}</span>
                      ) : null}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={collapsed ? `${userName} · ${isSystemAdmin ? "Quản trị viên BQL" : "Nhân viên BQL"}` : "Mở hồ sơ cá nhân BQL"}
            onMouseEnter={(e) => showTooltip(`${userName} · ${isSystemAdmin ? "Quản trị viên BQL" : "Nhân viên BQL"}`, e.currentTarget)}
            onMouseLeave={hideTooltip}
            onFocus={(e) => showTooltip(`${userName} · ${isSystemAdmin ? "Quản trị viên BQL" : "Nhân viên BQL"}`, e.currentTarget)}
            onBlur={hideTooltip}
            onClick={() => {
              setProfileOpen(true);
              setSidebarOpen(false);
            }}
            className="sr-sidebar-user"
          >
            <span className="sr-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="sr-user-meta">
              <span className="sr-user-name">{userName}</span>
              <span className="sr-user-pts">{isSystemAdmin ? "Quản trị viên BQL" : "Nhân viên BQL"}</span>
            </span>
          </button>

          <button
            type="button"
            aria-label={collapsed ? "Đăng xuất" : undefined}
            onMouseEnter={(e) => showTooltip("Đăng xuất", e.currentTarget)}
            onMouseLeave={hideTooltip}
            onFocus={(e) => showTooltip("Đăng xuất", e.currentTarget)}
            onBlur={hideTooltip}
            onClick={handleLogout}
            className="sr-btn sr-btn-sm sr-btn-destructive-ghost justify-start sr-sidebar-logout"
          >
            <LogOut size={15} aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="sr-workspace">
        <header className="sr-topbar">
          <div className="sr-topbar-left">
            <button
              type="button"
              aria-label="Mở menu quản trị"
              className="sr-menu-btn"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={18} />
            </button>

            <button
              type="button"
              aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
              aria-expanded={!collapsed}
              title={collapsed ? "Mở rộng sidebar (Ctrl+B)" : "Thu gọn sidebar (Ctrl+B)"}
              className="sr-collapse-btn"
              onClick={toggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>

            <h1 className="sr-topbar-title m-0">{pageTitle}</h1>

            <span className="sr-badge sr-badge-moss hidden sm:inline-flex">
              <span className="sr-badge-dot" aria-hidden="true" />
              <span>Ban Quản lý Sơn Trà</span>
            </span>
          </div>

          <div className="sr-topbar-right">
            {!isFlushPage && (
              <div className="sr-search-box">
                <Search size={14} aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Tìm đối tác, sự cố, hồ sơ"
                  placeholder="Tìm đối tác, sự cố, hồ sơ..."
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                />
              </div>
            )}

            <NotificationBell role={userRole === "staff" ? "staff" : "admin"} />
          </div>
        </header>

        <main className={`sr-main motion-page-enter ${isFlushPage ? "is-flush" : ""}`}>
          <Outlet context={{ globalSearch, setGlobalSearch }} />
        </main>
      </div>

      <nav className="sr-mobile-dock" aria-label="Điều hướng nhanh quản trị">
        {mobileTabs.map((tab) => {
          const TabIcon = tab.icon;
          const active = isMobileTabActive(tab);
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => navigate(tab.path)}
              className={`sr-mobile-tab ${active ? "is-selected" : ""}`}
            >
              <TabIcon size={17} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {profileOpen && (
        <AdminProfileModal
          onClose={() => setProfileOpen(false)}
          onUpdated={handleProfileUpdated}
        />
      )}
      <SidebarRailTooltip tooltip={tooltip} />
    </div>
  );
}
