const canonicalUpdateHost = 'semelsavunma.com.tr';

enum AppUpdateStatus { unavailable, current, incompatible, available }

String? updateFlavor(String? package) => switch (package) {
  'com.semelsavunma.semel_stock' => 'stock',
  'com.semelsavunma.client' => 'client',
  _ => null,
};

bool _cert(Object? value) =>
    value is String &&
    value.length == 64 &&
    RegExp(r'^[0-9a-f]{64}$').hasMatch(value);

bool _version(Object? value) =>
    value is int && value > 0 && value <= 2100000000;

AppUpdateStatus evaluateAppUpdate(
  Map<Object?, Object?> installed,
  Object? manifest,
) {
  final package = installed['package'];
  if (package is! String ||
      updateFlavor(package) == null ||
      !_cert(installed['signerSha256']) ||
      !_version(installed['versionCode'])) {
    return AppUpdateStatus.incompatible;
  }
  if (manifest is! Map ||
      manifest['schema'] is! int ||
      manifest['schema'] != 1 ||
      manifest['package'] is! String ||
      !_cert(manifest['signerSha256']) ||
      !_version(manifest['versionCode'])) {
    return AppUpdateStatus.unavailable;
  }
  if (manifest['package'] != package ||
      manifest['signerSha256'] != installed['signerSha256']) {
    return AppUpdateStatus.incompatible;
  }
  return (manifest['versionCode'] as int) > (installed['versionCode'] as int)
      ? AppUpdateStatus.available
      : AppUpdateStatus.current;
}
