import '../../chat/pages/chat_sheet.dart';
import '../widgets/weather_card.dart';
import 'package:flutter/material.dart';
import '../../auth/data/services/auth_session.dart';
import '../../guide/pages/guide_dashboard_page.dart';
import '../../community/pages/community_page.dart';
import '../../health/pages/health_page.dart';

import 'safe_trekking_page.dart';
import '../../missions/pages/mission_list_page.dart';
import '../../profile/pages/profile_page.dart';
import '../../rewards/pages/rewards_page.dart';
import '../widgets/bottom_navigation.dart';
import '../../rewards/data/reward_repository.dart';
import '../../flash_sales/data/flash_sale_repository.dart';
import '../../flash_sales/domain/entities/flash_sale.dart';
import '../../flash_sales/pages/flash_sale_page.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key, this.userName, this.onLogout});

  final String? userName;
  final VoidCallback? onLogout;

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  static const _ink = Color(0xFF26332D);
  static const _forest = Color(0xFF4E7567);
  static const _softForest = Color(0xFFE6EFEB);
  static const _muted = Color(0xFF718078);
  static const _background = Color(0xFFF8FAF8);
  static const _orange = Color(0xFFE47A25);

  int _selectedTab = 0;
  final List<int> _tabHistory = [];
  final Set<int> _visitedTabs = {0};
  late Future<Map<String, dynamic>> _stats =
      const RewardRepository().getStats();

  @override
  void initState() {
    super.initState();
    AuthSession.pointsRevision.addListener(_refreshPoints);
  }

  void _refreshPoints() {
    setState(() {
      _stats = const RewardRepository().getStats();
    });
  }

  @override
  void dispose() {
    AuthSession.pointsRevision.removeListener(_refreshPoints);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Map<String, dynamic>>(
      future: _stats,
      builder: (context, snapshot) {
        final points = snapshot.data?['points'];
        return PopScope(
          canPop: _selectedTab == 0,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop && _selectedTab != 0) _goBackTab();
          },
          child: Scaffold(
            backgroundColor: _background,
            body: IndexedStack(
              index: _selectedTab,
              children: [
                _buildHomeTab(points is num ? points.toInt() : null),
                if (_visitedTabs.contains(1))
                  SafeTrekkingPage(onBack: _goBackTab, onTrips: _openTrips)
                else
                  const SizedBox.shrink(),
                if (_visitedTabs.contains(2))
                  MissionListPage(onBack: _goBackTab)
                else
                  const SizedBox.shrink(),
                if (_visitedTabs.contains(3))
                  RewardsPage(onBack: _goBackTab)
                else
                  const SizedBox.shrink(),
                if (_visitedTabs.contains(4))
                  ProfilePage(
                    onBack: _goBackTab,
                    userName: AuthSession.userName ?? widget.userName ?? 'Bạn',
                    onLogout: widget.onLogout,
                  )
                else
                  const SizedBox.shrink(),
              ],
            ),
            bottomNavigationBar: DashboardBottomNavigation(
              selectedIndex: _selectedTab,
              onChanged: _handleTabChanged,
            ),
          ),
        );
      },
    );
  }

  void _openTrips() => Navigator.of(context).push(
        MaterialPageRoute<void>(
            builder: (_) => const GuideDashboardPage(guide: false)),
      );

  Widget _buildHomeTab(int? points) {
    return SafeArea(
      child: Stack(
        children: [
          CustomScrollView(
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 84),
                sliver: SliverList(
                  delegate: SliverChildListDelegate([
                    _TopBar(
                        points: points, onPoints: () => _handleTabChanged(3)),
                    const SizedBox(height: 16),
                    _TrekkingHero(
                      userName:
                          AuthSession.userName ?? widget.userName ?? 'bạn',
                      onExplore: () => _handleTabChanged(1),
                    ),
                    const SizedBox(height: 20),
                    _QuickActions(
                      onHealthTap: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                              builder: (_) => const HealthPage())),
                      onTripsTap: _openTrips,
                      onMissionTap: () => _handleTabChanged(2),
                      onRewardsTap: () => _handleTabChanged(3),
                      onCommunityTap: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                            builder: (_) => const CommunityPage()),
                      ),
                    ),
                    const SizedBox(height: 16),
                    const WeatherCard(),
                    const SizedBox(height: 16),
                    const _FlashSale(),
                  ]),
                ),
              ),
            ],
          ),
          Positioned(
            right: 18,
            bottom: 16,
            child: _ChatButton(onPressed: () => _showChat(context)),
          ),
        ],
      ),
    );
  }

  void _handleTabChanged(int index) {
    if (index < 0 || index > 4 || index == _selectedTab) return;
    setState(() {
      _tabHistory.add(_selectedTab);
      _selectedTab = index;
      _visitedTabs.add(index);
    });
  }

  void _goBackTab() {
    setState(() =>
        _selectedTab = _tabHistory.isEmpty ? 0 : _tabHistory.removeLast());
  }

  void _showChat(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      clipBehavior: Clip.antiAlias,
      builder: (_) => const ChatSheet(),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.points, required this.onPoints});

  final int? points;
  final VoidCallback onPoints;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Expanded(
          child: Text('Sơn Trà ReLoop',
              style: TextStyle(
                  color: _DashboardPageState._ink,
                  fontSize: 19,
                  fontWeight: FontWeight.w800)),
        ),
        const SizedBox(width: 8),
        Flexible(
          child: TextButton.icon(
            onPressed: onPoints,
            icon: const Icon(Icons.eco_rounded, size: 18),
            label: Text(points == null ? 'Điểm xanh' : '$points điểm xanh'),
            style: TextButton.styleFrom(
              foregroundColor: const Color(0xFF2F5D4A),
              backgroundColor: _DashboardPageState._softForest,
              textStyle: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ),
      ],
    );
  }
}

