import 'dart:math' as math;
import 'dart:convert';
import 'package:flutter/material.dart';
import '../../tours/data/walking_route_repository.dart';
import '../domain/trip.dart';
import 'map_tile.dart';

// Web Mercator coordinates shared by OSM raster tiles and the route overlay.
Offset mercator(double lat, double lon) {
  final radians = lat.clamp(-85.0, 85.0) * math.pi / 180;
  return Offset((lon + 180) / 360,
      (1 - math.log(math.tan(radians) + 1 / math.cos(radians)) / math.pi) / 2);
}

class TripMap extends StatefulWidget {
  const TripMap(
      {super.key,
      required this.detail,
      this.repository = const WalkingRouteRepository()})
      : previewCheckpoints = null,
        previewCoordinates = const [];
  const TripMap.preview(
      {super.key,
      required List<Json> checkpoints,
      this.previewCoordinates = const [],
      this.repository = const WalkingRouteRepository()})
      : detail = null,
        previewCheckpoints = checkpoints;
  final TripDetail? detail;
  final List<Json>? previewCheckpoints;
  final List<List<double>> previewCoordinates;
  final WalkingRouteRepository repository;
  @override
  State<TripMap> createState() => _TripMapState();
}

class _TripMapState extends State<TripMap> {
  TripDetail? get detail => widget.detail;
  List<Json>? get previewCheckpoints => widget.previewCheckpoints;
  List<Offset> _geometry = [];
  String? _routeError;
  bool _routing = false;
  int _revision = 0;

  List<List<double>> _waypoints() {
    final route = detail?.route ?? <String, dynamic>{};
    final points = <List<double>>[];
    void add(dynamic lat, dynamic lng) {
      final a = double.tryParse('$lat'), b = double.tryParse('$lng');
      if (a == null ||
          b == null ||
          !a.isFinite ||
          !b.isFinite ||
          a.abs() > 85 ||
          b.abs() > 180 ||
          (a == 0 && b == 0)) {
        return;
      }
      if (points.isEmpty || points.last[0] != a || points.last[1] != b) {
        points.add([a, b]);
      }
    }

    add(route['start_latitude'], route['start_longitude']);
    for (final cp in previewCheckpoints ?? detail!.checkpoints) {
      add(cp['latitude'], cp['longitude']);
    }
    add(route['end_latitude'], route['end_longitude']);
    return points;
  }

  @override
  void initState() {
    super.initState();
    _loadRoute();
  }

