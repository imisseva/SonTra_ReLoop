import 'package:flutter/material.dart';

import '../../community/pages/community_page.dart';
import '../../dashboard/theme/user_eco_theme.dart';
import '../../rewards/data/reward_repository.dart';
import '../data/mission_repository.dart';
import '../domain/entities/mission.dart';
import '../domain/usecases/get_missions_use_case.dart';
import 'mission_verify_page.dart';

enum _MissionFilter { all, fresh, inProgress, completed }

class MissionListPage extends StatefulWidget {
  const MissionListPage({
    super.key,
    this.repository,
    this.rewardRepository,
    this.onTabChanged,
    this.onBack,
  });

  final MissionRepositoryImpl? repository;
  final RewardRepository? rewardRepository;
  final ValueChanged<int>? onTabChanged;
  final VoidCallback? onBack;

  @override
  State<MissionListPage> createState() => _MissionListPageState();
}

class _MissionListPageState extends State<MissionListPage> {
  late final MissionRepositoryImpl _repo =
      widget.repository ?? const MissionRepositoryImpl();
  late final GetMissionsUseCase _getMissions = GetMissionsUseCase(_repo);
  late final RewardRepository _rewardRepo =
      widget.rewardRepository ?? const RewardRepository();

  late Future<List<Mission>> _future = _getMissions();
  int? _userPoints;
  _MissionFilter _filter = _MissionFilter.all;

  @override
  void initState() {
    super.initState();
    _loadPoints();
  }

  Future<void> _loadPoints() async {
    try {
      final stats = await _rewardRepo.getStats();
      if (!mounted) return;
      setState(() {
        _userPoints = (stats['points'] as num?)?.toInt();
      });
    } catch (_) {}
  }

  Future<void> _load() async {
    final next = _getMissions();
    setState(() {
      _future = next;
    });
    await Future.wait([
      next.catchError((_) => <Mission>[]),
      _loadPoints(),
    ]);
  }

  bool _isInProgress(Mission mission) =>
      !mission.isCompleted && mission.progress > 0;

  bool _isFresh(Mission mission) => !mission.isCompleted && !_isInProgress(mission);

  List<Mission> _applyFilter(List<Mission> missions) {
    switch (_filter) {
      case _MissionFilter.all:
        return missions;
      case _MissionFilter.fresh:
        return missions.where(_isFresh).toList();
      case _MissionFilter.inProgress:
        return missions.where(_isInProgress).toList();
      case _MissionFilter.completed:
        return missions.where((m) => m.isCompleted).toList();
    }
  }

