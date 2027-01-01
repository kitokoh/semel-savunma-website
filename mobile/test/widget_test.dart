import 'package:material_ui/material_ui.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';

void main() {
  testWidgets('Login hides transport errors and clears rejected credentials', (tester) async {
    var attempts = 0;
    await tester.pumpWidget(MaterialApp(
      home: LoginScreen(
        localeCode: 'fr',
        onLocaleChanged: (_) async {},
        onLogin: (_, _) async {
          attempts++;
          throw const ApiException('loginRejected');
        },
      ),
    ));
    final fields = find.byType(TextField);
    final address = fields.first, secret = fields.last;
    await tester.enterText(address, 'invalide');
    await tester.enterText(secret, 'test');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    const s = AppStrings('fr');
    expect(attempts, 0);
    expect(find.text(s['invalidEmail']), findsOneWidget);
    expect(tester.widget<TextField>(secret).controller!.text, isEmpty);
    await tester.enterText(address, 'test@example.invalid');
    await tester.pump();
    expect(find.text(s['invalidEmail']), findsNothing);
    await tester.enterText(secret, 'test');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(attempts, 1);
    expect(find.text(s['loginRejected']), findsOneWidget);
    expect(tester.widget<TextField>(secret).controller!.text, isEmpty);
    await tester.enterText(secret, 'retry');
    await tester.pump();
    expect(find.text(s['loginRejected']), findsNothing);
  });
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
