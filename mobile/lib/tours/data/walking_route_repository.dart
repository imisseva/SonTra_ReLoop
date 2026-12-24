import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';

class WalkingRouteRepository {
  const WalkingRouteRepository(
      {this.client, this.retryDelay = const Duration(seconds: 2)});
  final http.Client? client;
  final Duration retryDelay;

  Future<List<List<double>>> getRoute(List<List<double>> points,
      {bool preview = false}) async {
    final data = await getRouteDetails(points, preview: preview);
    final coordinates = data['coordinates'] as List;
    return coordinates
        .map<List<double>>((point) =>
            [(point[0] as num).toDouble(), (point[1] as num).toDouble()])
        .toList();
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
