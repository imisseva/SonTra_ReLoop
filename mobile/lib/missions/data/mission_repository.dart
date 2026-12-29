import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../domain/entities/mission.dart';
import '../domain/repositories/mission_repository.dart';

class MissionRepositoryImpl implements MissionRepository {
  const MissionRepositoryImpl({http.Client? client}) : _client = client;

  final http.Client? _client;

  @override
  Future<List<Mission>> getMissions() async {
    final response = await ApiClient.using(_client)
        .get(
          Uri.parse('${Appconfig.challengingBaseUrl}/missions/'),
          headers: AuthSession.headers,
        )
        .timeout(const Duration(seconds: 15));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Không thể tải danh sách nhiệm vụ.');
    }
    final decoded = jsonDecode(utf8.decode(response.bodyBytes));
    final results = decoded is Map<String, dynamic> ? decoded['results'] : null;
    if (results is! List) return const [];
    return results
        .whereType<Map<String, dynamic>>()
        .map(Mission.fromJson)
        .toList();
  }

  @override
  Future<Mission> completeMission(
    int id, {
    String? proofPath,
    String note = '',
    double? latitude,
    double? longitude,
    double? gpsAccuracy,
    int? orderVendorId,
    DateTime? capturedAt,
    bool isMockLocation = false,
  }) async {
    final request = http.MultipartRequest('POST',
        Uri.parse('${Appconfig.challengingBaseUrl}/missions/$id/complete/'));
    request.headers.addAll(Map.of(AuthSession.headers)..remove('Content-Type'));
    request.fields['note'] = note;
    if (orderVendorId != null) {
      request.fields['order_vendor_id'] = '$orderVendorId';
    }
    if (latitude != null && longitude != null) {
      request.fields['latitude'] = '$latitude';
      request.fields['longitude'] = '$longitude';
      if (gpsAccuracy != null) {
        request.fields['gps_accuracy_m'] = '$gpsAccuracy';
      }
      if (capturedAt != null) {
        request.fields['captured_at'] = capturedAt.toUtc().toIso8601String();
      }
      if (isMockLocation) request.fields['is_mock_location'] = 'true';
    }
    if (proofPath != null) {
      final png = proofPath.toLowerCase().endsWith('.png');
      request.files.add(await http.MultipartFile.fromPath(
          'proof_file', proofPath,
          contentType: MediaType('image', png ? 'png' : 'jpeg')));
    }
    final client = ApiClient.using(_client);
    final response = await client
        .send(request)
        .then(http.Response.fromStream)
        .timeout(const Duration(seconds: 30));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(_message(response.body, 'Không thể xác thực nhiệm vụ.'));
    }
    final decoded = jsonDecode(utf8.decode(response.bodyBytes));
    final task = decoded is Map<String, dynamic> ? decoded['task'] : null;
    if (task is! Map<String, dynamic>) {
      throw Exception('Phản hồi xác thực nhiệm vụ không hợp lệ.');
    }
    final mission = Mission.fromJson({...task, 'message': decoded['message']});
    if (mission.isCompleted) AuthSession.notifyPointsChanged();
    return mission;
  }

  String _message(String body, String fallback) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map) {
        final error = decoded['message'] ?? decoded['error'];
        if (error is String && error.isNotEmpty) return error;
        if (error is Map && error['detail'] is String) return error['detail'];
      }
      return fallback;
    } on FormatException {
      return fallback;
    }
  }
}
