import React, { useContext, useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import { api, clearAuthSession } from "../lib/axios";
import { AppQueryClientContext, useAppQuery } from "../lib/queryClient";
import { QUERY_TIERS, qk } from "../lib/queryKeys";
import { prefetchPortalRoute } from "../lib/routePrefetch";
import NotificationBell from "../components/notifications/NotificationBell";
import VendorAvatar from "../features/vendor/components/VendorAvatar";
import BrandLogo from "../components/BrandLogo";
import ForceChangePasswordModal from "../features/vendor/components/ForceChangePasswordModal";
import { VENDOR_LABELS } from "../constants/labels";
import { useSidebarCollapse } from "../hooks/useSidebarCollapse";
import { SidebarRailTooltip } from "../components/ui/SaasPrimitives";
import "../styles/vendor-saas.css";
import { PageTitleProvider, usePageTitleValue } from "../context/PageTitleContext";

function readCachedProfile() {
  try {
    return JSON.parse(localStorage.getItem("current_vendor_profile") || "null") || {};
  } catch {
    return {};
  }
}

export default function VendorDashboardLayout() {
  return (
    <PageTitleProvider>
      <VendorDashboardLayoutContent />
    </PageTitleProvider>
  );
}

function VendorDashboardLayoutContent() {
  const { pageTitle } = usePageTitleValue() || {};
  const queryClient = useContext(AppQueryClientContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed, toggleCollapsed, tooltip, showTooltip, hideTooltip } = useSidebarCollapse(
    "sr_vendor_sidebar_collapsed"
  );
  const [globalSearch, setGlobalSearch] = useState("");
  const [mustChangePassword, setMustChangePassword] = useState(() => {
    try {
      const info = JSON.parse(localStorage.getItem("user_info") || "null");
      return Boolean(info?.must_change_password);
    } catch {
      return false;
    }
  });
  const [vendorEmail, setVendorEmail] = useState(() => {
    try {
      const info = JSON.parse(localStorage.getItem("user_info") || "null");
      return info?.email || "";
    } catch {
      return "";
    }
  });
  const [vendorInfo, setVendorInfo] = useState(() => ({
    brand_name: localStorage.getItem("user_name")?.trim() || VENDOR_LABELS.BRAND_DEFAULT,
    status_label: VENDOR_LABELS.ROLE_LABEL,
    avatar_text: "ST",
    ...readCachedProfile(),
  }));

  const currentTab = searchParams.get("tab");
  const pathname = location.pathname;
  const isDashboardRoot =
    pathname.endsWith("/dashboard") || pathname === "/vendor" || pathname === "/partner";

  useEffect(() => {
    if (searchParams.get("profile") === "1") {
      navigate("/vendor/profile", { replace: true });
    }
  }, [searchParams, navigate]);

  const profileQuery = useAppQuery({
    queryKey: qk.vendorProfile(),
    queryFn: async ({ signal }) => {
      const res = await api.get("/vendors/profile/", {
        signal,
        timeout: 15000,
      });
      if (res.data?.status === "success" && res.data.data && typeof res.data.data === "object") {
        return res.data.data;
      }
      throw new Error("Invalid vendor profile payload");
    },
    ...QUERY_TIERS.PORTAL,
    enabled: !isDashboardRoot,
  });

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) return;
    const brandName = profile.brand_name || VENDOR_LABELS.BRAND_DEFAULT;
    const initials =
      brandName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase() || "ST";
    setVendorInfo((prev) => ({
      ...prev,
      id: profile.id,
      brand_name: brandName,
      logo_url: profile.logo_url || "",
      status: profile.status === "approved" ? "verified" : profile.status,
      status_label:
        profile.status === "approved" ? "Đối tác đã xác minh" : "Đối tác Sơn Trà",
      avatar_text: initials,
    }));
  }, [profileQuery.data]);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/accounts/me/", { signal: controller.signal, timeout: 10000 })
      .then((res) => {
        const me = res.data;
        if (me && !controller.signal.aborted) {
          setMustChangePassword(Boolean(me.must_change_password));
          if (me.email) setVendorEmail(me.email);
          try {
            const prev = JSON.parse(localStorage.getItem("user_info") || "null") || {};
            localStorage.setItem(
              "user_info",
              JSON.stringify({ ...prev, must_change_password: Boolean(me.must_change_password) })
            );
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const openProfile = () => {
    navigate("/vendor/profile");
  };

  const performLogout = () => {
    localStorage.removeItem("current_vendor_profile");
    void clearAuthSession();
    navigate("/partner/login", { replace: true });
  };

  const handleLogout = () => {
    if (!window.confirm("Bạn có chắc chắn muốn đăng xuất khỏi Cổng đối tác?")) return;
    performLogout();
  };

  const activeKey = pathname.includes("/profile")
    ? "profile"
    : isDashboardRoot
      ? currentTab === "guides"
        ? "guides"
        : currentTab === "revenue"
          ? "revenue"
          : currentTab === "reviews"
            ? "reviews"
            : "dashboard"
      : pathname.includes("/experiences") || pathname.includes("/routes")
        ? "experiences"
        : pathname.includes("/bookings")
          ? currentTab === "flash-sale"
            ? "flash_sale"
            : "bookings"
          : pathname.includes("/inbox")
            ? "inbox"
            : pathname.includes("/assistant")
              ? "assistant"
              : "dashboard";

  const navItems = [
    { id: "dashboard", label: "Tổng quan", icon: LayoutDashboard, path: "/vendor/dashboard" },
    { id: "experiences", label: "Trải nghiệm & GPS", icon: Compass, path: "/vendor/experiences" },
    { id: "guides", label: "Hướng dẫn viên", icon: Users, path: "/vendor/dashboard?tab=guides" },
    { id: "bookings", label: "Lịch & Đơn đặt", icon: CalendarDays, path: "/vendor/bookings" },
    { id: "flash_sale", label: "Khách Flash Sale", icon: Zap, path: "/vendor/bookings?tab=flash-sale" },
    { id: "revenue", label: "Doanh thu & Đối soát", icon: TrendingUp, path: "/vendor/dashboard?tab=revenue" },
    { id: "reviews", label: "Đánh giá", icon: Star, path: "/vendor/dashboard?tab=reviews" },
    { id: "inbox", label: "Hộp thư điều hành", icon: MessageSquare, path: "/vendor/inbox" },
    { id: "assistant", label: "REloop Assistant", icon: Sparkles, path: "/vendor/assistant" },
    { id: "profile", label: "Hồ sơ doanh nghiệp", icon: Settings, path: "/vendor/profile" },
  ];

  const mobileTabs = [
    {
      id: "dashboard",
      label: "Tổng quan",
      icon: LayoutDashboard,
      path: "/vendor/dashboard",
      active: activeKey === "dashboard",
      onClick: () => navigate("/vendor/dashboard"),
    },
    {
      id: "experiences",
      label: "Trải nghiệm",
      icon: Compass,
      path: "/vendor/experiences",
      active: activeKey === "experiences",
      onClick: () => navigate("/vendor/experiences"),
    },
    {
      id: "bookings",
      label: "Đơn đặt",
      icon: CalendarDays,
      path: "/vendor/bookings",
      active: activeKey === "bookings",
      onClick: () => navigate("/vendor/bookings"),
    },
    {
      id: "inbox",
      label: "Hộp thư",
      icon: MessageSquare,
      path: "/vendor/inbox",
      active: activeKey === "inbox",
      onClick: () => navigate("/vendor/inbox"),
    },
    {
      id: "revenue",
      label: "Đối soát",
      icon: TrendingUp,
      path: "/vendor/dashboard?tab=revenue",
      active: activeKey === "revenue",
      onClick: () => navigate("/vendor/dashboard?tab=revenue"),
    },
  ];

  const getContextTitle = () => {
    if (activeKey === "experiences") return "Trải nghiệm & Tuyến GPS";
    if (activeKey === "guides") return "Đội ngũ hướng dẫn viên & Pháp lý";
    if (activeKey === "bookings") return "Lịch & Đơn đặt";
    if (activeKey === "flash_sale") return "Khách đăng ký Flash Sale";
    if (activeKey === "revenue") return "Doanh thu & Đối soát";
    if (activeKey === "reviews") return "Đánh giá từ du khách";
    if (activeKey === "inbox") return "Hộp thư điều hành chuyến đi";
    if (activeKey === "assistant") return "REloop Assistant cho Đối tác";
    return "Tổng quan vận hành";
  };

  const isFlushPage = activeKey === "inbox" || activeKey === "assistant";
  const initials =
    vendorInfo.avatar_text ||
    (vendorInfo.brand_name || "ST")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();

  return (
    <div className="sr-shell">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Đóng thanh điều hướng đối tác"
          className="sr-drawer-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        aria-label="Điều hướng cổng đối tác"
        className={`sr-sidebar ${sidebarOpen ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`}
      >
        <div className="sr-sidebar-top">
          <div className="sr-brand-row">
            <Link
              to="/vendor/dashboard"
              className="sr-brand-link"
              onMouseEnter={() => prefetchPortalRoute("/vendor/dashboard", queryClient || undefined)}
              onFocus={() => prefetchPortalRoute("/vendor/dashboard", queryClient || undefined)}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sr-brand-mark overflow-hidden bg-transparent" aria-hidden="true">
                <BrandLogo className="w-full h-full object-contain" alt="" />
              </span>
              <span className="sr-brand-copy">
                <span className="sr-brand-name">Sơn Trà REloop</span>
                <span className="sr-brand-sub">{VENDOR_LABELS.PORTAL_TITLE}</span>
              </span>
            </Link>

            <button
              type="button"
              aria-label="Đóng menu đối tác"
              className="sr-drawer-close"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <nav className="sr-nav-list" aria-label="Danh mục điều hành đối tác">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const active = activeKey === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  onMouseEnter={(e) => {
                    showTooltip(item.label, e.currentTarget);
                    prefetchPortalRoute(item.path, queryClient || undefined);
                  }}
                  onMouseLeave={hideTooltip}
                  onFocus={(e) => {
                    showTooltip(item.label, e.currentTarget);
                    prefetchPortalRoute(item.path, queryClient || undefined);
                  }}
                  onBlur={hideTooltip}
                  onClick={() => {
                    if (item.id === "profile") {
                      openProfile();
                    } else {
                      navigate(item.path);
                    }
                    setSidebarOpen(false);
                  }}
                  className={`sr-nav-item ${active ? "is-selected" : ""}`}
                >
                  <IconComp size={15} className="sr-nav-icon" aria-hidden="true" />
                  <span className="sr-nav-label truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2">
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

          <button
            type="button"
            aria-label="Mở hồ sơ doanh nghiệp"
            onMouseEnter={(e) => {
              showTooltip(`${vendorInfo.brand_name} · ${vendorInfo.status_label || VENDOR_LABELS.ROLE_LABEL}`, e.currentTarget);
              prefetchPortalRoute("/vendor/profile", queryClient || undefined);
            }}
            onMouseLeave={hideTooltip}
            onFocus={(e) => {
              showTooltip(`${vendorInfo.brand_name} · ${vendorInfo.status_label || VENDOR_LABELS.ROLE_LABEL}`, e.currentTarget);
              prefetchPortalRoute("/vendor/profile", queryClient || undefined);
            }}
            onBlur={hideTooltip}
            onClick={() => {
              openProfile();
              setSidebarOpen(false);
            }}
            className="sr-sidebar-user"
          >
            <VendorAvatar
              logoUrl={vendorInfo.logo_url}
              brandName={vendorInfo.brand_name}
              fallbackText={initials}
            />
            <span className="sr-user-meta">
              <span className="sr-user-name">{vendorInfo.brand_name}</span>
              <span className="sr-user-pts">
                {vendorInfo.status_label || VENDOR_LABELS.ROLE_LABEL}
              </span>
            </span>
          </button>
        </div>
      </aside>

      <div className="sr-workspace">
        <header className="sr-topbar">
          <div className="sr-topbar-left">
            <button
              type="button"
              aria-label="Mở menu đối tác"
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

            <h1 className="sr-topbar-title m-0">{pageTitle || getContextTitle()}</h1>

            <span className="sr-badge sr-badge-moss hidden sm:inline-flex">
              <span className="sr-badge-dot" aria-hidden="true" />
              <span>{VENDOR_LABELS.ROLE_LABEL}</span>
            </span>
          </div>

          <div className="sr-topbar-right">
            {!isFlushPage && (
              <div className="sr-search-box">
                <Search size={14} aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Tìm mã đơn, tuyến tour"
                  placeholder="Tìm mã đơn, tuyến tour..."
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                />
              </div>
            )}

            <NotificationBell role="vendor" />
          </div>
        </header>

        <main className={`sr-main ${isFlushPage ? "is-flush" : ""}`}>
          <Outlet
            context={{
              vendorInfo,
              setVendorInfo,
              globalSearch,
              setGlobalSearch,
              openProfile,
              openSidebar: () => setSidebarOpen(true),
            }}
          />
        </main>
      </div>

      <nav className="sr-mobile-dock" aria-label="Điều hướng nhanh đối tác">
        {mobileTabs.map((tab) => {
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={tab.active ? "page" : undefined}
              onMouseEnter={() => prefetchPortalRoute(tab.path, queryClient || undefined)}
              onFocus={() => prefetchPortalRoute(tab.path, queryClient || undefined)}
              onClick={tab.onClick}
              className={`sr-mobile-tab ${tab.active ? "is-selected" : ""}`}
            >
              <TabIcon size={17} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <SidebarRailTooltip tooltip={tooltip} />

      {mustChangePassword && (
        <ForceChangePasswordModal
          email={vendorEmail}
          onSuccess={() => setMustChangePassword(false)}
          onLogout={performLogout}
        />
      )}
    </div>
  );
}
