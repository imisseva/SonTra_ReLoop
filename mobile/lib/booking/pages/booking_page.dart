import 'package:flutter/material.dart';

import '../../tours/domain/entities/tour.dart';
import '../../flash_sales/domain/entities/flash_sale.dart';
import '../../auth/data/services/auth_session.dart';
import '../../tours/data/tour_repository.dart';
import '../data/booking_repository.dart';
import '../data/tour_cart_store.dart';
import '../domain/entities/booking.dart';
import '../domain/usecases/create_booking_use_case.dart';
import '../widgets/cart_icon_button.dart';
import 'payment_page.dart';
import '../../rewards/data/reward_repository.dart';
import 'vnpay_payment_page.dart';

class BookingPage extends StatefulWidget {
  const BookingPage(
      {super.key,
      required this.tour,
      this.initialScheduleId,
      this.flashSaleItem,
      this.repository = const BookingRepository()});

  final Tour tour;
  final String? initialScheduleId;
  final FlashSaleItem? flashSaleItem;
  final BookingRepository repository;

  @override
  State<BookingPage> createState() => _BookingPageState();
}

class _BookingPageState extends State<BookingPage> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameController =
      TextEditingController(text: AuthSession.userName ?? '');
  late final TextEditingController _phoneController =
      TextEditingController(text: AuthSession.userPhone ?? '');
  late final TextEditingController _emailController =
      TextEditingController(text: AuthSession.userEmail ?? '');
  final _voucherController = TextEditingController();
  Map<String, dynamic>? _quote;
  String? _quotedKey;
  bool _applyingVoucher = false;
  String? _voucherError;
  String get _quoteKey =>
      '${widget.tour.id}|${_schedule?.id}|$_adults|$_childCount|${widget.flashSaleItem?.id}|${_voucherController.text.trim()}';
  bool get _hasQuote => _quote != null && _quotedKey == _quoteKey;
  TourSchedule? _schedule;
  List<TourSchedule> _schedules = [];
  int _adults = 1;
  int _children = 0;
  bool get _isFamily => widget.tour.tourType == 'family';
  int get _childCount => _isFamily ? _children : 0;
  bool _loading = false;
  bool _healthDeclared = false;
  final _healthFieldKey = GlobalKey<FormFieldState<bool>>();
  bool _refreshingSchedules = false;
  bool _hasUpcomingSchedules = false;
  BookingPayment _payment = BookingPayment.payos;

  @override
  void initState() {
    super.initState();
    _updateSchedules(widget.tour.schedules);
    for (final schedule in _schedules) {
      if (schedule.id == widget.initialScheduleId) _schedule = schedule;
    }
  }

  @override
  void didUpdateWidget(covariant BookingPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_isFamily) _children = 0;
    if (oldWidget.tour != widget.tour) _updateSchedules(widget.tour.schedules);
  }

  void _updateSchedules(List<TourSchedule> schedules) {
    _hasUpcomingSchedules = schedules.isNotEmpty;
    final byId = <String, TourSchedule>{};
    for (final schedule in schedules) {
      if (schedule.id.isNotEmpty &&
          const ['open', 'almost_full'].contains(schedule.status) &&
          schedule.remainingSlots > 0) {
        byId.putIfAbsent(schedule.id, () => schedule);
      }
    }
    _schedules = byId.values.toList()
      ..sort((a, b) =>
          '${a.date} ${a.startTime}'.compareTo('${b.date} ${b.startTime}'));
    _schedule =
        byId[_schedule?.id] ?? (_schedules.isEmpty ? null : _schedules.first);
  }

  Future<void> _refreshSchedules() async {
    setState(() => _refreshingSchedules = true);
    final tourId = widget.tour.id;
    try {
      final tour = await const TourRepositoryImpl().getTour(tourId);
      if (!mounted || widget.tour.id != tourId) return;
      setState(() => _updateSchedules(tour.schedules));
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('$error'.replaceFirst('Exception: ', ''))));
      }
    } finally {
      if (mounted) setState(() => _refreshingSchedules = false);
    }
  }

  Future<void> _addToCart() async {
    final sched = _schedule;
    if (sched == null) return;
    final schedId = int.tryParse(sched.id) ?? 0;
    if (schedId <= 0 || sched.remainingSlots <= 0) return;

    final flash = widget.flashSaleItem;
    final unitPrice = flash?.promoPrice ??
        (sched.price > 0 ? sched.price : widget.tour.price);
    final maxSlots =
        flash != null && flash.remainingSlots > 0 && flash.remainingSlots < sched.remainingSlots
            ? flash.remainingSlots
            : sched.remainingSlots;

    final result = await TourCartStore.instance.addItem(
      TourCartItem(
        tourId: widget.tour.id,
        scheduleId: schedId,
        title: widget.tour.title,
        imageUrl: widget.tour.imageUrl,
        vendorName: '${widget.tour.vendor['name'] ?? ''}',
        vendorId: int.tryParse('${widget.tour.vendor['id'] ?? ''}'),
        tourType: widget.tour.tourType,
        scheduleDate:
            sched.formattedDate.isNotEmpty ? sched.formattedDate : sched.date,
        startTime: sched.startTime,
        endTime: sched.endTime,
        unitPrice: unitPrice,
        remainingSlots: maxSlots,
        adultsCount: _adults,
        childrenCount: _childCount,
        flashSaleItemId: flash?.id,
      ),
    );
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(result.merged
            ? 'Đã cộng dồn số khách vào lịch này trong giỏ'
            : 'Đã thêm vào giỏ tour'),
        action: SnackBarAction(
          label: 'Xem giỏ',
          onPressed: () => openTourCartSheet(context),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _voucherController.dispose();
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final unitPrice = widget.flashSaleItem?.promoPrice ??
        _schedule?.price ??
        widget.tour.price;
    final subtotal =
        unitPrice * _adults + (unitPrice * 0.7 * _childCount).truncate();
    final total =
        _hasQuote ? (_quote!['grand_total'] as num).toInt() : subtotal;
    return Scaffold(
      backgroundColor: const Color(0xFFF6F8F6),
      appBar: AppBar(
          title: const Text('Chi tiết thanh toán',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          backgroundColor: const Color(0xFFF6F8F6),
          scrolledUnderElevation: 0,
          actions: [
            const Padding(
              padding: EdgeInsets.only(right: 4),
              child: Center(child: CartIconButton(compact: true)),
            ),
            IconButton(
              tooltip: 'Cập nhật lịch khởi hành',
              onPressed:
                  _loading || _refreshingSchedules ? null : _refreshSchedules,
              icon: const Icon(Icons.refresh),
            )
          ]),
      bottomNavigationBar: SafeArea(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: Color(0xFFE6EBE7)))),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(
                      _voucherController.text.trim().isEmpty || _hasQuote
                          ? 'Tổng thanh toán'
                          : 'Tạm tính trước giảm giá',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          fontSize: 12, color: Color(0xFF7C8981)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Text(
                    _money(total),
                    style: const TextStyle(
                        color: Color(0xFFAB3C26),
                        fontSize: 19,
                        fontWeight: FontWeight.w800),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  OutlinedButton.icon(
                    onPressed: _loading ||
                            _refreshingSchedules ||
                            _schedule == null ||
                            (_schedule?.remainingSlots ?? 0) <= 0
                        ? null
                        : _addToCart,
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 13),
                      side: const BorderSide(color: Color(0xFF4E7567)),
                      foregroundColor: const Color(0xFF4E7567),
                    ),
                    icon:
                        const Icon(Icons.add_shopping_cart_outlined, size: 17),
                    label: const Text('Thêm giỏ'),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FilledButton(
                      onPressed: _loading ||
                              _applyingVoucher ||
                              _refreshingSchedules ||
                              _schedule == null
                          ? null
                          : _submit,
                      style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFFAB3C26),
                          padding: const EdgeInsets.symmetric(
                              horizontal: 14, vertical: 13)),
                      child: _loading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(strokeWidth: 2))
                          : const Text(
                              'Tiếp tục thanh toán',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              _section([
                const Text('Tóm tắt chuyến đi',
                    style: TextStyle(fontSize: 12, color: Color(0xFF718078))),
                const SizedBox(height: 8),
                Text(widget.tour.title,
                    style: const TextStyle(
                        fontSize: 19, fontWeight: FontWeight.w800)),
                const SizedBox(height: 14),
                Wrap(crossAxisAlignment: WrapCrossAlignment.center, children: [
                  const Icon(Icons.route_outlined,
                      size: 15, color: Color(0xFF718078)),
                  Text(' ${widget.tour.distanceLabel}   ',
                      style: const TextStyle(
                          color: Color(0xFF718078), fontSize: 12)),
                  const Icon(Icons.schedule,
                      size: 15, color: Color(0xFF718078)),
                  Text(' ${widget.tour.durationHours} giờ',
                      style: const TextStyle(
                          color: Color(0xFF718078), fontSize: 12)),
                  if (widget.flashSaleItem != null) ...[
                    const SizedBox(width: 10),
                    const Chip(
                        label: Text('Flash Sale',
                            style:
                                TextStyle(color: Colors.white, fontSize: 11)),
                        backgroundColor: Color(0xFFAB3C26),
                        side: BorderSide.none,
                        visualDensity: VisualDensity.compact),
                  ],
                ]),
              ]),
              const SizedBox(height: 12),
              _section([
                const Text('Lịch khởi hành',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  key: ValueKey(_schedule?.id),
                  initialValue: _schedule?.id,
                  items: [
                    for (final item in _schedules)
                      DropdownMenuItem(
                          value: item.id,
                          child: Text(
                              '${item.formattedDate}  ${item.startTime} - ${item.endTime}')),
                  ],
                  onChanged: _loading ||
                          _refreshingSchedules ||
                          _schedules.isEmpty
                      ? null
                      : (value) => setState(() => _schedule =
                          _schedules.firstWhere((item) => item.id == value)),
                  decoration: const InputDecoration(
                      border: OutlineInputBorder(),
                      labelText: 'Chọn ngày và giờ'),
                ),
                if (_schedules.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      _hasUpcomingSchedules
                          ? 'Các lịch sắp khởi hành hiện không còn chỗ để đặt.'
                          : 'Đơn vị tổ chức chưa mở lịch sắp khởi hành.',
                      style: const TextStyle(
                          color: Color(0xFF718078), fontSize: 11),
                    ),
                  ),
                const SizedBox(height: 16),
                if (_schedule != null) ...[
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final item
                        in _schedules.where((s) => s.date == _schedule!.date))
                      ChoiceChip(
                        label: Text(
                            '${_shortTime(item.startTime)} – ${_shortTime(item.endTime)}\nCòn ${item.remainingSlots} chỗ'),
                        selected: item.id == _schedule!.id,
                        selectedColor: const Color(0xFFFCEBDD),
                        onSelected: _loading
                            ? null
                            : (_) => setState(() => _schedule = item),
                      ),
                  ]),
                  const SizedBox(height: 18),
                ],
              ]),
              const SizedBox(height: 12),
              _section([
                const Text('Số lượng tham gia',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                Text('Còn $_availableSlots chỗ trống',
                    style: const TextStyle(
                        color: Color(0xFF718078), fontSize: 12)),
                _counter('Người lớn', unitPrice, _adults,
                    (value) => setState(() => _adults = value)),
                if (_isFamily) ...[
                  _counter('Trẻ em', (unitPrice * 0.7).truncate(), _children,
                      (value) => setState(() => _children = value)),
                  const Text('Vé trẻ em bằng 70% giá vé người lớn.',
                      style: TextStyle(fontSize: 12, color: Color(0xFF718078))),
                ],
              ]),
              const SizedBox(height: 12),
              _section([
                const SizedBox(height: 8),
                const Text('Mã giảm giá',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _voucherController,
                  enabled: !_loading,
                  onChanged: (_) => setState(() {
                    _quote = null;
                    _voucherError = null;
                  }),
                  decoration: InputDecoration(
                    labelText: 'Nhập mã voucher',
                    border: const OutlineInputBorder(),
                    prefixIcon: const Icon(Icons.confirmation_num_outlined),
                    errorText: _voucherError,
                    errorMaxLines: 4,
                  ),
                ),
                Wrap(spacing: 8, children: [
                  FilledButton(
                    onPressed: _loading || _applyingVoucher || _schedule == null
                        ? null
                        : () => _applyVoucher(),
                    child:
                        Text(_applyingVoucher ? 'Đang kiểm tra…' : 'Áp dụng'),
                  ),
                  if (_voucherController.text.isNotEmpty)
                    TextButton(
                        onPressed: _loading || _applyingVoucher
                            ? null
                            : () => setState(() {
                                  _voucherController.clear();
                                  _quote = null;
                                  _voucherError = null;
                                }),
                        child: const Text('Bỏ mã')),
                ]),
                TextButton.icon(
                  onPressed: _loading ? null : _chooseVoucher,
                  icon: const Icon(Icons.account_balance_wallet_outlined),
                  label: const Text('Chọn voucher đã lưu'),
                ),
                if (_hasQuote) ...[
                  Text(
                      'Tạm tính: ${_money((_quote!['subtotal'] as num).toInt())}'),
                  Text(
                      'Giảm giá: -${_money((_quote!['discount_amount'] as num).toInt())}',
                      style: const TextStyle(
                          color: Color(0xFF4E7567),
                          fontWeight: FontWeight.w700)),
                  Text('Sau giảm giá: ${_money(total)}'),
                ] else
                  const Text(
                      'Bấm Áp dụng để kiểm tra mã và cập nhật tổng tiền.',
                      style: TextStyle(fontSize: 12)),
                const SizedBox(height: 16),
                const Text('Thông tin khách hàng',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                TextFormField(
                  hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                  controller: _nameController,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Họ và tên',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.person_outline),
                  ),
                  validator: (value) => value == null || value.trim().isEmpty
                      ? 'Vui lòng nhập họ và tên'
                      : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Số điện thoại',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.phone_outlined),
                  ),
                  validator: (value) {
                    final phone = value?.trim() ?? '';
                    if (phone.isEmpty) return 'Vui lòng nhập số điện thoại';
                    final digits = phone.replaceAll(RegExp(r'[^0-9]'), '');
                    if (!RegExp(r'^\+?[0-9 ]+$').hasMatch(phone) ||
                        digits.length < 9 ||
                        digits.length > 15) {
                      return 'Số điện thoại không hợp lệ';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                TextFormField(
                  hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                  controller: _emailController,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.done,
                  decoration: const InputDecoration(
                    labelText: 'Email (không bắt buộc)',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.mail_outline),
                  ),
                  validator: (value) {
                    final email = value?.trim() ?? '';
                    if (email.isNotEmpty && !email.contains('@')) {
                      return 'Email không hợp lệ';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 14),
                if (widget.flashSaleItem != null)
                  Text('Giá Flash Sale: ${_money(unitPrice)}/người'),
                Text(
                    '${_voucherController.text.trim().isEmpty || _hasQuote ? 'Tổng thanh toán' : 'Tạm tính trước giảm giá'}: ${_money(total)}',
                    style: const TextStyle(
                        color: Color(0xFF4E7567),
                        fontSize: 17,
                        fontWeight: FontWeight.w800)),
                const SizedBox(height: 14),
                FormField<bool>(
                  key: _healthFieldKey,
                  initialValue: false,
                  validator: (_) => _healthDeclared
                      ? null
                      : 'Vui lòng xác nhận sức khỏe của tất cả người tham gia.',
                  builder: (field) => Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        controlAffinity: ListTileControlAffinity.leading,
                        value: _healthDeclared,
                        onChanged: _loading
                            ? null
                            : (value) {
                                setState(
                                    () => _healthDeclared = value ?? false);
                                field.didChange(_healthDeclared);
                                field.validate();
                              },
                        title: const Text(
                          'Tôi xác nhận tất cả thành viên trong đoàn đủ sức khỏe tham gia trekking (người lớn ký thay trẻ em).',
                          style: TextStyle(fontSize: 13),
                        ),
                      ),
                      if (field.hasError)
                        Text(field.errorText!,
                            style: TextStyle(
                              color: Theme.of(context).colorScheme.error,
                              fontSize: 12,
                            )),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<BookingPayment>(
                  initialValue: _payment,
                  decoration: const InputDecoration(
                    border: OutlineInputBorder(),
                    labelText: 'Phương thức thanh toán',
                  ),
                  items: const [
                    DropdownMenuItem(
                        value: BookingPayment.payos,
                        child: Text('VietQR (PayOS)')),
                    DropdownMenuItem(
                        value: BookingPayment.vnpay,
                        child: Text('VNPay Sandbox')),
                  ],
                  onChanged: _loading
                      ? null
                      : (value) {
                          if (value != null) setState(() => _payment = value);
                        },
                ),
                const SizedBox(height: 14),
              ]),
            ])
          ],
        ),
      ),
    );
  }

  int get _availableSlots {
    final remaining = _schedule?.remainingSlots ?? 0;
    final offerSlots = widget.flashSaleItem?.remainingSlots;
    return offerSlots != null && offerSlots < remaining
        ? offerSlots
        : remaining;
  }

  Widget _section(List<Widget> children) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFE6EBE7))),
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start, children: children),
      );

  String _shortTime(String value) =>
      value.length >= 5 ? value.substring(0, 5) : value;

  Widget _counter(
          String label, int price, int value, ValueChanged<int> onChanged) =>
      Row(children: [
        Expanded(
            child: Text('$label · ${_money(price)}/vé',
                style: const TextStyle(fontSize: 13))),
        IconButton(
            onPressed: _loading || value <= (label == 'Người lớn' ? 1 : 0)
                ? null
                : () => onChanged(value - 1),
            icon: const Icon(Icons.remove_circle_outline)),
        Text('$value'),
        IconButton(
            onPressed: _loading ||
                    (_schedule != null &&
                        _adults + _childCount >= _availableSlots)
                ? null
                : () => onChanged(value + 1),
            icon: const Icon(Icons.add_circle_outline)),
      ]);

  Future<void> _applyVoucher() async {
    if (_applyingVoucher || _schedule == null) return;
    final key = _quoteKey;
    setState(() {
      _applyingVoucher = true;
      _voucherError = null;
      _quote = null;
    });
    try {
      final quote = await widget.repository.quoteBooking(
        tourId: widget.tour.id,
        scheduleId: _schedule!.id,
        adults: _adults,
        children: _childCount,
        voucherCode: _voucherController.text.trim(),
        campaignItemId: widget.flashSaleItem?.id,
      );
      if (!mounted || key != _quoteKey) return;
      setState(() {
        _quote = quote;
        _quotedKey = key;
      });
    } catch (error) {
      if (!mounted || key != _quoteKey) return;
      final message = '$error'.replaceFirst('Exception: ', '');
      setState(() => _voucherError = message);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    } finally {
      if (mounted) setState(() => _applyingVoucher = false);
    }
  }

  Future<void> _chooseVoucher() async {
    try {
      final vouchers = await const RewardRepository().getVouchers();
      if (!mounted) return;
      final available = vouchers
          .where((v) =>
              v['status'] == 'unused' &&
              v['is_active'] != false &&
              ((num.tryParse('${v['discount_amount']}') ?? 0) > 0 ||
                  (num.tryParse('${v['discount_percent']}') ?? 0) > 0))
          .toList();
      final code = await showModalBottomSheet<String>(
        context: context,
        isScrollControlled: true,
        builder: (sheetContext) => SafeArea(
          child: SizedBox(
            height: MediaQuery.sizeOf(sheetContext).height * 0.6,
            child: Column(children: [
              const Padding(
                  padding: EdgeInsets.all(16),
                  child: Text('Voucher đã lưu',
                      style: TextStyle(
                          fontSize: 18, fontWeight: FontWeight.w700))),
              if (available.isEmpty)
                const Padding(
                    padding: EdgeInsets.all(16),
                    child: Text(
                        'Bạn chưa có mã giảm giá khả dụng. Hãy lưu ưu đãi ở mục Đổi thưởng.')),
              Expanded(
                  child: ListView(children: [
                for (final voucher in available)
                  ListTile(
                    title: Text('${voucher['title'] ?? 'Voucher'}'),
                    subtitle: Text(
                        '${voucher['code']} · ${voucher['discount_badge'] ?? ''}\nHạn dùng: ${voucher['expires_at'] ?? ''}'),
                    trailing: const Icon(Icons.add_circle_outline),
                    onTap: () =>
                        Navigator.pop(sheetContext, '${voucher['code']}'),
                  ),
              ])),
            ]),
          ),
        ),
      );
      if (mounted && code != null) {
        setState(() {
          _voucherController.text = code;
          _quote = null;
        });
        await _applyVoucher();
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('$error')));
      }
    }
  }

  Future<void> _submit() async {
    if (_loading || _applyingVoucher || _schedule == null) return;
    if (!_formKey.currentState!.validate()) {
      if (!_healthDeclared && _healthFieldKey.currentContext != null) {
        await Scrollable.ensureVisible(_healthFieldKey.currentContext!,
            duration: const Duration(milliseconds: 250), alignment: 0.5);
      }
      return;
    }
    if (_voucherController.text.trim().isNotEmpty && !_hasQuote) {
      await _applyVoucher();
      return;
    }
    if (_adults < 1 || _adults + _childCount > _schedule!.remainingSlots) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Cần ít nhất 1 người lớn và số khách không vượt quá số chỗ còn lại.')));
      return;
    }
    final offer = widget.flashSaleItem;
    if (offer != null && _adults + _childCount > offer.remainingSlots) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Flash Sale chỉ còn ${offer.remainingSlots} suất.')));
      return;
    }

    final payment = _payment;
    final schedule = _schedule!;
    final unitPrice = offer?.promoPrice ?? schedule.price;
    final subtotal =
        unitPrice * _adults + (unitPrice * 0.7 * _childCount).truncate();
    final request = BookingRequest(
      tourId: widget.tour.id,
      voucherCode: _voucherController.text.trim(),
      healthDeclared: _healthDeclared,
      campaignItemId: offer?.id,
      payment: payment,
      scheduleId: schedule.id,
      adults: _adults,
      children: _childCount,
      name: _nameController.text.trim(),
      phone: _phoneController.text.trim(),
      email: _emailController.text.trim(),
      pickupLocation: 'Trung tâm Đà Nẵng',
    );
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        scrollable: true,
        title: const Text('Xem lại thông tin đặt tour'),
        content: Text([
          widget.tour.title,
          'Khởi hành: ${schedule.formattedDate} • ${schedule.startTime} – ${schedule.endTime}',
          'Số khách: ${request.adults} người lớn, ${request.children} trẻ em',
          'Họ tên: ${request.name}',
          'Điện thoại: ${request.phone}',
          if (request.email.isNotEmpty) 'Email: ${request.email}',
          'Điểm đón: ${request.pickupLocation}',
          'Đã xác nhận sức khỏe người tham gia',
          if (_hasQuote) ...[
            'Voucher: ${request.voucherCode}',
            'Giảm giá: ${_money((_quote!['discount_amount'] as num).toInt())}',
            'Tổng sau giảm: ${_money((_quote!['grand_total'] as num).toInt())}',
          ] else ...[
            'Tạm tính: ${_money(subtotal)}',
          ],
          'Thanh toán: ${payment == BookingPayment.payos ? 'VietQR (PayOS)' : 'VNPay Sandbox'}',
        ].join('\n\n')),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Chỉnh sửa')),
          FilledButton(
              onPressed: () => Navigator.pop(dialogContext, true),
              child: const Text('Xác nhận đặt tour')),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    setState(() => _loading = true);
    try {
      final result = await CreateBookingUseCase(widget.repository)(request);
      if (mounted) {
        Navigator.pushReplacement(
            context,
            MaterialPageRoute<void>(
                builder: (_) => payment == BookingPayment.vnpay
                    ? VNPayPaymentPage(
                        booking: result, repository: widget.repository)
                    : PaymentPage(
                        booking: result, repository: widget.repository)));
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(error.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _money(int value) =>
      '${value.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.')} đ';
}
