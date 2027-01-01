// Recette DW — #79 « Reprise du stock sur mobile ».
//
// Test automatisé sur données factices (aucune requête ne sort de la machine,
// aucun service réel, aucune clé). Il distingue clairement :
// - le test automatisé : ce fichier, avec un serveur de stock simulé ;
// - le scan physique : non couvert ici (voir « Limites » en fin de fichier).
//
// Scénario : 206 soldes, lots de 100 (pageSize: 100). La connexion est coupée
// après le premier lot (offset 100). L'écran affiche un état incomplet et un
// bouton « Reprendre ». La reprise enchaîne les lots restants sans doublon,
// jusqu'à 206 soldes uniques (le lot de l'offset 100 renvoie volontairement la
// ligne bal-099 déjà chargée). On vérifie ensuite la recherche de la dernière
// référence (REF-206) au clavier, la fiche sans mouvement (REF-205), les
// emplacements, le solde final exact et l'absence de doublons. Un second jeu
// de tests vérifie qu'une réponse tardive de l'ancien compte n'apparaît pas
// dans le nouveau compte.
import 'dart:async';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/stock_api.dart';
import 'package:semel_stock/stock_balances.dart';

/// 206 soldes factices, identifiants `bal-000` … `bal-205` tous distincts.
/// - `REF-206` : dernière référence, Roulement 6204, quantité 12, A1.
/// - `REF-205` : fiche sans mouvement, quantité 0, B2, ni lot ni série.
List<Map<String, dynamic>> _rows() => List<Map<String, dynamic>>.generate(206, (i) {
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
    'lotCode': isTarget || isIdle ? null : 'LOT-$n',
    'serialCode': null,
    'quantity': isIdle ? 0 : (isTarget ? 12 : 1),
    'updatedAt': '2026-01-01T00:00:00Z',
  };
});

String _norm(Object? v) =>
    (v ?? '').toString().toLowerCase().replaceAll(RegExp(r'[^0-9a-z]+'), ' ').trim();

/// Serveur de stock simulé (206 soldes, lots de 100).
///
/// `failOffset100` coupe la connexion une seule fois sur le lot de l'offset 100.
/// Le lot de l'offset 100 renvoie la ligne déjà chargée `bal-099` en tête
/// (doublon) suivie des lignes 100 à 198, comme un serveur qui aurait décalé
/// sa pagination entre deux requêtes.
class DwServer extends StockApi {
  DwServer() : super(baseUrl: 'https://stock.test') {
    identifyOperator('dw-fixture');
  }

  final rows = _rows();
  final terms = <String>[];
  final offsets = <int>[];
  final limits = <int>[];
  bool failOffset100 = false;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    if (path != 'inventory.balances') throw StateError(path);
    final query = input as Map;
    final term = (query['term'] ?? '').toString();
    final offset = query['offset'] as int? ?? 0;
    final limit = query['limit'] as int? ?? 50;
    terms.add(term);
    offsets.add(offset);
    limits.add(limit);
    if (term.trim().isEmpty) {
      if (offset == 100 && failOffset100) {
        failOffset100 = false;
        throw const ApiException('Le serveur est momentanément indisponible.');
      }
      if (offset == 100) {
        // Liste décalée d'un cran : bal-099 (doublon) puis bal-100 … bal-198.
        return [rows[99], ...rows.skip(100).take(99)];
      }
      if (offset == 200) {
        // Suite du décalage : bal-199 … bal-205 (7 entrées, dont la dernière
        // référence REF-206).
        return rows.skip(199).take(limit).toList();
      }
      return rows.skip(offset).take(limit).toList();
    }
    final wanted = _norm(term);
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
          ].any((v) => _norm(v).contains(wanted)),
        )
        .toList();
    return hits.skip(offset).take(limit).toList();
  }
}

/// Serveur simulé pour deux comptes : chaque compte a ses lignes et sa porte
/// (`Completer`) pour retenir la réponse aussi longtemps que voulu.
class AccountServer extends StockApi {
  AccountServer() : super(baseUrl: 'https://stock.test');

  Completer<void>? oldGate;
  Completer<void>? newGate;

