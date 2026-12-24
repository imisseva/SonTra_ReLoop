import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../domain/vendor_repository.dart';

class VendorRepositoryImpl implements VendorRepository {
  VendorRepositoryImpl({http.Client? client}) : _client = client;
  final http.Client? _client;

  @override
  Future<dynamic> request(String path,
      {String method = 'GET',
      VendorRecord? body,
      Map<String, String>? query}) async {
    final publicRegistration = path == 'vendors/register/' && method == 'POST';
    if (!publicRegistration && !AuthSession.isVendor) {
      throw Exception('Vui lòng đăng nhập bằng tài khoản đối tác.');
    }
    final uri = Uri.parse('${Appconfig.apiBaseUrl}/$path')
        .replace(queryParameters: query);
    final req = http.Request(method, uri)
      ..headers.addAll(publicRegistration
          ? {'Content-Type': 'application/json'}
          : AuthSession.headers);
    if (body != null) req.body = jsonEncode(body);
    final res =
        await ApiClient.using(_client, authenticated: !publicRegistration)
            .send(req)
            .then(http.Response.fromStream)
            .timeout(const Duration(seconds: 30));
    if (!publicRegistration && res.statusCode == 401) {
      throw const SessionExpired();
    }
    if (!publicRegistration && res.statusCode == 403) {
      throw const VendorPermissionDenied();
    }
    dynamic decoded;
    try {
      decoded = res.bodyBytes.isEmpty
          ? <String, dynamic>{}
          : jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      throw Exception('Máy chủ trả về dữ liệu không hợp lệ.');
    }
    final data = vendorRecord(decoded);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(data['errors'] ??
          data['detail'] ??
          data['message'] ??
          'Không thể thực hiện thao tác (${res.statusCode}).');
    }
    return data.containsKey('data') ? data['data'] : decoded;
  }

  @override
  void close() => _client?.close();
}

class VendorPermissionDenied implements Exception {
  const VendorPermissionDenied();
}
