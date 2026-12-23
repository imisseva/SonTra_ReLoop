import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../../core/network/api_client.dart';
import '../../chat/pages/chat_sheet.dart';
import '../../community/pages/community_page.dart';
import '../../flash_sales/data/flash_sale_repository.dart';
import '../../flash_sales/domain/entities/flash_sale.dart';
import '../../flash_sales/pages/flash_sale_page.dart';
import '../../guide/data/guide_notification_repository.dart';
import '../../guide/data/trip_repository.dart';
import '../../guide/domain/trip.dart';
import '../../guide/pages/chat_groups_page.dart';
import '../../guide/pages/guide_dashboard_page.dart';
import '../../guide/pages/schedule_chat_page.dart';
import '../../guide/pages/trip_detail_page.dart';
import '../../guide/widgets/guide_secondary_sheets.dart';
import '../../health/pages/health_page.dart';
import '../../missions/pages/mission_list_page.dart';
import '../../profile/pages/profile_page.dart';
import '../../rewards/data/reward_repository.dart';
import '../../rewards/pages/rewards_page.dart';
import '../../tours/domain/repositories/tour_repository.dart';
import '../data/user_home_data.dart';
import '../data/weather_service.dart';
import '../theme/user_eco_theme.dart';
import '../widgets/bottom_navigation.dart';
import '../widgets/user_home_widgets.dart';
import 'safe_trekking_page.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({
    super.key,
    this.userName,
    this.onLogout,
    this.tripRepository,
    this.notificationRepository,
    this.chatGroupsRepository,
    this.rewardRepository,
    this.flashSaleRepository,
    this.tourRepository,
    this.weatherLoader,
  });

  final String? userName;
  final VoidCallback? onLogout;
  final TripRepository? tripRepository;
  final GuideNotificationRepository? notificationRepository;
  final UserChatGroupsRepository? chatGroupsRepository;
  final RewardRepository? rewardRepository;
  final FlashSaleRepository? flashSaleRepository;
  final TourRepository? tourRepository;
  final Future<SonTraWeather> Function()? weatherLoader;

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final userName = AuthSession.userName ?? widget.userName ?? 'Bạn';
    return PopScope(
      canPop: _index == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _index != 0) {
          _setTab(0);
        }
      },
      child: Scaffold(
        backgroundColor: EcoColors.background,
        body: IndexedStack(
          index: _index,
          children: [
            _HomeTab(
              userName: userName,
              onTabChanged: _setTab,
              tripRepository: widget.tripRepository,
              notificationRepository: widget.notificationRepository,
              chatGroupsRepository: widget.chatGroupsRepository,
              rewardRepository: widget.rewardRepository,
              flashSaleRepository: widget.flashSaleRepository,
              weatherLoader: widget.weatherLoader,
            ),
            SafeTrekkingPage(
              repository: widget.tourRepository,
              onBack: () => _setTab(0),
              onTrips: () => _push(
                const GuideDashboardPage(guide: false),
              ),
            ),
            MissionListPage(
              onTabChanged: _setTab,
              onBack: () => _setTab(0),
            ),
            RewardsPage(
              onTabChanged: _setTab,
              onBack: () => _setTab(0),
            ),
            ProfilePage(
              userName: userName,
              onTabChanged: _setTab,
              onLogout: widget.onLogout,
              onBack: () => _setTab(0),
            ),
          ],
        ),
        floatingActionButton: _index == 0 ? const _AiChatFab() : null,
        bottomNavigationBar: DashboardBottomNavigation(
          selectedIndex: _index,
          onChanged: _setTab,
        ),
      ),
    );
  }

  void _setTab(int index) {
    if (index >= 0 && index <= 4 && index != _index) {
      setState(() => _index = index);
    }
  }

  Future<void> _push(Widget page) async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => page),
    );
  }
}

class _AiChatFab extends StatelessWidget {
  const _AiChatFab();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 44,
      child: FloatingActionButton.extended(
        heroTag: 'user_ai_chat_fab',
        backgroundColor: EcoColors.primary,
        foregroundColor: Colors.white,
        elevation: 3,
        extendedPadding: const EdgeInsets.symmetric(horizontal: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        onPressed: () => showModalBottomSheet<void>(
          context: context,
          isScrollControlled: true,
          useSafeArea: true,
          backgroundColor: EcoColors.surface,
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
          ),
          builder: (_) => const ChatSheet(),
        ),
        icon: const Icon(Icons.auto_awesome_rounded, size: 17),
        label: const Text(
          'Trợ lý AI',
          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5),
        ),
      ),
    );
  }
}

