import 'package:flutter/material.dart';

import '../../auth/data/services/auth_session.dart';
import '../../dashboard/theme/user_eco_theme.dart';
import '../../profile/data/profile_repository.dart';
import '../../profile/pages/profile_phone_dialog.dart';
import '../../profile/widgets/profile_avatar.dart';
import '../theme/guide_theme.dart';

class GuideProfilePage extends StatelessWidget {
  const GuideProfilePage({super.key, this.onOpenSettings, this.onLogout});

  final VoidCallback? onOpenSettings;
  final VoidCallback? onLogout;

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: EcoColors.background,
        body: Column(
          children: [
            EcoPageHeader(
              title: 'Thông tin cá nhân',
              subtitle: 'Hồ sơ hướng dẫn viên',
              onBack: () => Navigator.of(context).pop(),
            ),
            Expanded(
              child: GuideProfileContent(
                onOpenSettings: onOpenSettings,
                onLogout: onLogout,
              ),
            ),
          ],
        ),
      );
}

class GuideProfileContent extends StatefulWidget {
  const GuideProfileContent({
    super.key,
    this.onOpenSettings,
    this.onLogout,
    this.repository = const ProfileRepository(),
  });

  final VoidCallback? onOpenSettings;
  final VoidCallback? onLogout;
  final ProfileRepository repository;

  @override
  State<GuideProfileContent> createState() => _GuideProfileContentState();
}

class _GuideProfileContentState extends State<GuideProfileContent> {
  String? _phone = AuthSession.userPhone;

  Future<void> _editPhone() async {
    final saved = await showDialog<bool>(
      context: context,
      builder: (_) => ProfilePhoneDialog(repository: widget.repository),
    );
    if (saved == true && mounted) {
      setState(() => _phone = AuthSession.userPhone);
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = (AuthSession.userName ?? '').trim();
    final displayName = name.isEmpty ? 'Hướng dẫn viên Sơn Trà' : name;
    final email = (AuthSession.userEmail ?? '').trim();
    final phone = (_phone ?? AuthSession.userPhone ?? '').trim();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        EcoCard(
          radius: EcoRadii.cardLarge,
          padding: const EdgeInsets.all(18),
          child: Row(
            children: [
              const ProfileAvatar(),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      displayName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: EcoColors.text,
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    if (email.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        email,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: EcoColors.secondaryText,
                          fontSize: 12.5,
                        ),
                      ),
                    ],
                    const SizedBox(height: 8),
                    const EcoStatusBadge(
                      label: 'Hướng dẫn viên Dẫn đoàn',
                      icon: Icons.verified_user_outlined,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        const EcoSectionHeader(title: 'Thông tin cá nhân'),
        const SizedBox(height: 10),
        EcoCard(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              _GuideProfileField(
                icon: Icons.badge_outlined,
                label: 'Họ và tên',
                value: AuthSession.userName,
              ),
              const Divider(height: 1, color: GuideColors.border),
              _GuideProfileField(
                icon: Icons.email_outlined,
                label: 'Email',
                value: AuthSession.userEmail,
              ),
              const Divider(height: 1, color: GuideColors.border),
              _GuideProfileField(
                icon: Icons.phone_outlined,
                label: 'Số điện thoại',
                value: phone,
                onEdit: _editPhone,
              ),
              const Divider(height: 1, color: GuideColors.border),
              const _GuideProfileField(
                icon: Icons.hiking_rounded,
                label: 'Vai trò',
                value: 'Hướng dẫn viên',
              ),
            ],
          ),
        ),
        if (widget.onOpenSettings != null || widget.onLogout != null) ...[
          const SizedBox(height: 18),
          const EcoSectionHeader(title: 'Hệ thống & Tài khoản'),
          const SizedBox(height: 10),
          EcoCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                if (widget.onOpenSettings != null)
                  _GuideActionTile(
                    icon: Icons.settings_outlined,
                    title: 'Cài đặt ứng dụng',
                    subtitle: 'Tùy chỉnh thông báo & hiển thị',
                    onTap: widget.onOpenSettings!,
                  ),
                if (widget.onOpenSettings != null && widget.onLogout != null)
                  const Divider(height: 1, color: GuideColors.border),
                if (widget.onLogout != null)
                  _GuideActionTile(
                    icon: Icons.logout_rounded,
                    title: 'Đăng xuất',
                    subtitle: 'Thoát khỏi phiên đăng nhập hiện tại',
                    destructive: true,
                    onTap: widget.onLogout!,
                  ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _GuideProfileField extends StatelessWidget {
  const _GuideProfileField({
    required this.icon,
    required this.label,
    this.value,
    this.onEdit,
  });

  final IconData icon;
  final String label;
  final String? value;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final textValue =
        value == null || value!.trim().isEmpty ? 'Chưa cập nhật' : value!;
    return InkWell(
      onTap: onEdit,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: EcoColors.mintSoft,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(icon, color: EcoColors.primary, size: 19),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: const TextStyle(
                      color: EcoColors.secondaryText,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 2),
                  SelectableText(
                    textValue,
                    style: const TextStyle(
                      color: EcoColors.text,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
            if (onEdit != null) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: EcoColors.mintSoft,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Text(
                  'Cập nhật',
                  style: TextStyle(
                    color: EcoColors.primary,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _GuideActionTile extends StatelessWidget {
  const _GuideActionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.destructive = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final fg = destructive ? EcoColors.danger : EcoColors.text;
    final iconBg = destructive ? EcoColors.dangerSoft : EcoColors.mintSoft;
    final iconColor = destructive ? EcoColors.danger : EcoColors.primary;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: iconBg,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(icon, color: iconColor, size: 19),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      color: fg,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      color: EcoColors.secondaryText,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right_rounded,
              color: destructive ? EcoColors.danger : EcoColors.secondaryText,
              size: 20,
            ),
          ],
        ),
      ),
    );
  }
}
