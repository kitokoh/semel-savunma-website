import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/app_update_policy.dart';

/// Politique de mise à jour Android (#74) : refus d'une version incompatible.
///
/// Le manifeste public ne porte que quatre champs (schéma, paquet, versionCode,
/// empreinte du certificat). Toute divergence de paquet ou de certificat est un
/// refus explicite, jamais une proposition d'installation.
void main() {
  const stockPin =
      'b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51';
  const clientPin =
      'c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35';

  Map<String, Object?> installed({
    String package = 'com.semelsavunma.semel_stock',
    String signer = stockPin,
    int versionCode = 258,
  }) => {
    'package': package,
    'signerSha256': signer,
    'versionCode': versionCode,
  };

  Map<String, Object?> manifest({
    String package = 'com.semelsavunma.semel_stock',
    String signer = stockPin,
    int versionCode = 259,
  }) => {
    'schema': 1,
    'package': package,
    'signerSha256': signer,
    'versionCode': versionCode,
  };

  test('propose une version strictement plus récente du même signataire', () {
    expect(
      evaluateAppUpdate(installed(), manifest()),
      AppUpdateStatus.available,
    );
    expect(
      evaluateAppUpdate(installed(), manifest(versionCode: 258)),
      AppUpdateStatus.current,
    );
    expect(
      evaluateAppUpdate(installed(), manifest(versionCode: 257)),
      AppUpdateStatus.current,
    );
  });

  test('refuse un manifeste signé par un autre certificat', () {
    expect(
      evaluateAppUpdate(installed(), manifest(signer: clientPin)),
      AppUpdateStatus.incompatible,
    );
  });

  test('refuse un manifeste destiné à l’autre application', () {
    expect(
      evaluateAppUpdate(
        installed(),
        manifest(package: 'com.semelsavunma.client', signer: clientPin),
      ),
      AppUpdateStatus.incompatible,
    );
  });

  test('refuse une installation dont le paquet ou le certificat est inconnu', () {
    expect(
      evaluateAppUpdate(installed(package: 'com.example.other'), manifest()),
      AppUpdateStatus.incompatible,
    );
    expect(
      evaluateAppUpdate(installed(signer: 'not-a-sha256'), manifest()),
      AppUpdateStatus.incompatible,
    );
    expect(
      evaluateAppUpdate(installed(versionCode: 0), manifest()),
      AppUpdateStatus.incompatible,
    );
  });

  test('un manifeste absent ou mal formé ne propose rien', () {
    expect(evaluateAppUpdate(installed(), null), AppUpdateStatus.unavailable);
    expect(
      evaluateAppUpdate(installed(), {'schema': 2, 'package': 'x'}),
      AppUpdateStatus.unavailable,
    );
    expect(
      evaluateAppUpdate(installed(), manifest(versionCode: 0)),
      AppUpdateStatus.unavailable,
    );
  });

  test('reconnaît les deux paquets et refuse les autres', () {
    expect(updateFlavor('com.semelsavunma.semel_stock'), 'stock');
    expect(updateFlavor('com.semelsavunma.client'), 'client');
    expect(updateFlavor('com.semelsavunma.other'), isNull);
    expect(updateFlavor(null), isNull);
  });
}
