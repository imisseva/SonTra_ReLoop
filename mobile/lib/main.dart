import 'dart:async';

import 'package:flutter/material.dart';

import 'auth/data/services/auth_session.dart';
import 'auth/data/services/remembered_login_service.dart';
import 'auth/pages/login.dart';
import 'core/storage/private_cache.dart';
import 'landing/pages/landing_page.dart';

void main() => runApp(const MyApp());

class MyApp extends StatefulWidget {
  const MyApp({super.key});

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> {
  final _navigator = GlobalKey<NavigatorState>();
  final _messenger = GlobalKey<ScaffoldMessengerState>();

  @override
  void initState() {
    super.initState();
    AuthSession.expiredRevision.addListener(_onExpired);
    unawaited(PrivateCache.migratePreferences().catchError((Object _) {}));
    unawaited(const RememberedLoginService()
        .removeLegacyPasswords()
        .catchError((Object _) {}));
  }

  void _onExpired() {
    _navigator.currentState?.pushAndRemoveUntil(
      MaterialPageRoute<void>(
          builder: (_) => const LoginPage(restoreSession: false)),
      (route) => false,
    );
    _messenger.currentState?.showSnackBar(const SnackBar(
      content: Text('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'),
    ));
  }

  @override
  void dispose() {
    AuthSession.expiredRevision.removeListener(_onExpired);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: _navigator,
      scaffoldMessengerKey: _messenger,
      debugShowCheckedModeBanner: false,
      title: 'Son Tra Reloop',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF4E7567),
          surface: const Color(0xFFF8FAF8),
        ),
        scaffoldBackgroundColor: const Color(0xFFF8FAF8),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFFF8FAF8),
          foregroundColor: Color(0xFF26332D),
          elevation: 0,
        ),
      ),
      home: const LandingPage(),
    );
  }
}
