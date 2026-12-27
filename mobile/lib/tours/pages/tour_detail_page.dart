import '../widgets/tour_cover.dart';
import '../widgets/tour_reviews_section.dart';
import 'package:flutter/material.dart';
import '../domain/entities/tour.dart';
import 'tour_map_page.dart';
import '../../booking/data/tour_cart_store.dart';
import '../../booking/pages/booking_page.dart';
import '../../booking/widgets/cart_icon_button.dart';
import '../data/tour_repository.dart';
import 'tour_vendor_link.dart';
import '../data/walking_route_repository.dart';

class TourDetailPage extends StatefulWidget {
  const TourDetailPage(
      {super.key,
      required this.tour,
      this.walkingRepository = const WalkingRouteRepository(),
      this.repository = const TourRepositoryImpl()});

  final Tour tour;
  final TourRepositoryImpl repository;
  final WalkingRouteRepository walkingRepository;

  @override
  State<TourDetailPage> createState() => _TourDetailPageState();
}

class _TourDetailPageState extends State<TourDetailPage> {
  static const _forest = Color(0xFF4E7567);
  static const _ink = Color(0xFF26332D);
  static const _muted = Color(0xFF718078);
  String? _error;
  late Future<Tour> _tourDetails;
  String? _selectedScheduleId;
  late Future<double?> _walkingDistance;

  @override
  void initState() {
    super.initState();
    _tourDetails = widget.repository.getTour(widget.tour.id);
    _walkingDistance = _loadDistance();
  }

