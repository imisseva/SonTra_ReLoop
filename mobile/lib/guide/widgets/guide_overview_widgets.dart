import 'package:flutter/material.dart';

import '../../core/constants/app_config.dart';
import '../domain/trip.dart';
import '../theme/guide_theme.dart';

const String kSonTraBannerAsset = 'assets/images/sontra_banner.jpg';
const String kSonTraLogoAsset = 'assets/images/logotrang1.png';

String? resolveGuideImageUrl(String? raw) {
  if (raw == null || raw.trim().isEmpty) return null;
  final trimmed = raw.trim();
  final baseUri = Uri.tryParse(Appconfig.baseUrl);
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    final parsed = Uri.tryParse(trimmed);
    if (parsed == null) return null;
    if (baseUri != null &&
        (parsed.host == 'localhost' || parsed.host == '127.0.0.1')) {
      return parsed
          .replace(
            scheme: baseUri.scheme,
            host: baseUri.host,
            port: baseUri.hasPort ? baseUri.port : null,
          )
          .toString();
    }
    return parsed.toString();
  }
  try {
    return (baseUri ?? Uri.parse(Appconfig.baseUrl)).resolve(trimmed).toString();
  } catch (_) {
    return null;
  }
}

class GuideHeader extends StatelessWidget {
  const GuideHeader({
    super.key,
    required this.refreshing,
    required this.onRefresh,
    this.onLogout,
    this.confirmingLogout = false,
  });

  final bool refreshing;
  final VoidCallback onRefresh;
  final VoidCallback? onLogout;
  final bool confirmingLogout;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: GuideColors.surface,
      child: SafeArea(
        bottom: false,
        child: Container(
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: GuideColors.border)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: GuideColors.mintSoft,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: GuideColors.border),
                ),
                clipBehavior: Clip.antiAlias,
                padding: const EdgeInsets.all(3),
                child: Image.asset(
                  kSonTraLogoAsset,
                  fit: BoxFit.contain,
                  semanticLabel: 'Logo Sơn Trà REloop',
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Dẫn đoàn Sơn Trà',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: GuideColors.text,
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        height: 1.2,
                      ),
                    ),
                    SizedBox(height: 1),
                    Text(
                      'SONTRARELOOP',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: GuideColors.secondaryText,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 0.2,
                        height: 1.2,
                      ),
                    ),
                  ],
                ),
              ),
              _HeaderIconButton(
                tooltip: 'Tải lại',
                onPressed: refreshing ? null : onRefresh,
                child: refreshing
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: GuideColors.primary,
                        ),
                      )
                    : const Icon(
                        Icons.refresh_rounded,
                        size: 21,
                        color: GuideColors.text,
                      ),
              ),
              if (onLogout != null) ...[
                const SizedBox(width: 6),
                _HeaderIconButton(
                  tooltip: 'Đăng xuất',
                  onPressed: confirmingLogout ? null : onLogout,
                  child: const Icon(
                    Icons.logout_rounded,
                    size: 20,
                    color: GuideColors.text,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _HeaderIconButton extends StatelessWidget {
  const _HeaderIconButton({
    required this.tooltip,
    required this.onPressed,
    required this.child,
  });

  final String tooltip;
  final VoidCallback? onPressed;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 42,
      height: 42,
      child: IconButton(
        onPressed: onPressed,
        tooltip: tooltip,
        style: IconButton.styleFrom(
          backgroundColor: GuideColors.background,
          hoverColor: GuideColors.mint,
          highlightColor: GuideColors.mint,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: GuideColors.border),
          ),
          padding: EdgeInsets.zero,
        ),
        icon: child,
      ),
    );
  }
}

class GuideWelcomeBanner extends StatelessWidget {
  const GuideWelcomeBanner({super.key, required this.userName});

  final String userName;

