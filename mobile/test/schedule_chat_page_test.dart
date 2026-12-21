import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/guide/pages/schedule_chat_page.dart';

void main() {
  setUp(() {
    AuthSession.userId = '10';
    AuthSession.userRole = 'guide';
    AuthSession.userName = 'HDV An';
    AuthSession.accessToken = 'test-token';
  });

  tearDown(AuthSession.clear);

  testWidgets(
      'renders SONTRARELOOP system welcome card and distinguishes guide, admin, and customer bubbles',
      (tester) async {
    final messages = <Map<String, dynamic>>[
      {
        'id': 3,
        'sender_id': 99,
        'sender_name': 'Admin BQL',
        'sender_type': 'admin',
        'message_type': 'text',
        'sender': {
          'id': 99,
          'name': 'Admin BQL',
          'avatar_url': null,
          'role': 'system_admin',
          'sender_type': 'admin',
        },
        'is_mine': false,
        'content': 'Thời tiết sáng mai thuận lợi, chúc đoàn đi an toàn.',
        'is_departure_notice': false,
        'created_at': '2026-12-21T08:15:00Z',
      },
      {
        'id': 2,
        'sender_id': 10,
        'sender_name': 'HDV An',
        'sender_type': 'guide',
        'message_type': 'text',
        'sender': {
          'id': 10,
          'name': 'HDV An',
          'avatar_url': null,
          'role': 'guide',
          'sender_type': 'guide',
        },
        'is_mine': true,
        'content': 'Chào cả đoàn, hẹn gặp mọi người 06:00 tại điểm tập trung nhé!',
        'is_departure_notice': false,
        'created_at': '2026-12-21T08:10:00Z',
      },
      {
        'id': 1,
        'sender_id': null,
        'sender_name': 'SONTRARELOOP',
        'sender_type': 'system',
        'message_type': 'system_message',
        'system_label': 'Thông báo tự động từ hệ thống',
        'sender': {
          'id': null,
          'name': 'SONTRARELOOP',
          'avatar_url': null,
          'role': 'system',
          'sender_type': 'system',
        },
        'is_mine': false,
        'content': '1. Thông tin đơn đặt tour\n• Hành trình: Đỉnh Bàn Cờ\n\n'
            '2. Ngày và giờ khởi hành\n• Khởi hành lúc 06:00\n\n'
            '3. Điểm tập trung\n• Cổng Sơn Trà\n\n'
            '4. Lịch trình chi tiết\n• Trạm 1: Đỉnh Bàn Cờ\n\n'
            '5. Thông tin hướng dẫn viên\n• Hướng dẫn viên: HDV An · SĐT: 0905111222',
        'is_departure_notice': true,
        'created_at': '2026-12-21T08:00:00Z',
      },
    ];

    final client = MockClient((request) async {
      if (request.method == 'POST') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        messages.insert(0, {
          'id': 4,
          'sender_id': 10,
          'sender_name': 'HDV An',
          'sender_type': 'guide',
          'message_type': 'text',
          'sender': {
            'id': 10,
            'name': 'HDV An',
            'avatar_url': null,
            'role': 'guide',
            'sender_type': 'guide',
          },
          'is_mine': true,
          'content': body['content'],
          'is_departure_notice': false,
          'created_at': '2026-12-21T08:20:00Z',
        });
        return http.Response.bytes(
          utf8.encode(jsonEncode({'data': {'id': 4}})),
          201,
        );
      }
      return http.Response.bytes(
        utf8.encode(
          jsonEncode({
            'data': {'title': 'Đỉnh Bàn Cờ', 'messages': messages}
          }),
        ),
        200,
      );
    });

    tester.view.physicalSize = const Size(430, 932);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(home: ScheduleChatPage(scheduleId: 47, client: client)),
    );
    await tester.pumpAndSettle();

    expect(find.text('Admin BQL'), findsOneWidget);
    expect(find.text('Ban Quản Lý'), findsOneWidget);
    expect(find.text('Bạn'), findsOneWidget);
    expect(find.text('Hướng dẫn viên'), findsOneWidget);
    expect(find.text('Đã gửi'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('SONTRARELOOP'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('SONTRARELOOP'), findsOneWidget);
    expect(find.text('Thông báo tự động từ hệ thống'), findsOneWidget);
    expect(find.text('Thông báo tự động'), findsOneWidget);
    expect(find.textContaining('Trí Cò Đơn'), findsNothing);
    expect(
      tester
          .widgetList<Image>(find.byType(Image))
          .any((img) =>
              img.image is AssetImage &&
              (img.image as AssetImage).assetName ==
                  'assets/images/logotrang1.png'),
      true,
    );

    await tester.enterText(find.byType(TextField), 'Đã cập nhật điểm đón');
    await tester.tap(find.byIcon(Icons.send_rounded));
    await tester.pumpAndSettle();
    expect(find.text('Đã cập nhật điểm đón'), findsOneWidget);

    await tester.pumpWidget(const SizedBox());
    client.close();
  });
}
