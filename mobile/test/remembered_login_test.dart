import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/auth/data/services/remembered_login_service.dart';
import 'package:son_tra_trail_quest/auth/domain/entities/login_credentials.dart';
import 'package:son_tra_trail_quest/auth/domain/repositories/auth_repository.dart';
import 'package:son_tra_trail_quest/auth/domain/usecases/login_use_case.dart';
import 'package:son_tra_trail_quest/auth/pages/login.dart';
import 'package:son_tra_trail_quest/guide/pages/guide_dashboard_page.dart';

class _LoginRepository implements AuthRepository {
  _LoginRepository({required this.fail});
  final bool fail;

  @override
  Future<String?> login(LoginCredentials credentials) async {
    if (fail) throw Exception('Sai thông tin đăng nhập');
    return AuthSession.start({
      'access': 'test-token',
      'refresh': 'test-refresh',
      'user': {'id': 1, 'role': 'guide', 'email': credentials.email},
    });
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const service = RememberedLoginService();
  const storage = FlutterSecureStorage();
  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    SharedPreferences.setMockInitialValues({});
  });
  tearDown(AuthSession.clear);

  test('deletes legacy passwords and keeps user and vendor tokens separate',
      () async {
    await storage.write(
        key: 'remembered_login_user', value: '{"password":"old"}');
    await storage.write(
        key: 'remembered_login_vendor', value: '{"password":"old"}');
    await service.removeLegacyPasswords();
    expect(await storage.readAll(), isEmpty);
    await service.save('user-refresh', vendor: false);
    await service.save('vendor-refresh', vendor: true);
    expect(await service.read(vendor: false), 'user-refresh');
    await service.clear(vendor: false);
    expect(await service.read(vendor: false), isNull);
    expect(await service.read(vendor: true), 'vendor-refresh');
  });

  testWidgets(
      'restores a session through refresh and reads the current profile',
      (tester) async {
    await service.save('remembered-token', vendor: false);
    final client = MockClient((request) async {
      if (request.url.path.endsWith('/token/refresh/')) {
        expect(jsonDecode(request.body), {'refresh': 'remembered-token'});
        return http.Response(
            '{"access":"new-access","refresh":"rotated"}', 200);
      }
      expect(request.url.path, endsWith('/accounts/me/'));
      expect(request.headers['Authorization'], 'Bearer new-access');
      return http.Response('{"id":42,"name":"Guide","role":"guide"}', 200);
    });
    await tester
        .pumpWidget(MaterialApp(home: LoginPage(sessionClient: client)));
    await tester.pumpAndSettle();
    expect(find.byType(GuideDashboardPage), findsOneWidget);
    expect(AuthSession.userId, '42');
    expect(await service.read(vendor: false), 'rotated');
    await AuthSession.signOut();
    expect(await service.read(vendor: false), isNull);
  });

  testWidgets('discards an expired saved token and leaves the password empty',
      (tester) async {
    await service.save('expired', vendor: false);
    final client = MockClient((_) async => http.Response('{}', 401));
    await tester
        .pumpWidget(MaterialApp(home: LoginPage(sessionClient: client)));
    await tester.pumpAndSettle();
    expect(await service.read(vendor: false), isNull);
    expect(
        tester
            .widgetList<TextFormField>(find.byType(TextFormField))
            .last
            .controller!
            .text,
        isEmpty);
  });

  for (final fail in [false, true]) {
    testWidgets(
        fail
            ? 'failed login stores nothing'
            : 'opted-in login stores only the refresh token', (tester) async {
      await tester.pumpWidget(MaterialApp(
          home: LoginPage(
              loginUseCase: LoginUseCase(_LoginRepository(fail: fail)))));
      await tester.pumpAndSettle();
      await tester.enterText(
          find.byType(TextFormField).first, 'guide@example.com');
      await tester.enterText(find.byType(TextFormField).at(1), 'test-password');
      await tester.ensureVisible(find.text('Ghi nhớ đăng nhập'));
      await tester.tap(find.text('Ghi nhớ đăng nhập'));
      await tester.pump();
      expect(
          tester.widget<CheckboxListTile>(find.byType(CheckboxListTile)).value,
          isTrue);
      await tester.ensureVisible(find.text('Đăng nhập'));
      await tester.tap(find.text('Đăng nhập'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));
      expect(await storage.readAll(),
          fail ? isEmpty : {'refresh_session_user': 'test-refresh'});
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 31));
    });
  }
}
