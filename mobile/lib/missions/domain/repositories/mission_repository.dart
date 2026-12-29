import '../entities/mission.dart';

abstract interface class MissionRepository {
  Future<List<Mission>> getMissions();

  Future<Mission> completeMission(
    int id, {
    String? proofPath,
    String note = '',
    double? latitude,
    double? longitude,
    double? gpsAccuracy,
    int? orderVendorId,
    DateTime? capturedAt,
    bool isMockLocation = false,
  });
}
