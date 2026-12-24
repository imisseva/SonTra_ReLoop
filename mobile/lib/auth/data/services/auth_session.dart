import 'package:flutter/foundation.dart';

import 'remembered_login_service.dart';

class AuthSession {
  AuthSession._();

  static String? accessToken;
  static String? refreshToken;
  static String? userId;
  static bool get isGuide => userRole == 'guide';
  static bool get isVendor =>
      userRole == 'vendor_admin' || userRole == 'vendor';
  static String? userName;
  static String? userEmail;
  static String? userPhone;
  static String? userRole;
  static String? avatarUrl;
  static final pointsRevision = ValueNotifier<int>(0);
  static final expiredRevision = ValueNotifier<int>(0);
  static const _remembered = RememberedLoginService();
  static bool? _rememberedVendor;
  static int _generation = 0;
  static int get generation => _generation;
  static Future<void>? _storageWrite;

  static void notifyPointsChanged() => pointsRevision.value++;

  static void clear() {
    _generation++;
    _rememberedVendor = null;
    accessToken = null;
    refreshToken = null;
    userId = null;
    userName = null;
    userEmail = null;
    userPhone = null;
    userRole = null;
    avatarUrl = null;
  }

  static Future<void> signOut({bool expired = false}) {
    final vendor = _rememberedVendor;
    clear();
    final generation = _generation;
    final deleted = vendor == null
        ? Future.value()
        : _write(() => _remembered.clear(vendor: vendor));
    return deleted.whenComplete(() {
      if (expired && generation == _generation) expiredRevision.value++;
    });
  }

  static Future<void> remember({required bool vendor}) {
    final refresh = refreshToken;
    if (refresh == null) {
      throw StateError('Máy chủ chưa cấp mã làm mới phiên đăng nhập.');
    }
    _rememberedVendor = vendor;
    return _write(() => _remembered.save(refresh, vendor: vendor));
  }

  static Future<void> updateTokens(String access, String? refresh) async {
    accessToken = access;
    if (refresh == null || refresh == refreshToken) return;
    refreshToken = refresh;
    final vendor = _rememberedVendor;
    if (vendor != null) {
      await _write(() => _remembered.save(refresh, vendor: vendor));
    }
  }

  static Future<void> _write(Future<void> Function() operation) async {
    final previous = _storageWrite;
    final result = previous == null
        ? Future<void>.sync(operation)
        : previous.then((_) => operation());
    final tail = result.catchError((Object _) {});
    _storageWrite = tail;
    try {
      await result;
    } finally {
      if (identical(_storageWrite, tail)) _storageWrite = null;
    }
  }

  static String? start(Map<String, dynamic> response) {
    final token = response['access'];
    final user = response['user'];
    if (token is! String || token.trim().isEmpty || user is! Map) {
      throw Exception('Máy chủ chưa trả về phiên đăng nhập hợp lệ.');
    }
    final id = user['id'];
    final identity = (id is int ? '$id' : _text(id)) ?? _text(user['email']);
    if (identity == null) {
      throw Exception('Máy chủ chưa trả về thông tin tài khoản hợp lệ.');
    }
    clear();
    accessToken = token;
    refreshToken = _text(response['refresh']);
    userId = identity;
    updateUser(Map<String, dynamic>.from(user));
    return userName;
  }

  static void updateUser(Map<String, dynamic> user) {
    avatarUrl = _text(user['avatar_url']);
    userName = _text(user['name']);
    userEmail = _text(user['email']);
    userPhone = _text(user['phone']);
    userRole = _text(user['role']);
  }

  static String? _text(dynamic value) =>
      value is String && value.trim().isNotEmpty ? value.trim() : null;

  static Map<String, String> get headers => {
        'Content-Type': 'application/json',
        if (accessToken != null && accessToken!.isNotEmpty)
          'Authorization': 'Bearer $accessToken',
      };
}
