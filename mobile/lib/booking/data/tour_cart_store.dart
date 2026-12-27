import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';

/// A single tour + schedule line item stored in the user's tour cart.
class TourCartItem {
  TourCartItem({
    required this.tourId,
    required this.scheduleId,
    required this.title,
    required this.imageUrl,
    required this.vendorName,
    this.vendorId,
    required this.tourType,
    required this.scheduleDate,
    required this.startTime,
    required this.endTime,
    required this.unitPrice,
    int? childPrice,
    required this.remainingSlots,
    int adultsCount = 1,
    int childrenCount = 0,
    this.flashSaleItemId,
    this.selected = true,
  })  : childPrice = childPrice ?? _defaultChildPrice(unitPrice, tourType),
        adultsCount = _normalizeAdults(adultsCount, remainingSlots),
        childrenCount = _normalizeChildren(
          childrenCount,
          _normalizeAdults(adultsCount, remainingSlots),
          remainingSlots,
          tourType,
        );

  final int tourId;
  final int scheduleId;
  final String title;
  final String imageUrl;
  final String vendorName;
  final int? vendorId;
  final String tourType;
  final String scheduleDate;
  final String startTime;
  final String endTime;
  final int unitPrice;
  final int childPrice;
  final int remainingSlots;
  final int adultsCount;
  final int childrenCount;
  final int? flashSaleItemId;
  final bool selected;

  String get key => '$tourId:$scheduleId';
  bool get isIndividual => tourType == 'individual';
  bool get isFlashSale => flashSaleItemId != null;
  int get effectiveChildrenCount => isIndividual ? 0 : childrenCount;
  int get totalGuests => adultsCount + effectiveChildrenCount;

  int get subtotal =>
      (adultsCount * unitPrice) + (effectiveChildrenCount * childPrice);

  static int _defaultChildPrice(int unitPrice, String tourType) {
    if (tourType == 'individual') return 0;
    return (unitPrice * 0.7).round();
  }

  static int _normalizeAdults(int raw, int remainingSlots) {
    final safeMax = remainingSlots > 0 ? remainingSlots : 99;
    return raw.clamp(1, safeMax);
  }

  static int _normalizeChildren(
    int raw,
    int adults,
    int remainingSlots,
    String tourType,
  ) {
    if (tourType == 'individual') return 0;
    final safeMax = remainingSlots > 0 ? max(0, remainingSlots - adults) : 99;
    return raw.clamp(0, safeMax);
  }

  TourCartItem copyWith({
    int? tourId,
    int? scheduleId,
    String? title,
    String? imageUrl,
    String? vendorName,
    int? vendorId,
    String? tourType,
    String? scheduleDate,
    String? startTime,
    String? endTime,
    int? unitPrice,
    int? childPrice,
    int? remainingSlots,
    int? adultsCount,
    int? childrenCount,
    int? flashSaleItemId,
    bool? selected,
  }) {
    final nextTourType = tourType ?? this.tourType;
    final nextSlots = remainingSlots ?? this.remainingSlots;
    final nextAdults = adultsCount ?? this.adultsCount;
    final nextChildren = childrenCount ?? this.childrenCount;
    return TourCartItem(
      tourId: tourId ?? this.tourId,
      scheduleId: scheduleId ?? this.scheduleId,
      title: title ?? this.title,
      imageUrl: imageUrl ?? this.imageUrl,
      vendorName: vendorName ?? this.vendorName,
      vendorId: vendorId ?? this.vendorId,
      tourType: nextTourType,
      scheduleDate: scheduleDate ?? this.scheduleDate,
      startTime: startTime ?? this.startTime,
      endTime: endTime ?? this.endTime,
      unitPrice: unitPrice ?? this.unitPrice,
      childPrice: childPrice ?? this.childPrice,
      remainingSlots: nextSlots,
      adultsCount: nextAdults,
      childrenCount: nextChildren,
      flashSaleItemId: flashSaleItemId ?? this.flashSaleItemId,
      selected: selected ?? this.selected,
    );
  }

  Map<String, dynamic> toQuotePayload() => {
        'tour_id': tourId,
        'schedule_id': scheduleId,
        'adults_count': adultsCount,
        'children_count': effectiveChildrenCount,
        if (flashSaleItemId != null) 'flash_sale_item_id': flashSaleItemId,
      };