class _HomeTab extends StatefulWidget {
  const _HomeTab({
    required this.userName,
    required this.onTabChanged,
    this.tripRepository,
    this.notificationRepository,
    this.chatGroupsRepository,
    this.rewardRepository,
    this.flashSaleRepository,
    this.weatherLoader,
  });

  final String userName;
  final ValueChanged<int> onTabChanged;
  final TripRepository? tripRepository;
  final GuideNotificationRepository? notificationRepository;
  final UserChatGroupsRepository? chatGroupsRepository;
  final RewardRepository? rewardRepository;
  final FlashSaleRepository? flashSaleRepository;
  final Future<SonTraWeather> Function()? weatherLoader;

  @override
  State<_HomeTab> createState() => _HomeTabState();
}

class _HomeTabState extends State<_HomeTab> {
  late final TripRepository _tripRepository =
      widget.tripRepository ?? TripRepository();
  late final GuideNotificationRepository _notificationRepository =
      widget.notificationRepository ?? GuideNotificationRepository();
  late final UserChatGroupsRepository _chatRepository =
      widget.chatGroupsRepository ?? const UserChatGroupsRepository();
  late final RewardRepository _rewardRepository =
      widget.rewardRepository ?? const RewardRepository();
  late final FlashSaleRepository _flashSaleRepository =
      widget.flashSaleRepository ?? FlashSaleRepository();

  bool _loading = true;
  bool _weatherLoading = true;
  bool _weatherError = false;
  SonTraWeather? _weather;
  List<Trip> _trips = const [];
  String? _tripsError;
  Future<void>? _refresh;
  UserChatGroupsSnapshot _chatSnapshot = const UserChatGroupsSnapshot();
  GuideNotificationFeed _notifications =
      const GuideNotificationFeed(items: [], unreadCount: 0);
  int _points = 0;
  double _totalKm = 0;
  FlashSaleSession? _flashSale;

  @override
  void initState() {
    super.initState();
    AuthSession.pointsRevision.addListener(_onPointsUpdated);
    _loadAll();
  }

  @override
  void dispose() {
    AuthSession.pointsRevision.removeListener(_onPointsUpdated);
    super.dispose();
  }

  void _onPointsUpdated() {
    if (mounted) _loadStats();
  }

  Future<void> _loadAll() => _refresh ??= _refreshAll();

  Future<void> _refreshAll() async {
    try {
      await Future.wait([_loadWeather(), _loadHomeData()]);
    } finally {
      _refresh = null;
    }
  }

  Future<void> _loadWeather() async {
    if (!mounted) return;
    setState(() {
      _weatherLoading = true;
      _weatherError = false;
    });
    try {
      final result =
          await (widget.weatherLoader?.call() ?? WeatherService.fetch());
      if (!mounted) return;
      setState(() {
        _weather = result;
        _weatherLoading = false;
        _weatherError = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _weatherLoading = false;
        _weatherError = _weather == null;
      });
    }
  }

  Future<void> _loadHomeData() async {
    if (!mounted) return;
    setState(() => _loading = true);

    final hasToken =
        AuthSession.accessToken != null && AuthSession.accessToken!.isNotEmpty;
    final canRunAuthed = hasToken ||
        widget.tripRepository != null ||
        widget.chatGroupsRepository != null ||
        widget.notificationRepository != null ||
        widget.rewardRepository != null;

    if (!canRunAuthed) {
      if (!mounted) return;
      setState(() => _loading = false);
      return;
    }

    await Future.wait([
      _loadTrips(),
      _loadChatGroups(),
      _loadNotifications(),
      _loadStats(),
      _loadFlashSale(),
    ]);

    if (mounted) {
      setState(() => _loading = false);
    }
  }

  Future<void> _loadTrips() async {
    if (widget.tripRepository == null &&
        (AuthSession.accessToken == null || AuthSession.accessToken!.isEmpty)) {
      return;
    }
    try {
      final list = await _tripRepository.trips(guide: false);
      if (!mounted) return;
      setState(() {
        _trips = list;
        _tripsError = null;
      });
    } on SessionExpired {
      return; // The app returns to the login page.
    } on TripApiException catch (error) {
      if (mounted) {
        setState(() => _tripsError = error.statusCode == 403
            ? 'Bạn không có quyền xem lịch trình này.'
            : 'Không tải được lịch trình của bạn.');
      }
    } catch (_) {
      if (mounted) {
        setState(() => _tripsError = 'Không tải được lịch trình của bạn.');
      }
    }
  }

