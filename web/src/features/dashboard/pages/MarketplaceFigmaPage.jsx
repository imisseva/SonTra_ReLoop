import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Sparkles,
  Ticket,
} from "lucide-react";
import { useUserEco } from "../../../context/UserEcoContext";
import { useAppQuery } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import rewardService from "../../../services/rewardService";
import { PageHeader } from "../../../components/ui/SaasPrimitives";
import CertificateModal from "../components/CertificateModal";

const formatVnd = (value) => `${Math.round(Number(value || 0)).toLocaleString("vi-VN")}đ`;

const LEDGER_SOURCE_LABELS = {
  challenge_completion: "Nhiệm vụ xanh",
  reward_redemption: "Đổi ưu đãi",
  booking_points_discount: "Giảm giá đặt tour",
  booking_points_refund: "Hoàn điểm hủy đơn",
  conservation_donation: "Quyên góp bảo tồn",
  trash_submission: "Thu gom Eco-Trash",
};

const formatLedgerSource = (entry) => {
  if (entry?.source) return entry.source;
  const ref = String(entry?.reference_type || "").trim();
  return LEDGER_SOURCE_LABELS[ref] || (ref || "Hệ thống");
};

const formatLedgerDate = (value) => {
  if (!value) return "Gần đây";
  const raw = String(value).trim();
  const ddmmyyyy = raw.match(/^(\d{2}\/\d{2}\/\d{4})/);
  if (ddmmyyyy) return ddmmyyyy[1];
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleDateString("vi-VN");
};

const isVoucherExpired = (voucher) => {
  const raw = voucher?.expires_at_iso || voucher?.effective_to;
  if (!raw) return false;
  const ts = new Date(raw).getTime();
  return !Number.isNaN(ts) && ts < Date.now();
};

const isVoucherUpcoming = (voucher) => {
  if (!voucher?.effective_from) return false;
  const ts = new Date(voucher.effective_from).getTime();
  return !Number.isNaN(ts) && ts > Date.now();
};

const resolveVoucherState = (item, userPoints, ownedCodeSet) => {
  if (item.eligibility_status) {
    return {
      status: item.eligibility_status,
      isEligible: Boolean(item.is_eligible),
      canClaim: Boolean(item.can_claim),
      canUse: Boolean(item.can_use),
      reason: item.eligibility_reason || "",
      conditionSummary: item.condition_summary || "",
    };
  }
  const required = Number(item.points_required || 0);
  if (ownedCodeSet.has(item.code)) {
    return {
      status: "ready_to_use",
      isEligible: true,
      canClaim: false,
      canUse: true,
      reason: "Đã có trong ví · Sẵn sàng áp dụng khi đặt tour",
      conditionSummary: required > 0 ? `Đổi bằng ${required.toLocaleString("vi-VN")} RE-Points` : "Ưu đãi từ hệ thống",
    };
  }
  if (required > 0 && userPoints < required) {
    return {
      status: "ineligible",
      isEligible: false,
      canClaim: false,
      canUse: false,
      reason: `Chưa đủ điểm · Còn thiếu ${(required - userPoints).toLocaleString("vi-VN")} RE-Points`,
      conditionSummary: `Đổi bằng ${required.toLocaleString("vi-VN")} RE-Points`,
    };
  }
  return {
    status: "eligible_to_claim",
    isEligible: true,
    canClaim: true,
    canUse: false,
    reason:
      required === 0
        ? "Đủ điều kiện · Lưu miễn phí vào ví để sử dụng ngay"
        : `Đủ điều kiện · Đổi ${required.toLocaleString("vi-VN")} RE-Points để dùng ngay`,
    conditionSummary: required > 0 ? `Đổi bằng ${required.toLocaleString("vi-VN")} RE-Points` : "Ưu đãi miễn phí từ hệ thống",
  };
};

