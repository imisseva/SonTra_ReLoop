import React, { Suspense, useEffect, useState } from "react";
import { Outlet, useNavigate, useLocation, Link } from "react-router-dom";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  Leaf,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Search,
  ShoppingCart,
  Sparkles,
  Ticket,
  Users,
  X,
  Zap,
} from "lucide-react";
import IncidentReportModal from "../features/dashboard/components/IncidentReportModal";
import NotificationBell from "../components/notifications/NotificationBell";
import { UserEcoProvider, useUserEco } from "../context/UserEcoContext";
import { resolveMediaUrl } from "../utils/imageUpload";
import BrandLogo from "../components/BrandLogo";
import { UserToast } from "../components/ui/UserPrimitives";
import flashSaleService from "../services/flashSaleService";
import weatherService from "../services/weatherService";
import { prefetchPortalRoute } from "../lib/routePrefetch";
import authService from "../features/auth/api/authService";
import { useSidebarCollapse } from "../hooks/useSidebarCollapse";
import { useUserTheme } from "../hooks/useUserTheme";
import { SidebarRailTooltip, SidebarUserMenu } from "../components/ui/SaasPrimitives";
import ThemeSlideToggle from "../components/ui/ThemeSlideToggle";
import "../styles/user-figma.css";
import "../styles/user-dashboard.css";
import "../styles/user-saas.css";
import { PageTitleProvider, usePageTitleValue } from "../context/PageTitleContext";
import { TourCartProvider, useTourCart } from "../context/TourCartContext";
import TourCartDrawer from "../components/cart/TourCartDrawer";

function TopbarCartButton() {
  const cart = useTourCart();
  const count = cart?.itemCount || 0;
  return (
    <button
      type="button"
      className="sr-pts-link inline-flex items-center gap-1.5"
      aria-label={`Mở giỏ hàng (${count} tour)`}
      onClick={() => cart?.openCart()}
    >
      <ShoppingCart size={15} strokeWidth={1.9} aria-hidden="true" />
      <span>Giỏ tour</span>
      {count > 0 && (
        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--sr-accent)] px-1 text-[10px] font-bold text-white sr-tabular">
          {count}
        </span>
      )}
    </button>
  );
}

export default function UserDashboardLayout() {
  return (
    <UserEcoProvider>
      <PageTitleProvider>
        <UserDashboardContent />
      </PageTitleProvider>
    </UserEcoProvider>
  );
}

