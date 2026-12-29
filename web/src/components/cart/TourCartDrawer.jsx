import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  Minus,
  Plus,
  ShoppingCart,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../lib/axios';
import { useTourCart } from '../../context/TourCartContext';
import { useUserEco } from '../../context/UserEcoContext';
import rewardService from '../../services/rewardService';
import { paypalService, openPayPalCheckout } from '../../services/paypalService';
import { vnpayService, openVNPayCheckout } from '../../services/vnpayService';
import PayOSPaymentModal from '../../features/dashboard/components/PayOSPaymentModal';
import { extractErrorMessage } from '../../utils/apiError';
import { calculateClientTierQuote } from '../../utils/flashSalePricing';
import { findCartScheduleOverlaps } from '../../utils/guideSchedule';
import { computeVoucherDiscount, evaluateCartVoucherEligibility } from '../../utils/voucherUtils';
import { writePendingCartOrder } from '../../utils/tourCartStorage';

const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;

function estimateItemSubtotal(item) {
  const adults = Number(item.adults_count || 1);
  const children = item.tour_type === 'individual' ? 0 : Number(item.children_count || 0);
  if (item.campaign_item_id) {
    return calculateClientTierQuote(item, adults, children).grandTotal;
  }
  const unitPrice = Number(item.unit_price || 0);
  return unitPrice * adults + Math.floor(unitPrice * 0.7) * children;
}

