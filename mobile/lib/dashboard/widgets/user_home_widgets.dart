import 'package:flutter/material.dart';

import '../../booking/widgets/cart_icon_button.dart';
import '../../core/utils/media_url.dart';
import '../../flash_sales/domain/entities/flash_sale.dart';
import '../../guide/data/guide_notification_repository.dart';
import '../../guide/domain/trip.dart';
import '../../profile/widgets/public_identity.dart';
import '../data/user_home_data.dart';
import '../data/weather_service.dart';
import '../theme/user_eco_theme.dart';

const String kUserLogoAsset = 'assets/images/logotrang1.png';
const String kUserHeroAsset = 'assets/images/son-tra-trail.webp';

class UserHomeHeader extends StatelessWidget {
  const UserHomeHeader({
    super.key,
    required this.userName,
    required this.weather,
    required this.weatherLoading,
    required this.weatherError,
    required this.unreadNotifications,
    required this.onRetryWeather,
    required this.onOpenWeatherDetails,
    required this.onOpenNotifications,
    this.onRefreshAll,
  });

  final String userName;
  final SonTraWeather? weather;
  final bool weatherLoading;
  final bool weatherError;
  final int unreadNotifications;
  final VoidCallback onRetryWeather;
  final VoidCallback onOpenWeatherDetails;
  final VoidCallback onOpenNotifications;
  final VoidCallback? onRefreshAll;

  @override
  Widget build(BuildContext context) {
    final firstName = _shortName(userName);
    return Material(
      color: EcoColors.surface,
      child: SafeArea(
        bottom: false,
        child: Container(
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: EcoColors.border)),
          ),
          padding: const EdgeInsets.fromLTRB(12, 10, 10, 10),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  color: EcoColors.mintSoft,
                  borderRadius: BorderRadius.circular(13),
                  border: Border.all(color: EcoColors.border),
                ),
                child: Image.asset(
                  kUserLogoAsset,
                  fit: BoxFit.contain,
                  semanticLabel: 'Logo SONTRARELOOP',
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'SONTRARELOOP',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: EcoColors.text,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.2,
                        height: 1.15,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Xin chào, $firstName',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: EcoColors.secondaryText,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 6),
              Flexible(
                flex: 0,
                child: _HeaderWeatherPill(
                  weather: weather,
                  loading: weatherLoading,
                  hasError: weatherError,
                  onTap: weather != null ? onOpenWeatherDetails : onRetryWeather,
                ),
              ),
              const SizedBox(width: 4),
              const CartIconButton(compact: true),
              const SizedBox(width: 4),
              _NotificationBellButton(
                unreadCount: unreadNotifications,
                onPressed: onOpenNotifications,
              ),
            ],
          ),
        ),
      ),
    );
  }

  static String _shortName(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return 'Bạn';
    final parts = trimmed.split(RegExp(r'\s+'));
    if (parts.length <= 2) return trimmed;
    return parts.last;
  }
}

class _HeaderWeatherPill extends StatelessWidget {
  const _HeaderWeatherPill({
    required this.weather,
    required this.loading,
    required this.hasError,
    required this.onTap,
  });

