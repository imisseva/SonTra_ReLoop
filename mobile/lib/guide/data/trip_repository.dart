import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/storage/private_cache.dart';
import '../../core/utils/request_id.dart';
import '../domain/trip.dart';

class TripApiException implements Exception {
  TripApiException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;
  bool get retryable =>
      statusCode != null &&
      (statusCode! >= 500 || statusCode == 408 || statusCode == 429);
  @override
  String toString() => message;
}

class TripRepository {
  TripRepository({http.Client? client})
      : _client = client,
        _owner = AuthSession.userId,
        _generation = AuthSession.generation;
  final http.Client? _client;
  final String? _owner;
  final int _generation;
  static final _queueOperations = <String, Future<void>>{};
  String get _queueKey => 'field_queue_$_owner';
  String get _base => Appconfig.toursBaseUrl;
  void close() => _client?.close();

  Future<Json> _request(String method, String path, [Json? payload]) async {
    if (_generation != AuthSession.generation || _owner != AuthSession.userId) {
      throw const SessionExpired();
    }
    final request = http.Request(method, Uri.parse('$_base/$path'))
      ..headers.addAll(AuthSession.headers);
    if (payload != null) request.body = jsonEncode(payload);
    final response = await ApiClient.using(_client)
        .send(request)
        .then(http.Response.fromStream)
        .timeout(const Duration(seconds: 15));
    if (response.statusCode == 401) throw const SessionExpired();
    if (response.statusCode == 403) {
      throw TripApiException('Bạn không có quyền truy cập chuyến đi này.',
          statusCode: 403);
    }
    if (response.statusCode >= 500) {
      throw TripApiException('Máy chủ đang gặp lỗi. Vui lòng thử lại sau.',
          statusCode: response.statusCode);
    }
    Json body = {};
    try {
      if (response.bodyBytes.isNotEmpty) {
        body = Map<String, dynamic>.from(
            jsonDecode(utf8.decode(response.bodyBytes)));
      }
    } catch (_) {
      throw TripApiException(
          'Máy chủ trả dữ liệu không hợp lệ (${response.statusCode}).',
          statusCode: response.statusCode);
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TripApiException(
          text(body['message'] ?? body['detail'] ?? body).isEmpty
              ? 'Không thể thực hiện thao tác.'
              : text(body['message'] ?? body['detail'] ?? body),
          statusCode: response.statusCode);
    }
    return body;
  }

  Future<List<Trip>> trips({required bool guide}) async {
    final key = 'field_trips_${_owner}_$guide';
    final (data, cached) = await _loadCached(key, () async {
      final body =
          await _request('GET', guide ? 'guide/schedules/' : 'field/my-trips/');
      return body['data'];
    });
    return records(data)
        .map((v) => Trip(cached ? {...v, 'cached': true} : v))
        .where((trip) => !guide || trip.closed || !trip.expiredForGuide)
        .toList();
  }

  Future<TripDetail> detail(int id) async {
    final key = 'field_cache_${_owner}_$id';
    final (data, cached) =
        await _loadCached(key, () => _request('GET', 'field/$id/'));
    return TripDetail(Map<String, dynamic>.from(data as Map), cached: cached);
  }

  Future<(dynamic, bool)> _loadCached(
      String key, Future<dynamic> Function() load) async {
    final dynamic data;
    try {
      data = await load();
    } catch (error) {
      if (error is TripApiException) {
        if (error.statusCode == 403 || error.statusCode == 404) {
          try {
            await PrivateCache.delete(key);
          } catch (_) {
            // Access remains denied if storage is temporarily unavailable.
          }
        }
        if (!error.retryable) rethrow;
      } else if (error is! TimeoutException && error is! http.ClientException) {
        rethrow;
      }
      if (_owner != null && _generation == AuthSession.generation) {
        try {
          final raw = await PrivateCache.read(key);
          if (raw != null) {
            final value = jsonDecode(raw) as Json;
            final at = DateTime.tryParse(text(value['at']));
            final now = DateTime.now();
            if (at != null &&
                !at.isAfter(now) &&
                now.difference(at) < const Duration(hours: 24) &&
                _generation == AuthSession.generation) {
              return (value['data'], true);
            }
            await PrivateCache.delete(key);
          }
        } catch (_) {
          // A damaged or unavailable cache cannot replace a network response.
        }
      }
      throw TripApiException(
          'Không kết nối được máy chủ. Vui lòng kiểm tra mạng.');
    }
    if (_generation != AuthSession.generation) throw const SessionExpired();
    if (_owner != null) {
      try {
        await PrivateCache.write(
            key,
            jsonEncode({
              'at': DateTime.now().toUtc().toIso8601String(),
              'data': data,
            }));
      } catch (_) {
        // The latest server data is still usable without offline storage.
      }
    }
    return (data, false);
  }