  Future<double?> _loadDistance() async {
    try {
      final tour = await _tourDetails;
      if (!tour.distanceIsEstimate && tour.distanceKm > 0) {
        return tour.distanceKm;
      }
      final checkpoints = [...tour.checkpoints]
        ..sort((a, b) => a.order.compareTo(b.order));
      if (checkpoints.length < 2) return null;
      final route = await widget.walkingRepository.getRouteDetails([
        for (final point in checkpoints) [point.latitude, point.longitude],
      ], preview: true);
      final distance = double.tryParse('${route['distance_km']}');
      return distance != null && distance.isFinite && distance > 0
          ? distance
          : null;
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Tour>(
      future: _tourDetails,
      builder: (context, snapshot) {
        final tour = snapshot.data ?? widget.tour;
        final schedules = tour.schedules
            .where((schedule) =>
                const ['open', 'almost_full'].contains(schedule.status) &&
                schedule.remainingSlots > 0)
            .toList()
          ..sort((a, b) =>
              '${a.date} ${a.startTime}'.compareTo('${b.date} ${b.startTime}'));
        final selectedId = schedules.any((s) => s.id == _selectedScheduleId)
            ? _selectedScheduleId
            : (schedules.isEmpty ? null : schedules.first.id);
        return Scaffold(
          backgroundColor: const Color(0xFFF8FAF8),
          appBar: AppBar(
            backgroundColor: const Color(0xFFF8FAF8),
            elevation: 0,
            title: const Text('Chi tiết cung đường',
                style: TextStyle(color: _ink, fontWeight: FontWeight.w800)),
            iconTheme: const IconThemeData(color: _ink),
            actions: const [
              Padding(
                padding: EdgeInsets.only(right: 10),
                child: Center(child: CartIconButton(compact: true)),
              ),
            ],
          ),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: TourCover(tour: tour, height: 150),
              ),
              const SizedBox(height: 14),
              Wrap(
                  spacing: 5,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    const Icon(Icons.verified_rounded,
                        color: _forest, size: 15),
                    Text('Tuyến chuẩn an toàn',
                        style: TextStyle(
                            color: _forest,
                            fontSize: 11,
                            fontWeight: FontWeight.w700)),
                  ]),
              const SizedBox(height: 8),
              Text(tour.title,
                  style: const TextStyle(
                      color: _ink, fontSize: 20, fontWeight: FontWeight.w800)),
              TourVendorLink(tour: tour),
              const SizedBox(height: 12),
              Row(children: [
                FutureBuilder<double?>(
                    future: _walkingDistance,
                    builder: (context, snapshot) => _stat(
                        snapshot.connectionState == ConnectionState.waiting
                            ? 'Đang tính…'
                            : snapshot.data == null
                                ? 'Chưa xác định'
                                : '${snapshot.data!.toStringAsFixed(2)} km',
                        'Độ dài tuyến')),
                _stat('${tour.durationHours.toStringAsFixed(1)} giờ',
                    'Thời gian'),
                _stat(tour.difficultyLabel, 'Độ khó'),
              ]),
              if (tour.description.isNotEmpty) ...[
                const SizedBox(height: 16),
                Text(tour.description,
                    style: const TextStyle(color: _muted, height: 1.4)),
              ],
              const SizedBox(height: 20),
              const Text('Checkpoints trên tuyến',
                  style: TextStyle(
                      color: _ink, fontSize: 15, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              if (tour.checkpoints.isEmpty)
                const Text('Chưa có checkpoint GPS cho tuyến này.',
                    style: TextStyle(color: _muted))
              else
                ...tour.checkpoints.map((checkpoint) => ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.location_on,
                          color: _forest, size: 19),
                      title: Text(
                          'Checkpoint ${checkpoint.order}: ${checkpoint.name}',
                          style: const TextStyle(
                              color: _ink,
                              fontSize: 12,
                              fontWeight: FontWeight.w700)),
                      subtitle: Text(checkpoint.description,
                          style: const TextStyle(color: _muted, fontSize: 11)),
                    )),
              if (_error != null)
                Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(_error!,
                        style:
                            const TextStyle(color: Colors.red, fontSize: 12))),
              const SizedBox(height: 12),
              if (schedules.isNotEmpty) ...[
                const Text('Chọn ngày và giờ khởi hành',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final schedule in schedules)
                    ChoiceChip(
                      label: Text(
                          '${schedule.formattedDate.isEmpty ? schedule.date : schedule.formattedDate}\n'
                          '${schedule.startTime.split(':').take(2).join(':')} – ${schedule.endTime.split(':').take(2).join(':')}\n'
                          'Còn ${schedule.remainingSlots} chỗ'),
                      selected: schedule.id == selectedId,
                      onSelected: (_) =>
                          setState(() => _selectedScheduleId = schedule.id),
                    ),
                ]),
                const SizedBox(height: 12),
              ],
              LayoutBuilder(builder: (context, constraints) {
                final stacked = constraints.maxWidth <
                    MediaQuery.textScalerOf(context).scale(300);
                final width = stacked
                    ? constraints.maxWidth
                    : (constraints.maxWidth - 8) / 2;
                return Wrap(spacing: 8, runSpacing: 4, children: [
                  SizedBox(
                    width: width,
                    child: FilledButton(
                      onPressed: selectedId == null
                          ? null
                          : () => Navigator.of(context).push(
                              MaterialPageRoute<void>(
                                  builder: (_) => BookingPage(
                                      tour: tour,
                                      initialScheduleId: selectedId))),
                      style: FilledButton.styleFrom(backgroundColor: _forest),
                      child: const Text('Đặt tour ngay'),
                    ),
                  ),
                  SizedBox(
                    width: width,
                    child: OutlinedButton.icon(
                      onPressed: selectedId == null
                          ? null
                          : () async {
                              final matched = schedules
                                  .where((s) => s.id == selectedId)
                                  .toList();
                              if (matched.isEmpty) return;
                              final sched = matched.first;
                              final schedId = int.tryParse(sched.id) ?? 0;
                              if (schedId <= 0 || sched.remainingSlots <= 0) {
                                return;
                              }
                              final result =
                                  await TourCartStore.instance.addItem(
                                TourCartItem(
                                  tourId: tour.id,
                                  scheduleId: schedId,
                                  title: tour.title,
                                  imageUrl: tour.imageUrl,
                                  vendorName: '${tour.vendor['name'] ?? ''}',
                                  vendorId:
                                      int.tryParse('${tour.vendor['id'] ?? ''}'),
                                  tourType: tour.tourType,
                                  scheduleDate: sched.formattedDate.isNotEmpty
                                      ? sched.formattedDate
                                      : sched.date,
                                  startTime: sched.startTime,
                                  endTime: sched.endTime,
                                  unitPrice: sched.price > 0
                                      ? sched.price
                                      : tour.price,
                                  remainingSlots: sched.remainingSlots,
                                  adultsCount: 1,
                                ),
                              );
                              if (!context.mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(result.merged
                                      ? 'Đã tăng số khách cho lịch này trong giỏ'
                                      : 'Đã thêm tour vào giỏ'),
                                  action: SnackBarAction(
                                    label: 'Xem giỏ',
                                    onPressed: () => openTourCartSheet(context),
                                  ),
                                ),
                              );
                            },
                      icon: const Icon(Icons.add_shopping_cart_outlined,
                          size: 17),
                      label: const Text('Thêm vào giỏ'),
                    ),
                  ),
                  SizedBox(
                    width: width,
                    child: OutlinedButton.icon(
                      onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                              builder: (_) => TourMapPage(
                                  tour: tour,
                                  repository: widget.walkingRepository))),
                      icon: const Icon(Icons.map_outlined, size: 17),
                      label: const Text('Xem bản đồ'),
                    ),
                  ),
                ]);
              }),
              const SizedBox(height: 12),
              const Text(
                'Bạn có thể xem trước bản đồ và các địa điểm. Sau khi đặt và thanh toán tour, vào “Đoàn của tôi” để tham gia chuyến đi.',
                style: TextStyle(color: _muted, fontSize: 12, height: 1.4),
              ),
              const SizedBox(height: 24),
              TourReviewsSection(
                key: ValueKey(tour.id),
                tourId: tour.id,
                repository: widget.repository,
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _stat(String value, String label) => Expanded(
        child: Container(
          margin: const EdgeInsets.only(right: 6),
          padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 5),
          decoration: BoxDecoration(
              color: const Color(0xFFE6EFEB),
              borderRadius: BorderRadius.circular(10)),
          child: Column(children: [
            Text(value,
                textAlign: TextAlign.center,
                style: const TextStyle(
                    color: _forest, fontSize: 11, fontWeight: FontWeight.w800)),
            Text(label, style: const TextStyle(color: _muted, fontSize: 9)),
          ]),
        ),
      );
}
