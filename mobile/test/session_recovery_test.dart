import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';

class _SessionApi extends StockApi {
  bool locked = false;
  bool saved = true;
  bool offline = false;
  bool expired = false;
  bool denied = false;
  bool warehouseOnline = false;
  int reads = 0;
  int sessionChecks = 0;
  int warehouseChecks = 0;
  int logouts = 0;
  String language = 'fr';

  @override
  Future<String?> localPreference(String key) async => language;

  @override
  Future<bool> hasSession() async {
    reads++;
    if (locked) throw StateError('private-device-error');
    return saved;
  }

  @override
  Future<void> logout() async {
    logouts++;
  }

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    expect(mutation, isFalse);
    if (path == 'auth.me') {
      sessionChecks++;
      if (offline) throw const ApiException('private-network-error');
      if (expired) throw const AccessDenied('expired');
      return {'id': 'op', 'email': 'operator@example.test'};
    }
    if (path == 'inventory.summary') return <String, dynamic>{};
    if (path == 'inventory.movements') return [];
    expect(path, 'inventory.me');
    warehouseChecks++;
    if (denied) throw const AccessDenied('Access denied');
    if (warehouseOnline) return {'role': 'operator'};
    throw const ApiException('private-network-error');
  }
}

void main() {
  for (final locale in AppStrings.supportedLocales) {
    final code = locale.languageCode;
    testWidgets('Login footer matches the installed app in $code', (
      tester,
    ) async {
      final api = _SessionApi()
        ..language = code
        ..saved = false;
      await tester.pumpWidget(SemelStockApp(api: api));
      await tester.pumpAndSettle();
      final s = AppStrings(code);
      final clientFooter =
          "${s['clientPortal'].toUpperCase()}  •  SEMEL SAVUNMA";
      expect(find.byType(LoginScreen), findsOneWidget);
      expect(
        find.text(s['loginFooter']),
        clientBuild ? findsNothing : findsOneWidget,
      );
      expect(
        find.text(clientFooter),
        clientBuild ? findsOneWidget : findsNothing,
      );
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('An unreadable session can recover without logging out', (
    tester,
  ) async {
    final api = _SessionApi()..locked = true;
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(
      find.textContaining('Impossible de lire la session'),
      findsOneWidget,
    );
    expect(find.textContaining('private-device-error'), findsNothing);
    expect(find.byType(LoginScreen), findsNothing);
    expect(api.sessionChecks, 0);
    api
      ..locked = false
      ..saved = false;
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(api.logouts, 0);
    expect(api.reads, 2);
  });

  testWidgets('Offline is different from an expired session', (tester) async {
    final api = _SessionApi()..offline = true;
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.textContaining('momentanément indisponible'), findsOneWidget);
    expect(find.textContaining('private-network-error'), findsNothing);
    expect(find.byType(LoginScreen), findsNothing);
    api
      ..offline = false
      ..expired = true;
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(api.sessionChecks, 2);
    expect(api.warehouseChecks, 0);
    expect(api.logouts, 0);
    expect(find.byType(LoginScreen), findsOneWidget);
  });

  testWidgets('Retry checks the warehouse permission again', (tester) async {
    final api = _SessionApi();
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.textContaining('momentanément indisponible'), findsOneWidget);
    expect(find.textContaining('private-network-error'), findsNothing);
    expect(find.text('operator@example.test'), findsOneWidget);
    api.denied = true;
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.textContaining('n’a pas accès au magasin'), findsOneWidget);
    expect(find.byType(StockHome), findsNothing);
    expect(api.warehouseChecks, 2);
    expect(api.logouts, 0);
  }, skip: clientBuild);

  testWidgets('Recovery restores the correct pending stock movements', (
    tester,
  ) async {
    const pending = '[{"operationId":"kept"}]';
    const key = 'semel_pending_operations_v1_op';
    FlutterSecureStorage.setMockInitialValues({
      key: pending,
      'semel_pending_operations_v1_other': '[{"operationId":"other"}]',
    });
    await tester.binding.setSurfaceSize(const Size(400, 1000));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final api = _SessionApi();
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    api.warehouseOnline = true;
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.byType(StockHome), findsOneWidget);
    expect(find.byType(WarehouseAccessNotice), findsNothing);
    expect((await api.pendingOperations()).single['operationId'], 'kept');
    expect(await const FlutterSecureStorage().read(key: key), pending);
    expect(api.logouts, 0);
  }, skip: clientBuild);

  for (final label in {
    'fr': 'Réessayer',
    'en': 'Try again',
    'uk': 'Спробувати ще раз',
    'tr': 'Tekrar dene',
  }.entries) {
    testWidgets('Recovery fits a narrow screen in ${label.key}', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final api = _SessionApi()
        ..language = label.key
        ..locked = true;
      await tester.pumpWidget(SemelStockApp(api: api));
      await tester.pumpAndSettle();
      expect(find.text(label.value), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
