import { calculateClientTierQuote } from './flashSalePricing.js';

const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;

function fallbackItemSubtotal(item) {
  if (item?.subtotal != null) return Number(item.subtotal) || 0;
  const adults = Number(item?.adults_count || 1);
  const children = item?.tour_type === 'individual' ? 0 : Number(item?.children_count || 0);
  if (item?.campaign_item_id) {
    return calculateClientTierQuote(item, adults, children).grandTotal;
  }
  const unitPrice = Number(item?.unit_price || 0);
  return unitPrice * adults + Math.floor(unitPrice * 0.7) * children;
}

export const computeVoucherDiscount = (voucher, subtotal) => {
  if (!voucher || subtotal <= 0) return 0;
  let discount = 0;
  if (voucher.discount_percent) {
    discount = Math.round((subtotal * Number(voucher.discount_percent)) / 100);
  } else if (voucher.discount_amount) {
    discount = Math.round(Number(voucher.discount_amount));
  } else {
    discount = Math.round(subtotal * 0.15);
  }
  const maxDiscount = Number(voucher.max_discount || 0);
  if (maxDiscount > 0) {
    discount = Math.min(discount, Math.round(maxDiscount));
  }
  return Math.min(discount, Math.round(subtotal));
};

function evaluateCommonVoucherRules(voucher, subtotal) {
  if (!voucher) return { eligible: false, reason: 'Voucher không hợp lệ' };
  const now = Date.now();
  if (voucher.is_active === false) {
    return { eligible: false, reason: 'Voucher tạm ngừng áp dụng' };
  }
  if (voucher.effective_from && new Date(voucher.effective_from).getTime() > now) {
    return { eligible: false, reason: 'Chưa đến thời gian áp dụng' };
  }
  if (voucher.effective_to && new Date(voucher.effective_to).getTime() < now) {
    return { eligible: false, reason: 'Voucher đã hết hạn' };
  }
  if (subtotal <= 0) {
    return { eligible: false, reason: 'Vui lòng chọn số lượng vé' };
  }
  const minOrder = Number(voucher.min_order_value || 0);
  if (minOrder > 0 && subtotal < minOrder) {
    return { eligible: false, reason: `Đơn tối thiểu ${formatMoney(minOrder)}` };
  }
  return { eligible: true, reason: '' };
}

export const evaluateVoucherEligibility = (voucher, subtotal, tour) => {
  const base = evaluateCommonVoucherRules(voucher, subtotal);
  if (!base.eligible) return base;
  if (voucher.applicable_tour_id != null && Number(voucher.applicable_tour_id) !== Number(tour?.id)) {
    return {
      eligible: false,
      reason: `Chỉ áp dụng cho ${voucher.applicable_tour_title || 'tour khác'}`,
    };
  }
  if (voucher.vendor_id != null && tour?.vendor_id != null && Number(voucher.vendor_id) !== Number(tour.vendor_id)) {
    return {
      eligible: false,
      reason: `Chỉ áp dụng cho ${voucher.vendor_name || 'nhà cung cấp khác'}`,
    };
  }
  return { eligible: true, reason: '' };
};

export const evaluateCartVoucherEligibility = (voucher, subtotal, cartItems = []) => {
  if (!voucher) return { eligible: false, reason: 'Voucher không hợp lệ', eligibleSubtotal: 0 };
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { eligible: false, reason: 'Giỏ hàng đang trống', eligibleSubtotal: 0 };
  }

  const eligibleItems = cartItems.filter((it) => {
    if (voucher.vendor_id != null && Number(it.vendor_id) !== Number(voucher.vendor_id)) {
      return false;
    }
    if (voucher.applicable_tour_id != null && Number(it.tour_id) !== Number(voucher.applicable_tour_id)) {
      return false;
    }
    if (Array.isArray(voucher.applicable_tour_types) && voucher.applicable_tour_types.length > 0) {
      if (!voucher.applicable_tour_types.includes(it.tour_type || 'shared')) {
        return false;
      }
    }
    return true;
  });

  if (eligibleItems.length === 0) {
    if (voucher.vendor_id != null) {
      return {
        eligible: false,
        reason: `Chỉ áp dụng cho đơn từ ${voucher.vendor_name || '1 nhà cung cấp khác'}`,
        eligibleSubtotal: 0,
      };
    }
    if (voucher.applicable_tour_id != null) {
      return {
        eligible: false,
        reason: `Chỉ áp dụng cho ${voucher.applicable_tour_title || 'tour cụ thể khác'}`,
        eligibleSubtotal: 0,
      };
    }
    return {
      eligible: false,
      reason: 'Không có tour phù hợp loại tour áp dụng của voucher',
      eligibleSubtotal: 0,
    };
  }

  const isScoped = voucher.vendor_id != null || voucher.applicable_tour_id != null;
  const eligibleSubtotal =
    eligibleItems.length === cartItems.length
      ? Number(subtotal || 0)
      : eligibleItems.reduce((sum, it) => sum + fallbackItemSubtotal(it), 0);

  const base = evaluateCommonVoucherRules(voucher, eligibleSubtotal);
  if (!base.eligible) {
    return { ...base, eligibleSubtotal };
  }

  const hasFlash = (isScoped ? eligibleItems : cartItems).some((it) => Boolean(it.campaign_item_id));
  const isPlatform = (voucher.funding_source || 'platform') !== 'vendor';
  if (isPlatform && hasFlash && !voucher.stackable_with_flash) {
    return {
      eligible: false,
      reason: 'Voucher sàn không dùng chung với suất Flash Sale',
      eligibleSubtotal,
    };
  }

  return {
    eligible: true,
    reason: '',
    eligibleSubtotal,
    scopedVendorName:
      isScoped && eligibleItems.length < cartItems.length
        ? voucher.vendor_name || eligibleItems[0]?.vendor_name || ''
        : '',
  };
};