  static Map<String, dynamic> _row(String prefix, int n) => {
    'id': '$prefix-$n',
    'productId': 'p-$prefix-$n',
    'code': '$prefix-${n.toString().padLeft(3, '0')}'.toUpperCase(),
    'nameFr': 'Pièce $prefix $n',
    'barcode': null,
    'stockCode': null,
    'nsn': null,
    'imageKey': null,
    'locationCode': 'Z1',
    'locationName': 'Rayon 1',
    'lotCode': null,
    'serialCode': null,
    'quantity': n,
    'updatedAt': '2026-01-01T00:00:00Z',
  };

  final oldRows = [_row('old', 1), _row('old', 2)];
  final newRows = [_row('new', 1), _row('new', 2)];

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    if (path != 'inventory.balances') throw StateError(path);
    final who = operatorId;
    if (who == 'old-account') {
      final gate = oldGate;
      if (gate != null) await gate.future;
      return oldRows;
    }
    final gate = newGate;
    if (gate != null) await gate.future;
    return newRows;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
  });

  Widget app(Widget home, {String locale = 'fr'}) => MaterialApp(
    theme: ThemeData(useMaterial3: true, fontFamily: 'Roboto'),
    locale: Locale(locale),
    supportedLocales: AppStrings.supportedLocales,
    localizationsDelegates: const [
      AppStringsDelegate(),
      ...GlobalMaterialLocalizations.delegates,
    ],
    home: home,
  );

  final s = AppStrings('fr');

  Future<void> pumpFrames(WidgetTester tester, [int count = 4]) async {
    for (var i = 0; i < count; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> openMore(WidgetTester tester) async {
    final more = find.text(s['loadMoreStock']);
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

  testWidgets(
    'DW 360 px : échec au 2e lot, état incomplet + reprise, 206 soldes sans doublon',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(360, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = DwServer()..failOffset100 = true;
      await tester.pumpWidget(
        app(
          StockBalancesScreen(api: server, role: 'operator', pageSize: 100),
        ),
      );
      await tester.pumpAndSettle();

      // Premier lot : 100 soldes, aucun état incomplet.
      expect(server.offsets, [0]);
      expect(server.limits, [100]);
      expect(find.byKey(const ValueKey('stock-incomplete')), findsNothing);
      expect(find.byKey(const ValueKey('stock-resume')), findsNothing);

      // Coupure sur le second lot (offset 100) : état incomplet + bouton.
      await openMore(tester);
      expect(server.offsets, [0, 100]);
      expect(find.byKey(const ValueKey('stock-incomplete')), findsOneWidget);
      expect(find.text('Liste incomplète'), findsOneWidget);
      expect(find.byKey(const ValueKey('stock-resume')), findsOneWidget);
      expect(find.text('Reprendre'), findsOneWidget);
      expect(tester.takeException(), isNull);

      // Reprise : offset 100 (avec doublon bal-099) puis offset 200 (7 lignes).
      await tester.ensureVisible(find.byKey(const ValueKey('stock-resume')));
      await tester.tap(find.byKey(const ValueKey('stock-resume')));
      await tester.pumpAndSettle();
      expect(server.offsets, [0, 100, 100, 200]);
      expect(server.limits.every((l) => l == 100), isTrue);
      expect(find.byKey(const ValueKey('stock-incomplete')), findsNothing);
      expect(find.byKey(const ValueKey('stock-resume')), findsNothing);
      expect(find.text(s['loadMoreStock']), findsNothing);

      // 206 lignes uniques, sans ligne de pied : childCount = 206*2 - 1.
      final list = tester.widget<ListView>(find.byType(ListView));
      final delegate = list.childrenDelegate as SliverChildBuilderDelegate;
      expect(delegate.childCount, 206 * 2 - 1);

      // Le doublon bal-099 (REF-100) n'apparaît qu'une fois dans la liste.
      await tester.scrollUntilVisible(
        find.text('REF-100 · Pièce 100'),
        600,
        scrollable: find.byType(Scrollable).last,
      );
      expect(find.text('REF-100 · Pièce 100'), findsOneWidget);

      // Dernière référence atteinte par la pagination.
      await tester.scrollUntilVisible(
        find.text('REF-206 · Roulement 6204'),
        600,
        scrollable: find.byType(Scrollable).last,
      );
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'DW 1440 px : recherche clavier de la dernière référence, fiche, emplacement, solde exact',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(1440, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = DwServer()..failOffset100 = true;
      await tester.pumpWidget(
        app(
          StockBalancesScreen(api: server, role: 'operator', pageSize: 100),
        ),
      );
      await tester.pumpAndSettle();

      // Coupe au 2e lot puis reprise complète (206 soldes chargés).
      await openMore(tester);
      expect(find.byKey(const ValueKey('stock-incomplete')), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('stock-resume')));
      await tester.pumpAndSettle();
      expect(server.offsets, [0, 100, 100, 200]);

      // Recherche au clavier (action clavier « rechercher ») de REF-206.
      await tester.enterText(find.byType(TextField), 'REF-206');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(server.terms.last, 'REF-206');
      expect(server.offsets.last, 0);
      expect(find.text('REF-206 · Roulement 6204'), findsOneWidget);
      expect(find.textContaining('A1 · Rayon nord'), findsWidgets);

      // Fiche : quantité exacte 12, emplacement A1.
      await tester.tap(find.text('REF-206 · Roulement 6204'));
      await tester.pumpAndSettle();
      final sheet = find.byType(BottomSheet);
      expect(sheet, findsOneWidget);
      expect(
        find.descendant(of: sheet, matching: find.text('Roulement 6204')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: sheet, matching: find.text('A1 · Rayon nord')),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: sheet,
          matching: find.text('12 ${s['pieces']}'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(of: sheet, matching: find.text('5305-01-123-4567')),
        findsOneWidget,
      );
      // Pas de lot ni de série pour cette référence.
      expect(
        find.descendant(of: sheet, matching: find.text(s['lotNumber'])),
        findsNothing,
      );
      expect(
        find.descendant(of: sheet, matching: find.text(s['serialNumber'])),
        findsNothing,
      );
      expect(tester.takeException(), isNull);

      // Fiche sans mouvement REF-205 : quantité 0, B2, ni lot ni série.
      await tester.tapAt(const Offset(10, 10));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'REF-205');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      expect(find.text('REF-205 · Joint plat 6204 sans mouvement'), findsOneWidget);
      await tester.tap(find.text('REF-205 · Joint plat 6204 sans mouvement'));
      await tester.pumpAndSettle();
      final idleSheet = find.byType(BottomSheet);
      expect(idleSheet, findsOneWidget);
      expect(
        find.descendant(of: idleSheet, matching: find.text('B2 · Réserve sud')),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: idleSheet,
          matching: find.text('0 ${s['pieces']}'),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(of: idleSheet, matching: find.text(s['lotNumber'])),
        findsNothing,
      );
      expect(
        find.descendant(of: idleSheet, matching: find.text(s['serialNumber'])),
        findsNothing,
      );
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'DW clavier 360 px : fiche sans mouvement lisible sans débordement',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(360, 900));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final server = DwServer();
      await tester.pumpWidget(
        app(
          StockBalancesScreen(api: server, role: 'operator', pageSize: 100),
        ),
      );
      await tester.pumpAndSettle();
      expect(server.offsets, [0]);
      await tester.enterText(find.byType(TextField), 'REF-205');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();
      await tester.tap(find.text('REF-205 · Joint plat 6204 sans mouvement'));
      await tester.pumpAndSettle();
      final sheet = find.byType(BottomSheet);
      expect(
        find.descendant(of: sheet, matching: find.text('B2 · Réserve sud')),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: sheet,
          matching: find.text('0 ${s['pieces']}'),
        ),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'DW : réponse tardive de l’ancien compte ignorée (nouveau compte déjà chargé)',
    (tester) async {
      final server = AccountServer();
      server.identifyOperator('old-account');
      server.oldGate = Completer<void>();
      await tester.pumpWidget(
        app(StockBalancesScreen(api: server, role: 'operator')),
      );
      await pumpFrames(tester);

      // Le nouveau compte charge ses lignes.
      server.identifyOperator('new-account');
      await pumpFrames(tester, 6);
      expect(find.textContaining('NEW-001'), findsOneWidget);
      expect(find.textContaining('NEW-002'), findsOneWidget);
      expect(find.textContaining('OLD-001'), findsNothing);

      // La réponse de l'ancien compte arrive après : elle est ignorée.
      server.oldGate!.complete();
      await pumpFrames(tester, 6);
      expect(find.textContaining('NEW-001'), findsOneWidget);
      expect(find.textContaining('NEW-002'), findsOneWidget);
      expect(find.textContaining('OLD-001'), findsNothing);
      expect(find.textContaining('OLD-002'), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'DW : réponse tardive de l’ancien compte ignorée (avant la réponse du nouveau)',
    (tester) async {
      final server = AccountServer();
      server.identifyOperator('old-account');
      server.oldGate = Completer<void>();
      await tester.pumpWidget(
        app(StockBalancesScreen(api: server, role: 'operator')),
      );
      await pumpFrames(tester);

      // Nouveau compte : sa requête est lancée mais encore en attente.
      server.newGate = Completer<void>();
      server.identifyOperator('new-account');
      await pumpFrames(tester, 4);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      // L'ancien compte répond le premier : ses lignes ne s'affichent pas.
      server.oldGate!.complete();
      await pumpFrames(tester, 4);
      expect(find.textContaining('OLD-001'), findsNothing);
      expect(find.textContaining('NEW-001'), findsNothing);

      // Le nouveau compte répond ensuite : seules ses lignes s'affichent.
      server.newGate!.complete();
      await pumpFrames(tester, 6);
      expect(find.textContaining('NEW-001'), findsOneWidget);
      expect(find.textContaining('OLD-001'), findsNothing);
      expect(find.textContaining('OLD-002'), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('DW : libellés FR / EN / TR / UK de l’état incomplet', (tester) async {
    const expected = {
      'fr': ['Liste incomplète', 'Reprendre'],
      'en': ['Incomplete list', 'Resume'],
      'tr': ['Liste eksik', 'Devam et'],
      'uk': ['Неповний список', 'Продовжити'],
    };
    await tester.binding.setSurfaceSize(const Size(360, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    for (final entry in expected.entries) {
      final server = DwServer()..failOffset100 = true;
      await tester.pumpWidget(
        app(
          StockBalancesScreen(
            api: server,
            role: 'operator',
            pageSize: 100,
          ),
          locale: entry.key,
        ),
      );
      await tester.pumpAndSettle();
      // Ouvre le lot suivant (échec simulé) via le bouton ou le pied de liste.
      final more = find.byIcon(Icons.expand_more);
      if (more.evaluate().isNotEmpty && more.hitTestable().evaluate().isNotEmpty) {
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
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
    }
  });
}

// ---------------------------------------------------------------------------
// Limites et cas qui nécessitent un vrai téléphone
// ---------------------------------------------------------------------------
//
// Ce fichier est un test automatisé sur données factices : serveur de stock
// simulé (DwServer, AccountServer), aucun réseau, aucun compte réel.
// Il ne prouve pas, et laisse à la recette physique / au PM :
// 1. Le scan physique : lecture optique d'une étiquette réelle (QR, DataMatrix,
//    Code 128), caméra et permission système. Non traité ici.
// 2. La coupure réseau réelle (mode avion, zone blanche) : ici coupée par
//    `failOffset100` sur l'offset 100, puis rétablie au second appel.
// 3. La déconnexion/reconnexion réelle d'un second compte : ici simulée par
//    `identifyOperator` et des réponses retenues par `Completer`.
// 4. Le clavier physique d'un appareil : ici `TextInputAction.search` est
//    déclenché par le test ; 360 px et 1440 px sont des tailles logiques.
// 5. Les langues : l'application déclare FR, EN, TR, UK ; AR et RU ne sont pas
//    dans `AppStrings.supportedLocales` (hors périmètre DW). Les clés
//    `stockIncomplete` et `stockResume` sont absentes de `app_strings.dart`
//    (hors périmètre) : l'écran utilise un repli local 4 langues ; le
//    raccordement des clés dans `app_strings.dart` revient au PM.
