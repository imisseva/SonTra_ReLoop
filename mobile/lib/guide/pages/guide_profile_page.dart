import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../../profile/widgets/profile_avatar.dart';
import '../theme/guide_theme.dart';

class GuideProfilePage extends StatelessWidget {
  const GuideProfilePage({super.key, this.onOpenSettings, this.onLogout});

  final VoidCallback? onOpenSettings;
  final VoidCallback? onLogout;

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: GuideColors.background,
        appBar: AppBar(
          backgroundColor: GuideColors.surface,
          foregroundColor: GuideColors.text,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          title: const Text(
            'Thông tin cá nhân',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
          ),
          bottom: const PreferredSize(
            preferredSize: Size.fromHeight(1),
            child: Divider(height: 1, thickness: 1, color: GuideColors.border),
          ),
        ),
        body: GuideProfileContent(
          onOpenSettings: onOpenSettings,
          onLogout: onLogout,
        ),
      );
}

class GuideProfileContent extends StatelessWidget {
  const GuideProfileContent({
    super.key,
    this.onOpenSettings,
    this.onLogout,
  });

  final VoidCallback? onOpenSettings;
  final VoidCallback? onLogout;

  @override
  Widget build(BuildContext context) {
    final name = (AuthSession.userName ?? '').trim();
    final displayName = name.isEmpty ? 'Hướng dẫn viên Sơn Trà' : name;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 28),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: GuideColors.surface,
            borderRadius: BorderRadius.circular(GuideRadii.card),
            border: Border.all(color: GuideColors.border),
            boxShadow: GuideShadows.soft,
          ),
          child: Column(
            children: [
              const ProfileAvatar(),
              const SizedBox(height: 12),
              Text(
                displayName,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: GuideColors.text,
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 6),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                decoration: BoxDecoration(
                  color: GuideColors.mint,
                  borderRadius: BorderRadius.circular(GuideRadii.pill),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.verified_user_outlined,
                      size: 14,
                      color: GuideColors.primary,
                    ),
                    SizedBox(width: 6),
                    Text(
                      'Hướng dẫn viên Dẫn đoàn',
                      style: TextStyle(
                        color: GuideColors.primary,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Container(
          decoration: BoxDecoration(
            color: GuideColors.surface,
            borderRadius: BorderRadius.circular(GuideRadii.card),
            border: Border.all(color: GuideColors.border),
            boxShadow: GuideShadows.subtle,
          ),
          child: Column(
            children: [
              _ProfileField(
                icon: Icons.badge_outlined,
                label: 'Họ và tên',
                value: AuthSession.userName,
              ),
              const Divider(height: 1, color: GuideColors.border),
              _ProfileField(
                icon: Icons.email_outlined,
                label: 'Email',
                value: AuthSession.userEmail,
              ),
              const Divider(height: 1, color: GuideColors.border),
              _ProfileField(
                icon: Icons.phone_outlined,
                label: 'Số điện thoại',
                value: AuthSession.userPhone,
              ),
              const Divider(height: 1, color: GuideColors.border),
              const _ProfileField(
                icon: Icons.hiking_rounded,
                label: 'Vai trò',
                value: 'Hướng dẫn viên',
              ),
            ],
          ),
        ),
        if (onOpenSettings != null || onLogout != null) ...[
          const SizedBox(height: 16),
          Container(
            decoration: BoxDecoration(
              color: GuideColors.surface,
              borderRadius: BorderRadius.circular(GuideRadii.card),
              border: Border.all(color: GuideColors.border),
              boxShadow: GuideShadows.subtle,
            ),
            child: Column(
              children: [
                if (onOpenSettings != null)
                  ListTile(
                    contentPadding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.vertical(
                        top: const Radius.circular(GuideRadii.card),
                        bottom: Radius.circular(
                          onLogout == null ? GuideRadii.card : 0,
                        ),
                      ),
                    ),
                    leading: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: GuideColors.mint,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.settings_outlined,
                        color: GuideColors.primary,
                        size: 20,
                      ),
                    ),
                    title: const Text(
                      'Cài đặt ứng dụng',
                      style: TextStyle(
                        color: GuideColors.text,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    trailing: const Icon(
                      Icons.chevron_right_rounded,
                      color: GuideColors.secondaryText,
                    ),
                    onTap: onOpenSettings,
                  ),
                if (onOpenSettings != null && onLogout != null)
                  const Divider(height: 1, color: GuideColors.border),
                if (onLogout != null)
                  ListTile(
                    contentPadding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.vertical(
                        top: Radius.circular(
                          onOpenSettings == null ? GuideRadii.card : 0,
                        ),
                        bottom: const Radius.circular(GuideRadii.card),
                      ),
                    ),
                    leading: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: GuideColors.dangerSoft,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.logout_rounded,
                        color: GuideColors.danger,
                        size: 20,
                      ),
                    ),
                    title: const Text(
                      'Đăng xuất',
                      style: TextStyle(
                        color: GuideColors.danger,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    trailing: const Icon(
                      Icons.chevron_right_rounded,
                      color: GuideColors.danger,
                    ),
                    onTap: onLogout,
                  ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _ProfileField extends StatelessWidget {
  const _ProfileField({required this.icon, required this.label, this.value});

  final IconData icon;
  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    final textValue =
        value == null || value!.trim().isEmpty ? 'Chưa cập nhật' : value!;
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      leading: Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: GuideColors.mintSoft,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Icon(icon, color: GuideColors.primary, size: 20),
      ),
      title: Text(
        label,
        style: const TextStyle(
          color: GuideColors.secondaryText,
          fontSize: 12,
          fontWeight: FontWeight.w500,
        ),
      ),
      subtitle: Padding(
        padding: const EdgeInsets.only(top: 2),
        child: SelectableText(
          textValue,
          style: const TextStyle(
            color: GuideColors.text,
            fontSize: 14.5,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}
