import 'package:flutter/material.dart';

import '../../booking/widgets/cart_icon_button.dart';
import '../../community/pages/community_page.dart';
import '../../tours/data/tour_repository.dart';
import '../../tours/domain/entities/tour.dart';
import '../../tours/domain/repositories/tour_repository.dart';
import '../../tours/domain/usecases/get_safe_tours_use_case.dart';
import '../../tours/pages/tour_detail_page.dart';
import '../../tours/pages/tour_vendor_link.dart';
import '../../tours/widgets/tour_cover.dart';
import '../theme/user_eco_theme.dart';

class SafeTrekkingPage extends StatefulWidget {
  const SafeTrekkingPage(
      {super.key, TourRepository? repository, this.onBack, this.onTrips})
      : repository = repository ?? const TourRepositoryImpl();

  final TourRepository repository;
  final VoidCallback? onBack;
  final VoidCallback? onTrips;

  @override
  State<SafeTrekkingPage> createState() => _SafeTrekkingPageState();
}

class _SafeTrekkingPageState extends State<SafeTrekkingPage> {
  final _searchController = TextEditingController();
  late final _getSafeTours = GetSafeToursUseCase(widget.repository);

  List<Tour> _tours = [];
  String _difficulty = 'all';
  String _tourType = 'all';
  String _searchQuery = '';
  bool _showFilters = true;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final tours = await _getSafeTours();
      if (!mounted) return;
      setState(() {
        _tours = tours;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString().replaceFirst('Exception: ', '');
        _loading = false;
      });
    }
  }

  List<Tour> get _filtered => _tours.where((tour) {
        final matchLevel =
            _difficulty == 'all' || tour.difficulty == _difficulty;
        final matchType = _tourType == 'all' || tour.tourType == _tourType;
        final q = _searchQuery.trim().toLowerCase();
        final matchText = q.isEmpty ||
            tour.title.toLowerCase().contains(q) ||
            tour.description.toLowerCase().contains(q) ||
            tour.difficultyLabel.toLowerCase().contains(q);
        return matchLevel && matchType && matchText;
      }).toList();

  void _resetFilters() {
    _searchController.clear();
    setState(() {
      _searchQuery = '';
      _difficulty = 'all';
      _tourType = 'all';
    });
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filtered;
    final activeFilterCount =
        (_difficulty != 'all' ? 1 : 0) + (_tourType != 'all' ? 1 : 0);

    return Scaffold(
      backgroundColor: EcoColors.background,
      body: Column(
        children: [
          EcoPageHeader(
            title: 'Khám phá Sơn Trà',
            subtitle: 'Cung đường sinh thái',
            onBack: widget.onBack,
            actions: [
              IconButton(
                tooltip: 'Chia sẻ cộng đồng',
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const CommunityPage()),
                ),
                icon: const Icon(Icons.public_rounded,
                    color: EcoColors.text, size: 20),
                style: IconButton.styleFrom(
                  backgroundColor: EcoColors.background,
                  minimumSize: const Size(34, 34),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  padding: EdgeInsets.zero,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(11),
                    side: const BorderSide(color: EcoColors.border),
                  ),
                ),
              ),
              const SizedBox(width: 4),
              if (widget.onTrips != null) ...[
                IconButton(
                  tooltip: 'Đoàn của tôi',
                  onPressed: widget.onTrips,
                  icon: const Icon(Icons.groups_rounded,
                      color: EcoColors.primary, size: 19),
                  style: IconButton.styleFrom(
                    backgroundColor: EcoColors.mintSoft,
                    minimumSize: const Size(34, 34),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    padding: EdgeInsets.zero,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(11),
                      side: const BorderSide(color: EcoColors.border),
                    ),
                  ),
                ),
                const SizedBox(width: 4),
              ],
              const CartIconButton(compact: true),
              const SizedBox(width: 4),
              IconButton(
                tooltip: 'Tải lại',
                onPressed: _load,
                icon: const Icon(Icons.refresh_rounded,
                    color: EcoColors.text, size: 19),
                style: IconButton.styleFrom(
                  backgroundColor: EcoColors.background,
                  minimumSize: const Size(34, 34),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  padding: EdgeInsets.zero,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(11),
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
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
                children: [
                  _SearchAndFilterHeader(
                    controller: _searchController,
                    searchQuery: _searchQuery,
                    showFilters: _showFilters,
                    activeFilterCount: activeFilterCount,
                    onSearchChanged: (v) => setState(() => _searchQuery = v),
                    onClearSearch: () {
                      _searchController.clear();
                      setState(() => _searchQuery = '');
                    },
                    onToggleFilters: () =>
                        setState(() => _showFilters = !_showFilters),
                  ),
                  if (_showFilters) ...[
                    const SizedBox(height: 10),
                    _FilterCard(
                      difficulty: _difficulty,
                      tourType: _tourType,
                      onDifficultyChanged: (v) =>
                          setState(() => _difficulty = v),
                      onTourTypeChanged: (v) => setState(() => _tourType = v),
                      onReset: activeFilterCount > 0 ? _resetFilters : null,
                    ),
                  ],
                  const SizedBox(height: 14),
                  if (_loading) ...[
                    const EcoSkeletonBox(height: 260, radius: EcoRadii.card),
                    const SizedBox(height: 14),
                    const EcoSkeletonBox(height: 260, radius: EcoRadii.card),
                  ] else if (_error != null) ...[
                    EcoCard(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        children: [
                          Container(
                            width: 50,
                            height: 50,
                            decoration: BoxDecoration(
                              color: EcoColors.dangerSoft,
                              borderRadius: BorderRadius.circular(15),
                            ),
                            child: const Icon(Icons.error_outline_rounded,
                                color: EcoColors.danger, size: 26),
                          ),
                          const SizedBox(height: 12),
                          Text(
                            _error!,
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: EcoColors.text,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 14),
                          FilledButton.icon(
                            onPressed: _load,
                            icon: const Icon(Icons.refresh_rounded, size: 18),
                            label: const Text('Thử lại'),
                            style: FilledButton.styleFrom(
                              backgroundColor: EcoColors.primary,
                              foregroundColor: Colors.white,
                              shape: RoundedRectangleBorder(
                                borderRadius:
                                    BorderRadius.circular(EcoRadii.button),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ] else if (filtered.isEmpty) ...[
                    EcoEmptyState(
                      icon: Icons.route_outlined,
                      title: 'Chưa có cung đường phù hợp.',
                      subtitle:
                          'Thử thay đổi bộ lọc độ khó hoặc tìm kiếm theo tên tuyến khác.',
                      actionLabel: 'Xem mọi cung đường',
                      onAction: _resetFilters,
                    ),
                  ] else ...[
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Text(
                        '${filtered.length} cung đường phù hợp',
                        style: const TextStyle(
                          color: EcoColors.secondaryText,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    for (final tour in filtered) ...[
                      _TourCard(
                        tour: tour,
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => TourDetailPage(
                              tour: tour,
                              repository:
                                  widget.repository is TourRepositoryImpl
                                      ? widget.repository as TourRepositoryImpl
                                      : const TourRepositoryImpl(),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                    ],
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SearchAndFilterHeader extends StatelessWidget {
  const _SearchAndFilterHeader({
    required this.controller,
    required this.searchQuery,
    required this.showFilters,
    required this.activeFilterCount,
    required this.onSearchChanged,
    required this.onClearSearch,
    required this.onToggleFilters,
  });

  final TextEditingController controller;
  final String searchQuery;
  final bool showFilters;
  final int activeFilterCount;
  final ValueChanged<String> onSearchChanged;
  final VoidCallback onClearSearch;
  final VoidCallback onToggleFilters;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Container(
            decoration: BoxDecoration(
              color: EcoColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: EcoColors.border),
              boxShadow: EcoShadows.subtle,
            ),
            child: TextField(
              controller: controller,
              onChanged: onSearchChanged,
              style: const TextStyle(color: EcoColors.text, fontSize: 14),
              decoration: InputDecoration(
                hintText: 'Tìm cung đường, địa điểm...',
                hintStyle: const TextStyle(
                    color: EcoColors.secondaryText, fontSize: 13.5),
                prefixIcon: const Icon(Icons.search_rounded,
                    color: EcoColors.secondaryText, size: 20),
                suffixIcon: searchQuery.isNotEmpty
                    ? IconButton(
                        onPressed: onClearSearch,
                        icon: const Icon(Icons.close_rounded,
                            size: 18, color: EcoColors.secondaryText),
                      )
                    : null,
                border: InputBorder.none,
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        InkWell(
          onTap: onToggleFilters,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            height: 46,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: showFilters || activeFilterCount > 0
                  ? EcoColors.mint
                  : EcoColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: showFilters || activeFilterCount > 0
                    ? EcoColors.primary.withValues(alpha: 0.3)
                    : EcoColors.border,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.tune_rounded,
                  size: 19,
                  color: showFilters || activeFilterCount > 0
                      ? EcoColors.primary
                      : EcoColors.text,
                ),
                if (activeFilterCount > 0) ...[
                  const SizedBox(width: 5),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                    decoration: BoxDecoration(
                      color: EcoColors.primary,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      '$activeFilterCount',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _FilterCard extends StatelessWidget {
  const _FilterCard({
    required this.difficulty,
    required this.tourType,
    required this.onDifficultyChanged,
    required this.onTourTypeChanged,
    this.onReset,
  });

  final String difficulty;
  final String tourType;
  final ValueChanged<String> onDifficultyChanged;
  final ValueChanged<String> onTourTypeChanged;
  final VoidCallback? onReset;

  @override
  Widget build(BuildContext context) {
    return EcoCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      shadow: EcoShadows.subtle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Text(
                'Độ khó',
                style: TextStyle(
                  color: EcoColors.text,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const Spacer(),
              if (onReset != null)
                GestureDetector(
                  onTap: onReset,
                  child: const Text(
                    'Đặt lại',
                    style: TextStyle(
                      color: EcoColors.primary,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final option in const [
                ('all', 'Tất cả'),
                ('easy', 'Dễ'),
                ('moderate', 'Trung bình'),
                ('hard', 'Khó'),
                ('expert', 'Chuyên gia'),
              ])
                _EcoChoiceChip(
                  label: option.$2,
                  selected: difficulty == option.$1,
                  onSelected: (_) => onDifficultyChanged(option.$1),
                ),
            ],
          ),
          const SizedBox(height: 10),
          const Text(
            'Hình thức tham gia',
            style: TextStyle(
              color: EcoColors.text,
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final option in const [
                ('all', 'Tất cả'),
                ('individual', 'Cá nhân'),
                ('family', 'Gia đình'),
                ('corporate', 'Doanh nghiệp'),
              ])
                _EcoChoiceChip(
                  label: option.$2,
                  selected: tourType == option.$1,
                  onSelected: (_) => onTourTypeChanged(option.$1),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _EcoChoiceChip extends StatelessWidget {
  const _EcoChoiceChip({
    required this.label,
    required this.selected,
    required this.onSelected,
  });

  final String label;
  final bool selected;
  final ValueChanged<bool> onSelected;

  @override
  Widget build(BuildContext context) {
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: onSelected,
      showCheckmark: false,
      visualDensity: VisualDensity.compact,
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
      backgroundColor: EcoColors.background,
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

class _TourCard extends StatelessWidget {
  const _TourCard({required this.tour, required this.onTap});

  final Tour tour;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final badgeStyle = _difficultyColors(tour.difficulty);
    final durationLabel = tour.durationHours <= 0
        ? 'Linh hoạt'
        : '${tour.durationHours.toStringAsFixed(tour.durationHours % 1 == 0 ? 0 : 1)} giờ';
    final priceLabel = tour.priceFormatted.isNotEmpty
        ? tour.priceFormatted
        : (tour.price > 0 ? '${tour.price} đ' : 'Miễn phí');

    return EcoCard(
      onTap: onTap,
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
                TourCover(tour: tour, height: 176),
                Positioned(
                  top: 12,
                  left: 12,
                  right: 12,
                  child: Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      EcoStatusBadge(
                        label: tour.difficultyLabel,
                        backgroundColor: badgeStyle.$1,
                        textColor: badgeStyle.$2,
                      ),
                      EcoStatusBadge(
                        label: tour.tourTypeLabel,
                        backgroundColor:
                            EcoColors.surface.withValues(alpha: 0.92),
                        textColor: EcoColors.text,
                      ),
                    ],
                  ),
                ),
                Positioned(
                  bottom: 10,
                  right: 12,
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: EcoColors.primaryDark.withValues(alpha: 0.92),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      priceLabel,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w800,
                      ),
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
                  tour.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: EcoColors.text,
                    fontSize: 16.5,
                    fontWeight: FontWeight.w700,
                    height: 1.3,
                  ),
                ),
                if (tour.description.isNotEmpty) ...[
                  const SizedBox(height: 5),
                  Text(
                    tour.description,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: EcoColors.secondaryText,
                      fontSize: 13,
                      height: 1.4,
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                Wrap(
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    _SpecPill(
                        icon: Icons.straighten_rounded,
                        label: tour.distanceLabel),
                    _SpecPill(
                        icon: Icons.schedule_rounded, label: durationLabel),
                    if (tour.checkpoints.isNotEmpty)
                      _SpecPill(
                        icon: Icons.flag_outlined,
                        label: '${tour.checkpoints.length} điểm dừng',
                      ),
                  ],
                ),
                if ('${tour.vendor['name'] ?? ''}'.trim().isNotEmpty) ...[
                  const SizedBox(height: 6),
                  TourVendorLink(tour: tour),
                ] else
                  const SizedBox(height: 10),
                const SizedBox(height: 4),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: onTap,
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

  static (Color, Color) _difficultyColors(String difficulty) {
    switch (difficulty) {
      case 'easy':
        return (EcoColors.mint, EcoColors.primary);
      case 'hard':
      case 'expert':
        return (EcoColors.dangerSoft, EcoColors.danger);
      default:
        return (EcoColors.warningSoft, EcoColors.warning);
    }
  }
}

class _SpecPill extends StatelessWidget {
  const _SpecPill({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: EcoColors.background,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: EcoColors.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: EcoColors.primary),
          const SizedBox(width: 5),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: EcoColors.text,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
