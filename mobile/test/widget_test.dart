import 'package:material_ui/material_ui.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';

void main() {
  test('Saved language takes precedence over the device language', () {
    expect(AppStrings.resolveLocale('uk', [const Locale('tr')]), 'uk');
  });

  test('First supported device language is used without a saved choice', () {
    expect(
      AppStrings.resolveLocale(null, [
        const Locale('de'),
        const Locale('tr', 'TR'),
      ]),
      'tr',
    );
  });

  test('Unsupported saved and device languages use the existing fallback', () {
    expect(AppStrings.resolveLocale('de', [const Locale('de')]), 'fr');
  });

  testWidgets('Semel app renders its startup shell', (
    WidgetTester tester,
  ) async {
    FlutterSecureStorage.setMockInitialValues({});
    await tester.pumpWidget(const SemelStockApp());
    await tester.pumpAndSettle();
    expect(find.byType(LoginScreen), findsOneWidget);
    const expected = String.fromEnvironment('EXPECTED_APP');
    if (expected.isNotEmpty) expect(clientBuild, expected == 'client');
    expect(find.text('Semel Client'), clientBuild ? findsOneWidget : findsNothing);
  });

  testWidgets(
    'Warehouse access failures stay visible with account and version',
    (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('fr'),
          supportedLocales: AppStrings.supportedLocales,
          localizationsDelegates: const [
            AppStringsDelegate(),
            ...GlobalMaterialLocalizations.delegates,
          ],
          home: WarehouseAccessNotice(
            identity: const {
              'user': {'email': 'warehouse@example.com'},
              'inventoryDenied': true,
            },
            error: 'Accès refusé',
            onLogout: () async {},
          ),
        ),
      );
      await tester.pump();

      expect(find.textContaining('n’a pas accès au magasin'), findsOneWidget);
      expect(find.text('warehouse@example.com'), findsOneWidget);
      expect(find.text('Accès refusé'), findsOneWidget);
      expect(find.textContaining('local · Build dev'), findsOneWidget);
    },
  );
}
