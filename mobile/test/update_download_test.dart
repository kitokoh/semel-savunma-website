import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/stock_api.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const apk = 'application/vnd.android.package-archive';
  late Directory dir;
  late File file;
  setUp(() async {
    dir = await Directory.systemTemp.createTemp('semel-update-');
    file = File('${dir.path}/update.apk');
    FlutterSecureStorage.setMockInitialValues({});
  });
  tearDown(() async {
    if (await file.exists()) await file.delete();
    await dir.delete();
  });
  ResponseBody reply(int status, {String type = apk, int size = 4}) =>
      ResponseBody(
        Stream.fromIterable([
          Uint8List.fromList([80, 75]),
          Uint8List.fromList([3, 4]),
        ]),
        status,
        headers: {
          'content-type': [type],
          'content-length': ['$size'],
        },
      );
  Matcher failure(String key) =>
      throwsA(isA<UpdateFailure>().having((e) => e.key, 'key', key));
  test('Only complete APK transfers replace the cache', () async {
    final progress = <double>[];
    await saveUpdate(reply(200), file, progress.add);
    expect(progress, [0.5, 1]);
    expect(await file.readAsBytes(), [80, 75, 3, 4]);
    expect(await dir.list().length, 1);
  });
  test(
    'A denial, redirect, HTML or missing bytes never become an installer',
    () async {
      await file.writeAsString('untouched');
      for (final response in [
        reply(401),
        reply(403),
        reply(404),
        reply(302),
        reply(206),
        reply(200, type: 'text/html'),
        reply(200, size: 0),
        reply(200, size: 2),
        reply(200, size: 7),
        reply(200, size: 201326593),
      ]) {
        final key = switch (response.statusCode) {
          401 => 'updateLogin',
          403 => 'updateDenied',
          _ => 'updateUnavailable',
        };
        await expectLater(saveUpdate(response, file, (_) {}), failure(key));
        expect(await file.readAsString(), 'untouched');
        expect(await dir.list().length, 1);
      }
    },
  );
  test('Unsupported installations and missing sessions never start an HTTP transfer', () async {
    for (final flavor in ['client', 'stock', 'other']) {
      Future<void> download(StockApi api) => api.downloadUpdate(
        flavor: flavor,
        target: file,
        cancel: CancelToken(),
        progress: (_) {},
      );
      await expectLater(
        download(StockApi(baseUrl: 'https://example.test')),
        failure('updateUnavailable'),
      );
      await expectLater(
        download(StockApi(baseUrl: 'https://semelsavunma.com.tr')),
        failure(flavor == 'other' ? 'updateIncompatible' : 'updateLogin'),
      );
      expect(await file.exists(), isFalse);
    }
  });
  test(
    'Installation and recovery instructions exist in all four languages',
    () {
      for (final key in [
        'updateInstall',
        'updateExplanation',
        'updateLogin',
        'updateDenied',
        'updatePermission',
        'updateOpened',
      ]) {
        final values = AppStrings.supportedLocales
            .map((locale) => AppStrings(locale.languageCode)[key])
            .toSet();
        expect(values.length, 4);
        expect(values, isNot(contains(key)));
      }
    },
  );
}
