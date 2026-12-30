// Recette #79 (lot J) — stock hors ligne, contrôle Flutter.
//
// Parcours complet sur l'application réelle (`StockHome`) : une référence
// située après le 200e solde et une fiche sans mouvement sont affichées avec
// leur photo et leur emplacement ; l'opérateur saisit une entrée de 10 puis
// une sortie de 4 pendant une coupure réseau, relance l'application et se
// reconnecte deux fois. Attendu : 6 en stock et zéro opération en attente.
//
// Les soldes, l'API et l'image sont des doubles de test : aucune requête ne
// sort de la machine et aucune donnée réelle n'est utilisée.
//
// Deux niveaux dans ce fichier :
// 1. Parcours sur l'application réelle (`StockHome`, `BalancesScreen`) : les
//    deux premiers tests vérifient le comportement de bout en bout tel qu'il
//    est livré aujourd'hui.
// 2. Recette #79 sur les écrans stock dédiés (`StockBalancesScreen`,
//    `StockScannerScreen`) : 206e référence, NSN saisi avec des espaces,
//    pièce sans mouvement, image en erreur, plusieurs emplacements, refus
//    caméra et un code détecté une seule fois. Ces écrans reçoivent une
//    caméra factice : rien ne s'ouvre sur le matériel.
//
// Limites (à rejouer sur un vrai téléphone) : voir la section « Limites et
// cas qui nécessitent un vrai téléphone » en fin de fichier.
import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';
import 'package:semel_stock/stock_balances.dart';
import 'package:semel_stock/stock_scanner.dart';

