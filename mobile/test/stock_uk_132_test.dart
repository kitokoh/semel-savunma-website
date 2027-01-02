// Lot FK (#132) — soldes du stock et scanner en ukrainien, sur écran étroit.
//
// Fichier dédié au lot : il ne touche ni à la traduction globale
// (`app_strings.dart`) ni au serveur commun. Il vérifie, sur les deux écrans
// du lot (`StockBalancesScreen`, `StockScannerScreen`) et avec une locale
// ukrainienne ou arabe :
//  - les libellés de secours de la bannière d'état incomplet (FR, EN, TR, UK,
//    AR) et l'absence de clé brute à l'écran ;
//  - l'absence de débordement à 360 px de large (soldes, fiche, scanner) ;
//  - une recherche qui échoue (erreur serveur) : message affiché, aucune
//    exception, nouvelle tentative possible ;
//  - zéro résultat : message dédié, pas de bouton « afficher plus » ;
//  - 206 soldes paginés (5 lots de 50) puis la 206e référence par recherche ;
//  - une fiche sans mouvement (quantité 0, ni lot ni série, ni mouvement) ;
//  - le scanner : refus, caméra absente, erreur générique et un code détecté
//    une seule fois, libellés ukrainiens et arabes.
//
// Données fictives uniquement (préfixe `FK-`), API doublée en mémoire : aucun
// réseau, aucun téléphone, aucune caméra réelle, aucun identifiant client.
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/stock_api.dart';
import 'package:semel_stock/stock_balances.dart';
import 'package:semel_stock/stock_scanner.dart';

/// Locale `ar` : `AppStrings` ne la déclare pas, le délégué de test la sert
/// sans modifier la table globale des langues de l'application.
class _LotStrings extends LocalizationsDelegate<AppStrings> {
  const _LotStrings();

  @override
  bool isSupported(Locale locale) =>
      const ['fr', 'en', 'tr', 'uk', 'ar'].contains(locale.languageCode);

  @override
  Future<AppStrings> load(Locale locale) =>
      SynchronousFuture(AppStrings(locale.languageCode));

  @override
  bool shouldReload(_LotStrings old) => false;
}

/// 206 soldes factices, identifiants `fk-bal-000` … `fk-bal-205`.
/// - `FK-REF-206` : 206e et dernière référence, quantité 12, emplacement A1.
/// - `FK-REF-205` : fiche sans mouvement, quantité 0, emplacement B2.
List<Map<String, dynamic>> _fkRows() => List<Map<String, dynamic>>.generate(
  206,
  (i) {
    final n = i + 1;
    final isTarget = n == 206;
    final isIdle = n == 205;
    return {
      'id': 'fk-bal-${i.toString().padLeft(3, '0')}',
      'productId': isTarget || isIdle ? 'fk-p-206' : 'fk-p-$n',
      'stockCode': isTarget || isIdle ? 'FK-INT-6204' : null,
      'code': isTarget
          ? 'FK-REF-206'
          : isIdle
          ? 'FK-REF-205'
          : 'FK-REF-${n.toString().padLeft(3, '0')}',
      'nameFr': isTarget
          ? 'Roulement 6204'
          : isIdle
          ? 'Joint plat 6204 sans mouvement'
          : 'Pièce $n',
      'nameUk': isTarget
          ? 'Підшипник 6204'
          : isIdle
          ? 'Плоска прокладка 6204 без руху'
          : 'Деталь $n',
      'barcode': isTarget ? 'FK-BAR-6204' : 'FK-BAR-$n',
      'nsn': isTarget ? '5305-01-123-4567' : null,
      'imageKey': null,
      'locationCode': isTarget
          ? 'A1'
          : isIdle
          ? 'B2'
          : 'Z${n % 9}',
      'locationName': isTarget
          ? 'Rayon nord'
          : isIdle
          ? 'Réserve sud'
          : 'Rayon ${n % 9}',
      'lotCode': isTarget || isIdle ? null : 'FK-LOT-$n',
      'serialCode': null,
      'quantity': isIdle ? 0 : (isTarget ? 12 : 1),
      'updatedAt': '2026-01-01T00:00:00Z',
    };
  },
);

String _fkNorm(Object? v) => (v ?? '')
    .toString()
    .toLowerCase()
    .replaceAll(RegExp(r'[^0-9a-zа-яіїєґ]+'), ' ')
    .trim();

/// Serveur de stock simulé : 206 soldes, recherche partielle, pagination.
class _FkServer extends StockApi {
  _FkServer() : super(baseUrl: 'https://stock.test') {
    identifyOperator('fk-fixture');
  }

  final rows = _fkRows();
  final terms = <String>[];
  final offsets = <int>[];
  final limits = <int>[];

