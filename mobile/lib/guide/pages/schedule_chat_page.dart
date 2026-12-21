import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '../../auth/data/services/auth_session.dart';
import '../../core/constants/app_config.dart';
import '../../profile/widgets/public_identity.dart';
import '../domain/trip.dart';
import '../theme/guide_theme.dart';

class ScheduleChatPage extends StatefulWidget {
  const ScheduleChatPage({super.key, required this.scheduleId, this.client});

  final int scheduleId;
  final http.Client? client;

  @override
  State<ScheduleChatPage> createState() => _ScheduleChatPageState();
}

class _ScheduleChatPageState extends State<ScheduleChatPage> {
  final _draft = TextEditingController();
  late final _client = widget.client ?? http.Client();
  final _messages = <int, Json>{};
  late final Timer _poll;
  int? _nextBefore;
  String? _title;
  String? _error;
  bool _loading = false;
  bool _sending = false;

  Uri get _url => Uri.parse(Appconfig.scheduleChatUrl(widget.scheduleId));

  @override
  void initState() {
    super.initState();
    _load();
    _poll = Timer.periodic(const Duration(seconds: 5), (_) {
      if (WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed &&
          ModalRoute.of(context)?.isCurrent == true) {
        _load();
      }
    });
  }

  @override
  void dispose() {
    _poll.cancel();
    if (widget.client == null) _client.close();
    _draft.dispose();
    super.dispose();
  }

  Json _data(http.Response response) {
    if ([401, 403, 404].contains(response.statusCode) && mounted) {
      setState(() {
        _messages.clear();
        _nextBefore = null;
        _title = null;
      });
    }
    if (response.statusCode >= 500) {
      throw Exception('Máy chủ chat đang gặp sự cố. Vui lòng thử lại.');
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      String? message;
      try {
        final json = jsonDecode(utf8.decode(response.bodyBytes));
        if (json is Map) {
          final error = json['error'];
          final detail =
              json['detail'] ?? (error is Map ? error['detail'] : null);
          if (detail is String) message = detail;
        }
      } on FormatException {
        // The backend may be temporarily unavailable and return HTML.
      }
      throw Exception(message ?? 'Không kết nối được với nhóm chat.');
    }
    final json = jsonDecode(utf8.decode(response.bodyBytes)) as Map;
    return Map<String, dynamic>.from(json['data'] as Map);
  }

