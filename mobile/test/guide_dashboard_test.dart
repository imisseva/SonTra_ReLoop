import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/core/constants/app_config.dart';
import 'package:son_tra_trail_quest/dashboard/data/user_home_data.dart';
import 'package:son_tra_trail_quest/guide/data/guide_notification_repository.dart';
import 'package:son_tra_trail_quest/guide/data/trip_repository.dart';
import 'package:son_tra_trail_quest/guide/domain/trip.dart';
import 'package:son_tra_trail_quest/guide/pages/guide_dashboard_page.dart';
import 'package:son_tra_trail_quest/guide/widgets/guide_overview_widgets.dart';
import 'package:son_tra_trail_quest/profile/pages/settings_page.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/domain/repositories/tour_repository.dart';

class _FakeTourRepository implements TourRepository {
  const _FakeTourRepository({this.tours = const {}});

  final Map<int, Tour> tours;

  @override
  Future<List<Tour>> getTours() async => tours.values.toList();

  @override
  Future<Tour> getTour(int id) async {
    final tour = tours[id];
    if (tour == null) throw Exception('Tour not found');
    return tour;
  }
}

Tour _sampleTour(int id) => Tour(
      id: id,
      title: 'Khám phá Đỉnh Bàn Cờ',
      description: 'Cung trekking Sơn Trà',
      imageUrl: '',
      difficulty: 'moderate',
      difficultyLabel: 'Trung bình',
      distanceKm: 6.5,
      durationHours: 4,
      price: 450000,
      priceFormatted: '450.000đ',
      checkpoints: const [
        TourCheckpoint(
          name: 'Bãi Đá Đen',
          description: 'Điểm tập trung xuất phát',
          order: 1,
          latitude: 16.12,
          longitude: 108.28,
        ),
      ],
    );

List<Map<String, dynamic>> _sampleTrips() {
  final tomorrow = DateTime.now()
      .add(const Duration(days: 1))
      .toIso8601String()
      .substring(0, 10);
  final nextWeek = DateTime.now()
      .add(const Duration(days: 7))
      .toIso8601String()
      .substring(0, 10);
  final today = DateTime.now().toIso8601String().substring(0, 10);

  return [
    {
      'id': 101,
      'tour_id': 1,
      'tour_title': 'Trekking Đỉnh Bàn Cờ sáng sớm',
      'first_location': 'Bãi Đá Đen',
      'departure_date': today,
      'start_time': '06:00:00',
      'end_time': '10:30:00',
      'booked_count': 8,
      'max_capacity': 12,
      'participant_count': 8,
      'present_count': 7,
      'status': 'in_progress',
    },
    {
      'id': 102,
      'tour_id': 1,
      'tour_title': 'Cung Mũi Nghê bình minh',
      'first_location': 'Bãi Đá Đen',
      'departure_date': tomorrow,
      'start_time': '05:30:00',
      'end_time': '09:30:00',
      'booked_count': 6,
      'max_capacity': 10,
      'participant_count': 6,
      'present_count': 0,
      'status': 'open',
    },
    {
      'id': 103,
      'tour_id': 2,
      'tour_title': 'Khám phá Cây Đa Ngàn Năm',
      'departure_date': nextWeek,
      'start_time': '07:00:00',
      'end_time': '11:00:00',
      'booked_count': 4,
      'max_capacity': 15,
      'participant_count': 4,
      'present_count': 0,
      'status': 'open',
    },
  ];
}

TripRepository _tripRepoWith(List<Map<String, dynamic>> data) => TripRepository(
      client: MockClient((request) async {
        return http.Response.bytes(
          utf8.encode(jsonEncode({'status': 'success', 'data': data})),
          200,
        );
      }),
    );