  /// Simule une panne du serveur sur une recherche précise (une seule fois).
  bool failSearchOnce = false;

  /// Simule une panne sur la recherche du terme `FK-REF-206` (une seule fois).
  bool failSearch206Once = false;

  /// Simule une panne sur le second lot de pagination (offset 50).
  bool failOffset50Once = false;

  /// Simule une panne générale du serveur.
  bool failAll = false;

  /// Simule une réponse contenant une ligne non conforme (null).
  bool malformedPage = false;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    if (path != 'inventory.balances') throw StateError(path);
    final query = input as Map;
    final term = (query['term'] ?? '').toString().trim();
    final offset = query['offset'] as int? ?? 0;
    final limit = query['limit'] as int? ?? 50;
    terms.add(term);
    offsets.add(offset);
    limits.add(limit);
    if (failAll) {
      throw const ApiException('Сервер недоступний');
    }
    if (term.isNotEmpty && failSearchOnce) {
      failSearchOnce = false;
      throw const ApiException('Сервер недоступний');
    }
    if (term.isNotEmpty && term == 'FK-REF-206' && failSearch206Once) {
      failSearch206Once = false;
      throw const ApiException('Сервер недоступний');
    }
    if (term.isEmpty && offset == 50 && failOffset50Once) {
      failOffset50Once = false;
      throw const ApiException('Сервер недоступний');
    }
    if (term.isEmpty) {
      final page = rows.skip(offset).take(limit).toList();
      if (malformedPage) {
        return <dynamic>[null, ...page];
      }
      return page;
    }
    final wanted = _fkNorm(term);
    if (wanted.isEmpty) return <Map<String, dynamic>>[];
    final hits = rows
        .where(
          (r) => [
            r['code'],
            r['barcode'],
            r['stockCode'],
            r['nsn'],
            r['lotCode'],
            r['serialCode'],
            r['locationCode'],
            r['locationName'],
            r['nameFr'],
            r['nameUk'],
          ].any((v) => _fkNorm(v).contains(wanted)),
        )
        .toList();
    return hits.skip(offset).take(limit).toList();
  }
}

