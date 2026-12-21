import 'package:flutter/material.dart';

class GuideColors {
  GuideColors._();

  static const primary = Color(0xFF286B50);
  static const primaryDark = Color(0xFF1D523C);
  static const mint = Color(0xFFDDF1E8);
  static const mintSoft = Color(0xFFEEF7F3);
  static const background = Color(0xFFF7F9F6);
  static const surface = Color(0xFFFFFFFF);
  static const text = Color(0xFF263B32);
  static const secondaryText = Color(0xFF64736C);
  static const border = Color(0xFFE6EEE9);
  static const danger = Color(0xFFB34235);
  static const dangerSoft = Color(0xFFFCEEEB);
  static const warning = Color(0xFF946516);
  static const warningSoft = Color(0xFFFCF3E1);
  static const skeletonBase = Color(0xFFEAF0EC);
  static const skeletonHighlight = Color(0xFFF3F7F4);
}

class GuideRadii {
  GuideRadii._();

  static const double banner = 20;
  static const double card = 18;
  static const double button = 14;
  static const double pill = 999;
}

class GuideShadows {
  GuideShadows._();

  static const soft = <BoxShadow>[
    BoxShadow(
      color: Color(0x0D1A3B2E),
      blurRadius: 16,
      offset: Offset(0, 4),
    ),
  ];

  static const subtle = <BoxShadow>[
    BoxShadow(
      color: Color(0x081A3B2E),
      blurRadius: 10,
      offset: Offset(0, 2),
    ),
  ];
}

Duration guideMotionDuration(BuildContext context, [int ms = 240]) {
  return MediaQuery.disableAnimationsOf(context)
      ? Duration.zero
      : Duration(milliseconds: ms);
}