GuideNotificationRepository _notifRepoWith(
  List<Map<String, dynamic>> items, {
  int? unreadCount,
  void Function(Map<String, dynamic> body)? onMarkRead,
}) =>
    GuideNotificationRepository(
      client: MockClient((request) async {
        if (request.method == 'POST' &&
            request.url.path.endsWith('/mark-read/')) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          onMarkRead?.call(body);
          return http.Response.bytes(
            utf8.encode(jsonEncode({'status': 'success', 'updated_count': 2})),
            200,
          );
        }
        return http.Response.bytes(
          utf8.encode(jsonEncode({
            'status': 'success',
            'unread_count': unreadCount ??
                items.where((i) => i['is_unread'] == true).length,
            'data': items,
          })),
          200,
        );
      }),
    );

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    AuthSession.userId = 'guide-1';
    AuthSession.userName = 'Minh Anh';
    AuthSession.userEmail = 'guide@sontra.vn';
    AuthSession.userPhone = '0901234567';
    AuthSession.userRole = 'guide';
    AuthSession.accessToken = 'test-token';
  });

  tearDown(AuthSession.clear);

  testWidgets('shows skeleton while loading and respects reduced motion',
      (tester) async {
    final completer = Completer<http.Response>();
    final tripRepo = TripRepository(
      client: MockClient((_) => completer.future),
    );
    final notifRepo = _notifRepoWith([]);

    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: GuideDashboardPage(
            tripRepository: tripRepo,
            notificationRepository: notifRepo,
            tourRepository: const _FakeTourRepository(),
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.byType(GuideOverviewSkeleton), findsOneWidget);
    expect(find.text('Dẫn đoàn Sơn Trà'), findsOneWidget);
    expect(tester.takeException(), isNull);

    completer.complete(http.Response('{"data": []}', 200));
    await tester.pumpAndSettle();
    tripRepo.close();
    notifRepo.close();
  });

  testWidgets(
      'empty state renders cleanly and hides unauthorized Tạo lịch trình action',
      (tester) async {
    final tripRepo = _tripRepoWith([]);
    final notifRepo = _notifRepoWith([]);

    await tester.pumpWidget(
      MaterialApp(
        home: GuideDashboardPage(
          tripRepository: tripRepo,
          notificationRepository: notifRepo,
          tourRepository: const _FakeTourRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Xin chào, Minh Anh!'), findsOneWidget);
    expect(
      find.text('Chào mừng bạn đến với hệ thống Dẫn đoàn Sơn Trà!'),
      findsOneWidget,
    );
    expect(find.text('Số chuyến sắp tới'), findsOneWidget);
    expect(find.text('Tổng lượt dẫn đoàn'), findsOneWidget);
    expect(find.text('0'), findsNWidgets(2));
    expect(find.text('Bạn chưa có chuyến đi sắp tới'), findsOneWidget);
    expect(find.text('Tạo lịch trình'), findsNothing);
    await tester.scrollUntilVisible(
      find.text('Không có thông báo mới'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Không có thông báo mới'), findsOneWidget);
    expect(find.text('Xem bản đồ'), findsOneWidget);
    expect(find.text('Xem báo cáo'), findsOneWidget);
    expect(find.text('Tin nhắn đoàn'), findsOneWidget);
    expect(find.text('Cài đặt'), findsOneWidget);
    expect(tester.takeException(), isNull);

    tripRepo.close();
    notifRepo.close();
  });

  testWidgets(
      'populated state shows real counts, nearest trip details, notifications, and mark-all-read',
      (tester) async {
    final markCalls = <Map<String, dynamic>>[];
    final tripRepo = _tripRepoWith(_sampleTrips());
    final notifRepo = _notifRepoWith(
      [
        {
          'id': 'n1',
          'category': 'system_alert',
          'category_label': 'Cảnh báo BQL',
          'title': 'Cập nhật thời tiết Sơn Trà',
          'content': 'Gió nhẹ, tầm nhìn thoáng vào sáng mai.',
          'timestamp': '5 phút trước',
          'is_unread': true,
        },
        {
          'id': 'n2',
          'category': 'event',
          'category_label': 'Chuyến đi',
          'title': 'Nhắc kiểm tra điểm danh đoàn',
          'content': 'Vui lòng hoàn tất điểm danh trước giờ xuất phát.',
          'timestamp': '1 giờ trước',
          'is_unread': true,
        },
      ],
      onMarkRead: markCalls.add,
    );

    await tester.pumpWidget(
      MaterialApp(
        home: GuideDashboardPage(
          tripRepository: tripRepo,
          notificationRepository: notifRepo,
          tourRepository: _FakeTourRepository(tours: {1: _sampleTour(1)}),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('2'), findsOneWidget); // upcoming
    expect(find.text('3'), findsOneWidget); // total assigned
    expect(find.text('1 đang dẫn đoàn'), findsOneWidget);
    expect(find.text('Trekking Đỉnh Bàn Cờ sáng sớm'), findsOneWidget);
    expect(find.text('Bãi Đá Đen'), findsOneWidget);
    expect(find.text('8/12 du khách'), findsOneWidget);
    expect(find.text('Xem chi tiết'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('2 chưa đọc'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('2 chưa đọc'), findsOneWidget);

    final notifTitle = find.text('Thông báo mới');
    await tester.ensureVisible(notifTitle);
    await tester.tap(notifTitle);
    await tester.pumpAndSettle();

    expect(find.text('Nhắc kiểm tra điểm danh đoàn'), findsOneWidget);
    expect(find.text('Đánh dấu tất cả đã đọc'), findsOneWidget);
    await tester.tap(find.text('Đánh dấu tất cả đã đọc'));
    await tester.pumpAndSettle();

    expect(markCalls.length, 1);
    expect(markCalls.first['mark_all'], true);
    expect(find.text('Đánh dấu tất cả đã đọc'), findsNothing);
    Navigator.of(tester.element(find.text('Nhắc kiểm tra điểm danh đoàn')))
        .pop();
    await tester.pumpAndSettle();
    expect(find.text('2 chưa đọc'), findsNothing);

    tripRepo.close();
    notifRepo.close();
  });

  testWidgets('a finished trip appears first in schedule history on refresh',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(390, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final trip = {
      ..._sampleTrips().first,
      'tour_title': 'Chuyến demo vừa dẫn',
    };
    final trips = [trip];
    final tripRepo = _tripRepoWith(trips);
    final notifRepo = _notifRepoWith([]);
    addTearDown(tripRepo.close);
    addTearDown(notifRepo.close);

    await tester.pumpWidget(MaterialApp(
      home: GuideDashboardPage(
        guide: true,
        tripRepository: tripRepo,
        notificationRepository: notifRepo,
      ),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lịch trình'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lịch sử'));
    await tester.pumpAndSettle();
    expect(find.text('Chuyến demo vừa dẫn'), findsNothing);

    trip['status'] = 'completed';
    trip['actual_ended_at'] = '2026-12-29T10:00:00Z';
    trips.insert(0, {
      ...trip,
      'id': 104,
      'tour_title': 'Chuyến đã dẫn trước đó',
      'actual_ended_at': '2026-12-29T04:00:00Z',
    });
    await tester.tap(find.text('Tải lại'));
    await tester.pumpAndSettle();

    final latest = find.text('Chuyến demo vừa dẫn');
    final older = find.text('Chuyến đã dẫn trước đó');
    expect(latest, findsOneWidget);
    expect(older, findsOneWidget);
    expect(tester.getTopLeft(latest).dy, lessThan(tester.getTopLeft(older).dy));
    await tester.tap(find.text('Đang đi'));
    await tester.pumpAndSettle();
    expect(latest, findsNothing);
  });

  testWidgets('stat cards, bottom nav, quick actions, and logout work',
      (tester) async {
    var loggedOut = false;
    final tripRepo = _tripRepoWith(_sampleTrips());
    final notifRepo = _notifRepoWith([]);

    await tester.pumpWidget(
      MaterialApp(
        home: GuideDashboardPage(
          onLogout: () => loggedOut = true,
          tripRepository: tripRepo,
          notificationRepository: notifRepo,
          tourRepository: _FakeTourRepository(tours: {1: _sampleTour(1)}),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Tap upcoming stat card -> Lịch trình tab
    await tester.tap(find.text('Số chuyến sắp tới'));
    await tester.pumpAndSettle();
    expect(find.text('Lịch trình được phân công'), findsOneWidget);

    // Tap Dẫn đoàn bottom nav tab
    await tester.tap(find.text('Dẫn đoàn').last);
    await tester.pumpAndSettle();
    expect(find.text('Dẫn đoàn thực địa'), findsOneWidget);

    // Tap Tài khoản bottom nav tab
    await tester.tap(find.text('Tài khoản'));
    await tester.pumpAndSettle();
    expect(find.text('Hướng dẫn viên Dẫn đoàn'), findsOneWidget);

    // Back to Tổng quan and open Report sheet
    await tester.tap(find.text('Tổng quan'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Xem báo cáo'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Xem báo cáo'));
    await tester.pumpAndSettle();
    expect(find.text('Báo cáo dẫn đoàn'), findsOneWidget);
    Navigator.of(tester.element(find.text('Báo cáo dẫn đoàn'))).pop();
    await tester.pumpAndSettle();

    // Open Settings from Quick Actions
    await tester.scrollUntilVisible(
      find.text('Cài đặt'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Cài đặt'));
    await tester.pumpAndSettle();
    expect(find.byType(SettingsPage), findsOneWidget);
    Navigator.of(tester.element(find.byType(SettingsPage))).pop();
    await tester.pumpAndSettle();

    // Logout confirmation dialog
    await tester.tap(find.byTooltip('Đăng xuất'));
    await tester.pumpAndSettle();
    expect(find.text('Đăng xuất?'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Đăng xuất'));
    await tester.pumpAndSettle();
    expect(loggedOut, true);

    tripRepo.close();
    notifRepo.close();
  });

  testWidgets('responsive across mobile, tablet, desktop, and 1.3x text scale',
      (tester) async {
    final sizes = [
      const Size(360, 780),
      const Size(375, 812),
      const Size(390, 844),
      const Size(430, 932),
      const Size(768, 1024),
      const Size(1280, 800),
    ];

    for (final size in sizes) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      final tripRepo = _tripRepoWith(_sampleTrips());
      final notifRepo = _notifRepoWith([
        {
          'id': 'n1',
          'category_label': 'Cảnh báo',
          'title': 'Thông báo kiểm thử độ rộng màn hình $size',
          'content': 'Nội dung mẫu',
          'timestamp': 'Vừa xong',
          'is_unread': true,
        },
      ]);

      await tester.pumpWidget(
        MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(
              size: size,
              textScaler: const TextScaler.linear(1.3),
              disableAnimations: true,
            ),
            child: GuideDashboardPage(
              tripRepository: tripRepo,
              notificationRepository: notifRepo,
              tourRepository: _FakeTourRepository(tours: {1: _sampleTour(1)}),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: 'Failed at size $size');

      tripRepo.close();
      notifRepo.close();
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });

  testWidgets('customer mode preserves original view without guide bottom nav',
      (tester) async {
    final tripRepo = _tripRepoWith([]);
    final notifRepo = _notifRepoWith([]);

    await tester.pumpWidget(
      MaterialApp(
        home: GuideDashboardPage(
          guide: false,
          tripRepository: tripRepo,
          notificationRepository: notifRepo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Đoàn trekking của tôi'), findsOneWidget);
    expect(find.byType(GuideBottomNavBar), findsNothing);
    expect(find.text('Tài khoản'), findsNothing);
    expect(tester.takeException(), isNull);

    tripRepo.close();
    notifRepo.close();
  });

  test('resolveGuideImageUrl rewrites localhost/127.0.0.1 to Appconfig.baseUrl',
      () {
    final baseUri = Uri.parse(Appconfig.baseUrl);
    final rewrittenLocalhost = resolveGuideImageUrl(
      'http://localhost:8000/media/tours/tour_abc.jpg',
    );
    final rewrittenLoopback = resolveGuideImageUrl(
      'http://127.0.0.1:8000/media/tours/tour_xyz.jpg',
    );
    final resolvedRelative = resolveGuideImageUrl('/media/tours/rel.jpg');

    expect(
      rewrittenLocalhost,
      '${baseUri.scheme}://${baseUri.host}:${baseUri.port}/media/tours/tour_abc.jpg',
    );
    expect(
      rewrittenLoopback,
      '${baseUri.scheme}://${baseUri.host}:${baseUri.port}/media/tours/tour_xyz.jpg',
    );
    expect(resolvedRelative, '${Appconfig.baseUrl}/media/tours/rel.jpg');
    expect(
      resolveGuideImageUrl('https://cdn.example.com/photo.jpg'),
      'https://cdn.example.com/photo.jpg',
    );
    expect(resolveGuideImageUrl('  '), isNull);
  });

  test(
      'Tour.fromJson and Trip.imageCandidates prioritize images over cover_image_url',
      () {
    final tour = Tour.fromJson({
      'id': 9,
      'title': 'Tour Ảnh Thật',
      'cover_image_url': 'https://example.com/cover.jpg',
      'images': [
        'https://example.com/img1.jpg',
        {'url': 'https://example.com/img2.jpg'},
        {'image_url': 'https://example.com/img1.jpg'},
      ],
    });
    expect(tour.images, [
      'https://example.com/img1.jpg',
      'https://example.com/img2.jpg',
    ]);
    expect(tour.imageUrl, 'https://example.com/img1.jpg');

    final trip = Trip({
      'id': 12,
      'tour_id': 9,
      'tour_title': 'Trip Ảnh Thật',
      'cover_image_url': 'https://example.com/cover.jpg',
      'images': [
        {'image_url': 'https://example.com/trip-img1.jpg'},
        'https://example.com/trip-img2.jpg',
      ],
    });
    expect(trip.imageCandidates, [
      'https://example.com/trip-img1.jpg',
      'https://example.com/trip-img2.jpg',
      'https://example.com/cover.jpg',
    ]);
  });

  testWidgets(
      'upcoming trip card shows placeholder instead of demo asset when backend has no images',
      (tester) async {
    final tripRepo = _tripRepoWith(_sampleTrips());
    final notifRepo = _notifRepoWith([]);

    await tester.pumpWidget(
      MaterialApp(
        home: GuideDashboardPage(
          tripRepository: tripRepo,
          notificationRepository: notifRepo,
          tourRepository: _FakeTourRepository(tours: {1: _sampleTour(1)}),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Chưa có ảnh chuyến đi'), findsOneWidget);
    // Only the welcome banner uses the bundled Son Tra banner asset.
    final bannerImages = tester
        .widgetList<Image>(find.byType(Image))
        .where((img) =>
            img.image is AssetImage &&
            (img.image as AssetImage).assetName == kSonTraBannerAsset)
        .toList();
    expect(bannerImages.length, 1);

    tripRepo.close();
    notifRepo.close();
  });

  for (final size in const [Size(390, 844), Size(375, 812)]) {
    testWidgets(
        'Guide redesign renders chat rooms, Leading, Schedule, Profile cleanly at ${size.width.toInt()}x${size.height.toInt()}',
        (tester) async {
      await tester.binding.setSurfaceSize(size);
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final tripRepo = _tripRepoWith(_sampleTrips());
      final notifRepo = _notifRepoWith([]);
      final chatClient = MockClient((_) async => http.Response.bytes(
            utf8.encode(jsonEncode({
              'data': [
                {
                  'schedule_id': 101,
                  'title': 'Đoàn Bàn Cờ Sáng Sớm',
                  'departure_date': '2026-12-28',
                  'start_time': '06:00:00',
                  'end_time': '10:30:00',
                  'status': 'open',
                  'last_message': 'HDV: Điểm danh tại Bãi Đá Đen nhé.',
                  'last_message_at': '2026-12-21T09:00:00Z',
                },
              ],
            })),
            200,
          ));

      await tester.pumpWidget(
        MaterialApp(
          home: GuideDashboardPage(
            onLogout: () {},
            tripRepository: tripRepo,
            notificationRepository: notifRepo,
            tourRepository: _FakeTourRepository(tours: {1: _sampleTour(1)}),
            chatGroupsRepository: UserChatGroupsRepository(client: chatClient),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Hoàn thành: 0'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Phòng chat của tôi'),
        220,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Đoàn Bàn Cờ Sáng Sớm'), findsOneWidget);
      expect(find.text('Vào chat'), findsOneWidget);

      await tester.tap(find.text('Dẫn đoàn').last);
      await tester.pumpAndSettle();
      expect(find.text('Dẫn đoàn thực địa'), findsOneWidget);
      expect(find.text('Điều phối & điểm danh'), findsWidgets);
      expect(find.text('Chi tiết'), findsWidgets);

      await tester.tap(find.text('Lịch trình'));
      await tester.pumpAndSettle();
      expect(find.text('Lịch trình được phân công'), findsOneWidget);
      expect(find.text('Đang đi'), findsOneWidget);
      expect(find.text('Lịch sử'), findsOneWidget);
      await tester.tap(find.text('Đang đi'));
      await tester.pumpAndSettle();
      expect(find.text('Đang diễn ra'), findsWidgets);

      await tester.tap(find.text('Tài khoản'));
      await tester.pumpAndSettle();
      expect(find.text('Hướng dẫn viên Dẫn đoàn'), findsOneWidget);
      expect(find.text('Cập nhật'), findsOneWidget);
      expect(find.text('Cài đặt ứng dụng'), findsOneWidget);
      expect(tester.takeException(), isNull);

      tripRepo.close();
      notifRepo.close();
      chatClient.close();
    });
  }
}