  Future<void> _loadChatGroups() async {
    try {
      final snapshot = await _chatRepository.fetch();
      if (mounted) setState(() => _chatSnapshot = snapshot);
    } catch (_) {
      if (mounted) {
        setState(() => _chatSnapshot = const UserChatGroupsSnapshot(
              error: 'Không tải được phòng chat đoàn.',
            ));
      }
    }
  }

  Future<void> _loadNotifications() async {
    if (widget.notificationRepository == null &&
        (AuthSession.accessToken == null || AuthSession.accessToken!.isEmpty)) {
      return;
    }
    try {
      final feed = await _notificationRepository.fetch();
      if (mounted) setState(() => _notifications = feed);
    } catch (_) {}
  }

  Future<void> _loadStats() async {
    if (widget.rewardRepository == null &&
        (AuthSession.accessToken == null || AuthSession.accessToken!.isEmpty)) {
      return;
    }
    try {
      final stats = await _rewardRepository.getStats();
      if (!mounted) return;
      setState(() {
        _points = (stats['points'] as num?)?.toInt() ?? 0;
        _totalKm = (stats['total_km'] as num?)?.toDouble() ?? 0;
      });
    } catch (_) {}
  }

  Future<void> _loadFlashSale() async {
    if (widget.flashSaleRepository == null &&
        (AuthSession.accessToken == null || AuthSession.accessToken!.isEmpty)) {
      return;
    }
    try {
      final session = await _flashSaleRepository.getActiveSession();
      if (mounted) setState(() => _flashSale = session);
    } catch (_) {}
  }

  Trip? _selectUpcomingTrip(List<Trip> items) {
    final open = items.where((t) => !t.closed).toList();
    if (open.isEmpty) return null;
    open.sort((a, b) {
      if (a.active != b.active) return a.active ? -1 : 1;
      return a.date.compareTo(b.date);
    });
    return open.first;
  }