function UserDashboardContent() {
  const { pageTitle } = usePageTitleValue() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed, toggleCollapsed, tooltip, showTooltip, hideTooltip } = useSidebarCollapse(
    "sr_user_sidebar_collapsed"
  );
  const { theme, isDark, toggleTheme } = useUserTheme();
  const [isIncidentModalOpen, setIsIncidentModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [weather, setWeather] = useState(null);
  const [hasLiveFlashSale, setHasLiveFlashSale] = useState(false);
  const [loginBubble, setLoginBubble] = useState(() => {
    try {
      if (sessionStorage.getItem("sr_login_bubble") === "1") {
        sessionStorage.removeItem("sr_login_bubble");
        return true;
      }
    } catch {
      // Ignore storage access errors
    }
    return false;
  });

  useEffect(() => {
    if (!toastMsg) return undefined;
    const timer = window.setTimeout(() => setToastMsg(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (!loginBubble) return undefined;
    const timer = window.setTimeout(() => setLoginBubble(false), 600);
    return () => window.clearTimeout(timer);
  }, [loginBubble]);

  const { user, points, updatePoints, setUser, refreshEcoData } = useUserEco();
  const userName = user?.name || user?.email?.split("@")[0] || "Eco-Explorer";
  const userInitials =
    user?.avatarText ||
    userName
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .slice(-2)
      .join("")
      .toUpperCase() ||
    "ST";
  const userAvatar = resolveMediaUrl(user?.avatarUrl || user?.avatar_url || "");
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userAvatar]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      ["/dashboard/bookings", "/dashboard/trekking", "/dashboard/flash-sale", "/dashboard/marketplace"].forEach(
        (path) => prefetchPortalRoute(path)
      );
    }, 600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    weatherService
      .getSonTraWeather()
      .then((data) => {
        if (mounted) setWeather(data);
      })
      .catch(() => {});
    flashSaleService
      .getActiveSession()
      .then((data) => {
        if (mounted) {
          setHasLiveFlashSale(Boolean(data?.has_session && data?.session_type === "live"));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const navItems = [
    { id: "home", label: "Tổng quan", icon: Compass, path: "/dashboard/home" },
    { id: "trekking", label: "Khám phá tour", icon: MapIcon, path: "/dashboard/trekking" },
    { id: "bookings", label: "Đơn đặt của tôi", icon: CalendarCheck, path: "/dashboard/bookings" },
    { id: "flash_sale", label: "Flash sale", icon: Zap, path: "/dashboard/flash-sale", dot: hasLiveFlashSale },
    { id: "vouchers", label: "Điểm và voucher", icon: Ticket, path: "/dashboard/marketplace" },
    { id: "tasks", label: "Nhiệm vụ xanh", icon: Leaf, path: "/dashboard/tasks" },
    { id: "community", label: "Cộng đồng", icon: Users, path: "/dashboard/community" },
    { id: "inbox", label: "Phòng chat chuyến đi", icon: MessageSquare, path: "/dashboard/inbox" },
    { id: "assistant", label: "Trợ lý AI", icon: Sparkles, path: "/dashboard/assistant" },
  ];

  const isItemActive = (itemPath) => {
    if (itemPath === "/dashboard/home" && location.pathname === "/dashboard") return true;
    if (itemPath === "/dashboard/tasks" && location.pathname.startsWith("/dashboard/missions")) return true;
    return location.pathname.startsWith(itemPath);
  };

  const getPageTitle = (pathname) => {
    if (pathname.startsWith("/dashboard/assistant")) return "Trợ lý AI REloop";
    if (pathname.startsWith("/dashboard/trekking")) return "Khám phá tour";
    if (pathname.startsWith("/dashboard/bookings")) return "Quản lý đơn đặt tour";
    if (pathname.startsWith("/dashboard/flash-sale")) return "Flash sale suất khởi hành";
    if (pathname.startsWith("/dashboard/inbox")) return "Phòng chat chuyến đi";
    if (pathname.startsWith("/dashboard/marketplace")) return "Điểm thưởng & Voucher";
    if (pathname.startsWith("/dashboard/tasks") || pathname.startsWith("/dashboard/missions")) {
      return "Nhiệm vụ Xanh";
    }
    if (pathname.startsWith("/dashboard/community")) return "Cộng đồng";
    if (pathname.startsWith("/dashboard/profile")) return "Hồ sơ cá nhân";
    return "Tổng quan";
  };

  const isHomePage =
    location.pathname === "/dashboard" || location.pathname.startsWith("/dashboard/home");
  const isTrekkingPage = location.pathname.startsWith("/dashboard/trekking");
  const isFlashSalePage = location.pathname.startsWith("/dashboard/flash-sale");
  const isFlushPage =
    location.pathname.startsWith("/dashboard/inbox") ||
    location.pathname.startsWith("/dashboard/assistant");
  const isProfilePage = location.pathname.startsWith("/dashboard/profile");

  const mobileTabs = [
    {
      id: "home",
      label: "Tổng quan",
      icon: Compass,
      active: isHomePage,
      onClick: () => navigate("/dashboard/home"),
    },
    {
      id: "tours",
      label: "Tour",
      icon: MapIcon,
      active: isTrekkingPage || isFlashSalePage || location.pathname.startsWith("/dashboard/bookings"),
      onClick: () => navigate("/dashboard/trekking"),
    },
    {
      id: "vouchers",
      label: "Voucher",
      icon: Ticket,
      active: location.pathname.startsWith("/dashboard/marketplace"),
      onClick: () => navigate("/dashboard/marketplace"),
    },
    {
      id: "inbox",
      label: "Phòng chat",
      icon: MessageSquare,
      active: location.pathname.startsWith("/dashboard/inbox"),
      onClick: () => navigate("/dashboard/inbox"),
    },
    {
      id: "assistant",
      label: "Trợ lý AI",
      icon: Sparkles,
      active: location.pathname.startsWith("/dashboard/assistant"),
      onClick: () => navigate("/dashboard/assistant"),
    },
  ];

  const weatherLine = weather
    ? `Sơn Trà ${weather.temperature}°C · Độ ẩm ${weather.humidity}% · Tuyến mở an toàn`
    : "Sơn Trà 26°C · Tuyến mở an toàn";

  return (
    <TourCartProvider currentUser={user}>
    <div
      className={`sr-shell sr-user-scope ${loginBubble ? "is-login-bubble" : ""}`}
      data-theme={theme}
    >
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Đóng thanh điều hướng"
          className="sr-drawer-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        aria-label="Điều hướng cổng du khách"
        className={`sr-sidebar ${sidebarOpen ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`}
      >
        <div className="sr-sidebar-top">
          <div className="sr-brand-row">
            <Link
              to="/dashboard/home"
              className="sr-brand-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sr-brand-mark overflow-hidden bg-transparent" aria-hidden="true">
                <BrandLogo className="w-full h-full object-contain" alt="" />
              </span>
              <span className="sr-brand-copy">
                <span className="sr-brand-name">Sơn Trà ReLoop</span>
                <span className="sr-brand-sub">Cổng du khách</span>
              </span>
            </Link>

            <button
              type="button"
              aria-label="Đóng menu điều hướng"
              className="sr-drawer-close"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <nav className="sr-nav-list" aria-label="Danh mục chính">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const active = isItemActive(item.path);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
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
                    navigate(item.path);
                    setSidebarOpen(false);
                  }}
                  className={`sr-nav-item ${active ? "is-selected" : ""}`}
                >
                  <IconComp size={18} strokeWidth={1.75} className="sr-nav-icon" aria-hidden="true" />
                  <span className="sr-nav-label truncate">{item.label}</span>
                  {item.dot && <span className="sr-nav-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </nav>
        </div>

        <SidebarUserMenu
          ariaLabel="Tài khoản của bạn"
          profileLabel="Hồ sơ cá nhân"
          isProfileActive={isProfilePage}
          onMouseEnter={(e) => {
            showTooltip(`${userName} · ${Number(points || 0).toLocaleString("vi-VN")} RE-Points`, e.currentTarget);
            prefetchPortalRoute("/dashboard/profile");
          }}
          onMouseLeave={hideTooltip}
          onFocus={(e) => {
            showTooltip(`${userName} · ${Number(points || 0).toLocaleString("vi-VN")} RE-Points`, e.currentTarget);
            prefetchPortalRoute("/dashboard/profile");
          }}
          onBlur={hideTooltip}
          onProfile={() => {
            navigate("/dashboard/profile");
            setSidebarOpen(false);
          }}
          onLogout={async () => {
            setSidebarOpen(false);
            try {
              await authService.logout();
            } catch {
              // Ignore logout cleanup failure and still redirect to login
            } finally {
              window.location.href = "/login";
            }
          }}
        >
          <span className="sr-avatar" aria-hidden="true">
            {userAvatar && !avatarFailed ? (
              <img src={userAvatar} alt="" onError={() => setAvatarFailed(true)} />
            ) : (
              userInitials
            )}
          </span>
          <span className="sr-user-meta flex-1">
            <span className="sr-user-name">{userName}</span>
            <span className="sr-user-pts sr-tabular">{Number(points || 0).toLocaleString("vi-VN")} RE-Points</span>
          </span>
        </SidebarUserMenu>

        <button
          type="button"
          aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Mở rộng sidebar (Ctrl+B)" : "Thu gọn sidebar (Ctrl+B)"}
          className="sr-collapse-btn"
          onClick={toggleCollapsed}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>

      <div className="sr-workspace">
        <header className="sr-topbar">
          <div className="sr-topbar-left">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              className="sr-menu-btn"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>

            <h1 className="sr-topbar-title m-0">{pageTitle || getPageTitle(location.pathname)}</h1>

            {isHomePage && (
              <span className="sr-weather-inline" role="status">
                <span className="sr-weather-dot" aria-hidden="true" />
                <span>{weatherLine}</span>
              </span>
            )}
          </div>

          <div className="sr-topbar-right">
            {(isHomePage || isTrekkingPage || isFlashSalePage) && (
              <div className="sr-search-box">
                <Search size={16} strokeWidth={1.75} aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Tìm kiếm tuyến trekking hoặc voucher"
                  placeholder="Tìm tuyến, voucher..."
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && isHomePage && globalSearch.trim()) {
                      navigate("/dashboard/trekking");
                    }
                  }}
                />
              </div>
            )}

            <ThemeSlideToggle isDark={isDark} onToggle={toggleTheme} />

            <button
              type="button"
              className="sr-pts-link sr-tabular"
              aria-label={`Điểm thưởng hiện tại: ${points} RE-Points`}
              onClick={() => navigate("/dashboard/marketplace")}
            >
              {Number(points || 0).toLocaleString("vi-VN")} RE-Points
            </button>

            <TopbarCartButton />

            <NotificationBell role="customer" />
          </div>
        </header>

        <main
          key={location.pathname}
          className={`sr-main ${isFlushPage ? "is-flush" : ""}`}
        >
          <Suspense fallback={null}>
            <Outlet
              context={{
                openSidebar: () => setSidebarOpen(true),
                openIncidentModal: () => setIsIncidentModalOpen(true),
                globalSearch,
                userPoints: points,
                updateUserPoints: updatePoints,
                currentUser: user,
                setCurrentUser: setUser,
                refreshEcoData,
              }}
            />
          </Suspense>
        </main>
      </div>

      <nav className="sr-mobile-dock" aria-label="Điều hướng nhanh trên di động">
        {mobileTabs.map((tab) => {
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={tab.active ? "page" : undefined}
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

      <IncidentReportModal
        isOpen={isIncidentModalOpen}
        onClose={() => setIsIncidentModalOpen(false)}
        onSuccess={(inc) => {
          setToastMsg(
            `Đã tiếp nhận báo cáo sự cố #${inc.id}. Cảm ơn bạn đã chung tay bảo vệ bán đảo Sơn Trà.`
          );
        }}
      />
      <UserToast message={toastMsg} tone="success" onClose={() => setToastMsg("")} />
      <TourCartDrawer onOrderSuccess={(msg) => setToastMsg(msg)} />
    </div>
    </TourCartProvider>
  );
}
