import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:son_tra_trail_quest/auth/data/services/auth_session.dart';
import 'package:son_tra_trail_quest/dashboard/data/user_home_data.dart';
import 'package:son_tra_trail_quest/dashboard/data/weather_service.dart';
import 'package:son_tra_trail_quest/dashboard/pages/dashboard.dart';
import 'package:son_tra_trail_quest/dashboard/pages/safe_trekking_page.dart';
import 'package:son_tra_trail_quest/flash_sales/data/flash_sale_repository.dart';
import 'package:son_tra_trail_quest/guide/data/guide_notification_repository.dart';
import 'package:son_tra_trail_quest/guide/data/trip_repository.dart';
import 'package:son_tra_trail_quest/missions/data/mission_repository.dart';
import 'package:son_tra_trail_quest/missions/pages/mission_list_page.dart';
import 'package:son_tra_trail_quest/profile/data/profile_repository.dart';
import 'package:son_tra_trail_quest/profile/pages/profile_page.dart';
import 'package:son_tra_trail_quest/rewards/data/reward_repository.dart';
import 'package:son_tra_trail_quest/rewards/pages/rewards_page.dart';
import 'package:son_tra_trail_quest/tours/domain/entities/tour.dart';
import 'package:son_tra_trail_quest/tours/domain/repositories/tour_repository.dart';

const _viewports = [
  Size(360, 780),
  Size(375, 812),
  Size(390, 844),
  Size(430, 932),
];

http.Response _jsonResponse(Object data, [int status = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(data)),
      status,
      headers: const {'content-type': 'application/json; charset=utf-8'},
    );

class _FakeTourRepo implements TourRepository {
  _FakeTourRepo(this.tours);

  final List<Tour> tours;

  @override
  Future<Tour> getTour(int id) async =>
      tours.firstWhere((t) => t.id == id, orElse: () => tours.first);

