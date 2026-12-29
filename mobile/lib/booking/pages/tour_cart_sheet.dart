import 'dart:async';

import 'package:flutter/material.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/booking/data/booking_repository.dart';
import 'package:son_tra_trail_quest/booking/data/cart_voucher_helper.dart';
import 'package:son_tra_trail_quest/booking/data/tour_cart_store.dart';
import 'package:son_tra_trail_quest/booking/domain/entities/booking.dart';
import 'package:son_tra_trail_quest/booking/pages/payment_page.dart';
import 'package:son_tra_trail_quest/booking/pages/vnpay_payment_page.dart';
import 'package:son_tra_trail_quest/rewards/data/reward_repository.dart';
import 'package:son_tra_trail_quest/tours/data/tour_repository.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';

/// Slide-up modal sheet allowing users to review, reschedule, adjust, quote,
/// apply vouchers/RE-Points, and check out multiple selected tours at once.
class TourCartSheet extends StatefulWidget {
  const TourCartSheet({
    super.key,
    this.store,
    this.repository = const BookingRepository(),
    this.rewardRepository = const RewardRepository(),
    this.loadTour,
    this.initialName,
    this.initialPhone,
    this.initialEmail,
    this.onCheckoutResult,
  });

  final TourCartStore? store;
  final BookingRepository repository;
  final RewardRepository rewardRepository;
  final Future<Tour> Function(int tourId)? loadTour;
  final String? initialName;
  final String? initialPhone;
  final String? initialEmail;
  @visibleForTesting
  final Future<void> Function(BookingResult result, BookingPayment payment)?
      onCheckoutResult;

  @override
  State<TourCartSheet> createState() => _TourCartSheetState();
}

class _TourCartSheetState extends State<TourCartSheet> {
  static const _forest = Color(0xFF2D7A5E);
  static const _ink = Color(0xFF1F2B24);
  static const _muted = Color(0xFF6B7B72);
  static const _danger = Color(0xFFAB3C26);
  static const _border = Color(0xFFDCE5DF);
  static const _bg = Color(0xFFF6F9F7);

  late final TextEditingController _nameController;
  late final TextEditingController _phoneController;
  late final TextEditingController _emailController;
  late final TextEditingController _pickupController;

  BookingPayment _payment = BookingPayment.payos;
  bool _healthDeclared = false;
  bool _usePoints = false;
  int _userPoints = 0;
  List<Map<String, dynamic>> _vouchers = const [];
  Map<String, dynamic>? _selectedVoucher;

  Map<String, dynamic>? _quote;
  bool _quoting = false;
  String? _quoteError;
  int _quoteSeq = 0;
  Timer? _quoteDebounce;
  String _lastQuoteSignature = '';

  bool _submitting = false;
  String? _submitError;
  bool _rescheduling = false;

  TourCartStore get _store => widget.store ?? TourCartStore.instance;

  @override
  void initState() {
    super.initState();
    _nameController = TextEditingController(
      text: widget.initialName ?? AuthSession.userName ?? '',
    );
    _phoneController = TextEditingController(
      text: widget.initialPhone ?? AuthSession.userPhone ?? '',
    );
    _emailController = TextEditingController(
      text: widget.initialEmail ?? AuthSession.userEmail ?? '',
    );
    _pickupController = TextEditingController(text: 'Trung tâm Đà Nẵng');
    _store.addListener(_onStoreChanged);
    _bootstrap();
  }

  @override
  void dispose() {
    _quoteDebounce?.cancel();
    _store.removeListener(_onStoreChanged);
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _pickupController.dispose();
    super.dispose();
  }

  Future<void> _bootstrap() async {
    await _store.syncScope();
    _scheduleQuote(immediate: true);
    await Future.wait([_loadRewards(), _loadVouchers()]);
  }

  void _onStoreChanged() {
    if (!mounted) return;
    _scheduleQuote();
    setState(() {});
  }

  Future<void> _loadRewards() async {
    try {
      final stats = await widget.rewardRepository.getStats();
      if (!mounted) return;
      final points = _asInt(stats['points']);
      setState(() {
        _userPoints = points;
        if (points < 200) _usePoints = false;
      });
    } catch (_) {
      // Non-blocking: user can still book without points stats.
    }
  }

