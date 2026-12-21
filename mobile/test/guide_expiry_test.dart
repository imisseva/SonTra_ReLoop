import 'package:flutter_test/flutter_test.dart';
import 'package:son_tra_trail_quest/guide/domain/trip.dart';

void main() {
  test('trip history uses Vietnam time and handles missing end times', () {
    Trip trip(String status, [String? end]) => Trip({
          'departure_date': '2026-12-21',
          'status': status,
          'end_time': end,
        });
    final beforeEnd = DateTime.utc(2026, 12, 21, 3, 29);
    final end = DateTime.utc(2026, 12, 21, 3, 30);
    final nextDayInVietnam = DateTime.utc(2026, 12, 21, 17);
    expect(trip('open', '10:30:00').isInHistoryAt(beforeEnd), isFalse);
    expect(trip('open', '10:30:00').isInHistoryAt(end), isTrue);
    expect(trip('running', '10:30:00').isInHistoryAt(end), isFalse);
    expect(trip('running').isInHistoryAt(nextDayInVietnam), isTrue);
    expect(trip('open').isInHistoryAt(nextDayInVietnam), isTrue);
    expect(trip('cancelled').isInHistoryAt(beforeEnd), isTrue);
  });

  test('guide hides expired cached trips and keeps ongoing trips', () {
    final yesterday = DateTime.now()
        .subtract(const Duration(days: 1))
        .toIso8601String()
        .substring(0, 10);
    final tomorrow = DateTime.now()
        .add(const Duration(days: 1))
        .toIso8601String()
        .substring(0, 10);
    Trip trip(String date, String status) => Trip({
          'departure_date': date,
          'end_time': '10:30:00',
          'status': status,
          'cached': true,
        });
    expect(trip(yesterday, 'open').expiredForGuide, true);
    expect(trip(yesterday, 'completed').expiredForGuide, true);
    expect(trip(tomorrow, 'cancelled').expiredForGuide, true);
    expect(trip(yesterday, 'in_progress').expiredForGuide, false);
    expect(trip(yesterday, 'running').expiredForGuide, false);
    expect(trip(tomorrow, 'open').expiredForGuide, false);
  });
}