  Map<String, dynamic> toJson() => {
        'tourId': tourId,
        'scheduleId': scheduleId,
        'title': title,
        'imageUrl': imageUrl,
        'vendorName': vendorName,
        'vendorId': vendorId,
        'tourType': tourType,
        'scheduleDate': scheduleDate,
        'startTime': startTime,
        'endTime': endTime,
        'unitPrice': unitPrice,
        'childPrice': childPrice,
        'remainingSlots': remainingSlots,
        'adultsCount': adultsCount,
        'childrenCount': effectiveChildrenCount,
        'flashSaleItemId': flashSaleItemId,
        'selected': selected,
      };

  factory TourCartItem.fromJson(Map<String, dynamic> json) {
    int asInt(dynamic v, [int fallback = 0]) {
      if (v is int) return v;
      if (v is num) return v.round();
      return int.tryParse('${v ?? ''}') ?? fallback;
    }

    final unit = max(0, asInt(json['unitPrice']));
    final type = '${json['tourType'] ?? 'individual'}';
    final rawChild = json['childPrice'];
    return TourCartItem(
      tourId: asInt(json['tourId']),
      scheduleId: asInt(json['scheduleId']),
      title: '${json['title'] ?? ''}',
      imageUrl: '${json['imageUrl'] ?? ''}',
      vendorName: '${json['vendorName'] ?? ''}',
      vendorId: json['vendorId'] == null ? null : asInt(json['vendorId']),
      tourType: type,
      scheduleDate: '${json['scheduleDate'] ?? ''}',
      startTime: '${json['startTime'] ?? ''}',
      endTime: '${json['endTime'] ?? ''}',
      unitPrice: unit,
      childPrice: rawChild == null ? null : max(0, asInt(rawChild)),
      remainingSlots: max(0, asInt(json['remainingSlots'], 1)),
      adultsCount: asInt(json['adultsCount'], 1),
      childrenCount: asInt(json['childrenCount']),
      flashSaleItemId: json['flashSaleItemId'] == null
          ? null
          : asInt(json['flashSaleItemId']),
      selected: json['selected'] is bool ? json['selected'] as bool : true,
    );
  }
}

/// Persistent per-account tour cart store backing the bottom sheet and badges.
class TourCartStore extends ChangeNotifier {
  TourCartStore._({SharedPreferences? prefsOverride, String Function()? scopeFn})
      : _prefsOverride = prefsOverride,
        _scopeFn = scopeFn;

  @visibleForTesting
  factory TourCartStore.forTesting({
    SharedPreferences? prefs,
    String Function()? scopeProvider,
  }) =>
      TourCartStore._(prefsOverride: prefs, scopeFn: scopeProvider);

  static final TourCartStore instance = TourCartStore._();

  static const _cartPrefix = 'sontra_tour_cart_v1:';
  static const _pendingOrderPrefix = 'sontra_pending_cart_order_v1:';

  final SharedPreferences? _prefsOverride;
  final String Function()? _scopeFn;

  List<TourCartItem> _items = <TourCartItem>[];
  Map<String, dynamic>? _pendingOrder;
  String? _loadedScope;

  List<TourCartItem> get items => List.unmodifiable(_items);
  List<TourCartItem> get selectedItems =>
      List.unmodifiable(_items.where((item) => item.selected));
  int get count => _items.length;
  int get selectedCount => _items.where((item) => item.selected).length;
  bool get isEmpty => _items.isEmpty;
  bool get allSelected =>
      _items.isNotEmpty && _items.every((item) => item.selected);
  Map<String, dynamic>? get pendingOrder =>
      _pendingOrder == null ? null : Map.unmodifiable(_pendingOrder!);

  String _currentScope() {
    final scopeFn = _scopeFn;
    if (scopeFn != null) return scopeFn();
    final uid = AuthSession.userId?.trim();
    if (uid != null && uid.isNotEmpty) return 'user:$uid';
    return 'guest';
  }

  Future<SharedPreferences?> _prefs() async {
    if (_prefsOverride != null) return _prefsOverride;
    try {
      return await SharedPreferences.getInstance();
    } catch (_) {
      return null;
    }
  }