  Future<void> _openGroupChat(UserChatGroupSummary group) async {
    await UserChatGroupsRepository.markGroupSeen(
        group.scheduleId, group.lastMessageAt);
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ScheduleChatPage(
          scheduleId: group.scheduleId,
        ),
      ),
    );
    _loadChatGroups();
  }

  Future<void> _openAllChatGroups() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const ChatGroupsPage()),
    );
    _loadChatGroups();
  }

  Future<void> _openNotificationsSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: EcoColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (_) => GuideNotificationsSheet(
        feed: _notifications,
        onMarkAllRead: () => _notificationRepository.markRead(markAll: true),
      ),
    );
    _loadNotifications();
  }

  void _openWeatherSheet() {
    final w = _weather;
    if (w == null) {
      _loadWeather();
      return;
    }
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: EcoColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 22),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: EcoColors.border,
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: EcoColors.mint,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(Icons.wb_sunny_rounded,
                          color: EcoColors.primary, size: 26),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Thời tiết Sơn Trà • ${w.temperature.round()}°C',
                            style: const TextStyle(
                              color: EcoColors.text,
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${w.description} • Gió ${w.wind.round()} km/h',
                            style: const TextStyle(
                              color: EcoColors.secondaryText,
                              fontSize: 13,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: w.storm || w.rain
                        ? EcoColors.warningSoft
                        : EcoColors.mintSoft,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Text(
                    w.note,
                    style: TextStyle(
                      color: w.storm || w.rain
                          ? EcoColors.warning
                          : EcoColors.text,
                      fontSize: 13.5,
                      fontWeight: FontWeight.w500,
                      height: 1.4,
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: () {
                      Navigator.pop(context);
                      _loadWeather();
                    },
                    icon: const Icon(Icons.refresh_rounded, size: 18),
                    label: const Text('Cập nhật thời tiết'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: EcoColors.primary,
                      side: const BorderSide(color: EcoColors.border),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(EcoRadii.button),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final upcomingCount = _trips.where((t) => !t.closed).length;
    final upcomingTrip = _selectUpcomingTrip(_trips);
    final images = upcomingTrip?.imageCandidates ?? const <String>[];

    final quickActions = [
      UserQuickActionItem(
        title: 'Đoàn của tôi',
        subtitle: 'Lịch trình & điểm danh',
        icon: Icons.groups_rounded,
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(
              builder: (_) => const GuideDashboardPage(guide: false)),
        ),
      ),
      UserQuickActionItem(
        title: 'Nhiệm vụ xanh',
        subtitle: 'Tích lũy RE-Points',
        icon: Icons.task_alt_rounded,
        onTap: () => widget.onTabChanged(2),
      ),
      UserQuickActionItem(
        title: 'Cộng đồng',
        subtitle: 'Chia sẻ hành trình',
        icon: Icons.public_rounded,
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => const CommunityPage()),
        ),
      ),
      UserQuickActionItem(
        title: 'Sức khỏe',
        subtitle: 'Nhịp tim & cảnh báo',
        icon: Icons.favorite_outline_rounded,
        onTap: () => Navigator.of(context).push(
          MaterialPageRoute(builder: (_) => const HealthPage()),
        ),
      ),
    ];

    return Column(
      children: [
        UserHomeHeader(
          userName: widget.userName,
          weather: _weather,
          weatherLoading: _weatherLoading,
          weatherError: _weatherError,
          unreadNotifications: _notifications.unreadCount,
          onRetryWeather: _loadWeather,
          onOpenWeatherDetails: _openWeatherSheet,
          onOpenNotifications: _openNotificationsSheet,
          onRefreshAll: _loadAll,
        ),
        Expanded(
          child: RefreshIndicator(
            color: EcoColors.primary,
            onRefresh: _loadAll,
            child: SingleChildScrollView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  UserHeroBanner(
                    weather: _weather,
                    onExplore: () => widget.onTabChanged(1),
                    onTapWeather: _openWeatherSheet,
                  ),
                  if (_flashSale != null) ...[
                    const SizedBox(height: 14),
                    UserFlashSaleHighlightCard(
                      session: _flashSale!,
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                            builder: (_) => const FlashSalePage()),
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  UserStatsRow(
                    loading: _loading,
                    upcomingTripsCount: upcomingCount,
                    points: _points,
                    totalKm: _totalKm,
                    onTapTrips: () => Navigator.of(context).push(
                      MaterialPageRoute(
                          builder: (_) =>
                              const GuideDashboardPage(guide: false)),
                    ),
                    onTapRewards: () => widget.onTabChanged(3),
                  ),
                  const SizedBox(height: 18),
                  MyChatRoomsCard(
                    loading: _loading,
                    snapshot: _chatSnapshot,
                    onOpenGroup: _openGroupChat,
                    onOpenAllGroups: _openAllChatGroups,
                    onExplore: () => widget.onTabChanged(1),
                    onRetry: _loadChatGroups,
                  ),
                  const SizedBox(height: 20),
                  EcoSectionHeader(
                    title: 'Chuyến đi sắp tới',
                    actionLabel: _trips.isNotEmpty ? 'Tất cả' : null,
                    onAction: _trips.isNotEmpty
                        ? () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) =>
                                    const GuideDashboardPage(guide: false),
                              ),
                            )
                        : null,
                  ),
                  const SizedBox(height: 10),
                  if (_tripsError case final message?)
                    ListTile(
                      title: Text(message),
                      trailing: TextButton(
                          onPressed: _loadTrips, child: const Text('Thử lại')),
                    )
                  else
                    UserUpcomingTripCard(
                      loading: _loading,
                      trip: upcomingTrip,
                      coverImageUrl: images.firstOrNull,
                      onOpenDetail: upcomingTrip == null
                          ? () => widget.onTabChanged(1)
                          : () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => TripDetailPage(
                                    scheduleId: upcomingTrip.id,
                                    guide: false,
                                  ),
                                ),
                              ),
                      onExplore: () => widget.onTabChanged(1),
                    ),
                  const SizedBox(height: 20),
                  const EcoSectionHeader(title: 'Thông báo'),
                  const SizedBox(height: 10),
                  UserNotificationSummaryCard(
                    loading: _loading,
                    feed: _notifications,
                    onTap: _openNotificationsSheet,
                  ),
                  const SizedBox(height: 20),
                  const EcoSectionHeader(title: 'Thao tác nhanh'),
                  const SizedBox(height: 10),
                  UserQuickActionsGrid(actions: quickActions),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