  Future<void> _loadVouchers() async {
    try {
      final list = await widget.rewardRepository.getVouchers();
      if (!mounted) return;
      setState(() => _vouchers = list);
    } catch (_) {
      // Non-blocking: voucher sheet can remain empty if request fails.
    }
  }

  String _buildQuoteSignature(List<TourCartItem> selected) {
    final itemsPart = selected
        .map(
          (e) =>
              '${e.key}:${e.adultsCount}:${e.effectiveChildrenCount}:${e.flashSaleItemId ?? 0}',
        )
        .join('|');
    final voucherCode = '${_selectedVoucher?['code'] ?? ''}';
    return '$itemsPart#$voucherCode#$_usePoints';
  }

  void _scheduleQuote({bool immediate = false}) {
    final selected = _store.selectedItems;
    if (selected.isEmpty) {
      _quoteDebounce?.cancel();
      _lastQuoteSignature = '';
      if (mounted) {
        setState(() {
          _quote = null;
          _quoting = false;
          _quoteError = null;
        });
      }
      return;
    }

    final signature = _buildQuoteSignature(selected);
    if (!immediate && signature == _lastQuoteSignature && _quote != null) {
      return;
    }

    _quoteDebounce?.cancel();
    if (immediate) {
      _runQuote(selected, signature);
    } else {
      _quoteDebounce = Timer(
        const Duration(milliseconds: 220),
        () => _runQuote(_store.selectedItems, signature),
      );
    }
  }

  Future<void> _runQuote(
    List<TourCartItem> selected,
    String expectedSignature,
  ) async {
    if (selected.isEmpty || !mounted) return;
    final seq = ++_quoteSeq;
    _lastQuoteSignature = expectedSignature;
    setState(() {
      _quoting = true;
      _quoteError = null;
    });
    try {
      final voucherCode = '${_selectedVoucher?['code'] ?? ''}'.trim();
      final res = await widget.repository.quoteCart(
        items: selected.map((e) => e.toQuotePayload()).toList(),
        voucherCode: voucherCode,
        usePointsDiscount: _usePoints && _userPoints >= 200,
      );
      if (!mounted || seq != _quoteSeq) return;
      setState(() {
        _quote = res;
        _quoting = false;
        _quoteError = null;
      });
    } catch (error) {
      if (!mounted || seq != _quoteSeq) return;
      setState(() {
        _quote = null;
        _quoting = false;
        _quoteError = _cleanError(error);
      });
    }
  }

  int _rawSubtotal(List<TourCartItem> selected) {
    final quoted = _quote?['subtotal'];
    if (quoted != null) return _asInt(quoted);
    return selected.fold<int>(0, (sum, item) => sum + item.subtotal);
  }

  int _voucherDiscount(List<TourCartItem> selected) {
    if (_quote != null && _quote!['voucher_discount'] != null) {
      return _asInt(_quote!['voucher_discount']);
    }
    if (_selectedVoucher == null || selected.isEmpty) return 0;
    final sub = _rawSubtotal(selected);
    final eligibility = evaluateCartVoucherEligibility(
      _selectedVoucher,
      sub,
      selected,
    );
    if (!eligibility.eligible) return 0;
    return computeCartVoucherDiscount(
      _selectedVoucher,
      eligibility.eligibleSubtotal,
    );
  }

  int _pointsDiscount(List<TourCartItem> selected) {
    if (_quote != null && _quote!['points_discount'] != null) {
      return _asInt(_quote!['points_discount']);
    }
    return (_usePoints && _userPoints >= 200 && selected.isNotEmpty)
        ? 40000
        : 0;
  }

  int _finalTotal(List<TourCartItem> selected) {
    final quoted = _quote?['grand_total'] ?? _quote?['total_price'];
    if (quoted != null) return _asInt(quoted);
    final sub = _rawSubtotal(selected);
    final total =
        sub - _voucherDiscount(selected) - _pointsDiscount(selected);
    return total < 0 ? 0 : total;
  }

  int _quotedItemSubtotal(TourCartItem item) {
    final rawItems = _quote?['items'];
    if (rawItems is List) {
      for (final entry in rawItems) {
        if (entry is Map &&
            _asInt(entry['tour_id']) == item.tourId &&
            _asInt(entry['schedule_id']) == item.scheduleId &&
            entry['subtotal'] != null) {
          return _asInt(entry['subtotal']);
        }
      }
    }
    return item.subtotal;
  }