  @override
  Future<List<Tour>> getTours() async => tours;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    AuthSession.accessToken = 'user-token';
    AuthSession.userName = 'Nguyễn Minh Anh';
    AuthSession.userEmail = 'minhanh@example.com';
    AuthSession.userPhone = '0905123456';
  });

  tearDown(AuthSession.clear);

  for (final size in _viewports) {
    testWidgets(
      'User Home renders live weather, chat room, trips, stats without overflow at ${size.width.toInt()}x${size.height.toInt()}',
      (tester) async {
        await tester.binding.setSurfaceSize(size);
        addTearDown(() => tester.binding.setSurfaceSize(null));

        final tripClient = MockClient((request) async {
          return _jsonResponse({
            'data': [
              {
                'id': 11,
                'tour_id': 5,
                'tour_title': 'Đỉnh Bàn Cờ – Cây Đa Di Sản',
                'departure_date': '2026-12-28',
                'start_time': '06:30',
                'end_time': '11:00',
                'location_name': 'Chân dốc Hoàng Sa',
                'status': 'open',
              },
            ],
          });
        });

        final chatClient = MockClient((request) async {
          return _jsonResponse({
            'data': [
              {
                'schedule_id': 11,
                'title': 'Đoàn Bàn Cờ 28/12',
                'departure_date': '2026-12-28',
                'start_time': '06:30',
                'end_time': '11:00',
                'status': 'open',
                'last_message': 'HDV: Mọi người mang 1.5L nước nhé.',
                'last_message_at': '2026-12-21T09:00:00Z',
              },
            ],
          });
        });

        final notifClient = MockClient((request) async {
          return _jsonResponse({
            'unread_count': 2,
            'data': [
              {
                'id': 1,
                'title': 'Xác nhận lịch trình',
                'content': 'Chuyến đi của bạn đã sẵn sàng.',
                'is_unread': true,
              },
            ],
          });
        });

        final rewardClient = MockClient((request) async {
          if (request.url.path.endsWith('/stats/')) {
            return _jsonResponse({
              'points': 320,
              'total_km': 14.5,
              'total_trash_kg': 2.4,
              'rank': 'Đại sứ Sơn Trà',
            });
          }
          return _jsonResponse({'results': []});
        });

        final flashClient = MockClient((_) async => _jsonResponse({
              'data': {'has_session': false}
            }));

        final tourRepo = _FakeTourRepo([
          Tour.fromJson({
            'id': 5,
            'title': 'Đỉnh Bàn Cờ – Cây Đa Di Sản',
            'difficulty_level': 'moderate',
            'duration_hours': 4.5,
            'price': 350000,
            'price_formatted': '350.000 đ',
            'route': {'total_distance_km': 6.4},
          }),
        ]);

        await tester.pumpWidget(
          MaterialApp(
            home: MediaQuery(
              data: MediaQueryData(
                size: size,
                textScaler: const TextScaler.linear(1.2),
              ),
              child: DashboardPage(
                userName: 'Nguyễn Minh Anh',
                tripRepository: TripRepository(client: tripClient),
                chatGroupsRepository:
                    UserChatGroupsRepository(client: chatClient),
                notificationRepository:
                    GuideNotificationRepository(client: notifClient),
                rewardRepository: RewardRepository(client: rewardClient),
                flashSaleRepository: FlashSaleRepository(client: flashClient),
                tourRepository: tourRepo,
                weatherLoader: () async => SonTraWeather(
                  temperature: 26,
                  wind: 12,
                  precipitation: 0,
                  code: 1,
                  isDay: true,
                  updatedAt: DateTime(2026, 12, 21, 9),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('SONTRARELOOP'), findsOneWidget);
        expect(find.text('26°C'), findsOneWidget);
        expect(find.text('Khám phá Sơn Trà'), findsOneWidget);
        expect(find.text('320'), findsOneWidget);
        expect(find.text('Phòng chat của tôi'), findsOneWidget);
        expect(find.text('Đoàn Bàn Cờ 28/12'), findsOneWidget);
        expect(find.text('Vào chat'), findsOneWidget);
        expect(find.text('Chuyến đi sắp tới'), findsOneWidget);
        expect(find.text('Đỉnh Bàn Cờ – Cây Đa Di Sản'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets('AI assistant sheet renders with opaque surface background',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final emptyClient = MockClient((_) async => _jsonResponse({'data': []}));
    await tester.pumpWidget(
      MaterialApp(
        home: DashboardPage(
          userName: 'Thành',
          tripRepository: TripRepository(client: emptyClient),
          chatGroupsRepository: UserChatGroupsRepository(client: emptyClient),
          notificationRepository:
              GuideNotificationRepository(client: emptyClient),
          rewardRepository: RewardRepository(client: MockClient(
              (_) async => _jsonResponse({'points': 0, 'total_km': 0}))),
          tourRepository: _FakeTourRepo(const []),
          weatherLoader: () async => SonTraWeather(
            temperature: 24,
            wind: 10,
            precipitation: 0,
            code: 1,
            isDay: true,
            updatedAt: DateTime(2026, 12, 21, 9),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Trợ lý AI'));
    await tester.pumpAndSettle();

    expect(find.text('Trợ lý Sơn Trà'), findsOneWidget);
    final material = tester.widget<Material>(
      find.ancestor(
        of: find.text('Trợ lý Sơn Trà'),
        matching: find.byType(Material),
      ).first,
    );
    expect(material.color, isNot(Colors.transparent));
    expect(tester.takeException(), isNull);
  });

  testWidgets('Home shows chat empty state and weather error retry cleanly',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(375, 812));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final emptyClient = MockClient((_) async => _jsonResponse({'data': []}));
    final emptyReward = MockClient(
        (_) async => _jsonResponse({'points': 0, 'total_km': 0}));

    await tester.pumpWidget(
      MaterialApp(
        home: DashboardPage(
          userName: 'Linh',
          tripRepository: TripRepository(client: emptyClient),
          chatGroupsRepository: UserChatGroupsRepository(client: emptyClient),
          notificationRepository:
              GuideNotificationRepository(client: emptyClient),
          rewardRepository: RewardRepository(client: emptyReward),
          tourRepository: _FakeTourRepo(const []),
          weatherLoader: () async => throw Exception('offline'),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Thử lại'), findsOneWidget);
    expect(find.text('Bạn chưa tham gia nhóm chat nào'), findsOneWidget);
    expect(find.text('Chưa có chuyến đi sắp tới'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'Explore, Missions, Rewards, Profile render cleanly on narrow phone 360x780',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(360, 780));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    // 1. Explore
    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(
              size: Size(360, 780), textScaler: TextScaler.linear(1.2)),
          child: SafeTrekkingPage(
            repository: _FakeTourRepo([
              Tour.fromJson({
                'id': 1,
                'title': 'Cung đường Bãi Nam',
                'difficulty_level': 'easy',
                'duration_hours': 3,
                'price': 250000,
                'price_formatted': '250.000 đ',
                'route': {'total_distance_km': 4.5},
              }),
            ]),
            onTrips: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Cung đường Bãi Nam'), findsOneWidget);
    expect(tester.takeException(), isNull);

    // 2. Missions
    final missionClient = MockClient((_) async => _jsonResponse({
          'results': [
            {
              'id': 1,
              'title': 'Dọn rác Bãi Bắc',
              'desc': 'Thu gom 1kg rác nhựa.',
              'points': 50,
              'status': 'in_progress',
              'progress': 40,
            },
            {
              'id': 2,
              'title': 'Check-in Cây Đa',
              'desc': 'Chụp ảnh tại điểm hẹn.',
              'points': 30,
              'status': 'completed',
              'progress': 100,
            },
          ],
        }));
    final rewardStatsClient =
        MockClient((_) async => _jsonResponse({'points': 180}));

    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(
              size: Size(360, 780), textScaler: TextScaler.linear(1.2)),
          child: MissionListPage(
            repository: MissionRepositoryImpl(client: missionClient),
            rewardRepository: RewardRepository(client: rewardStatsClient),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Nhiệm vụ xanh'), findsOneWidget);
    expect(find.text('Dọn rác Bãi Bắc'), findsOneWidget);
    expect(find.text('180 RE-Points'), findsOneWidget);
    expect(tester.takeException(), isNull);

    // 3. Rewards
    final rewardsClient = MockClient((request) async {
      if (request.url.path.endsWith('/stats/')) {
        return _jsonResponse({'points': 250});
      }
      return _jsonResponse({
        'results': [
          {
            'id': 10,
            'title': 'Giảm 50K tour Sơn Trà',
            'points_required': 150,
            'can_claim': true,
            'can_use': false,
            'eligibility_reason': 'Đủ điểm đổi ngay',
          },
          {
            'id': 11,
            'title': 'Nước suối eco miễn phí',
            'points_required': 50,
            'can_claim': false,
            'can_use': true,
            'eligibility_reason': 'Đã có trong ví',
          },
        ],
      });
    });

    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(
              size: Size(360, 780), textScaler: TextScaler.linear(1.2)),
          child: RewardsPage(
            repository: RewardRepository(client: rewardsClient),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('250 RE-Points'), findsOneWidget);
    expect(find.text('Giảm 50K tour Sơn Trà'), findsWidgets);
    await tester.scrollUntilVisible(
      find.text('Đã lưu (1)'),
      120,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Đã lưu (1)'), findsOneWidget);
    expect(tester.takeException(), isNull);

    // 4. Profile
    final profileRewardClient = MockClient((_) async => _jsonResponse({
          'points': 250,
          'total_km': 18.2,
          'total_trash_kg': 3.5,
          'rank': 'Chiến binh Xanh',
        }));

    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(
              size: Size(360, 780), textScaler: TextScaler.linear(1.2)),
          child: ProfilePage(
            userName: 'Nguyễn Minh Anh',
            repository: const ProfileRepository(),
            rewardRepository: RewardRepository(client: profileRewardClient),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Nguyễn Minh Anh'), findsOneWidget);
    expect(find.text('18.2 km'), findsOneWidget);
    expect(find.text('3.5 kg'), findsOneWidget);
    expect(find.text('Chiến binh Xanh'), findsOneWidget);
    expect(find.text('Xem và xác minh số điện thoại'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
