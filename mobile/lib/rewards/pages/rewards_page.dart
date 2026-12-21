import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../../dashboard/theme/user_eco_theme.dart';
import '../../profile/pages/profile_vouchers_page.dart';
import '../data/reward_repository.dart';

enum _RewardFilter { all, claimable, saved, locked }

class RewardsPage extends StatefulWidget {
  const RewardsPage({
    super.key,
    this.repository = const RewardRepository(),
    this.onTabChanged,
    this.onBack,
  });

  final RewardRepository repository;
  final ValueChanged<int>? onTabChanged;
  final VoidCallback? onBack;

  @override
  State<RewardsPage> createState() => _RewardsPageState();
}

class _RewardsPageState extends State<RewardsPage> {
  late Future<List<Map<String, dynamic>>> _rewards =
      widget.repository.getRewards();
  late Future<Map<String, dynamic>> _stats = widget.repository.getStats();
  final Set<int> _saving = {};
  _RewardFilter _filter = _RewardFilter.all;

  @override
  void initState() {
    super.initState();
    AuthSession.pointsRevision.addListener(_refreshPoints);
  }

  void _refreshPoints() {
    if (!mounted) return;
    setState(() {
      _stats = widget.repository.getStats();
      _rewards = widget.repository.getRewards();
    });
  }

  @override
  void dispose() {
    AuthSession.pointsRevision.removeListener(_refreshPoints);
    super.dispose();
  }

  Future<void> _reload() async {
    final nextStats = widget.repository.getStats();
    final nextRewards = widget.repository.getRewards();
    setState(() {
      _stats = nextStats;
      _rewards = nextRewards;
    });
    await Future.wait([
      nextStats.catchError((_) => <String, dynamic>{}),
      nextRewards.catchError((_) => <Map<String, dynamic>>[]),
    ]);
  }

  bool _isSaved(Map<String, dynamic> reward) =>
      reward['can_use'] == true && reward['can_claim'] != true;

  bool _isClaimable(Map<String, dynamic> reward) => reward['can_claim'] == true;

