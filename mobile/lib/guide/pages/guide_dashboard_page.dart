import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../../dashboard/data/user_home_data.dart';
import '../../dashboard/theme/user_eco_theme.dart';
import '../../dashboard/widgets/user_home_widgets.dart';
import '../../profile/pages/settings_page.dart';
import '../../tours/data/tour_repository.dart';
import '../../tours/domain/repositories/tour_repository.dart';
import '../data/guide_notification_repository.dart';
import '../data/trip_repository.dart';
import '../domain/trip.dart';
import '../theme/guide_theme.dart';
import '../widgets/guide_overview_widgets.dart';
import '../widgets/guide_secondary_sheets.dart';
import 'chat_groups_page.dart';
import 'guide_profile_page.dart';
import 'schedule_chat_page.dart';
import 'trip_detail_page.dart';

class GuideDashboardPage extends StatefulWidget {
  const GuideDashboardPage({
    super.key,
    this.onLogout,
    this.guide = true,
    this.tripRepository,
    this.notificationRepository,
    this.tourRepository,
    this.chatGroupsRepository,
  });

  final VoidCallback? onLogout;
  final bool guide;
  final TripRepository? tripRepository;
  final GuideNotificationRepository? notificationRepository;
  final TourRepository? tourRepository;
  final UserChatGroupsRepository? chatGroupsRepository;

  @override
  State<GuideDashboardPage> createState() => _GuideDashboardPageState();
}

class _TourPreviewMeta {
  const _TourPreviewMeta({this.imageUrls = const [], this.locationName});

  final List<String> imageUrls;
  final String? locationName;
}

class _GuideDashboardPageState extends State<GuideDashboardPage> {
  late final TripRepository _repository =
      widget.tripRepository ?? TripRepository();
  late final GuideNotificationRepository _notificationRepository =
      widget.notificationRepository ?? GuideNotificationRepository();
  late final TourRepository _tourRepository =
      widget.tourRepository ?? const TourRepositoryImpl();
  late final UserChatGroupsRepository _chatGroupsRepository =
      widget.chatGroupsRepository ?? const UserChatGroupsRepository();

  late Future<List<Trip>> _future;
  List<Trip>? _loadedTrips;
  Object? _loadError;
  bool _initialLoading = true;
  bool _refreshing = false;
  bool _confirmingLogout = false;
  bool _chatLoading = false;

  int _filter = 0; // 0: Sắp đi, 1: Đang đi, 2: Lịch sử
  int _selectedTab = 0; // 0: Tổng quan, 1: Dẫn đoàn, 2: Lịch trình, 3: Tài khoản
  int _pendingCount = 0;

  GuideNotificationFeed _notifications = GuideNotificationFeed.empty;
  UserChatGroupsSnapshot _chatSnapshot = const UserChatGroupsSnapshot();
  final Map<int, _TourPreviewMeta> _tourMetaCache = {};
  final Set<int> _tourMetaLoading = {};

  @override
  void initState() {
    super.initState();
    _load();
    if (widget.guide) {
      _loadGuideMeta();
    }
  }

  void _load() {
    _future = _repository.trips(guide: widget.guide);
    _future.then((trips) {
      if (!mounted) return;
      setState(() {
        _loadedTrips = trips;
        _loadError = null;
        _initialLoading = false;
      });
      if (widget.guide) {
        final nearest = _pickNearestTrip(trips);
        if (nearest != null) _ensureTourMeta(nearest);
        for (final trip in trips.take(8)) {
          _ensureTourMeta(trip);
        }
      }
    }).catchError((Object error) {
      if (!mounted) return;
      setState(() {
        _loadError = error;
        _initialLoading = false;
      });
    });
  }

  Future<void> _loadGuideMeta() async {
    if (mounted) setState(() => _chatLoading = true);
    final results = await Future.wait<dynamic>([
      _notificationRepository.fetch(),
      _repository.pending().catchError((_) => const <Json>[]),
      _chatGroupsRepository.fetch(),
    ]);
    if (!mounted) return;
    setState(() {
      _notifications = results[0] as GuideNotificationFeed;
      _pendingCount = (results[1] as List).length;
      _chatSnapshot = results[2] as UserChatGroupsSnapshot;
      _chatLoading = false;
    });
  }

