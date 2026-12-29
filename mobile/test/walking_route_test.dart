import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/core/storage/private_cache.dart';
import 'package:son_tra_trail_quest/guide/domain/trip.dart';
import 'package:son_tra_trail_quest/guide/pages/map_tile.dart';
import 'package:son_tra_trail_quest/tours/data/walking_route_repository.dart';
import 'package:son_tra_trail_quest/guide/pages/trip_map.dart';

void main() {
  test('temporary routing failure retries and returns the walking path',
      () async {
    var calls = 0;
    final repository = WalkingRouteRepository(
        retryDelay: Duration.zero,
        client: MockClient((request) async {
          expect(request.url.queryParameters.containsKey('mode'), isFalse);
          calls++;
          if (calls == 1) return http.Response('{}', 503);
          return http.Response(
              jsonEncode({
                'data': {
                  'coordinates': [
                    [16.1, 108.25],
                    [16.11, 108.27]
                  ]
                }
              }),
              200);
        }));
    expect(
        await repository.getRoute([
          [16.1, 108.25],
          [16.11, 108.27]
        ]),
        hasLength(2));
    expect(calls, 2);
  });

  test('permanent input errors preserve server explanation without retrying',
      () async {
    var calls = 0;
    final repository = WalkingRouteRepository(
        retryDelay: Duration.zero,
        client: MockClient((_) async {
          calls++;
          return http.Response('{"detail":"Invalid checkpoint"}', 400);
        }));
    await expectLater(
        repository.getRoute([
          [16.1, 108.25],
          [16.11, 108.27]
        ]),
        throwsA(predicate((error) => '$error'.contains('Invalid checkpoint'))));
    expect(calls, 1);
  });
  testWidgets('map draws routed bends instead of a checkpoint chord',
      (tester) async {
    final repository =
        WalkingRouteRepository(client: MockClient((request) async {
      expect(request.url.path, '/api/v1/tours/walking-route/');
      expect(request.url.queryParameters['mode'], 'preview');
      expect(jsonDecode(request.url.queryParameters['points']!), [
        [16.1, 108.25],
        [16.11, 108.27]
      ]);
      return http.Response(
          jsonEncode({
            'data': {
              'coordinates': [
                [16.1, 108.25],
                [16.105, 108.255],
                [16.108, 108.26],
                [16.11, 108.27]
              ]
            }
          }),
          200);
    }));
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: TripMap.preview(
      repository: repository,
      checkpoints: const [
        {'latitude': 16.1, 'longitude': 108.25},
        {'latitude': 16.11, 'longitude': 108.27}
      ],
    ))));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.byWidgetPredicate((widget) =>
        widget is CustomPaint &&
        widget.painter.runtimeType.toString() == '_RoutePainter'));
    expect((paint.painter as dynamic).points.length, 4);
    expect(find.text('Lộ trình tham khảo của tour'), findsOneWidget);
    expect(find.byType(CircleAvatar), findsNWidgets(2));
  });

  testWidgets('offline trip draws its saved route without fetching OSM tiles',
      (tester) async {
    FlutterSecureStorage.setMockInitialValues({});
    AuthSession.userId = 'offline-guide';
    addTearDown(AuthSession.clear);
    final points = [
      [16.1, 108.25],
      [16.11, 108.27]
    ];
    final route = [
      ...points.take(1),
      [16.105, 108.255],
      points.last
    ];
    var requests = 0;
    final repository = WalkingRouteRepository(client: MockClient((_) async {
      requests++;
      return http.Response(
          jsonEncode({
            'data': {'coordinates': route}
          }),
          200);
    }));
    await tester
        .runAsync(() => repository.getTripRoute(2, points, offline: false));
    final trip = TripDetail({
      'schedule': {'id': 2, 'status': 'in_progress'},
      'route': {
        'start_latitude': 16.1,
        'start_longitude': 108.25,
        'end_latitude': 16.11,
        'end_longitude': 108.27,
      },
    }, cached: true);

    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: TripMap(
      detail: trip,
      repository: repository,
    ))));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.byWidgetPredicate((widget) =>
        widget is CustomPaint &&
        widget.painter.runtimeType.toString() == '_RoutePainter'));
    expect((paint.painter as dynamic).points.length, 3);
    expect(find.text('Ngoại tuyến · Lộ trình đã lưu'), findsOneWidget);
    expect(find.byType(MapTile), findsNothing);
    expect(requests, 1);

    await tester.runAsync(() async {
      await PrivateCache.write(
          'field_route_offline-guide_2',
          jsonEncode({
            'saved_at': DateTime.now()
                .subtract(const Duration(hours: 25))
                .toIso8601String(),
            'waypoints': jsonEncode(points),
            'coordinates': route,
          }));
      expect(await repository.getTripRoute(2, points, offline: true), isEmpty);
    });
  });

  testWidgets(
      'routing failure keeps markers without drawing a straight fallback',
      (tester) async {
    final repository = WalkingRouteRepository(
        retryDelay: Duration.zero,
        client: MockClient((_) async => http.Response('{}', 503)));
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: TripMap.preview(
      repository: repository,
      checkpoints: const [
        {'latitude': 16.1, 'longitude': 108.25},
        {'latitude': 16.11, 'longitude': 108.27}
      ],
    ))));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.byWidgetPredicate((widget) =>
        widget is CustomPaint &&
        widget.painter.runtimeType.toString() == '_RoutePainter'));
    expect((paint.painter as dynamic).points, isEmpty);
    expect(find.text('Thử lại'), findsWidgets);
    expect(find.byType(CircleAvatar), findsNWidgets(2));
  });
}
