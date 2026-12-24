import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

class PrivateCache {
  static const _storage = FlutterSecureStorage();
  static Future<void>? _migration;

  static Future<void> migratePreferences() =>
      _migration ??= _migrate().catchError((Object _) {
        // Existing preferences can be retried on the next launch. New writes
        // still go directly to secure storage.
      });

  static Future<void> _migrate() async {
    final prefs = await SharedPreferences.getInstance();
    for (final key in prefs.getKeys()) {
      if (key.startsWith('chat_group_seen_')) {
        await prefs.remove(key);
      } else if (key.startsWith('field_queue_') ||
          key.startsWith('field_trips_') ||
          key.startsWith('field_cache_') ||
          key.startsWith('chat_session_')) {
        if (key.endsWith('_anonymous') ||
            key.startsWith('field_trips_anonymous_') ||
            key.startsWith('field_cache_anonymous_')) {
          await prefs.remove(key);
          continue;
        }
        final value = prefs.getString(key);
        if (value != null && await _storage.read(key: key) == null) {
          await _storage.write(key: key, value: value);
        }
        await prefs.remove(key);
      }
    }
  }

  static Future<String?> read(String key) async {
    await _migration;
    return _storage.read(key: key);
  }

  static Future<void> write(String key, String value) async {
    await _migration;
    await _storage.write(key: key, value: value);
  }

  static Future<void> delete(String key) async {
    await _migration;
    await _storage.delete(key: key);
  }
}
