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
  const safeSubtotal = Number(subtotal || 0);
  if (!voucher || safeSubtotal <= 0) return 0;

  const hasPct = Number(voucher.discount_percent || 0) > 0;
  const hasAmt = Number(voucher.discount_amount || 0) > 0;
  let discount = 0;

  if (voucher.discount_type === 'percent' || (hasPct && !hasAmt)) {
    if (!hasPct) return 0;
    discount = Math.round((safeSubtotal * Number(voucher.discount_percent)) / 100);
  } else if (hasAmt) {
    discount = Math.round(Number(voucher.discount_amount));
  } else {
    return 0;
  }

  const maxDiscount = Number(voucher.max_discount || 0);
  if (maxDiscount > 0) {
    discount = Math.min(discount, Math.round(maxDiscount));
  }
  return Math.max(0, Math.min(discount, Math.round(safeSubtotal)));
};

function evaluateCommonVoucherRules(voucher, subtotal) {
  if (!voucher) return { eligible: false, reason: 'Voucher không hợp lệ' };
  const now = Date.now();
  if (voucher.status === 'used' || voucher.effective_status === 'used') {
    return { eligible: false, reason: 'Voucher đã được sử dụng' };
  }
  if (voucher.reward_type === 'gift' || voucher.reward_type === 'donation' || voucher.type === 'gift' || voucher.type === 'donation') {
    return { eligible: false, reason: 'Voucher quà tặng/quyên góp không dùng giảm giá đơn tour' };
  }
  if (voucher.is_active === false || voucher.effective_status === 'inactive') {
    return { eligible: false, reason: 'Voucher tạm ngừng áp dụng' };
  }
  if (voucher.effective_from && new Date(voucher.effective_from).getTime() > now) {
    return { eligible: false, reason: 'Chưa đến thời gian áp dụng' };
  }
  const expiryRaw = voucher.expires_at_iso || voucher.effective_to;
  if (expiryRaw && new Date(expiryRaw).getTime() < now) {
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

function evaluateDiscountCapRule(voucher, subtotal) {
  if (!voucher || subtotal <= 0) return { eligible: true, reason: '' };
  const trigger = voucher.trigger || 'manual';
  if (trigger === 'weather_cancel') return { eligible: true, reason: '' };

  const source = voucher.funding_source || 'platform';
  const discount = computeVoucherDiscount(voucher, subtotal);
  if (discount <= 0) {
    return { eligible: false, reason: 'Voucher chưa được cấu hình mức giảm hợp lệ' };
  }
  if (source === 'platform') {
    const cap = Math.round(subtotal * 0.05);
    if (discount > cap) {
      return {
        eligible: false,
        reason: `Mức giảm (${formatMoney(discount)}) vượt giới hạn phí sàn 5% (${formatMoney(cap)})`,
      };
    }
  } else if (source === 'eco_budget') {
    const cap = Math.round(subtotal * 0.15);
    if (discount > cap) {
      return {
        eligible: false,
        reason: `Mức giảm quỹ Eco (${formatMoney(discount)}) vượt giới hạn 15% (${formatMoney(cap)})`,
      };
    }
  }
  return { eligible: true, reason: '' };
}

export const evaluateVoucherEligibility = (voucher, subtotal, tour) => {
  const base = evaluateCommonVoucherRules(voucher, subtotal);
  if (!base.eligible) return base;
  if (Array.isArray(voucher.applicable_tour_types) && voucher.applicable_tour_types.length > 0) {
    const tourType = tour?.tour_type || 'shared';
    if (!voucher.applicable_tour_types.includes(tourType)) {
      return {
        eligible: false,
        reason: `Không áp dụng cho loại tour ${tourType}`,
      };
    }
  }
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
  const hasFlash = Boolean(tour?.campaign_item_id);
  const isPlatformLike = (voucher.funding_source || 'platform') !== 'vendor';
  if (isPlatformLike && hasFlash && !voucher.stackable_with_flash) {
    return {
      eligible: false,
      reason: 'Voucher sàn/quỹ Eco không dùng chung với suất Flash Sale',
    };
  }
  const capCheck = evaluateDiscountCapRule(voucher, subtotal);
  if (!capCheck.eligible) return capCheck;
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
      reason: 'Voucher sàn/quỹ Eco không dùng chung với suất Flash Sale',
      eligibleSubtotal,
    };
  }

  const capCheck = evaluateDiscountCapRule(voucher, eligibleSubtotal);
  if (!capCheck.eligible) {
    return { ...capCheck, eligibleSubtotal };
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
