import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/tours/data/tour_repository.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/pages/tour_detail_page.dart';
import 'package:son_tra_trail_quest/tours/widgets/tour_reviews_section.dart';

http.Response _success(Map<String, dynamic> payload) =>
    http.Response.bytes(utf8.encode(jsonEncode({'data': payload})), 200);

void main() {
  testWidgets('tour detail shows the real review summary and comments',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 700));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final tour = {'id': 42, 'title': 'Cung đường Sơn Trà'};
    final repository = TourRepositoryImpl(client: MockClient((request) async {
      if (request.url.path == '/api/v1/tours/42/') return _success(tour);
      expect(request.url.path, '/api/v1/tours/42/reviews/');
      return _success({
        'avg_rating': 4.5,
        'total_reviews': 4,
        'rating_breakdown': {'5': 3, '3': 1},
        'results': [
          for (var index = 1; index <= 4; index++)
            {
              'customer_name': 'Du khách $index',
              'created_at': '20/12/2026',
              'tour_rating': index == 4 ? 3 : 5,
              'comment': 'Nhận xét $index',
            },
        ],
      });
    }));

    await tester.pumpWidget(MaterialApp(
      home: MediaQuery(
        data: const MediaQueryData(
            size: Size(320, 700), textScaler: TextScaler.linear(1.5)),
        child:
            TourDetailPage(tour: Tour.fromJson(tour), repository: repository),
      ),
    ));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Đánh giá từ du khách (4)'), 200);
    expect(find.text('4.5 / 5'), findsOneWidget);
    expect(find.text('3 (75%)'), findsOneWidget);
    expect(find.text('1 (25%)'), findsOneWidget);
    expect(find.text('Nhận xét 1'), findsOneWidget);
    expect(find.text('Nhận xét 4'), findsNothing);

    final more = find.text('Xem thêm đánh giá');
    await tester.ensureVisible(more);
    await tester.pumpAndSettle();
    await tester.tap(more);
    await tester.pumpAndSettle();
    expect(find.text('Nhận xét 4'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('review request can retry and display a genuine empty state',
      (tester) async {
    var calls = 0;
    final repository = TourRepositoryImpl(client: MockClient((_) async {
      if (calls++ == 0) return http.Response('{}', 503);
      return _success({
        'avg_rating': 0,
        'total_reviews': 0,
        'rating_breakdown': {'5': 0, '4': 0, '3': 0, '2': 0, '1': 0},
        'results': [],
      });
    }));
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: TourReviewsSection(tourId: 42, repository: repository),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Chưa tải được đánh giá.'), findsOneWidget);
    await tester.tap(find.text('Tải lại đánh giá'));
    await tester.pumpAndSettle();
    expect(find.text('Đánh giá từ du khách (0)'), findsOneWidget);
    expect(find.text('0.0 / 5'), findsOneWidget);
    expect(find.text('0 (0%)'), findsNWidgets(5));
    expect(
        find.text('Chưa có du khách nào đánh giá tour này.'), findsOneWidget);
  });
}
