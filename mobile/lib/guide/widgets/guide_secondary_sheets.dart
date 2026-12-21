import 'package:flutter/material.dart';

import '../../tours/domain/entities/tour.dart';
import '../../tours/domain/repositories/tour_repository.dart';
import '../../tours/pages/tour_map_page.dart';
import '../data/guide_notification_repository.dart';
import '../domain/trip.dart';
import '../theme/guide_theme.dart';

class GuideNotificationsSheet extends StatefulWidget {
  const GuideNotificationsSheet({
    super.key,
    required this.feed,
    required this.onMarkAllRead,
  });

  final GuideNotificationFeed feed;
  final Future<bool> Function() onMarkAllRead;

  @override
  State<GuideNotificationsSheet> createState() =>
      _GuideNotificationsSheetState();
}

class _GuideNotificationsSheetState extends State<GuideNotificationsSheet> {
  late GuideNotificationFeed _feed = widget.feed;
  bool _marking = false;

  Future<void> _markAll() async {
    if (_marking || _feed.unreadCount == 0) return;
    setState(() => _marking = true);
    final ok = await widget.onMarkAllRead();
    if (!mounted) return;
    setState(() {
      _marking = false;
      if (ok) {
        _feed = GuideNotificationFeed(
          items: [for (final item in _feed.items) item.copyWith(isUnread: false)],
          unreadCount: 0,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final maxHeight = MediaQuery.sizeOf(context).height * 0.78;
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxHeight),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 10),
            Container(
              width: 38,
              height: 4,
              decoration: BoxDecoration(
                color: GuideColors.border,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 12, 10),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Thông báo',
                      style: TextStyle(
                        color: GuideColors.text,
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (_feed.unreadCount > 0)
                    TextButton(
                      onPressed: _marking ? null : _markAll,
                      style: TextButton.styleFrom(
                        foregroundColor: GuideColors.primary,
                      ),
                      child: _marking
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: GuideColors.primary,
                              ),
                            )
                          : const Text(
                              'Đánh dấu tất cả đã đọc',
                              style: TextStyle(fontWeight: FontWeight.w600),
                            ),
                    ),
                ],
              ),
            ),
            const Divider(height: 1, color: GuideColors.border),
            Flexible(
              child: _feed.items.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.fromLTRB(24, 36, 24, 42),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 56,
                            height: 56,
                            decoration: BoxDecoration(
                              color: GuideColors.mintSoft,
                              borderRadius: BorderRadius.circular(18),
                            ),
                            child: const Icon(
                              Icons.notifications_none_rounded,
                              color: GuideColors.primary,
                              size: 28,
                            ),
                          ),
                          const SizedBox(height: 14),
                          Text(
                            _feed.offline
                                ? 'Không thể tải thông báo lúc này.'
                                : 'Chưa có thông báo nào.',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: GuideColors.text,
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            _feed.offline
                                ? 'Vui lòng kiểm tra kết nối mạng và kéo xuống để làm mới.'
                                : 'Thông báo mới từ Ban Quản Lý và chuyến đi sẽ hiển thị tại đây.',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: GuideColors.secondaryText,
                              fontSize: 13,
                              height: 1.4,
                            ),
                          ),
                        ],
                      ),
                    )
                  : ListView.separated(
                      shrinkWrap: true,
                      padding: const EdgeInsets.all(16),
                      itemCount: _feed.items.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (_, index) {
                        final item = _feed.items[index];
                        return Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: item.isUnread
                                ? GuideColors.mintSoft
                                : GuideColors.surface,
                            borderRadius:
                                BorderRadius.circular(GuideRadii.card),
                            border: Border.all(
                              color: item.isUnread
                                  ? GuideColors.primary.withValues(alpha: 0.25)
                                  : GuideColors.border,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  if (item.isUnread) ...[
                                    Container(
                                      width: 8,
                                      height: 8,
                                      decoration: const BoxDecoration(
                                        color: GuideColors.primary,
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                  ],
                                  Expanded(
                                    child: Text(
                                      item.categoryLabel,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: GuideColors.primary,
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  if (item.timestamp.isNotEmpty)
                                    Text(
                                      item.timestamp,
                                      style: const TextStyle(
                                        color: GuideColors.secondaryText,
                                        fontSize: 11.5,
                                      ),
                                    ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                item.title,
                                style: const TextStyle(
                                  color: GuideColors.text,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  height: 1.3,
                                ),
                              ),
                              if (item.content.isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  item.content,
                                  style: const TextStyle(
                                    color: GuideColors.secondaryText,
                                    fontSize: 13,
                                    height: 1.4,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class GuideFieldReportSheet extends StatelessWidget {
  const GuideFieldReportSheet({
    super.key,
    required this.trips,
    required this.pendingCount,
    required this.onOpenTrip,
  });

  final List<Trip> trips;
  final int pendingCount;
  final ValueChanged<Trip> onOpenTrip;

  @override
  Widget build(BuildContext context) {
    final activeCount = trips.where((t) => t.active).length;
    final upcomingCount = trips.where((t) => !t.active && !t.closed).length;
    final totalGuests =
        trips.fold<int>(0, (sum, trip) => sum + trip.bookedCount);
    final totalPresent =
        trips.fold<int>(0, (sum, trip) => sum + trip.presentCount);
    final maxHeight = MediaQuery.sizeOf(context).height * 0.8;

    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxHeight),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 10),
            Container(
              width: 38,
              height: 4,
              decoration: BoxDecoration(
                color: GuideColors.border,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            const Padding(
              padding: EdgeInsets.fromLTRB(20, 14, 20, 10),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Báo cáo dẫn đoàn',
                  style: TextStyle(
                    color: GuideColors.text,
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
            const Divider(height: 1, color: GuideColors.border),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.all(16),
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: _ReportMetricTile(
                          label: 'Đang dẫn',
                          value: '$activeCount',
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _ReportMetricTile(
                          label: 'Sắp tới',
                          value: '$upcomingCount',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: _ReportMetricTile(
                          label: 'Tổng du khách',
                          value: '$totalGuests',
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _ReportMetricTile(
                          label: 'Đã điểm danh',
                          value: '$totalPresent',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      color: pendingCount > 0
                          ? GuideColors.warningSoft
                          : GuideColors.mintSoft,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          pendingCount > 0
                              ? Icons.cloud_upload_outlined
                              : Icons.cloud_done_outlined,
                          color: pendingCount > 0
                              ? GuideColors.warning
                              : GuideColors.primary,
                          size: 20,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            pendingCount > 0
                                ? '$pendingCount thao tác đang chờ đồng bộ lên máy chủ.'
                                : 'Tất cả thao tác thực địa đã được đồng bộ.',
                            style: TextStyle(
                              color: pendingCount > 0
                                  ? GuideColors.warning
                                  : GuideColors.primary,
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'Chuyến được phân công',
                    style: TextStyle(
                      color: GuideColors.text,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (trips.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 20),
                      child: Text(
                        'Chưa có chuyến đi được phân công để lập báo cáo.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: GuideColors.secondaryText,
                          fontSize: 13.5,
                        ),
                      ),
                    )
                  else
                    for (final trip in trips)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Material(
                          color: GuideColors.surface,
                          borderRadius: BorderRadius.circular(14),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(14),
                            onTap: () {
                              Navigator.pop(context);
                              onOpenTrip(trip);
                            },
                            child: Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: GuideColors.border),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          trip.title,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            color: GuideColors.text,
                                            fontSize: 14,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        const SizedBox(height: 3),
                                        Text(
                                          '${trip.formattedDate} · ${trip.label} · ${trip.presentCount}/${trip.participantCount} có mặt',
                                          style: const TextStyle(
                                            color: GuideColors.secondaryText,
                                            fontSize: 12.5,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(
                                    Icons.chevron_right_rounded,
                                    color: GuideColors.secondaryText,
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ReportMetricTile extends StatelessWidget {
  const _ReportMetricTile({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: GuideColors.background,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: GuideColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            value,
            style: const TextStyle(
              color: GuideColors.text,
              fontSize: 22,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(
              color: GuideColors.secondaryText,
              fontSize: 12.5,
            ),
          ),
        ],
      ),
    );
  }
}

class GuideTrailMapExplorerPage extends StatefulWidget {
  const GuideTrailMapExplorerPage({super.key, required this.tourRepository});

  final TourRepository tourRepository;

  @override
  State<GuideTrailMapExplorerPage> createState() =>
      _GuideTrailMapExplorerPageState();
}

class _GuideTrailMapExplorerPageState extends State<GuideTrailMapExplorerPage> {
  late Future<List<Tour>> _toursFuture = widget.tourRepository.getTours();

  Future<void> _reload() async {
    final future = widget.tourRepository.getTours();
    setState(() => _toursFuture = future);
    try {
      await future;
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: GuideColors.background,
      appBar: AppBar(
        backgroundColor: GuideColors.surface,
        foregroundColor: GuideColors.text,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: const Text(
          'Bản đồ cung đường Sơn Trà',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: GuideColors.border),
        ),
      ),
      body: FutureBuilder<List<Tour>>(
        future: _toursFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(
              child: CircularProgressIndicator(color: GuideColors.primary),
            );
          }
          if (snapshot.hasError) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'Không thể tải danh sách cung đường.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: GuideColors.text,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton(
                      onPressed: _reload,
                      child: const Text('Thử lại'),
                    ),
                  ],
                ),
              ),
            );
          }
          final tours = snapshot.data ?? const <Tour>[];
          if (tours.isEmpty) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Chưa có cung đường công khai nào.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: GuideColors.secondaryText),
                ),
              ),
            );
          }
          return RefreshIndicator(
            color: GuideColors.primary,
            onRefresh: _reload,
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: tours.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (_, index) {
                final tour = tours[index];
                return Material(
                  color: GuideColors.surface,
                  borderRadius: BorderRadius.circular(GuideRadii.card),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(GuideRadii.card),
                    onTap: () => Navigator.push(
                      context,
                      MaterialPageRoute<void>(
                        builder: (_) => TourMapPage(tour: tour),
                      ),
                    ),
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(GuideRadii.card),
                        border: Border.all(color: GuideColors.border),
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
                              Icons.map_outlined,
                              color: GuideColors.primary,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  tour.title,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: GuideColors.text,
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  '${tour.distanceLabel} · ${tour.checkpoints.length} checkpoint',
                                  style: const TextStyle(
                                    color: GuideColors.secondaryText,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const Icon(
                            Icons.chevron_right_rounded,
                            color: GuideColors.secondaryText,
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}