  @override
  Widget build(BuildContext context) {
    final trimmed = userName.trim();
    final greeting = trimmed.isEmpty ? 'Xin chào!' : 'Xin chào, $trimmed!';

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(GuideRadii.banner),
        boxShadow: GuideShadows.soft,
      ),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 134),
        child: Stack(
          fit: StackFit.passthrough,
          children: [
            Positioned.fill(
              child: Image.asset(
                kSonTraBannerAsset,
                fit: BoxFit.cover,
                alignment: Alignment.center,
              ),
            ),
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.centerLeft,
                    end: Alignment.centerRight,
                    colors: [
                      const Color(0xFF173D2E).withValues(alpha: 0.88),
                      const Color(0xFF1F503C).withValues(alpha: 0.62),
                      const Color(0xFF173D2E).withValues(alpha: 0.34),
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 16, 18, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(GuideRadii.pill),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.28),
                      ),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.eco_outlined,
                          size: 13,
                          color: Colors.white,
                        ),
                        SizedBox(width: 5),
                        Text(
                          'Sơn Trà Eco Guide',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    greeting,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.w700,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Chào mừng bạn đến với hệ thống Dẫn đoàn Sơn Trà!',
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.92),
                      fontSize: 13.5,
                      fontWeight: FontWeight.w500,
                      height: 1.4,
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

class GuideStatCardsRow extends StatelessWidget {
  const GuideStatCardsRow({
    super.key,
    required this.upcomingCount,
    required this.totalAssignedCount,
    required this.activeCount,
    this.completedCount = 0,
    required this.onUpcomingTap,
    required this.onTotalTap,
  });

