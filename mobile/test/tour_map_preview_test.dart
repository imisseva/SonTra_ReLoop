import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/tours/data/tour_repository.dart';
import 'package:son_tra_trail_quest/tours/data/walking_route_repository.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/pages/tour_detail_page.dart';
import 'package:son_tra_trail_quest/tours/pages/tour_map_page.dart';
import 'package:son_tra_trail_quest/tours/pages/tracking_page.dart';
import 'package:son_tra_trail_quest/guide/pages/trip_map.dart';

void main() {
  testWidgets(
      'tour map draws the backend route geometry instead of re-routing checkpoints',
      (tester) async {
    final tour = Tour.fromJson({
      'id': 31,
      'title': 'abb',
      'route': {
        'distance_is_estimate': false,
        'coordinates': [
          [16.1018, 108.253],
          ['16.104', '108.25'],
          [16.11, 108.26]
        ],
      },
      'checkpoints': [
        {'lat': 16.1018, 'lng': 108.253, 'order_index': 1},
        {'lat': 16.11, 'lng': 108.26, 'order_index': 2},
      ],
    });
    await tester.pumpWidget(MaterialApp(home: TourMapPage(tour: tour)));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.descendant(
      of: find.byType(TripMap),
      matching: find.byWidgetPredicate((widget) =>
          widget is CustomPaint &&
          widget.painter.runtimeType.toString() == '_RoutePainter'),
    ));
    expect((paint.painter as dynamic).points, hasLength(3));
    expect(find.text('Lộ trình tham khảo của tour'), findsOneWidget);
  });

  testWidgets('estimated checkpoint geometry is replaced by a walking route',
      (tester) async {
    final tour = Tour.fromJson({
      'route': {
        'distance_is_estimate': true,
        'coordinates': [
          [16.10, 108.25],
          [16.11, 108.26],
          [16.12, 108.27]
        ],
      },
      'checkpoints': [
        {'lat': 16.10, 'lng': 108.25, 'order_index': 1},
        {'lat': 16.11, 'lng': 108.26, 'order_index': 2},
        {'lat': 16.12, 'lng': 108.27, 'order_index': 3},
      ],
    });
    var calls = 0;
    final repository =
        WalkingRouteRepository(client: MockClient((request) async {
      calls++;
      expect(request.url.path, '/api/v1/tours/walking-route/');
      expect(request.url.queryParameters['mode'], 'preview');
      return http.Response(
          '{"data":{"coordinates":[[16.1,108.25],[16.103,108.255],[16.11,108.26],[16.12,108.27]]}}',
          200);
    }));
    await tester.pumpWidget(
        MaterialApp(home: TourMapPage(tour: tour, repository: repository)));
    await tester.pumpAndSettle();
    final paint = tester.widget<CustomPaint>(find.descendant(
      of: find.byType(TripMap),
      matching: find.byWidgetPredicate((widget) =>
          widget is CustomPaint &&
          widget.painter.runtimeType.toString() == '_RoutePainter'),
    ));
    expect(calls, 1);
    expect((paint.painter as dynamic).points, hasLength(4));
    expect(find.text('Lộ trình tham khảo của tour'), findsOneWidget);
  });

  testWidgets('tour browsing opens a map without starting GPS or trekking',
      (tester) async {
    var gpsCalls = 0;
    const channel = MethodChannel('flutter.baseflow.com/geolocator');
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel,
        (_) async {
      gpsCalls++;
      return false;
    });
    addTearDown(() => tester.binding.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null));
    final tour = Tour.fromJson({'id': 1, 'title': 'Son Tra'});
    final repository = TourRepositoryImpl(
        client: MockClient((_) async => http.Response(
            '{"data":{"id":1,"title":"Son Tra","checkpoints":[]}}', 200)));
    await tester.pumpWidget(
        MaterialApp(home: TourDetailPage(tour: tour, repository: repository)));
    await tester.pumpAndSettle();
    expect(find.text('Trekking'), findsNothing);
    await tester.ensureVisible(find.text('Xem bản đồ'));
    await tester.tap(find.text('Xem bản đồ'));
    await tester.pumpAndSettle();
    expect(find.byType(TourMapPage), findsOneWidget);
    expect(find.byType(TrackingPage), findsNothing);
    expect(find.text('Bản đồ cung đường'), findsOneWidget);
    expect(find.text('Chưa có tọa độ cung đường.'), findsOneWidget);
    expect(find.text('Tạm dừng'), findsNothing);
    expect(find.text('Kết thúc'), findsNothing);
    expect(find.textContaining('SOS'), findsNothing);
    await tester.pump(const Duration(seconds: 5));
    expect(gpsCalls, 0);
  });
}
