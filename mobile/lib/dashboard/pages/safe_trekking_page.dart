import '../../tours/widgets/tour_cover.dart';
import 'package:flutter/material.dart';
import '../../tours/pages/tour_vendor_link.dart';

import '../../community/pages/community_page.dart';

import '../../tours/data/tour_repository.dart';
import '../../tours/domain/entities/tour.dart';
import '../../tours/domain/repositories/tour_repository.dart';
import '../../tours/domain/usecases/get_safe_tours_use_case.dart';
import '../../tours/pages/tour_detail_page.dart';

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
  static const _ink = Color(0xFF26332D);
  static const _forest = Color(0xFF4E7567);
  static const _muted = Color(0xFF54665D);
  static const _line = Color(0xFFE1E9E5);
  final _searchController = TextEditingController();
  String _difficulty = 'all';
  String _tourType = 'all';
  late Future<List<Tour>> _tours;

  bool get _hasFilters =>
      _difficulty != 'all' ||
      _tourType != 'all' ||
      _searchController.text.trim().isNotEmpty;

  void _clearFilters() {
    setState(() {
      _difficulty = 'all';
      _tourType = 'all';
      _searchController.clear();
    });
  }

  @override
  void initState() {
    super.initState();
    _tours = _loadTours();
  }

  Future<List<Tour>> _loadTours() => GetSafeToursUseCase(widget.repository)();

  Future<void> _reload() async {
    final request = _loadTours();
    setState(() {
      _tours = request;
    });
    try {
      await request;
    } catch (_) {
      // FutureBuilder displays the request error and offers retry.
    }
  }

  List<Tour> _filteredTours(List<Tour> tours) {
    final query = _searchController.text.trim().toLowerCase();
    return tours.where((tour) {
      final matchesDifficulty =
          _difficulty == 'all' || tour.difficulty == _difficulty;
      final matchesSearch = query.isEmpty ||
          tour.title.toLowerCase().contains(query) ||
          tour.description.toLowerCase().contains(query);
      return matchesDifficulty &&
          matchesSearch &&
          (_tourType == 'all' || tour.tourType == _tourType);
    }).toList();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAF8),
      appBar: AppBar(
        backgroundColor: const Color(0xFFF8FAF8),
        elevation: 0,
        centerTitle: true,
        title: const Text('Trekking An Toàn',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
                color: _ink, fontSize: 18, fontWeight: FontWeight.w800)),
        leading: widget.onBack != null || Navigator.canPop(context)
            ? IconButton(
                onPressed: widget.onBack ?? () => Navigator.maybePop(context),
                tooltip: 'Quay lại',
                icon: const Icon(Icons.arrow_back_ios_new_rounded,
                    color: _ink, size: 19),
              )
            : null,
        actions: [
          if (widget.onTrips != null)
            IconButton(
              tooltip: 'Đoàn của tôi',
              onPressed: widget.onTrips,
              icon: const Icon(Icons.groups_outlined),
            ),
          IconButton(
            tooltip: 'Chia sẻ cộng đồng',
            icon: const Icon(Icons.forum_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => const CommunityPage()),
            ),
          )
        ],
      ),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          onRefresh: _reload,
          child: CustomScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                sliver: SliverList.list(children: [
                  TextField(
                    hintLocales: const [Locale('vi', 'VN'), Locale('en', 'US')],
                    controller: _searchController,
                    onChanged: (_) => setState(() {}),
                    decoration: InputDecoration(
                      hintText: 'Tìm cung đường',
                      hintStyle: const TextStyle(color: _muted),
                      prefixIcon: const Icon(Icons.search_rounded,
                          color: _muted, size: 18),
                      suffixIcon: _searchController.text.isEmpty
                          ? null
                          : IconButton(
                              tooltip: 'Xoá tìm kiếm',
                              onPressed: () {
                                _searchController.clear();
                                setState(() {});
                              },
                              icon: const Icon(Icons.close_rounded,
                                  color: _forest),
                            ),
                      filled: true,
                      fillColor: Colors.white,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: const BorderSide(color: _line),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  _filterPanel(),
                ]),
              ),
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 28),
                sliver: FutureBuilder<List<Tour>>(
                  future: _tours,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const SliverToBoxAdapter(
                          child: Padding(
                              padding: EdgeInsets.only(top: 48),
                              child:
                                  Center(child: CircularProgressIndicator())));
                    }
                    if (snapshot.hasError) {
                      return SliverToBoxAdapter(
                          child: _message(
                              snapshot.error
                                  .toString()
                                  .replaceFirst('Exception: ', ''),
                              true));
                    }
                    final available = snapshot.data ?? const <Tour>[];
                    final tours = _filteredTours(available);
                    if (tours.isEmpty) {
                      return SliverToBoxAdapter(
                          child: _message(
                              available.isEmpty
                                  ? 'Hiện chưa có cung đường mở.'
                                  : 'Chưa có cung đường phù hợp.',
                              false,
                              showReset: _hasFilters));
                    }
                    return SliverList.builder(
                      itemCount: tours.length + 1,
                      itemBuilder: (context, index) => index == 0
                          ? Padding(
                              padding:
                                  const EdgeInsets.only(top: 4, bottom: 12),
                              child: Row(children: [
                                Expanded(
                                  child: Text('${tours.length} cung đường',
                                      style: const TextStyle(
                                          color: _ink,
                                          fontWeight: FontWeight.w700)),
                                ),
                                if (_hasFilters)
                                  Flexible(
                                    child: TextButton(
                                        onPressed: _clearFilters,
                                        child: const Text('Xoá bộ lọc')),
                                  ),
                              ]),
                            )
                          : Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: _TourCard(tour: tours[index - 1])),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _filterPanel() => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: _line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _filterGroup(
              'Độ khó',
              const {
                'all': 'Tất cả độ khó',
                'easy': 'Dễ',
                'moderate': 'Trung bình',
                'challenging': 'Thử thách',
                'expert': 'Chuyên gia',
              },
              _difficulty,
              (value) => setState(() => _difficulty = value)),
          const Divider(height: 20, color: _line),
          _filterGroup(
              'Hình thức tham gia',
              const {
                'all': 'Tất cả hình thức',
                'individual': 'Cá nhân',
                'family': 'Gia đình',
                'corporate': 'Doanh nghiệp',
              },
              _tourType,
              (value) => setState(() => _tourType = value)),
        ]),
      );

  Widget _filterGroup(String label, Map<String, String> options,
          String selected, ValueChanged<String> onChanged) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: TextStyle(color: _ink, fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        Wrap(spacing: 8, children: [
          for (final option in options.entries)
            ChoiceChip(
              label: Text(option.value),
              selected: selected == option.key,
              selectedColor: const Color(0xFFDAEBE2),
              backgroundColor: const Color(0xFFF8FAF8),
              side: const BorderSide(color: _line),
              labelStyle: const TextStyle(color: _ink, fontSize: 13),
              onSelected: (_) => onChanged(option.key),
            ),
        ]),
      ]);

  Widget _message(String text, bool error, {bool showReset = false}) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 28, 16, 20),
      child: Center(
          child: Column(children: [
        Icon(error ? Icons.cloud_off : Icons.terrain_outlined,
            color: _muted, size: 32),
        const SizedBox(height: 8),
        Text(text,
            textAlign: TextAlign.center, style: const TextStyle(color: _muted)),
        if (error) TextButton(onPressed: _reload, child: const Text('Thử lại')),
        if (showReset)
          FilledButton.tonal(
              onPressed: _clearFilters,
              child: const Text('Xem mọi cung đường')),
      ])));
}

