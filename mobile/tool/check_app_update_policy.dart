import '../lib/app_update_policy.dart';

void expect(Object? actual, Object? expected) {
  if (actual != expected) throw StateError('Expected $expected, got $actual');
}

void main() {
  const stock = 'com.semelsavunma.semel_stock';
  const client = 'com.semelsavunma.client';
  final signer = 'a' * 64;
  final other = 'b' * 64;
  expect(updateFlavor(stock), 'stock');
  expect(updateFlavor(client), 'client');
  expect(updateFlavor('example.unknown'), null);

  for (final package in [stock, client]) {
    final installed = {
      'package': package,
      'versionCode': 11,
      'signerSha256': signer,
    };
    final good = {
      'schema': 1,
      'package': package,
      'versionCode': 12,
      'signerSha256': signer,
    };
    expect(evaluateAppUpdate(installed, good), AppUpdateStatus.available);
    expect(evaluateAppUpdate(installed, null), AppUpdateStatus.unavailable);
    expect(
      evaluateAppUpdate(installed, {...good, 'schema': 2}),
      AppUpdateStatus.unavailable,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'versionCode': '12'}),
      AppUpdateStatus.unavailable,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'versionCode': 2100000001}),
      AppUpdateStatus.unavailable,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'versionCode': 11}),
      AppUpdateStatus.current,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'versionCode': 10}),
      AppUpdateStatus.current,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'package': 'wrong.package'}),
      AppUpdateStatus.incompatible,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'signerSha256': other}),
      AppUpdateStatus.incompatible,
    );
    expect(
      evaluateAppUpdate({...installed, 'signerSha256': null}, good),
      AppUpdateStatus.incompatible,
    );
    expect(
      evaluateAppUpdate(installed, {...good, 'url': 'http://other.invalid'}),
      AppUpdateStatus.available,
    ); // URL from metadata is never consumed.
  }
  print('25 update policy expectations passed.');
}
