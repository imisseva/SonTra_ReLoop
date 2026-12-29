import 'dart:math';

import 'package:son_tra_trail_quest/booking/data/tour_cart_store.dart';

class CartVoucherEligibility {
  const CartVoucherEligibility({
    required this.eligible,
    required this.reason,
    required this.eligibleSubtotal,
    this.scopedVendorName = '',
  });

  final bool eligible;
  final String reason;
  final int eligibleSubtotal;
  final String scopedVendorName;
}

int _asInt(dynamic value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.round();
  return int.tryParse('${value ?? ''}') ?? fallback;
}

int? _asNullableInt(dynamic value) {
  if (value == null) return null;
  if (value is int) return value;
  if (value is num) return value.round();
  return int.tryParse('$value');
}

String formatCartMoney(int amount) {
  final raw = amount.abs().toString();
  final buf = StringBuffer();
  for (var i = 0; i < raw.length; i++) {
    if (i > 0 && (raw.length - i) % 3 == 0) buf.write('.');
    buf.write(raw[i]);
  }
  final prefix = amount < 0 ? '-' : '';
  return '$prefix$buf đ';
}

/// Computes discount amount against [subtotal] following backend/web voucher caps.
int computeCartVoucherDiscount(Map<String, dynamic>? voucher, int subtotal) {
  if (voucher == null || subtotal <= 0) return 0;
  final discountType = '${voucher['discount_type'] ?? ''}'.trim().toLowerCase();
  final percent = _asInt(voucher['discount_percent']);
  final amount = _asInt(voucher['discount_amount']);
  var discount = 0;
  if (discountType == 'percent') {
    if (percent <= 0) return 0;
    discount = ((subtotal * percent) / 100).round();
  } else if (discountType == 'fixed') {
    if (amount <= 0) return 0;
    discount = amount;
  } else if (percent > 0) {
    discount = ((subtotal * percent) / 100).round();
  } else if (amount > 0) {
    discount = amount;
  } else {
    return 0;
  }
  final maxDiscount = _asInt(voucher['max_discount']);
  if (maxDiscount > 0) {
    discount = min(discount, maxDiscount);
  }
  return min(discount, subtotal);
}

DateTime? _parseDate(dynamic value) {
  if (value == null) return null;
  final str = '$value'.trim();
  if (str.isEmpty) return null;
  return DateTime.tryParse(str);
}

