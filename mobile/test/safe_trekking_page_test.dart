import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/dashboard/pages/safe_trekking_page.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/domain/repositories/tour_repository.dart';

void main() {
  testWidgets('narrow screen can clear filters and recover tour results',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 700));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final repository = _Repository(() async => [
          Tour.fromJson({
            'id': 1,
            'title': 'Đường mòn khám phá bán đảo Sơn Trà',
            'difficulty_level': 'easy',
            'price_formatted': '500.000 đ/người',
          }),
        ]);
    await tester.pumpWidget(MaterialApp(
      home: MediaQuery(
        data: const MediaQueryData(
            size: Size(320, 700), textScaler: TextScaler.linear(1.5)),
        child: SafeTrekkingPage(repository: repository),
      ),
    ));
    await tester.pumpAndSettle();
    final expert = find.widgetWithText(ChoiceChip, 'Chuyên gia');
    await tester.tap(expert);
    await tester.pumpAndSettle();
    expect(tester.widget<ChoiceChip>(expert).selected, isTrue);
    final reset = find.text('Xem mọi cung đường');
    await tester.scrollUntilVisible(reset, 140,
        scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    expect(find.text('Chưa có cung đường phù hợp.'), findsOneWidget);
    await tester.tap(reset);
    await tester.pumpAndSettle();
    final tour = find.text('Đường mòn khám phá bán đảo Sơn Trà');
    await tester.scrollUntilVisible(tour, 140,
        scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    expect(tour.hitTestable(), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('shows login error then recovers after retry', (tester) async {
    var calls = 0;
    final repository = _Repository(() async {
      if (calls++ == 0) throw Exception('Vui lòng đăng nhập lại.');
      return [
        Tour.fromJson({'id': 1, 'title': 'Tuyến Sơn Trà'})
      ];
    });
    await tester.pumpWidget(
        MaterialApp(home: SafeTrekkingPage(repository: repository)));
    await tester.pumpAndSettle();
    expect(find.text('Vui lòng đăng nhập lại.'), findsOneWidget);
    await tester.tap(find.text('Thử lại'));
    await tester.pumpAndSettle();
    expect(find.text('Tuyến Sơn Trà'), findsOneWidget);
    expect(find.text('Thử lại'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('refresh waits for the request and handles failure',
      (tester) async {
    var calls = 0;
    final pending = Completer<List<Tour>>();
    final repository = _Repository(() {
      if (calls++ == 0) return Future.value([]);
      return pending.future;
    });
    await tester.pumpWidget(
        MaterialApp(home: SafeTrekkingPage(repository: repository)));
    await tester.pumpAndSettle();
    final indicator =
        tester.widget<RefreshIndicator>(find.byType(RefreshIndicator));
    var finished = false;
    final refresh = indicator.onRefresh().then((_) => finished = true);
    await tester.pump();
    expect(finished, isFalse);
    pending.completeError(Exception('Không kết nối được máy chủ.'));
    await refresh;
    await tester.pumpAndSettle();
    expect(finished, isTrue);
    expect(find.text('Không kết nối được máy chủ.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}

class _Repository implements TourRepository {
  _Repository(this.load);
  final Future<List<Tour>> Function() load;

  @override
  Future<List<Tour>> getTours() => load();

  @override
  Future<Tour> getTour(int id) async => (await load()).first;
}
