// Lot BL (#132) — l'ukrainien sur les deux applications (Client et Stock).
//
// Ce fichier complète `uk_mobile_recipe_test.dart` (recette d'écran étroit) :
// il couvre, en ukrainien et sur les écrans Client et Stock **existants**,
//  - la persistance de la langue entre deux démarrages ;
//  - les dates (jour/mois, heure, date cible d'une offre) ;
//  - les quantités (unités « шт. », lignes « × n », compteurs) ;
//  - les erreurs (message serveur, refus d'accès, erreur de chargement) ;
//  - l'interpolation (`{count}`, `{minutes}`) et son absence de fuite brute.
//
// Les données sont fictives (préfixe `BL-`), l'API est un double de test :
// aucun réseau, aucun envoi réel, aucun appareil.
//
// Les tests qui visent un écran propre à une variante sont marqués
// `skip: clientBuild` (Stock) ou `skip: !clientBuild` (Client), comme la
// recette existante : ils sont joués par les deux variantes de `flutter test`.
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/client/order_flow.dart';
import 'package:semel_stock/client_dossiers.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';

/// Traductions fictives de test : l'écran affiche la valeur fournie par le
/// serveur (message d'erreur), et le gabarit doit rester tel quel.
const _ukError = 'Мережа недоступна';

class _BlApi extends StockApi {
  _BlApi({this.warehouseRole = 'operator'});

  final String? warehouseRole;
  bool signedIn = true;
  bool failOrders = false;
  bool failSummary = false;
  bool failBalances = false;
  bool failOrderDetail = false;
  bool offlineMovement = false;
  int ordersCalls = 0;
  int balancesCalls = 0;
  int summaryCalls = 0;
  int movementsCalls = 0;
  int recordCalls = 0;
  String savedLocale = 'uk';

  /// File locale simulée, comme `StockApi` la conserve sur l'appareil.
  List<Map<String, dynamic>> pending = [];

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
  Future<List<Map<String, dynamic>>> pendingOperations() async => pending;

  @override
  Future<bool> hasLegacyOperations() async => false;

  @override
  Future<int> rejectedCount() async =>
      pending.where((item) => item['status'] == 'rejected').length;

  @override
  Future<int> syncOperations() async => pending.length;

  @override
  Future<void> discardRejected(String operationId) async {
    pending.removeWhere((item) => item['operationId'] == operationId);
  }