  final int upcomingCount;
  final int totalAssignedCount;
  final int activeCount;
  final int completedCount;
  final VoidCallback onUpcomingTap;
  final VoidCallback onTotalTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: _OverviewStatCard(
                  icon: Icons.event_available_rounded,
                  value: '$upcomingCount',
                  title: 'Số chuyến sắp tới',
                  subtitle:
                      upcomingCount > 0 ? 'Chờ khởi hành' : 'Chưa có lịch mới',
                  onTap: onUpcomingTap,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _OverviewStatCard(
                  icon: Icons.hiking_rounded,
                  value: '$totalAssignedCount',
                  title: 'Tổng lượt dẫn đoàn',
                  subtitle: activeCount > 0
                      ? '$activeCount đang dẫn đoàn'
                      : 'Chuyến được phân công',
                  onTap: onTotalTap,
                ),
              ),
            ],
          ),
        ),
        if (totalAssignedCount > 0) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: GuideColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: GuideColors.border),
              boxShadow: GuideShadows.subtle,
            ),
            child: Wrap(
              spacing: 12,
              runSpacing: 6,
              alignment: WrapAlignment.spaceBetween,
              children: [
                _BreakdownDot(
                  color: GuideColors.primary,
                  label: 'Sắp tới: $upcomingCount',
                ),
                _BreakdownDot(
                  color: GuideColors.warning,
                  label: 'Đang diễn ra: $activeCount',
                ),
                _BreakdownDot(
                  color: GuideColors.secondaryText,
                  label: 'Hoàn thành: $completedCount',
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _BreakdownDot extends StatelessWidget {
  const _BreakdownDot({required this.color, required this.label});

  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 7,
          height: 7,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: const TextStyle(
            color: GuideColors.text,
            fontSize: 12,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}

class _OverviewStatCard extends StatelessWidget {
  const _OverviewStatCard({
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
    return _InteractiveSurfaceCard(
      radius: GuideRadii.card,
      onTap: onTap,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: GuideColors.mint,
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(icon, color: GuideColors.primary, size: 19),
          ),
          const SizedBox(height: 10),
          Text(
            value,
            style: const TextStyle(
              color: GuideColors.text,
              fontSize: 24,
              fontWeight: FontWeight.w700,
              height: 1.1,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(
              color: GuideColors.text,
              fontSize: 13.5,
              fontWeight: FontWeight.w600,
              height: 1.25,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            style: const TextStyle(
              color: GuideColors.secondaryText,
              fontSize: 11.5,
              fontWeight: FontWeight.w400,
              height: 1.3,
            ),
          ),
        ],
      ),
    );
  }
}

class GuideUpcomingTripSection extends StatelessWidget {
  const GuideUpcomingTripSection({
    super.key,
    required this.trip,
    required this.imageUrls,
    required this.locationName,
    required this.onViewDetail,
    required this.onViewAll,
    required this.onRefresh,
  });

  final Trip? trip;
  final List<String> imageUrls;
  final String? locationName;
  final VoidCallback? onViewDetail;
  final VoidCallback? onViewAll;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Chuyến đi sắp tới',
                style: TextStyle(
                  color: GuideColors.text,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            if (trip != null && onViewAll != null)
              TextButton(
                onPressed: onViewAll,
                style: TextButton.styleFrom(
                  foregroundColor: GuideColors.primary,
                  minimumSize: const Size(44, 36),
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  textStyle: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                child: const Text('Xem tất cả'),
              ),
          ],
        ),
        const SizedBox(height: 10),
        if (trip == null)
          _EmptyUpcomingTripCard(onRefresh: onRefresh)
        else
          _UpcomingTripCard(
            trip: trip!,
            imageUrls: imageUrls,
            locationName: locationName,
            onViewDetail: onViewDetail,
          ),
      ],
    );
  }
}

class _UpcomingTripCard extends StatelessWidget {
  const _UpcomingTripCard({
    required this.trip,
    required this.imageUrls,
    required this.locationName,
    required this.onViewDetail,
  });

  final Trip trip;
  final List<String> imageUrls;
  final String? locationName;
  final VoidCallback? onViewDetail;

  @override
  Widget build(BuildContext context) {
    final resolvedUrls = <String>[];
    for (final raw in imageUrls) {
      final url = resolveGuideImageUrl(raw);
      if (url != null && !resolvedUrls.contains(url)) {
        resolvedUrls.add(url);
      }
    }
    final location = (locationName != null && locationName!.trim().isNotEmpty)
        ? locationName!.trim()
        : (trip.locationName.isNotEmpty
            ? trip.locationName
            : 'Bán đảo Sơn Trà, Đà Nẵng');
    final guestLabel = trip.maxCapacity > 0
        ? '${trip.bookedCount}/${trip.maxCapacity} du khách'
        : '${trip.bookedCount} du khách';
    final dateLine = trip.shortTimeRange.isEmpty
        ? trip.formattedDate
        : '${trip.formattedDate} · ${trip.shortTimeRange}';

    return Container(
      decoration: BoxDecoration(
        color: GuideColors.surface,
        borderRadius: BorderRadius.circular(GuideRadii.banner),
        border: Border.all(color: GuideColors.border),
        boxShadow: GuideShadows.soft,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            height: 140,
            width: double.infinity,
            child: Stack(
              fit: StackFit.expand,
              children: [
                GuideTripImage(urls: resolvedUrls),
                Positioned.fill(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.black.withValues(alpha: 0.14),
                          Colors.transparent,
                          Colors.black.withValues(alpha: 0.1),
                        ],
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 12,
                  left: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: trip.active
                          ? GuideColors.warningSoft
                          : GuideColors.mint,
                      borderRadius: BorderRadius.circular(GuideRadii.pill),
                    ),
                    child: Text(
                      trip.label,
                      style: TextStyle(
                        color: trip.active
                            ? GuideColors.warning
                            : GuideColors.primary,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  trip.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: GuideColors.text,
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    height: 1.3,
                  ),
                ),
                const SizedBox(height: 10),
                _TripMetaRow(
                  icon: Icons.calendar_today_outlined,
                  text: dateLine,
                ),
                const SizedBox(height: 6),
                _TripMetaRow(
                  icon: Icons.location_on_outlined,
                  text: location,
                ),
                const SizedBox(height: 6),
                _TripMetaRow(
                  icon: Icons.people_outline_rounded,
                  text: guestLabel,
                ),
                if (trip.participantCount > 0) ...[
                  const SizedBox(height: 6),
                  _TripMetaRow(
                    icon: Icons.how_to_reg_outlined,
                    text:
                        'Điểm danh: ${trip.presentCount}/${trip.participantCount} thành viên có mặt',
                  ),
                ],
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: onViewDetail,
                    style: FilledButton.styleFrom(
                      backgroundColor: GuideColors.primary,
                      foregroundColor: Colors.white,
                      minimumSize: const Size.fromHeight(46),
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(GuideRadii.button),
                      ),
                      textStyle: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text('Xem chi tiết'),
                        SizedBox(width: 6),
                        Icon(Icons.arrow_forward_rounded, size: 18),
                      ],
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

class GuideTripImage extends StatefulWidget {
  const GuideTripImage({
    super.key,
    required this.urls,
    this.compact = false,
  });

  final List<String> urls;
  final bool compact;

  @override
  State<GuideTripImage> createState() => _GuideTripImageState();
}

class _GuideTripImageState extends State<GuideTripImage> {
  int _index = 0;

  @override
  void didUpdateWidget(covariant GuideTripImage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.urls.join('|') != widget.urls.join('|')) {
      _index = 0;
    }
  }

  Widget _placeholder() {
    return Container(
      color: GuideColors.mintSoft,
      alignment: Alignment.center,
      child: widget.compact
          ? const Icon(
              Icons.landscape_outlined,
              size: 26,
              color: GuideColors.primary,
            )
          : const Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.landscape_outlined,
                  size: 34,
                  color: GuideColors.primary,
                ),
                SizedBox(height: 6),
                Text(
                  'Chưa có ảnh chuyến đi',
                  style: TextStyle(
                    color: GuideColors.secondaryText,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_index >= widget.urls.length) {
      return _placeholder();
    }
    final url = widget.urls[_index];
    return Image.network(
      url,
      key: ValueKey(url),
      fit: BoxFit.cover,
      loadingBuilder: (_, child, progress) {
        if (progress == null) return child;
        return Container(
          color: GuideColors.mintSoft,
          alignment: Alignment.center,
          child: const SizedBox(
            width: 22,
            height: 22,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              color: GuideColors.primary,
            ),
          ),
        );
      },
      errorBuilder: (_, __, ___) {
        if (_index + 1 < widget.urls.length) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted && _index + 1 < widget.urls.length) {
              setState(() => _index++);
            }
          });
        }
        return _placeholder();
      },
    );
  }
}

