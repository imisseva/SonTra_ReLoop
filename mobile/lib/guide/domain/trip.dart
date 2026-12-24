import 'dart:math' as math;

typedef Json = Map<String, dynamic>;

List<Json> records(dynamic value) => value is List
    ? value.whereType<Map>().map((v) => Map<String, dynamic>.from(v)).toList()
    : [];
int integer(dynamic value) => int.tryParse('$value') ?? 0;
String text(dynamic value) => value == null ? '' : '$value';

const tripLabels = {
  'open': 'Sắp diễn ra',
  'almost_full': 'Sắp diễn ra',
  'full': 'Đã đủ chỗ',
  'in_progress': 'Đang đi',
  'completed': 'Đã kết thúc',
  'cancelled': 'Đã hủy',
  'canceled': 'Đã hủy',
};
const attendanceLabels = {
  'present': 'Có mặt',
  'absent': 'Vắng',
  'late': 'Đến trễ',
  'cancelled': 'Hủy tham gia',
  'left_group': 'Rời đoàn / cần hỗ trợ',
  'returned': 'Đã về',
  'early_return': 'Về sớm / đã bàn giao',
};
const supportLabels = {
  'received': 'Hệ thống đã nhận',
  'acknowledged': 'Hướng dẫn viên đã nhận',
  'resolved': 'Đã xử lý',
};

class Trip {
  Trip(this.json);
  final Json json;
  int get id => integer(json['id']);
  String get title => text(json['tour_title']);
  String get status => text(json['status']);
  bool get active => const ['in_progress', 'running'].contains(status);
  bool get expiredForGuide {
    if (active) return false;
    if (closed) return true;
    final end = DateTime.tryParse(
        '${text(json['departure_date'])}T${text(json['end_time'])}');
    return end != null && !end.isAfter(DateTime.now());
  }

  bool get closed => ['completed', 'cancelled', 'canceled'].contains(status);
  bool canStartAt([DateTime? now]) {
    if (closed || active) return false;
    final dateParts = date.split('-');
    if (dateParts.length != 3) return true;
    final year = int.tryParse(dateParts[0]);
    final month = int.tryParse(dateParts[1]);
    final day = int.tryParse(dateParts[2]);
    if (year == null || month == null || day == null) return true;

    final timeParts = text(json['start_time']).split(':');
    final hour = timeParts.isNotEmpty ? int.tryParse(timeParts[0]) ?? 6 : 6;
    final minute = timeParts.length > 1 ? int.tryParse(timeParts[1]) ?? 0 : 0;

    final vnNow = (now ?? DateTime.now()).toUtc().add(const Duration(hours: 7));
    final todayVn = DateTime.utc(vnNow.year, vnNow.month, vnNow.day);
    final departureDay = DateTime.utc(year, month, day);
    if (todayVn.isBefore(departureDay)) return false;

    final startVn = DateTime.utc(year, month, day, hour, minute);
    return !vnNow.isBefore(startVn.subtract(const Duration(hours: 2)));
  }

  bool isInHistoryAt(DateTime now) {
    if (closed) return true;

    // The API sends the departure date and time in Vietnam local time.
    final departure = DateTime.tryParse('${date}T00:00:00+07:00');
    if (departure == null) return false;
    if (!now.isBefore(departure.add(const Duration(days: 1)))) return true;
    if (active) return false;
    final end = DateTime.tryParse('${date}T${text(json['end_time'])}+07:00');
    return end != null && !now.isBefore(end);
  }

  String get label => tripLabels[status] ?? status;
  int get tourId => integer(json['tour_id']);
  int get bookedCount => integer(json['booked_count']);
  int get maxCapacity => integer(json['max_capacity']);
  int get participantCount => integer(json['participant_count']);
  int get presentCount => integer(json['present_count']);
  String get coverImageUrl => text(json['cover_image_url']).trim();
  List<String> get images {
    final raw = json['images'];
    if (raw is! List) return const [];
    final result = <String>[];
    for (final item in raw) {
      final value = switch (item) {
        String s => s.trim(),
        Map m => text(m['url'] ?? m['image_url']).trim(),
        _ => '',
      };
      if (value.isNotEmpty && !result.contains(value)) {
        result.add(value);
      }
    }
    return result;
  }

  List<String> get imageCandidates {
    final result = <String>[];
    for (final url in [...images, coverImageUrl]) {
      final trimmed = url.trim();
      if (trimmed.isNotEmpty && !result.contains(trimmed)) {
        result.add(trimmed);
      }
    }
    return result;
  }

