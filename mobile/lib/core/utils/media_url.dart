import '../constants/app_config.dart';

/// Resolve server media against the same host that the app uses for its API.
String resolveMediaUrl(dynamic value) {
  if (value is! String || value.trim().isEmpty) return '';
  final raw = value.trim();
  final uri = Uri.tryParse(raw);
  if (uri == null) return '';
  if (!uri.hasScheme && !raw.startsWith('//')) {
    return Uri.parse(Appconfig.baseUrl).resolveUri(uri).toString();
  }
  if (uri.scheme == 'data') return raw.startsWith('data:image/') ? raw : '';
  if (uri.host.isEmpty || uri.userInfo.isNotEmpty) return '';
  if (uri.path.startsWith('/media/') &&
      ['http', 'https', ''].contains(uri.scheme) &&
      const ['localhost', '127.0.0.1', '0.0.0.0', '10.0.2.2', '::1']
          .contains(uri.host)) {
    return Uri.parse(Appconfig.baseUrl)
        .replace(
            path: uri.path,
            query: uri.hasQuery ? uri.query : null,
            fragment: uri.hasFragment ? uri.fragment : null)
        .toString();
  }
  if (uri.scheme == 'https') return raw;
  if (!uri.hasScheme) return uri.replace(scheme: 'https').toString();
  return Appconfig.allowsLocalHttp(uri) ? raw : '';
}