class _TourCard extends StatelessWidget {
  const _TourCard({required this.tour});
  final Tour tour;

  @override
  Widget build(BuildContext context) {
    void openTour() => Navigator.of(context).push(
          MaterialPageRoute<void>(builder: (_) => TourDetailPage(tour: tour)),
        );

    return Card(
      margin: EdgeInsets.zero,
      color: Colors.white,
      elevation: 0,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: _SafeTrekkingPageState._line),
      ),
      child: InkWell(
        onTap: openTour,
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          TourCover(tour: tour, width: double.infinity, height: 116),
          Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(tour.title,
                    style: const TextStyle(
                        color: _SafeTrekkingPageState._ink,
                        fontSize: 17,
                        fontWeight: FontWeight.w800)),
                TourVendorLink(tour: tour),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 10,
                  runSpacing: 6,
                  children: [
                    Text(tour.difficultyLabel),
                    Text(tour.distanceLabel),
                    if (tour.durationHours > 0)
                      Text('${tour.durationHours.toStringAsFixed(1)} giờ'),
                    Text(tour.tourTypeLabel),
                  ],
                ),
                const SizedBox(height: 10),
                const Divider(height: 1),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(
                      tour.priceFormatted.isEmpty
                          ? '${tour.price} đ/người'
                          : tour.priceFormatted,
                      style: const TextStyle(fontWeight: FontWeight.w800)),
                  trailing: const Icon(Icons.arrow_forward_rounded),
                ),
              ],
            ),
          ),
        ]),
      ),
    );
  }
}
