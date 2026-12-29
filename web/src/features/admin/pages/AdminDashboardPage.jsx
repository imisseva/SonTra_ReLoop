import React, { useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronRight,
  Compass,
  CircleDollarSign,
  FileText,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { api } from "../../../lib/axios";
import { useAppQuery } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { getStoredStaffPermissions, hasStaffPermission } from "../../../lib/staffPermissions";
import flashSaleService from "../../../services/flashSaleService";
import rewardService from "../../../services/rewardService";
import { vendorApplicationService } from "../../../services/vendorApplicationService";
import { AdminPageHeader, AdminPageShell } from "../components/AdminPageShell";

const EMPTY_QUEUE_COUNTS = {
  pendingVendors: 0,
  approvedVendors: 0,
  pendingTours: 0,
  publishedTours: 0,
  pendingMissions: 0,
};

const PERIOD_OPTIONS = [
  ["7d", "7 ngày"],
  ["30d", "30 ngày"],
  ["3m", "3 tháng"],
  ["12m", "12 tháng"],
];

export const AdminDashboardPage = () => {
  const navigate = useNavigate();
  const { globalSearch = "" } = useOutletContext() || {};
  const userRole = (localStorage.getItem("user_role") || "").toLowerCase();
  const isSystemAdmin = userRole === "system_admin";
  const staffPerms = userRole === "staff" ? getStoredStaffPermissions() : null;
  const hasReportOverview = isSystemAdmin || hasStaffPermission(staffPerms, userRole, "view_reports");
  const isCollaboratorView = userRole === "staff" && !hasReportOverview;
  const canModeratePosts = hasStaffPermission(staffPerms, userRole, "moderate_posts");
  const canManageFlashSales = hasStaffPermission(staffPerms, userRole, "manage_flash_sales");
  const canManageVouchers = hasStaffPermission(staffPerms, userRole, "manage_vouchers");
  const canViewIncidents = hasStaffPermission(staffPerms, userRole, "view_incidents");

  const [period, setPeriod] = useState("3m");

  const dashboardQuery = useAppQuery({
    queryKey: qk.adminDashboard(period),
    enabled: !isCollaboratorView,
    queryFn: async () => {
      const [metricsRes, fundRes, incidentsRes, vendorStatsRes, tourQueueRes, missionQueueRes] =
        await Promise.allSettled([
          api.get("/gamification/admin/esg-metrics/", { params: { period } }),
          api.get("/payments/conservation-funds/"),
          api.get("/cms-chatbot/incidents/admin/"),
          vendorApplicationService.getStats(),
          api.get("/tours/admin/review-queue/", { params: { page_size: 1 } }),
          api.get("/challenging/missions/review-queue/"),
        ]);

      const nextMetrics =
        metricsRes.status === "fulfilled" && metricsRes.value.data?.status === "success"
          ? metricsRes.value.data.data
          : null;
      const nextFundData =
        fundRes.status === "fulfilled" &&
        fundRes.value.data &&
        Array.isArray(fundRes.value.data.allocations)
          ? fundRes.value.data
          : null;
      const incidentsOk =
        incidentsRes.status === "fulfilled" && Array.isArray(incidentsRes.value.data?.results);
      const vendorStatsOk =
        vendorStatsRes.status === "fulfilled" &&
        vendorStatsRes.value &&
        typeof vendorStatsRes.value === "object";
      const tourQueueOk =
        tourQueueRes.status === "fulfilled" &&
        tourQueueRes.value.data?.metrics &&
        typeof tourQueueRes.value.data.metrics === "object";
      const missionQueueOk =
        missionQueueRes.status === "fulfilled" &&
        (typeof missionQueueRes.value.data?.count === "number" ||
          Array.isArray(missionQueueRes.value.data?.results));

      if (
        !nextMetrics &&
        !nextFundData &&
        !incidentsOk &&
        !vendorStatsOk &&
        !tourQueueOk &&
        !missionQueueOk
      ) {
        throw new Error("Không thể tải dữ liệu tổng quan BQL.");
      }

      return {
        metrics: nextMetrics,
        fundData: nextFundData,
        incidents: incidentsOk ? incidentsRes.value.data.results : [],
        queueCounts: {
          pendingVendors: vendorStatsOk ? Number(vendorStatsRes.value?.pending || 0) : 0,
          approvedVendors: vendorStatsOk
            ? Number(vendorStatsRes.value?.approved || vendorStatsRes.value?.active || 0)
            : 0,
          pendingTours: tourQueueOk
            ? Number(tourQueueRes.value.data?.metrics?.pending_approval || 0)
            : 0,
          publishedTours: tourQueueOk
            ? Number(tourQueueRes.value.data?.metrics?.published || 0)
            : 0,
          pendingMissions: missionQueueOk
            ? Number(
                missionQueueRes.value.data?.count ??
                  missionQueueRes.value.data?.results?.length ??
                  0
              )
            : 0,
        },
      };
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  const collabPermKey = Array.isArray(staffPerms) ? staffPerms.join(",") : "all";
  const collabQuery = useAppQuery({
    queryKey: qk.adminDashboard(`collab:${collabPermKey}`),
    enabled: isCollaboratorView,
    queryFn: async () => {
      const [postsRes, campaignsRes, vouchersRes, incidentsRes] = await Promise.allSettled([
        canModeratePosts
          ? api.get("/cms-chatbot/community/admin/posts/", { params: { status: "all" } })
          : Promise.resolve({ data: null }),
        canManageFlashSales
          ? flashSaleService.getAdminCampaigns()
          : Promise.resolve(null),
        canManageVouchers
          ? rewardService.fetchAdminVouchers("")
          : Promise.resolve([]),
        canViewIncidents
          ? api.get("/cms-chatbot/incidents/admin/", { params: { summary_only: 1 } })
          : Promise.resolve({ data: null }),
      ]);

      const anySuccess =
        (canModeratePosts && postsRes.status === "fulfilled") ||
        (canManageFlashSales && campaignsRes.status === "fulfilled") ||
        (canManageVouchers && vouchersRes.status === "fulfilled") ||
        (canViewIncidents && incidentsRes.status === "fulfilled");

      if (!anySuccess && (canModeratePosts || canManageFlashSales || canManageVouchers || canViewIncidents)) {
        throw new Error("Không thể tải dữ liệu tổng quan cộng tác viên.");
      }

      const posts =
        postsRes.status === "fulfilled" && Array.isArray(postsRes.value.data?.data)
          ? postsRes.value.data.data
          : [];
      const campaignsData = campaignsRes.status === "fulfilled" ? campaignsRes.value : null;
      const vouchers =
        vouchersRes.status === "fulfilled" && Array.isArray(vouchersRes.value)
          ? vouchersRes.value
          : [];
      const openIncidentsCount =
        incidentsRes.status === "fulfilled" && incidentsRes.value.data
          ? Number(incidentsRes.value.data.pending_count ?? 0)
          : 0;

      return {
        posts,
        campaignsData,
        vouchers,
        openIncidentsCount,
      };
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  const isDashboardError = dashboardQuery.isError && dashboardQuery.data === undefined;
  const dashboardData = isDashboardError ? null : dashboardQuery.data;
  const metrics = dashboardData?.metrics ?? null;
  const fundData = dashboardData?.fundData ?? null;
  const incidents = useMemo(() => dashboardData?.incidents ?? [], [dashboardData?.incidents]);
  const queueCounts = dashboardData?.queueCounts ?? EMPTY_QUEUE_COUNTS;
  const loading = dashboardQuery.isPending && dashboardQuery.data === undefined;
  const isFetching = dashboardQuery.isFetching;

  const staffCount = Number(metrics?.total_active_staffs ?? 0);
  const certifiedVendors = Number(metrics?.certified_vendors_count ?? 0);

  const fundFormatted =
    fundData?.total_fund_accumulated_formatted ||
    metrics?.total_conservation_fund_formatted ||
    "0 đ";
  const disbursedFormatted = fundData?.total_disbursed_formatted || "0 đ";
  const remainingFormatted = fundData?.remaining_fund_formatted || "0 đ";

  const allocations = Array.isArray(fundData?.allocations) ? fundData.allocations : [];
  const fundTotal = Number(fundData?.total_fund_accumulated || metrics?.total_conservation_fund || 0);
  const fundDisbursed = Number(fundData?.total_disbursed || 0);
  const allocationRate = fundTotal > 0 ? Math.min(100, Math.round((fundDisbursed / fundTotal) * 100)) : 0;
  const allocationMax = Math.max(...allocations.map((item) => Number(item.allocated_amount || 0)), 1);

  const pendingIncidents = incidents.filter(
    (inc) => inc.status === "pending" || inc.status === "open"
  );
  const openIncidents = pendingIncidents.length;

  const filteredIncidents = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const list = q
      ? incidents.filter(
          (row) =>
            (row.incident_type || "").toLowerCase().includes(q) ||
            (row.title || "").toLowerCase().includes(q) ||
            (row.location_name || "").toLowerCase().includes(q) ||
            (row.description || "").toLowerCase().includes(q)
        )
      : incidents;
    return list.slice(0, 5);
  }, [incidents, globalSearch]);

  const kpiCards = [
    {
      label: "Đối tác được duyệt",
      value: queueCounts.approvedVendors,
      unit: "đơn vị",
      hint: queueCounts.pendingVendors > 0 ? `${queueCounts.pendingVendors} chờ duyệt` : "Không tồn đọng",
      tone: queueCounts.pendingVendors > 0 ? "is-low" : "",
      icon: Building2,
      to: "/admin/vendors",
    },
    {
      label: "Tour đã xuất bản",
      value: queueCounts.publishedTours,
      unit: "tuyến",
      hint: queueCounts.pendingTours > 0 ? `${queueCounts.pendingTours} chờ duyệt` : "Không tồn đọng",
      tone: queueCounts.pendingTours > 0 ? "is-low" : "",
      icon: Compass,
      to: "/admin/tours",
    },
    {
      label: "Nhiệm vụ xanh chờ duyệt",
      value: queueCounts.pendingMissions,
      unit: "minh chứng",
      hint: queueCounts.pendingMissions > 0 ? "Chờ cộng điểm" : "Hàng đợi trống",
      tone: queueCounts.pendingMissions > 0 ? "is-low" : "",
      icon: ShieldCheck,
      to: "/admin/missions/review",
    },
    {
      label: "Sự cố thực địa mở",
      value: openIncidents,
      unit: "báo cáo",
      hint: openIncidents > 0 ? "Cần điều phối" : "Tuyến an toàn",
      tone: openIncidents > 0 ? "is-low" : "",
      icon: AlertTriangle,
      to: "/admin/content?tab=incidents",
    },
  ];

  const quickActions = [
    {
      title: "Kiểm duyệt hồ sơ đối tác",
      desc:
        queueCounts.pendingVendors > 0
          ? `${queueCounts.pendingVendors} hồ sơ đang chờ thẩm định pháp lý`
          : "Theo dõi danh sách đơn vị lữ hành được cấp phép",
      cta: "Kiểm duyệt",
      icon: Building2,
      to: "/admin/vendors",
    },
    {
      title: "Duyệt & xuất bản tour mới",
      desc:
        queueCounts.pendingTours > 0
          ? `${queueCounts.pendingTours} tuyến tour mới cần rà soát lịch trình`
          : "Kiểm tra tuyến đường GPS và sức chứa sinh thái",
      cta: "Xem tour",
      icon: Compass,
      to: "/admin/tours",
    },
    {
      title: "Duyệt minh chứng nhiệm vụ xanh",
      desc: "Xác nhận ảnh thực địa trước khi cộng điểm RE-Points",
      cta: "Duyệt ngay",
      icon: ShieldCheck,
      to: "/admin/missions/review",
    },
    isSystemAdmin
      ? {
          title: "Đối soát & Payout đối tác",
          desc: "Rà soát sổ cái doanh thu và trích 10% quỹ bảo tồn",
          cta: "Mở sổ cái",
          icon: Wallet,
          to: "/admin/payouts",
        }
      : {
          title: "Quỹ bảo tồn & giải ngân",
          desc: "Xem các đợt phân bổ dự án trồng rừng và cứu hộ",
          cta: "Xem quỹ",
          icon: Wallet,
          to: "/admin/fund-allocation",
        },
  ];

  if (isCollaboratorView) {
    const collabError = collabQuery.isError && collabQuery.data === undefined;
    const collabData = collabError ? null : collabQuery.data;
    const collabLoading = collabQuery.isPending && collabQuery.data === undefined;
    const collabFetching = collabQuery.isFetching;

    const posts = Array.isArray(collabData?.posts) ? collabData.posts : [];
    const pendingPosts = posts.filter((post) => post.status === "pending");
    const approvedPosts = posts.filter((post) => post.status === "approved");
    const campaigns = Array.isArray(collabData?.campaignsData?.campaigns)
      ? collabData.campaignsData.campaigns
      : [];
    const campaignMetrics = collabData?.campaignsData?.metrics || {};
    const activeSessionsCount = Number(campaignMetrics.active_sessions ?? 0);
    const pendingFlashItemsCount = Number(
      campaignMetrics.pending_items_count ??
        collabData?.campaignsData?.pending_items?.length ??
        0
    );
    const vouchers = Array.isArray(collabData?.vouchers) ? collabData.vouchers : [];
    const activeVouchersCount = vouchers.filter((v) =>
      v.runtime_status ? v.runtime_status === "active" : v.is_active !== false
    ).length;
    const openIncidentsCount = Number(collabData?.openIncidentsCount ?? 0);

    const collabKpiCards = [
      ...(canModeratePosts
        ? [
            {
              label: "Bài viết chờ duyệt",
              value: pendingPosts.length,
              unit: "bài viết",
              hint: pendingPosts.length > 0 ? "Chờ kiểm duyệt" : "Hàng đợi trống",
              tone: pendingPosts.length > 0 ? "is-low" : "",
              icon: FileText,
              to: "/admin/content?tab=moderation",
            },
            {
              label: "Bài viết đã duyệt",
              value: approvedPosts.length,
              unit: "bài viết",
              hint: `Tổng ${posts.length} bài cộng đồng`,
              tone: "",
              icon: CheckCircle2,
              to: "/admin/content",
            },
          ]
        : []),
      ...(canManageFlashSales
        ? [
            {
              label: "Chiến dịch & Giờ vàng",
              value: campaigns.length,
              unit: "chiến dịch",
              hint:
                pendingFlashItemsCount > 0
                  ? `${pendingFlashItemsCount} tour chờ duyệt`
                  : `${activeSessionsCount} phiên đang mở`,
              tone: pendingFlashItemsCount > 0 ? "is-low" : "",
              icon: Zap,
              to: "/admin/campaigns",
            },
          ]
        : []),
      ...(canManageVouchers
        ? [
            {
              label: "Voucher ưu đãi",
              value: activeVouchersCount,
              unit: "mã hiệu lực",
              hint: `Tổng ${vouchers.length} voucher`,
              tone: "",
              icon: Ticket,
              to: "/admin/vouchers",
            },
          ]
        : []),
      ...(canViewIncidents
        ? [
            {
              label: "Sự cố thực địa mở",
              value: openIncidentsCount,
              unit: "báo cáo",
              hint: openIncidentsCount > 0 ? "Cần điều phối" : "Tuyến an toàn",
              tone: openIncidentsCount > 0 ? "is-low" : "",
              icon: AlertTriangle,
              to: "/admin/content?tab=incidents",
            },
          ]
        : []),
    ];

    const collabQuickActions = [
      ...(canModeratePosts
        ? [
            {
              title: "Duyệt bài viết cộng đồng",
              desc:
                pendingPosts.length > 0
                  ? `${pendingPosts.length} bài viết mới từ du khách đang chờ kiểm duyệt`
                  : "Theo dõi và giữ sạch nội dung bảng tin Sơn Trà",
              cta: "Kiểm duyệt",
              icon: FileText,
              to: "/admin/content?tab=moderation",
            },
            {
              title: "Đăng tin tức & sự kiện BQL",
              desc: "Soạn bản tin cảnh báo, truyền thông hoặc sự kiện bảo tồn",
              cta: "Mở bảng tin",
              icon: Megaphone,
              to: "/admin/content?tab=alerts",
            },
          ]
        : []),
      ...(canManageFlashSales
        ? [
            {
              title: "Chiến dịch & Giờ vàng Flash Sale",
              desc:
                pendingFlashItemsCount > 0
                  ? `${pendingFlashItemsCount} tour đăng ký khung giờ vàng đang chờ duyệt`
                  : "Tạo chiến dịch, mở khung giờ vàng và duyệt slot đối tác",
              cta: "Điều phối",
              icon: Zap,
              to: "/admin/campaigns",
            },
          ]
        : []),
      ...(canManageVouchers
        ? [
            {
              title: "Quản lý Voucher ưu đãi",
              desc: "Thiết lập mã đổi điểm xanh, quà tặng và ưu đãi du khách",
              cta: "Mở voucher",
              icon: Ticket,
              to: "/admin/vouchers",
            },
          ]
        : []),
    ];

    const searchKeyword = globalSearch.trim().toLowerCase();
    const postRows = (pendingPosts.length > 0 ? pendingPosts : posts)
      .filter((row) =>
        !searchKeyword
          ? true
          : (row.title || "").toLowerCase().includes(searchKeyword) ||
            (row.content || "").toLowerCase().includes(searchKeyword) ||
            (row.author_name || "").toLowerCase().includes(searchKeyword)
      )
      .slice(0, 5);

    const collabKpiGridCols =
      collabKpiCards.length >= 4
        ? "lg:grid-cols-4"
        : collabKpiCards.length === 3
          ? "lg:grid-cols-3"
          : "lg:grid-cols-2";

    return (
      <AdminPageShell>
        <AdminPageHeader
          title="Tổng quan Cộng tác viên"
          subtitle="Không gian điều phối nội dung cộng đồng, chiến dịch Giờ vàng và ưu đãi Voucher"
          actions={
            <button
              type="button"
              onClick={() => void collabQuery.refetch()}
              disabled={collabFetching}
              className="sr-btn sr-btn-sm sr-btn-primary"
            >
              <RefreshCw size={14} className={collabFetching ? "animate-spin" : ""} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          }
        />

        {collabError && (
          <div role="alert" className="sr-callout sr-callout-urgent justify-between">
            <span>Không tải được dữ liệu tổng quan cộng tác viên. Vui lòng thử lại.</span>
            <button
              type="button"
              onClick={() => void collabQuery.refetch()}
              className="sr-btn sr-btn-sm sr-btn-secondary"
            >
              Thử lại
            </button>
          </div>
        )}

        <section
          className={`sr-admin-kpi-section grid grid-cols-1 sm:grid-cols-2 ${collabKpiGridCols} gap-4`}
          aria-label="Chỉ số công việc cộng tác viên"
        >
          {collabKpiCards.map((card) => {
            const IconComp = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => navigate(card.to)}
                className="sr-home-card !p-4 text-left flex flex-col gap-3 cursor-pointer hover:border-[var(--sr-sage)] transition-colors"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs font-semibold text-[var(--sr-text-secondary)]">
                    {card.label}
                  </span>
                  <span className="sr-home-icon-box" aria-hidden="true">
                    <IconComp size={16} strokeWidth={1.75} />
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 w-full">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-[var(--sr-text-primary)] sr-tabular leading-none">
                      {card.value}
                    </span>
                    <span className="text-xs text-[var(--sr-text-muted)]">{card.unit}</span>
                  </div>
                  <span className={`sr-slot-pill ${card.tone}`}>
                    <span className="sr-slot-dot" aria-hidden="true" />
                    <span>{card.hint}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        <section className="sr-home-bottom-grid sr-admin-activity-section" aria-label="Công việc cộng tác viên">
          <div className="flex flex-col gap-3 min-w-0">
            <div className="sr-home-section-head">
              <h2 className="sr-h2">
                {canModeratePosts ? "Bài viết cộng đồng gần đây" : "Chiến dịch & Giờ vàng"}
              </h2>
              <button
                type="button"
                className="sr-btn sr-btn-ghost sr-btn-sm"
                onClick={() =>
                  navigate(canModeratePosts ? "/admin/content?tab=moderation" : "/admin/campaigns")
                }
              >
                <span>{canModeratePosts ? "Mở kiểm duyệt" : "Quản lý Giờ vàng"}</span>
                <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="sr-home-departures-card">
              <div className="sr-table-wrap">
                {canModeratePosts ? (
                  <table className="sr-home-table">
                    <caption className="sr-only">
                      Danh sách bài viết cộng đồng cần kiểm duyệt hoặc mới cập nhật
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Bài viết</th>
                        <th scope="col" className="sr-hide-mobile">Tác giả</th>
                        <th scope="col">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {collabLoading && postRows.length === 0 ? (
                        [0, 1, 2].map((idx) => (
                          <tr key={`collab-skel-${idx}`} aria-busy="true">
                            <td><div className="h-4 w-48 rounded bg-stone-200/70 animate-pulse" /></td>
                            <td className="sr-hide-mobile"><div className="h-4 w-24 rounded bg-stone-200/70 animate-pulse" /></td>
                            <td><div className="h-5 w-20 rounded-full bg-stone-200/70 animate-pulse" /></td>
                          </tr>
                        ))
                      ) : postRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="text-center py-6 text-[var(--sr-text-muted)]">
                            {searchKeyword
                              ? "Không tìm thấy bài viết phù hợp với từ khóa."
                              : "Chưa có bài viết cộng đồng nào trong hàng đợi."}
                          </td>
                        </tr>
                      ) : (
                        postRows.map((row) => {
                          const isPending = row.status === "pending";
                          return (
                            <tr
                              key={row.id}
                              onClick={() => navigate("/admin/content?tab=moderation")}
                              className="cursor-pointer"
                            >
                              <td>
                                <div className="font-semibold text-[var(--sr-text-primary)] leading-snug">
                                  {row.title || row.content?.slice(0, 72) || "Bài viết cộng đồng"}
                                </div>
                              </td>
                              <td className="sr-hide-mobile text-[var(--sr-text-secondary)]">
                                {row.author_name || "Du khách"}
                              </td>
                              <td>
                                <span className={`sr-slot-pill ${isPending ? "is-low" : ""}`}>
                                  <span className="sr-slot-dot" aria-hidden="true" />
                                  <span>{isPending ? "Chờ duyệt" : "Đã duyệt"}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-6 text-sm text-[var(--sr-text-muted)]">
                    Bấm vào các thẻ chỉ số hoặc tác vụ nhanh bên cạnh để mở khu vực làm việc được cấp quyền.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 min-w-0">
            <div className="sr-home-section-head">
              <h2 className="sr-h2">Tác vụ nhanh Cộng tác viên</h2>
            </div>

            <div className="sr-home-quick-card">
              {collabQuickActions.map((action) => {
                const IconComp = action.icon;
                return (
                  <button
                    key={action.title}
                    type="button"
                    className="sr-home-quick-row"
                    onClick={() => navigate(action.to)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="sr-home-icon-box" aria-hidden="true">
                        <IconComp size={18} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--sr-text-primary)]">
                          {action.title}
                        </div>
                        <div className="text-xs text-[var(--sr-text-muted)] mt-0.5 leading-snug">
                          {action.desc}
                        </div>
                      </div>
                    </div>
                    <span className="sr-home-quick-cta">
                      <span>{action.cta}</span>
                      <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Tổng quan Sơn Trà"
        subtitle="Theo dõi quỹ bảo tồn 10% và các đầu việc cần xử lý"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="sr-segment-group" role="group" aria-label="Khoảng thời gian">
              {PERIOD_OPTIONS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={period === id}
                  onClick={() => setPeriod(id)}
                  className={`sr-segment-btn ${period === id ? "is-selected" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void dashboardQuery.refetch()}
              disabled={isFetching}
              className="sr-btn sr-btn-sm sr-btn-primary"
            >
              <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          </div>
        }
      />

      {isDashboardError && (
        <div role="alert" className="sr-callout sr-callout-urgent justify-between">
          <span>Không tải được dữ liệu tổng quan BQL. Vui lòng thử lại.</span>
          <button
            type="button"
            onClick={() => void dashboardQuery.refetch()}
            className="sr-btn sr-btn-sm sr-btn-secondary"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Khu vực 1: Tóm tắt quỹ bảo tồn, không lặp lại số liệu ở nơi khác */}
      <section className="sr-admin-fund-hero" aria-label="Tổng quan quỹ bảo tồn">
        <div className="sr-admin-fund-heading">
          <div>
            <span className="sr-badge sr-badge-moss"><span className="sr-badge-dot" /> Quỹ bảo tồn 10% · BQL Sơn Trà</span>
            <h2>Tổng quan nguồn lực bảo tồn</h2>
          </div>
          <span className="sr-slot-pill sr-tabular"><Users size={13} aria-hidden="true" /> {certifiedVendors} đối tác chứng nhận</span>
        </div>
        <div className="sr-admin-fund-kpis">
          <div><span>Tổng quỹ tích lũy</span><strong>{fundFormatted}</strong></div>
          <div><span>Đã giải ngân</span><strong>{disbursedFormatted}</strong></div>
          <div><span>Số dư khả dụng</span><strong>{remainingFormatted}</strong></div>
          <div className="sr-admin-fund-progress">
            <div><span>Tỷ lệ giải ngân</span><b>{allocationRate}%</b></div>
            <div className="sr-admin-progress" aria-label={`Đã giải ngân ${allocationRate}%`}><span style={{ width: `${allocationRate}%` }} /></div>
          </div>
        </div>
        <div className="sr-admin-fund-footer">
          <span><Users size={14} /> {staffCount} cán bộ trực <em>·</em> {allocations.length} đợt phân bổ</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="sr-btn sr-btn-secondary sr-btn-sm" onClick={() => navigate("/admin/reports")}>Báo cáo & Thống kê</button>
            <button type="button" className="sr-btn sr-btn-primary sr-btn-sm" onClick={() => navigate("/admin/fund-allocation")}>Quỹ bảo tồn <ArrowRight size={14} /></button>
          </div>
        </div>
      </section>

      <section className="sr-admin-insight-grid" aria-label="Phân tích quỹ bảo tồn">
        <article className="sr-admin-panel sr-admin-fund-summary">
          <div className="sr-admin-panel-head">
            <div>
              <p className="sr-admin-eyebrow">Tài chính bảo tồn</p>
              <h2 className="sr-admin-panel-title">Sức khỏe quỹ</h2>
            </div>
            <CircleDollarSign size={20} aria-hidden="true" />
          </div>
          <div className="sr-admin-health-state">
            <span className="sr-admin-health-dot" aria-hidden="true" />
            <div><strong>Đang vận hành ổn định</strong><span>Quỹ được theo dõi theo các đợt giải ngân đã ghi nhận</span></div>
          </div>
          <div className="sr-admin-health-meta">
            <div><span>Đợt phân bổ</span><strong>{allocations.length}</strong></div>
            <div><span>Cán bộ trực</span><strong>{staffCount}</strong></div>
            <div><span>Cập nhật gần nhất</span><strong>{metrics?.last_updated || "—"}</strong></div>
          </div>
        </article>

        <article className="sr-admin-panel">
          <div className="sr-admin-panel-head">
            <div>
              <p className="sr-admin-eyebrow">Theo dữ liệu đã giải ngân</p>
              <h2 className="sr-admin-panel-title">Phân bổ gần nhất</h2>
            </div>
            <BarChart3 size={20} aria-hidden="true" />
          </div>
          {loading && allocations.length === 0 ? (
            <div className="sr-admin-empty">Đang tải dữ liệu phân bổ...</div>
          ) : allocations.length === 0 ? (
            <div className="sr-admin-empty">Chưa có lịch sử giải ngân để phân tích.</div>
          ) : (
            <div className="sr-admin-bars">
              {allocations.slice(0, 5).map((item) => (
                <button key={item.id} type="button" className="sr-admin-bar-row" onClick={() => navigate("/admin/fund-allocation")}>
                  <span className="sr-admin-bar-label" title={`${item.beneficiary_name || "Đơn vị nhận"} · ${item.project_name || ""}`}>
                    {item.beneficiary_name || item.project_name || "Đơn vị nhận phân bổ"}
                  </span>
                  <span className="sr-admin-bar-track"><span style={{ width: `${Math.max(8, Math.round((Number(item.allocated_amount || 0) / allocationMax) * 100))}%` }} /></span>
                  <strong>{item.allocated_amount_formatted}</strong>
                </button>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Khu vực 2: Hàng 4 thẻ chỉ số nghiệp vụ gọn */}
      <section
        className="sr-admin-kpi-section grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        aria-label="Chỉ số hàng đợi nghiệp vụ"
      >
        {kpiCards.map((card) => {
          const IconComp = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => navigate(card.to)}
              className="sr-home-card !p-4 text-left flex flex-col gap-3 cursor-pointer hover:border-[var(--sr-sage)] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs font-semibold text-[var(--sr-text-secondary)]">
                  {card.label}
                </span>
                <span className="sr-home-icon-box" aria-hidden="true">
                  <IconComp size={16} strokeWidth={1.75} />
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 w-full">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-[var(--sr-text-primary)] sr-tabular leading-none">
                    {card.value}
                  </span>
                  <span className="text-xs text-[var(--sr-text-muted)]">{card.unit}</span>
                </div>
                  <span className={`sr-slot-pill ${card.tone}`}>
                  <span className="sr-slot-dot" aria-hidden="true" />
                  <span>{card.hint}</span>
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Khu vực 3: Sự cố mới nhất & tác vụ nhanh */}
      <section className="sr-home-bottom-grid sr-admin-activity-section" aria-label="Sự cố mới nhất và tác vụ nhanh">
        <div className="flex flex-col gap-3 min-w-0">
          <div className="sr-home-section-head">
            <h2 className="sr-h2">Sự cố mới nhất</h2>
            <button
              type="button"
              className="sr-btn sr-btn-ghost sr-btn-sm"
              onClick={() => navigate("/admin/content?tab=incidents")}
            >
              <span>Tất cả sự cố</span>
              <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="sr-home-departures-card">
            <div className="sr-table-wrap">
              <table className="sr-home-table">
                <caption className="sr-only">
                  Danh sách sự cố thực địa mới nhất tại Sơn Trà
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Hoạt động ghi nhận</th>
                    <th scope="col" className="sr-hide-mobile">Trạm / Tuyến</th>
                    <th scope="col" className="sr-hide-mobile">Thời gian</th>
                    <th scope="col">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && filteredIncidents.length === 0 ? (
                    [0, 1, 2].map((idx) => (
                      <tr key={`skeleton-${idx}`} aria-busy="true">
                        <td><div className="h-4 w-44 rounded bg-stone-200/70 animate-pulse" /></td>
                        <td className="sr-hide-mobile"><div className="h-4 w-24 rounded bg-stone-200/70 animate-pulse" /></td>
                        <td className="sr-hide-mobile"><div className="h-4 w-24 rounded bg-stone-200/70 animate-pulse" /></td>
                        <td><div className="h-5 w-20 rounded-full bg-stone-200/70 animate-pulse" /></td>
                      </tr>
                    ))
                  ) : filteredIncidents.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-6 text-[var(--sr-text-muted)]">
                        {globalSearch.trim()
                          ? "Không tìm thấy sự cố phù hợp với từ khóa."
                          : "Chưa có hoạt động / sự cố nào được ghi nhận."}
                      </td>
                    </tr>
                  ) : (
                    filteredIncidents.map((row) => {
                      const isPending = row.status === "pending" || row.status === "open";
                      return (
                        <tr
                          key={row.id}
                          onClick={() => navigate("/admin/content?tab=incidents")}
                          className="cursor-pointer"
                        >
                          <td>
                            <div className="font-semibold text-[var(--sr-text-primary)] leading-snug">
                              {row.incident_type || row.title || row.description || "Báo cáo thực địa"}
                            </div>
                            <div className="text-xs text-[var(--sr-text-muted)] mt-0.5 md:hidden">
                              {row.location_name || "Sơn Trà"} · {row.created_at_formatted || row.created_at || "—"}
                            </div>
                          </td>
                          <td className="sr-hide-mobile text-[var(--sr-text-secondary)]">
                            {row.location_name || "Sơn Trà"}
                          </td>
                          <td className="sr-hide-mobile text-xs text-[var(--sr-text-muted)] sr-tabular">
                            {row.created_at_formatted || row.created_at || "—"}
                          </td>
                          <td>
                            <span className={`sr-slot-pill ${isPending ? "is-low" : ""}`}>
                              <span className="sr-slot-dot" aria-hidden="true" />
                              <span>{row.status_label || (isPending ? "Chờ xử lý" : "Đã xử lý")}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 min-w-0">
          <div className="sr-home-section-head">
            <h2 className="sr-h2">Tác vụ quản trị nhanh</h2>
            <button
              type="button"
              className="sr-btn sr-btn-ghost sr-btn-sm"
              onClick={() => navigate("/admin/reports")}
            >
              <span>Xem thống kê</span>
              <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="sr-home-quick-card">
            {quickActions.map((action) => {
              const IconComp = action.icon;
              return (
                <button
                  key={action.title}
                  type="button"
                  className="sr-home-quick-row"
                  onClick={() => navigate(action.to)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="sr-home-icon-box" aria-hidden="true">
                      <IconComp size={18} strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--sr-text-primary)]">
                        {action.title}
                      </div>
                      <div className="text-xs text-[var(--sr-text-muted)] mt-0.5 leading-snug">
                        {action.desc}
                      </div>
                    </div>
                  </div>
                  <span className="sr-home-quick-cta">
                    <span>{action.cta}</span>
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </AdminPageShell>
  );
};

export default AdminDashboardPage;
