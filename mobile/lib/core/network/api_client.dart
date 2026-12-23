import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../auth/data/services/auth_session.dart';
import '../constants/app_config.dart';
import 'api_transport.dart' if (dart.library.io) 'api_transport_io.dart';

class ApiClient extends http.BaseClient {
  ApiClient._(this._transport, {this.authenticated = true});

  static final _transportClient = createApiTransport();
  static final _shared = ApiClient._(_transportClient);
  static final _public = ApiClient._(_transportClient, authenticated: false);
  static const _refreshTimeout = Duration(seconds: 12);
  static const _jsonHeaders = {'Content-Type': 'application/json'};
  static final _refreshes = <int, Future<void>>{};

  final bool authenticated;
  final http.Client _transport;

  static ApiClient using(http.Client? client, {bool authenticated = true}) {
    if (client == null) return authenticated ? _shared : _public;
    return ApiClient._(client, authenticated: authenticated);
  }

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    if (request.url.origin != Appconfig.baseUrl ||
        request.url.userInfo.isNotEmpty) {
      throw http.ClientException('Địa chỉ máy chủ không hợp lệ.');
    }
    request.followRedirects = false;
    if (!authenticated || AuthSession.accessToken == null) {
      return _transport.send(request);
    }

    final generation = AuthSession.generation;
    // Buffer once so a rejected request can be replayed even for multipart.
    final body = await request.finalize().toBytes();
    Future<http.StreamedResponse> sendWith(String access) {
      final retry = http.Request(request.method, request.url)
        ..followRedirects = false
        ..persistentConnection = request.persistentConnection
        ..headers.addAll(request.headers)
        ..headers['Authorization'] = 'Bearer $access'
        ..bodyBytes = body;
      return _transport.send(retry);
    }

    _checkGeneration(generation);
    final token = AuthSession.accessToken!;
    final response = await sendWith(token);
    if (AuthSession.generation != generation) {
      await response.stream.drain<void>().timeout(_refreshTimeout);
      throw const SessionExpired();
    }
    if (response.statusCode != 401) return response;
    await response.stream.drain<void>().timeout(_refreshTimeout);
    _checkGeneration(generation);

    if (AuthSession.accessToken == token) {
      await _refreshes.putIfAbsent(generation, () async {
        try {
          final refresh = AuthSession.refreshToken;
          if (refresh == null) throw const SessionExpired();
          final updated = await _exchangeRefresh(refresh);
          _checkGeneration(generation);
          await AuthSession.updateTokens(updated.access, updated.refresh);
        } on SessionExpired {
          if (AuthSession.generation == generation) await _expire();
          rethrow;
        } finally {
          _refreshes.remove(generation);
        }
      });
    }

    _checkGeneration(generation);
    final retry = await sendWith(AuthSession.accessToken!);
    if (AuthSession.generation != generation) {
      await retry.stream.drain<void>().timeout(_refreshTimeout);
      throw const SessionExpired();
    }
    if (retry.statusCode == 401) {
      await retry.stream.drain<void>().timeout(_refreshTimeout);
      if (AuthSession.generation == generation) await _expire();
      throw const SessionExpired();
    }
    return retry;
  }

  Future<Map<String, dynamic>> restore(String refresh) async {
    final generation = AuthSession.generation;
    final updated = await _exchangeRefresh(refresh);
    final response = await using(_transport, authenticated: false)
        .get(Uri.parse(Appconfig.profileUrl), headers: {
      'Authorization': 'Bearer ${updated.access}'
    }).timeout(_refreshTimeout);
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const SessionExpired();
    }
    if (response.statusCode != 200) {
      throw http.ClientException('Không thể tải hồ sơ đăng nhập.');
    }
    _checkGeneration(generation);
    return {
      'access': updated.access,
      'refresh': updated.refresh ?? refresh,
      'user': jsonDecode(utf8.decode(response.bodyBytes)),
    };
  }

  Future<({String access, String? refresh})> _exchangeRefresh(
      String refresh) async {
    final response = await using(_transport, authenticated: false)
        .post(Uri.parse('${Appconfig.accountsBaseUrl}/token/refresh/'),
            headers: _jsonHeaders, body: jsonEncode({'refresh': refresh}))
        .timeout(_refreshTimeout);
    if (const {400, 401, 403}.contains(response.statusCode)) {
      throw const SessionExpired();
    }
    if (response.statusCode != 200) {
      throw http.ClientException('Máy chủ chưa thể làm mới phiên đăng nhập.');
    }
    final decoded = jsonDecode(utf8.decode(response.bodyBytes));
    if (decoded is! Map ||
        decoded['access'] is! String ||
        (decoded['access'] as String).trim().isEmpty) {
      throw const FormatException('Phản hồi làm mới phiên không hợp lệ.');
    }
    final rotated = decoded['refresh'];
    return (
      access: decoded['access'] as String,
      refresh: rotated is String && rotated.isNotEmpty ? rotated : null
    );
  }

  static void _checkGeneration(int generation) {
    if (AuthSession.generation != generation) throw const SessionExpired();
  }

  static Future<void> _expire() async {
    try {
      await AuthSession.signOut(expired: true);
    } catch (_) {
      // The in-memory session is already cleared.
    }
  }
}

class SessionExpired implements Exception {
  const SessionExpired();

  @override
  String toString() => 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
}
