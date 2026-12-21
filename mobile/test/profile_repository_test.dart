import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/profile/data/profile_repository.dart';
import 'package:son_tra_trail_quest/profile/pages/profile_page.dart';

void main() {
  tearDown(AuthSession.clear);

  testWidgets('profile reviews and saves the contact number without SMS',
      (tester) async {
    AuthSession.userName = 'Thảo';
    AuthSession.userPhone = '0901234567';
    AuthSession.accessToken = 'access';
    var saved = false;
    final repository = ProfileRepository(client: MockClient((request) async {
      expect(request.method, 'PATCH');
      expect(request.url.path, '/api/v1/accounts/me/');
      expect(request.headers['Authorization'], 'Bearer access');
      expect(jsonDecode(request.body), {'phone': '0911234567'});
      saved = true;
      return http.Response.bytes(
          utf8.encode(jsonEncode({
            'user': {'name': 'Thảo', 'phone': '0911234567'},
          })),
          200);
    }));
    await tester
        .pumpWidget(MaterialApp(home: ProfilePage(repository: repository)));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Xem và xác minh số điện thoại'));
    await tester.pumpAndSettle();
    expect(find.text('Xem lại thông tin hồ sơ'), findsOneWidget);
    expect(find.text('0901234567'), findsWidgets);
    await tester.enterText(find.byType(TextFormField), '0911234567');
    await tester.tap(find.text('Xác minh'));
    await tester.pumpAndSettle();
    expect(saved, isTrue);
    expect(find.text('Xem lại thông tin hồ sơ'), findsNothing);
    expect(find.text('0911234567'), findsOneWidget);
    expect(AuthSession.userPhone, '0911234567');
  });

  test('avatar upload sends authenticated multipart PATCH and syncs profile',
      () async {
    AuthSession.accessToken = 'access';
    final repository = ProfileRepository(client: MockClient((request) async {
      expect(request.method, 'PATCH');
      expect(request.url.path, '/api/v1/accounts/me/');
      expect(request.headers['Authorization'], 'Bearer access');
      expect(
          request.headers['content-type'], startsWith('multipart/form-data'));
      expect(request.body, contains('name="avatar"'));
      return http.Response.bytes(
          utf8.encode(jsonEncode({
            'user': {
              'name': 'Thảo',
              'avatar_url': '/media/avatars/new.jpg',
              'role': 'customer'
            }
          })),
          200);
    }));
    await repository.uploadAvatar([1, 2, 3], 'photo.jpg');
    expect(AuthSession.userName, 'Thảo');
    expect(AuthSession.avatarUrl, '/media/avatars/new.jpg');
  });

  test('failed upload preserves current avatar', () async {
    AuthSession.avatarUrl = '/media/old.jpg';
    final repository = ProfileRepository(
        client: MockClient(
            (_) async => http.Response('{"avatar":["Invalid image"]}', 400)));
    await expectLater(repository.uploadAvatar([1], 'bad.jpg'), throwsException);
    expect(AuthSession.avatarUrl, '/media/old.jpg');
  });
}