export default function TourCartDrawer({ onOrderSuccess }) {
  const navigate = useNavigate();
  const cart = useTourCart();
  const { user, points, refreshEcoData } = useUserEco();

  const items = cart?.items || [];
  const isOpen = Boolean(cart?.isOpen);

  const [myVouchers, setMyVouchers] = useState([]);
  const [selectedVoucherCode, setSelectedVoucherCode] = useState('');
  const [voucherPickerOpen, setVoucherPickerOpen] = useState(false);
  const [usePointsDiscount, setUsePointsDiscount] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('payos');
  const [paypalConfig, setPaypalConfig] = useState(null);
  const [vnpayConfig, setVnpayConfig] = useState(null);

  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    pickup_location: 'Trung tâm Đà Nẵng',
    special_notes: '',
  });
  const [healthDeclared, setHealthDeclared] = useState(false);
  const [serverQuote, setServerQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const pendingPaidKeysRef = useRef([]);
  const pendingGatewayOrderRef = useRef(null);
  const [receipt, setReceipt] = useState(null);
  const [payosOpen, setPayosOpen] = useState(false);
  const [editingScheduleKey, setEditingScheduleKey] = useState(null);
  const [schedulesByTourId, setSchedulesByTourId] = useState({});
  const [loadingScheduleTourId, setLoadingScheduleTourId] = useState(null);
  const [scheduleNotice, setScheduleNotice] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      customer_name: prev.customer_name || user.name || '',
      customer_phone: prev.customer_phone || user.phone || '',
      customer_email: prev.customer_email || user.email || '',
    }));
  }, [user]);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    rewardService
      .fetchMyVouchers()
      .then((list) => {
        if (mounted && Array.isArray(list)) setMyVouchers(list);
      })
      .catch(() => {});
    paypalService
      .config()
      .then((cfg) => {
        if (mounted) setPaypalConfig(cfg);
      })
      .catch(() => {
        if (mounted) setPaypalConfig({ available: false });
      });
    vnpayService
      .config()
      .then((cfg) => {
        if (mounted) setVnpayConfig(cfg);
      })
      .catch(() => {
        if (mounted) setVnpayConfig({ available: false });
      });
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !payosOpen) cart?.closeCart();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, payosOpen, cart]);

  const selectedItems = useMemo(
    () => items.filter((item) => item.selected !== false),
    [items]
  );
  const cartScheduleOverlaps = useMemo(
    () => findCartScheduleOverlaps(selectedItems),
    [selectedItems]
  );
  const hasClientOverlap = cartScheduleOverlaps.pairs.length > 0;
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const fallbackSubtotal = useMemo(
    () => selectedItems.reduce((sum, item) => sum + estimateItemSubtotal(item), 0),
    [selectedItems]
  );

  const usableVouchers = useMemo(
    () =>
      myVouchers.filter(
        (v) =>
          v.status !== 'used' &&
          v.type !== 'gift' &&
          v.type !== 'donation' &&
          v.reward_type !== 'gift' &&
          v.reward_type !== 'donation'
      ),
    [myVouchers]
  );

  const voucherOptions = useMemo(
    () =>
      usableVouchers
        .map((v) => {
          const code = v.code || String(v.id);
          const { eligible, reason, eligibleSubtotal, scopedVendorName } =
            evaluateCartVoucherEligibility(v, fallbackSubtotal, selectedItems);
          return {
            v,
            code,
            eligible,
            reason,
            eligibleSubtotal,
            scopedVendorName,
            discountPreview: eligible ? computeVoucherDiscount(v, eligibleSubtotal) : 0,
          };
        })
        .sort((a, b) => Number(b.eligible) - Number(a.eligible)),
    [usableVouchers, fallbackSubtotal, selectedItems]
  );

  const activeVoucherOption = useMemo(
    () => voucherOptions.find((opt) => opt.code === String(selectedVoucherCode) && opt.eligible) || null,
    [voucherOptions, selectedVoucherCode]
  );
  const activeVoucherObj = activeVoucherOption?.v || null;

  const effectiveVoucherCode = activeVoucherObj ? selectedVoucherCode : '';

  const selectedSignature = useMemo(
    () =>
      selectedItems
        .map(
          (it) =>
            `${it.tour_id}:${it.schedule_id}:${it.adults_count}:${it.children_count}:${it.campaign_item_id || ''}`
        )
        .join('|'),
    [selectedItems]
  );

  const fetchServerQuote = async () => {
    if (selectedItems.length === 0) {
      setServerQuote(null);
      setQuoteError('');
      return null;
    }
    setQuoteLoading(true);
    setQuoteError('');
    try {
      const res = await api.post('/orders/cart-quote/', {
        items: selectedItems.map((it) => ({
          tour_id: it.tour_id,
          schedule_id: it.schedule_id,
          adults_count: it.adults_count,
          children_count: it.tour_type === 'individual' ? 0 : it.children_count,
          campaign_item_id: it.campaign_item_id || null,
        })),
        voucher_code: effectiveVoucherCode || '',
        use_points_discount: Boolean(usePointsDiscount && points >= 200),
      });
      const q = res.data?.data || null;
      setServerQuote(q);
      return q;
    } catch (err) {
      setServerQuote(null);
      setQuoteError(extractErrorMessage(err, 'Không thể kiểm tra giá giỏ hàng lúc này.'));
      return null;
    } finally {
      setQuoteLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || selectedItems.length === 0) {
      setServerQuote(null);
      setQuoteError('');
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void fetchServerQuote();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isOpen, selectedSignature, effectiveVoucherCode, usePointsDiscount, points]);

  const subtotal = serverQuote ? Number(serverQuote.subtotal || 0) : fallbackSubtotal;
  const fallbackVoucherDisc = activeVoucherOption ? activeVoucherOption.discountPreview : 0;
  const fallbackPointsDisc = usePointsDiscount && points >= 200 ? Math.min(40000, Math.max(0, subtotal - fallbackVoucherDisc)) : 0;
  const discountAmount = serverQuote
    ? Number(serverQuote.discount_amount || 0)
    : fallbackVoucherDisc + fallbackPointsDisc;
  const grandTotal = serverQuote
    ? Number(serverQuote.grand_total ?? Math.max(0, subtotal - discountAmount))
    : Math.max(0, subtotal - discountAmount);

  const serverItemMap = useMemo(() => {
    const map = new Map();
    if (Array.isArray(serverQuote?.items)) {
      serverQuote.items.forEach((it) => map.set(`${it.tour_id}:${it.schedule_id}`, it));
    }
    return map;
  }, [serverQuote]);

  const checkoutConfigSignature = `${selectedSignature}|${effectiveVoucherCode}|${Boolean(usePointsDiscount && points >= 200)}`;

  useEffect(() => {
    pendingGatewayOrderRef.current = null;
  }, [checkoutConfigSignature, paymentMethod]);

  const handleCheckout = async () => {
    if (submittingRef.current || submitting || selectedItems.length === 0 || hasClientOverlap) return;
    setSubmitError('');

    if (!form.customer_name.trim()) {
      setSubmitError('Vui lòng nhập họ và tên người liên hệ.');
      return;
    }
    const digits = form.customer_phone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      setSubmitError('Số điện thoại phải có từ 9 đến 15 chữ số.');
      return;
    }
    if (!healthDeclared) {
      setSubmitError('Vui lòng xác nhận sức khỏe cho tất cả thành viên tham gia.');
      return;
    }

    const paidKeys = selectedItems.map((it) => it.key);
    pendingPaidKeysRef.current = paidKeys;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const reusable =
        pendingGatewayOrderRef.current &&
        pendingGatewayOrderRef.current.paymentMethod === paymentMethod &&
        pendingGatewayOrderRef.current.signature === checkoutConfigSignature
          ? pendingGatewayOrderRef.current
          : null;

      let data = reusable?.orderData || null;
      if (!data) {
        const response = await api.post('/orders/cart-checkout/', {
          items: selectedItems.map((it) => ({
            tour_id: it.tour_id,
            schedule_id: it.schedule_id,
            adults_count: it.adults_count,
            children_count: it.tour_type === 'individual' ? 0 : it.children_count,
            campaign_item_id: it.campaign_item_id || null,
          })),
          customer_name: form.customer_name.trim(),
          customer_phone: form.customer_phone.trim(),
          customer_email: form.customer_email.trim(),
          pickup_location: form.pickup_location.trim() || 'Trung tâm Đà Nẵng',
          special_notes: form.special_notes.trim(),
          payment_method: paymentMethod,
          health_declared: healthDeclared,
          voucher_code: effectiveVoucherCode || '',
          use_points_discount: Boolean(usePointsDiscount && points >= 200),
          expected_total_price: serverQuote ? Number(serverQuote.grand_total) : undefined,
        }, { timeout: 45000 });

        data = response.data?.status === 'success' ? response.data.data : response.data;
        setReceipt(data);
        if (paymentMethod === 'paypal' || paymentMethod === 'vnpay') {
          pendingGatewayOrderRef.current = {
            orderId: data.order_id,
            paymentMethod,
            signature: checkoutConfigSignature,
            orderData: data,
          };
        }
      }

      if (paymentMethod === 'paypal') {
        const pp = await paypalService.create(data.order_id);
        writePendingCartOrder(user, { orderId: data.order_id, keys: paidKeys });
        pendingGatewayOrderRef.current = null;
        cart?.closeCart();
        openPayPalCheckout(pp);
        return;
      }
      if (paymentMethod === 'vnpay') {
        const vp = await vnpayService.create(data.order_id);
        writePendingCartOrder(user, { orderId: data.order_id, keys: paidKeys });
        pendingGatewayOrderRef.current = null;
        cart?.closeCart();
        openVNPayCheckout(vp);
        return;
      }

      if (data?.payos?.qrCode || data?.payos?.checkoutUrl) {
        setPayosOpen(true);
      } else {
        setSubmitError(
          data?.payment_error || 'Đã giữ chỗ nhưng chưa tạo được mã PayOS. Vui lòng kiểm tra trong Đơn đặt của tôi.'
        );
      }
    } catch (err) {
      const code = err?.response?.data?.code;
      if (err?.response?.status === 409 && ['FLASH_SALE_PRICE_CHANGED', 'PRICE_CHANGED'].includes(code)) {
        await fetchServerQuote();
      }
      setSubmitError(extractErrorMessage(err, 'Không thể thanh toán giỏ hàng. Vui lòng kiểm tra lại.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleToggleScheduleEditor = async (item) => {
    setScheduleNotice('');
    if (editingScheduleKey === item.key) {
      setEditingScheduleKey(null);
      return;
    }
    setEditingScheduleKey(item.key);
    if (schedulesByTourId[item.tour_id]) return;
    setLoadingScheduleTourId(item.tour_id);
    try {
      const res = await api.get(`/tours/${item.tour_id}/`);
      const detail = res.data?.status === 'success' ? res.data.data : res.data;
      const openList = Array.isArray(detail?.schedules)
        ? detail.schedules.filter(
            (s) => ['open', 'almost_full'].includes(s.status) && Number(s.remaining_slots) > 0
          )
        : [];
      setSchedulesByTourId((prev) => ({ ...prev, [item.tour_id]: openList }));
    } catch (err) {
      setScheduleNotice(extractErrorMessage(err, 'Không tải được danh sách lịch khởi hành.'));
    } finally {
      setLoadingScheduleTourId(null);
    }
  };

  const handleSelectNewSchedule = (item, rawScheduleId) => {
    const options = schedulesByTourId[item.tour_id] || [];
    const chosen = options.find((s) => String(s.id) === String(rawScheduleId));
    if (!chosen) return;
    const outcome = cart?.replaceItemSchedule(item.key, chosen);
    setEditingScheduleKey(null);
    if (outcome?.merged && outcome?.clamped) {
      setScheduleNotice('Đã gộp vào lịch đã có trong giỏ và giới hạn số khách theo chỗ trống.');
    } else if (outcome?.merged) {
      setScheduleNotice('Lịch mới đã có trong giỏ nên 2 dòng đã được gộp lại.');
    } else if (outcome?.clamped) {
      setScheduleNotice('Số khách đã được điều chỉnh theo số chỗ còn lại của lịch mới.');
    } else {
      setScheduleNotice('');
    }
  };

  const canUsePortal = typeof document !== 'undefined' && Boolean(document.body && document.body.nodeType === 1);
  const drawerVisible = isOpen && !payosOpen;

  const drawerContent = (
    <div
      aria-hidden={!drawerVisible}
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ${
        drawerVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        backgroundColor: 'rgba(24, 36, 30, 0.42)',
        backdropFilter: drawerVisible ? 'blur(2px)' : 'none',
      }}
    >
      <button
        type="button"
        tabIndex={isOpen ? 0 : -1}
        aria-label="Đóng giỏ hàng"
        className="flex-1 cursor-default border-0 bg-transparent p-0"
        onClick={() => cart?.closeCart()}
      />
      <aside
        role="dialog"
        aria-modal={isOpen}
        aria-label="Giỏ hàng tour trekking"
        className={`sr-user-scope relative flex h-full w-full max-w-md flex-col text-[var(--sr-text-primary)] shadow-2xl border-l border-[var(--sr-border)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{ backgroundColor: 'var(--sr-bg-surface)' }}
      >
              <header className="flex items-center justify-between border-b border-[var(--sr-border)] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sr-accent-soft)] text-[var(--sr-accent)]">
                    <ShoppingCart size={18} />
                  </div>
                  <div>
                    <h2 className="m-0 text-base font-bold text-[var(--sr-text-primary)]">
                      Giỏ tour ({items.length})
                    </h2>
                    <p className="m-0 text-xs text-[var(--sr-text-muted)]">
                      Gom nhiều chuyến để thanh toán 1 lần (100%)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Đóng"
                  onClick={() => cart?.closeCart()}
                  className="rounded-lg border border-[var(--sr-border)] bg-transparent p-1.5 text-[var(--sr-text-secondary)] hover:bg-[var(--sr-bg-page)] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-14 text-center space-y-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--sr-bg-page)] text-[var(--sr-text-muted)]">
                      <ShoppingCart size={26} />
                    </div>
                    <div className="space-y-1">
                      <p className="m-0 text-sm font-semibold text-[var(--sr-text-primary)]">
                        Giỏ hàng đang trống
                      </p>
                      <p className="m-0 text-xs text-[var(--sr-text-muted)] max-w-[260px]">
                        Chọn lịch khởi hành ở trang Khám phá tour hoặc Flash Sale rồi bấm &ldquo;Thêm vào giỏ&rdquo;.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="sr-btn sr-btn-primary sr-btn-sm"
                      onClick={() => {
                        cart?.closeCart();
                        navigate('/dashboard/trekking');
                      }}
                    >
                      Khám phá tour ngay
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-3 py-2 text-xs">
                      <label className="flex items-center gap-2 font-semibold text-[var(--sr-text-primary)] cursor-pointer">
                        <input
                          type="checkbox"
                          aria-label="Chọn tất cả tour"
                          checked={allSelected}
                          onChange={(e) => cart?.toggleAllSelected(e.target.checked)}
                        />
                        <span>Chọn tất cả ({selectedItems.length}/{items.length})</span>
                      </label>
                      {selectedItems.length < items.length && (
                        <span className="text-[11px] text-[var(--sr-text-muted)]">
                          Chỉ thanh toán các tour đã chọn
                        </span>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {items.map((item) => {
                        const isSelected = item.selected !== false;
                        const isOverlapping = isSelected && cartScheduleOverlaps.conflictKeys.has(String(item.key));
                        const serverItem = isSelected ? serverItemMap.get(item.key) : null;
                        const itemTotal = serverItem ? Number(serverItem.subtotal) : estimateItemSubtotal(item);
                        const isIndividual = item.tour_type === 'individual';
                        const maxSlots = Number(serverItem?.remaining_slots ?? item.remaining_slots ?? 99);
                        const totalPax = Number(item.adults_count || 1) + (isIndividual ? 0 : Number(item.children_count || 0));

                        return (
                          <div
                            key={item.key}
                            className={`rounded-xl border p-3 space-y-2 transition-opacity ${
                              isOverlapping
                                ? 'border-amber-300 bg-amber-50/60'
                                : isSelected
                                  ? 'border-[var(--sr-border)] bg-[var(--sr-bg-page)]'
                                  : 'border-[var(--sr-border)] bg-[var(--sr-bg-page)] opacity-65'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                aria-label={`Chọn ${item.tour_title}`}
                                checked={isSelected}
                                onChange={() => cart?.toggleItemSelected(item.key)}
                                className="mt-1 shrink-0 cursor-pointer"
                              />
                              {item.cover_image_url && (
                                <img
                                  src={item.cover_image_url}
                                  alt={item.tour_title}
                                  className="h-14 w-14 rounded-lg object-cover shrink-0 border border-[var(--sr-border)]"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="m-0 text-sm font-semibold text-[var(--sr-text-primary)] line-clamp-2">
                                    {item.tour_title}
                                  </h3>
                                  <button
                                    type="button"
                                    aria-label={`Xóa ${item.tour_title}`}
                                    onClick={() => cart?.removeItem(item.key)}
                                    className="rounded-md border-0 bg-transparent p-1 text-[var(--sr-text-muted)] hover:text-rose-600 cursor-pointer shrink-0"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--sr-text-muted)]">
                                  {item.vendor_name && <span>{item.vendor_name}</span>}
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar size={11} />
                                    {item.departure_date}
                                    {item.time_slot ? ` · ${item.time_slot}` : ''}
                                  </span>
                                  {!item.campaign_item_id && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleScheduleEditor(item)}
                                      className="border-0 bg-transparent p-0 text-[11px] font-semibold text-[var(--sr-accent)] hover:underline cursor-pointer"
                                    >
                                      {editingScheduleKey === item.key ? 'Đóng' : 'Đổi lịch'}
                                    </button>
                                  )}
                                </div>
                                {editingScheduleKey === item.key && (
                                  <div className="mt-2">
                                    {loadingScheduleTourId === item.tour_id ? (
                                      <span className="text-[11px] text-[var(--sr-text-muted)]">
                                        Đang tải lịch khởi hành...
                                      </span>
                                    ) : (schedulesByTourId[item.tour_id] || []).length === 0 ? (
                                      <span className="text-[11px] text-[var(--sr-text-muted)]">
                                        Không còn lịch khởi hành khác đang mở.
                                      </span>
                                    ) : (
                                      <select
                                        aria-label={`Chọn lịch mới cho ${item.tour_title}`}
                                        value={String(item.schedule_id)}
                                        onChange={(e) => handleSelectNewSchedule(item, e.target.value)}
                                        className="w-full rounded-lg border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] px-2.5 py-1.5 text-xs text-[var(--sr-text-primary)] outline-none focus:border-[var(--sr-accent)]"
                                      >
                                        {(schedulesByTourId[item.tour_id] || []).map((sch) => {
                                          const schDate = sch.formatted_date || sch.departure_date;
                                          const schTime =
                                            sch.start_time && sch.end_time
                                              ? `${String(sch.start_time).slice(0, 5)}-${String(sch.end_time).slice(0, 5)}`
                                              : '';
                                          const schPrice = Number(sch.price ?? item.unit_price ?? 0);
                                          return (
                                            <option key={sch.id} value={String(sch.id)}>
                                              {`${schDate}${schTime ? ` (${schTime})` : ''} · Còn ${sch.remaining_slots} chỗ · ${money(schPrice)}`}
                                            </option>
                                          );
                                        })}
                                      </select>
                                    )}
                                  </div>
                                )}
                                {item.campaign_item_id && (
                                  <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                    Flash Sale
                                  </span>
                                )}
                                {isOverlapping && (
                                  <span className="mt-1 ml-1 inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                    Trùng khung giờ
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--sr-border)]">
                              <div className="flex flex-wrap items-center gap-3 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[var(--sr-text-secondary)]">NL:</span>
                                  <button
                                    type="button"
                                    aria-label="Giảm người lớn"
                                    disabled={item.adults_count <= 1}
                                    onClick={() => cart?.updateItemCounts(item.key, 'adults_count', -1)}
                                    className="flex h-6 w-6 items-center justify-center rounded border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-primary)] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Minus size={12} />
                                  </button>
                                  <span className="w-4 text-center font-semibold sr-tabular">
                                    {item.adults_count}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Tăng người lớn"
                                    disabled={totalPax >= maxSlots}
                                    onClick={() => cart?.updateItemCounts(item.key, 'adults_count', 1)}
                                    className="flex h-6 w-6 items-center justify-center rounded border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-primary)] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Plus size={12} />
                                  </button>
                                </div>

                                {!isIndividual && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[var(--sr-text-secondary)]">TE:</span>
                                    <button
                                      type="button"
                                      aria-label="Giảm trẻ em"
                                      disabled={item.children_count <= 0}
                                      onClick={() => cart?.updateItemCounts(item.key, 'children_count', -1)}
                                      className="flex h-6 w-6 items-center justify-center rounded border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-primary)] disabled:opacity-40 cursor-pointer"
                                    >
                                      <Minus size={12} />
                                    </button>
                                    <span className="w-4 text-center font-semibold sr-tabular">
                                      {item.children_count}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label="Tăng trẻ em"
                                      disabled={totalPax >= maxSlots}
                                      onClick={() => cart?.updateItemCounts(item.key, 'children_count', 1)}
                                      className="flex h-6 w-6 items-center justify-center rounded border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-primary)] disabled:opacity-40 cursor-pointer"
                                    >
                                      <Plus size={12} />
                                    </button>
                                  </div>
                                )}
                              </div>

                              <span className="text-sm font-bold text-[var(--sr-accent)] sr-tabular">
                                {money(itemTotal)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {scheduleNotice && (
                      <p role="status" className="m-0 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-accent-soft)] px-3 py-2 text-xs text-[var(--sr-accent-ink)]">
                        {scheduleNotice}
                      </p>
                    )}

                    {(hasClientOverlap || quoteError) && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
                      >
                        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                        <span>
                          {quoteError ||
                            `Hai tour "${cartScheduleOverlaps.pairs[0].aTitle}" (${cartScheduleOverlaps.pairs[0].windowA}) và "${cartScheduleOverlaps.pairs[0].bTitle}" (${cartScheduleOverlaps.pairs[0].windowB}) vào ngày ${cartScheduleOverlaps.pairs[0].dateLabel} bị trùng khung giờ. Vui lòng đổi lịch hoặc bỏ chọn một chuyến.`}
                        </span>
                      </div>
                    )}

                    {/* Voucher & RE-Points */}
                    <div className="rounded-xl border border-[var(--sr-border)] p-3 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--sr-text-primary)] flex items-center gap-1.5">
                          <Ticket size={14} className="text-[var(--sr-accent)]" />
                          Voucher áp dụng
                        </span>
                        <button
                          type="button"
                          onClick={() => setVoucherPickerOpen((v) => !v)}
                          className="border-0 bg-transparent p-0 text-xs font-semibold text-[var(--sr-accent)] hover:underline cursor-pointer"
                        >
                          {effectiveVoucherCode ? `Đang chọn: ${effectiveVoucherCode}` : 'Chọn voucher'}
                        </button>
                      </div>

                      {voucherPickerOpen && (
                        <div className="max-h-36 overflow-y-auto space-y-1.5 pt-1 border-t border-[var(--sr-border)]">
                          {effectiveVoucherCode && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedVoucherCode('');
                                setVoucherPickerOpen(false);
                              }}
                              className="w-full text-left rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] px-2.5 py-1.5 text-xs text-[var(--sr-text-secondary)] cursor-pointer"
                            >
                              Bỏ chọn voucher
                            </button>
                          )}
                          {voucherOptions.length === 0 ? (
                            <p className="m-0 text-xs text-[var(--sr-text-muted)] py-1">
                              Bạn chưa có voucher khả dụng.
                            </p>
                          ) : (
                            voucherOptions.map(({ v, code, eligible, reason, scopedVendorName, discountPreview }) => (
                              <button
                                key={code}
                                type="button"
                                disabled={!eligible}
                                onClick={() => {
                                  setSelectedVoucherCode(code);
                                  setVoucherPickerOpen(false);
                                }}
                                className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                                  effectiveVoucherCode === code
                                    ? 'border-[var(--sr-accent)] bg-[var(--sr-accent-soft)]'
                                    : 'border-[var(--sr-border)] bg-[var(--sr-bg-surface)]'
                                } ${eligible ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'}`}
                              >
                                <div className="min-w-0 pr-2">
                                  <div className="font-semibold text-[var(--sr-text-primary)] truncate">
                                    {v.title || code}
                                  </div>
                                  <div className="text-[11px] text-[var(--sr-text-muted)]">
                                    {eligible
                                      ? [
                                          `Giảm ${money(discountPreview)}`,
                                          v.discount_percent && v.max_discount && Number(v.max_discount) > 0
                                            ? `tối đa ${money(v.max_discount)}`
                                            : "",
                                          v.min_order_value && Number(v.min_order_value) > 0
                                            ? `đơn từ ${money(v.min_order_value)}`
                                            : "",
                                          scopedVendorName ? `chỉ áp cho ${scopedVendorName}` : "",
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')
                                      : reason}
                                  </div>
                                </div>
                                {effectiveVoucherCode === code && (
                                  <Check size={14} className="text-[var(--sr-accent)] shrink-0" />
                                )}
                              </button>
                            ))
                          )}
                        </div>
                      )}

                      <label className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--sr-border)] cursor-pointer">
                        <span className="text-[var(--sr-text-secondary)]">
                          Đổi 200 RE-Points giảm 40.000 đ (Hiện có: {Number(points || 0).toLocaleString('vi-VN')})
                        </span>
                        <input
                          type="checkbox"
                          disabled={points < 200}
                          checked={usePointsDiscount && points >= 200}
                          onChange={(e) => setUsePointsDiscount(e.target.checked)}
                        />
                      </label>
                    </div>

                    {/* Contact Info */}
                    <div className="space-y-2.5 text-xs">
                      <h3 className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sr-text-muted)]">
                        Thông tin liên hệ chung
                      </h3>
                      <input
                        type="text"
                        placeholder="Họ và tên *"
                        value={form.customer_name}
                        onChange={(e) => setForm((p) => ({ ...p, customer_name: e.target.value }))}
                        className="w-full rounded-lg border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] px-3 py-2 text-xs text-[var(--sr-text-primary)] outline-none focus:border-[var(--sr-accent)]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="tel"
                          placeholder="Số điện thoại *"
                          value={form.customer_phone}
                          onChange={(e) => setForm((p) => ({ ...p, customer_phone: e.target.value }))}
                          className="w-full rounded-lg border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] px-3 py-2 text-xs text-[var(--sr-text-primary)] outline-none focus:border-[var(--sr-accent)]"
                        />
                        <input
                          type="email"
                          placeholder="Email nhận vé"
                          value={form.customer_email}
                          onChange={(e) => setForm((p) => ({ ...p, customer_email: e.target.value }))}
                          className="w-full rounded-lg border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] px-3 py-2 text-xs text-[var(--sr-text-primary)] outline-none focus:border-[var(--sr-accent)]"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Điểm đón (mặc định: Trung tâm Đà Nẵng)"
                        value={form.pickup_location}
                        onChange={(e) => setForm((p) => ({ ...p, pickup_location: e.target.value }))}
                        className="w-full rounded-lg border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] px-3 py-2 text-xs text-[var(--sr-text-primary)] outline-none focus:border-[var(--sr-accent)]"
                      />
                    </div>

                    {/* Payment Method */}
                    <div className="space-y-2 text-xs">
                      <h3 className="m-0 text-xs font-bold uppercase tracking-wide text-[var(--sr-text-muted)]">
                        Phương thức thanh toán 1 lần
                      </h3>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('payos')}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                            paymentMethod === 'payos'
                              ? 'border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)]'
                              : 'border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-secondary)]'
                          }`}
                        >
                          PayOS VietQR
                        </button>
                        <button
                          type="button"
                          disabled={vnpayConfig?.available === false}
                          onClick={() => setPaymentMethod('vnpay')}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                            paymentMethod === 'vnpay'
                              ? 'border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)]'
                              : 'border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-secondary)]'
                          } ${vnpayConfig?.available === false ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          VNPAY
                        </button>
                        <button
                          type="button"
                          disabled={paypalConfig?.available === false}
                          title={paypalConfig?.available === false ? 'PayPal Sandbox chưa được cấu hình trên máy chủ' : 'Thanh toán qua PayPal Sandbox'}
                          onClick={() => setPaymentMethod('paypal')}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                            paymentMethod === 'paypal'
                              ? 'border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)]'
                              : 'border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-secondary)]'
                          } ${paypalConfig?.available === false ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          PayPal
                        </button>
                      </div>
                    </div>

                    <label className="flex items-start gap-2 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2.5 text-xs text-[var(--sr-text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={healthDeclared}
                        onChange={(e) => setHealthDeclared(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Tôi xác nhận tất cả thành viên tham gia các chuyến đi trong giỏ đều đủ sức khỏe trekking.
                      </span>
                    </label>

                    {submitError && (
                      <p role="alert" className="m-0 text-xs font-medium text-rose-600">
                        {submitError}
                      </p>
                    )}
                  </>
                )}
              </div>

              {items.length > 0 && (
                <footer className="border-t border-[var(--sr-border)] bg-[var(--sr-bg-surface)] px-5 py-4 space-y-2.5">
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-[var(--sr-text-muted)]">
                      <span>Tạm tính ({selectedItems.length} chuyến đã chọn)</span>
                      <span className="sr-tabular">{money(subtotal)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-[var(--sr-accent)]">
                        <span>Giảm giá (Voucher / RE-Points)</span>
                        <span className="sr-tabular">-{money(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between pt-1.5 border-t border-[var(--sr-border)]">
                      <span className="text-sm font-semibold">Tổng thanh toán</span>
                      <span className="text-lg font-bold text-[var(--sr-text-primary)] sr-tabular">
                        {quoteLoading ? 'Đang tính...' : money(grandTotal)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting || quoteLoading || hasClientOverlap || Boolean(quoteError) || selectedItems.length === 0}
                    onClick={handleCheckout}
                    className="sr-btn sr-btn-primary sr-btn-lg sr-btn-block"
                  >
                    {submitting
                      ? 'Đang tạo đơn thanh toán...'
                      : selectedItems.length === 0
                        ? 'Chọn ít nhất 1 tour để thanh toán'
                        : `Thanh toán (${selectedItems.length} chuyến) · ${money(grandTotal)}`}
                  </button>
                </footer>
              )}
            </aside>
          </div>
  );

  return (
    <>
      {canUsePortal ? createPortal(drawerContent, document.body) : drawerContent}

      <PayOSPaymentModal
        isOpen={payosOpen}
        paymentData={receipt}
        onClose={() => {
          setPayosOpen(false);
          setReceipt(null);
        }}
        onCancelled={() => {
          setReceipt(null);
          pendingPaidKeysRef.current = [];
          refreshEcoData?.();
        }}
        onPaymentSuccess={() => {
          setPayosOpen(false);
          setReceipt(null);
          cart?.removeItems(pendingPaidKeysRef.current);
          pendingPaidKeysRef.current = [];
          cart?.closeCart();
          refreshEcoData?.();
          onOrderSuccess?.('Thanh toán giỏ hàng thành công! Các vé đã sẵn sàng trong Đơn đặt của tôi.');
          navigate('/dashboard/bookings');
        }}
      />
    </>
  );
}