class _TrekkingHero extends StatelessWidget {
  const _TrekkingHero({required this.userName, required this.onExplore});

  final String userName;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: Stack(children: [
        Positioned.fill(
          child: Image.asset('assets/images/son-tra-trail.webp',
              fit: BoxFit.cover, excludeFromSemantics: true),
        ),
        const Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.bottomLeft,
                end: Alignment.topRight,
                colors: [
                  Color(0xFF16392D),
                  Color(0xC926493C),
                  Color(0x6626493C)
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Chào $userName',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: Colors.white, fontSize: 14)),
              const SizedBox(height: 6),
              const Text('Khám phá Sơn Trà',
                  style: TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      height: 1.12,
                      fontWeight: FontWeight.w800)),
              const SizedBox(height: 18),
              FilledButton.icon(
                onPressed: onExplore,
                icon: const Icon(Icons.explore_outlined),
                label: const Text('Xem cung đường'),
                style: FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: const Color(0xFF214737)),
              ),
            ],
          ),
        ),
      ]),
    );
  }
}

class _QuickActions extends StatelessWidget {
  const _QuickActions(
      {required this.onTripsTap,
      required this.onMissionTap,
      required this.onRewardsTap,
      required this.onHealthTap,
      required this.onCommunityTap});

  final VoidCallback onTripsTap;
  final VoidCallback onMissionTap;
  final VoidCallback onRewardsTap;
  final VoidCallback onCommunityTap;
  final VoidCallback onHealthTap;