  Future<void> _openChatGroup(UserChatGroupSummary group) async {
    await UserChatGroupsRepository.markGroupSeen(
        group.scheduleId, group.lastMessageAt);
    if (!mounted) return;
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => ScheduleChatPage(scheduleId: group.scheduleId),
      ),
    );
    if (mounted) {
      final refreshed = await _chatGroupsRepository.fetch();
      if (mounted) setState(() => _chatSnapshot = refreshed);
    }
  }

  Future<void> _ensureTourMeta(Trip trip) async {
    final tourId = trip.tourId;
    if (tourId <= 0 ||
        _tourMetaCache.containsKey(tourId) ||
        _tourMetaLoading.contains(tourId)) {
      return;
    }
    _tourMetaLoading.add(tourId);
    try {
      final tour = await _tourRepository.getTour(tourId);
      final checkpoints = [...tour.checkpoints]
        ..sort((a, b) => a.order.compareTo(b.order));
      final firstLocation =
          checkpoints.isNotEmpty ? checkpoints.first.name : null;
      final images = <String>[
        for (final url in [...tour.images, tour.imageUrl])
          if (url.trim().isNotEmpty) url.trim(),
      ];
      if (!mounted) return;
      setState(() {
        _tourMetaCache[tourId] = _TourPreviewMeta(
          imageUrls: images.toSet().toList(),
          locationName: firstLocation,
        );
      });
    } catch (_) {
      // Silent fallback to bundled Son Tra image and default location label.
    } finally {
      _tourMetaLoading.remove(tourId);
    }
  }

  @override
  void dispose() {
    if (widget.tripRepository == null) _repository.close();
    if (widget.notificationRepository == null) {
      _notificationRepository.close();
    }
    super.dispose();
  }

  void _message(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            message,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 13.5,
              fontWeight: FontWeight.w500,
            ),
          ),
          behavior: SnackBarBehavior.floating,
          backgroundColor: GuideColors.text,
          elevation: 2,
          margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      );
  }

  Future<void> _refresh({bool notify = true}) async {
    if (_refreshing || !mounted) return;
    setState(() {
      _refreshing = true;
      _load();
    });
    try {
      final tripsFuture = _future;
      final metaFuture = widget.guide ? _loadGuideMeta() : Future<void>.value();
      final trips = await tripsFuture;
      await metaFuture;
      if (mounted && notify) {
        _message(trips.any((trip) => trip.json['cached'] == true)
            ? 'Chưa kết nối được máy chủ. Đang xem dữ liệu đã lưu.'
            : 'Đã cập nhật danh sách chuyến đi.');
      }
    } catch (error) {
      if (mounted && notify) _message('Không thể làm mới: $error');
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  Future<void> _logout() async {
    if (_confirmingLogout || widget.onLogout == null) return;
    setState(() => _confirmingLogout = true);
    try {
      final pending = await _repository.pending();
      if (!mounted) return;
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Đăng xuất?'),
          content: Text(pending.isEmpty
              ? 'Bạn muốn đăng xuất và trở về màn hình đăng nhập?'
              : 'Còn ${pending.length} thao tác chưa đồng bộ. Dữ liệu vẫn được giữ trên thiết bị cho tài khoản này. Bạn muốn đăng xuất?'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Ở lại'),
            ),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: widget.guide ? GuideColors.primary : null,
              ),
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Đăng xuất'),
            ),
          ],
        ),
      );
      if (confirmed == true && mounted) widget.onLogout?.call();
    } catch (_) {
      if (mounted) _message('Không thể đăng xuất lúc này. Vui lòng thử lại.');
    } finally {
      if (mounted) setState(() => _confirmingLogout = false);
    }
  }

  Trip? _pickNearestTrip(List<Trip> trips) {
    final active = trips.where((t) => t.active).toList();
    final upcoming = trips.where((t) => !t.active && !t.closed).toList();
    int compareByDate(Trip a, Trip b) {
      final da = a.startDateTime;
      final db = b.startDateTime;
      if (da == null && db == null) return a.id.compareTo(b.id);
      if (da == null) return 1;
      if (db == null) return -1;
      return da.compareTo(db);
    }

    if (active.isNotEmpty) {
      active.sort(compareByDate);
      return active.first;
    }
    if (upcoming.isNotEmpty) {
      upcoming.sort(compareByDate);
      return upcoming.first;
    }
    return null;
  }

  Future<void> _openTripDetail(Trip trip, {int initialTab = 0}) async {
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => TripDetailPage(
          scheduleId: trip.id,
          guide: widget.guide,
          initialTab: initialTab,
        ),
      ),
    );
    if (mounted) await _refresh(notify: false);
  }

  Future<void> _openMap() async {
    final trips = _loadedTrips ?? const <Trip>[];
    final target = _pickNearestTrip(trips);
    if (target != null) {
      await _openTripDetail(target, initialTab: 2);
      return;
    }
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => GuideTrailMapExplorerPage(
          tourRepository: _tourRepository,
        ),
      ),
    );
  }

  void _openReport() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: GuideColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => GuideFieldReportSheet(
        trips: _loadedTrips ?? const <Trip>[],
        pendingCount: _pendingCount,
        onOpenTrip: (trip) => _openTripDetail(trip),
      ),
    );
  }

  void _openChat() {
    Navigator.push(
      context,
      MaterialPageRoute<void>(builder: (_) => const ChatGroupsPage()),
    );
  }

  void _openSettings() {
    Navigator.push(
      context,
      MaterialPageRoute<void>(builder: (_) => const SettingsPage()),
    );
  }

  Future<void> _openNotifications() async {
    if (_notifications.offline) {
      final refreshed = await _notificationRepository.fetch();
      if (!mounted) return;
      setState(() => _notifications = refreshed);
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: GuideColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => GuideNotificationsSheet(
        feed: _notifications,
        onMarkAllRead: () async {
          final ids = _notifications.items.map((n) => n.id).toList();
          final ok = await _notificationRepository.markRead(
            ids: ids,
            markAll: true,
          );
          if (ok && mounted) {
            setState(() {
              _notifications = GuideNotificationFeed(
                items: [
                  for (final item in _notifications.items)
                    item.copyWith(isUnread: false),
                ],
                unreadCount: 0,
              );
            });
          }
          return ok;
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.guide) {
      return _buildCustomerTripsView(context);
    }

    return PopScope(
      canPop: _selectedTab == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _selectedTab != 0) {
          setState(() => _selectedTab = 0);
        }
      },
      child: Scaffold(
        backgroundColor: GuideColors.background,
        body: Column(
          children: [
            GuideHeader(
              refreshing: _refreshing,
              onRefresh: () => _refresh(),
              onLogout: widget.onLogout != null ? _logout : null,
              confirmingLogout: _confirmingLogout,
            ),
            Expanded(
              child: Align(
                alignment: Alignment.topCenter,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: IndexedStack(
                    index: _selectedTab,
                    children: [
                      _buildOverviewTab(),
                      _buildLeadingTab(),
                      _buildScheduleTab(),
                      GuideProfileContent(
                        onOpenSettings: _openSettings,
                        onLogout: widget.onLogout != null ? _logout : null,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        bottomNavigationBar: GuideBottomNavBar(
          selectedIndex: _selectedTab,
          onChanged: (index) {
            if (index != _selectedTab) {
              setState(() => _selectedTab = index);
            }
          },
        ),
      ),
    );
  }

  Widget _buildOverviewTab() {
    if (_initialLoading) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: const [GuideOverviewSkeleton()],
      );
    }

    if (_loadError != null && _loadedTrips == null) {
      return RefreshIndicator(
        color: GuideColors.primary,
        onRefresh: _refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            GuideWelcomeBanner(userName: AuthSession.userName ?? ''),
            const SizedBox(height: 18),
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: GuideColors.surface,
                borderRadius: BorderRadius.circular(GuideRadii.card),
                border: Border.all(color: GuideColors.border),
              ),
              child: Column(
                children: [
                  const Icon(
                    Icons.cloud_off_rounded,
                    color: GuideColors.secondaryText,
                    size: 40,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    '$_loadError',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: GuideColors.text,
                      fontSize: 14,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 14),
                  FilledButton.icon(
                    onPressed: () => _refresh(),
                    style: FilledButton.styleFrom(
                      backgroundColor: GuideColors.primary,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(GuideRadii.button),
                      ),
                    ),
                    icon: const Icon(Icons.refresh_rounded, size: 18),
                    label: const Text('Thử lại'),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    final trips = _loadedTrips ?? const <Trip>[];
    final upcomingCount = trips.where((t) => !t.active && !t.closed).length;
    final activeCount = trips.where((t) => t.active).length;
    final completedCount = trips.where((t) => t.closed).length;
    final totalAssignedCount = trips.length;
    final nearestTrip = _pickNearestTrip(trips);
    final meta =
        nearestTrip != null ? _tourMetaCache[nearestTrip.tourId] : null;
    final imageUrls = <String>{
      if (nearestTrip != null) ...nearestTrip.imageCandidates,
      if (meta != null) ...meta.imageUrls,
    }.toList();
    final locationName = meta?.locationName;
    final hasCachedData = trips.any((t) => t.json['cached'] == true);

    return RefreshIndicator(
      color: GuideColors.primary,
      onRefresh: _refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          if (hasCachedData) ...[
            Container(
              margin: const EdgeInsets.only(bottom: 14),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: GuideColors.warningSoft,
                borderRadius: BorderRadius.circular(14),
              ),
              child: const Row(
                children: [
                  Icon(
                    Icons.wifi_off_rounded,
                    size: 18,
                    color: GuideColors.warning,
                  ),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Đang xem dữ liệu lưu trên máy. Kết nối lại để cập nhật phân công.',
                      style: TextStyle(
                        color: GuideColors.warning,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          GuideWelcomeBanner(userName: AuthSession.userName ?? ''),
          const SizedBox(height: 14),
          GuideStatCardsRow(
            upcomingCount: upcomingCount,
            totalAssignedCount: totalAssignedCount,
            activeCount: activeCount,
            completedCount: completedCount,
            onUpcomingTap: () => setState(() {
              _filter = 0;
              _selectedTab = 2;
            }),
            onTotalTap: () => setState(() => _selectedTab = 1),
          ),
          const SizedBox(height: 18),
          GuideUpcomingTripSection(
            trip: nearestTrip,
            imageUrls: imageUrls,
            locationName: locationName,
            onViewDetail:
                nearestTrip == null ? null : () => _openTripDetail(nearestTrip),
            onViewAll: trips.length > 1
                ? () => setState(() {
                      _filter = nearestTrip?.active == true ? 1 : 0;
                      _selectedTab = 2;
                    })
                : null,
            onRefresh: () => _refresh(),
          ),
          const SizedBox(height: 18),
          MyChatRoomsCard(
            loading: _chatLoading,
            snapshot: _chatSnapshot,
            onOpenGroup: _openChatGroup,
            onOpenAllGroups: _openChat,
            onExplore: () => setState(() => _selectedTab = 1),
            onRetry: _loadGuideMeta,
            emptyTitle: 'Chưa có phòng chat đoàn nào',
            emptySubtitle:
                'Khi được phân công chuyến đi, nhóm chat cùng du khách và điều hành sẽ hiển thị tại đây.',
            emptyButtonLabel: 'Xem chuyến được phân công',
          ),
          const SizedBox(height: 18),
          GuideQuickActionsGrid(
            onOpenMap: _openMap,
            onOpenReport: _openReport,
            onOpenChat: _openChat,
            onOpenSettings: _openSettings,
          ),
          const SizedBox(height: 18),
          GuideNotificationCard(
            unreadCount: _notifications.unreadCount,
            latestTitle: _notifications.items.isNotEmpty
                ? _notifications.items.first.title
                : null,
            offline: _notifications.offline,
            onTap: _openNotifications,
          ),
        ],
      ),
    );
  }

  Widget _buildLeadingTab() {
    final trips = (_loadedTrips ?? const <Trip>[])
        .where((t) => !t.closed)
        .toList()
      ..sort((a, b) {
        if (a.active != b.active) return a.active ? -1 : 1;
        final da = a.startDateTime;
        final db = b.startDateTime;
        if (da == null && db == null) return a.id.compareTo(b.id);
        if (da == null) return 1;
        if (db == null) return -1;
        return da.compareTo(db);
      });

    return RefreshIndicator(
      color: GuideColors.primary,
      onRefresh: _refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          const Text(
            'Dẫn đoàn thực địa',
            style: TextStyle(
              color: GuideColors.text,
              fontSize: 19,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Chọn chuyến để điểm danh, theo dõi lộ trình và hỗ trợ du khách.',
            style: TextStyle(
              color: GuideColors.secondaryText,
              fontSize: 13.5,
            ),
          ),
          const SizedBox(height: 14),
          if (_pendingCount > 0) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
              decoration: BoxDecoration(
                color: GuideColors.warningSoft,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.cloud_upload_outlined,
                    size: 18,
                    color: GuideColors.warning,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '$_pendingCount thao tác chưa đồng bộ. Mở chuyến đi để đồng bộ.',
                      style: const TextStyle(
                        color: GuideColors.warning,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          Material(
            color: GuideColors.surface,
            borderRadius: BorderRadius.circular(GuideRadii.card),
            child: InkWell(
              borderRadius: BorderRadius.circular(GuideRadii.card),
              onTap: _openChat,
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(GuideRadii.card),
                  border: Border.all(color: GuideColors.border),
                  boxShadow: GuideShadows.subtle,
                ),
                child: Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: GuideColors.mint,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.forum_outlined,
                        color: GuideColors.primary,
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Tin nhắn đoàn',
                            style: TextStyle(
                              color: GuideColors.text,
                              fontSize: 14.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          SizedBox(height: 2),
                          Text(
                            'Trao đổi với tất cả nhóm chat được phân công',
                            style: TextStyle(
                              color: GuideColors.secondaryText,
                              fontSize: 12.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (_chatSnapshot.unreadGroupCount > 0) ...[
                      EcoStatusBadge(
                        label: '${_chatSnapshot.unreadGroupCount} mới',
                        backgroundColor: EcoColors.dangerSoft,
                        textColor: EcoColors.danger,
                      ),
                      const SizedBox(width: 6),
                    ],
                    const Icon(
                      Icons.chevron_right_rounded,
                      color: GuideColors.secondaryText,
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          if (_initialLoading)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(
                child: CircularProgressIndicator(color: GuideColors.primary),
              ),
            )
          else if (trips.isEmpty)
            EcoEmptyState(
              icon: Icons.hiking_rounded,
              title: 'Chưa có chuyến đang hoạt động hoặc chờ dẫn.',
              subtitle:
                  'Khi có phân công chuyến mới, bạn có thể điểm danh và điều phối đoàn ngay tại đây.',
              actionLabel: 'Tải lại',
              onAction: () => _refresh(),
            )
          else
            for (final trip in trips)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _buildGuideTripListCard(
                  trip,
                  actionLabel: 'Điều phối & điểm danh',
                  showSecondaryDetail: true,
                ),
              ),
        ],
      ),
    );
  }

  Widget _buildScheduleTab() {
    final all = _loadedTrips ?? const <Trip>[];
    final trips = all
        .where((t) => switch (_filter) {
              0 => !t.active && !t.closed,
              1 => t.active,
              _ => t.closed,
            })
        .toList();

    return RefreshIndicator(
      color: GuideColors.primary,
      onRefresh: _refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
        children: [
          const Text(
            'Lịch trình được phân công',
            style: TextStyle(
              color: GuideColors.text,
              fontSize: 19,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Theo dõi các chuyến sắp khởi hành, đang dẫn đoàn và lịch sử.',
            style: TextStyle(
              color: GuideColors.secondaryText,
              fontSize: 13,
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: GuideColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: GuideColors.border),
              boxShadow: GuideShadows.subtle,
            ),
            child: Row(
              children: [
                for (final (index, label) in [
                  'Sắp đi',
                  'Đang đi',
                  'Lịch sử',
                ].indexed)
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: _filter == index,
                      child: InkWell(
                        onTap: () => setState(() => _filter = index),
                        borderRadius: BorderRadius.circular(10),
                        child: AnimatedContainer(
                          duration: guideMotionDuration(context, 180),
                          padding: const EdgeInsets.symmetric(
                              vertical: 9, horizontal: 6),
                          decoration: BoxDecoration(
                            color: _filter == index
                                ? GuideColors.mint
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: _filter == index
                                  ? GuideColors.primary
                                  : GuideColors.secondaryText,
                              fontWeight: _filter == index
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              fontSize: 13,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (_initialLoading)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(
                child: CircularProgressIndicator(color: GuideColors.primary),
              ),
            )
          else if (trips.isEmpty)
            EcoEmptyState(
              icon: _filter == 2
                  ? Icons.history_rounded
                  : Icons.event_busy_outlined,
              title: _filter == 0
                  ? 'Bạn chưa có chuyến đi sắp tới'
                  : 'Chưa có chuyến trong mục này.',
              subtitle: _filter == 2
                  ? 'Các chuyến đi đã hoàn thành sẽ được lưu tại đây.'
                  : 'Kéo xuống để làm mới hoặc chuyển bộ lọc khác để kiểm tra.',
              actionLabel: 'Tải lại',
              onAction: () => _refresh(),
            )
          else
            for (final trip in trips)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _buildGuideTripListCard(
                  trip,
                  actionLabel: trip.closed ? null : 'Mở lịch trình',
                ),
              ),
        ],
      ),
    );
  }

  Widget _buildGuideTripListCard(
    Trip trip, {
    String? actionLabel,
    bool showSecondaryDetail = false,
  }) {
    final meta = _tourMetaCache[trip.tourId];
    final rawUrls = <String>{
      ...trip.imageCandidates,
      if (meta != null) ...meta.imageUrls,
    };
    final resolvedUrls = <String>[
      for (final raw in rawUrls)
        if (resolveGuideImageUrl(raw) case final url?) url,
    ];
    final statusBadge = trip.closed
        ? ('Đã hoàn thành', EcoColors.background, EcoColors.secondaryText)
        : trip.active
            ? ('Đang diễn ra', GuideColors.warningSoft, GuideColors.warning)
            : ('Sắp diễn ra', GuideColors.mint, GuideColors.primary);
    final totalMembers =
        trip.participantCount > 0 ? trip.participantCount : trip.bookedCount;
    final progressRatio =
        totalMembers > 0 ? (trip.presentCount / totalMembers).clamp(0.0, 1.0) : 0.0;

    return Container(
      decoration: BoxDecoration(
        color: GuideColors.surface,
        borderRadius: BorderRadius.circular(GuideRadii.card),
        border: Border.all(
          color: trip.active
              ? GuideColors.warning.withValues(alpha: 0.35)
              : GuideColors.border,
        ),
        boxShadow: GuideShadows.subtle,
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(GuideRadii.card),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _openTripDetail(trip),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(13),
                      child: SizedBox(
                        width: 72,
                        height: 72,
                        child: GuideTripImage(urls: resolvedUrls, compact: true),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: EcoStatusBadge(
                                  label: statusBadge.$1,
                                  backgroundColor: statusBadge.$2,
                                  textColor: statusBadge.$3,
                                ),
                              ),
                              const Spacer(),
                              const Icon(
                                Icons.chevron_right_rounded,
                                color: GuideColors.secondaryText,
                                size: 20,
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            trip.title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: GuideColors.text,
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              height: 1.25,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            trip.shortTimeRange.isEmpty
                                ? trip.formattedDate
                                : '${trip.formattedDate} · ${trip.shortTimeRange}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: GuideColors.secondaryText,
                              fontSize: 12.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Icon(Icons.people_outline_rounded,
                        size: 15, color: GuideColors.secondaryText),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text(
                        '${trip.bookedCount} người đăng ký · ${trip.presentCount}/${trip.participantCount} thành viên có mặt',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: GuideColors.secondaryText,
                          fontSize: 12.5,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(99),
                  child: LinearProgressIndicator(
                    value: progressRatio,
                    minHeight: 5,
                    backgroundColor: GuideColors.border,
                    valueColor: AlwaysStoppedAnimation<Color>(
                      trip.active ? GuideColors.warning : GuideColors.primary,
                    ),
                  ),
                ),
                if (actionLabel != null) ...[
                  const SizedBox(height: 12),
                  if (showSecondaryDetail)
                    SizedBox(
                      width: double.infinity,
                      child: Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          FilledButton(
                            onPressed: () => _openTripDetail(trip),
                            style: FilledButton.styleFrom(
                              backgroundColor: GuideColors.primary,
                              foregroundColor: Colors.white,
                              minimumSize: const Size(0, 40),
                              elevation: 0,
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 10),
                              shape: RoundedRectangleBorder(
                                borderRadius:
                                    BorderRadius.circular(GuideRadii.button),
                              ),
                              textStyle: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            child: Text(actionLabel),
                          ),
                          OutlinedButton(
                            onPressed: () => _openTripDetail(trip),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: GuideColors.primary,
                              side: const BorderSide(color: GuideColors.border),
                              minimumSize: const Size(0, 40),
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 10),
                              shape: RoundedRectangleBorder(
                                borderRadius:
                                    BorderRadius.circular(GuideRadii.button),
                              ),
                              textStyle: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            child: const Text('Chi tiết'),
                          ),
                        ],
                      ),
                    )
                  else
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: () => _openTripDetail(trip),
                        style: FilledButton.styleFrom(
                          backgroundColor: GuideColors.primary,
                          foregroundColor: Colors.white,
                          minimumSize: const Size.fromHeight(42),
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(GuideRadii.button),
                          ),
                          textStyle: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        child: Text(actionLabel),
                      ),
                    ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  // Existing customer "Đoàn trekking của tôi" view preserved untouched.
  Widget _buildCustomerTripsView(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('Đoàn trekking của tôi'),
          actions: [
            IconButton(
              onPressed: _refreshing ? null : () => _refresh(),
              icon: _refreshing
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.refresh),
              tooltip: 'Tải lại',
            ),
            if (widget.onLogout != null)
              IconButton(
                onPressed: _confirmingLogout ? null : _logout,
                icon: const Icon(Icons.logout),
                tooltip: 'Đăng xuất',
              ),
          ],
        ),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: Card(
                child: ListTile(
                  leading: const Icon(
                    Icons.forum_outlined,
                    color: Color(0xFF4E7567),
                  ),
                  title: const Text(
                    'Tin nhắn',
                    style: TextStyle(fontWeight: FontWeight.bold),
                  ),
                  subtitle: const Text('Xem tất cả nhóm chat của bạn'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const ChatGroupsPage()),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Xin chào, ${AuthSession.userName ?? ''}\nCác chuyến đã thanh toán có danh sách thành viên',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Wrap(
                spacing: 8,
                children: [
                  for (final (index, label) in [
                    'Sắp đi',
                    'Đang đi',
                    'Lịch sử',
                  ].indexed)
                    ChoiceChip(
                      label: Text(label),
                      selected: _filter == index,
                      onSelected: (_) => setState(() => _filter = index),
                    ),
                ],
              ),
            ),
            Expanded(
              child: FutureBuilder<List<Trip>>(
                future: _future,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return const Center(child: CircularProgressIndicator());
                  }
                  if (snapshot.hasError) {
                    return Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              '${snapshot.error}',
                              textAlign: TextAlign.center,
                            ),
                            TextButton(
                              onPressed: _refresh,
                              child: const Text('Thử lại'),
                            ),
                          ],
                        ),
                      ),
                    );
                  }
                  final all = snapshot.data ?? [];
                  final now = DateTime.now();
                  final trips = all
                      .where((trip) {
                        final inHistory = trip.isInHistoryAt(now);
                        return switch (_filter) {
                          0 => !trip.active && !inHistory,
                          1 => trip.active && !inHistory,
                          _ => inHistory,
                        };
                      })
                      .toList();
                  return RefreshIndicator(
                    onRefresh: _refresh,
                    child: ListView(
                      padding: const EdgeInsets.all(16),
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: [
                        if (all.any((t) => t.json['cached'] == true))
                          const Padding(
                            padding: EdgeInsets.all(12),
                            child: Text(
                              'Đang xem danh sách lưu trên máy. Kết nối lại để cập nhật phân công.',
                            ),
                          ),
                        if (trips.isEmpty)
                          const Padding(
                            padding: EdgeInsets.all(36),
                            child: Text(
                              'Chưa có chuyến trong mục này.',
                              textAlign: TextAlign.center,
                            ),
                          ),
                        for (final trip in trips)
                          Card(
                            clipBehavior: Clip.antiAlias,
                            child: ListTile(
                              contentPadding: const EdgeInsets.all(16),
                              leading: CircleAvatar(
                                child: Icon(
                                  trip.active && _filter != 2
                                      ? Icons.hiking
                                      : Icons.terrain,
                                ),
                              ),
                              title: Text(
                                trip.title,
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              subtitle: Text(
                                '${trip.date}\n${trip.time}\n${_filter == 2 && !trip.closed ? 'Đã qua lịch' : trip.label} · ${trip.json['booked_count']} người đăng ký',
                              ),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () => _openTripDetail(trip),
                            ),
                          ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      );
}