  Future<void> _openReschedulePicker(TourCartItem item) async {
    if (item.isFlashSale || _rescheduling) return;
    setState(() => _rescheduling = true);
    Tour? tour;
    String? fetchError;
    try {
      final loader = widget.loadTour ??
          (int tourId) => const TourRepositoryImpl().getTour(tourId);
      tour = await loader(item.tourId);
    } catch (error) {
      fetchError = _cleanError(error);
    } finally {
      if (mounted) setState(() => _rescheduling = false);
    }
    if (!mounted) return;
    if (fetchError != null || tour == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(fetchError ?? 'Không tải được lịch khởi hành.')),
      );
      return;
    }

    final openSchedules = tour.schedules
        .where((s) => s.status == 'open' && s.remainingSlots > 0)
        .toList();

    final picked = await showModalBottomSheet<TourSchedule>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Đổi lịch khởi hành',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: _ink,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.pop(ctx),
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
                Text(
                  item.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: _muted, fontSize: 13),
                ),
                const SizedBox(height: 12),
                if (openSchedules.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 24),
                    child: Center(
                      child: Text(
                        'Hiện không còn lịch khởi hành nào khác còn chỗ.',
                        style: TextStyle(color: _muted),
                      ),
                    ),
                  )
                else
                  ConstrainedBox(
                    constraints: BoxConstraints(
                      maxHeight: MediaQuery.of(ctx).size.height * 0.45,
                    ),
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: openSchedules.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (_, index) {
                        final sched = openSchedules[index];
                        final schedId = int.tryParse(sched.id) ?? 0;
                        final isCurrent = schedId == item.scheduleId;
                        final willMerge = !isCurrent &&
                            schedId > 0 &&
                            _store.items.any(
                              (other) =>
                                  other.tourId == item.tourId &&
                                  other.scheduleId == schedId,
                            );
                        final willClamp =
                            item.totalGuests > sched.remainingSlots;
                        final displayDate = sched.formattedDate.isNotEmpty
                            ? sched.formattedDate
                            : sched.date;
                        return InkWell(
                          onTap: isCurrent
                              ? null
                              : () => Navigator.pop(ctx, sched),
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: isCurrent
                                  ? const Color(0xFFEAF4EE)
                                  : Colors.white,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isCurrent ? _forest : _border,
                                width: isCurrent ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '$displayDate · ${sched.startTime} - ${sched.endTime}',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w700,
                                          fontSize: 13.5,
                                          color: _ink,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        'Còn ${sched.remainingSlots} chỗ · ${formatCartMoney(sched.price)}/NL',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: _muted,
                                        ),
                                      ),
                                      if (willMerge || willClamp)
                                        Padding(
                                          padding:
                                              const EdgeInsets.only(top: 4),
                                          child: Text(
                                            willMerge
                                                ? 'Sẽ gộp số khách vào lịch đã có trong giỏ'
                                                : 'Số khách sẽ tự điều chỉnh theo chỗ còn (${sched.remainingSlots})',
                                            style: const TextStyle(
                                              fontSize: 11.5,
                                              color: Color(0xFFB45309),
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                if (isCurrent)
                                  const Chip(
                                    label: Text(
                                      'Đang chọn',
                                      style: TextStyle(fontSize: 11),
                                    ),
                                    visualDensity: VisualDensity.compact,
                                  )
                                else
                                  const Icon(
                                    Icons.chevron_right_rounded,
                                    color: _forest,
                                  ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );

    if (picked == null || !mounted) return;
    final newScheduleId = int.tryParse(picked.id) ?? 0;
    if (newScheduleId <= 0) return;
    final displayDate =
        picked.formattedDate.isNotEmpty ? picked.formattedDate : picked.date;
    final outcome = await _store.replaceItemSchedule(
      item.key,
      newScheduleId: newScheduleId,
      scheduleDate: displayDate,
      startTime: picked.startTime,
      endTime: picked.endTime,
      remainingSlots: picked.remainingSlots,
      unitPrice: picked.price,
    );
    if (!mounted) return;
    if (outcome.merged || outcome.clamped) {
      final msg = outcome.merged
          ? 'Đã gộp sang lịch $displayDate và giới hạn theo số chỗ còn lại.'
          : 'Đã đổi sang lịch $displayDate (số khách điều chỉnh theo chỗ còn).';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
    _scheduleQuote(immediate: true);
  }

  Future<void> _openVoucherPicker(List<TourCartItem> selected) async {
    final subtotal = _rawSubtotal(selected);
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) {
        final evaluated = _vouchers.map((v) {
          final elig = evaluateCartVoucherEligibility(v, subtotal, selected);
          final discount = elig.eligible
              ? computeCartVoucherDiscount(v, elig.eligibleSubtotal)
              : 0;
          return (voucher: v, eligibility: elig, discount: discount);
        }).toList()
          ..sort((a, b) {
            if (a.eligibility.eligible != b.eligibility.eligible) {
              return a.eligibility.eligible ? -1 : 1;
            }
            return b.discount.compareTo(a.discount);
          });

        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Chọn Voucher ưu đãi',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: _ink,
                        ),
                      ),
                    ),
                    if (_selectedVoucher != null)
                      TextButton(
                        onPressed: () {
                          setState(() => _selectedVoucher = null);
                          _scheduleQuote(immediate: true);
                          Navigator.pop(ctx);
                        },
                        child: const Text('Bỏ chọn'),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                if (evaluated.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 28),
                    child: Center(
                      child: Text(
                        'Bạn chưa có voucher nào khả dụng.',
                        style: TextStyle(color: _muted),
                      ),
                    ),
                  )
                else
                  ConstrainedBox(
                    constraints: BoxConstraints(
                      maxHeight: MediaQuery.of(ctx).size.height * 0.5,
                    ),
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: evaluated.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (_, index) {
                        final entry = evaluated[index];
                        final v = entry.voucher;
                        final elig = entry.eligibility;
                        final code = '${v['code'] ?? ''}';
                        final isPicked =
                            '${_selectedVoucher?['code'] ?? ''}' == code &&
                                code.isNotEmpty;
                        return InkWell(
                          onTap: elig.eligible
                              ? () {
                                  setState(() => _selectedVoucher = v);
                                  _scheduleQuote(immediate: true);
                                  Navigator.pop(ctx);
                                }
                              : null,
                          borderRadius: BorderRadius.circular(12),
                          child: Opacity(
                            opacity: elig.eligible ? 1 : 0.52,
                            child: Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: isPicked
                                    ? const Color(0xFFEAF4EE)
                                    : Colors.white,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: isPicked ? _forest : _border,
                                  width: isPicked ? 1.5 : 1,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Text(
                                              code,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w800,
                                                fontSize: 13.5,
                                                color: _ink,
                                              ),
                                            ),
                                            if (elig.scopedVendorName
                                                .isNotEmpty) ...[
                                              const SizedBox(width: 6),
                                              Flexible(
                                                child: Text(
                                                  '(${elig.scopedVendorName})',
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 11.5,
                                                    color: _forest,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                        if ('${v['title'] ?? ''}'.isNotEmpty)
                                          Padding(
                                            padding:
                                                const EdgeInsets.only(top: 2),
                                            child: Text(
                                              '${v['title']}',
                                              style: const TextStyle(
                                                fontSize: 12,
                                                color: _muted,
                                              ),
                                            ),
                                          ),
                                        const SizedBox(height: 4),
                                        Text(
                                          elig.eligible
                                              ? 'Giảm ${formatCartMoney(entry.discount)}${elig.scopedVendorName.isNotEmpty ? ' (chỉ áp cho ${elig.scopedVendorName})' : ''}'
                                              : elig.reason,
                                          style: TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                            color: elig.eligible
                                                ? _forest
                                                : _danger,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  if (isPicked)
                                    const Icon(
                                      Icons.check_circle,
                                      color: _forest,
                                    ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _submitCheckout() async {
    if (_submitting) return;
    final selected = _store.selectedItems;
    if (selected.isEmpty) {
      setState(() => _submitError = 'Vui lòng chọn ít nhất 1 chuyến để đặt.');
      return;
    }

    final name = _nameController.text.trim();
    final phone = _phoneController.text.trim();
    final digitsOnlyPhone = phone.replaceAll(RegExp(r'\D'), '');
    final email = _emailController.text.trim();
    final pickup = _pickupController.text.trim();

    if (name.isEmpty) {
      setState(() => _submitError = 'Vui lòng nhập họ tên người liên hệ.');
      return;
    }
    if (digitsOnlyPhone.length < 9 || digitsOnlyPhone.length > 15) {
      setState(
        () => _submitError = 'Số điện thoại không hợp lệ (cần 9–15 chữ số).',
      );
      return;
    }
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _submitError = 'Vui lòng nhập email hợp lệ.');
      return;
    }
    if (pickup.isEmpty) {
      setState(() => _submitError = 'Vui lòng nhập điểm đón.');
      return;
    }
    if (!_healthDeclared) {
      setState(
        () => _submitError =
            'Vui lòng xác nhận đủ sức khỏe trekking cho các thành viên.',
      );
      return;
    }
    if (_quoteError != null) {
      setState(() => _submitError = _quoteError);
      return;
    }

    _submitting = true;
    setState(() => _submitError = null);

    try {
      final paidKeys = selected.map((e) => e.key).toList();
      final total = _finalTotal(selected);
      final voucherCode = '${_selectedVoucher?['code'] ?? ''}'.trim();

      final result = await widget.repository.checkoutCart(
        items: selected.map((e) => e.toQuotePayload()).toList(),
        name: name,
        phone: phone,
        email: email,
        pickupLocation: pickup,
        payment: _payment,
        healthDeclared: true,
        voucherCode: voucherCode,
        usePointsDiscount: _usePoints && _userPoints >= 200,
        expectedTotalPrice: _quote != null ? total : null,
      );

      if (!mounted) return;
      if (widget.onCheckoutResult != null) {
        await widget.onCheckoutResult!(result, _payment);
        return;
      }

      if (_payment == BookingPayment.payos) {
        await Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => PaymentPage(
              booking: result,
              repository: widget.repository,
              onPaymentSuccess: () {
                _store.removeItems(paidKeys);
                AuthSession.notifyPointsChanged();
              },
            ),
          ),
        );
      } else {
        await _store.writePendingOrder(
          orderId: result.orderId,
          itemKeys: paidKeys,
          paymentMethod: 'vnpay',
        );
        if (!mounted) return;
        await Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => VNPayPaymentPage(
              booking: result,
              repository: widget.repository,
            ),
          ),
        );
      }
    } catch (error) {
      if (mounted) {
        setState(() => _submitError = _cleanError(error));
      }
    } finally {
      _submitting = false;
      if (mounted) setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _store.items;
    final selected = _store.selectedItems;
    final subtotal = _rawSubtotal(selected);
    final voucherDiscount = _voucherDiscount(selected);
    final pointsDiscount = _pointsDiscount(selected);
    final total = _finalTotal(selected);

    final voucherEligibility = _selectedVoucher == null
        ? null
        : evaluateCartVoucherEligibility(_selectedVoucher, subtotal, selected);

    return Container(
      decoration: const BoxDecoration(
        color: _bg,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.92,
      ),
      child: Column(
        children: [
          _buildHeader(items.length),
          Expanded(
            child: items.isEmpty
                ? _buildEmptyState(context)
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 20),
                    children: [
                      _buildSelectAllBar(items, selected),
                      const SizedBox(height: 10),
                      for (final item in items) ...[
                        _buildCartItemCard(item),
                        const SizedBox(height: 10),
                      ],
                      if (selected.isEmpty)
                        _buildInfoBanner(
                          'Vui lòng chọn ít nhất 1 chuyến để tính giá và thanh toán.',
                          isWarning: true,
                        )
                      else ...[
                        if (_quoteError != null) ...[
                          _buildInfoBanner(_quoteError!, isWarning: true),
                          const SizedBox(height: 10),
                        ],
                        _buildDiscountsCard(
                          selected,
                          voucherDiscount,
                          voucherEligibility,
                        ),
                        const SizedBox(height: 10),
                        _buildContactForm(),
                        const SizedBox(height: 10),
                        _buildPaymentCard(),
                        const SizedBox(height: 10),
                        _buildHealthCheckbox(),
                      ],
                      if (_submitError != null) ...[
                        const SizedBox(height: 10),
                        _buildInfoBanner(_submitError!, isWarning: true),
                      ],
                    ],
                  ),
          ),
          if (items.isNotEmpty)
            _buildBottomBar(
              selected: selected,
              subtotal: subtotal,
              voucherDiscount: voucherDiscount,
              pointsDiscount: pointsDiscount,
              total: total,
            ),
        ],
      ),
    );
  }

  Widget _buildHeader(int count) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 10, 12),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        border: Border(bottom: BorderSide(color: _border)),
      ),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: const Color(0xFFEAF4EE),
              borderRadius: BorderRadius.circular(11),
            ),
            child: const Icon(
              Icons.shopping_cart_outlined,
              color: _forest,
              size: 20,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Giỏ tour ($count)',
                  style: const TextStyle(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: _ink,
                  ),
                ),
                const Text(
                  'Gom nhiều chuyến để thanh toán 1 lần (100%)',
                  style: TextStyle(fontSize: 12, color: _muted),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Đóng giỏ tour',
            onPressed: () => Navigator.of(context).pop(),
            icon: const Icon(Icons.close, color: _ink),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 68,
              height: 68,
              decoration: BoxDecoration(
                color: const Color(0xFFEAF4EE),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Icon(
                Icons.shopping_cart_outlined,
                size: 34,
                color: _forest,
              ),
            ),
            const SizedBox(height: 14),
            const Text(
              'Giỏ hàng đang trống',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w800,
                color: _ink,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Thêm nhiều cung đường trekking để gom thành 1 lượt thanh toán và áp chung voucher.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: _muted, height: 1.4),
            ),
            const SizedBox(height: 18),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(),
              style: FilledButton.styleFrom(backgroundColor: _forest),
              child: const Text('Khám phá tour ngay'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSelectAllBar(
    List<TourCartItem> items,
    List<TourCartItem> selected,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: _border),
      ),
      child: Row(
        children: [
          Checkbox(
            value: _store.allSelected,
            activeColor: _forest,
            onChanged: (checked) =>
                _store.toggleAllSelected(checked ?? false),
          ),
          Expanded(
            child: Text(
              'Chọn tất cả (${selected.length}/${items.length})',
              style: const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 13.5,
                color: _ink,
              ),
            ),
          ),
          TextButton(
            onPressed: () => _store.clear(),
            child: const Text(
              'Xóa giỏ',
              style: TextStyle(color: _danger, fontSize: 12.5),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCartItemCard(TourCartItem item) {
    final lineTotal = _quotedItemSubtotal(item);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: item.selected ? const Color(0xFF9AC5B2) : _border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Checkbox(
                value: item.selected,
                activeColor: _forest,
                visualDensity: VisualDensity.compact,
                onChanged: (val) =>
                    _store.toggleItemSelected(item.key, selected: val),
              ),
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: SizedBox(
                  width: 56,
                  height: 56,
                  child: item.imageUrl.isEmpty
                      ? Container(
                          color: const Color(0xFFEAF4EE),
                          child: const Icon(
                            Icons.terrain_rounded,
                            color: _forest,
                          ),
                        )
                      : Image.network(
                          item.imageUrl,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            color: const Color(0xFFEAF4EE),
                            child: const Icon(
                              Icons.terrain_rounded,
                              color: _forest,
                            ),
                          ),
                        ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            item.title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                              color: _ink,
                            ),
                          ),
                        ),
                        IconButton(
                          tooltip: 'Xóa khỏi giỏ',
                          visualDensity: VisualDensity.compact,
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(),
                          onPressed: () => _store.removeItem(item.key),
                          icon: const Icon(
                            Icons.delete_outline,
                            size: 19,
                            color: _muted,
                          ),
                        ),
                      ],
                    ),
                    if (item.vendorName.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Text(
                          item.vendorName,
                          style: const TextStyle(fontSize: 11.5, color: _muted),
                        ),
                      ),
                    const SizedBox(height: 4),
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          '${item.scheduleDate} · ${item.startTime} - ${item.endTime}',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: _ink,
                          ),
                        ),
                        if (item.isFlashSale)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFDECE8),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: const Text(
                              'Flash Sale',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: _danger,
                              ),
                            ),
                          )
                        else
                          InkWell(
                            onTap: _rescheduling
                                ? null
                                : () => _openReschedulePicker(item),
                            child: const Padding(
                              padding: EdgeInsets.symmetric(
                                horizontal: 4,
                                vertical: 2,
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.calendar_month_outlined,
                                    size: 13.5,
                                    color: _forest,
                                  ),
                                  SizedBox(width: 3),
                                  Text(
                                    'Đổi lịch',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: _forest,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                    Text(
                      'Còn ${item.remainingSlots} chỗ',
                      style: const TextStyle(fontSize: 11.5, color: _muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: 16, color: _border),
          Row(
            children: [
              _GuestStepper(
                label: 'NL',
                value: item.adultsCount,
                canDecrement: item.adultsCount > 1,
                canIncrement: item.totalGuests < item.remainingSlots,
                onChanged: (next) => _store.updateItemCounts(
                  item.key,
                  adultsCount: next,
                ),
              ),
              if (!item.isIndividual) ...[
                const SizedBox(width: 10),
                _GuestStepper(
                  label: 'TE',
                  value: item.effectiveChildrenCount,
                  canDecrement: item.effectiveChildrenCount > 0,
                  canIncrement: item.totalGuests < item.remainingSlots,
                  onChanged: (next) => _store.updateItemCounts(
                    item.key,
                    childrenCount: next,
                  ),
                ),
              ],
              const Spacer(),
              Text(
                formatCartMoney(lineTotal),
                style: const TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w800,
                  color: _ink,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDiscountsCard(
    List<TourCartItem> selected,
    int voucherDiscount,
    CartVoucherEligibility? eligibility,
  ) {
    final code = '${_selectedVoucher?['code'] ?? ''}';
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: _border),
      ),
      child: Column(
        children: [
          Row(
            children: [
              const Icon(
                Icons.confirmation_number_outlined,
                size: 18,
                color: _forest,
              ),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'Voucher áp dụng',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 13.5,
                    color: _ink,
                  ),
                ),
              ),
              TextButton(
                onPressed: () => _openVoucherPicker(selected),
                child: Text(code.isEmpty ? 'Chọn voucher' : 'Đổi ($code)'),
              ),
            ],
          ),
          if (code.isNotEmpty)
            Align(
              alignment: Alignment.centerLeft,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                  eligibility != null && !eligibility.eligible
                      ? eligibility.reason
                      : 'Giảm ${formatCartMoney(voucherDiscount)}${eligibility?.scopedVendorName.isNotEmpty == true ? ' (chỉ áp cho ${eligibility!.scopedVendorName})' : ''}',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: eligibility != null && !eligibility.eligible
                        ? _danger
                        : _forest,
                  ),
                ),
              ),
            ),
          const Divider(height: 12, color: _border),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Đổi 200 RE-Points giảm 40.000 đ (Hiện có: $_userPoints)',
                  style: const TextStyle(fontSize: 12.5, color: _ink),
                ),
              ),
              Switch(
                value: _usePoints,
                activeThumbColor: _forest,
                onChanged: _userPoints >= 200
                    ? (val) {
                        setState(() => _usePoints = val);
                        _scheduleQuote(immediate: true);
                      }
                    : null,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildContactForm() {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: _border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'THÔNG TIN LIÊN HỆ CHUNG',
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.4,
              color: _muted,
            ),
          ),
          const SizedBox(height: 10),
          _field(_nameController, 'Họ và tên'),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: _field(
                  _phoneController,
                  'Số điện thoại',
                  keyboardType: TextInputType.phone,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _field(
                  _emailController,
                  'Email',
                  keyboardType: TextInputType.emailAddress,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          _field(_pickupController, 'Điểm đón'),
        ],
      ),
    );
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    TextInputType? keyboardType,
  }) {
    return TextField(
      controller: controller,
      keyboardType: keyboardType,
      style: const TextStyle(fontSize: 13.5, color: _ink),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(fontSize: 12.5, color: _muted),
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 10,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: _border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: _border),
        ),
      ),
    );
  }

  Widget _buildPaymentCard() {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: _border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'PHƯƠNG THỨC THANH TOÁN 1 LẦN',
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.4,
              color: _muted,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: ChoiceChip(
                  label: const Center(child: Text('VietQR (PayOS)')),
                  selected: _payment == BookingPayment.payos,
                  onSelected: (_) =>
                      setState(() => _payment = BookingPayment.payos),
                  selectedColor: const Color(0xFFEAF4EE),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: ChoiceChip(
                  label: const Center(child: Text('VNPay Sandbox')),
                  selected: _payment == BookingPayment.vnpay,
                  onSelected: (_) =>
                      setState(() => _payment = BookingPayment.vnpay),
                  selectedColor: const Color(0xFFEAF4EE),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildHealthCheckbox() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: _border),
      ),
      child: CheckboxListTile(
        value: _healthDeclared,
        activeColor: _forest,
        controlAffinity: ListTileControlAffinity.leading,
        dense: true,
        title: const Text(
          'Tôi xác nhận tất cả thành viên tham gia các chuyến đi trong giỏ đều đủ sức khỏe trekking.',
          style: TextStyle(fontSize: 12.5, color: _ink),
        ),
        onChanged: (v) => setState(() => _healthDeclared = v ?? false),
      ),
    );
  }

  Widget _buildInfoBanner(String message, {required bool isWarning}) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isWarning ? const Color(0xFFFDECE8) : const Color(0xFFEAF4EE),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isWarning ? const Color(0xFFF5B7AA) : const Color(0xFF9AC5B2),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            isWarning ? Icons.error_outline : Icons.info_outline,
            size: 18,
            color: isWarning ? _danger : _forest,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: TextStyle(
                fontSize: 12.5,
                color: isWarning ? _danger : _ink,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBottomBar({
    required List<TourCartItem> selected,
    required int subtotal,
    required int voucherDiscount,
    required int pointsDiscount,
    required int total,
  }) {
    final canTap = selected.isNotEmpty &&
        !_submitting &&
        !_quoting &&
        _quoteError == null;
    final actionLabel = _store.allSelected
        ? 'Thanh toán cả giỏ · ${formatCartMoney(total)}'
        : 'Thanh toán đã chọn · ${formatCartMoney(total)}';
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: _border)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Tạm tính (${selected.length} chuyến)',
                  style: const TextStyle(fontSize: 12.5, color: _muted),
                ),
                Text(
                  formatCartMoney(subtotal),
                  style: const TextStyle(fontSize: 12.5, color: _ink),
                ),
              ],
            ),
            if (voucherDiscount > 0)
              Padding(
                padding: const EdgeInsets.only(top: 3),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Giảm voucher',
                      style: TextStyle(fontSize: 12.5, color: _forest),
                    ),
                    Text(
                      '-${formatCartMoney(voucherDiscount)}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: _forest,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            if (pointsDiscount > 0)
              Padding(
                padding: const EdgeInsets.only(top: 3),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Đổi RE-Points',
                      style: TextStyle(fontSize: 12.5, color: _forest),
                    ),
                    Text(
                      '-${formatCartMoney(pointsDiscount)}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: _forest,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 6),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Tổng thanh toán',
                  style: TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
                    color: _ink,
                  ),
                ),
                Text(
                  _quoting ? 'Đang tính...' : formatCartMoney(total),
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    color: _danger,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: canTap ? _submitCheckout : null,
                style: FilledButton.styleFrom(
                  backgroundColor: _forest,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                child: _submitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(actionLabel),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _cleanError(Object error) {
    final msg = error.toString();
    if (msg.startsWith('Exception: ')) {
      return msg.substring('Exception: '.length);
    }
    return msg;
  }

  int _asInt(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.round();
    return int.tryParse('${value ?? ''}') ?? 0;
  }
}

class _GuestStepper extends StatelessWidget {
  const _GuestStepper({
    required this.label,
    required this.value,
    required this.canDecrement,
    required this.canIncrement,
    required this.onChanged,
  });

  final String label;
  final int value;
  final bool canDecrement;
  final bool canIncrement;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
      decoration: BoxDecoration(
        color: const Color(0xFFF6F9F7),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFDCE5DF)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            '$label:',
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: Color(0xFF6B7B72),
            ),
          ),
          InkWell(
            onTap: canDecrement ? () => onChanged(value - 1) : null,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              child: Icon(
                Icons.remove,
                size: 16,
                color: canDecrement
                    ? const Color(0xFF1F2B24)
                    : const Color(0xFFC3CEC8),
              ),
            ),
          ),
          Text(
            '$value',
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              color: Color(0xFF1F2B24),
            ),
          ),
          InkWell(
            onTap: canIncrement ? () => onChanged(value + 1) : null,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              child: Icon(
                Icons.add,
                size: 16,
                color: canIncrement
                    ? const Color(0xFF1F2B24)
                    : const Color(0xFFC3CEC8),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