export default function MarketplaceFigmaPage() {
  const navigate = useNavigate();
  const { points = 0, updatePoints, refreshEcoData } = useUserEco();

  const rewardsQuery = useAppQuery({
    queryKey: qk.marketplace("rewards"),
    queryFn: async () => {
      const data = await rewardService.fetchRewards();
      if (!Array.isArray(data)) throw new Error("Không thể tải danh sách ưu đãi.");
      return data;
    },
    ...QUERY_TIERS.PORTAL,
  });
  const vouchersQuery = useAppQuery({
    queryKey: qk.marketplace("my-vouchers"),
    queryFn: async () => {
      const data = await rewardService.fetchMyVouchers();
      if (!Array.isArray(data)) throw new Error("Không thể tải ví voucher.");
      return data;
    },
    ...QUERY_TIERS.PORTAL,
  });
  const ledgerQuery = useAppQuery({
    queryKey: qk.marketplace("points-ledger"),
    queryFn: async () => {
      const data = await rewardService.fetchPointsLedger();
      if (!Array.isArray(data)) throw new Error("Không thể tải lịch sử điểm.");
      return data;
    },
    ...QUERY_TIERS.PORTAL,
  });
  const certsQuery = useAppQuery({
    queryKey: qk.marketplace("my-certificates"),
    queryFn: () => rewardService.fetchMyCertificates(),
    ...QUERY_TIERS.CATALOG,
  });

  const [tab, setTab] = useState("all");
  const [walletFilter, setWalletFilter] = useState("usable");
  const [toast, setToast] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const items = Array.isArray(rewardsQuery.data) ? rewardsQuery.data : [];
  const myVouchers = Array.isArray(vouchersQuery.data) ? vouchersQuery.data : [];
  const ledger = Array.isArray(ledgerQuery.data) ? ledgerQuery.data : [];
  const certificates = Array.isArray(certsQuery.data) ? certsQuery.data : [];
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [selectedCertId, setSelectedCertId] = useState(null);
  const loading =
    rewardsQuery.isPending &&
    vouchersQuery.isPending &&
    rewardsQuery.data === undefined &&
    vouchersQuery.data === undefined;
  const [redeemingId, setRedeemingId] = useState(null);

  const loadRewardData = useCallback(async () => {
    await Promise.allSettled([
      rewardsQuery.refetch(),
      vouchersQuery.refetch(),
      ledgerQuery.refetch(),
      certsQuery.refetch(),
    ]);
  }, [rewardsQuery.refetch, vouchersQuery.refetch, ledgerQuery.refetch, certsQuery.refetch]);

  const nonDonationWallet = useMemo(
    () => myVouchers.filter((v) => v.type !== "donation"),
    [myVouchers]
  );

  const usableVouchers = useMemo(
    () =>
      nonDonationWallet.filter(
        (v) =>
          v.status === "unused" &&
          v.is_active !== false &&
          v.effective_status !== "inactive" &&
          v.effective_status !== "upcoming" &&
          v.effective_status !== "expired" &&
          v.effective_status !== "used" &&
          !isVoucherExpired(v)
      ),
    [nonDonationWallet]
  );

  const historyVouchers = useMemo(
    () =>
      nonDonationWallet.filter(
        (v) =>
          v.status !== "unused" ||
          v.is_active === false ||
          v.effective_status === "inactive" ||
          v.effective_status === "upcoming" ||
          v.effective_status === "expired" ||
          v.effective_status === "used" ||
          isVoucherExpired(v)
      ),
    [nonDonationWallet]
  );

  const ownedUnusedCodeSet = useMemo(
    () => new Set(usableVouchers.map((v) => v.code).filter(Boolean)),
    [usableVouchers]
  );

  const catalogItems = useMemo(
    () =>
      items
        .filter((item) => item.type !== "donation")
        .map((item) => ({
          ...item,
          _eval: resolveVoucherState(item, points, ownedUnusedCodeSet),
        })),
    [items, points, ownedUnusedCodeSet]
  );

  const counts = useMemo(() => {
    const eligible = catalogItems.filter((it) => it._eval.isEligible).length;
    const system = catalogItems.filter((it) => it.is_system_voucher || it.type === "system").length;
    const redeemVouchers = catalogItems.filter(
      (it) => !it.is_system_voucher && it.type !== "system" && it.type !== "gift"
    ).length;
    const gifts = catalogItems.filter((it) => it.type === "gift").length;
    return {
      all: catalogItems.length,
      eligible,
      system,
      vouchers: redeemVouchers,
      gifts,
    };
  }, [catalogItems]);

  const filteredCatalog = useMemo(() => {
    if (tab === "eligible") return catalogItems.filter((item) => item._eval.isEligible);
    if (tab === "system") return catalogItems.filter((item) => item.is_system_voucher || item.type === "system");
    if (tab === "vouchers") {
      return catalogItems.filter(
        (item) => !item.is_system_voucher && item.type !== "system" && item.type !== "gift"
      );
    }
    if (tab === "gifts") return catalogItems.filter((item) => item.type === "gift");
    return catalogItems;
  }, [catalogItems, tab]);

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(""), 2000);
  };

  const handleUseVoucher = (code) => {
    if (code) {
      navigate(`/dashboard/trekking?voucher=${encodeURIComponent(code)}`);
    } else {
      navigate("/dashboard/trekking");
    }
  };

  const handleRedeem = async (item) => {
    const required = Number(item.points_required || 0);
    if (required > 0 && points < required) {
      showToast(`Bạn cần thêm ${(required - points).toLocaleString("vi-VN")} RE-Points để đổi ưu đãi này.`);
      return;
    }
    setRedeemingId(item.id);
    const result = await rewardService.redeemReward(item.id);
    if (result.success) {
      if (typeof result.data?.new_total_points === "number") {
        updatePoints(result.data.new_total_points);
      }
      showToast(result.data?.message || `Đã lưu "${item.title}" vào ví voucher của bạn.`);
      refreshEcoData();
      loadRewardData();
    } else {
      showToast(result.error);
    }
    setRedeemingId(null);
  };

  const breakdownRows = useMemo(() => {
    const earned = ledger.filter((row) => Number(row.points_change || 0) > 0);
    let missionPts = 0;
    let communityPts = 0;
    let otherPts = 0;
    for (const row of earned) {
      const ref = String(row.reference_type || "");
      const amt = Number(row.points_change || 0);
      if (ref.includes("challenge") || ref.includes("mission")) {
        missionPts += amt;
      } else if (ref.includes("community") || ref.includes("trash") || ref.includes("cleanup")) {
        communityPts += amt;
      } else {
        otherPts += amt;
      }
    }
    const totalEarned = Math.max(1, missionPts + communityPts + otherPts);
    const hasLedger = earned.length > 0;
    return [
      {
        label: "Nhiệm vụ & Check-in GPS",
        pts: missionPts,
        pct: hasLedger ? Math.round((missionPts / totalEarned) * 100) : 0,
      },
      {
        label: "Cộng đồng & Thu gom rác",
        pts: communityPts,
        pct: hasLedger ? Math.round((communityPts / totalEarned) * 100) : 0,
      },
      {
        label: "Ưu đãi & Hoạt động khác",
        pts: otherPts,
        pct: hasLedger ? Math.round((otherPts / totalEarned) * 100) : 0,
      },
    ];
  }, [ledger]);

  const displayedWalletVouchers = walletFilter === "usable" ? usableVouchers : historyVouchers;

  const groupedWalletVouchers = useMemo(() => {
    const map = new Map();
    for (const voucher of displayedWalletVouchers) {
      const code = voucher.code || `SR-${voucher.id}`;
      const expired = isVoucherExpired(voucher) || voucher.effective_status === "expired";
      const stateKey =
        voucher.status === "used" || voucher.effective_status === "used"
          ? "used"
          : voucher.is_active === false || voucher.effective_status === "inactive"
            ? "inactive"
            : voucher.effective_status === "upcoming"
              ? "upcoming"
              : expired
                ? "expired"
                : "usable";
      const groupKey = `${code}|${stateKey}`;
      if (map.has(groupKey)) {
        map.get(groupKey)._count += 1;
      } else {
        map.set(groupKey, { ...voucher, _count: 1 });
      }
    }
    return Array.from(map.values());
  }, [displayedWalletVouchers]);

  return (
    <div className="sr-page">
      <PageHeader
        title="Điểm thưởng & Voucher"
        subtitle="Theo dõi số dư RE-Points, quản lý ví voucher và khám phá toàn bộ ưu đãi hệ thống"
        actions={
          toast && (
            <div
              role="status"
              className="px-3 py-1.5 rounded-lg bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] text-xs font-medium"
            >
              {toast}
            </div>
          )
        }
      />

      {/* Band 1: Gradient Points Hero Card & Balanced 3-Column Wallet */}
      <section className="flex flex-col gap-6" aria-label="Số dư điểm và ví voucher của bạn">
        <div className="rounded-2xl bg-gradient-to-br from-forest-900 to-forest-700 p-6 sm:p-7 text-white shadow-md ring-1 ring-forest-900/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-forest-100">
              Tổng điểm RE-Points khả dụng
            </span>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-4xl sm:text-5xl font-bold tracking-tight text-white sr-tabular">
                {Number(points || 0).toLocaleString("vi-VN")}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 text-terra-100 ring-1 ring-white/20">
                Eco-Guardian
              </span>
            </div>
            <p className="m-0 text-xs text-forest-50/85 leading-relaxed">
              Tích lũy điểm qua các nhiệm vụ bảo vệ môi trường và đổi ưu đãi cho chuyến đi tiếp theo.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3 rounded-xl bg-white/10 p-4 sm:p-5 ring-1 ring-white/15 backdrop-blur-xs">
            {breakdownRows.map((row) => (
              <div key={row.label} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-forest-50/90 font-medium">{row.label}</span>
                  <span className="font-semibold text-white sr-tabular shrink-0">{row.pts} pts</span>
                </div>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-terra-500 transition-all duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="sr-h2">Ví Voucher của tôi</h2>
              <span className="sr-terra-pill px-2.5 py-0.5 rounded-full text-xs font-semibold sr-tabular">
                {usableVouchers.length} khả dụng
              </span>
            </div>
            <div className="sr-tabs" role="tablist" aria-label="Bộ lọc ví voucher">
              <button
                type="button"
                role="tab"
                aria-selected={walletFilter === "usable"}
                onClick={() => setWalletFilter("usable")}
                className={`sr-tab ${walletFilter === "usable" ? "is-selected" : ""}`}
              >
                Có thể dùng ({usableVouchers.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={walletFilter === "history"}
                onClick={() => setWalletFilter("history")}
                className={`sr-tab ${walletFilter === "history" ? "is-selected" : ""}`}
              >
                Đã dùng / Hết hạn ({historyVouchers.length})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
              Đang tải ví voucher của bạn...
            </div>
          ) : groupedWalletVouchers.length === 0 ? (
            <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
              {walletFilter === "usable"
                ? "Bạn chưa có voucher khả dụng trong ví. Hãy lưu hoặc đổi voucher đủ điều kiện ở Kho Voucher Hệ thống bên dưới."
                : "Chưa có voucher đã sử dụng hoặc hết hạn."}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groupedWalletVouchers.slice(0, 9).map((voucher) => {
                const code = voucher.code || `SR-${voucher.id}`;
                const isCopied = copiedCode === code;
                const expired = isVoucherExpired(voucher);
                const upcoming = isVoucherUpcoming(voucher);
                const isUsed = voucher.status === "used";
                const canUseNow =
                  voucher.status === "unused" &&
                  voucher.is_active !== false &&
                  !expired &&
                  !upcoming;

                return (
                  <article
                    key={`${code}-${voucher.id}`}
                    className={`sr-voucher-card ${!canUseNow ? "opacity-70" : ""}`}
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-mono font-bold text-[var(--sr-accent)] sr-tabular truncate">
                            {code}
                          </span>
                          {voucher._count > 1 && (
                            <span
                              className="sr-terra-pill px-2 py-0.5 rounded-full text-xs font-bold sr-tabular shrink-0"
                              aria-label={`Số lượng ${voucher._count} voucher giống nhau`}
                            >
                              x{voucher._count}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                            canUseNow
                              ? "bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)]"
                              : "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)]"
                          }`}
                        >
                          {isUsed
                            ? "Đã sử dụng"
                            : expired
                            ? "Hết hạn"
                            : upcoming
                            ? "Chưa đến ngày"
                            : voucher.discount_badge || "Sẵn sàng"}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--sr-text-primary)] m-0 line-clamp-2 leading-snug">
                        {voucher.title || voucher.reward_title}
                      </h3>
                      <p className="text-xs text-[var(--sr-text-muted)] m-0">
                        {voucher.discount_percent && voucher.max_discount && Number(voucher.max_discount) > 0
                          ? `Tối đa ${formatVnd(voucher.max_discount)} · `
                          : ""}
                        {voucher.min_order_value && Number(voucher.min_order_value) > 0
                          ? `Đơn từ ${formatVnd(voucher.min_order_value)} · `
                          : ""}
                        {voucher.applicable_tour_title
                          ? `${voucher.applicable_tour_title} · `
                          : ""}
                        {voucher.expires_at ? `HSD: ${voucher.expires_at}` : "Còn hiệu lực"}
                      </p>
                    </div>
                    {canUseNow && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="sr-btn sr-btn-secondary sr-btn-sm flex-1"
                          onClick={() => handleCopyCode(code)}
                        >
                          {isCopied ? (
                            <>
                              <Check size={13} aria-hidden="true" />
                              <span>Đã sao chép</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} aria-hidden="true" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="sr-btn sr-btn-primary sr-btn-sm flex-1"
                          onClick={() => handleUseVoucher(code)}
                        >
                          Dùng ngay
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Band 2: Shopee-style System Voucher Center */}
      <section className="flex flex-col gap-4 pt-5 border-t border-[var(--sr-border)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="sr-h2">Kho Voucher Hệ thống</h2>
            <p className="text-xs text-[var(--sr-text-muted)] m-0">
              Hiển thị toàn bộ voucher đang mở trên Sơn Trà ReLoop kèm trạng thái đủ điều kiện sử dụng của bạn.
            </p>
          </div>
          <div className="sr-tabs" role="tablist" aria-label="Lọc voucher hệ thống">
            {[
              ["all", `Tất cả (${counts.all})`],
              ["eligible", `Đủ điều kiện (${counts.eligible})`],
              ["system", `Ưu đãi hệ thống (${counts.system})`],
              ["vouchers", `Đổi RE-Points (${counts.vouchers})`],
              ["gifts", `Quà tặng (${counts.gifts})`],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`sr-tab ${tab === id ? "is-selected" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Đang tải danh sách voucher hệ thống...
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Hiện chưa có voucher nào trong mục này.
          </div>
        ) : (
          <div className="sr-voucher-ticket-grid">
            {filteredCatalog.map((item) => {
              const ev = item._eval;
              const required = Number(item.points_required || 0);
              const isSystem = Boolean(item.is_system_voucher || item.type === "system");
              const isGift = item.type === "gift";
              const isIneligible = !ev.isEligible;
              const isCopied = copiedCode === item.code;

              const qtyTotal = item.quantity_total ? Number(item.quantity_total) : null;
              const qtyRedeemed = Number(item.quantity_redeemed || 0);
              const usedPct =
                qtyTotal && qtyTotal > 0
                  ? Math.min(100, Math.round((qtyRedeemed / qtyTotal) * 100))
                  : null;
              const remainingQty =
                qtyTotal != null ? Math.max(0, qtyTotal - qtyRedeemed) : null;

              const statusBadge = (() => {
                if (ev.status === "ready_to_use") {
                  return {
                    label: "Đã lưu · Dùng ngay",
                    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
                  };
                }
                if (ev.status === "eligible_to_claim") {
                  return {
                    label: "Đủ điều kiện",
                    cls: "bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] border border-[var(--sr-accent)]/20",
                  };
                }
                if (ev.status === "used") {
                  return {
                    label: "Đã sử dụng",
                    cls: "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)] border border-[var(--sr-border)]",
                  };
                }
                if (ev.status === "sold_out") {
                  return {
                    label: "Đã hết lượt",
                    cls: "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)] border border-[var(--sr-border)]",
                  };
                }
                return {
                  label: "Chưa đủ điều kiện",
                  cls: "bg-amber-50 text-amber-800 border border-amber-200",
                };
              })();

              return (
                <article
                  key={item.id}
                  className={`sr-voucher-ticket ${isIneligible ? "is-ineligible" : ""}`}
                >
                  {/* Left Stub (Shopee Ticket Style) */}
                  <div
                    className={`sr-voucher-stub ${
                      isSystem ? "is-system" : isGift ? "is-gift" : ""
                    }`}
                  >
                    {isSystem ? (
                      <Sparkles size={18} strokeWidth={1.8} aria-hidden="true" />
                    ) : isGift ? (
                      <Gift size={18} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Ticket size={18} strokeWidth={1.8} aria-hidden="true" />
                    )}
                    <span className="text-sm font-bold leading-tight tracking-tight">
                      {item.discount_badge || (isGift ? "QUÀ TẶNG" : "ƯU ĐÃI")}
                    </span>
                    <span className="text-xs uppercase tracking-wider opacity-90">
                      {isSystem
                        ? "Hệ thống"
                        : isGift
                        ? "Quà tặng"
                        : required > 0
                        ? `${required.toLocaleString("vi-VN")} pts`
                        : "Miễn phí"}
                    </span>
                  </div>

                  {/* Right Body */}
                  <div className="sr-voucher-body">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-xs font-semibold text-[var(--sr-accent)]">
                            {item.code}
                          </span>
                          {item.tag && (
                            <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--sr-bg-subtle)] text-[var(--sr-text-secondary)]">
                              {item.tag}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-[var(--sr-text-primary)] m-0 leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-xs text-[var(--sr-text-muted)] m-0 line-clamp-2">
                        {(() => {
                          const rawDesc = String(item.description || "").trim();
                          const rawTitle = String(item.title || "").trim();
                          const isDup = rawDesc && rawTitle && rawDesc.toLowerCase() === rawTitle.toLowerCase();
                          return (!isDup && rawDesc) || item.pickup_location || ev.conditionSummary;
                        })()}
                      </p>

                      {/* Conditions row */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--sr-text-secondary)] pt-0.5">
                        {item.discount_percent && item.max_discount && Number(item.max_discount) > 0 && (
                          <span>Tối đa {formatVnd(item.max_discount)}</span>
                        )}
                        {item.min_order_value && Number(item.min_order_value) > 0 ? (
                          <span>Đơn tối thiểu {formatVnd(item.min_order_value)}</span>
                        ) : (
                          !isGift && <span>Không giới hạn đơn tối thiểu</span>
                        )}
                        {item.applicable_tour_title && (
                          <span>· Tour: {item.applicable_tour_title}</span>
                        )}
                        {!isGift && item.funding_source !== "vendor" && !item.stackable_with_flash && (
                          <span>· Không áp dụng Flash Sale</span>
                        )}
                        {item.expires_at && (
                          <span className="inline-flex items-center gap-1 text-[var(--sr-text-muted)]">
                            <Clock size={11} aria-hidden="true" />
                            HSD: {item.expires_at}
                          </span>
                        )}
                      </div>

                      {/* Stock progress bar (Shopee style) */}
                      {usedPct !== null && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <div className="sr-progress-track flex-1 !h-1.5">
                            <div
                              className="sr-progress-fill"
                              style={{ width: `${usedPct}%` }}
                            />
                          </div>
                          <span className="text-xs text-[var(--sr-text-muted)] shrink-0 sr-tabular">
                            {remainingQty > 0
                              ? `Còn ${remainingQty}/${qtyTotal} lượt`
                              : "Đã hết lượt"}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Footer: Eligibility reason + Action button */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--sr-border)]">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          ev.isEligible
                            ? "text-[var(--sr-accent)]"
                            : "text-[var(--sr-text-muted)]"
                        }`}
                      >
                        {ev.isEligible ? (
                          <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
                        )}
                        <span>{ev.reason || ev.conditionSummary}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {ev.canUse ? (
                          <>
                            <button
                              type="button"
                              className="sr-btn sr-btn-secondary sr-btn-sm !px-2.5"
                              onClick={() => handleCopyCode(item.code)}
                              title="Sao chép mã"
                              aria-label={`Sao chép mã ${item.code}`}
                            >
                              {isCopied ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                            <button
                              type="button"
                              className="sr-btn sr-btn-primary sr-btn-sm"
                              onClick={() => handleUseVoucher(item.code)}
                            >
                              Dùng ngay
                            </button>
                          </>
                        ) : ev.canClaim ? (
                          <button
                            type="button"
                            className="sr-btn sr-btn-primary sr-btn-sm"
                            disabled={redeemingId === item.id}
                            onClick={() => handleRedeem(item)}
                          >
                            {redeemingId === item.id
                              ? "Đang lưu..."
                              : required === 0
                              ? "Lưu ngay"
                              : `Đổi ${required.toLocaleString("vi-VN")} pts`}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="sr-btn sr-btn-sm bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)] border border-transparent cursor-not-allowed"
                          >
                            {ev.status === "used"
                              ? "Đã dùng"
                              : ev.status === "sold_out"
                              ? "Hết lượt"
                              : "Chưa đủ ĐK"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Band 2.5: Electronic Certificates */}
      <section className="flex flex-col gap-4 pt-5 border-t border-[var(--sr-border)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-[var(--sr-accent)]" aria-hidden="true" />
            <h2 className="sr-h2">Chứng nhận điện tử ({certificates.length})</h2>
          </div>
          {certificates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedCertId(null);
                setCertModalOpen(true);
              }}
              className="sr-btn sr-btn-secondary sr-btn-sm"
            >
              Xem &amp; In PDF
            </button>
          )}
        </div>

        {loading ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Đang tải chứng nhận...
          </div>
        ) : certificates.length === 0 ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Bạn chưa có chứng nhận điện tử nào. Hãy hoàn thành nhiệm vụ xanh hoặc hoạt động thu gom rác để nhận chứng nhận có mã QR xác thực.
          </div>
        ) : (
          <div className="sr-voucher-grid">
            {certificates.map((cert) => (
              <article key={cert.id} className="sr-voucher-card">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-mono font-semibold text-[var(--sr-accent)]">
                    {cert.certificate_code}
                  </span>
                  <h3 className="sr-h2">{cert.challenge_title}</h3>
                  <p className="text-xs text-[var(--sr-text-muted)] m-0">
                    Ngày cấp: {cert.issued_date || "—"} · +{cert.reward_points || 0} RE-Points
                    {cert.trash_kg > 0 ? ` · ${cert.trash_kg} kg rác` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCertId(cert.id);
                      setCertModalOpen(true);
                    }}
                    className="sr-btn sr-btn-primary sr-btn-sm flex-1"
                  >
                    Xem &amp; In PDF
                  </button>
                  <Link
                    to={`/verify/${cert.certificate_code}`}
                    target="_blank"
                    rel="noreferrer"
                    className="sr-btn sr-btn-secondary sr-btn-sm inline-flex items-center gap-1 no-underline"
                  >
                    <ExternalLink size={13} aria-hidden="true" />
                    Xác thực
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Band 3: Clean Borderless Transaction History */}
      <section className="flex flex-col gap-3 pt-5 border-t border-[var(--sr-border)]">
        <h2 className="sr-h2">Lịch sử giao dịch điểm gần đây</h2>
        {ledger.length === 0 ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Chưa có giao dịch điểm thưởng nào được ghi nhận.
          </div>
        ) : (
          <div className="sr-table-card">
            <div className="sr-table-wrap">
              <table className="sr-table">
              <caption className="sr-only">Lịch sử giao dịch điểm thưởng RE-Points</caption>
              <thead>
                <tr>
                  <th scope="col">Nội dung giao dịch</th>
                  <th scope="col" className="sr-hide-mobile">Loại</th>
                  <th scope="col" className="sr-hide-mobile">Thời gian</th>
                  <th scope="col">Biến động</th>
                </tr>
              </thead>
              <tbody>
                {ledger.slice(0, 6).map((entry) => {
                  const delta = Number(entry.points_change || entry.amount || 0);
                  const isPlus = delta >= 0;
                  return (
                    <tr key={entry.id}>
                      <td className="font-medium text-[var(--sr-text-primary)]">
                        {entry.description || entry.reason || "Giao dịch RE-Points"}
                      </td>
                      <td className="sr-hide-mobile">{formatLedgerSource(entry)}</td>
                      <td className="sr-hide-mobile sr-tabular">
                        {formatLedgerDate(entry.created_at)}
                      </td>
                      <td
                        className={`font-semibold sr-tabular ${
                          isPlus ? "text-[var(--sr-accent)]" : "text-[var(--sr-text-secondary)]"
                        }`}
                      >
                        {isPlus ? `+${delta}` : delta} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}
      </section>
      <CertificateModal
        isOpen={certModalOpen}
        onClose={() => setCertModalOpen(false)}
        initialCertificateId={selectedCertId}
      />
    </div>
  );
}