  final SonTraWeather? weather;
  final bool loading;
  final bool hasError;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    if (loading && weather == null) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          color: EcoColors.background,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: EcoColors.border),
        ),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 13,
              height: 13,
              child: CircularProgressIndicator(
                strokeWidth: 1.8,
                color: EcoColors.primary,
              ),
            ),
            SizedBox(width: 6),
            Text(
              '...',
              style: TextStyle(
                color: EcoColors.secondaryText,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      );
    }

    if (weather == null || hasError) {
      return InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 6),
          decoration: BoxDecoration(
            color: EcoColors.warningSoft,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: EcoColors.warning.withValues(alpha: 0.25)),
          ),
          child: const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_off_rounded, size: 14, color: EcoColors.warning),
              SizedBox(width: 4),
              Text(
                'Thử lại',
                style: TextStyle(
                  color: EcoColors.warning,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      );
    }

    final w = weather!;
    final icon = w.storm
        ? Icons.thunderstorm_rounded
        : w.rain
            ? Icons.umbrella_rounded
            : w.fog
                ? Icons.foggy
                : w.isDay
                    ? Icons.wb_sunny_rounded
                    : Icons.nightlight_round;

    return Tooltip(
      message: '${w.description} • Chạm để xem chi tiết',
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
          decoration: BoxDecoration(
            color: EcoColors.mintSoft,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: EcoColors.border),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 16, color: EcoColors.primary),
              const SizedBox(width: 5),
              Text(
                '${w.temperature.round()}°C',
                style: const TextStyle(
                  color: EcoColors.text,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NotificationBellButton extends StatelessWidget {
  const _NotificationBellButton({
    required this.unreadCount,
    required this.onPressed,
  });

  final int unreadCount;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        IconButton(
          tooltip: 'Thông báo',
          onPressed: onPressed,
          icon: const Icon(Icons.notifications_none_rounded,
              color: EcoColors.text, size: 22),
          style: IconButton.styleFrom(
            backgroundColor: EcoColors.background,
            minimumSize: const Size(36, 36),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            padding: EdgeInsets.zero,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: const BorderSide(color: EcoColors.border),
            ),
          ),
        ),
        if (unreadCount > 0)
          Positioned(
            top: 2,
            right: 2,
            child: IgnorePointer(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
                decoration: BoxDecoration(
                  color: EcoColors.danger,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: EcoColors.surface, width: 1.5),
                ),
                alignment: Alignment.center,
                child: Text(
                  unreadCount > 99 ? '99+' : '$unreadCount',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    height: 1.1,
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class UserHeroBanner extends StatelessWidget {
  const UserHeroBanner({
    super.key,
    required this.weather,
    required this.onExplore,
    this.onTapWeather,
  });

  final SonTraWeather? weather;
  final VoidCallback onExplore;
  final VoidCallback? onTapWeather;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(EcoRadii.cardLarge),
        boxShadow: EcoShadows.card,
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned.fill(
            child: Image.asset(
              kUserHeroAsset,
              fit: BoxFit.cover,
              semanticLabel: 'Thiên nhiên bán đảo Sơn Trà',
              errorBuilder: (_, __, ___) =>
                  const ColoredBox(color: EcoColors.primaryDark),
            ),
          ),
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    const Color(0xFF163D2E).withValues(alpha: 0.45),
                    const Color(0xFF143829).withValues(alpha: 0.88),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                            color: Colors.white.withValues(alpha: 0.25)),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.eco_rounded,
                              size: 13, color: EcoColors.mint),
                          SizedBox(width: 5),
                          Flexible(
                            child: Text(
                              'Bán đảo Sơn Trà',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (weather != null)
                      GestureDetector(
                        onTap: onTapWeather,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.28),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            '${weather!.temperature.round()}°C • ${weather!.description}',
                            style: const TextStyle(
                              color: EcoColors.mint,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                const Text(
                  'Khám phá Sơn Trà',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  'Chọn cung đường an toàn, đồng hành cùng đoàn và tích lũy RE-Points bảo vệ rừng.',
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.9),
                    fontSize: 13,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 14),
                FilledButton.icon(
                  onPressed: onExplore,
                  icon: const Icon(Icons.explore_rounded, size: 18),
                  label: const Text(
                    'Xem cung đường',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                  ),
                  style: FilledButton.styleFrom(
                    backgroundColor: EcoColors.surface,
                    foregroundColor: EcoColors.primary,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 16, vertical: 11),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(EcoRadii.button),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class UserStatsRow extends StatelessWidget {
  const UserStatsRow({
    super.key,
    required this.loading,
    required this.upcomingTripsCount,
    required this.points,
    required this.totalKm,
    required this.onTapTrips,
    required this.onTapRewards,
  });

  final bool loading;
  final int upcomingTripsCount;
  final int points;
  final double totalKm;
  final VoidCallback onTapTrips;
  final VoidCallback onTapRewards;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Row(
        children: [
          Expanded(child: EcoSkeletonBox(height: 106, radius: EcoRadii.card)),
          SizedBox(width: 12),
          Expanded(child: EcoSkeletonBox(height: 106, radius: EcoRadii.card)),
        ],
      );
    }

    final kmLabel = totalKm > 0
        ? '${totalKm.toStringAsFixed(1)} km đã đi'
        : 'Tích điểm đổi quà';

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: _StatCard(
              icon: Icons.hiking_rounded,
              value: '$upcomingTripsCount',
              title: 'Chuyến sắp tới',
              subtitle: upcomingTripsCount > 0
                  ? 'Xem đoàn của bạn'
                  : 'Chưa có lịch trình',
              onTap: onTapTrips,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _StatCard(
              icon: Icons.stars_rounded,
              value: '$points',
              title: 'RE-Points',
              subtitle: kmLabel,
              onTap: onTapRewards,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  const _StatCard({
    required this.icon,
    required this.value,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String value;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return EcoCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: EcoColors.mint,
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Icon(icon, color: EcoColors.primary, size: 20),
              ),
              const Spacer(),
              const Icon(Icons.chevron_right_rounded,
                  size: 18, color: EcoColors.secondaryText),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: EcoColors.text,
              fontSize: 24,
              fontWeight: FontWeight.w800,
              height: 1.1,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: EcoColors.text,
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: EcoColors.secondaryText,
              fontSize: 11.5,
            ),
          ),
        ],
      ),
    );
  }
}

class MyChatRoomsCard extends StatelessWidget {
  const MyChatRoomsCard({
    super.key,
    required this.loading,
    required this.snapshot,
    required this.onOpenGroup,
    required this.onOpenAllGroups,
    this.onExplore,
    required this.onRetry,
    this.emptyTitle = 'Bạn chưa tham gia nhóm chat nào',
    this.emptySubtitle =
        'Sau khi đặt chuyến thành công, phòng chat của đoàn và hướng dẫn viên sẽ hiển thị tại đây.',
    this.emptyButtonLabel = 'Tìm chuyến phù hợp',
  });

  final bool loading;
  final UserChatGroupsSnapshot snapshot;
  final ValueChanged<UserChatGroupSummary> onOpenGroup;
  final VoidCallback onOpenAllGroups;
  final VoidCallback? onExplore;
  final VoidCallback onRetry;
  final String emptyTitle;
  final String emptySubtitle;
  final String emptyButtonLabel;

  @override
  Widget build(BuildContext context) {
    final featured = snapshot.featuredGroup;
    final unread = snapshot.unreadGroupCount;

    return EcoCard(
      padding: const EdgeInsets.all(16),
      borderColor: unread > 0
          ? EcoColors.primary.withValues(alpha: 0.35)
          : EcoColors.border,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: EcoColors.mint,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.forum_rounded,
                    color: EcoColors.primary, size: 21),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Phòng chat của tôi',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: EcoColors.text,
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    SizedBox(height: 1),
                    Text(
                      'Trao đổi cùng đoàn của bạn',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: EcoColors.secondaryText,
                        fontSize: 12.5,
                      ),
                    ),
                  ],
                ),
              ),
              if (!loading && unread > 0)
                EcoStatusBadge(
                  label: '$unread chưa đọc',
                  backgroundColor: EcoColors.dangerSoft,
                  textColor: EcoColors.danger,
                )
              else if (!loading && snapshot.totalGroups > 0)
                EcoStatusBadge(
                  label: '${snapshot.totalGroups} nhóm',
                  backgroundColor: EcoColors.mintSoft,
                  textColor: EcoColors.primary,
                ),
            ],
          ),
          const SizedBox(height: 14),
          if (loading) ...[
            const EcoSkeletonBox(height: 76, radius: 14),
          ] else if (snapshot.error != null && featured == null) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: EcoColors.background,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: EcoColors.border),
              ),
              child: Row(
                children: [
                  const Icon(Icons.wifi_off_rounded,
                      color: EcoColors.secondaryText, size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      snapshot.error!,
                      style: const TextStyle(
                          color: EcoColors.secondaryText, fontSize: 13),
                    ),
                  ),
                  TextButton(
                    onPressed: onRetry,
                    child: const Text('Thử lại'),
                  ),
                ],
              ),
            ),
          ] else if (featured == null) ...[
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: EcoColors.background,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: EcoColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    emptyTitle,
                    style: const TextStyle(
                      color: EcoColors.text,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    emptySubtitle,
                    style: const TextStyle(
                      color: EcoColors.secondaryText,
                      fontSize: 12.5,
                      height: 1.4,
                    ),
                  ),
                  if (onExplore != null) ...[
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: onExplore,
                      icon: const Icon(Icons.explore_outlined, size: 17),
                      label: Text(emptyButtonLabel),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: EcoColors.primary,
                        side: const BorderSide(color: EcoColors.primary),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(EcoRadii.button),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ] else ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: EcoColors.mintSoft.withValues(alpha: 0.7),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: EcoColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      IdentityAvatar(
                        url: resolveMediaUrl(featured.imageUrl),
                        radius: 22,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    featured.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: EcoColors.text,
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                if (featured.hasUnread) ...[
                                  const SizedBox(width: 6),
                                  Container(
                                    width: 8,
                                    height: 8,
                                    decoration: const BoxDecoration(
                                      color: EcoColors.primary,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            if (featured.scheduleLabel.isNotEmpty) ...[
                              const SizedBox(height: 2),
                              Text(
                                featured.scheduleLabel,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: EcoColors.primary,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                            const SizedBox(height: 4),
                            Text(
                              featured.lastMessage.isNotEmpty
                                  ? featured.lastMessage
                                  : 'Chạm để bắt đầu trò chuyện cùng hướng dẫn viên và đoàn.',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: EcoColors.secondaryText,
                                fontSize: 12.5,
                                height: 1.35,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        TextButton(
                          onPressed: onOpenAllGroups,
                          style: TextButton.styleFrom(
                            foregroundColor: snapshot.totalGroups > 1
                                ? EcoColors.primary
                                : EcoColors.secondaryText,
                            padding: const EdgeInsets.symmetric(horizontal: 8),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: Text(snapshot.totalGroups > 1
                              ? 'Xem ${snapshot.totalGroups} nhóm'
                              : 'Danh sách nhóm'),
                        ),
                        FilledButton.icon(
                          onPressed: () => onOpenGroup(featured),
                          icon: const Icon(Icons.chat_bubble_outline_rounded,
                              size: 16),
                          label: const Text(
                            'Vào chat',
                            style: TextStyle(fontWeight: FontWeight.w700),
                          ),
                          style: FilledButton.styleFrom(
                            backgroundColor: EcoColors.primary,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 16, vertical: 10),
                            shape: RoundedRectangleBorder(
                              borderRadius:
                                  BorderRadius.circular(EcoRadii.button),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class UserUpcomingTripCard extends StatelessWidget {
  const UserUpcomingTripCard({
    super.key,
    required this.loading,
    required this.trip,
    required this.coverImageUrl,
    required this.onOpenDetail,
    required this.onExplore,
  });

  final bool loading;
  final Trip? trip;
  final String? coverImageUrl;
  final VoidCallback onOpenDetail;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const EcoSkeletonBox(height: 220, radius: EcoRadii.card);
    }
    if (trip == null) {
      return EcoEmptyState(
        icon: Icons.terrain_rounded,
        title: 'Chưa có chuyến đi sắp tới',
        subtitle:
            'Chọn một cung đường sinh thái Sơn Trà để bắt đầu hành trình mới.',
        actionLabel: 'Khám phá cung đường',
        onAction: onExplore,
      );
    }

    final current = trip!;
    final resolvedCover = resolveMediaUrl(
        coverImageUrl?.isNotEmpty == true ? coverImageUrl : current.coverImageUrl);

    return EcoCard(
      padding: EdgeInsets.zero,
      radius: EcoRadii.cardLarge,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: const BorderRadius.vertical(
                top: Radius.circular(EcoRadii.cardLarge)),
            child: Stack(
              children: [
                SizedBox(
                  height: 144,
                  width: double.infinity,
                  child: resolvedCover.isNotEmpty
                      ? Image.network(
                          resolvedCover,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Image.asset(
                            kUserHeroAsset,
                            fit: BoxFit.cover,
                          ),
                        )
                      : Image.asset(
                          kUserHeroAsset,
                          fit: BoxFit.cover,
                        ),
                ),
                Positioned(
                  top: 12,
                  left: 12,
                  right: 12,
                  child: Align(
                    alignment: Alignment.topLeft,
                    child: EcoStatusBadge(
                      label: current.label.isNotEmpty
                          ? current.label
                          : 'Sắp khởi hành',
                      backgroundColor: current.active
                          ? EcoColors.primary
                          : EcoColors.surface.withValues(alpha: 0.94),
                      textColor:
                          current.active ? Colors.white : EcoColors.primary,
                      icon: current.active
                          ? Icons.directions_walk_rounded
                          : Icons.event_available_rounded,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  current.title.isNotEmpty ? current.title : 'Chuyến đi Sơn Trà',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: EcoColors.text,
                    fontSize: 16.5,
                    fontWeight: FontWeight.w700,
                    height: 1.3,
                  ),
                ),
                const SizedBox(height: 10),
                _MetaRow(
                  icon: Icons.calendar_today_rounded,
                  text: [
                    if (current.formattedDate.isNotEmpty) current.formattedDate,
                    if (current.shortTimeRange.isNotEmpty)
                      current.shortTimeRange,
                  ].join(' • '),
                ),
                if (current.locationName.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  _MetaRow(
                    icon: Icons.location_on_outlined,
                    text: current.locationName,
                  ),
                ],
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: onOpenDetail,
                    icon: const Icon(Icons.arrow_forward_rounded, size: 18),
                    label: const Text(
                      'Xem chi tiết',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    style: FilledButton.styleFrom(
                      backgroundColor: EcoColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(EcoRadii.button),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MetaRow extends StatelessWidget {
  const _MetaRow({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    if (text.trim().isEmpty) return const SizedBox.shrink();
    return Row(
      children: [
        Icon(icon, size: 16, color: EcoColors.secondaryText),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: EcoColors.secondaryText,
              fontSize: 13,
              fontWeight: FontWeight.w500,
            ),
          ),
        ),
      ],
    );
  }
}

class UserNotificationSummaryCard extends StatelessWidget {
  const UserNotificationSummaryCard({
    super.key,
    required this.loading,
    required this.feed,
    required this.onTap,
  });

  final bool loading;
  final GuideNotificationFeed feed;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const EcoSkeletonBox(height: 82, radius: EcoRadii.card);
    }

    final latest = feed.items.isNotEmpty ? feed.items.first : null;
    final unread = feed.unreadCount;

    return EcoCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: unread > 0 ? EcoColors.mint : EcoColors.mintSoft,
              borderRadius: BorderRadius.circular(13),
            ),
            child: Icon(
              unread > 0
                  ? Icons.notifications_active_rounded
                  : Icons.notifications_none_rounded,
              color: EcoColors.primary,
              size: 22,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Thông báo mới',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: EcoColors.text,
                          fontSize: 14.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    if (unread > 0)
                      EcoStatusBadge(
                        label: '$unread chưa đọc',
                        backgroundColor: EcoColors.dangerSoft,
                        textColor: EcoColors.danger,
                      ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  latest != null
                      ? latest.content.isNotEmpty
                          ? '${latest.title}: ${latest.content}'
                          : latest.title
                      : 'Hiện chưa có thông báo mới dành cho bạn.',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: EcoColors.secondaryText,
                    fontSize: 12.5,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 6),
          const Icon(Icons.chevron_right_rounded,
              color: EcoColors.secondaryText, size: 20),
        ],
      ),
    );
  }
}

class UserQuickActionItem {
  const UserQuickActionItem({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final VoidCallback onTap;
}

class UserQuickActionsGrid extends StatelessWidget {
  const UserQuickActionsGrid({super.key, required this.actions});

  final List<UserQuickActionItem> actions;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final columns = width >= 680 ? 4 : 2;
    return LayoutBuilder(
      builder: (context, constraints) {
        const spacing = 12.0;
        final itemWidth =
            (constraints.maxWidth - spacing * (columns - 1)) / columns;
        return Wrap(
          spacing: spacing,
          runSpacing: spacing,
          children: [
            for (final action in actions)
              SizedBox(
                width: itemWidth,
                child: EcoCard(
                  onTap: action.onTap,
                  padding: const EdgeInsets.all(14),
                  shadow: EcoShadows.subtle,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 38,
                        height: 38,
                        decoration: BoxDecoration(
                          color: EcoColors.mint,
                          borderRadius: BorderRadius.circular(11),
                        ),
                        child: Icon(action.icon,
                            color: EcoColors.primary, size: 20),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        action.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: EcoColors.text,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        action.subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: EcoColors.secondaryText,
                          fontSize: 11.5,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

class UserFlashSaleHighlightCard extends StatelessWidget {
  const UserFlashSaleHighlightCard({
    super.key,
    required this.session,
    required this.onTap,
  });

  final FlashSaleSession session;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final live = session.isLive;
    final offer = session.items.isNotEmpty ? session.items.first : null;
    final maxDiscount = session.items.fold<int>(
        0, (best, item) => item.discount > best ? item.discount : best);
    final subtitle = live
        ? (maxDiscount > 0
            ? 'Giảm đến $maxDiscount% cho ${session.items.length} tuyến'
            : '${session.items.length} ưu đãi đang mở')
        : '${session.name.isNotEmpty ? session.name : 'Phiên ưu đãi'} sắp mở';

    return EcoCard(
      onTap: onTap,
      color: live ? EcoColors.mintSoft : EcoColors.surface,
      borderColor: live
          ? EcoColors.primary.withValues(alpha: 0.3)
          : EcoColors.border,
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: live ? EcoColors.primary : EcoColors.warningSoft,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              Icons.flash_on_rounded,
              color: live ? Colors.white : EcoColors.warning,
              size: 22,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  live ? 'Flash Sale đang diễn ra' : 'Flash Sale sắp mở',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: EcoColors.text,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  offer != null && offer.title.isNotEmpty
                      ? '${offer.title} • $subtitle'
                      : subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: EcoColors.secondaryText,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 6),
          const Icon(Icons.chevron_right_rounded,
              color: EcoColors.primary, size: 20),
        ],
      ),
    );
  }
}