  @override
  void didUpdateWidget(covariant TripMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.detail?.cached != detail?.cached ||
        oldWidget.detail?.trip.id != detail?.trip.id ||
        jsonEncode(oldWidget.previewCoordinates) !=
            jsonEncode(widget.previewCoordinates) ||
        jsonEncode(oldWidget.previewCheckpoints ?? oldWidget.detail?.route) !=
            jsonEncode(widget.previewCheckpoints ?? widget.detail?.route)) {
      _loadRoute();
    }
  }

  Future<void> _loadRoute() async {
    final revision = ++_revision;
    final points = _waypoints();
    _geometry = [];
    _routeError = null;
    // Preview coordinates are supplied only for server-routed walking geometry.
    if (widget.previewCoordinates.length >= 2) {
      _geometry =
          widget.previewCoordinates.map((p) => mercator(p[0], p[1])).toList();
      _routing = false;
      return;
    }
    _routing = points.length >= 2;
    if (!_routing) return;
    try {
      final trip = detail;
      final geometry = trip == null
          ? await widget.repository.getRoute(points, preview: true)
          : await widget.repository
              .getTripRoute(trip.trip.id, points, offline: trip.cached);
      if (mounted && revision == _revision) {
        setState(() {
          _geometry = geometry.map((p) => mercator(p[0], p[1])).toList();
        });
      }
    } catch (error) {
      if (mounted && revision == _revision) {
        setState(() {
          _routeError = '$error'.replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted && revision == _revision) setState(() => _routing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final points = _waypoints().map((p) => mercator(p[0], p[1])).toList();
    final offline = detail?.cached == true;
    final positions = (offline ? <Json>[] : detail?.positions ?? <Json>[])
        .where((p) => p['payload'] is Map)
        .toList();
    final locations = <Offset>[];
    for (final p in positions) {
      final data = p['payload'] as Map;
      locations.add(mercator(double.parse('${data['latitude']}'),
          double.parse('${data['longitude']}')));
    }
    final all = [...points, ...locations, ..._geometry];
    if (all.isEmpty) {
      return const SizedBox(
          height: 180,
          child: Center(child: Text('Chưa có tọa độ cung đường.')));
    }
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(children: [
          Expanded(
              child: Text(
            _routing
                ? 'Đang tải lộ trình…'
                : _routeError ??
                    (offline
                        ? (_geometry.isEmpty
                            ? 'Ngoại tuyến · Các checkpoint đã lưu'
                            : 'Ngoại tuyến · Lộ trình đã lưu')
                        : previewCheckpoints != null
                            ? 'Lộ trình tham khảo của tour'
                            : 'Lộ trình đi bộ theo OpenStreetMap'),
            style: const TextStyle(fontSize: 12),
          )),
          if (_routeError != null)
            TextButton.icon(
              onPressed: () => setState(() {
                _loadRoute();
              }),
              icon: const Icon(Icons.refresh, size: 18),
              label: const Text('Thử lại'),
            ),
        ]),
      ),
      SizedBox(
          height: 330,
          child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: LayoutBuilder(builder: (context, constraints) {
                final minX = all.map((p) => p.dx).reduce(math.min),
                    maxX = all.map((p) => p.dx).reduce(math.max);
                final minY = all.map((p) => p.dy).reduce(math.min),
                    maxY = all.map((p) => p.dy).reduce(math.max);
                final center = Offset((minX + maxX) / 2, (minY + maxY) / 2);
                var zoom = 16;
                while (zoom > 2 &&
                    ((maxX - minX) * 256 * math.pow(2, zoom) >
                            constraints.maxWidth - 64 ||
                        (maxY - minY) * 256 * math.pow(2, zoom) >
                            constraints.maxHeight - 64)) {
                  zoom--;
                }
                final scale = 256.0 * math.pow(2, zoom);
                final origin = center * scale -
                    Offset(constraints.maxWidth / 2, constraints.maxHeight / 2);
                Offset local(Offset p) => p * scale - origin;
                return Stack(clipBehavior: Clip.hardEdge, children: [
                  const Positioned.fill(
                      child: ColoredBox(color: Color(0xFFE4EDE5))),
                  if (!offline)
                    for (var x = (origin.dx / 256).floor();
                        x <= ((origin.dx + constraints.maxWidth) / 256).floor();
                        x++)
                      for (var y = (origin.dy / 256).floor();
                          y <=
                              ((origin.dy + constraints.maxHeight) / 256)
                                  .floor();
                          y++)
                        Positioned(
                            left: x * 256 - origin.dx,
                            top: y * 256 - origin.dy,
                            width: 256,
                            height: 256,
                            child: MapTile(zoom: zoom, x: x, y: y)),
                  Positioned.fill(
                      child: CustomPaint(
                          painter:
                              _RoutePainter(_geometry.map(local).toList()))),
                  for (final (i, point) in points.indexed)
                    Positioned(
                        left: local(point).dx - 13,
                        top: local(point).dy - 13,
                        child: Container(
                            padding: const EdgeInsets.all(2),
                            decoration: const BoxDecoration(
                                color: Colors.white, shape: BoxShape.circle),
                            child: CircleAvatar(
                                radius: 11,
                                backgroundColor: i == 0
                                    ? const Color(0xFF146C43)
                                    : i == points.length - 1
                                        ? const Color(0xFF8B5000)
                                        : const Color(0xFF2F5D4A),
                                child: Text('${i + 1}',
                                    style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.white))))),
                  for (final (i, point) in locations.indexed)
                    Positioned(
                        left: local(point).dx - 13,
                        top: local(point).dy - 30,
                        child: Tooltip(
                            message:
                                'Thành viên ${positions[i]['participant_id'] ?? positions[i]['user_id']}',
                            child: const Icon(Icons.person_pin_circle,
                                color: Colors.deepOrange, size: 30))),
                  Positioned(
                      left: 6,
                      bottom: 4,
                      child: ColoredBox(
                          color: Colors.white,
                          child: Text(
                              '© OpenStreetMap contributors / OSM Deutschland',
                              style: TextStyle(fontSize: 10)))),
                ]);
              }))),
    ]);
  }
}

class _RoutePainter extends CustomPainter {
  _RoutePainter(this.points);
  final List<Offset> points;
  @override
  void paint(Canvas canvas, Size size) {
    if (points.length < 2) return;
    final path = Path()..moveTo(points.first.dx, points.first.dy);
    for (final p in points.skip(1)) {
      path.lineTo(p.dx, p.dy);
    }
    canvas.drawPath(
        path,
        Paint()
          ..color = const Color(0xD92F5D4A)
          ..strokeWidth = 5
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round
          ..style = PaintingStyle.stroke);
  }

  @override
  bool shouldRepaint(covariant _RoutePainter oldDelegate) => true;
}
