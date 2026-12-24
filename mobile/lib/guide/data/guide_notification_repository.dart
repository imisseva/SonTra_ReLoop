import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../domain/trip.dart';

class GuideNotification {
  const GuideNotification({
    required this.id,
    required this.category,
    required this.categoryLabel,
    required this.title,
    required this.content,
    required this.timestamp,
    required this.isUnread,
  });

  factory GuideNotification.fromJson(Json json) {
    final unreadRaw = json['is_unread'];
    final readRaw = json['is_read'];
    final isUnread =
        unreadRaw is bool ? unreadRaw : (readRaw is bool ? !readRaw : false);
    return GuideNotification(
      id: text(json['id']),
      category: text(json['category']),
      categoryLabel: text(json['category_label']).isEmpty
          ? 'Thông báo'
          : text(json['category_label']),
      title: text(json['title']),
      content: text(json['content']),
      timestamp: text(json['timestamp']),
      isUnread: isUnread,
    );
  }

  final String id;
  final String category;
  final String categoryLabel;
  final String title;
  final String content;
  final String timestamp;
  final bool isUnread;

  GuideNotification copyWith({bool? isUnread}) => GuideNotification(
        id: id,
        category: category,
        categoryLabel: categoryLabel,
        title: title,
        content: content,
        timestamp: timestamp,
        isUnread: isUnread ?? this.isUnread,
      );
}

class GuideNotificationFeed {
  const GuideNotificationFeed({
    required this.items,
    required this.unreadCount,
    this.offline = false,
  });

  static const empty = GuideNotificationFeed(items: [], unreadCount: 0);

  final List<GuideNotification> items;
  final int unreadCount;
  final bool offline;
}

class GuideNotificationRepository {
  GuideNotificationRepository({http.Client? client}) : _injected = client;

  final http.Client? _injected;
  ApiClient get _client => ApiClient.using(_injected);

  Future<GuideNotificationFeed> fetch() async {
    try {
      final response = await _client
          .get(
            Uri.parse(Appconfig.notificationsUrl),
            headers: AuthSession.headers,
          )
          .timeout(const Duration(seconds: 10));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        return const GuideNotificationFeed(
          items: [],
          unreadCount: 0,
          offline: true,
        );
      }
      final body = jsonDecode(utf8.decode(response.bodyBytes));
      if (body is! Map) {
        return const GuideNotificationFeed(
          items: [],
          unreadCount: 0,
          offline: true,
        );
      }
      final rawItems = records(body['data']);
      final items = rawItems
          .map(GuideNotification.fromJson)
          .where((n) => n.title.isNotEmpty || n.content.isNotEmpty)
          .toList();
      final serverUnread = body['unread_count'];
      final unreadCount = serverUnread is num
          ? serverUnread.toInt()
          : items.where((n) => n.isUnread).length;
      return GuideNotificationFeed(
        items: items,
        unreadCount: unreadCount < 0 ? 0 : unreadCount,
      );
    } on TimeoutException {
      return const GuideNotificationFeed(
        items: [],
        unreadCount: 0,
        offline: true,
      );
    } catch (_) {
      return const GuideNotificationFeed(
        items: [],
        unreadCount: 0,
        offline: true,
      );
    }
  }

  Future<bool> markRead({
    List<String> ids = const [],
    bool markAll = false,
  }) async {
    try {
      final response = await _client
          .post(
            Uri.parse(Appconfig.notificationsMarkReadUrl),
            headers: AuthSession.headers,
            body: jsonEncode({
              'notification_ids': ids,
              'mark_all': markAll,
            }),
          )
          .timeout(const Duration(seconds: 10));
      return response.statusCode >= 200 && response.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  void close() => _injected?.close();
}