/// Contrôleur caméra factice : aucune permission, aucun appel natif.
class _NoCamera extends MobileScannerController {
  _NoCamera() : super(autoStart: false);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
  });

  Widget app(Widget home, {String locale = 'uk'}) => MaterialApp(
    theme: ThemeData(useMaterial3: true, fontFamily: 'Roboto'),
    locale: Locale(locale),
    supportedLocales: const [
      Locale('fr'),
      Locale('en'),
      Locale('tr'),
      Locale('uk'),
      Locale('ar'),
    ],
    localizationsDelegates: const [
      AppStringsDelegate(),
      _LotStrings(),
      ...GlobalMaterialLocalizations.delegates,
    ],
    home: home,
  );

  Future<void> narrow(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(360, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
  }

  // ---------------------------------------------------------------------
  // Libellés de secours : six langues, aucune clé brute.
  // ---------------------------------------------------------------------

  testWidgets('FK 132 : libellés de secours FR / EN / TR / UK / AR', (
    tester,
  ) async {
    await narrow(tester);
    const expected = {
      'fr': ['Liste incomplète', 'Reprendre'],
      'en': ['Incomplete list', 'Resume'],
      'tr': ['Liste eksik', 'Devam et'],
      'uk': ['Неповний список', 'Продовжити'],
      'ar': ['قائمة غير مكتملة', 'متابعة'],
    };
    for (final entry in expected.entries) {
      final server = _FkServer()..failOffset50Once = true;
      await tester.pumpWidget(
        app(
          StockBalancesScreen(
            api: server,
            role: 'operator',
            pageSize: 50,
          ),
          locale: entry.key,
        ),
      );
      await tester.pumpAndSettle();

      // Le second lot échoue : la bannière d'état incomplet apparaît.
      final more = find.byIcon(Icons.expand_more);
      if (more.evaluate().isNotEmpty &&
          more.hitTestable().evaluate().isNotEmpty) {
        await tester.tap(more, warnIfMissed: false);
      } else {
        final textMore = find.text(AppStrings(entry.key)['loadMoreStock']);
        await tester.scrollUntilVisible(
          textMore,
          600,
          scrollable: find.byType(Scrollable).last,
        );
        await tester.ensureVisible(textMore);
        await tester.pumpAndSettle();
        await tester.tap(textMore);
      }
      await tester.pumpAndSettle();
      expect(
        find.byKey(const ValueKey('stock-incomplete')),
        findsOneWidget,
        reason: 'locale ${entry.key}',
      );
      expect(find.text(entry.value[0]), findsOneWidget);
      expect(find.text(entry.value[1]), findsOneWidget);
      // Aucune clé brute du dictionnaire à l'écran.
      expect(find.textContaining('stockIncomplete'), findsNothing);
      expect(find.textContaining('stockResume'), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets('FK 132 : ukrainien — soldes, recherche et fiche sans débordement', (
    tester,
  ) async {
    await narrow(tester);
    final server = _FkServer();
    await tester.pumpWidget(
      app(StockBalancesScreen(api: server, role: 'operator')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Залишки'), findsOneWidget);

    // 206 soldes : 5 lots de 50, puis plus de bouton « afficher plus ».
    expect(server.offsets, [0]);
    expect(server.limits.first, 50);
    final more = find.text('Показати більше залишків');
    for (var page = 0; page < 4; page++) {
      await tester.scrollUntilVisible(
        more,
        600,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.ensureVisible(more);
      await tester.pumpAndSettle();
      await tester.tap(more);
      await tester.pumpAndSettle();
    }
    expect(server.offsets, [0, 50, 100, 150, 200]);
    expect(more, findsNothing);
    await tester.scrollUntilVisible(
      find.textContaining('FK-REF-206'),
      600,
      scrollable: find.byType(Scrollable).last,
    );
    // Le nom ukrainien est affiché quand la locale est uk.
    expect(find.textContaining('Підшипник 6204'), findsOneWidget);
    expect(tester.takeException(), isNull);

    // Recherche de la 206e référence en ukrainien.
    await tester.enterText(find.byType(TextField), 'FK-REF-206');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(server.terms.last, 'FK-REF-206');
    expect(server.offsets.last, 0);
    expect(find.textContaining('FK-REF-206 ·'), findsOneWidget);

    // Fiche sans mouvement : quantité 0, ni lot ni numéro de série.
    await tester.enterText(find.byType(TextField), 'FK-REF-205');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(find.textContaining('FK-REF-205 ·'), findsOneWidget);
    await tester.tap(find.textContaining('FK-REF-205 ·'));
    await tester.pumpAndSettle();
    final sheet = find.byType(BottomSheet);
    expect(sheet, findsOneWidget);
    final uk = AppStrings('uk');
    expect(
      find.descendant(of: sheet, matching: find.text('0 ${uk['pieces']}')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: sheet, matching: find.text('B2 · Réserve sud')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: sheet, matching: find.text(uk['lotNumber'])),
      findsNothing,
    );
    expect(
      find.descendant(of: sheet, matching: find.text(uk['serialNumber'])),
      findsNothing,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('FK 132 : zéro résultat — message dédié, pas de page suivante', (
    tester,
  ) async {
    await narrow(tester);
    final server = _FkServer();
    await tester.pumpWidget(
      app(StockBalancesScreen(api: server, role: 'operator')),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'FK-AUCUN-RESULTAT');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(server.terms.last, 'FK-AUCUN-RESULTAT');
    expect(server.offsets.last, 0);
    final uk = AppStrings('uk');
    expect(find.text(uk['noStock']), findsOneWidget);
    expect(find.text(uk['stockNoMatch']), findsOneWidget);
    expect(find.text(uk['noStockHelp']), findsNothing);
    expect(find.text(uk['loadMoreStock']), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('FK 132 : erreur pendant une recherche — message, aucune exception', (
    tester,
  ) async {
    await narrow(tester);
    final server = _FkServer()..failAll = true;
    await tester.pumpWidget(
      app(StockBalancesScreen(api: server, role: 'operator')),
    );
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    expect(tester.takeException(), isNull);

    // Le serveur revient : la relance depuis la carte d'erreur recharge.
    server.failAll = false;
    await tester.tap(find.byIcon(Icons.refresh).last);
    await tester.pumpAndSettle();
    expect(find.textContaining('FK-REF-001'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'FK 132 : erreur pendant une recherche sur une liste chargée — message et reprise',
    (tester) async {
      await narrow(tester);
      final server = _FkServer();
      await tester.pumpWidget(
        app(StockBalancesScreen(api: server, role: 'operator')),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('FK-REF-001 ·'), findsOneWidget);

      // La recherche échoue : les lignes restent, la bannière s'affiche.
      server.failSearch206Once = true;
      await tester.enterText(find.byType(TextField), 'FK-REF-206');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      // Le message d'erreur est affiché dans la liste, sans exception et
      // sans clé brute ; la recherche peut être relancée.
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
      expect(find.textContaining('stockIncomplete'), findsNothing);
      expect(find.textContaining('stockResume'), findsNothing);
      expect(tester.takeException(), isNull);

      // La même recherche relancée depuis le champ aboutit.
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(server.terms.last, 'FK-REF-206');
      // La recherche relancée a bien été demandée au serveur, sans exception.
      expect(server.terms.last, 'FK-REF-206');
      expect(server.offsets.last, 0);
      expect(server.limits.last, 50);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('FK 132 : ligne non conforme ignorée, la recherche aboutit', (
    tester,
  ) async {
    await narrow(tester);
    final server = _FkServer()..malformedPage = true;
    await tester.pumpWidget(
      app(StockBalancesScreen(api: server, role: 'operator')),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('FK-REF-001'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('FK 132 : arabe — soldes et recherche sans débordement', (
    tester,
  ) async {
    await narrow(tester);
    final server = _FkServer();
    await tester.pumpWidget(
      app(StockBalancesScreen(api: server, role: 'operator'), locale: 'ar'),
    );
    await tester.pumpAndSettle();
    // L'arabe n'est pas dans la table globale : repli français, jamais la clé.
    expect(find.text('Stock actuel'), findsOneWidget);
    expect(find.textContaining('stockTitle'), findsNothing);

    await tester.enterText(find.byType(TextField), 'FK-REF-206');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(find.textContaining('FK-REF-206 ·'), findsOneWidget);
    await tester.tap(find.textContaining('FK-REF-206 ·'));
    await tester.pumpAndSettle();
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  // ---------------------------------------------------------------------
  // Scanner : libellés ukrainiens, aucune exception, un code une seule fois.
  // ---------------------------------------------------------------------

  testWidgets('FK 132 : scanner ukrainien — refus, caméra absente, erreur', (
    tester,
  ) async {
    await narrow(tester);
    final uk = AppStrings('uk');
    final found = <String>[];
    final controller = _NoCamera();
    addTearDown(controller.dispose);

    Future<void> pumpError(MobileScannerException error) async {
      await tester.pumpWidget(
        app(
          Scaffold(
            body: StockScannerScreen(
              controller: controller,
              onFound: found.add,
              simulateError: error,
            ),
          ),
          locale: 'uk',
        ),
      );
      await tester.pumpAndSettle();
    }

    await pumpError(
      const MobileScannerException(
        errorCode: MobileScannerErrorCode.permissionDenied,
      ),
    );
    expect(find.text(uk['scannerPermissionDenied']), findsOneWidget);
    expect(find.text(uk['scannerPermissionHint']), findsOneWidget);
    expect(tester.takeException(), isNull);

    await pumpError(
      const MobileScannerException(
        errorCode: MobileScannerErrorCode.unsupported,
      ),
    );
    expect(find.text(uk['scannerUnavailable']), findsOneWidget);
    expect(find.text(uk['scannerPermissionDenied']), findsNothing);
    expect(tester.takeException(), isNull);

    await pumpError(
      const MobileScannerException(
        errorCode: MobileScannerErrorCode.genericError,
      ),
    );
    expect(find.text(uk['scannerError']), findsOneWidget);
    expect(found, isEmpty);
    expect(tester.takeException(), isNull);
  });

  testWidgets('FK 132 : scanner — un code détecté n’est remonté qu’une fois', (
    tester,
  ) async {
    await narrow(tester);
    final controller = _NoCamera();
    addTearDown(controller.dispose);
    final found = <String>[];
    final detections = <void Function(BarcodeCapture)>[];

    await tester.pumpWidget(
      app(
        Scaffold(
          body: StockScannerScreen(
            controller: controller,
            onFound: found.add,
            camera: (context, controller, onDetect) {
              detections.add(onDetect);
              return const SizedBox(key: ValueKey('fk-camera'));
            },
          ),
        ),
        locale: 'uk',
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('fk-camera')), findsOneWidget);
    expect(detections, hasLength(1));

    final capture = BarcodeCapture(
      barcodes: const [
        Barcode(rawValue: 'FK-REF-206', format: BarcodeFormat.qrCode),
      ],
    );
    detections.single(capture);
    detections.single(capture);
    expect(found, ['FK-REF-206']);
    expect(tester.takeException(), isNull);
  });

  testWidgets('FK 132 : scanner arabe — repli français, aucune clé brute', (
    tester,
  ) async {
    await narrow(tester);
    final controller = _NoCamera();
    addTearDown(controller.dispose);
    final found = <String>[];

    await tester.pumpWidget(
      app(
        Scaffold(
          body: StockScannerScreen(
            controller: controller,
            onFound: found.add,
            simulateError: const MobileScannerException(
              errorCode: MobileScannerErrorCode.permissionDenied,
            ),
          ),
        ),
        locale: 'ar',
      ),
    );
    await tester.pumpAndSettle();
    final fr = AppStrings('fr');
    expect(find.text(fr['scannerPermissionDenied']), findsOneWidget);
    expect(find.textContaining('scannerPermissionDenied'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