  Future<List<Json>> pending() async {
    if (_owner == null || _generation != AuthSession.generation) return [];
    return records(jsonDecode(await PrivateCache.read(_queueKey) ?? '[]'));
  }

  Future<void> _save(List<Json> queue) async {
    if (_owner == null) throw const SessionExpired();
    if (queue.isEmpty) {
      await PrivateCache.delete(_queueKey);
    } else {
      await PrivateCache.write(_queueKey, jsonEncode(queue));
    }
  }

  Future<T> _serializeQueue<T>(Future<T> Function() operation) async {
    final result = (_queueOperations[_queueKey] ?? Future.value()).then((_) {
      if (_owner == null || _generation != AuthSession.generation) {
        throw const SessionExpired();
      }
      return operation();
    });
    final tail =
        result.then<void>((_) {}, onError: (Object _, StackTrace __) {});
    _queueOperations[_queueKey] = tail;
    try {
      return await result;
    } finally {
      if (identical(_queueOperations[_queueKey], tail)) {
        _queueOperations.remove(_queueKey);
      }
    }
  }

  // Persist before sending; the same UUID survives timeouts and restarts.
  Future<bool> submit(String path, Json payload) => _serializeQueue(() async {
        final queue = await pending();
        final entry = {
          'path': path,
          'payload': {...payload, 'request_id': newRequestId()},
          'at': DateTime.now().toUtc().toIso8601String()
        };
        queue.add(entry);
        await _save(queue);
        try {
          while (queue.isNotEmpty) {
            final next = queue.first;
            if (DateTime.now().difference(DateTime.parse(next['at'])).inHours >=
                24) {
              throw TripApiException(
                  'Có thao tác quá 24 giờ. Kiểm tra danh sách chờ trước khi đồng bộ.');
            }
            await _request('POST', next['path'],
                Map<String, dynamic>.from(next['payload']));
            queue.removeAt(0);
            await _save(queue);
          }
          return true;
        } on TripApiException catch (e) {
          if (e.retryable) return false;
          if (queue.isNotEmpty && identical(queue.first, entry)) {
            queue.remove(entry);
          }
          await _save(queue);
          rethrow;
        } on TimeoutException {
          return false;
        } on http.ClientException {
          return false;
        }
      });

  Future<void> sync() => _serializeQueue(() async {
        final queue = await pending();
        while (queue.isNotEmpty) {
          final entry = queue.first;
          if (DateTime.now().difference(DateTime.parse(entry['at'])).inHours >=
              24) {
            throw TripApiException(
                'Có thao tác quá 24 giờ. Kiểm tra và xóa thao tác cũ trước khi đồng bộ.');
          }
          await _request('POST', entry['path'],
              Map<String, dynamic>.from(entry['payload']));
          queue.removeAt(0);
          await _save(queue);
        }
      });

  Future<void> discardPending() => _serializeQueue(() => _save([]));
  Future<void> discard(String requestId) => _serializeQueue(() async {
        final queue = await pending();
        queue.removeWhere(
            (entry) => entry['payload']['request_id'] == requestId);
        await _save(queue);
      });

  Future<Json> start(int id) async {
    final response = await _request('POST', 'guide/schedules/$id/start/', {});
    final schedule = response['data'];
    if (schedule is! Json) {
      throw TripApiException(
          'Máy chủ trả thông tin chuyến bắt đầu không hợp lệ.');
    }
    return schedule;
  }

  Future<void> finish(int id, String report) async {
    await _request(
        'POST', 'guide/schedules/$id/finish/', {'trip_report': report});
  }

  Future<bool> attendance(int id, int person, String stage, String status,
          {int? checkpoint, String note = ''}) =>
      submit('guide/schedules/$id/attendance/', {
        'participant_id': person,
        'attendance_stage': stage,
        'participant_status': status,
        'checkpoint_id': checkpoint,
        'note': note
      });
  Future<void> updatePerson(int id, int person, Json data) async {
    await _request('PATCH', 'guide/schedules/$id/participants/$person/', data);
  }

  Future<bool> event(int id, Json data) => submit('field/$id/', data);
  Future<void> handleSupport(int id, int event, String status) async {
    await _request('PATCH', 'field/$id/support/$event/', {'status': status});
  }

  Future<String?> position(int id, Json data, {required bool consent}) async {
    if (!consent) return null;
    final response = await _request('POST', 'field/$id/', {
      ...data,
      'kind': 'position',
      'consent': consent,
      'request_id': newRequestId()
    });
    final event = response['data'];
    final payload = event is Map ? event['payload'] : null;
    final arrival = payload is Map ? payload['checkpoint_arrival'] : null;
    return arrival is Map ? arrival['checkpoint_name'] as String? : null;
  }

  Future<void> stopSharing(int id) async {
    await _request('DELETE', 'field/$id/');
  }
}
