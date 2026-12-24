import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class RememberedLoginService {
  const RememberedLoginService({
    FlutterSecureStorage storage = const FlutterSecureStorage(),
  }) : _storage = storage;

  final FlutterSecureStorage _storage;

  String _key(bool vendor) => 'refresh_session_${vendor ? 'vendor' : 'user'}';

  Future<void> removeLegacyPasswords() async {
    await _storage.delete(key: 'remembered_login_user');
    await _storage.delete(key: 'remembered_login_vendor');
  }

  Future<String?> read({required bool vendor}) =>
      _storage.read(key: _key(vendor));

  Future<void> save(String refreshToken, {required bool vendor}) =>
      _storage.write(key: _key(vendor), value: refreshToken);

  Future<void> clear({required bool vendor}) =>
      _storage.delete(key: _key(vendor));
}