/// Image PNG d'un pixel, servie par le faux client HTTP local.
final _pixel = Uint8List.fromList(<int>[
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, //
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41,
  0x54, 0x78, 0xda, 0x63, 0xfc, 0xcf, 0xc0, 0x50,
  0x0f, 0x00, 0x04, 0x85, 0x01, 0x80, 0x84, 0xa9,
  0x8c, 0x21, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
  0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

/// Faux client HTTP : répond l'image d'un pixel, refuse tout autre appel.
/// Variante qui échoue sur une URL précise (image en erreur) et sert les
/// autres. Aucune requête ne sort de la machine.
class _FailingImageOverrides extends HttpOverrides {
  _FailingImageOverrides(this.failingUrl);
  final String failingUrl;
  final requested = <String>[];

  @override
  HttpClient createHttpClient(SecurityContext? context) =>
      _FakeHttpClient(requested, failingUrl: failingUrl);
}

class _LocalImageOverrides extends HttpOverrides {
  final requested = <String>[];

  @override
  HttpClient createHttpClient(SecurityContext? context) =>
      _FakeHttpClient(requested);
}

class _FakeHttpClient implements HttpClient {
  _FakeHttpClient(this.requested, {this.failingUrl});
  final List<String> requested;
  final String? failingUrl;

  @override
  Future<HttpClientRequest> getUrl(Uri url) async {
    requested.add(url.toString());
    return _FakeHttpRequest(fail: failingUrl != null && url.toString() == failingUrl);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHttpRequest implements HttpClientRequest {
  _FakeHttpRequest({this.fail = false});
  final bool fail;

  @override
  HttpHeaders get headers => _FakeHttpHeaders();

  @override
  Future<HttpClientResponse> close() async {
    if (fail) throw const SocketException('image en erreur (double de test)');
    return _FakeHttpResponse();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHttpHeaders implements HttpHeaders {
  @override
  void add(String name, Object value, {bool preserveHeaderCase = false}) {}

  @override
  void set(String name, Object value, {bool preserveHeaderCase = false}) {}

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHttpResponse extends Stream<List<int>> implements HttpClientResponse {
  @override
  int get statusCode => HttpStatus.ok;

  @override
  int get contentLength => _pixel.length;

  @override
  HttpClientResponseCompressionState get compressionState =>
      HttpClientResponseCompressionState.notCompressed;

  @override
  HttpHeaders get headers => _FakeHttpHeaders();

  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int> event)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) => Stream<List<int>>.value(_pixel).listen(
    onData,
    onError: onError,
    onDone: onDone,
    cancelOnError: cancelOnError,
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Faux serveur de stock : soldes paginés (> 200), fiche sans mouvement,
/// photo locale et application des mouvements par identifiant d'opération.
///
/// `offline` simule la coupure réseau : `inventory.record` échoue alors comme
/// une requête non aboutie, et la file locale garde le mouvement.
class StockServer extends StockApi {
  StockServer() : super(baseUrl: 'https://stock.test') {
    identifyOperator('fixture-79');
  }

  static const receiptId = '798d566a-c294-4acf-8f0e-9768ab098327';

  /// Un solde par référence, sur 6 pages de 50 : la référence 201 est après le
  /// 200e solde (offsets 0, 50, 100, 150, 200, 250).
  static final balances = List<Map<String, dynamic>>.generate(
    261,
    (i) => {
      'id': 'b-$i',
      'productId': i == 201 ? 'p-201' : 'p-$i',
      'code': 'REF-${i.toString().padLeft(3, '0')}',
      'nameFr': i == 201 ? 'Roulement 6204' : 'Pièce $i',
      'barcode': i == 201 ? 'BAR-6204' : 'BAR-$i',
      'stockCode': i == 201 ? 'INT-6204' : null,
      'nsn': i == 201 ? '5305-01-123-4567' : null,
      'imageKey': i == 201 ? '/media/stock/6204.png' : null,
      'locationCode': i == 201 ? 'A1' : 'Z${i % 9}',
      'locationName': i == 201 ? 'Rayon nord' : 'Rayon ${i % 9}',
      'lotCode': i == 201 ? null : 'LOT-$i',
      'serialCode': null,
      'quantity': i == 201 ? 0 : 1,
      'updatedAt': '2026-01-01T00:00:00Z',
    },
  );

  /// La fiche sans mouvement : aucun lot, aucun numéro de série, quantité 0.
  static final idle = balances[201];

  bool offline = false;
  int stock = 0;
  int receiptCalls = 0;
  int issueCalls = 0;
  final applied = <String>[];
  final appliedBy = <String, Map<String, dynamic>>{};
  final balanceOffsets = <int>[];
  final balanceTerms = <String>[];

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'inventory.summary':
        return {'quantity': stock, 'references': balances.length};
      case 'inventory.movements':
        return <dynamic>[];
      case 'inventory.balances':
        final query = input as Map;
        final term = (query['term'] ?? '').toString().trim().toLowerCase();
        final offset = query['offset'] as int? ?? 0;
        final limit = query['limit'] as int? ?? 50;
        balanceOffsets.add(offset);
        balanceTerms.add(term);
        if (term.isEmpty) return balances.skip(offset).take(limit).toList();
        // Le serveur compare en ILIKE : espaces multiples = un espace.
        String norm(Object? v) =>
            (v ?? '').toString().toLowerCase().replaceAll(RegExp(r'[^0-9a-z]+'), ' ').trim();
        final wanted = norm(term);
        return balances
            .where(
              (b) => [
                b['code'],
                b['barcode'],
                b['stockCode'],
                b['nsn'],
                b['lotCode'],
                b['serialCode'],
                b['locationCode'],
                b['locationName'],
              ].any((v) => norm(v) == wanted),
            )
            .toList();
      case 'inventory.settings':
        return {
          'lotsEnabled': false,
          'serialsEnabled': false,
          'locationsEnabled': true,
        };
      case 'inventory.locations':
        return [
          {'id': 'loc-a1', 'code': 'A1', 'name': 'Rayon nord'},
          {'id': 'loc-b2', 'code': 'B2', 'name': 'Réserve sud'},
        ];
      case 'inventory.products':
        // Résolution du code scanné (formulaire de mouvement).
        return [Map<String, dynamic>.from(idle)];
      case 'inventory.record':
        if (offline) {
          throw const ApiException('Le serveur est momentanément indisponible.');
        }
        expect(mutation, isTrue);
        return record(Map<String, dynamic>.from(input as Map));
      default:
        throw StateError(path);
    }
  }

  /// Même contrat que `apply_inventory_operation` : un mouvement par
  /// identifiant d'opération, rejouer un identifiant déjà appliqué ne change
  /// pas le stock et renvoie le même reçu.
  Map<String, dynamic> record(Map<String, dynamic> operation) {
    final id = operation['operationId'] as String;
    if (applied.contains(id)) {
      return {'movementId': receiptId, 'duplicate': true};
    }
    final action = operation['action'];
    final quantity = operation['quantity'] as int;
    if (action == 'receipt') {
      receiptCalls++;
      stock += quantity;
    } else if (action == 'issue') {
      issueCalls++;
      if (stock < quantity) {
        throw MovementRejected('Stock insuffisant.', operation);
      }
      stock -= quantity;
    } else {
      throw MovementRejected('Action inconnue.', operation);
    }
    applied.add(id);
    appliedBy[id] = operation;
    return {'movementId': receiptId};
  }
}

/// Bundle de test : le logo de l'en-tête (`assets/brand/mark.png`) n'est pas
/// empaqueté par le lanceur manuel, on fournit l'image en mémoire.
class _TestAssets extends CachingAssetBundle {
  /// Manifeste d'actifs vide (aucune variante) encodé en StandardMessageCodec.
  static final _emptyManifest = () {
    final bytes = const StandardMessageCodec().encodeMessage(
      <Object?, Object?>{},
    )!;
    return bytes;
  }();

  @override
  Future<ByteData> load(String key) async {
    if (key == 'assets/brand/mark.png') return ByteData.sublistView(_pixel);
    if (key == 'AssetManifest.bin') return _emptyManifest;
    throw FlutterError('asset absent en test : $key');
  }

  @override
  Future<T> loadStructuredBinaryData<T>(
    String key,
    FutureOr<T> Function(ByteData data) parser,
  ) async {
    if (key == 'AssetManifest.bin') return parser(_emptyManifest);
    return super.loadStructuredBinaryData<T>(key, parser);
  }
}

/// Compte les mutations réellement envoyées au serveur pendant un parcours.
class _CountingServer extends StockServer {
  int records = 0;

  @override
  Map<String, dynamic> record(Map<String, dynamic> operation) {
    records++;
    return super.record(operation);
  }
}

/// Faux serveur de la recette #79 : 206 soldes distincts (le 206e est la
/// référence cherchée), un NSN saisi avec des espaces, une pièce sans
/// mouvement (aucun lot, aucun numéro de série, quantité 0), plusieurs
/// emplacements pour la même pièce et une image volontairement introuvable.
class Fixture79Server extends StockApi {
  Fixture79Server() : super(baseUrl: 'https://stock.test') {
    identifyOperator('fixture-79');
  }

  /// 206 soldes, identifiants `bal-000` … `bal-205` tous distincts.
  /// La référence cible est le 206e : `REF-206`, NSN avec espaces.
  static final rows = List<Map<String, dynamic>>.generate(206, (i) {
    final n = i + 1;
    final isTarget = n == 206;
    final isIdle = n == 205;
    return {
      'id': 'bal-${i.toString().padLeft(3, '0')}',
      'productId': isTarget || isIdle ? 'p-206' : 'p-$n',
      'stockCode': isTarget || isIdle ? 'INT-6204' : null,
      'code': isTarget
          ? 'REF-206'
          : isIdle
          ? 'REF-205'
          : 'REF-${n.toString().padLeft(3, '0')}',
      'nameFr': isTarget
          ? 'Roulement 6204'
          : isIdle
          ? 'Joint plat 6204 sans mouvement'
          : 'Pièce $n',
      'barcode': isTarget ? 'BAR-6204' : 'BAR-$n',
      'nsn': isTarget ? '5305-01-123-4567' : null,
      'imageKey': isTarget
          ? '/media/stock/6204.png'
          : isIdle
          ? '/media/stock/absente-79.png'
          : null,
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
      'lotCode': isTarget || isIdle ? null : 'LOT-$n',
      'serialCode': null,
      'quantity': isIdle ? 0 : (isTarget ? 12 : 1),
      'updatedAt': '2026-01-01T00:00:00Z',
    };
  });

  /// Le même produit, sur un second emplacement : la ligne 206 (A1) et la
  /// ligne 205 (B2) partagent `p-206`, mais seule la 206 porte le NSN.
  static final multiLocation = <Map<String, dynamic>>[
    rows[205],
    rows[204],
  ];

  /// Termes réellement demandés, dans l'ordre.
  final terms = <String>[];
  final offsets = <int>[];
  final limits = <int>[];

  static String norm(Object? v) =>
      (v ?? '').toString().toLowerCase().replaceAll(RegExp(r'[^0-9a-z]+'), ' ').trim();

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'inventory.summary':
        return {'quantity': rows.fold<int>(0, (a, r) => a + (r['quantity'] as int)), 'references': 205};
      case 'inventory.movements':
        return <dynamic>[];
      case 'inventory.settings':
        return {
          'lotsEnabled': false,
          'serialsEnabled': false,
          'locationsEnabled': true,
        };
      case 'inventory.locations':
        return [
          {'id': 'loc-a1', 'code': 'A1', 'name': 'Rayon nord'},
          {'id': 'loc-b2', 'code': 'B2', 'name': 'Réserve sud'},
        ];
      case 'inventory.balances':
        final query = input as Map;
        final term = (query['term'] ?? '').toString();
        final offset = query['offset'] as int? ?? 0;
        final limit = query['limit'] as int? ?? 50;
        terms.add(term);
        offsets.add(offset);
        limits.add(limit);
        if (term.trim().isEmpty) {
          return rows.skip(offset).take(limit).toList();
        }
        // Contrat de `listInventoryBalances` : le filtre est une recherche
        // partielle (ILIKE %terme%), espaces multiples ramenés à un espace,
        // et le serveur pagine quand même le résultat.
        final wanted = norm(term);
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
              ].any((v) => norm(v).contains(wanted)),
            )
            .toList();
        return hits.skip(offset).take(limit).toList();
      case 'inventory.products':
        return [Map<String, dynamic>.from(rows[205])];
      case 'inventory.record':
        return {'movementId': '798d566a-c294-4acf-8f0e-9768ab098327'};
      default:
        throw StateError(path);
    }
  }
}

/// Double du contrôleur caméra : aucune permission demandée, aucune méthode
/// native appelée. Le widget `StockScannerScreen` ne s'en sert que pour la
/// source `camera` fournie par le test.
class _NoCameraController extends MobileScannerController {
  _NoCameraController() : super(autoStart: false);
}


void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const fr = 'fr';
  final s = AppStrings(fr);

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
  });

  Widget app(Widget home) => MaterialApp(
    theme: ThemeData(useMaterial3: true, fontFamily: 'Roboto'),
    locale: const Locale(fr),
    supportedLocales: AppStrings.supportedLocales,
    localizationsDelegates: const [
      AppStringsDelegate(),
      ...GlobalMaterialLocalizations.delegates,
    ],
    home: DefaultAssetBundle(bundle: _TestAssets(), child: home),
  );

  Future<void> pumpApp(WidgetTester tester, Widget child) async {
    await tester.pumpWidget(child);
  }

  /// Écran d'accueil magasin.
  Widget home(StockApi api) => StockHome(
    api: api,
    role: 'operator',
    identity: const {
      'user': {'role': 'user'},
    },
    onLogout: () async {},
    onLocaleChanged: (_) async {},
    localeCode: fr,
  );

  testWidgets('filtered balances still paginate after a full first page', (tester) async {
    final server = Fixture79Server();
    await tester.pumpWidget(app(BalancesScreen(api: server, role: 'operator')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'REF-');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    final more = find.text(s['loadMoreStock']);
    await tester.scrollUntilVisible(more, 600, scrollable: find.byType(Scrollable).last);
    await tester.tap(more);
    await tester.pumpAndSettle();
    expect(server.terms.last, 'REF-');
    expect(server.offsets.last, 50);
  });

  testWidgets(
    'référence après le 200e solde et fiche sans mouvement : photo et emplacement affichés',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = StockServer();
      final images = _LocalImageOverrides();
      await HttpOverrides.runZoned(() async {
        await pumpApp(
          tester,
          app(BalancesScreen(api: server, role: 'operator')),
        );
        await tester.pumpAndSettle();
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 200)));
        await tester.pumpAndSettle();

        // 261 soldes : on déroule jusqu'à la page qui suit le 200e solde.
        final more = find.text(s['loadMoreStock']);
        for (var page = 0; page < 5; page++) {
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
        expect(server.balanceOffsets, [0, 50, 100, 150, 200, 250]);

        // La référence 201 est au-delà du 200e solde : on la cherche.
        await tester.enterText(find.byType(TextField), 'BAR-6204');
        await tester.testTextInput.receiveAction(TextInputAction.search);
        await tester.pumpAndSettle();
        expect(server.balanceTerms.last, 'bar-6204');
        expect(find.textContaining('REF-201'), findsOneWidget);

        // Ouverture de la fiche : photo demandée sur la bonne URL.
        await tester.tap(find.textContaining('REF-201'));
        await tester.pumpAndSettle();
        final sheet = find.byType(BottomSheet);
        expect(sheet, findsOneWidget);
        expect(find.text('Roulement 6204'), findsWidgets);
        expect(
          find.descendant(of: sheet, matching: find.text('BAR-6204')),
          findsOneWidget,
        );
        expect(
          find.descendant(of: sheet, matching: find.text('A1 · Rayon nord')),
          findsOneWidget,
        );
        expect(
          find.descendant(of: sheet, matching: find.text('0 ${s['pieces']}')),
          findsOneWidget,
        );
        // Verify the rendered zoom viewer and its actual URL rather than
        // depending on the global image cache to initiate a second request.
        final viewer = find.descendant(of: sheet, matching: find.byType(InteractiveViewer));
        expect(viewer, findsOneWidget);
        final sources = tester.widgetList<Image>(
          find.descendant(of: viewer, matching: find.byType(Image)),
        ).map((image) => image.image).whereType<NetworkImage>().map((source) => source.url);
        expect(
          sources,
          contains('https://stock.test/media/stock/6204.png'),
        );
        // Fiche sans mouvement : ni lot ni numéro de série à afficher.
        expect(
          find.descendant(of: sheet, matching: find.text(s['lotNumber'])),
          findsNothing,
        );
        expect(
          find.descendant(of: sheet, matching: find.text(s['serialNumber'])),
          findsNothing,
        );
      }, createHttpClient: images.createHttpClient);
    },
  );

  testWidgets(
    'hors ligne : entrée 10, sortie 4, relance et deux reconnexions donnent 6 en stock et zéro en attente',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = _CountingServer();
      server.stock = 0;
      final images = _LocalImageOverrides();

      Future<void> pumpHome() async {
        await pumpApp(tester, app(home(server)));
        await tester.pumpAndSettle();
      }

      Future<void> saveMovement(String actionLabel, String quantity) async {
        await tester.tap(find.text(s['movement']).first);
        await tester.pumpAndSettle();
        // Choix du produit dans le sélecteur.
        await tester.tap(find.text(s['chooseProduct']).last);
        await tester.pumpAndSettle();
        await tester.enterText(find.byType(TextField).last, 'BAR-6204');
        await tester.testTextInput.receiveAction(TextInputAction.search);
        await tester.pumpAndSettle();
        await tester.tap(find.textContaining('REF-201').last);
        await tester.pumpAndSettle();
        // Action : réception (entrée) ou sortie magasin.
        final dropdown = find.byType(DropdownButtonFormField<String>).first;
        await tester.tap(dropdown);
        await tester.pumpAndSettle();
        await tester.tap(find.text(actionLabel).last);
        await tester.pumpAndSettle();
        // Quantité.
        await tester.enterText(find.byType(TextField).first, quantity);
        await tester.pumpAndSettle();
        final save = find.text(s['saveMovement']);
        await tester.ensureVisible(save);
        await tester.pumpAndSettle();
        await tester.tap(save);
        await tester.pumpAndSettle();
      }

      await HttpOverrides.runZoned(() async {
        await pumpHome();

        // Coupure réseau : les deux mouvements partent dans la file locale.
        server.offline = true;
        await saveMovement(s['actionReceipt'], '10');
        await saveMovement(s['actionIssue'], '4');
        expect((await server.pendingOperations()).length, 2);
        expect(server.stock, 0);
        expect(server.records, 0);

        // Relance de l'application : nouvelle instance, même file locale.
        await tester.pumpWidget(const SizedBox());
        await tester.pumpAndSettle();
        await pumpHome();
        expect((await server.pendingOperations()).length, 2);

        // Première reconnexion : la file part dans l'ordre, entrée puis sortie.
        server.offline = false;
        expect(await server.syncOperations(), 0);
        expect(server.stock, 6);
        expect(await server.pendingOperations(), isEmpty);
        expect(server.applied.length, 2);

        // Seconde reconnexion : rien ne repart, le stock ne bouge plus.
        final before = server.records;
        expect(await server.syncOperations(), 0);
        expect(server.records, before);

        // Relance après les reconnexions : le stock affiché est celui du serveur.
        await tester.pumpWidget(const SizedBox());
        await tester.pumpAndSettle();
        await pumpHome();

        // La sortie a bien été appliquée : 10 reçues, 4 sorties.
        expect(server.receiptCalls, 1);
        expect(server.issueCalls, 1);
        expect(server.stock, 6);
        expect(server.applied.length, 2);
        expect(await server.pendingOperations(), isEmpty);
        expect(await server.rejectedCount(), 0);

        // Écran : la file est vide et aucune opération n'est en attente.
        expect(find.text(s['queueUnavailable']), findsNothing);
        expect(find.text(s['syncOperations']), findsNothing);
        // The queue shortcut is hidden when all receipts are confirmed.
        expect(find.byIcon(Icons.list_alt_outlined), findsNothing);
        await pumpApp(tester, app(QueueScreen(api: server, role: 'operator')));
        await tester.pumpAndSettle();
        expect(find.text(s['queueEmpty']), findsOneWidget);
      }, createHttpClient: images.createHttpClient);
    },
  );

  // ---------------------------------------------------------------------
  // Recette #79 sur l'écran de stock dédié (sans `main.dart`).
  // ---------------------------------------------------------------------

  testWidgets(
    'recherche sur un solde : un seul appel, sans bouton suivant',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = Fixture79Server();
      await tester.pumpWidget(
        app(StockBalancesScreen(api: server, role: 'operator')),
      );
      await tester.pumpAndSettle();
      final more = find.text(s['loadMoreStock']);

      // « INT-6204 » est partagé par 2 lignes : la page de recherche les
      // contient toutes, l'écran ne propose pas de page suivante.
      await tester.enterText(find.byType(TextField), 'INT-6204');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(server.terms.last, 'INT-6204');
      expect(server.offsets.last, 0);
      expect(server.limits.last, 50);
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);
      expect(find.text('REF-205 · Joint plat 6204 sans mouvement'), findsOneWidget);
      expect(more, findsNothing);
    },
  );

  testWidgets(
    '206 soldes : la 206e référence est atteinte par la pagination puis par la recherche',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = Fixture79Server();
      await tester.pumpWidget(
        app(
          StockBalancesScreen(api: server, role: 'operator'),
        ),
      );
      await tester.pumpAndSettle();

      // 206 lignes sur 5 pages de 50 : la dernière page en contient 6.
      expect(server.offsets, [0]);
      expect(server.limits.first, 50);
      final more = find.text(s['loadMoreStock']);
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
      // La 206e ligne est la dernière : plus de bouton « suivant ».
      expect(more, findsNothing);
      await tester.scrollUntilVisible(
        find.text('REF-206 · Roulement 6204'),
        600,
        scrollable: find.byType(Scrollable).last,
      );
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);

      // Recherche : un seul appel, sans offset, et la ligne cible affichée.
      await tester.enterText(find.byType(TextField), 'REF-206');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(server.terms.last, 'REF-206');
      expect(server.offsets.last, 0);
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);
      expect(more, findsNothing);
    },
  );

  testWidgets(
    'NSN saisi avec des espaces : la fiche et l emplacement sont trouvés',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = Fixture79Server();
      await tester.pumpWidget(
        app(StockBalancesScreen(api: server, role: 'operator')),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField), '5305  01 123  4567');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      // Le terme part tel quel au serveur (qui normalise), la fiche s'ouvre.
      expect(server.terms.last, '5305  01 123  4567');
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);
      await tester.tap(find.text('REF-206 · Roulement 6204'));
      await tester.pumpAndSettle();
      final sheet = find.byType(BottomSheet);
      expect(sheet, findsOneWidget);
      expect(
        find.descendant(of: sheet, matching: find.text('5305-01-123-4567')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: sheet, matching: find.text('A1 · Rayon nord')),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'pièce sans mouvement : ni lot ni série, quantité 0, image en erreur repliée',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = Fixture79Server();
      const failing = 'https://stock.test/media/stock/absente-79.png';
      final images = _FailingImageOverrides(failing);
      await HttpOverrides.runZoned(() async {
        await tester.pumpWidget(
          app(StockBalancesScreen(api: server, role: 'operator')),
        );
        await tester.pumpAndSettle();

        await tester.enterText(find.byType(TextField), 'REF-205');
        await tester.testTextInput.receiveAction(TextInputAction.search);
        await tester.pumpAndSettle();
        expect(find.text('REF-205 · Joint plat 6204 sans mouvement'), findsOneWidget);
        // La vignette pointe l'image en erreur ; le repli est prévu.
        final thumb = tester.widget<Image>(
          find.descendant(
            of: find.byType(StockThumbnail),
            matching: find.byType(Image),
          ),
        );
        expect((thumb.image as NetworkImage).url, failing);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        await tester.tap(find.text('REF-205 · Joint plat 6204 sans mouvement'));
        await tester.pumpAndSettle();
        final sheet = find.byType(BottomSheet);
        expect(sheet, findsOneWidget);
        expect(
          find.descendant(of: sheet, matching: find.text('B2 · Réserve sud')),
          findsOneWidget,
        );
        expect(
          find.descendant(of: sheet, matching: find.text('0 ${s['pieces']}')),
          findsOneWidget,
        );
        // Fiche sans mouvement : ni lot ni numéro de série.
        expect(
          find.descendant(of: sheet, matching: find.text(s['lotNumber'])),
          findsNothing,
        );
        expect(
          find.descendant(of: sheet, matching: find.text(s['serialNumber'])),
          findsNothing,
        );
        // La photo de la fiche est celle de la ligne en erreur, et le repli
        // est prévu (errorBuilder), sans exception.
        final photo = tester.widget<Image>(
          find.descendant(
            of: find.byType(StockProductImage),
            matching: find.byType(Image),
          ),
        );
        expect((photo.image as NetworkImage).url, failing);
        expect(photo.errorBuilder, isNotNull);
        expect(tester.takeException(), isNull);
      }, createHttpClient: images.createHttpClient);
    },
  );

  testWidgets(
    'plusieurs emplacements : la même pièce apparaît sur A1 et B2 avec leur quantité',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = Fixture79Server();
      await tester.pumpWidget(
        app(StockBalancesScreen(api: server, role: 'operator')),
      );
      await tester.pumpAndSettle();

      // La recherche par code stock partagé renvoie les deux lignes du même
      // produit, chacune sur son emplacement : REF-206 sur A1, REF-205 sur B2.
      await tester.enterText(find.byType(TextField), 'INT-6204');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);
      expect(
        find.text('REF-205 · Joint plat 6204 sans mouvement'),
        findsOneWidget,
      );
      expect(find.textContaining('A1 · Rayon nord'), findsWidgets);
      expect(find.textContaining('B2 · Réserve sud'), findsWidgets);

      // Ouverture de la fiche : l'emplacement affiché est celui de la ligne.
      await tester.tap(find.text('REF-206 · Roulement 6204'));
      await tester.pumpAndSettle();
      final sheet = find.byType(BottomSheet);
      expect(
        find.descendant(of: sheet, matching: find.text('A1 · Rayon nord')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: sheet, matching: find.text('B2 · Réserve sud')),
        findsNothing,
      );
    },
  );

  testWidgets(
    'refus caméra : message dédié, aucune exception, la saisie manuelle reste là',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final found = <String>[];
      final controller = _NoCameraController();
      addTearDown(controller.dispose);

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
        ),
      );
      await tester.pumpAndSettle();

      // Le texte par défaut de l'écran est affiché (FR), pas un code brut.
      expect(find.text(s['scannerPermissionDenied']), findsOneWidget);
      expect(find.text(s['scannerPermissionHint']), findsOneWidget);
      expect(found, isEmpty);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'caméra absente ou erreur générique : message distinct du refus',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(420, 1400));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final found = <String>[];
      final controller = _NoCameraController();
      addTearDown(controller.dispose);

      await tester.pumpWidget(
        app(
          Scaffold(
            body: StockScannerScreen(
              controller: controller,
              onFound: found.add,
              simulateError: const MobileScannerException(
                errorCode: MobileScannerErrorCode.unsupported,
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(s['scannerUnavailable']), findsOneWidget);
      expect(find.text(s['scannerPermissionDenied']), findsNothing);

      await tester.pumpWidget(
        app(
          Scaffold(
            body: StockScannerScreen(
              controller: controller,
              onFound: found.add,
              simulateError: const MobileScannerException(
                errorCode: MobileScannerErrorCode.genericError,
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(s['scannerError']), findsOneWidget);
      expect(found, isEmpty);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'un code détecté n est remonté qu une fois',
    (tester) async {
      final controller = _NoCameraController();
      addTearDown(controller.dispose);
      final found = <String>[];
      final detections = <void Function(BarcodeCapture capture)>[];

      await tester.pumpWidget(
        app(
          Scaffold(
            body: StockScannerScreen(
              controller: controller,
              onFound: found.add,
              camera: (context, controller, onDetect) {
                detections.add(onDetect);
                return const SizedBox(key: ValueKey('camera'));
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('camera')), findsOneWidget);
      expect(detections, hasLength(1));

      final capture = BarcodeCapture(
        barcodes: const [Barcode(rawValue: 'REF-206', format: BarcodeFormat.qrCode)],
      );
      detections.single(capture);
      detections.single(capture);
      expect(found, ['REF-206']);
    },
  );

// ---------------------------------------------------------------------------
// Limites et cas qui nécessitent un vrai téléphone
// ---------------------------------------------------------------------------
//
// Les tests ci-dessus utilisent des doubles (serveur de stock simulé, caméra
// factice, image locale d'un pixel). Ils ne prouvent pas les points suivants,
// qui restent à valider sur un téléphone de test avec une base de test
// autorisée (voir docs/recette-79.md, « À jouer sur téléphone de test ») :
//
// 1. Caméra et permission réelle : ouverture du flux vidéo, demande de la
//    permission par le système, refus dans les réglages du téléphone (le
//    message `scannerPermissionDenied` doit s'afficher), caméra occupée par
//    une autre application, matériel absent. Ici la caméra est remplacée par
//    un widget factice et l'erreur est injectée (`simulateError`).
// 2. Lecture optique d'une étiquette physique : QR, DataMatrix, Code 128,
//    reflets, étiquette abîmée, distance de mise au point. Le test fournit
//    un code déjà décodé.
// 3. Coupure réseau réelle (avion, zone blanche) et redémarrage physique de
//    l'application entre l'enregistrement et la reconnexion ; la file locale
//    est ici simulée par une erreur du serveur de test.
// 4. Téléchargement réel de la photo depuis le serveur (ici un PNG d'un pixel
//    servi localement, et une URL en erreur simulée par un client HTTP de
//    test).
// 5. Connexion au serveur réel, comptes opérateur et lecteur, contrôle des
//    soldes et du journal côté serveur après les deux reconnexions.
// 6. Défilement tactile, clavier physique, retour haptique et vibration.
}