  Future<void> _load({int? before}) async {
    if (_loading || !mounted) return;
    setState(() => _loading = true);
    try {
      final url = before == null
          ? _url
          : _url.replace(queryParameters: {'before': '$before'});
      final response = await _client
          .get(url, headers: AuthSession.headers)
          .timeout(const Duration(seconds: 12));
      if (!mounted) return;
      final page = _data(response);
      final messages = records(page['messages']);
      setState(() {
        if (_messages.isEmpty || before != null) {
          _nextBefore = page['next_before'] as int?;
        }
        for (final message in messages) {
          _messages[integer(message['id'])] = message;
        }
        _title = text(page['title']);
        _error = null;
      });
    } catch (error) {
      if (mounted) {
        setState(() => _error = '$error'.replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    final content = _draft.text.trim();
    if (_sending || _title == null || content.isEmpty) return;
    setState(() => _sending = true);
    try {
      final response = await _client
          .post(
            _url,
            headers: AuthSession.headers,
            body: jsonEncode({'content': content}),
          )
          .timeout(const Duration(seconds: 12));
      if (!mounted) return;
      _data(response);
      _draft.clear();
      await _load();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('$error'.replaceFirst('Exception: ', '')),
        ));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  bool _isSystemMessage(Json message) {
    return message['message_type'] == 'system_message' ||
        message['sender_type'] == 'system' ||
        message['is_departure_notice'] == true;
  }

  String _formatStamp(BuildContext context, dynamic rawDate) {
    final date = DateTime.tryParse(text(rawDate))?.toLocal();
    if (date == null) return '';
    return '${MaterialLocalizations.of(context).formatShortDate(date)} '
        '${MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay.fromDateTime(date))}';
  }

  @override
  Widget build(BuildContext context) {
    final ids = _messages.keys.toList()..sort((a, b) => b.compareTo(a));
    final older = _nextBefore;
    return Scaffold(
      backgroundColor: GuideColors.background,
      appBar: AppBar(
        backgroundColor: GuideColors.surface,
        foregroundColor: GuideColors.text,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(
          _title ?? 'Chat đoàn',
          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        ),
        actions: [
          IconButton(
            onPressed: _loading ? null : () => _load(),
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Cập nhật tin nhắn',
          ),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: GuideColors.border),
        ),
      ),
      body: SafeArea(
        child: Column(
          children: [
            if (_error != null)
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 120),
                child: Container(
                  width: double.infinity,
                  margin: const EdgeInsets.fromLTRB(12, 10, 12, 0),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: GuideColors.dangerSoft,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: SingleChildScrollView(
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        color: GuideColors.danger,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ),
              ),
            if (_loading && _title == null)
              const LinearProgressIndicator(color: GuideColors.primary),
            Expanded(
              child: ids.isEmpty && _title != null
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'Chưa có tin nhắn. Hãy chào mọi người!',
                          style: TextStyle(color: GuideColors.secondaryText),
                        ),
                      ),
                    )
                  : ListView.builder(
                      reverse: true,
                      padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
                      itemCount: ids.length + (older == null ? 0 : 1),
                      itemBuilder: (context, index) {
                        if (index == ids.length) {
                          return TextButton(
                            onPressed:
                                _loading ? null : () => _load(before: older),
                            child: const Text('Xem tin cũ hơn'),
                          );
                        }
                        final message = _messages[ids[index]]!;
                        final stamp =
                            _formatStamp(context, message['created_at']);
                        if (_isSystemMessage(message)) {
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: _SystemMessageCard(
                              message: message,
                              timestamp: stamp,
                            ),
                          );
                        }
                        final sender = message['sender'] is Map
                            ? Map<String, dynamic>.from(
                                message['sender'] as Map)
                            : <String, dynamic>{
                                'name': message['sender_name'],
                                'sender_type': message['sender_type'],
                              };
                        final mine = message['is_mine'] == true;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: _MemberMessageBubble(
                            message: message,
                            sender: sender,
                            mine: mine,
                            timestamp: stamp,
                          ),
                        );
                      },
                    ),
            ),
            if (_title != null)
              Container(
                decoration: const BoxDecoration(
                  color: GuideColors.surface,
                  border: Border(top: BorderSide(color: GuideColors.border)),
                ),
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: TextField(
                        hintLocales: const [
                          Locale('vi', 'VN'),
                          Locale('en', 'US'),
                        ],
                        controller: _draft,
                        enabled: !_sending,
                        minLines: 1,
                        maxLines: 4,
                        maxLength: 2000,
                        decoration: InputDecoration(
                          hintText: 'Nhắn với đoàn',
                          counterText: '',
                          filled: true,
                          fillColor: GuideColors.background,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 11,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(18),
                            borderSide:
                                const BorderSide(color: GuideColors.border),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(18),
                            borderSide:
                                const BorderSide(color: GuideColors.border),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(18),
                            borderSide: const BorderSide(
                              color: GuideColors.primary,
                              width: 1.4,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      width: 44,
                      height: 44,
                      child: FilledButton(
                        onPressed: _sending ? null : _send,
                        style: FilledButton.styleFrom(
                          backgroundColor: GuideColors.primary,
                          foregroundColor: Colors.white,
                          padding: EdgeInsets.zero,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        child: _sending
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Tooltip(
                                message: 'Gửi tin nhắn',
                                child: Icon(Icons.send_rounded, size: 20),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _SystemMessageCard extends StatelessWidget {
  const _SystemMessageCard({
    required this.message,
    required this.timestamp,
  });

  final Json message;
  final String timestamp;

  @override
  Widget build(BuildContext context) {
    final content = text(message['content']).trim();
    final systemLabel = text(message['system_label']).isEmpty
        ? 'Thông báo tự động từ hệ thống'
        : text(message['system_label']);
    final lines = content.split('\n');
    final startsWithNumberedSection = lines.isNotEmpty &&
        RegExp(r'^\d+\.\s+').hasMatch(lines.first.trim());
    final hasCustomTitle =
        !startsWithNumberedSection && lines.length > 2 && lines.first.trim().isNotEmpty;
    final bodyText =
        hasCustomTitle ? lines.skip(1).join('\n').trim() : content;

    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: GuideColors.mintSoft,
        borderRadius: BorderRadius.circular(GuideRadii.card),
        border: Border.all(color: GuideColors.primary.withValues(alpha: 0.24)),
        boxShadow: GuideShadows.subtle,
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            decoration: const BoxDecoration(
              color: GuideColors.mint,
              border: Border(bottom: BorderSide(color: GuideColors.border)),
            ),
            child: Row(
              children: [
                Container(
                  width: 36,
                  height: 36,
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    color: GuideColors.surface,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: GuideColors.border),
                  ),
                  child: Image.asset(
                    'assets/images/logotrang1.png',
                    fit: BoxFit.contain,
                    semanticLabel: 'Logo SONTRARELOOP',
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'SONTRARELOOP',
                        style: TextStyle(
                          color: GuideColors.text,
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.3,
                        ),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        systemLabel,
                        style: const TextStyle(
                          color: GuideColors.primary,
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: GuideColors.primary,
                    borderRadius: BorderRadius.circular(GuideRadii.pill),
                  ),
                  child: const Text(
                    'Thông báo tự động',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 10.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (hasCustomTitle) ...[
                  Text(
                    lines.first.trim(),
                    style: const TextStyle(
                      color: GuideColors.text,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      height: 1.3,
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
                _SystemMessageSections(body: bodyText),
                if (timestamp.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const Divider(height: 1, color: GuideColors.border),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      const Icon(
                        Icons.schedule_rounded,
                        size: 13,
                        color: GuideColors.secondaryText,
                      ),
                      const SizedBox(width: 5),
                      Text(
                        timestamp,
                        style: const TextStyle(
                          color: GuideColors.secondaryText,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SystemMessageSections extends StatelessWidget {
  const _SystemMessageSections({required this.body});

  final String body;

  @override
  Widget build(BuildContext context) {
    final blocks = body
        .split('\n\n')
        .map((b) => b.trim())
        .where((b) => b.isNotEmpty)
        .toList();
    if (blocks.length <= 1) {
      return SelectableText(
        body,
        style: const TextStyle(
          color: GuideColors.text,
          fontSize: 13.5,
          height: 1.45,
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final (idx, block) in blocks.indexed) ...[
          if (idx > 0) const SizedBox(height: 6),
          _buildSection(block),
        ],
      ],
    );
  }

  Widget _buildSection(String block) {
    final lines = block.split('\n');
    final first = lines.first.trim();
    final isHeading = RegExp(r'^\d+\.\s+').hasMatch(first);
    if (!isHeading || lines.length == 1) {
      return SelectableText(
        block,
        style: const TextStyle(
          color: GuideColors.text,
          fontSize: 13.5,
          height: 1.45,
        ),
      );
    }
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: GuideColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: GuideColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            first,
            style: const TextStyle(
              color: GuideColors.primary,
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              height: 1.3,
            ),
          ),
          const SizedBox(height: 3),
          SelectableText(
            lines.skip(1).join('\n').trim(),
            style: const TextStyle(
              color: GuideColors.text,
              fontSize: 13,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }
}

class _MemberMessageBubble extends StatelessWidget {
  const _MemberMessageBubble({
    required this.message,
    required this.sender,
    required this.mine,
    required this.timestamp,
  });

  final Json message;
  final Json sender;
  final bool mine;
  final String timestamp;

  ({String label, Color bg, Color fg}) _roleBadge() {
    final senderType = text(message['sender_type']).isNotEmpty
        ? text(message['sender_type'])
        : text(sender['sender_type']);
    final role = text(sender['role']);
    if (senderType == 'guide' || role == 'guide') {
      return (
        label: 'Hướng dẫn viên',
        bg: GuideColors.mint,
        fg: GuideColors.primary,
      );
    }
    if (senderType == 'admin' || role == 'system_admin' || role == 'staff') {
      return (
        label: 'Ban Quản Lý',
        bg: GuideColors.warningSoft,
        fg: GuideColors.warning,
      );
    }
    return (
      label: identityRole(role),
      bg: const Color(0xFFF0F4F1),
      fg: GuideColors.secondaryText,
    );
  }

  @override
  Widget build(BuildContext context) {
    final badge = _roleBadge();
    final senderName = text(sender['name']).isEmpty
        ? 'Thành viên'
        : text(sender['name']);

    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.82,
        ),
        child: Container(
          padding: const EdgeInsets.fromLTRB(13, 10, 13, 10),
          decoration: BoxDecoration(
            color: mine ? GuideColors.primary : GuideColors.surface,
            borderRadius: BorderRadius.only(
              topLeft: const Radius.circular(18),
              topRight: const Radius.circular(18),
              bottomLeft: Radius.circular(mine ? 18 : 6),
              bottomRight: Radius.circular(mine ? 6 : 18),
            ),
            border: mine ? null : Border.all(color: GuideColors.border),
            boxShadow: GuideShadows.subtle,
          ),
          child: Column(
            crossAxisAlignment:
                mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
            children: [
              InkWell(
                onTap: () => showIdentityDetails(context, sender),
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (!mine) ...[
                        IdentityAvatar(
                          url: sender['avatar_url'] as String?,
                          radius: 15,
                        ),
                        const SizedBox(width: 8),
                      ],
                      Flexible(
                        child: Text(
                          mine ? 'Bạn' : senderName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: mine ? Colors.white : GuideColors.text,
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: mine
                              ? Colors.white.withValues(alpha: 0.2)
                              : badge.bg,
                          borderRadius: BorderRadius.circular(GuideRadii.pill),
                        ),
                        child: Text(
                          badge.label,
                          style: TextStyle(
                            color: mine ? Colors.white : badge.fg,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      if (!mine)
                        const Icon(
                          Icons.chevron_right_rounded,
                          size: 16,
                          color: GuideColors.secondaryText,
                        ),
                    ],
                  ),
                ),
              ),
              SelectableText(
                text(message['content']),
                style: TextStyle(
                  color: mine ? Colors.white : GuideColors.text,
                  fontSize: 14,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 6),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (timestamp.isNotEmpty)
                    Text(
                      timestamp,
                      style: TextStyle(
                        color: mine
                            ? Colors.white.withValues(alpha: 0.8)
                            : GuideColors.secondaryText,
                        fontSize: 11,
                      ),
                    ),
                  if (mine) ...[
                    const SizedBox(width: 6),
                    Icon(
                      Icons.done_all_rounded,
                      size: 14,
                      color: Colors.white.withValues(alpha: 0.88),
                    ),
                    const SizedBox(width: 3),
                    Text(
                      'Đã gửi',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.88),
                        fontSize: 11,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
