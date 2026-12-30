// Recette #79 (lot J) — stock hors ligne, contrôle Flutter.
//
// Parcours complet sur l'application réelle (`StockHome`) : une référence
// située après le 200e solde et une fiche sans mouvement sont affichées avec
// leur photo et leur emplacement ; l'opérateur saisit une entrée de 10 puis
// une sortie de 4 pendant une coupure réseau, relance l'application et se
// reconnecte deux fois. Attendu : 6 en stock et zéro opération en attente.
//
// Les soldes, l'API et l'image sont des doubles de test : aucune requête ne
// sort de la machine et aucune donnée réelle n'est utilisée. Le scan caméra
// n'est pas rejoué (voir « Scan physique » en fin de fichier).
import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';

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
class _LocalImageOverrides extends HttpOverrides {
  final requested = <String>[];

  @override
  HttpClient createHttpClient(SecurityContext? context) =>
      _FakeHttpClient(requested);
}

class _FakeHttpClient implements HttpClient {
  _FakeHttpClient(this.requested);
  final List<String> requested;

  @override
  Future<HttpClientRequest> getUrl(Uri url) async {
    requested.add(url.toString());
    return _FakeHttpRequest();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeHttpRequest implements HttpClientRequest {
  @override
  HttpHeaders get headers => _FakeHttpHeaders();

  @override
  Future<HttpClientResponse> close() async => _FakeHttpResponse();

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
        return balances
            .where(
              (b) => [
                b['code'],
                b['barcode'],
                b['stockCode'],
                b['nsn'],
              ].any((v) => v?.toString().toLowerCase() == term),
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
}