  @override
  Future<int> recordMovement(Map<String, dynamic> operation) async {
    recordCalls++;
    if (offlineMovement) {
      pending.add({...operation, 'status': 'pending'});
      return pending.length;
    }
    return 0;
  }

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'auth.me':
        return {'id': 'bl-user-1', 'email': 'recette-bl@example.test'};
      case 'inventory.me':
        if (warehouseRole == null) throw const AccessDenied('denied');
        return {'role': warehouseRole};
      case 'inventory.summary':
        summaryCalls++;
        if (failSummary) throw const ApiException(_ukError);
        return {'quantity': 48, 'references': 12, 'serials': 3, 'lots': 2, 'locations': 4};
      case 'inventory.movements':
        movementsCalls++;
        return [
          {
            'id': 'm-bl-1',
            'code': 'BL-MVT-01',
            'nameFr': 'Filtre fictif',
            'nameUk': 'Фільтр (BL)',
            'action': 'receipt',
            'quantity': 12,
            'lotCode': 'BL-LOT-7',
            'createdAt': '2026-12-10T09:00:00Z',
          },
        ];
      case 'inventory.balances':
        balancesCalls++;
        if (failBalances) throw const ApiException(_ukError);
        return [
          {
            'id': 'b-bl-1',
            'code': 'BL-BAL-01',
            'nameFr': 'Filtre fictif',
            'nameUk': 'Фільтр (BL)',
            'quantity': 48,
            'locationCode': 'BL-A1',
            'locationName': 'Zone fictive',
            'lotCode': 'BL-LOT-7',
            'updatedAt': '2026-12-10T09:00:00Z',
          },
        ];
      case 'inventory.products':
        return [
          {'id': 'p-bl-1', 'code': 'BL-PRD-01', 'nameFr': 'Filtre fictif', 'nameUk': 'Фільтр (BL)'},
        ];
      case 'products.search':
        return [
          {'id': 'p-bl-1', 'code': 'BL-PRD-01', 'nameFr': 'Filtre fictif', 'nameUk': 'Фільтр (BL)'},
        ];
      case 'inventory.settings':
        return {};
      case 'inventory.locations':
        return [];
      case 'activity':
        return [];
      case 'orders.mine':
        ordersCalls++;
        if (failOrders) throw const ApiException(_ukError);
        return [
          {
            'id': 'o-bl-1',
            'reference': 'BL-CMD-01',
            'status': 'shipped',
            'currency': 'EUR',
            'total': '25.00',
            'createdAt': '2026-12-10T09:00:00Z',
          },
        ];
      case 'orders.byId':
        if (failOrderDetail) throw const ApiException(_ukError);
        return {
          'id': 'o-bl-1',
          'reference': 'BL-CMD-01',
          'status': 'shipped',
          'currency': 'EUR',
          'total': '25.00',
          'createdAt': '2026-12-10T09:00:00Z',
          'events': [
            {
              'id': 'e-bl-1',
              'type': 'order_status',
              'status': 'shipped',
              'createdAt': '2026-12-10T09:00:00Z',
            },
          ],
          'items': [
            {
              'productCode': 'BL-PRD-01',
              'productName': 'Фільтр (BL)',
              'quantity': 3,
            },
          ],
        };
      case 'commercialFlow.mine':
        return [
          {
            'id': 'd-bl-1',
            'reference': 'BL-DOS-01',
            'createdAt': '2026-12-10T09:00:00Z',
            'offers': [
              {
                'id': 'of-bl-1',
                'number': 'BL-OFF-01',
                'revision': 1,
                'status': 'published',
                'validUntil': '2027-01-15',
                'currency': 'EUR',
                'subtotal': '25.00',
                'shippingAmount': '0.00',
                'taxAmount': '0.00',
                'total': '25.00',
                'lines': [
                  {
                    'productCode': 'BL-PRD-01',
                    'productName': 'Фільтр (BL)',
                    'quantity': 3,
                    'unitPrice': '8.33',
                    'lineTotal': '25.00',
                  },
                ],
              },
            ],
          },
        ];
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