  List<Map<String, dynamic>> _applyFilter(List<Map<String, dynamic>> list) {
    switch (_filter) {
      case _RewardFilter.all:
        return list;
      case _RewardFilter.claimable:
        return list.where(_isClaimable).toList();
      case _RewardFilter.saved:
        return list.where(_isSaved).toList();
      case _RewardFilter.locked:
        return list
            .where((r) => !_isClaimable(r) && !_isSaved(r))
            .toList();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: EcoColors.background,
      body: Column(
        children: [
          EcoPageHeader(
            title: 'Đổi thưởng',
            subtitle: 'Quy đổi RE-Points thành voucher xanh',
            onBack: widget.onBack,
            actions: [
              IconButton(
                tooltip: 'Voucher của tôi',
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(
                      builder: (_) => const ProfileVouchersPage()),
                ),
                icon: const Icon(Icons.confirmation_number_outlined,
                    color: EcoColors.primary, size: 20),
                style: IconButton.styleFrom(
                  backgroundColor: EcoColors.mintSoft,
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
                onPressed: _reload,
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
              onRefresh: _reload,
              child: FutureBuilder<List<Map<String, dynamic>>>(
                future: _rewards,
                builder: (context, rewardsSnapshot) {
                  final rewards = rewardsSnapshot.data ?? const [];
                  final claimableCount = rewards.where(_isClaimable).length;
                  final savedCount = rewards.where(_isSaved).length;
                  final lockedCount =
                      rewards.length - claimableCount - savedCount;
                  final featured = rewards.cast<Map<String, dynamic>?>().firstWhere(
                        (r) => r != null && _isClaimable(r),
                        orElse: () =>
                            rewards.isNotEmpty ? rewards.first : null,
                      );
                  final filtered = _applyFilter(rewards);

                  return ListView(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
                    children: [
                      FutureBuilder<Map<String, dynamic>>(
                        future: _stats,
                        builder: (context, statsSnapshot) {
                          final points = statsSnapshot.data?['points'];
                          return _PointsWalletCard(
                            pointsLabel: points == null ? '--' : '$points',
                            claimableCount: claimableCount,
                            savedCount: savedCount,
                            onOpenWallet: () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => const ProfileVouchersPage(),
                              ),
                            ),
                          );
                        },
                      ),
                      const SizedBox(height: 18),
                      if (rewardsSnapshot.connectionState ==
                          ConnectionState.waiting) ...[
                        const EcoSkeletonBox(
                            height: 150, radius: EcoRadii.cardLarge),
                        const SizedBox(height: 14),
                        const EcoSkeletonBox(height: 132, radius: EcoRadii.card),
                      ] else if (rewardsSnapshot.hasError) ...[
                        EcoEmptyState(
                          icon: Icons.cloud_off_rounded,
                          title: 'Không tải được ưu đãi',
                          subtitle: rewardsSnapshot.error
                              .toString()
                              .replaceFirst('Exception: ', ''),
                          actionLabel: 'Thử lại',
                          onAction: _reload,
                        ),
                      ] else if (rewards.isEmpty) ...[
                        EcoEmptyState(
                          icon: Icons.card_giftcard_outlined,
                          title: 'Hiện chưa có voucher đổi thưởng',
                          subtitle:
                              'Hoàn thành nhiệm vụ xanh hoặc tham gia cung đường Sơn Trà để tích điểm cho đợt ưu đãi tiếp theo.',
                          actionLabel: 'Làm nhiệm vụ xanh',
                          onAction: widget.onTabChanged != null
                              ? () => widget.onTabChanged!(2)
                              : _reload,
                        ),
                      ] else ...[
                        if (featured != null &&
                            _filter == _RewardFilter.all) ...[
                          const EcoSectionHeader(title: 'Voucher nổi bật'),
                          const SizedBox(height: 10),
                          _RewardOfferCard(
                            reward: featured,
                            featured: true,
                            saving: _saving.contains(featured['id']),
                            onAction: () => _handlePrimaryAction(featured),
                            onTap: () => _showRewardDetails(featured),
                          ),
                          const SizedBox(height: 18),
                        ],
                        const EcoSectionHeader(title: 'Danh mục ưu đãi'),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            _RewardFilterChip(
                              label: 'Tất cả (${rewards.length})',
                              selected: _filter == _RewardFilter.all,
                              onTap: () =>
                                  setState(() => _filter = _RewardFilter.all),
                            ),
                            _RewardFilterChip(
                              label: 'Có thể đổi ($claimableCount)',
                              selected: _filter == _RewardFilter.claimable,
                              onTap: () => setState(
                                  () => _filter = _RewardFilter.claimable),
                            ),
                            _RewardFilterChip(
                              label: 'Đã lưu ($savedCount)',
                              selected: _filter == _RewardFilter.saved,
                              onTap: () =>
                                  setState(() => _filter = _RewardFilter.saved),
                            ),
                            _RewardFilterChip(
                              label: 'Chưa đủ điểm ($lockedCount)',
                              selected: _filter == _RewardFilter.locked,
                              onTap: () => setState(
                                  () => _filter = _RewardFilter.locked),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        if (filtered.isEmpty)
                          EcoEmptyState(
                            icon: Icons.filter_alt_off_rounded,
                            title: 'Chưa có ưu đãi trong nhóm này',
                            subtitle:
                                'Chọn Tất cả để xem toàn bộ ưu đãi hiện có.',
                            actionLabel: 'Xem tất cả',
                            onAction: () =>
                                setState(() => _filter = _RewardFilter.all),
                          )
                        else
                          for (final reward in filtered) ...[
                            _RewardOfferCard(
                              reward: reward,
                              featured: false,
                              saving: _saving.contains(reward['id']),
                              onAction: () => _handlePrimaryAction(reward),
                              onTap: () => _showRewardDetails(reward),
                            ),
                            const SizedBox(height: 12),
                          ],
                      ],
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

  void _handlePrimaryAction(Map<String, dynamic> reward) {
    final id = reward['id'];
    if (_isClaimable(reward) && id is int && !_saving.contains(id)) {
      _saveReward(id);
      return;
    }
    if (_isSaved(reward)) {
      Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => const ProfileVouchersPage()),
      );
      return;
    }
    _showRewardDetails(reward);
  }

  Future<void> _saveReward(int id) async {
    setState(() => _saving.add(id));
    try {
      await widget.repository.redeemReward(id);
      if (!mounted) return;
      await _reload();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã lưu voucher vào ví!')),
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(error.toString().replaceFirst('Exception: ', '')),
        ),
      );
    } finally {
      if (mounted) setState(() => _saving.remove(id));
    }
  }

  Future<void> _showRewardDetails(Map<String, dynamic> reward) async {
    final title = '${reward['title'] ?? 'Phần thưởng'}';
    final id = reward['id'];
    final reason = '${reward['eligibility_reason'] ?? ''}'.trim();
    final points = '${reward['points_required'] ?? 0} RE-Points';

    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(EcoRadii.cardLarge)),
        title: Text(
          title,
          style: const TextStyle(
              color: EcoColors.text, fontWeight: FontWeight.w700),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            EcoStatusBadge(
              label: points,
              backgroundColor: EcoColors.mint,
              textColor: EcoColors.primary,
            ),
            if (reason.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                reason,
                style: const TextStyle(
                    color: EcoColors.secondaryText, fontSize: 13.5, height: 1.4),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Đóng'),
          ),
          if (_isClaimable(reward) && id is int)
            FilledButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();
                _saveReward(id);
              },
              style: FilledButton.styleFrom(
                backgroundColor: EcoColors.primary,
                foregroundColor: Colors.white,
              ),
              child: const Text('Đổi ưu đãi'),
            ),
        ],
      ),
    );
  }
}

class _PointsWalletCard extends StatelessWidget {
  const _PointsWalletCard({
    required this.pointsLabel,
    required this.claimableCount,
    required this.savedCount,
    required this.onOpenWallet,
  });

