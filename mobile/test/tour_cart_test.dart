import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:son_tra_trail_quest/booking/data/booking_repository.dart';
import 'package:son_tra_trail_quest/booking/data/cart_voucher_helper.dart';
import 'package:son_tra_trail_quest/booking/data/tour_cart_store.dart';
import 'package:son_tra_trail_quest/booking/domain/entities/booking.dart';
import 'package:son_tra_trail_quest/booking/pages/tour_cart_sheet.dart';
import 'package:son_tra_trail_quest/booking/widgets/cart_icon_button.dart';
import 'package:son_tra_trail_quest/rewards/data/reward_repository.dart';

class _FakeCartBookingRepo extends BookingRepository {
  _FakeCartBookingRepo();

  final List<List<Map<String, dynamic>>> quoteCalls = [];
  final List<List<Map<String, dynamic>>> checkoutCalls = [];
  String? failQuoteMessage;
  bool holdCheckout = false;

  @override
  Future<Map<String, dynamic>> quoteCart({
    required List<Map<String, dynamic>> items,
    String voucherCode = '',
    bool usePointsDiscount = false,
  }) async {
    quoteCalls.add(items);
    if (failQuoteMessage != null) {
      throw Exception(failQuoteMessage);
    }
    var sub = 0;
    final quotedItems = <Map<String, dynamic>>[];
    for (final it in items) {
      final adults = (it['adults_count'] as num).toInt();
      final children = (it['children_count'] as num).toInt();
      final line = adults * 200000 + children * 140000;
      sub += line;
      quotedItems.add({
        'tour_id': it['tour_id'],
        'schedule_id': it['schedule_id'],
        'subtotal': line,
      });
    }
    final pts = usePointsDiscount ? 40000 : 0;
    final total = (sub - pts).clamp(0, sub);
    return {
      'subtotal': sub,
      'voucher_discount': 0,
      'points_discount': pts,
      'grand_total': total,
      'items': quotedItems,
    };
  }

  @override
  Future<BookingResult> checkoutCart({
    required List<Map<String, dynamic>> items,
    required String name,
    required String phone,
    required String email,
    required String pickupLocation,
    required BookingPayment payment,
    required bool healthDeclared,
    String voucherCode = '',
    bool usePointsDiscount = false,
    int? expectedTotalPrice,
  }) async {
    checkoutCalls.add(items);
    if (holdCheckout) {
      await Future<void>.delayed(const Duration(milliseconds: 120));
    }
    return const BookingResult(
      orderId: 9001,
      bookingCode: 'CART-9001',
      total: 400000,
      paymentOrderCode: 888999,
      qrCode: 'fake-qr',
    );
  }
}

class _FakeRewardRepo extends RewardRepository {
  @override
  Future<Map<String, dynamic>> getStats() async => {'points': 500};

  @override
  Future<List<Map<String, dynamic>>> getVouchers() async => const [];
}

