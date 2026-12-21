import 'package:flutter/material.dart';

import '../theme/user_eco_theme.dart';

class DashboardBottomNavigation extends StatelessWidget {
  const DashboardBottomNavigation(
      {super.key, required this.selectedIndex, required this.onChanged});

  final int selectedIndex;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: EcoColors.surface,
        border: Border(top: BorderSide(color: EcoColors.border)),
        boxShadow: [
          BoxShadow(
            color: Color(0x0A1A2E24),
            blurRadius: 12,
            offset: Offset(0, -3),
          ),
        ],
      ),
      child: BottomNavigationBar(
        currentIndex: selectedIndex,
        onTap: onChanged,
        type: BottomNavigationBarType.fixed,
        backgroundColor: EcoColors.surface,
        elevation: 0,
        selectedItemColor: EcoColors.primary,
        unselectedItemColor: EcoColors.secondaryText,
        selectedFontSize: 11,
        unselectedFontSize: 11,
        selectedLabelStyle: const TextStyle(fontWeight: FontWeight.w700),
        unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.w500),
        items: const [
          BottomNavigationBarItem(
            icon: _NavIcon(icon: Icons.home_outlined, active: false),
            activeIcon: _NavIcon(icon: Icons.home_rounded, active: true),
            label: 'Trang chủ',
          ),
          BottomNavigationBarItem(
            icon: _NavIcon(icon: Icons.explore_outlined, active: false),
            activeIcon: _NavIcon(icon: Icons.explore_rounded, active: true),
            label: 'Khám phá',
          ),
          BottomNavigationBarItem(
            icon: _NavIcon(
                icon: Icons.check_circle_outline_rounded, active: false),
            activeIcon:
                _NavIcon(icon: Icons.check_circle_rounded, active: true),
            label: 'Nhiệm vụ',
          ),
          BottomNavigationBarItem(
            icon: _NavIcon(icon: Icons.card_giftcard_outlined, active: false),
            activeIcon:
                _NavIcon(icon: Icons.card_giftcard_rounded, active: true),
            label: 'Đổi thưởng',
          ),
          BottomNavigationBarItem(
            icon: _NavIcon(icon: Icons.person_outline_rounded, active: false),
            activeIcon: _NavIcon(icon: Icons.person_rounded, active: true),
            label: 'Hồ sơ',
          ),
        ],
      ),
    );
  }
}

class _NavIcon extends StatelessWidget {
  const _NavIcon({required this.icon, required this.active});

  final IconData icon;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: ecoMotionDuration(context, 200),
      margin: const EdgeInsets.only(bottom: 3),
      padding: EdgeInsets.symmetric(
        horizontal: active ? 14 : 8,
        vertical: 4,
      ),
      decoration: BoxDecoration(
        color: active ? EcoColors.mint : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Icon(icon, size: 22),
    );
  }
}