  final String pointsLabel;
  final int claimableCount;
  final int savedCount;
  final VoidCallback onOpenWallet;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [EcoColors.primary, EcoColors.primaryDark],
        ),
        borderRadius: BorderRadius.circular(EcoRadii.cardLarge),
        boxShadow: EcoShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: const Icon(Icons.stars_rounded,
                    color: EcoColors.mint, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Tổng RE-Points của bạn',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.85),
                        fontSize: 12.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '$pointsLabel RE-Points',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 23,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _WalletMiniBadge(label: '$claimableCount có thể đổi'),
              _WalletMiniBadge(label: '$savedCount đã lưu'),
              TextButton.icon(
                onPressed: onOpenWallet,
                icon: const Icon(Icons.confirmation_number_outlined,
                    size: 16, color: EcoColors.primary),
                label: const Text(
                  'Voucher của tôi',
                  style: TextStyle(
                    color: EcoColors.primary,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                style: TextButton.styleFrom(
                  backgroundColor: EcoColors.surface,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  minimumSize: const Size(0, 32),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _WalletMiniBadge extends StatelessWidget {
  const _WalletMiniBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _RewardOfferCard extends StatelessWidget {
  const _RewardOfferCard({
    required this.reward,
    required this.featured,
    required this.saving,
    required this.onAction,
    required this.onTap,
  });

  final Map<String, dynamic> reward;
  final bool featured;
  final bool saving;
  final VoidCallback onAction;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final title = '${reward['title'] ?? 'Phần thưởng'}';
    final points = (num.tryParse('${reward['points_required']}') ?? 0).toInt();
    final reason = '${reward['eligibility_reason'] ?? ''}'.trim();
    final canClaim = reward['can_claim'] == true;
    final canUse = reward['can_use'] == true;

    final (statusLabel, statusBg, statusFg) = canClaim
        ? ('Có thể đổi', EcoColors.mint, EcoColors.primary)
        : canUse
            ? ('Đã lưu', EcoColors.infoSoft, EcoColors.info)
            : ('Chưa đủ điểm', EcoColors.warningSoft, EcoColors.warning);

    return EcoCard(
      onTap: onTap,
      color: featured ? EcoColors.mintSoft : EcoColors.surface,
      borderColor: featured
          ? EcoColors.primary.withValues(alpha: 0.3)
          : EcoColors.border,
      padding: const EdgeInsets.all(15),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: canClaim ? EcoColors.primary : EcoColors.mint,
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(
                  points == 0
                      ? Icons.local_offer_rounded
                      : Icons.card_giftcard_rounded,
                  color: canClaim ? Colors.white : EcoColors.primary,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: EcoColors.text,
                        fontSize: 15.5,
                        fontWeight: FontWeight.w700,
                        height: 1.3,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        EcoStatusBadge(
                          label: statusLabel,
                          backgroundColor: statusBg,
                          textColor: statusFg,
                        ),
                        EcoStatusBadge(
                          label:
                              points == 0 ? 'Miễn phí' : '$points RE-Points',
                          backgroundColor: EcoColors.background,
                          textColor: EcoColors.text,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (reason.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              reason,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: EcoColors.secondaryText,
                fontSize: 12.5,
                height: 1.4,
              ),
            ),
          ],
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
                  onPressed: onTap,
                  style: TextButton.styleFrom(
                    foregroundColor: EcoColors.secondaryText,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: const Text('Chi tiết'),
                ),
                if (canClaim)
                  FilledButton(
                    onPressed: saving ? null : onAction,
                    style: FilledButton.styleFrom(
                      backgroundColor: EcoColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(EcoRadii.button),
                      ),
                    ),
                    child: Text(
                      saving
                          ? 'Đang lưu...'
                          : (points == 0 ? 'Nhận ngay' : 'Đổi ưu đãi'),
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  )
                else if (canUse)
                  OutlinedButton(
                    onPressed: onAction,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: EcoColors.primary,
                      side: const BorderSide(color: EcoColors.primary),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(EcoRadii.button),
                      ),
                    ),
                    child: const Text(
                      'Xem trong ví',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                  )
                else
                  OutlinedButton(
                    onPressed: onTap,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: EcoColors.secondaryText,
                      side: const BorderSide(color: EcoColors.border),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(EcoRadii.button),
                      ),
                    ),
                    child: const Text('Chưa đủ điểm'),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RewardFilterChip extends StatelessWidget {
  const _RewardFilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onTap(),
      showCheckmark: false,
      visualDensity: VisualDensity.compact,
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
      backgroundColor: EcoColors.surface,
      selectedColor: EcoColors.primary,
      side: BorderSide(
        color: selected ? EcoColors.primary : EcoColors.border,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(EcoRadii.chip),
      ),
      labelStyle: TextStyle(
        color: selected ? Colors.white : EcoColors.text,
        fontSize: 12,
        fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
      ),
    );
  }
}
