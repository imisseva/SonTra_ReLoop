import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/guide/pages/chat_groups_page.dart';
import 'package:son_tra_trail_quest/guide/pages/schedule_chat_page.dart';
import 'package:son_tra_trail_quest/guide/pages/guide_dashboard_page.dart';
import 'package:son_tra_trail_quest/guide/data/trip_repository.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('old group moves to history and still opens chat directly',
      (tester) async {
    final paths = <String>[];
    final client = MockClient((request) async {
      paths.add(request.url.path);
      if (request.url.path.endsWith('/chat/groups/')) {
        return http.Response(
            jsonEncode({
              'data': [
                {
                  'schedule_id': 42,
                  'title': 'Son Tra morning',
                  'departure_date': '2000-12-01',
                  'start_time': '06:00:00',
                  'last_message': 'See you tomorrow',
                  'status': 'open',
                },
                {
                  'schedule_id': 43,
                  'title': 'Upcoming group',
                  'departure_date': '2099-12-21',
                  'status': 'open',
                },
              ]
            }),
            200);
      }
      return http.Response(
          jsonEncode({
            'data': {'title': 'Son Tra morning', 'messages': []}
          }),
          200);
    });
    await tester.pumpWidget(MaterialApp(home: ChatGroupsPage(client: client)));
    await tester.pumpAndSettle();
    expect(find.text('Upcoming group'), findsOneWidget);
    expect(find.text('Son Tra morning'), findsNothing);
    await tester.tap(find.text('Lịch sử'));
    await tester.pumpAndSettle();
    expect(find.textContaining('See you tomorrow'), findsOneWidget);
    expect(find.text('Upcoming group'), findsNothing);
    await tester.tap(find.text('Son Tra morning'));
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<ScheduleChatPage>(find.byType(ScheduleChatPage))
            .scheduleId,
        42);
    expect(
        paths, ['/api/v1/tours/chat/groups/', '/api/v1/tours/field/42/chat/']);
    await tester.pumpWidget(const SizedBox());
    client.close();
  });

  testWidgets('traveller dashboard archives past trips with stale statuses',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    final repository = TripRepository(client: MockClient((_) async {
      return http.Response(
          jsonEncode({
            'data': [
              {
                'id': 42,
                'tour_title': 'Past open trip',
                'departure_date': '2000-12-05',
                'status': 'open',
              },
              {
                'id': 43,
                'tour_title': 'Past running trip',
                'departure_date': '2000-12-06',
                'status': 'running',
              },
              {
                'id': 44,
                'tour_title': 'Future trip',
                'departure_date': '2099-12-23',
                'status': 'open',
              },
            ]
          }),
          200);
    }));
    addTearDown(repository.close);
    await tester.pumpWidget(MaterialApp(
      home: GuideDashboardPage(guide: false, tripRepository: repository),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Future trip'), findsOneWidget);
    expect(find.text('Past open trip'), findsNothing);
    await tester.tap(find.text('Đang đi'));
    await tester.pumpAndSettle();
    expect(find.text('Past running trip'), findsNothing);
    await tester.tap(find.text('Lịch sử'));
    await tester.pumpAndSettle();
    expect(find.text('Past open trip'), findsOneWidget);
    expect(find.text('Past running trip'), findsOneWidget);
    expect(find.text('Future trip'), findsNothing);
    expect(find.textContaining('Đã qua lịch'), findsNWidgets(2));
  });
}