class _TripMetaRow extends StatelessWidget {
  const _TripMetaRow({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 1),
          child: Icon(icon, size: 16, color: GuideColors.primary),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: GuideColors.secondaryText,
              fontSize: 13.5,
              fontWeight: FontWeight.w500,
              height: 1.35,
            ),
          ),
        ),
      ],
    );
  }
}

class _EmptyUpcomingTripCard extends StatelessWidget {
  const _EmptyUpcomingTripCard({required this.onRefresh});

  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(20, 26, 20, 24),
      decoration: BoxDecoration(
        color: GuideColors.surface,
        borderRadius: BorderRadius.circular(GuideRadii.banner),
        border: Border.all(color: GuideColors.border),
        boxShadow: GuideShadows.soft,
      ),
      child: Column(
        children: [
          const SizedBox(
            width: 112,
            height: 84,
            child: CustomPaint(painter: _EcoTravelEmptyIllustration()),
          ),
          const SizedBox(height: 14),
          const Text(
            'Bạn chưa có chuyến đi sắp tới',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: GuideColors.text,
              fontSize: 16,
              fontWeight: FontWeight.w600,
              height: 1.3,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            'Các chuyến được phân công sẽ tự động cập nhật tại đây.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: GuideColors.secondaryText,
              fontSize: 13,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: onRefresh,
            icon: const Icon(Icons.refresh_rounded, size: 17),
            label: const Text('Làm mới lịch trình'),
            style: OutlinedButton.styleFrom(
              foregroundColor: GuideColors.primary,
              backgroundColor: GuideColors.mintSoft,
              side: const BorderSide(color: GuideColors.border),
              minimumSize: const Size(0, 42),
              padding: const EdgeInsets.symmetric(horizontal: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(GuideRadii.button),
              ),
              textStyle: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EcoTravelEmptyIllustration extends CustomPainter {
  const _EcoTravelEmptyIllustration();

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 112;
    final sy = size.height / 84;
    canvas.save();
    canvas.scale(sx, sy);

    // Soft mint sky circle
    canvas.drawCircle(
      const Offset(56, 44),
      34,
      Paint()..color = GuideColors.mint,
    );

    // Sun dot
    canvas.drawCircle(
      const Offset(77, 25),
      6.5,
      Paint()..color = const Color(0xFFFFFFFF).withValues(alpha: 0.9),
    );

    // Back mountain
    final backHill = Path()
      ..moveTo(18, 63)
      ..lineTo(44, 31)
      ..lineTo(68, 63)
      ..close();
    canvas.drawPath(backHill, Paint()..color = const Color(0xFF88B8A2));

    // Front mountain
    final frontHill = Path()
      ..moveTo(42, 63)
      ..lineTo(67, 28)
      ..lineTo(94, 63)
      ..close();
    canvas.drawPath(frontHill, Paint()..color = GuideColors.primary);

    // Trail curve
    final trail = Path()
      ..moveTo(67, 28)
      ..quadraticBezierTo(60, 46, 70, 63);
    canvas.drawPath(
      trail,
      Paint()
        ..color = GuideColors.mintSoft
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round,
    );

    // Base ground line
    canvas.drawLine(
      const Offset(14, 63),
      const Offset(98, 63),
      Paint()
        ..color = GuideColors.primary
        ..strokeWidth = 2.2
        ..strokeCap = StrokeCap.round,
    );

    // Small eco flag on summit
    canvas.drawLine(
      const Offset(67, 28),
      const Offset(67, 17),
      Paint()
        ..color = GuideColors.primaryDark
        ..strokeWidth = 1.8
        ..strokeCap = StrokeCap.round,
    );
    final flag = Path()
      ..moveTo(67, 17)
      ..lineTo(76, 20.5)
      ..lineTo(67, 24)
      ..close();
    canvas.drawPath(flag, Paint()..color = const Color(0xFFE58A3C));

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class GuideQuickActionsGrid extends StatelessWidget {
  const GuideQuickActionsGrid({
    super.key,
    required this.onOpenMap,
    required this.onOpenReport,
    required this.onOpenChat,
    required this.onOpenSettings,
    this.canCreateSchedule = false,
  });

  final VoidCallback onOpenMap;
  final VoidCallback onOpenReport;
  final VoidCallback onOpenChat;
  final VoidCallback onOpenSettings;
  // Backend POST /api/v1/tours/vendor/tours/<pk>/schedules/ requires IsVendor.
  final bool canCreateSchedule;

  @override
  Widget build(BuildContext context) {
    final actions = <_QuickActionData>[
      if (canCreateSchedule)
        _QuickActionData(
          icon: Icons.add_circle_outline_rounded,
          title: 'Tạo lịch trình',
          subtitle: 'Lên lịch chuyến mới',
          onTap: onOpenReport,
        ),
      _QuickActionData(
        icon: Icons.map_outlined,
        title: 'Xem bản đồ',
        subtitle: 'Lộ trình & GPS',
        onTap: onOpenMap,
      ),
      _QuickActionData(
        icon: Icons.assessment_outlined,
        title: 'Xem báo cáo',
        subtitle: 'Tổng hợp dẫn đoàn',
        onTap: onOpenReport,
      ),
      _QuickActionData(
        icon: Icons.forum_outlined,
        title: 'Tin nhắn đoàn',
        subtitle: 'Nhóm chat du khách',
        onTap: onOpenChat,
      ),
      _QuickActionData(
        icon: Icons.settings_outlined,
        title: 'Cài đặt',
        subtitle: 'Tùy chỉnh ứng dụng',
        onTap: onOpenSettings,
      ),
    ];

    final rows = <Widget>[];
    for (var i = 0; i < actions.length; i += 2) {
      final left = actions[i];
      final right = i + 1 < actions.length ? actions[i + 1] : null;
      if (rows.isNotEmpty) rows.add(const SizedBox(height: 12));
      rows.add(
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(child: _QuickActionTile(data: left)),
              const SizedBox(width: 12),
              Expanded(
                child: right == null
                    ? const SizedBox.shrink()
                    : _QuickActionTile(data: right),
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Thao tác nhanh',
          style: TextStyle(
            color: GuideColors.text,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        ...rows,
      ],
    );
  }
}

class _QuickActionData {
  const _QuickActionData({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
}

class _QuickActionTile extends StatelessWidget {
  const _QuickActionTile({required this.data});

  final _QuickActionData data;

  @override
  Widget build(BuildContext context) {
    return _InteractiveSurfaceCard(
      radius: GuideRadii.card,
      onTap: data.onTap,
      padding: const EdgeInsets.all(14),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 74),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: GuideColors.mint,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(data.icon, color: GuideColors.primary, size: 20),
            ),
            const SizedBox(height: 10),
            Text(
              data.title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: GuideColors.text,
                fontSize: 14,
                fontWeight: FontWeight.w600,
                height: 1.25,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              data.subtitle,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: GuideColors.secondaryText,
                fontSize: 12,
                height: 1.25,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class GuideNotificationCard extends StatelessWidget {
  const GuideNotificationCard({
    super.key,
    required this.unreadCount,
    required this.latestTitle,
    required this.offline,
    required this.onTap,
  });

  final int unreadCount;
  final String? latestTitle;
  final bool offline;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final subtitle = offline
        ? 'Chưa tải được thông báo. Chạm để thử lại.'
        : (latestTitle != null && latestTitle!.trim().isNotEmpty
            ? latestTitle!.trim()
            : 'Không có thông báo mới');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Thông báo',
          style: TextStyle(
            color: GuideColors.text,
            fontSize: 17,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        _InteractiveSurfaceCard(
          radius: GuideRadii.card,
          onTap: onTap,
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: GuideColors.mint,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: const Icon(
                  Icons.notifications_outlined,
                  color: GuideColors.primary,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        const Text(
                          'Thông báo mới',
                          style: TextStyle(
                            color: GuideColors.text,
                            fontSize: 14.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (unreadCount > 0)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: GuideColors.primary,
                              borderRadius:
                                  BorderRadius.circular(GuideRadii.pill),
                            ),
                            child: Text(
                              '$unreadCount chưa đọc',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: GuideColors.secondaryText,
                        fontSize: 13,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const Icon(
                Icons.chevron_right_rounded,
                color: GuideColors.secondaryText,
                size: 22,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class GuideBottomNavBar extends StatelessWidget {
  const GuideBottomNavBar({
    super.key,
    required this.selectedIndex,
    required this.onChanged,
  });

  final int selectedIndex;
  final ValueChanged<int> onChanged;

  static const _items = [
    (
      label: 'Tổng quan',
      icon: Icons.grid_view_outlined,
      activeIcon: Icons.grid_view_rounded,
    ),
    (
      label: 'Dẫn đoàn',
      icon: Icons.hiking_rounded,
      activeIcon: Icons.hiking_rounded,
    ),
    (
      label: 'Lịch trình',
      icon: Icons.calendar_month_outlined,
      activeIcon: Icons.calendar_month_rounded,
    ),
    (
      label: 'Tài khoản',
      icon: Icons.person_outline_rounded,
      activeIcon: Icons.person_rounded,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final duration = guideMotionDuration(context, 220);

    return Container(
      decoration: const BoxDecoration(
        color: GuideColors.surface,
        border: Border(top: BorderSide(color: GuideColors.border)),
        boxShadow: [
          BoxShadow(
            color: Color(0x0A1A3B2E),
            blurRadius: 12,
            offset: Offset(0, -3),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: Row(
            children: [
              for (final (index, item) in _items.indexed)
                Expanded(
                  child: _BottomNavItem(
                    label: item.label,
                    icon: index == selectedIndex ? item.activeIcon : item.icon,
                    selected: index == selectedIndex,
                    duration: duration,
                    onTap: () => onChanged(index),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BottomNavItem extends StatelessWidget {
  const _BottomNavItem({
    required this.label,
    required this.icon,
    required this.selected,
    required this.duration,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final Duration duration;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        hoverColor: GuideColors.mintSoft,
        splashColor: GuideColors.mint,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AnimatedContainer(
                duration: duration,
                curve: Curves.easeOutCubic,
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                decoration: BoxDecoration(
                  color: selected ? GuideColors.mint : Colors.transparent,
                  borderRadius: BorderRadius.circular(GuideRadii.pill),
                ),
                child: Icon(
                  icon,
                  size: 21,
                  color: selected
                      ? GuideColors.primary
                      : GuideColors.secondaryText,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: selected
                      ? GuideColors.primary
                      : GuideColors.secondaryText,
                  fontSize: 11.5,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _InteractiveSurfaceCard extends StatefulWidget {
  const _InteractiveSurfaceCard({
    required this.radius,
    required this.padding,
    required this.onTap,
    required this.child,
  });

  final double radius;
  final EdgeInsetsGeometry padding;
  final VoidCallback onTap;
  final Widget child;

  @override
  State<_InteractiveSurfaceCard> createState() =>
      _InteractiveSurfaceCardState();
}

class _InteractiveSurfaceCardState extends State<_InteractiveSurfaceCard> {
  bool _hovered = false;
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final duration = guideMotionDuration(context, 200);
    final activeBorder = _hovered || _pressed
        ? GuideColors.primary.withValues(alpha: 0.35)
        : GuideColors.border;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: AnimatedContainer(
        duration: duration,
        curve: Curves.easeOutCubic,
        decoration: BoxDecoration(
          color: _pressed ? GuideColors.mintSoft : GuideColors.surface,
          borderRadius: BorderRadius.circular(widget.radius),
          border: Border.all(color: activeBorder),
          boxShadow: _hovered ? GuideShadows.soft : GuideShadows.subtle,
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: BorderRadius.circular(widget.radius),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: widget.onTap,
            onHighlightChanged: (value) {
              if (mounted) setState(() => _pressed = value);
            },
            hoverColor: GuideColors.mintSoft.withValues(alpha: 0.6),
            splashColor: GuideColors.mint.withValues(alpha: 0.7),
            borderRadius: BorderRadius.circular(widget.radius),
            child: Padding(
              padding: widget.padding,
              child: widget.child,
            ),
          ),
        ),
      ),
    );
  }
}

class GuideOverviewSkeleton extends StatefulWidget {
  const GuideOverviewSkeleton({super.key});

  @override
  State<GuideOverviewSkeleton> createState() => _GuideOverviewSkeletonState();
}

class _GuideOverviewSkeletonState extends State<GuideOverviewSkeleton>
    with SingleTickerProviderStateMixin {
  AnimationController? _controller;
  bool _disableAnimations = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final disabled = MediaQuery.disableAnimationsOf(context);
    if (disabled == _disableAnimations && (_controller != null || disabled)) {
      return;
    }
    _disableAnimations = disabled;
    if (disabled) {
      _controller?.dispose();
      _controller = null;
    } else {
      _controller ??= AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 1100),
      )..repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  Widget _box({
    required double height,
    double radius = GuideRadii.card,
    Color? color,
  }) {
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: color ?? GuideColors.skeletonBase,
        borderRadius: BorderRadius.circular(radius),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget content(Color color) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _box(height: 148, radius: GuideRadii.banner, color: color),
            const SizedBox(height: 18),
            Row(
              children: [
                Expanded(child: _box(height: 126, color: color)),
                const SizedBox(width: 12),
                Expanded(child: _box(height: 126, color: color)),
              ],
            ),
            const SizedBox(height: 22),
            SizedBox(
              width: 150,
              child: _box(height: 20, radius: 8, color: color),
            ),
            const SizedBox(height: 12),
            _box(height: 286, radius: GuideRadii.banner, color: color),
            const SizedBox(height: 22),
            SizedBox(
              width: 130,
              child: _box(height: 20, radius: 8, color: color),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: _box(height: 108, color: color)),
                const SizedBox(width: 12),
                Expanded(child: _box(height: 108, color: color)),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: _box(height: 108, color: color)),
                const SizedBox(width: 12),
                Expanded(child: _box(height: 108, color: color)),
              ],
            ),
            const SizedBox(height: 22),
            _box(height: 78, color: color),
          ],
        );

    final controller = _controller;
    if (controller == null) {
      return Semantics(
        label: 'Đang tải trang tổng quan dẫn đoàn',
        child: content(GuideColors.skeletonBase),
      );
    }

    return Semantics(
      label: 'Đang tải trang tổng quan dẫn đoàn',
      child: AnimatedBuilder(
        animation: controller,
        builder: (_, __) {
          final color = Color.lerp(
                GuideColors.skeletonBase,
                GuideColors.skeletonHighlight,
                controller.value,
              ) ??
              GuideColors.skeletonBase;
          return content(color);
        },
      ),
    );
  }
}
