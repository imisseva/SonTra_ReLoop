import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../../auth/pages/login.dart';
import '../../dashboard/theme/user_eco_theme.dart';
import '../../health/pages/health_page.dart';
import '../../rewards/data/reward_repository.dart';
import '../data/profile_repository.dart';
import '../widgets/profile_avatar.dart';
import 'profile_history_page.dart';
import 'profile_phone_dialog.dart';
import 'profile_vouchers_page.dart';
import 'settings_page.dart';

class ProfilePage extends StatefulWidget {
  const ProfilePage({
    super.key,
    this.userName = 'Bạn',
    this.onTabChanged,
    this.onLogout,
    this.onBack,
    this.repository = const ProfileRepository(),
    this.rewardRepository = const RewardRepository(),
  });

  final String userName;
  final ValueChanged<int>? onTabChanged;
  final VoidCallback? onLogout;
  final VoidCallback? onBack;
  final ProfileRepository repository;
  final RewardRepository rewardRepository;

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  late Future<Map<String, dynamic>> _stats = _loadStats();
  String? _phone = AuthSession.userPhone;

  Future<Map<String, dynamic>> _loadStats() async {
    if (AuthSession.accessToken == null || AuthSession.accessToken!.isEmpty) {
      return const {};
    }
    try {
      return await widget.rewardRepository.getStats();
    } catch (_) {
      return const {};
    }
  }

  @override
  void initState() {
    super.initState();
    AuthSession.pointsRevision.addListener(_refreshPoints);
  }

  void _refreshPoints() {
    if (mounted) setState(() => _stats = _loadStats());
  }

  @override
  void dispose() {
    AuthSession.pointsRevision.removeListener(_refreshPoints);
    super.dispose();
  }