/// Evaluates whether [voucher] can be applied to [cartItems] (and on which subset).
CartVoucherEligibility evaluateCartVoucherEligibility(
  Map<String, dynamic>? voucher,
  int subtotal,
  List<TourCartItem> cartItems,
) {
  if (voucher == null) {
    return const CartVoucherEligibility(
      eligible: false,
      reason: 'Voucher không hợp lệ',
      eligibleSubtotal: 0,
    );
  }
  if (cartItems.isEmpty) {
    return const CartVoucherEligibility(
      eligible: false,
      reason: 'Giỏ hàng đang trống',
      eligibleSubtotal: 0,
    );
  }

  final voucherVendorId = _asNullableInt(voucher['vendor_id']);
  final applicableTourId = _asNullableInt(voucher['applicable_tour_id']);
  final rawTypes = voucher['applicable_tour_types'];
  final applicableTypes = rawTypes is List
      ? rawTypes.map((e) => '$e').where((e) => e.isNotEmpty).toSet()
      : <String>{};

  final eligibleItems = cartItems.where((item) {
    if (voucherVendorId != null && item.vendorId != voucherVendorId) {
      return false;
    }
    if (applicableTourId != null && item.tourId != applicableTourId) {
      return false;
    }
    if (applicableTypes.isNotEmpty && !applicableTypes.contains(item.tourType)) {
      return false;
    }
    return true;
  }).toList();

  if (eligibleItems.isEmpty) {
    if (voucherVendorId != null) {
      final vendorName = '${voucher['vendor_name'] ?? 'nhà cung cấp khác'}';
      return CartVoucherEligibility(
        eligible: false,
        reason: 'Chỉ áp dụng cho đơn từ $vendorName',
        eligibleSubtotal: 0,
      );
    }
    if (applicableTourId != null) {
      final title = '${voucher['applicable_tour_title'] ?? 'tour cụ thể khác'}';
      return CartVoucherEligibility(
        eligible: false,
        reason: 'Chỉ áp dụng cho $title',
        eligibleSubtotal: 0,
      );
    }
    return const CartVoucherEligibility(
      eligible: false,
      reason: 'Không có tour phù hợp loại tour áp dụng của voucher',
      eligibleSubtotal: 0,
    );
  }

  final isScoped = voucherVendorId != null || applicableTourId != null;
  final eligibleSubtotal = eligibleItems.length == cartItems.length
      ? max(0, subtotal)
      : eligibleItems.fold<int>(0, (sum, item) => sum + item.subtotal);

  if (voucher['status'] == 'used' || voucher['effective_status'] == 'used') {
    return const CartVoucherEligibility(
      eligible: false,
      reason: 'Voucher đã được sử dụng',
      eligibleSubtotal: 0,
    );
  }

  if (voucher['is_active'] == false || voucher['effective_status'] == 'inactive') {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Voucher tạm ngừng áp dụng',
      eligibleSubtotal: eligibleSubtotal,
    );
  }

  final rewardType = '${voucher['reward_type'] ?? ''}'.trim().toLowerCase();
  final voucherType = '${voucher['type'] ?? ''}'.trim().toLowerCase();
  if (const {'gift', 'donation'}.contains(rewardType) ||
      const {'gift', 'donation'}.contains(voucherType)) {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Quà tặng/Quyên góp không áp dụng giảm giá đặt tour',
      eligibleSubtotal: eligibleSubtotal,
    );
  }

  final now = DateTime.now();
  final effectiveFrom = _parseDate(voucher['effective_from']);
  if (effectiveFrom != null && effectiveFrom.isAfter(now)) {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Chưa đến thời gian áp dụng',
      eligibleSubtotal: eligibleSubtotal,
    );
  }
  final effectiveTo =
      _parseDate(voucher['expires_at_iso']) ?? _parseDate(voucher['effective_to']);
  if (effectiveTo != null && effectiveTo.isBefore(now)) {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Voucher đã hết hạn',
      eligibleSubtotal: eligibleSubtotal,
    );
  }

  if (eligibleSubtotal <= 0) {
    return const CartVoucherEligibility(
      eligible: false,
      reason: 'Vui lòng chọn số lượng vé',
      eligibleSubtotal: 0,
    );
  }

  final minOrder = _asInt(voucher['min_order_value']);
  if (minOrder > 0 && eligibleSubtotal < minOrder) {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Đơn tối thiểu ${formatCartMoney(minOrder)}',
      eligibleSubtotal: eligibleSubtotal,
    );
  }

  final itemsToCheckFlash = isScoped ? eligibleItems : cartItems;
  final hasFlash = itemsToCheckFlash.any((item) => item.isFlashSale);
  final funding = '${voucher['funding_source'] ?? 'platform'}';
  final isPlatform = funding != 'vendor';
  final stackableWithFlash = voucher['stackable_with_flash'] == true;
  if (isPlatform && hasFlash && !stackableWithFlash) {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Voucher sàn/quỹ Eco không dùng chung với suất Flash Sale',
      eligibleSubtotal: eligibleSubtotal,
    );
  }

  final discount = computeCartVoucherDiscount(voucher, eligibleSubtotal);
  if (discount <= 0) {
    return CartVoucherEligibility(
      eligible: false,
      reason: 'Voucher chưa có mức giảm hợp lệ',
      eligibleSubtotal: eligibleSubtotal,
    );
  }

  final trigger = '${voucher['trigger'] ?? ''}'.trim().toLowerCase();
  if (trigger != 'weather_cancel') {
    if (funding == 'platform' && discount > (eligibleSubtotal * 0.05).round()) {
      return CartVoucherEligibility(
        eligible: false,
        reason: 'Voucher sàn chỉ được giảm tối đa 5% giá trị đơn áp dụng',
        eligibleSubtotal: eligibleSubtotal,
      );
    }
    if (funding == 'eco_budget' && discount > (eligibleSubtotal * 0.15).round()) {
      return CartVoucherEligibility(
        eligible: false,
        reason: 'Voucher quỹ Eco chỉ được giảm tối đa 15% giá trị đơn áp dụng',
        eligibleSubtotal: eligibleSubtotal,
      );
    }
  }

  final scopedVendorName = isScoped && eligibleItems.length < cartItems.length
      ? '${voucher['vendor_name'] ?? eligibleItems.first.vendorName}'
      : '';

  return CartVoucherEligibility(
    eligible: true,
    reason: '',
    eligibleSubtotal: eligibleSubtotal,
    scopedVendorName: scopedVendorName,
  );
}