  Future<void> openClient(WidgetTester tester, _BlApi api) async {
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
          user: const {'email': 'recette-bl@example.test'},
          onLogout: () async {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    if (!api.failOrders) {
      await tester.scrollUntilVisible(find.textContaining('BL-CMD-01'), 180,
          scrollable: find.byType(Scrollable).first);
      await tester.pumpAndSettle();
    }
  }

  Future<void> openStock(WidgetTester tester, _BlApi api) async {
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
  }

  /// L'ukrainien est relu au démarrage pour chaque variante (Client et Stock),
  /// et le français reste un choix possible qui se conserve.
  testWidgets('BL — la langue enregistrée est relue au démarrage (uk)', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openStock(tester, api);
    expect(api.savedLocale, 'uk');
    if (clientBuild) {
      expect(find.byType(ClientHome), findsOneWidget);
      expect(find.text('Кабінет клієнта'), findsWidgets);
      expect(find.text('Мої замовлення'), findsWidgets);
      expect(find.text('Головна'), findsNothing);
    } else {
      expect(find.byType(StockHome), findsOneWidget);
      expect(find.text('Головна'), findsOneWidget);
      expect(find.text('Запаси'), findsOneWidget);
    }
    expect(find.text('Se connecter'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — les deux applications ne partagent pas leurs écrans', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openStock(tester, api);
    if (clientBuild) {
      expect(find.byType(StockHome), findsNothing);
      expect(find.byType(ClientHome), findsOneWidget);
    } else {
      expect(find.byType(ClientHome), findsNothing);
      expect(find.byType(StockHome), findsOneWidget);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — Stock : changer la langue persiste et survit à la relance', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi()..savedLocale = 'fr';
    await openStock(tester, api);
    expect(find.text('Головна'), findsNothing);

    await tester.tap(find.text('Налаштування').hitTestable().evaluate().isEmpty
        ? find.byIcon(Icons.tune_rounded)
        : find.text('Налаштування'));
    await tester.pumpAndSettle();
    // Le sélecteur de langue est un DropdownButton dans les réglages.
    await tester.tap(find.byType(DropdownButton<String>).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Українська').last);
    await tester.pumpAndSettle();
    expect(api.savedLocale, 'uk');
    expect(find.text('Налаштування'), findsWidgets);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpAndSettle();
    await tester.pumpWidget(SemelStockApp(api: api));
    await tester.pumpAndSettle();
    expect(find.text('Головна'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Stock : quantités en ukrainien (unités et compteurs)', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openStock(tester, api);
    // Compteur de référence fictif : 12 références dans le résumé.
    expect(find.text('12'), findsWidgets);
    expect(find.text('Одиниць на складі'), findsOneWidget);

    await tester.tap(find.text('Запаси'));
    await tester.pumpAndSettle();
    expect(api.balancesCalls, greaterThan(0));
    // La quantité est un nombre, l'unité vient du dictionnaire uk.
    expect(find.text('48'), findsWidgets);
    expect(find.text('шт.'), findsWidgets);
    expect(find.textContaining('BL-BAL-01'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Stock : dates de mouvement et d’inventaire en ukrainien', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openStock(tester, api);
    // Dernière opération (accueil) : date jj/mm/aaaa issue de _date.
    expect(find.textContaining('BL-MVT-01'), findsOneWidget);
    expect(find.text('10/12/2026'), findsWidgets);
    expect(find.textContaining('12 шт.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Stock : une erreur serveur reste lisible et rejouable', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi()..failBalances = true;
    await openStock(tester, api);
    await tester.tap(find.text('Запаси'));
    await tester.pumpAndSettle();
    expect(api.balancesCalls, greaterThan(0));
    expect(find.textContaining(_ukError), findsWidgets);
    expect(find.byIcon(Icons.refresh), findsWidgets);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Stock : interpolation {count} et refus d’accès', (
    tester,
  ) async {
    await narrow(tester);
    // File locale : un mouvement refusé, l'écran doit compter « 1 ».
    final api = _BlApi()
      ..pending = [
        {
          'operationId': 'op-bl-1',
          'productCode': 'BL-PRD-01',
          'action': 'receipt',
          'quantity': 4,
          'status': 'rejected',
          'error': _ukError,
        },
      ];
    await openStock(tester, api);
    // Le compteur du tableau de bord et le libellé interpolé.
    expect(find.text('1'), findsWidgets);
    await tester.tap(find.text('Переглянути чергу'));
    await tester.pumpAndSettle();
    expect(find.textContaining('1 рух(ів) відхилено'), findsWidgets);
    expect(find.textContaining('{count}'), findsNothing);
    expect(find.textContaining('BL-PRD-01'), findsWidgets);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Stock : saisie hors ligne interpolée ({count})', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi()..offlineMovement = true;
    await openStock(tester, api);
    await tester.tap(find.text('Рух').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Виберіть товар').last);
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('BL-PRD-01').last);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(0), '5');
    await tester.tap(find.text('Зберегти операцію'));
    await tester.pumpAndSettle();
    expect(api.recordCalls, 1);
    // Le gabarit uk « Збережено на пристрої. Очікують — {count}. »
    expect(find.textContaining('Очікують — 1.'), findsWidgets);
    expect(find.textContaining('{count}'), findsNothing);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Stock : refus d’accès magasin en ukrainien', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi(warehouseRole: null);
    await openStock(tester, api);
    expect(find.byType(WarehouseAccessNotice), findsOneWidget);
    expect(find.textContaining('не ввімкнено доступ до складу'), findsOneWidget);
    expect(find.text('Спробувати ще раз'), findsOneWidget);
    expect(tester.takeException(), isNull);
  }, skip: clientBuild);

  testWidgets('BL — Client : quantités et dates d’une commande en ukrainien', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openClient(tester, api);
    expect(api.ordersCalls, greaterThan(0));
    expect(find.textContaining('BL-CMD-01'), findsOneWidget);
    expect(find.textContaining('10/12/2026'), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — Client : ligne de commande « × n » et suivi daté', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openClient(tester, api);
    await tester.tap(find.textContaining('BL-CMD-01').first);
    await tester.pumpAndSettle();
    expect(find.text('Відстеження замовлення'), findsWidgets);
    expect(find.textContaining('Відправлено'), findsWidgets);
    // Détail de commande (main.dart, _openOrder) : le statut n'est plus le
    // code serveur « shipped » mais son libellé ukrainien.
    expect(find.textContaining('shipped'), findsNothing);
    expect(find.textContaining('10.12.2026'), findsWidgets);
    expect(find.text('× 3'), findsOneWidget);
    expect(find.text('BL-PRD-01'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — Client : erreur de chargement des commandes', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi()..failOrders = true;
    await openClient(tester, api);
    expect(api.ordersCalls, greaterThan(0));
    expect(find.textContaining(_ukError), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — Client : erreur de détail de commande', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi()..failOrderDetail = true;
    await openClient(tester, api);
    await tester.tap(find.textContaining('BL-CMD-01').first);
    await tester.pumpAndSettle();
    // L'échec s'affiche en snackbar avec le message serveur uk.
    expect(find.textContaining(_ukError), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — Client : le parcours de commande en ukrainien (quantités)', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('uk'),
        supportedLocales: AppStrings.supportedLocales,
        localizationsDelegates: const [
          AppStringsDelegate(),
          ...GlobalMaterialLocalizations.delegates,
        ],
        home: OrderFlowScreen(api: api),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Нове замовлення'), findsWidgets);

    // Étape 1 : recherche et sélection d'un produit fictif.
    await tester.enterText(find.byType(TextField).first, 'BL');
    await tester.tap(find.byIcon(Icons.search).last);
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('BL-PRD-01'));
    await tester.pumpAndSettle();
    // Le compteur du panier utilise le gabarit uk « позицій ».
    expect(find.textContaining('Далі (1 позицій)'), findsOneWidget);

    // Étape 2 : quantité saisie, puis étape 3 : récapitulatif « × 3 ».
    await tester.tap(find.textContaining('Далі'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '3');
    await tester.tap(find.text('Перевірити замовлення'));
    await tester.pumpAndSettle();
    expect(find.text('Підсумок'), findsWidgets);
    expect(find.text('× 3'), findsOneWidget);
    expect(find.text('Підтвердити замовлення'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BL — Client : la date cible d’une offre est formatée jj/mm/aaaa', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('uk'),
        supportedLocales: AppStrings.supportedLocales,
        localizationsDelegates: const [
          AppStringsDelegate(),
          ...GlobalMaterialLocalizations.delegates,
        ],
        home: ClientDossierScreen(api: api, dossierId: 'd-bl-1'),
      ),
    );
    await tester.pumpAndSettle();
    // L'offre fictive est valable jusqu'au 2027-01-15 (date seule).
    // Le dossier affichait la date ISO brute ; il doit afficher 15/01/2027.
    expect(find.textContaining('15/01/2027'), findsWidgets);
    expect(find.textContaining('2027-01-15'), findsNothing);
    expect(find.textContaining('BL-OFF-01'), findsWidgets);
  });

  testWidgets('BL — l’ukrainien ne laisse pas de clé brute à l’écran', (
    tester,
  ) async {
    await narrow(tester);
    final api = _BlApi();
    await openClient(tester, api);
    // Aucune clé du dictionnaire ne doit apparaître telle quelle.
    expect(find.textContaining('orderTimeline'), findsNothing);
    expect(find.textContaining('navStock'), findsNothing);
    expect(find.textContaining('{count}'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
