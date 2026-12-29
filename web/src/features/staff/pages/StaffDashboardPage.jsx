import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  ChevronRight,
  UserCheck,
  Scale,
  FileText,
  Zap,
  Ticket,
} from 'lucide-react';
import { api, clearAuthSession } from '../../../lib/axios';
import { useAppQuery } from '../../../lib/queryClient';
import { QUERY_TIERS, qk } from '../../../lib/queryKeys';
import { getStoredStaffPermissions, hasStaffPermission } from '../../../lib/staffPermissions';
import BrandLogo from '../../../components/BrandLogo';
import NotificationBell from '../../../components/notifications/NotificationBell';
import StationWeighInPanel from '../components/StationWeighInPanel';
import AdminIncidentsPage from '../../admin/pages/AdminIncidentsPage';
import '../../../styles/user-saas.css';
import '../../../styles/admin-saas.css';
import '../../../styles/vendor-saas.css';

const EMPTY_STAFF_STATS = {
  pending_trash_count: 0,
  pending_trash_kg: 0,
  pending_incidents_count: 0,
  processed_today_count: 0,
  points_awarded_today: 0,
};

export const StaffDashboardPage = () => {
  const navigate = useNavigate();
  const [userName, setUserName] = useState('Nhân viên BQL');

  useEffect(() => {
    setUserName(localStorage.getItem('user_name') || 'Nhân viên BQL');
  }, []);

  const userRole = (localStorage.getItem('user_role') || 'staff').toLowerCase();
  const staffPerms = userRole === 'staff' ? getStoredStaffPermissions() : null;
  const canScanWaste = hasStaffPermission(staffPerms, userRole, 'scan_waste');
  const canViewIncidents = hasStaffPermission(staffPerms, userRole, 'view_incidents');
  const canModeratePosts = staffPerms !== null && hasStaffPermission(staffPerms, userRole, 'moderate_posts');
  const canManageFlashSales = staffPerms !== null && hasStaffPermission(staffPerms, userRole, 'manage_flash_sales');
  const canManageVouchers = staffPerms !== null && hasStaffPermission(staffPerms, userRole, 'manage_vouchers');

  const isCollaboratorOnly = !canScanWaste && !canViewIncidents && (canModeratePosts || canManageFlashSales || canManageVouchers);

  const statsQuery = useAppQuery({
    queryKey: qk.staffStats(),
    queryFn: async ({ signal }) => {
      const res = await api.get('/challenging/staff/dashboard-stats/', { signal });
      if (res.data?.data && typeof res.data.data === 'object') {
        return res.data.data;
      }
      throw new Error('Invalid staff dashboard stats payload');
    },
    ...QUERY_TIERS.PORTAL,
  });

  const stats = statsQuery.data ?? EMPTY_STAFF_STATS;
  const loadingStats = statsQuery.isPending && statsQuery.data === undefined;

  const handleLogout = () => {
    void clearAuthSession();
    navigate('/bql-portal/login');
  };

  const modules = [
    canModeratePosts && {
      id: 'moderate_posts',
      icon: FileText,
      iconBg: 'bg-sky-100 text-sky-800',
      title: 'Kiểm duyệt bài viết & tin tức cộng đồng',
      description:
        'Duyệt bài viết chia sẻ hành trình của du khách, đăng thông báo cảnh báo BQL và quản lý chiến dịch cộng đồng.',
      cta: 'Mở trang kiểm duyệt nội dung',
      to: '/admin/content?tab=moderation',
    },
    canManageFlashSales && {
      id: 'manage_flash_sales',
      icon: Zap,
      iconBg: 'bg-orange-100 text-orange-800',
      title: 'Chiến dịch & Giờ vàng Flash Sale',
      description:
        'Tạo chiến dịch ưu đãi, mở phiên giờ vàng và duyệt các tour đối tác đăng ký tham gia chương trình.',
      cta: 'Mở quản lý Giờ vàng Flash Sale',
      to: '/admin/campaigns',
    },
    canManageVouchers && {
      id: 'manage_vouchers',
      icon: Ticket,
      iconBg: 'bg-violet-100 text-violet-800',
      title: 'Quản lý Voucher ưu đãi',
      description:
        'Tạo mã giảm giá, theo dõi lượt quy đổi điểm xanh và điều chỉnh trạng thái phát hành voucher.',
      cta: 'Mở danh sách Voucher',
      to: '/admin/vouchers',
    },
  ].filter(Boolean);

  return (
    <div className="min-h-[100dvh] min-w-0 bg-[var(--sr-bg-page)] text-[var(--sr-text-primary)] flex flex-col font-sans overflow-x-clip">
      <header className="sticky top-0 z-30 bg-[var(--sr-bg-surface)]/95 backdrop-blur-md border-b border-[var(--sr-border)] px-4 sm:px-8 py-3.5 relative">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo className="w-9 h-9 md:w-10 md:h-10 shrink-0" alt="Logo Sơn Trà REloop" />
            <div className="min-w-0">
              <h1 className="font-semibold text-base sm:text-lg tracking-tight text-black leading-tight m-0 truncate">
                {isCollaboratorOnly
                  ? 'Cổng cộng tác viên — Sơn Trà REloop'
                  : 'Cổng nhân viên — bán đảo Sơn Trà'}
              </h1>
              <p className="text-xs text-black/60 m-0 mt-0.5 truncate">
                {isCollaboratorOnly
                  ? 'Phân hệ cộng tác viên nội dung & vận hành giờ vàng'
                  : 'Phân hệ nhân viên BQL thực địa & trạm tuần tra'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <NotificationBell role="staff" />
            <div className="text-right hidden sm:block">
              <p className="font-semibold text-sm text-[#191C1A] m-0 leading-tight">
                {userName}
              </p>
              <span className="sr-badge sr-badge-moss mt-0.5">
                {isCollaboratorOnly ? 'Vai trò: cộng tác viên BQL' : 'Vai trò: nhân viên BQL'}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="flex h-10 items-center gap-1.5 px-4 bg-white hover:bg-red-50 text-[#26352E] hover:text-red-700 text-sm font-semibold rounded-full border border-black/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356B55]/40"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
        <div className="sr-topbar-accent-bar" aria-hidden="true" />
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 flex flex-col gap-5">
        <section className="bg-[var(--sr-bg-surface)] rounded-2xl px-6 py-5 border-0 shadow-[var(--sr-card-shadow)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="sr-badge sr-badge-moss mb-2">
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isCollaboratorOnly
                  ? 'Tổ truyền thông & vận hành nội dung'
                  : 'Đội tuần tra & tiếp nhận thực địa'}
              </span>
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--sr-text-primary)] m-0 tracking-tight">
              {isCollaboratorOnly
                ? `Bàn làm việc cộng tác viên — ${userName}`
                : `Trạm công tác nhân viên — ${userName}`}
            </h2>
            <p className="text-[var(--sr-text-secondary)] text-sm m-0 mt-1">
              {isCollaboratorOnly
                ? 'Kiểm duyệt bài đăng cộng đồng, đăng tin tức và vận hành các phiên Giờ vàng Flash Sale theo phân quyền được cấp.'
                : 'Chọn tour, chọn du khách, cân số kg rác thực tế và xác nhận hoàn thành nhiệm vụ ngay tại đây.'}
            </p>
          </div>

          <span className="sr-slot-pill shrink-0">
            <span className="sr-slot-dot" aria-hidden="true" />
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đang trực ca</span>
          </span>
        </section>

        {(canScanWaste || canViewIncidents) && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Tổng quan ca trực">
            {canScanWaste && (
              <div className="sr-home-card !p-5 flex flex-col gap-2.5">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--sr-text-secondary)]">Rác Eco-Trash chờ duyệt</span>
                  <span className="sr-home-icon-box" aria-hidden="true">
                    <Scale className="w-4 h-4" />
                  </span>
                </div>
                <p className="text-2xl font-bold text-[var(--sr-text-primary)] m-0 sr-tabular">
                  {loadingStats ? '...' : `${stats.pending_trash_count} lượt nộp`}
                </p>
                <span className="text-xs text-[var(--sr-accent-ink)] font-medium">
                  {loadingStats ? 'Đang tải...' : `Tổng khai báo ${stats.pending_trash_kg} kg rác`}
                </span>
              </div>
            )}

            {canViewIncidents && (
              <div className="sr-home-card !p-5 flex flex-col gap-2.5">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--sr-text-secondary)]">Báo cáo sự cố chưa xử lý</span>
                  <span className="sr-home-icon-box !bg-amber-50 !text-amber-700" aria-hidden="true">
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                </div>
                <p className="text-2xl font-bold text-[var(--sr-text-primary)] m-0 sr-tabular">
                  {loadingStats ? '...' : `${stats.pending_incidents_count} sự cố`}
                </p>
                <span className="text-xs text-amber-700 font-medium">
                  Sự cố BQL điều phối cho bạn
                </span>
              </div>
            )}

            <div className="sr-home-card !p-5 flex flex-col gap-2.5">
              <div className="flex justify-between items-center gap-2">
                <span className="text-xs font-semibold text-[var(--sr-text-secondary)]">Đã xử lý hôm nay</span>
                <span className="sr-home-icon-box" aria-hidden="true">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <p className="text-2xl font-bold text-[var(--sr-text-primary)] m-0 sr-tabular">
                {loadingStats ? '...' : `${stats.processed_today_count} hồ sơ`}
              </p>
              <span className="text-xs text-[var(--sr-accent-ink)] font-medium">
                {loadingStats ? 'Đang tải...' : `Đã cộng +${Number(stats.points_awarded_today || 0).toLocaleString('vi-VN')} Green Points`}
              </span>
            </div>
          </section>
        )}

        {canScanWaste && (
          <StationWeighInPanel
            onAfterWeighIn={() => void statsQuery.refetch()}
            onAfterReview={() => void statsQuery.refetch()}
          />
        )}

        {canViewIncidents && (
          <section
            className="bg-[var(--sr-bg-surface)] rounded-2xl p-5 sm:p-6 border-0 shadow-[var(--sr-card-shadow)] flex flex-col gap-4"
            aria-label="Tiếp nhận và xử lý sự cố thực địa"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--sr-border)]">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--sr-accent-ink)] m-0">
                  Nghiệp vụ bổ sung
                </p>
                <h3 className="font-bold text-lg text-[var(--sr-text-primary)] m-0 mt-0.5">
                  Tiếp nhận & xử lý sự cố thực địa
                </h3>
                <p className="text-xs text-[var(--sr-text-secondary)] m-0 mt-1">
                  Chỉ hiển thị các vấn đề thực địa được BQL điều phối cho bạn để tiếp nhận và cập nhật kết quả xử lý.
                </p>
              </div>
            </div>
            <AdminIncidentsPage embedded staffMode onUpdated={() => void statsQuery.refetch()} />
          </section>
        )}

        {modules.length > 0 && (
          <>
            <h3 className="text-lg font-bold text-[var(--sr-text-primary)] mt-1">
              {isCollaboratorOnly ? 'Nghiệp vụ cộng tác viên được cấp' : 'Chức năng mở rộng'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {modules.map(({ id, icon: Icon, iconBg, title, description, cta, to }) => (
                <div
                  key={id}
                  className="bg-[var(--sr-bg-surface)] rounded-2xl p-6 border-0 shadow-[var(--sr-card-shadow)] hover:shadow-[var(--sr-card-shadow-hover)] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className={`w-12 h-12 ${iconBg} rounded-xl flex items-center justify-center mb-4`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-lg text-[var(--sr-text-primary)]">{title}</h4>
                    <p className="text-sm text-[var(--sr-text-secondary)] mt-2 leading-relaxed">{description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(to)}
                    className="mt-6 flex items-center justify-between text-sm font-bold text-white bg-[var(--sr-accent)] hover:bg-[var(--sr-accent-hover)] px-5 py-3 rounded-xl transition-colors cursor-pointer"
                  >
                    <span>{cta}</span>
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default StaffDashboardPage;
