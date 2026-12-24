import 'dart:convert';

import 'package:http/http.dart' as http;
import '../../core/storage/private_cache.dart';

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../../guide/domain/trip.dart';

class UserChatGroupSummary {
  const UserChatGroupSummary({
    required this.scheduleId,
    required this.title,
    required this.imageUrl,
    required this.departureDate,
    required this.startTime,
    required this.endTime,
    required this.status,
    required this.lastMessage,
    required this.lastMessageAt,
    required this.hasUnread,
    required this.unreadCount,
    required this.isHistory,
  });

  final int scheduleId;
  final String title;
  final String imageUrl;
  final String departureDate;
  final String startTime;
  final String endTime;
  final String status;
  final String lastMessage;
  final String lastMessageAt;
  final bool hasUnread;
  final int unreadCount;
  final bool isHistory;

  String get scheduleLabel {
    final parts = <String>[
      if (departureDate.trim().isNotEmpty) departureDate.trim(),
      if (startTime.trim().isNotEmpty)
        endTime.trim().isNotEmpty
            ? '${startTime.trim()} - ${endTime.trim()}'
            : startTime.trim(),
    ];
    return parts.join(' • ');
  }
}

class UserChatGroupsSnapshot {
  const UserChatGroupsSnapshot({
    this.activeGroups = const [],
    this.historyGroups = const [],
    this.unreadGroupCount = 0,
    this.error,
  });

  final List<UserChatGroupSummary> activeGroups;
  final List<UserChatGroupSummary> historyGroups;
  final int unreadGroupCount;
  final String? error;

  List<UserChatGroupSummary> get allGroups => [
        ...activeGroups,
        ...historyGroups,
      ];

  UserChatGroupSummary? get featuredGroup {
    if (activeGroups.isNotEmpty) return activeGroups.first;
    if (historyGroups.isNotEmpty) return historyGroups.first;
    return null;
  }

  int get totalGroups => activeGroups.length + historyGroups.length;
}

class UserChatGroupsRepository {
  const UserChatGroupsRepository({http.Client? client}) : _client = client;

  final http.Client? _client;

  static String _seenKey(String owner, int scheduleId) =>
      'chat_seen_v2_${owner}_$scheduleId';

  static Future<void> markGroupSeen(
      int scheduleId, String lastMessageAt) async {
    final owner = AuthSession.userId;
    if (owner == null || scheduleId <= 0) return;
    try {
      final marker =
          lastMessageAt.trim().isNotEmpty ? lastMessageAt.trim() : 'seen';
      await PrivateCache.write(_seenKey(owner, scheduleId), marker);
    } catch (_) {
      // Ignore storage failures in test or restricted environments.
    }
  }

  Future<UserChatGroupsSnapshot> fetch() async {
    if (AuthSession.accessToken == null || AuthSession.accessToken!.isEmpty) {
      return const UserChatGroupsSnapshot();
    }
    final owner = AuthSession.userId;
    final session = AuthSession.generation;
    final client = ApiClient.using(_client);
    try {
      final response = await client
          .get(
            Uri.parse('${Appconfig.toursBaseUrl}/chat/groups/'),
            headers: AuthSession.headers,
          )
          .timeout(const Duration(seconds: 15));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        if (response.statusCode == 403) {
          return const UserChatGroupsSnapshot(
              error: 'Bạn không có quyền xem phòng chat đoàn.');
        }
        return const UserChatGroupsSnapshot(
          error: 'Không thể tải phòng chat đoàn.',
        );
      }
      final decoded = jsonDecode(utf8.decode(response.bodyBytes));
      final rawList = records(decoded is Map ? decoded['data'] : decoded);

      final now = DateTime.now();
      final active = <UserChatGroupSummary>[];
      final history = <UserChatGroupSummary>[];
      var unreadGroups = 0;

      for (final item in rawList) {
        final trip = Trip(item);
        final scheduleId = (item['schedule_id'] as num?)?.toInt() ?? trip.id;
        final lastMessage = '${item['last_message'] ?? ''}'.trim();
        final lastMessageAt = '${item['last_message_at'] ?? ''}'.trim();
        final apiUnread = (item['unread_count'] as num?)?.toInt();

        var hasUnread = false;
        var unreadCount = apiUnread ?? 0;
        if (apiUnread != null) {
          hasUnread = apiUnread > 0;
        } else if (lastMessage.isNotEmpty) {
          String? seenMarker;
          if (owner != null) {
            try {
              seenMarker = await PrivateCache.read(_seenKey(owner, scheduleId));
            } catch (_) {
              // Without a read marker, show the latest message as unread.
            }
          }
          hasUnread =
              seenMarker != (lastMessageAt.isEmpty ? 'seen' : lastMessageAt);
          unreadCount = hasUnread ? 1 : 0;
        }

        final inHistory = trip.isInHistoryAt(now);
        final summary = UserChatGroupSummary(
          scheduleId: scheduleId,
          title: '${item['title'] ?? 'Nhóm đoàn Sơn Trà'}'.trim(),
          imageUrl: '${item['image_url'] ?? ''}'.trim(),
          departureDate: '${item['departure_date'] ?? ''}'.trim(),
          startTime: '${item['start_time'] ?? ''}'.trim(),
          endTime: '${item['end_time'] ?? ''}'.trim(),
          status: '${item['status'] ?? ''}'.trim(),
          lastMessage: lastMessage,
          lastMessageAt: lastMessageAt,
          hasUnread: hasUnread,
          unreadCount: unreadCount,
          isHistory: inHistory,
        );

        if (hasUnread) {
          unreadGroups += unreadCount > 0 ? unreadCount : 1;
        }
        if (inHistory) {
          history.add(summary);
        } else {
          active.add(summary);
        }
      }

      if (session != AuthSession.generation) {
        return const UserChatGroupsSnapshot();
      }
      return UserChatGroupsSnapshot(
        activeGroups: active,
        historyGroups: history,
        unreadGroupCount: unreadGroups,
      );
    } catch (_) {
      return const UserChatGroupsSnapshot(
        error: 'Chưa thể kết nối phòng chat đoàn.',
      );
    }
  }
}
