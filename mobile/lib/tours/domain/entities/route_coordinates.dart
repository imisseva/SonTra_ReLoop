List<List<double>> parseWalkingGeometry(Object? raw, {required bool isRouted}) {
  // The API also returns raw checkpoint coordinates for estimated routes.
  if (!isRouted || raw is! List) return const [];
  final coordinates = <List<double>>[];
  for (final point in raw) {
    if (point is! List || point.length < 2) continue;
    final lat = double.tryParse('${point[0]}');
    final lng = double.tryParse('${point[1]}');
    if (lat == null ||
        lng == null ||
        !lat.isFinite ||
        !lng.isFinite ||
        lat.abs() > 85 ||
        lng.abs() > 180 ||
        (lat == 0 && lng == 0)) {
      continue;
    }
    coordinates.add([lat, lng]);
  }
  return coordinates;
}