  /// Reloads items if the authenticated user scope changed since last read.
  Future<void> syncScope({bool forceReload = false}) async {
    final scope = _currentScope();
    if (!forceReload && _loadedScope == scope) return;

    final prefs = await _prefs();
    final rawCart = prefs?.getString('$_cartPrefix$scope');
    final parsed = <TourCartItem>[];
    if (rawCart != null && rawCart.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawCart);
        if (decoded is List) {
          for (final entry in decoded) {
            if (entry is Map) {
              final item = TourCartItem.fromJson(
                Map<String, dynamic>.from(entry),
              );
              if (item.tourId > 0 && item.scheduleId > 0) {
                parsed.add(item);
              }
            }
          }
        }
      } catch (_) {
        // Ignore corrupt local cache rather than crashing UI.
      }
    }

    Map<String, dynamic>? pending;
    final rawPending = prefs?.getString('$_pendingOrderPrefix$scope');
    if (rawPending != null && rawPending.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawPending);
        if (decoded is Map) {
          pending = Map<String, dynamic>.from(decoded);
        }
      } catch (_) {}
    }

    _items = parsed;
    _pendingOrder = pending;
    _loadedScope = scope;
    notifyListeners();
  }

  Future<void> _saveCart() async {
    final scope = _currentScope();
    _loadedScope = scope;
    final prefs = await _prefs();
    await prefs?.setString(
      '$_cartPrefix$scope',
      jsonEncode(_items.map((e) => e.toJson()).toList()),
    );
    notifyListeners();
  }

  Future<void> _savePendingOrder(Map<String, dynamic>? pending) async {
    final scope = _currentScope();
    _loadedScope = scope;
    _pendingOrder = pending;
    final prefs = await _prefs();
    final key = '$_pendingOrderPrefix$scope';
    if (pending == null) {
      await prefs?.remove(key);
    } else {
      await prefs?.setString(key, jsonEncode(pending));
    }
    notifyListeners();
  }

  Future<({bool merged, TourCartItem item})> addItem(
    TourCartItem incoming,
  ) async {
    await syncScope();
    final index = _items.indexWhere((e) => e.key == incoming.key);
    if (index >= 0) {
      final existing = _items[index];
      final maxSlots = max(
        1,
        incoming.remainingSlots > 0
            ? incoming.remainingSlots
            : existing.remainingSlots,
      );
      final mergedAdults =
          (existing.adultsCount + incoming.adultsCount).clamp(1, maxSlots).toInt();
      final mergedChildren = incoming.isIndividual
          ? 0
          : (existing.effectiveChildrenCount + incoming.effectiveChildrenCount)
              .clamp(0, max(0, maxSlots - mergedAdults))
              .toInt();
      final updated = existing.copyWith(
        title: incoming.title,
        imageUrl: incoming.imageUrl,
        vendorName: incoming.vendorName,
        vendorId: incoming.vendorId,
        tourType: incoming.tourType,
        scheduleDate: incoming.scheduleDate,
        startTime: incoming.startTime,
        endTime: incoming.endTime,
        unitPrice: incoming.unitPrice,
        childPrice: incoming.childPrice,
        remainingSlots: maxSlots,
        adultsCount: mergedAdults,
        childrenCount: mergedChildren,
        flashSaleItemId: incoming.flashSaleItemId,
        selected: true,
      );
      _items[index] = updated;
      await _saveCart();
      return (merged: true, item: updated);
    }

    final created = incoming.copyWith(selected: true);
    _items.add(created);
    await _saveCart();
    return (merged: false, item: created);
  }

  Future<void> updateItemCounts(
    String key, {
    int? adultsCount,
    int? childrenCount,
  }) async {
    await syncScope();
    final index = _items.indexWhere((e) => e.key == key);
    if (index < 0) return;
    final current = _items[index];
    final maxSlots = current.remainingSlots > 0 ? current.remainingSlots : 99;
    final nextAdults =
        (adultsCount ?? current.adultsCount).clamp(1, maxSlots).toInt();
    final nextChildren = current.isIndividual
        ? 0
        : (childrenCount ?? current.effectiveChildrenCount)
            .clamp(0, max(0, maxSlots - nextAdults))
            .toInt();
    _items[index] = current.copyWith(
      adultsCount: nextAdults,
      childrenCount: nextChildren,
    );
    await _saveCart();
  }

  Future<void> toggleItemSelected(String key, {bool? selected}) async {
    await syncScope();
    final index = _items.indexWhere((e) => e.key == key);
    if (index < 0) return;
    final current = _items[index];
    _items[index] = current.copyWith(selected: selected ?? !current.selected);
    await _saveCart();
  }

  Future<void> toggleAllSelected(bool selected) async {
    await syncScope();
    if (_items.isEmpty) return;
    _items = _items.map((e) => e.copyWith(selected: selected)).toList();
    await _saveCart();
  }

  Future<({bool merged, bool clamped, TourCartItem item})> replaceItemSchedule(
    String oldKey, {
    required int newScheduleId,
    required String scheduleDate,
    required String startTime,
    required String endTime,
    required int remainingSlots,
    required int unitPrice,
    int? childPrice,
  }) async {
    await syncScope();
    final oldIndex = _items.indexWhere((e) => e.key == oldKey);
    if (oldIndex < 0) {
      throw StateError('Không tìm thấy chuyến đi trong giỏ hàng.');
    }
    final current = _items[oldIndex];
    final maxSlots = max(1, remainingSlots);
    final existingTargetIndex = _items.indexWhere(
      (e) =>
          e.tourId == current.tourId &&
          e.scheduleId == newScheduleId &&
          e.key != oldKey,
    );

    if (existingTargetIndex >= 0) {
      final target = _items[existingTargetIndex];
      final desiredAdults = target.adultsCount + current.adultsCount;
      final desiredChildren = target.effectiveChildrenCount +
          current.effectiveChildrenCount;
      final adults = desiredAdults.clamp(1, maxSlots).toInt();
      final children = current.isIndividual
          ? 0
          : desiredChildren.clamp(0, max(0, maxSlots - adults)).toInt();
      final clamped = adults < desiredAdults || children < desiredChildren;
      final mergedItem = target.copyWith(
        scheduleDate: scheduleDate,
        startTime: startTime,
        endTime: endTime,
        unitPrice: unitPrice,
        childPrice: childPrice ?? TourCartItem._defaultChildPrice(unitPrice, current.tourType),
        remainingSlots: maxSlots,
        adultsCount: adults,
        childrenCount: children,
        selected: target.selected || current.selected,
      );
      _items[existingTargetIndex] = mergedItem;
      _items.removeAt(oldIndex);
      await _saveCart();
      return (merged: true, clamped: clamped, item: mergedItem);
    }

    final adults = current.adultsCount.clamp(1, maxSlots).toInt();
    final children = current.isIndividual
        ? 0
        : current.effectiveChildrenCount
            .clamp(0, max(0, maxSlots - adults))
            .toInt();
    final clamped =
        adults < current.adultsCount || children < current.effectiveChildrenCount;
    final updated = current.copyWith(
      scheduleId: newScheduleId,
      scheduleDate: scheduleDate,
      startTime: startTime,
      endTime: endTime,
      unitPrice: unitPrice,
      childPrice: childPrice ?? TourCartItem._defaultChildPrice(unitPrice, current.tourType),
      remainingSlots: maxSlots,
      adultsCount: adults,
      childrenCount: children,
    );
    _items[oldIndex] = updated;
    await _saveCart();
    return (merged: false, clamped: clamped, item: updated);
  }

  Future<void> removeItem(String key) async {
    await syncScope();
    final before = _items.length;
    _items.removeWhere((e) => e.key == key);
    if (_items.length != before) {
      await _saveCart();
    }
  }

  Future<void> removeItems(Iterable<String> keys) async {
    await syncScope();
    final keySet = keys.toSet();
    if (keySet.isEmpty) return;
    final before = _items.length;
    _items.removeWhere((e) => keySet.contains(e.key));
    if (_items.length != before) {
      await _saveCart();
    }
  }

  Future<void> clear() async {
    await syncScope();
    _items = <TourCartItem>[];
    await _saveCart();
  }

  Future<void> writePendingOrder({
    required int orderId,
    required List<String> itemKeys,
    required String paymentMethod,
  }) async {
    await syncScope();
    await _savePendingOrder({
      'orderId': orderId,
      'itemKeys': itemKeys,
      'paymentMethod': paymentMethod,
    });
  }

  /// Removes paid items only when payment gateway confirmation matches orderId.
  Future<bool> finalizePendingOrderIfMatches(int orderId) async {
    await syncScope();
    final pending = _pendingOrder;
    if (pending == null) return false;
    final storedId = int.tryParse('${pending['orderId'] ?? ''}');
    if (storedId != orderId) return false;
    final rawKeys = pending['itemKeys'];
    final keys = rawKeys is List ? rawKeys.map((e) => '$e').toList() : <String>[];
    await removeItems(keys);
    await _savePendingOrder(null);
    return true;
  }

  Future<void> clearPendingOrderIfMatches(int orderId) async {
    await syncScope();
    final pending = _pendingOrder;
    if (pending == null) return;
    final storedId = int.tryParse('${pending['orderId'] ?? ''}');
    if (storedId != orderId) return;
    await _savePendingOrder(null);
  }
}
