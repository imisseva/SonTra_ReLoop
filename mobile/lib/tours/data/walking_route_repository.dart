import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/storage/private_cache.dart';

class WalkingRouteRepository {
  const WalkingRouteRepository(
      {this.client, this.retryDelay = const Duration(seconds: 2)});
  final http.Client? client;
  final Duration retryDelay;

  Future<List<List<double>>> getRoute(List<List<double>> points,
      {bool preview = false}) async {
    final data = await getRouteDetails(points, preview: preview);
    return _coordinates(data['coordinates'] as List);
  }

  List<List<double>> _coordinates(List coordinates) => coordinates
      .map<List<double>>((point) =>
          [(point[0] as num).toDouble(), (point[1] as num).toDouble()])
      .toList();

  Future<List<List<double>>> getTripRoute(int tripId, List<List<double>> points,
      {required bool offline}) async {
    final owner = AuthSession.userId;
    final generation = AuthSession.generation;
    if (owner == null) return offline ? [] : await getRoute(points);
    final key = 'field_route_${owner}_$tripId';
    final waypoints = jsonEncode(points);
    if (offline) {
      try {
        final data = jsonDecode(await PrivateCache.read(key) ?? '{}');
        final saved = DateTime.tryParse('${data['saved_at']}');
        final age = saved == null ? null : DateTime.now().difference(saved);
        if (age == null || age.isNegative || age >= const Duration(hours: 24)) {
          await PrivateCache.delete(key);
          return [];
        }
        if (generation == AuthSession.generation &&
            data['waypoints'] == waypoints) {
          return _coordinates(data['coordinates'] as List);
        }
      } catch (_) {
        // An unreadable map cache does not affect the saved checkpoints.
      }
      return [];
    }

    final coordinates = await getRoute(points);
    if (generation == AuthSession.generation) {
      try {
        await PrivateCache.write(
            key,
            jsonEncode({
              'saved_at': DateTime.now().toUtc().toIso8601String(),
              'waypoints': waypoints,
              'coordinates': coordinates,
            }));
      } catch (_) {
        // The route can still be rendered when storage is unavailable.
      }
    }
    return coordinates;
  }

  Future<Map<String, dynamic>> getRouteDetails(List<List<double>> points,
      {bool preview = false}) async {
    final uri = Uri.parse('${Appconfig.toursBaseUrl}/walking-route/')
        .replace(queryParameters: {
      'points': jsonEncode(points),
      if (preview) 'mode': 'preview',
    });
    final api = ApiClient.using(client, authenticated: false);
    late http.Response response;
    for (var attempt = 0; attempt < 3; attempt++) {
      response = await api.get(uri).timeout(const Duration(seconds: 18));
      if (!const [429, 502, 503, 504].contains(response.statusCode) ||
          attempt == 2) {
        break;
      }
      await Future<void>.delayed(retryDelay);
    }
    if (response.statusCode != 200) {
      String? message;
      try {
        final body = jsonDecode(utf8.decode(response.bodyBytes));
        if (body is Map) {
          final detail = body['detail'] ?? body['message'];
          if (detail is String) message = detail;
        }
      } on FormatException {
        // Some proxies return HTML instead of JSON.
      }
      throw Exception(
          message ?? 'Chưa tải được lộ trình. Vui lòng thử lại sau.');
    }
    final body = jsonDecode(utf8.decode(response.bodyBytes));
    final coordinates = body['data']['coordinates'];
    if (coordinates is! List || coordinates.length < 2) {
      throw Exception('Không có dữ liệu đường đi bộ.');
    }
    return Map<String, dynamic>.from(body['data'] as Map);
  }
}
