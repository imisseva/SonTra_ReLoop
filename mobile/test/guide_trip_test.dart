import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/guide/data/trip_repository.dart';
import 'package:son_tra_trail_quest/guide/domain/trip.dart';
import 'package:son_tra_trail_quest/guide/pages/trip_detail_page.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    AuthSession.userId = 'test-guide';
    AuthSession.accessToken = 'test-token';
  });
  tearDown(AuthSession.clear);

  test('network failure persists attendance and retry keeps the request UUID',
      () async {
    String? firstId;
    var offline = true;
    final repo = TripRepository(client: MockClient((request) async {
      final payload = jsonDecode(request.body) as Map;
      if (offline) {
        firstId = payload['request_id'];
        throw http.ClientException('offline');
      }
      expect(payload['request_id'], firstId);
      expect(request.headers['Authorization'], 'Bearer test-token');
      return http.Response('{"data": {"id": 1}}', 201);
    }));
    expect(await repo.attendance(2, 3, 'departure', 'present'), false);
    expect((await repo.pending()).length, 1);
    offline = false;
    await repo.sync();
    expect(await repo.pending(), isEmpty);
    repo.close();
  });

  test('server rejection is visible and is not queued as a network failure',
      () async {
    final repo = TripRepository(
        client: MockClient((request) async => http.Response.bytes(
            utf8.encode('{"message":"Chuyến đã kết thúc"}'), 409)));
    await expectLater(repo.attendance(2, 3, 'departure', 'present'),
        throwsA(isA<TripApiException>()));
    expect(await repo.pending(), isEmpty);
    repo.close();
  });

  test('offline queue is isolated between accounts', () async {
    final repo = TripRepository(
        client: MockClient((_) async => throw http.ClientException('offline')));
    await repo.event(1, {'kind': 'support', 'content': 'Help'});
    AuthSession.userId = 'other-user';
    final otherRepo = TripRepository();
    expect(await otherRepo.pending(), isEmpty);
    otherRepo.close();
    AuthSession.userId = 'test-guide';
    expect((await repo.pending()).length, 1);
    repo.close();
  });

  test('older queued attendance sends before a newer correction', () async {
    var offline = true;
    final statuses = <String>[];
    final repo = TripRepository(client: MockClient((request) async {
      if (offline) throw http.ClientException('offline');
      statuses.add(jsonDecode(request.body)['participant_status']);
      return http.Response('{}', 201);
    }));
    await repo.attendance(1, 2, 'departure', 'present');
    offline = false;
    expect(await repo.attendance(1, 2, 'departure', 'absent'), true);
    expect(statuses, ['present', 'absent']);
    expect(await repo.pending(), isEmpty);
    repo.close();
  });

  test('temporary server failure keeps SOS for retry', () async {
    final repo = TripRepository(
        client: MockClient(
            (_) async => http.Response('{"message":"Unavailable"}', 503)));
    expect(
        await repo
            .event(1, {'kind': 'support', 'content': 'Help', 'sos': true}),
        false);
    expect((await repo.pending()).length, 1);
    repo.close();
  });

  test('cached trip survives network loss but not authorization rejection',
      () async {
    var state = 'online';
    final repo = TripRepository(client: MockClient((_) async {
      if (state == 'offline') throw http.ClientException('offline');
      if (state == 'unavailable') return http.Response('{}', 503);
      if (state == 'revoked') {
        return http.Response('{"detail":"Forbidden"}', 403);
      }
      return http.Response(
          jsonEncode({
            'schedule': {'id': 1, 'tour_title': 'Test'},
            'participants': []
          }),
          200);
    }));
    expect((await repo.detail(1)).cached, false);
    state = 'offline';
    expect((await repo.detail(1)).cached, true);
    state = 'unavailable';
    expect((await repo.detail(1)).cached, true);
    state = 'revoked';
    await expectLater(repo.detail(1), throwsA(isA<TripApiException>()));
    repo.close();
  });

  test('departure attendance never implies the person has returned', () {
    expect(
        Participant({
          'latest_attendance': {'stage': 'departure', 'status': 'present'}
        }).resolved,
        false);
    expect(
        Participant({
          'latest_attendance': {'stage': 'departure', 'status': 'absent'}
        }).resolved,
        true);
    expect(
        Participant({
          'latest_attendance': {'stage': 'return', 'status': 'left_group'}
        }).resolved,
        false);
    expect(
        Participant({
          'latest_attendance': {'stage': 'return', 'status': 'early_return'}
        }).resolved,
        true);
  });

  testWidgets('Có mặt and Đã về save directly around a trip start',
      (tester) async {
    tester.view.physicalSize = const Size(430, 932);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    var recorded = false;
    var started = false;
    var returned = false;
    final repo = TripRepository(client: MockClient((request) async {
      if (request.url.path.endsWith('/attendance/')) {
        final payload = jsonDecode(request.body) as Map;
        expect(payload['participant_status'], started ? 'returned' : 'present');
        expect(payload['attendance_stage'], started ? 'return' : 'departure');
        expect(payload['note'], isEmpty);
        if (started) {
          returned = true;
        } else {
          recorded = true;
        }
        return http.Response('{}', 201);
      }
      if (request.url.path.endsWith('/start/')) {
        expect(recorded, isTrue);
        started = true;
        return http.Response(
            jsonEncode({
              'data': {
                'id': 2,
                'status': 'running',
                'actual_started_at': '2026-12-29T02:00:00Z',
              },
            }),
            200);
      }
      expect(request.url.path, endsWith('/field/2/'));
      if (started && !returned) return http.Response('{}', 503);
      final departure = {'stage': 'departure', 'status': 'present'};
      final arrival = {'stage': 'return', 'status': 'returned'};
      return http.Response(
          jsonEncode({
            'schedule': {'id': 2, 'status': started ? 'running' : 'open'},
            'participants': [
              {
                'id': 7,
                'full_name': 'Guest',
                'latest_attendance':
                    returned ? arrival : (recorded ? departure : null),
                'attendance_logs': [
                  if (returned) arrival,
                  if (recorded) departure
                ],
              },
              {
                'id': 8,
                'full_name': 'Other guest',
                'latest_attendance': departure,
                'attendance_logs': [departure],
              },
            ],
          }),
          200);
    }));

    await tester.pumpWidget(MaterialApp(
        home: TripDetailPage(
      scheduleId: 2,
      guide: true,
      initialTab: 1,
      tripRepository: repo,
    )));
    await tester.pumpAndSettle();
    final guestCard =
        find.ancestor(of: find.text('Guest'), matching: find.byType(Card));
    await tester
        .tap(find.descendant(of: guestCard, matching: find.text('Điểm danh')));
    await tester.pumpAndSettle();
    await tester.tap(find.descendant(
      of: find.byType(BottomSheet),
      matching: find.text('Có mặt'),
    ));
    await tester.pumpAndSettle();
    expect(recorded, isTrue);
    expect(find.text('Ghi chú điểm danh'), findsNothing);

    await tester.tap(find.text('Tổng quan'));
    await tester.pumpAndSettle();
    final tripList = find.descendant(
      of: find.byType(ListView),
      matching: find.byWidgetPredicate((widget) =>
          widget is Scrollable && widget.axisDirection == AxisDirection.down),
    );
    await tester.scrollUntilVisible(find.text('Bắt đầu chuyến đi'), 120,
        scrollable: tripList);
    await tester.tap(find.text('Bắt đầu chuyến đi'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Xác nhận'));
    await tester.pumpAndSettle();

    expect(started, isTrue);
    expect(find.text('Bắt đầu chuyến đi'), findsNothing);
    await tester.scrollUntilVisible(find.text('Kết thúc và lưu báo cáo'), 120,
        scrollable: tripList);
    expect(find.text('Kết thúc và lưu báo cáo'), findsOneWidget);

    await tester.tap(find.text('Thành viên'));
    await tester.pumpAndSettle();
    final confirmReturn = find.descendant(
        of: guestCard, matching: find.text('Xác nhận về / rời đoàn'));
    await tester.scrollUntilVisible(confirmReturn, 120, scrollable: tripList);
    await tester.tap(confirmReturn);
    await tester.pumpAndSettle();
    await tester.tap(find.descendant(
      of: find.byType(BottomSheet),
      matching: find.text('Đã về'),
    ));
    await tester.pumpAndSettle();
    expect(returned, isTrue);
    expect(find.text('Ghi chú điểm danh'), findsNothing);
    expect(find.text('Đã về'), findsOneWidget);
    expect(find.text('Ưu tiên chưa xác nhận về'), findsWidgets);
    expect(tester.getTopLeft(find.text('Other guest')).dy,
        lessThan(tester.getTopLeft(find.text('Guest')).dy));

    await tester.pumpWidget(const SizedBox.shrink());
  });

  test('group alerts ignore stale GPS and cached data', () {
    final now = DateTime.utc(2026, 11, 13, 8);
    final json = <String, dynamic>{
      'schedule': {'id': 1, 'status': 'in_progress'},
      'positions': [
        for (final (id, lat) in [16.0, 16.02].indexed)
          {
            'user_id': id,
            'payload': {
              'latitude': lat,
              'longitude': 108.0,
              'accuracy': 10,
              'captured_at': now.toIso8601String()
            }
          }
      ]
    };
    expect(TripDetail(json).separationAlerts(300, now: now).length, 2);
    expect(
        TripDetail(json)
            .separationAlerts(300, now: now.add(const Duration(minutes: 3))),
        isEmpty);
    expect(TripDetail(json, cached: true).separationAlerts(300, now: now),
        isEmpty);
  });

  testWidgets('participant detail fits a narrow phone and supports large text',
      (tester) async {
    tester.view.physicalSize = const Size(360, 780);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(
        home: MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(1.3)),
            child: ParticipantPage(
              participant: Participant({
                'id': 1,
                'full_name': 'Nguyễn Văn Thành',
                'phone': '0901234567',
                'attendance_logs': []
              }),
              editable: true,
              onCall: (_) async {},
              onSave: (_) async {},
            ))));
    await tester.pump();
    expect(find.text('Nguyễn Văn Thành'), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('group guest details show and call the booking contact',
      (tester) async {
    String? calledPhone;
    await tester.pumpWidget(MaterialApp(
      home: ParticipantPage(
        participant: Participant({
          'id': 196,
          'booking_contact': {
            'name': 'Nguyễn Văn Thành',
            'phone': '0901234567'
          },
        }),
        editable: true,
        onCall: (number) async => calledPhone = number,
        onSave: (_) async {},
      ),
    ));

    expect(find.text('Liên hệ đặt vé'), findsOneWidget);
    expect(find.text('Nguyễn Văn Thành · 0901234567'), findsOneWidget);
    final inputs = tester.widgetList<TextField>(find.byType(TextField));
    expect(inputs.take(2).map((input) => input.controller!.text), ['', '']);
    await tester.tap(find.byTooltip('Gọi người đặt vé'));
    expect(calledPhone, '0901234567');
  });
}
