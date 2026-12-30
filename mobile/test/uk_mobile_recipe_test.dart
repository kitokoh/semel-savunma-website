import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';

/// Recette ukrainienne sur écran étroit (#132).
///
/// Complète le contrôle statique de `docs/qa-132-uk.md` : persistance de la
/// langue après relance, date, devise et erreur dans les parcours Client et
/// Stock. Les données sont fictives et l'API est simulée (aucun réseau).
class _RecipeApi extends StockApi {
  _RecipeApi({this.warehouseRole = 'operator'});

  final String? warehouseRole;
  bool signedIn = true;
  bool failOrders = false;
  bool failSummary = false;
  int ordersCalls = 0;
  int balancesCalls = 0;
  int summaryCalls = 0;
  String savedLocale = 'uk';

  @override
  Future<String?> localPreference(String key) async =>
      key == 'locale' ? savedLocale : null;

  @override
  Future<void> setLocalPreference(String key, String value) async {
    if (key == 'locale') savedLocale = value;
  }

  @override
  Future<bool> hasSession() async => signedIn;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'auth.me':
        return {'id': 'u1', 'email': 'recette@example.test'};
      case 'inventory.me':
        if (warehouseRole == null) throw const AccessDenied('denied');
        return {'role': warehouseRole};
      case 'inventory.summary':
        summaryCalls++;
        if (failSummary) throw const ApiException('Мережа недоступна');
        return <String, dynamic>{};
      case 'inventory.movements':
        return [];
      case 'inventory.balances':
        balancesCalls++;
        return [];
      case 'inventory.products':
        return [];
      case 'inventory.settings':
        return {};
      case 'inventory.locations':
        return [];
      case 'orders.mine':
        ordersCalls++;
        if (failOrders) throw const ApiException('Мережа недоступна');
        return [
          {
            'id': 'o1',
            'reference': 'CMD-RECETTE-01',
            'status': 'shipped',
            'currency': 'EUR',
            'total': '25.00',
            'createdAt': '2026-12-10T09:00:00Z',
          },
        ];
      case 'orders.byId':
        return {
          'id': 'o1',
          'reference': 'CMD-RECETTE-01',
          'status': 'shipped',
          'currency': 'EUR',
          'total': '25.00',
          'createdAt': '2026-12-10T09:00:00Z',
          'events': [
            {
              'id': 'e1',
              'type': 'order_status',
              'status': 'shipped',
              'createdAt': '2026-12-10T09:00:00Z',
            },
          ],
          'items': [],
        };
      case 'commercialFlow.mine':
        return <dynamic>[];
      case 'clientPush.inbox':
        return <dynamic>[];
      case 'quotes.mineByEmail':
        return <dynamic>[];
      case 'support.mine':
        return [];
      default:
        throw StateError(path);
    }
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
  });

  Future<void> narrow(WidgetTester tester) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  Future<void> openClient(WidgetTester tester, _RecipeApi api) async {
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('uk'),
        supportedLocales: AppStrings.supportedLocales,
        localizationsDelegates: const [
          AppStringsDelegate(),
          ...GlobalMaterialLocalizations.delegates,
        ],
        home: ClientHome(
          api: api,
          user: const {'email': 'recette@example.test'},
          onLogout: () async {},
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('Choisir l’ukrainien le conserve après relance', (tester) async {
    await narrow(tester);
    final api = _RecipeApi()
      ..signedIn = false
      ..savedLocale = 'fr';
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.text('Se connecter'), findsWidgets);
    expect(find.text('Увійти'), findsNothing);

    await tester.tap(find.byIcon(Icons.language_rounded));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Українська').last);
    await tester.pumpAndSettle();
    expect(find.text('Увійти'), findsWidgets);
    expect(api.savedLocale, 'uk');
    expect(tester.takeException(), isNull);

    // Relance : la préférence enregistrée est relue au démarrage.
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.text('Увійти'), findsWidgets);
    expect(find.text('Se connecter'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Stock en ukrainien : barre de navigation et écran étroit', (
    tester,
  ) async {
    await narrow(tester);
    final api = _RecipeApi();
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.byType(StockHome), findsOneWidget);
    expect(find.text('Головна'), findsOneWidget);
    expect(find.text('Запаси'), findsOneWidget);
    expect(find.text('Налаштування'), findsOneWidget);

    await tester.tap(find.text('Запаси'));
    await tester.pumpAndSettle();
    expect(api.balancesCalls, greaterThan(0));
    expect(find.text('Залишки'), findsOneWidget);
    expect(find.text('Запасів немає'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('Stock en ukrainien : l’erreur de chargement reste lisible', (
    tester,
  ) async {
    await narrow(tester);
    final api = _RecipeApi()..failSummary = true;
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(api.summaryCalls, greaterThan(0));
    expect(find.textContaining('Мережа недоступна'), findsWidgets);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('Stock en ukrainien : refus d’accès magasin', (tester) async {
    await narrow(tester);
    final api = _RecipeApi(warehouseRole: null);
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.byType(WarehouseAccessNotice), findsOneWidget);
    expect(
      find.textContaining('не ввімкнено доступ до складу'),
      findsOneWidget,
    );
    expect(find.text('Спробувати ще раз'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('Client uk : le démarrage ignore les droits magasin', (tester) async {
    await narrow(tester);
    final api = _RecipeApi(warehouseRole: null);
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.byType(ClientHome), findsOneWidget);
    expect(find.byType(StockHome), findsNothing);
    expect(find.byType(WarehouseAccessNotice), findsNothing);
    expect(api.ordersCalls, greaterThan(0));
    expect(api.balancesCalls, 0);
    expect(api.summaryCalls, 0);
    expect(tester.takeException(), isNull);
  }, skip: !clientBuild);

  testWidgets('Client en ukrainien : date et devise de la commande', (
    tester,
  ) async {
    await narrow(tester);
    final api = _RecipeApi();
    await openClient(tester, api);
    expect(api.ordersCalls, greaterThan(0));
    expect(tester.takeException(), isNull);

    await tester.tap(find.textContaining('CMD-RECETTE-01').first);
    await tester.pumpAndSettle();
    expect(find.text('Відстеження замовлення'), findsWidgets);
    expect(find.textContaining('Відправлено'), findsWidgets);
    expect(find.textContaining('10.12.2026'), findsWidgets);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });

  testWidgets('Client en ukrainien : erreur de chargement des commandes', (
    tester,
  ) async {
    await narrow(tester);
    final api = _RecipeApi()..failOrders = true;
    await openClient(tester, api);
    expect(api.ordersCalls, greaterThan(0));
    expect(tester.takeException(), isNull);
    expect(find.textContaining('Мережа недоступна'), findsWidgets);
  });
}
