import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../data/profile_repository.dart';

class ProfilePhoneDialog extends StatefulWidget {
  const ProfilePhoneDialog({super.key, required this.repository});

  final ProfileRepository repository;

  @override
  State<ProfilePhoneDialog> createState() => _ProfilePhoneDialogState();
}

class _ProfilePhoneDialogState extends State<ProfilePhoneDialog> {
  final _formKey = GlobalKey<FormState>();
  late final _phone = TextEditingController(text: AuthSession.userPhone);
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _confirm() async {
    if (_saving || !_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.repository.updatePhone(_phone.text);
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = '$error'.replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: !_saving,
        child: AlertDialog(
          scrollable: true,
          title: const Text('Xem lại thông tin hồ sơ'),
          content: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (AuthSession.userName case final name?)
                  Text('Họ tên: $name'),
                if (AuthSession.userEmail case final email?)
                  Text('Email: $email'),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _phone,
                  enabled: !_saving,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Số điện thoại'),
                  validator: (value) =>
                      RegExp(r'^0[0-9]{9}$').hasMatch(value?.trim() ?? '')
                          ? null
                          : 'Nhập 10 chữ số bắt đầu bằng 0.',
                ),
                if (_error != null)
                  Text(_error!,
                      style: TextStyle(
                          color: Theme.of(context).colorScheme.error)),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: _saving ? null : () => Navigator.pop(context),
              child: const Text('Hủy'),
            ),
            FilledButton(
              onPressed: _saving ? null : _confirm,
              child: Text(_saving ? 'Đang lưu…' : 'Xác minh'),
            ),
          ],
        ),
      );
}