  Future<void> _reviewPhone() async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => ProfilePhoneDialog(repository: widget.repository),
    );
    if (saved == true && mounted) {
      setState(() => _phone = AuthSession.userPhone);
    }
  }

  Future<void> _handleLogout() async {
    if (widget.onLogout != null) {
      widget.onLogout!();
      return;
    }
    try {
      await AuthSession.signOut();
    } catch (_) {
      // The in-memory session is already cleared.
    }
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginPage(restoreSession: false)),
      (_) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final displayName = AuthSession.userName ?? widget.userName;
    final phoneText = (_phone ?? AuthSession.userPhone ?? '').trim();
    final emailText = (AuthSession.userEmail ?? '').trim();

    return Scaffold(
      backgroundColor: EcoColors.background,
      body: Column(
        children: [
          EcoPageHeader(
            title: 'Hồ sơ cá nhân',
            subtitle: 'Thành tích & tiện ích tài khoản',
            onBack: widget.onBack,
            actions: [
              IconButton(
                tooltip: 'Cài đặt',
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const SettingsPage()),
                ),
                icon: const Icon(Icons.settings_outlined,
                    color: EcoColors.text, size: 20),
                style: IconButton.styleFrom(
                  backgroundColor: EcoColors.background,
                  minimumSize: const Size(38, 38),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: const BorderSide(color: EcoColors.border),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              IconButton(
                tooltip: 'Làm mới',
                onPressed: _refreshPoints,
                icon: const Icon(Icons.refresh_rounded,
                    color: EcoColors.text, size: 20),
                style: IconButton.styleFrom(
                  backgroundColor: EcoColors.background,
                  minimumSize: const Size(38, 38),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: const BorderSide(color: EcoColors.border),
                  ),
                ),
              ),
            ],
          ),
          Expanded(
            child: RefreshIndicator(
              color: EcoColors.primary,
              onRefresh: () async {
                final f = _loadStats();
                setState(() => _stats = f);
                await f;
              },
              child: FutureBuilder<Map<String, dynamic>>(
                future: _stats,
                builder: (context, snapshot) {
                  final stats = snapshot.data ?? const {};
                  final rank = '${stats['rank'] ?? ''}'.trim();
                  final totalKm = stats['total_km'] ?? 0;
                  final totalTrash = stats['total_trash_kg'] ?? 0;
                  final points = stats['points'] ?? 0;

                  return ListView(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
                    children: [
                      EcoCard(
                        radius: EcoRadii.cardLarge,
                        padding: const EdgeInsets.all(18),
                        child: Row(
                          children: [
                            const ProfileAvatar(),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    displayName,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: EcoColors.text,
                                      fontSize: 18.5,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  if (emailText.isNotEmpty) ...[
                                    const SizedBox(height: 2),
                                    Text(
                                      emailText,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: EcoColors.secondaryText,
                                        fontSize: 12.5,
                                      ),
                                    ),
                                  ],
                                  const SizedBox(height: 8),
                                  EcoStatusBadge(
                                    label: rank.isNotEmpty
                                        ? rank
                                        : 'Thành viên Sơn Trà',
                                    icon: Icons.eco_rounded,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      IntrinsicHeight(
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Expanded(
                              child: _ProfileMetricTile(
                                icon: Icons.hiking_rounded,
                                value: '$totalKm km',
                                label: 'Số km trekking',
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _ProfileMetricTile(
                                icon: Icons.recycling_rounded,
                                value: '$totalTrash kg',
                                label: 'Rác thu gom',
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _ProfileMetricTile(
                                icon: Icons.stars_rounded,
                                value: '$points',
                                label: 'RE-Points',
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      const EcoSectionHeader(title: 'Thông tin tài khoản'),
                      const SizedBox(height: 10),
                      EcoCard(
                        onTap: _reviewPhone,
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: EcoColors.mintSoft,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(Icons.phone_outlined,
                                  color: EcoColors.primary, size: 20),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'Xem và xác minh số điện thoại',
                                    style: TextStyle(
                                      color: EcoColors.text,
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    phoneText.isEmpty
                                        ? 'Chưa cập nhật số liên hệ'
                                        : phoneText,
                                    style: const TextStyle(
                                      color: EcoColors.secondaryText,
                                      fontSize: 12.5,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(Icons.chevron_right_rounded,
                                color: EcoColors.secondaryText),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      const EcoSectionHeader(title: 'Bộ sưu tập huy hiệu'),
                      const SizedBox(height: 10),
                      EcoCard(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            const Expanded(
                              child: _EcoBadgeTile(
                                icon: Icons.eco_outlined,
                                label: 'Người bảo vệ\nVoọc',
                                unlocked: true,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _EcoBadgeTile(
                                icon: Icons.delete_sweep_outlined,
                                label: 'Chiến binh\nRác sạch',
                                unlocked:
                                    (num.tryParse('$totalTrash') ?? 0) > 0,
                              ),
                            ),
                            const SizedBox(width: 10),
                            const Expanded(
                              child: _EcoBadgeTile(
                                icon: Icons.lock_outline_rounded,
                                label: 'Chưa mở khóa',
                                unlocked: false,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      const EcoSectionHeader(title: 'Hành trình & Ưu đãi'),
                      const SizedBox(height: 10),
                      EcoCard(
                        padding: EdgeInsets.zero,
                        child: Column(
                          children: [
                            _ProfileMenuTile(
                              icon: Icons.favorite_outline_rounded,
                              title: 'Sức khỏe & Nhịp tim',
                              subtitle: 'Theo dõi chỉ số khi trekking',
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) => const HealthPage()),
                              ),
                            ),
                            const Divider(height: 1, color: EcoColors.border),
                            _ProfileMenuTile(
                              icon: Icons.history_rounded,
                              title: 'Lịch sử chuyến đi',
                              subtitle: 'Các cung đường đã tham gia',
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) => const ProfileHistoryPage()),
                              ),
                            ),
                            const Divider(height: 1, color: EcoColors.border),
                            _ProfileMenuTile(
                              icon: Icons.receipt_long_rounded,
                              title: 'Lịch sử thanh toán',
                              subtitle: 'Hóa đơn & giao dịch tour',
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => const ProfileHistoryPage(
                                      paymentHistory: true),
                                ),
                              ),
                            ),
                            const Divider(height: 1, color: EcoColors.border),
                            _ProfileMenuTile(
                              icon: Icons.confirmation_number_outlined,
                              title: 'Voucher của tôi',
                              subtitle: 'Ưu đãi đã lưu và đã đổi',
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => const ProfileVouchersPage(),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      const EcoSectionHeader(title: 'Tài khoản'),
                      const SizedBox(height: 10),
                      EcoCard(
                        padding: EdgeInsets.zero,
                        child: Column(
                          children: [
                            _ProfileMenuTile(
                              icon: Icons.settings_outlined,
                              title: 'Cài đặt',
                              subtitle: 'Tùy chỉnh ứng dụng & thông báo',
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) => const SettingsPage()),
                              ),
                            ),
                            const Divider(height: 1, color: EcoColors.border),
                            _ProfileMenuTile(
                              icon: Icons.logout_rounded,
                              title: 'Đăng xuất',
                              subtitle: 'Thoát khỏi phiên đăng nhập hiện tại',
                              destructive: true,
                              onTap: _handleLogout,
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileMetricTile extends StatelessWidget {
  const _ProfileMetricTile({
    required this.icon,
    required this.value,
    required this.label,
  });

  final IconData icon;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return EcoCard(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 14),
      shadow: EcoShadows.subtle,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: EcoColors.mintSoft,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: EcoColors.primary, size: 18),
          ),
          const SizedBox(height: 8),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: EcoColors.text,
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: EcoColors.secondaryText,
              fontSize: 11,
              height: 1.25,
            ),
          ),
        ],
      ),
    );
  }
}

class _EcoBadgeTile extends StatelessWidget {
  const _EcoBadgeTile({
    required this.icon,
    required this.label,
    required this.unlocked,
  });

  final IconData icon;
  final String label;
  final bool unlocked;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 52,
          height: 52,
          decoration: BoxDecoration(
            color: unlocked ? EcoColors.mint : EcoColors.background,
            shape: BoxShape.circle,
            border: Border.all(
              color: unlocked
                  ? EcoColors.primary.withValues(alpha: 0.35)
                  : EcoColors.border,
            ),
          ),
          child: Icon(
            icon,
            color: unlocked ? EcoColors.primary : EcoColors.secondaryText,
            size: 24,
          ),
        ),
        const SizedBox(height: 7),
        Text(
          label,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: unlocked ? EcoColors.text : EcoColors.secondaryText,
            fontSize: 11.5,
            fontWeight: unlocked ? FontWeight.w700 : FontWeight.w500,
            height: 1.25,
          ),
        ),
      ],
    );
  }
}

class _ProfileMenuTile extends StatelessWidget {
  const _ProfileMenuTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.destructive = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final fg = destructive ? EcoColors.danger : EcoColors.text;
    final iconBg = destructive ? EcoColors.dangerSoft : EcoColors.mintSoft;
    final iconColor = destructive ? EcoColors.danger : EcoColors.primary;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: iconBg,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(icon, color: iconColor, size: 19),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      color: fg,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      color: EcoColors.secondaryText,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right_rounded,
              color: destructive ? EcoColors.danger : EcoColors.secondaryText,
              size: 20,
            ),
          ],
        ),
      ),
    );
  }
}
