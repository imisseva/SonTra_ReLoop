import '../constants/app_config.dart';

/// Resolve server media against the same host that the app uses for its API.
String resolveMediaUrl(dynamic value) {
  if (value is! String || value.trim().isEmpty) return '';
  final raw = value.trim();
  final uri = Uri.tryParse(raw);
  if (uri == null) return '';
  final base = Uri.parse(Appconfig.baseUrl);
  if (!uri.hasScheme && !raw.startsWith('//')) {
    return base.resolve('/${raw.replaceFirst(RegExp(r'^/+'), '')}').toString();
  }
  if (uri.path.startsWith('/media/') &&
      const ['localhost', '127.0.0.1', '0.0.0.0', '10.0.2.2', '::1']
          .contains(uri.host)) {
    return base
        .replace(
            path: uri.path,
            query: uri.hasQuery ? uri.query : null,
            fragment: uri.hasFragment ? uri.fragment : null)
        .toString();
  }
  return raw.startsWith('//') ? '${base.scheme}:$raw' : raw;
}
