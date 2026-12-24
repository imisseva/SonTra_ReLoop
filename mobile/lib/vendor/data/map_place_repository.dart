import 'dart:convert';
import 'dart:math' as math;
import 'package:http/http.dart' as http;

class MapPlaceRepository {
  const MapPlaceRepository({http.Client? client}) : _client = client;
  final http.Client? _client;
  static final _shared = http.Client();
  static final _cache = <String, String?>{};
  static final _inFlight = <String, Future<String?>>{};
  static Future<void> _queue = Future.value();
  static final _clock = Stopwatch()..start();
  static int _lastRequest = -1100;

  Future<String?> getPlaceName(double latitude, double longitude) {
    final key =
        '${latitude.toStringAsFixed(5)},${longitude.toStringAsFixed(5)}';
    if (_cache.containsKey(key)) {
      final value = _cache.remove(key);
      _cache[key] = value;
      return Future.value(value);
    }
    return _inFlight.putIfAbsent(key, () => _lookup(key, latitude, longitude));
  }

  Future<String?> _lookup(String key, double latitude, double longitude) async {
    final result = _queue.then((_) async {
      final wait = 1100 - (_clock.elapsedMilliseconds - _lastRequest);
      if (wait > 0) {
        await Future<void>.delayed(Duration(milliseconds: wait));
      }
      _lastRequest = _clock.elapsedMilliseconds;
      final uri = Uri.parse(const String.fromEnvironment('MAP_GEOCODING_URL',
              defaultValue: 'https://nominatim.osm.org/reverse'))
          .replace(queryParameters: {
        'format': 'jsonv2',
        'lat': '$latitude',
        'lon': '$longitude',
        'zoom': '18',
        'namedetails': '1',
        'accept-language': 'vi',
      });
      if (uri.scheme != 'https' ||
          uri.host.isEmpty ||
          uri.userInfo.isNotEmpty) {
        throw const FormatException('Địa chỉ tra cứu phải dùng HTTPS.');
      }
      final response = await (_client ?? _shared).get(uri, headers: const {
        'User-Agent': 'SonTraReLoop/0.1 (trekking mobile)'
      }).timeout(const Duration(seconds: 10));
      if (response.statusCode != 200) {
        throw Exception('Không tra cứu được tên địa điểm.');
      }
      final data = jsonDecode(utf8.decode(response.bodyBytes));
      if (data is! Map) {
        throw const FormatException('Dữ liệu địa điểm không hợp lệ.');
      }
      final details = data['namedetails'];
      final raw = details is Map
          ? details['name:vi'] ?? details['name'] ?? data['name']
          : data['name'];
      final name = raw is String ? raw.trim() : '';
      final lat = double.tryParse('${data['lat']}');
      final lon = double.tryParse('${data['lon']}');
      final distance = lat == null || lon == null
          ? double.infinity
          : 111320 *
              math.sqrt(math.pow(lat - latitude, 2) +
                  math.pow(
                      (lon - longitude) * math.cos(latitude * math.pi / 180),
                      2));
      final value =
          name.isNotEmpty && distance <= 150 && data['category'] != 'boundary'
              ? name
              : null;
      _cache[key] = value;
      if (_cache.length > 200) _cache.remove(_cache.keys.first);
      return value;
    });
    _queue = result.then<void>((_) {}, onError: (Object _, StackTrace __) {});
    try {
      return await result;
    } finally {
      _inFlight.remove(key);
    }
  }
}
