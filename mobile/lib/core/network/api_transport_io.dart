import 'dart:convert';
import 'dart:io';

import 'package:http/io_client.dart';

IOClient createApiTransport() {
  // Base64-encoded PEM bundle containing the deployment's current and backup
  // trust anchors. When supplied, the backend transport trusts only this set.
  const bundle = String.fromEnvironment('API_TRUSTED_CERTIFICATES');
  final SecurityContext? context;
  if (bundle.isEmpty) {
    context = null;
  } else {
    context = SecurityContext(withTrustedRoots: false)
      ..setTrustedCertificatesBytes(base64Decode(bundle));
  }
  return IOClient(HttpClient(context: context)
    ..connectionTimeout = const Duration(seconds: 15));
}
