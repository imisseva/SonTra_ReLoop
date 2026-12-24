import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/core/constants/app_config.dart';
import 'package:son_tra_trail_quest/core/network/api_client.dart';

void main() {
  setUp(() => AuthSession.start({
        'access': 'old',
        'refresh': 'refresh',
        'user': {'id': 1},
      }));
  tearDown(AuthSession.clear);

  test('parallel 401s share one refresh and replay multipart unchanged',
      () async {
    var refreshes = 0;
    final rejected = Completer<void>();
    var oldRequests = 0;
    final uploadBodies = <String>[];
    final transport = MockClient((request) async {
      if (request.url.path.endsWith('/token/refresh/')) {
        refreshes++;
        expect(request.headers['Authorization'], isNull);
        expect(jsonDecode(request.body), {'refresh': 'refresh'});
        await rejected.future;
        return http.Response('{"access":"new","refresh":"rotated"}', 200);
      }
      if (request.method == 'PATCH') uploadBodies.add(request.body);
      if (request.headers['Authorization'] == 'Bearer old') {
        if (++oldRequests == 2) rejected.complete();
        return http.Response('{}', 401);
      }
      expect(request.headers['Authorization'], 'Bearer new');
      return http.Response('{}', 200);
    });
    final url = Uri.parse(Appconfig.profileUrl);
    final upload = http.MultipartRequest('PATCH', url)
      ..files.add(http.MultipartFile.fromString('avatar', 'photo'));
    final responses = await Future.wait([
      ApiClient.using(transport).get(url),
      ApiClient.using(transport).send(upload).then(http.Response.fromStream),
    ]);
    expect(responses.map((r) => r.statusCode), [200, 200]);
    expect(refreshes, 1);
    expect(uploadBodies, hasLength(2));
    expect(uploadBodies.first, uploadBodies.last);
    expect(AuthSession.refreshToken, 'rotated');
  });

  test('rejected refresh expires the active session without a replay',
      () async {
    final revision = AuthSession.expiredRevision.value;
    var requests = 0;
    final transport = MockClient((_) async {
      requests++;
      return http.Response('{}', 401);
    });
    await expectLater(
        ApiClient.using(transport).get(Uri.parse(Appconfig.profileUrl)),
        throwsA(isA<SessionExpired>()));
    expect(requests, 2);
    expect(AuthSession.accessToken, isNull);
    expect(AuthSession.expiredRevision.value, revision + 1);
  });

  test(
      'temporary refresh failure retains the current session for a later retry',
      () async {
    final transport = MockClient((request) async => http.Response(
        '{}', request.url.path.endsWith('/token/refresh/') ? 503 : 401));
    await expectLater(
        ApiClient.using(transport).get(Uri.parse(Appconfig.profileUrl)),
        throwsA(isA<http.ClientException>()));
    expect(AuthSession.accessToken, 'old');
  });

  test('backend client rejects other origins before sending credentials',
      () async {
    final transport =
        MockClient((_) async => throw StateError('must not send'));
    await expectLater(
        ApiClient.using(transport).get(Uri.https('example.com', '/')),
        throwsA(isA<http.ClientException>()));
  });
}