  @override
  Widget build(BuildContext context) {
    final actions = [
      (Icons.groups_outlined, 'Đoàn của tôi', onTripsTap),
      (Icons.star_border_rounded, 'Nhiệm vụ xanh', onMissionTap),
      (Icons.card_giftcard_rounded, 'Đổi thưởng', onRewardsTap),
      (Icons.forum_outlined, 'Cộng đồng', onCommunityTap),
      (Icons.favorite_outline, 'Sức khỏe của tôi', onHealthTap),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final minWidth = MediaQuery.textScalerOf(context).scale(140);
        final columns =
            ((constraints.maxWidth + 10) / (minWidth + 10)).floor().clamp(1, 5);
        final width = (constraints.maxWidth - (columns - 1) * 10) / columns;
        return Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            for (final (icon, label, onTap) in actions)
              SizedBox(
                width: width,
                child: _ActionTile(icon: icon, label: label, onTap: onTap),
              ),
          ],
        );
      },
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({required this.icon, required this.label, this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: _DashboardPageState._softForest,
      borderRadius: BorderRadius.circular(13),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(13),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 13, 14, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8)),
                child: Icon(icon, color: _DashboardPageState._forest, size: 21),
              ),
              const SizedBox(height: 8),
              Text(
                label,
                style: const TextStyle(
                    color: _DashboardPageState._ink,
                    fontSize: 14,
                    height: 1.15,
                    fontWeight: FontWeight.w800),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _FlashSale extends StatefulWidget {
  const _FlashSale();

  @override
  State<_FlashSale> createState() => _FlashSaleState();
}

class _FlashSaleState extends State<_FlashSale> {
  late Future<FlashSaleSession?> _session =
      const FlashSaleRepository().getActiveSession();

  Future<void> _open() async {
    await Navigator.push(context,
        MaterialPageRoute<void>(builder: (_) => const FlashSalePage()));
    if (mounted) {
      final session = const FlashSaleRepository().getActiveSession();
      setState(() {
        _session = session;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<FlashSaleSession?>(
      future: _session,
      builder: (context, snapshot) {
        final session = snapshot.data;
        return Container(
          padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
          decoration: BoxDecoration(
              color: const Color(0xFFFFF1E4),
              borderRadius: BorderRadius.circular(17)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.bolt_rounded,
                      color: _DashboardPageState._orange, size: 20),
                  const SizedBox(width: 5),
                  const Expanded(
                      child: Text('Flash Sale hôm nay',
                          style: TextStyle(
                              color: _DashboardPageState._ink,
                              fontSize: 17,
                              fontWeight: FontWeight.w800))),
                  IconButton(
                    tooltip: 'Xem tất cả ưu đãi',
                    onPressed: _open,
                    icon: const Icon(Icons.arrow_forward_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 7),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                    color: _DashboardPageState._ink,
                    borderRadius: BorderRadius.circular(9)),
                child: Text(
                    snapshot.connectionState != ConnectionState.done
                        ? 'Đang tải Flash Sale...'
                        : snapshot.hasError
                            ? 'Không tải được phiên'
                            : session == null
                                ? 'Chưa có phiên'
                                : session.isLive
                                    ? 'Đang diễn ra'
                                    : 'Sắp mở',
                    style: const TextStyle(color: Colors.white, fontSize: 12)),
              ),
              const SizedBox(height: 12),
              if (session?.items.isNotEmpty == true)
                for (final item in session!.items.take(2))
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: _SaleItem(
                        title: '-${item.discount}%',
                        subtitle: item.title,
                        onTap: _open),
                  )
              else if (snapshot.connectionState == ConnectionState.done &&
                  !snapshot.hasError)
                const Text('Chưa có tour ưu đãi.',
                    style: TextStyle(color: _DashboardPageState._muted)),
            ],
          ),
        );
      },
    );
  }
}

class _SaleItem extends StatelessWidget {
  const _SaleItem({required this.title, required this.subtitle, this.onTap});

  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(12),
      child: ListTile(
        onTap: onTap,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        title: Text(subtitle),
        subtitle: Text(title,
            style: const TextStyle(
                color: Color(0xFF93460B), fontWeight: FontWeight.w800)),
        trailing: const Icon(Icons.chevron_right),
      ),
    );
  }
}

class _ChatButton extends StatelessWidget {
  const _ChatButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return FloatingActionButton(
      heroTag: 'dashboard-chat',
      tooltip: 'Trợ lý AI Sơn Trà',
      onPressed: onPressed,
      backgroundColor: _DashboardPageState._forest,
      foregroundColor: Colors.white,
      child: const Icon(Icons.smart_toy_outlined, size: 23),
    );
  }
}