  Future<void> _openVerify(Mission mission) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => MissionVerifyPage(mission: mission),
      ),
    );
    _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: EcoColors.background,
      body: Column(
        children: [
          EcoPageHeader(
            title: 'Nhiệm vụ xanh',
            subtitle: 'Hành động bảo vệ Sơn Trà',
            onBack: widget.onBack,
            actions: [
              IconButton(
                tooltip: 'Cộng đồng',
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const CommunityPage()),
                ),
                icon: const Icon(Icons.public_rounded,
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
                onPressed: _load,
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
              onRefresh: _load,
              child: FutureBuilder<List<Mission>>(
                future: _future,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return ListView(
                      padding: const EdgeInsets.all(16),
                      children: const [
                        EcoSkeletonBox(height: 128, radius: EcoRadii.cardLarge),
                        SizedBox(height: 14),
                        EcoSkeletonBox(height: 168, radius: EcoRadii.card),
                        SizedBox(height: 14),
                        EcoSkeletonBox(height: 132, radius: EcoRadii.card),
                      ],
                    );
                  }

                  if (snapshot.hasError) {
                    return ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        EcoEmptyState(
                          icon: Icons.cloud_off_rounded,
                          title: 'Không tải được nhiệm vụ xanh',
                          subtitle:
                              snapshot.error.toString().replaceFirst('Exception: ', ''),
                          actionLabel: 'Thử lại',
                          onAction: _load,
                        ),
                      ],
                    );
                  }

                  final missions = snapshot.data ?? const [];
                  if (missions.isEmpty) {
                    return ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        _MissionSummaryCard(
                          completedCount: 0,
                          totalCount: 0,
                          earnedPoints: _userPoints ?? 0,
                          hasWalletPoints: _userPoints != null,
                        ),
                        const SizedBox(height: 16),
                        EcoEmptyState(
                          icon: Icons.eco_outlined,
                          title: 'Chưa có nhiệm vụ xanh nào',
                          subtitle:
                              'Các thử thách bảo vệ rừng Sơn Trà sẽ xuất hiện tại đây khi mở đợt mới.',
                          actionLabel: 'Tải lại',
                          onAction: _load,
                        ),
                      ],
                    );
                  }

                  final completedCount =
                      missions.where((m) => m.isCompleted).length;
                  final missionPoints = missions
                      .where((m) => m.isCompleted)
                      .fold<int>(0, (sum, m) => sum + m.points);
                  final featured = missions.cast<Mission?>().firstWhere(
                        (m) => m != null && !m.isCompleted,
                        orElse: () => null,
                      );
                  final filtered = _applyFilter(missions);
                  final remaining = filtered
                      .where((m) =>
                          _filter != _MissionFilter.all ||
                          featured == null ||
                          m.id != featured.id)
                      .toList();

                  return ListView(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
                    children: [
                      _MissionSummaryCard(
                        completedCount: completedCount,
                        totalCount: missions.length,
                        earnedPoints: _userPoints ?? missionPoints,
                        hasWalletPoints: _userPoints != null,
                      ),
                      if (featured != null &&
                          _filter == _MissionFilter.all) ...[
                        const SizedBox(height: 18),
                        const EcoSectionHeader(title: 'Nhiệm vụ nổi bật'),
                        const SizedBox(height: 10),
                        _FeaturedMissionCard(
                          mission: featured,
                          inProgress: _isInProgress(featured),
                          onTap: () => _openVerify(featured),
                        ),
                      ],
                      const SizedBox(height: 18),
                      const EcoSectionHeader(title: 'Danh sách nhiệm vụ'),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          _FilterChip(
                            label: 'Tất cả (${missions.length})',
                            selected: _filter == _MissionFilter.all,
                            onSelected: () =>
                                setState(() => _filter = _MissionFilter.all),
                          ),
                          _FilterChip(
                            label:
                                'Mới (${missions.where(_isFresh).length})',
                            selected: _filter == _MissionFilter.fresh,
                            onSelected: () =>
                                setState(() => _filter = _MissionFilter.fresh),
                          ),
                          _FilterChip(
                            label:
                                'Đang thực hiện (${missions.where(_isInProgress).length})',
                            selected: _filter == _MissionFilter.inProgress,
                            onSelected: () => setState(
                                () => _filter = _MissionFilter.inProgress),
                          ),
                          _FilterChip(
                            label: 'Hoàn thành ($completedCount)',
                            selected: _filter == _MissionFilter.completed,
                            onSelected: () => setState(
                                () => _filter = _MissionFilter.completed),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      if (remaining.isEmpty && _filter != _MissionFilter.all)
                        EcoEmptyState(
                          icon: Icons.filter_alt_off_rounded,
                          title: 'Chưa có nhiệm vụ trong mục này',
                          subtitle:
                              'Chuyển sang bộ lọc Tất cả để xem các nhiệm vụ khác.',
                          actionLabel: 'Xem tất cả',
                          onAction: () =>
                              setState(() => _filter = _MissionFilter.all),
                        )
                      else
                        for (final mission in remaining) ...[
                          _MissionCard(
                            mission: mission,
                            inProgress: _isInProgress(mission),
                            onTap: mission.isCompleted
                                ? null
                                : () => _openVerify(mission),
                          ),
                          const SizedBox(height: 12),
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
}

class _MissionSummaryCard extends StatelessWidget {
  const _MissionSummaryCard({
    required this.completedCount,
    required this.totalCount,
    required this.earnedPoints,
    required this.hasWalletPoints,
  });

  final int completedCount;
  final int totalCount;
  final int earnedPoints;
  final bool hasWalletPoints;

  @override
  Widget build(BuildContext context) {
    final ratio = totalCount > 0 ? (completedCount / totalCount).clamp(0.0, 1.0) : 0.0;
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
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: const Icon(Icons.eco_rounded,
                    color: EcoColors.mint, size: 22),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      hasWalletPoints ? 'Tổng điểm xanh hiện có' : 'Điểm thưởng nhiệm vụ',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.85),
                        fontSize: 12.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '$earnedPoints RE-Points',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  '$completedCount/$totalCount xong',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(99),
            child: LinearProgressIndicator(
              value: ratio,
              minHeight: 8,
              backgroundColor: Colors.white.withValues(alpha: 0.2),
              valueColor: const AlwaysStoppedAnimation<Color>(EcoColors.mint),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            totalCount == 0
                ? 'Sẵn sàng cho các hoạt động bảo vệ bán đảo Sơn Trà.'
                : 'Bạn đã hoàn thành ${(ratio * 100).round()}% nhiệm vụ hiện có.',
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.88),
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }
}

class _FeaturedMissionCard extends StatelessWidget {
  const _FeaturedMissionCard({
    required this.mission,
    required this.inProgress,
    required this.onTap,
  });

  final Mission mission;
  final bool inProgress;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return EcoCard(
      onTap: onTap,
      color: EcoColors.mintSoft,
      borderColor: EcoColors.primary.withValues(alpha: 0.28),
      radius: EcoRadii.cardLarge,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: EcoColors.primary,
                  borderRadius: BorderRadius.circular(13),
                ),
                child: const Icon(Icons.bolt_rounded,
                    color: Colors.white, size: 22),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    EcoStatusBadge(
                      label: inProgress ? 'Đang thực hiện' : 'Nhiệm vụ mới',
                      backgroundColor: EcoColors.surface,
                      textColor: EcoColors.primary,
                    ),
                    EcoStatusBadge(
                      label: '+${mission.points} RE-Points',
                      backgroundColor: EcoColors.primary,
                      textColor: Colors.white,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            mission.title,
            style: const TextStyle(
              color: EcoColors.text,
              fontSize: 16.5,
              fontWeight: FontWeight.w700,
              height: 1.3,
            ),
          ),
          if (mission.description.isNotEmpty) ...[
            const SizedBox(height: 5),
            Text(
              mission.description,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: EcoColors.secondaryText,
                fontSize: 13,
                height: 1.4,
              ),
            ),
          ],
          if (inProgress) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(
                      value: (mission.progress / 100).clamp(0.0, 1.0),
                      minHeight: 7,
                      backgroundColor: EcoColors.surface,
                      valueColor: const AlwaysStoppedAnimation<Color>(
                          EcoColors.primary),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '${mission.progress}%',
                  style: const TextStyle(
                    color: EcoColors.primary,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: onTap,
              icon: const Icon(Icons.camera_alt_outlined, size: 18),
              label: const Text(
                'Thực hiện nhiệm vụ',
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
    );
  }
}

class _MissionCard extends StatelessWidget {
  const _MissionCard({
    required this.mission,
    required this.inProgress,
    required this.onTap,
  });

  final Mission mission;
  final bool inProgress;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final completed = mission.isCompleted;
    final badge = completed
        ? ('Hoàn thành', EcoColors.mint, EcoColors.primary)
        : inProgress
            ? ('Đang thực hiện', EcoColors.infoSoft, EcoColors.info)
            : ('Mới', EcoColors.warningSoft, EcoColors.warning);

    return EcoCard(
      onTap: onTap,
      padding: const EdgeInsets.all(15),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: completed ? EcoColors.mint : EcoColors.mintSoft,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  completed
                      ? Icons.check_circle_rounded
                      : Icons.forest_rounded,
                  color: EcoColors.primary,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      mission.title,
                      style: const TextStyle(
                        color: EcoColors.text,
                        fontSize: 15,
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
                          label: badge.$1,
                          backgroundColor: badge.$2,
                          textColor: badge.$3,
                        ),
                        EcoStatusBadge(
                          label: '+${mission.points} RE-Points',
                          backgroundColor: EcoColors.mintSoft,
                          textColor: EcoColors.primary,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (mission.description.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              mission.description,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: EcoColors.secondaryText,
                fontSize: 13,
                height: 1.4,
              ),
            ),
          ],
          if (inProgress) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(
                      value: (mission.progress / 100).clamp(0.0, 1.0),
                      minHeight: 6,
                      backgroundColor: EcoColors.border,
                      valueColor: const AlwaysStoppedAnimation<Color>(
                          EcoColors.primary),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '${mission.progress}%',
                  style: const TextStyle(
                    color: EcoColors.secondaryText,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Text(
                  mission.tag,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: EcoColors.secondaryText,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              completed
                  ? const EcoStatusBadge(
                      label: 'Đã xong',
                      icon: Icons.check_rounded,
                      backgroundColor: EcoColors.mint,
                      textColor: EcoColors.primary,
                    )
                  : FilledButton(
                      onPressed: onTap,
                      style: FilledButton.styleFrom(
                        backgroundColor: EcoColors.primary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 9),
                        shape: RoundedRectangleBorder(
                          borderRadius:
                              BorderRadius.circular(EcoRadii.button),
                        ),
                      ),
                      child: const Text(
                        'Nhiệm vụ này',
                        style: TextStyle(
                            fontSize: 12.5, fontWeight: FontWeight.w700),
                      ),
                    ),
            ],
          ),
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onSelected,
  });

  final String label;
  final bool selected;
  final VoidCallback onSelected;

  @override
  Widget build(BuildContext context) {
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onSelected(),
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