  String get locationName =>
      text(json['first_location'] ?? json['location_name']);
  String get date => text(json['departure_date']);
  String get formattedDate {
    final parts = date.split('-');
    if (parts.length == 3 &&
        parts[0].length == 4 &&
        parts[1].length == 2 &&
        parts[2].length == 2) {
      return '${parts[2]}/${parts[1]}/${parts[0]}';
    }
    return date;
  }

  String _shortTime(dynamic value) {
    final raw = text(value).trim();
    if (raw.isEmpty) return '';
    final parts = raw.split(':');
    return parts.length >= 2 ? '${parts[0]}:${parts[1]}' : raw;
  }

  String get shortTimeRange {
    final start = _shortTime(json['start_time']);
    final end = _shortTime(json['end_time']);
    if (start.isEmpty && end.isEmpty) return '';
    if (end.isEmpty) return start;
    if (start.isEmpty) return end;
    return '$start – $end';
  }

  DateTime? get startDateTime {
    final rawDate = date.trim();
    if (rawDate.isEmpty) return null;
    final rawTime = text(json['start_time']).trim();
    return DateTime.tryParse(
          rawTime.isEmpty ? rawDate : '${rawDate}T$rawTime',
        ) ??
        DateTime.tryParse(rawDate);
  }

  String get time => '${text(json['start_time'])} – ${text(json['end_time'])}';
}

class Participant {
  Participant(this.json);
  final Json json;
  int get id => integer(json['id']);
  String get name => text(json['full_name']).isEmpty
      ? 'Thành viên #$id'
      : text(json['full_name']);
  List<Json> get logs => records(json['attendance_logs']);
  Json? get latest => json['latest_attendance'] is Map
      ? Map<String, dynamic>.from(json['latest_attendance'])
      : null;
  String get status => text(latest?['status']);
  String get label => attendanceLabels[status] ?? 'Chưa điểm danh';
  bool get resolved =>
      (latest?['stage'] == 'departure' &&
          ['absent', 'cancelled'].contains(status)) ||
      (latest?['stage'] == 'return' &&
          ['returned', 'early_return'].contains(status));
  bool atCheckpoint(int id) => logs.any(
      (l) => integer(l['checkpoint_id']) == id && l['status'] == 'present');
}

class TripDetail {
  TripDetail(this.json, {this.cached = false});
  final Json json;
  final bool cached;
  Trip get trip => Trip(Map<String, dynamic>.from(json['schedule']));
  List<Participant> get participants =>
      records(json['participants']).map(Participant.new).toList();
  Json get route =>
      json['route'] is Map ? Map<String, dynamic>.from(json['route']) : {};
  List<Json> get checkpoints => records(route['checkpoints'])
    ..sort((a, b) =>
        integer(a['order_index']).compareTo(integer(b['order_index'])));
  List<Json> get events => records(json['events']);
  List<Json> get positions => records(json['positions']);

  List<Json> separationAlerts(double thresholdMeters, {DateTime? now}) {
    if (cached || !trip.active) return [];
    final instant = (now ?? DateTime.now()).toUtc();
    final fresh = positions.where((p) {
      final data = p['payload'] as Map;
      final captured = DateTime.tryParse(text(data['captured_at']));
      final accuracy =
          double.tryParse(text(data['accuracy'])) ?? double.infinity;
      return captured != null &&
          instant.difference(captured).inSeconds.abs() <= 120 &&
          accuracy <= 100;
    }).toList();
    final alerts = <Json>[];
    if (fresh.length < 2) return alerts;
    for (final fix in fresh) {
      double nearest = double.infinity;
      for (final other in fresh) {
        if (identical(fix, other)) continue;
        nearest =
            math.min(nearest, _distance(fix['payload'], other['payload']));
      }
      if (nearest > thresholdMeters) {
        alerts.add({'user_id': fix['user_id'], 'distance_m': nearest.round()});
      }
    }
    return alerts;
  }
}

double _distance(Map a, Map b) {
  double rad(dynamic value) => double.parse('$value') * math.pi / 180;
  final lat1 = rad(a['latitude']), lat2 = rad(b['latitude']);
  final deltaLat = lat2 - lat1,
      deltaLon = rad(b['longitude']) - rad(a['longitude']);
  final h = math.pow(math.sin(deltaLat / 2), 2) +
      math.cos(lat1) * math.cos(lat2) * math.pow(math.sin(deltaLon / 2), 2);
  return 6371000 *
      2 *
      math.atan2(math.sqrt(h.clamp(0, 1)), math.sqrt((1 - h).clamp(0, 1)));
}