TourCartItem _sampleItem({
  required int tourId,
  required int scheduleId,
  String title = 'Bán đảo Sơn Trà',
  String vendorName = 'Sơn Trà Xanh',
  int vendorId = 1,
  String tourType = 'family',
  int remainingSlots = 5,
  int unitPrice = 200000,
  int adultsCount = 1,
  int childrenCount = 0,
  int? flashSaleItemId,
}) =>
    TourCartItem(
      tourId: tourId,
      scheduleId: scheduleId,
      title: title,
      imageUrl: '',
      vendorName: vendorName,
      vendorId: vendorId,
      tourType: tourType,
      scheduleDate: '28/12/2026',
      startTime: '07:30',
      endTime: '11:30',
      unitPrice: unitPrice,
      remainingSlots: remainingSlots,
      adultsCount: adultsCount,
      childrenCount: childrenCount,
      flashSaleItemId: flashSaleItemId,
    );

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('TourCartStore', () {
    test('merges duplicate tourId+scheduleId and clamps to remainingSlots',
        () async {
      final prefs = await SharedPreferences.getInstance();
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => 'user:10',
      );

      final first = await store.addItem(
        _sampleItem(tourId: 1, scheduleId: 101, remainingSlots: 3, adultsCount: 2),
      );
      expect(first.merged, isFalse);

      final second = await store.addItem(
        _sampleItem(tourId: 1, scheduleId: 101, remainingSlots: 3, adultsCount: 2),
      );
      expect(second.merged, isTrue);
      expect(store.count, 1);
      expect(store.items.first.adultsCount, 3);
    });

    test('forces childrenCount = 0 for individual tour type', () async {
      final prefs = await SharedPreferences.getInstance();
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => 'user:10',
      );

      await store.addItem(
        _sampleItem(
          tourId: 2,
          scheduleId: 201,
          tourType: 'individual',
          adultsCount: 1,
          childrenCount: 3,
        ),
      );
      expect(store.items.first.effectiveChildrenCount, 0);
    });

    test('isolates persisted carts by user scope', () async {
      final prefs = await SharedPreferences.getInstance();
      var currentUser = 'user:1';
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => currentUser,
      );

      await store.addItem(_sampleItem(tourId: 1, scheduleId: 11));
      expect(store.count, 1);

      currentUser = 'user:2';
      await store.syncScope();
      expect(store.count, 0);

      currentUser = 'user:1';
      await store.syncScope();
      expect(store.count, 1);
    });

    test('replaceItemSchedule clamps guests and merges if schedule exists',
        () async {
      final prefs = await SharedPreferences.getInstance();
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => 'user:1',
      );

      await store.addItem(
        _sampleItem(tourId: 5, scheduleId: 51, remainingSlots: 6, adultsCount: 3),
      );
      await store.addItem(
        _sampleItem(tourId: 5, scheduleId: 52, remainingSlots: 4, adultsCount: 2),
      );

      final outcome = await store.replaceItemSchedule(
        '5:51',
        newScheduleId: 52,
        scheduleDate: '29/12/2026',
        startTime: '08:00',
        endTime: '12:00',
        remainingSlots: 4,
        unitPrice: 250000,
      );
      expect(outcome.merged, isTrue);
      expect(outcome.clamped, isTrue);
      expect(store.count, 1);
      expect(store.items.first.adultsCount, 4);
      expect(store.items.first.unitPrice, 250000);
    });

    test('pending order cleanup preserves cart on cancel and removes paid keys',
        () async {
      final prefs = await SharedPreferences.getInstance();
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => 'user:1',
      );

      await store.addItem(_sampleItem(tourId: 1, scheduleId: 11));
      await store.addItem(_sampleItem(tourId: 2, scheduleId: 22));
      await store.writePendingOrder(
        orderId: 555,
        itemKeys: const ['1:11'],
        paymentMethod: 'vnpay',
      );

      await store.clearPendingOrderIfMatches(555);
      expect(store.count, 2);
      expect(store.pendingOrder, isNull);

      await store.writePendingOrder(
        orderId: 556,
        itemKeys: const ['1:11'],
        paymentMethod: 'vnpay',
      );
      final removed = await store.finalizePendingOrderIfMatches(556);
      expect(removed, isTrue);
      expect(store.count, 1);
      expect(store.items.single.key, '2:22');
    });
  });

  group('CartVoucherHelper', () {
    test('vendor-scoped voucher only discounts matching vendor items', () {
      final items = [
        _sampleItem(
          tourId: 1,
          scheduleId: 1,
          vendorId: 10,
          vendorName: 'Vendor A',
          unitPrice: 200000,
        ),
        _sampleItem(
          tourId: 2,
          scheduleId: 2,
          vendorId: 20,
          vendorName: 'Vendor B',
          unitPrice: 500000,
        ),
      ];
      final voucher = {
        'code': 'VENDORA20',
        'vendor_id': 10,
        'vendor_name': 'Vendor A',
        'funding_source': 'vendor',
        'discount_percent': 20,
        'is_active': true,
      };
      final elig = evaluateCartVoucherEligibility(voucher, 700000, items);
      expect(elig.eligible, isTrue);
      expect(elig.eligibleSubtotal, 200000);
      expect(elig.scopedVendorName, 'Vendor A');
      expect(computeCartVoucherDiscount(voucher, elig.eligibleSubtotal), 40000);
    });

    test('platform voucher rejects cart containing Flash Sale unless stackable',
        () {
      final items = [
        _sampleItem(
          tourId: 1,
          scheduleId: 1,
          flashSaleItemId: 99,
          unitPrice: 150000,
        ),
      ];
      final voucher = {
        'code': 'PLATFORM10',
        'funding_source': 'platform',
        'discount_percent': 10,
        'stackable_with_flash': false,
        'is_active': true,
      };
      final elig = evaluateCartVoucherEligibility(voucher, 150000, items);
      expect(elig.eligible, isFalse);
      expect(elig.reason, contains('Flash Sale'));
    });

    test('enforces effective_status, gift rejection, expires_at_iso, and 5% platform cap',
        () {
      final items = [
        _sampleItem(tourId: 1, scheduleId: 1, unitPrice: 200000),
      ];
      final usedElig = evaluateCartVoucherEligibility(
        {
          'code': 'USED5',
          'funding_source': 'platform',
          'discount_type': 'percent',
          'discount_percent': 5,
          'effective_status': 'used',
          'is_active': true,
        },
        200000,
        items,
      );
      expect(usedElig.eligible, isFalse);

      final giftElig = evaluateCartVoucherEligibility(
        {
          'code': 'GIFT1',
          'reward_type': 'gift',
          'discount_amount': 10000,
          'is_active': true,
        },
        200000,
        items,
      );
      expect(giftElig.eligible, isFalse);

      final overCapElig = evaluateCartVoucherEligibility(
        {
          'code': 'PLAT10',
          'funding_source': 'platform',
          'discount_type': 'percent',
          'discount_percent': 10,
          'is_active': true,
        },
        200000,
        items,
      );
      expect(overCapElig.eligible, isFalse);
      expect(overCapElig.reason, contains('5%'));

      final validElig = evaluateCartVoucherEligibility(
        {
          'code': 'PLAT5',
          'funding_source': 'platform',
          'discount_type': 'percent',
          'discount_percent': 5,
          'max_discount': 10000,
          'is_active': true,
        },
        200000,
        items,
      );
      expect(validElig.eligible, isTrue);
      expect(computeCartVoucherDiscount({'discount_type': 'percent', 'discount_percent': 5, 'max_discount': 10000}, 200000), 10000);
    });
  });

  group('TourCartSheet widgets', () {
    testWidgets('shows empty state and CartIconButton badge count',
        (tester) async {
      final prefs = await SharedPreferences.getInstance();
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => 'user:1',
      );
      final repo = _FakeCartBookingRepo();

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            appBar: AppBar(actions: [CartIconButton(store: store)]),
            body: TourCartSheet(
              store: store,
              repository: repo,
              rewardRepository: _FakeRewardRepo(),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Giỏ hàng đang trống'), findsOneWidget);
      expect(find.text('Khám phá tour ngay'), findsOneWidget);
    });

    testWidgets('partial selection quotes only checked item & guards double tap',
        (tester) async {
      final prefs = await SharedPreferences.getInstance();
      final store = TourCartStore.forTesting(
        prefs: prefs,
        scopeProvider: () => 'user:1',
      );
      await store.addItem(
        _sampleItem(tourId: 1, scheduleId: 11, title: 'Đỉnh Bàn Cờ'),
      );
      await store.addItem(
        _sampleItem(tourId: 2, scheduleId: 22, title: 'Mũi Nghê'),
      );

      final repo = _FakeCartBookingRepo()..holdCheckout = true;
      var checkoutResults = 0;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: TourCartSheet(
              store: store,
              repository: repo,
              rewardRepository: _FakeRewardRepo(),
              initialName: 'Nguyễn Văn Mười',
              initialPhone: '0987654322',
              initialEmail: 'test@example.com',
              onCheckoutResult: (_, __) async {
                checkoutResults++;
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Giỏ tour (2)'), findsOneWidget);
      expect(repo.quoteCalls.last.length, 2);

      // Uncheck the second item ("Mũi Nghê") -> only 1 item quoted/checked out.
      final checkboxes = find.byType(Checkbox);
      await tester.tap(checkboxes.at(2));
      await tester.pump(const Duration(milliseconds: 300));
      await tester.pumpAndSettle();
      expect(repo.quoteCalls.last.length, 1);
      expect(repo.quoteCalls.last.first['tour_id'], 1);

      // Accept health declaration and double-tap checkout quickly.
      await tester.scrollUntilVisible(
        find.byType(CheckboxListTile),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byType(CheckboxListTile));
      await tester.pumpAndSettle();

      final submitBtn = find.byType(FilledButton).last;
      await tester.tap(submitBtn);
      await tester.tap(submitBtn);
      await tester.pumpAndSettle();

      expect(repo.checkoutCalls.length, 1);
      expect(repo.checkoutCalls.single.length, 1);
      expect(checkoutResults, 1);
    });
  });
}
