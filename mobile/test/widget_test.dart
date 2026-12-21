// This is a basic Flutter widget test.
//
// To perform an interaction with a widget in your test, use the WidgetTester
// utility in the flutter_test package. For example, you can send tap and scroll
// gestures. You can also use WidgetTester to find child widgets in the widget
// tree, read text, and verify that the values of widget properties are correct.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:son_tra_trail_quest/main.dart';
import 'package:son_tra_trail_quest/dashboard/pages/dashboard.dart';
import 'package:son_tra_trail_quest/dashboard/pages/safe_trekking_page.dart';

void main() {
  testWidgets('renders the Son Tra app shell', (WidgetTester tester) async {
    await tester.pumpWidget(const MyApp());

    expect(find.text('Khám Phá Sơn Trà Có\nTrách Nhiệm'), findsOneWidget);
    expect(find.text('Bắt đầu trải nghiệm'), findsOneWidget);
  });

  testWidgets('dashboard opens discovery from its main action on a small phone',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(320, 700));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(const MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(
            size: Size(320, 700), textScaler: TextScaler.linear(1.5)),
        child: DashboardPage(userName: 'Nguyễn Hoàng Minh Anh'),
      ),
    ));
    await tester.pump();
    expect(find.byType(SafeTrekkingPage), findsNothing);
    await tester.tap(find.text('Xem cung đường'));
    await tester.pump();
    expect(find.byType(SafeTrekkingPage), findsOneWidget);
    expect(find.byTooltip('Đoàn của tôi'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 20));
  });
}
