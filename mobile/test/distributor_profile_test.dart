import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/client/distributor_profile.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/stock_api.dart';

/// API factice : `distributor.mine` / `accept` / `decline` simulés, avec
/// coupure réseau, refus de session et préférences locales en mémoire.
class DistributorApi extends StockApi {
  DistributorApi({this.offline = false});

  bool offline;
  bool denied = false;
  final Map<String, dynamic> mine = {
    'progress': {
      'deliveredCount': 2,
      'threshold': 3,
      'remaining': 1,
      'periodDays': 365,
      'percent': 66,
      'eligible': false,
      'nextStep': 'keep_collecting',
      'activeBenefits': [],
      'exclusiveTerritory': null,
    },
    'offers': [
      {
        'id': '11111111-1111-4111-8111-111111111111',
        'state': 'proposed',
        'validUntil': '2099-01-15T10:00:00.000Z',
        'decidedAt': null,
        'terms': {
          'version': 'V2-2026',
          'startsAt': '2026-01-01T10:00:00.000Z',
          'durationDays': 365,
          'zone': {'code': 'TR-KONYA', 'label': 'Konya', 'exclusive': true},
          'commitment': 'Approvisionnement trimestriel de la zone.',
          'benefits': [
            {'kind': 'offer_discount', 'label': '12%', 'discountPercent': 12},
            {'kind': 'response_priority', 'label': 'Réponse prioritaire'},
          ],
        },
      },
      {
        'id': '22222222-2222-4222-8222-222222222222',
        'state': 'accepted',
        'validUntil': '2099-02-01T00:00:00.000Z',
        'decidedAt': '2026-02-01T10:00:00.000Z',
        'terms': {
          'version': 'V1',
          'durationDays': 30,
          'zone': {'code': 'FR-IDF', 'label': 'Île-de-France', 'exclusive': false},
          'commitment': 'Conditions précédentes.',
          'benefits': [],
        },
      },
    ],
  };

  final List<Map<String, dynamic>> calls = [];
  final Map<String, String> preferences = {};
  bool acceptResult = true;
  bool declineResult = true;

  @override
  Future<String?> localPreference(String key) async => preferences[key];

  @override
  Future<void> setLocalPreference(String key, String value) async {
    preferences[key] = value;
  }

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add({'path': path, 'input': input, 'mutation': mutation});
    if (denied) throw const AccessDenied('Accès refusé');
    if (offline) throw const ApiException('réseau indisponible');
    switch (path) {
      case 'distributor.mine':
        return jsonDecode(jsonEncode(mine));
      case 'distributor.accept':
        return {'ok': acceptResult};
      case 'distributor.decline':
        return {'ok': declineResult};
      case 'orders.mine':
      case 'quotes.mineByEmail':
      case 'commercialFlow.mine':
      case 'clientPush.inbox':
        return <dynamic>[];
      default:
        throw StateError(path);
    }
  }
}

const _account = {'id': 'c1', 'email': 'client@example.test'};
const _offerId = '11111111-1111-4111-8111-111111111111';

/// Ouvre l'écran, en repartant d'un état neuf comme après une reconnexion.
Future<void> _open(
  WidgetTester tester,
  DistributorApi api, {
  Map<String, dynamic> account = _account,
  DateTime? now,
}) async {
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pumpAndSettle();
  await tester.pumpWidget(
    MaterialApp(
      home: DistributorProfileScreen(
        api: api,
        user: account,
        now: now == null ? null : () => now,
      ),
    ),
  );
  await tester.pumpAndSettle();
}

/// Fait défiler l'écran jusqu'à [target], en exigeant qu'il soit construit.
Future<void> _scrollTo(WidgetTester tester, Finder target) async {
  expect(target, findsOneWidget);
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
}

/// Horloge locale sous laquelle l'écran formate ses dates.
DateTime _local(int year, int month, int day, [int hour = 0, int minute = 0]) =>
    DateTime(year, month, day, hour, minute);

void main() {
  testWidgets('progression, avantages et échéance sont affichés depuis mine', (
    tester,
  ) async {
    final api = DistributorApi();
    await _open(tester, api, now: _local(2026, 6, 1));
    expect(api.calls.single['path'], 'distributor.mine');
    expect(api.calls.single['mutation'], isFalse);
    expect(find.text('Programme distributeur'), findsOneWidget);
    expect(find.textContaining('2 / 3'), findsOneWidget);
    expect(find.textContaining('365'), findsWidgets);
    expect(
      find.text('Le client n’a pas atteint le nombre de livraisons requis.'),
      findsOneWidget,
    );
    expect(find.textContaining('Konya · TR-KONYA · À examiner'), findsOneWidget);
    expect(find.textContaining('V2-2026'), findsOneWidget);
    expect(find.textContaining('365 Jours'), findsWidgets);
    expect(find.textContaining('Exclusivité'), findsOneWidget);
    expect(find.textContaining('Remise · 12%'), findsOneWidget);
    expect(find.textContaining('Réponse prioritaire'), findsOneWidget);
    expect(find.textContaining('Offre valable jusqu’au'), findsOneWidget);
    // Acceptée le 01/02/2026 pour 30 jours : l'échéance est affichée.
    final endsAt = DateTime.parse('2026-02-01T10:00:00.000Z')
        .add(const Duration(days: 30))
        .toLocal();
    final endLabel =
        '${endsAt.day.toString().padLeft(2, '0')}/${endsAt.month.toString().padLeft(2, '0')}/${endsAt.year}';
    await _scrollTo(tester, find.textContaining('Fin de l’accord'));
    expect(find.textContaining(endLabel), findsOneWidget);
    expect(find.textContaining('Île-de-France · FR-IDF · Acceptée'), findsOneWidget);
  });

  testWidgets('une proposition expirée ou révoquée ne peut plus être acceptée', (
    tester,
  ) async {
    final api = DistributorApi();
    // L'état décidé par le serveur (`visibleState`) fait foi.
    final proposed = Map<String, dynamic>.from(
      (api.mine['offers'] as List).first as Map,
    );
    api.mine['offers'] = [
      {...proposed, 'state': 'expired'},
      {...proposed, 'id': '33333333-3333-4333-8333-333333333333', 'state': 'revoked'},
    ];
    await _open(tester, api, now: _local(2026, 1, 20));
    await _scrollTo(tester, find.textContaining('TR-KONYA · Expirée'));
    expect(find.textContaining('TR-KONYA · Expirée'), findsOneWidget);
    await _scrollTo(tester, find.textContaining('TR-KONYA · Révoquée'));
    expect(find.textContaining('TR-KONYA · Révoquée'), findsOneWidget);
    // Ni case de consentement ni décision possible pour l'une ou l'autre.
    expect(find.byKey(ValueKey('distributor-consent-$_offerId')), findsNothing);
    expect(find.byKey(const ValueKey('distributor-accept-$_offerId')), findsNothing);
    expect(
      find.byKey(const ValueKey('distributor-decline-33333333-3333-4333-8333-333333333333')),
      findsNothing,
    );
  });

  testWidgets(
    'accepter exige la case cochée puis envoie version, zone et durée exactes',
    (tester) async {
      final api = DistributorApi();
      await _open(tester, api);
      final accept = find.byKey(const ValueKey('distributor-accept-$_offerId'));
      await _scrollTo(tester, accept);
      // Sans consentement, le bouton est inactif.
      expect(tester.widget<FilledButton>(accept).onPressed, isNull);
      await tester.tap(find.byKey(const ValueKey('distributor-consent-$_offerId')));
      await tester.pumpAndSettle();
      expect(tester.widget<FilledButton>(accept).onPressed, isNotNull);
      api.mine['offers'] = [
        {
          ...(api.mine['offers'] as List).first,
          'state': 'accepted',
          'decidedAt': '2026-01-02T09:00:00.000Z',
        },
      ];
      await tester.tap(accept);
      await tester.pumpAndSettle();
      final decision = api.calls.firstWhere((c) => c['path'] == 'distributor.accept');
      expect(decision['mutation'], isTrue);
      expect(decision['input'], {
        'proposalId': _offerId,
        'acceptedVersion': 'V2-2026',
        'acceptedZoneCode': 'TR-KONYA',
        'acceptedDurationDays': 365,
      });
      expect(find.text('Décision enregistrée.'), findsOneWidget);
      expect(find.textContaining('TR-KONYA · Acceptée'), findsOneWidget);
      expect(api.calls.last['path'], 'distributor.mine');
    },
  );

  testWidgets('un accord accepté au-delà de sa durée affiche son échéance', (
    tester,
  ) async {
    final api = DistributorApi();
    // Acceptée le 01/02/2026 pour 30 jours, l'horloge étant au 20/03/2026.
    await _open(tester, api, now: _local(2026, 3, 20));
    await _scrollTo(tester, find.textContaining('Fin de l’accord'));
    expect(find.textContaining('Expirée'), findsOneWidget);
    expect(find.textContaining('Île-de-France · FR-IDF · Acceptée'), findsOneWidget);
  });

  testWidgets('refuser envoie seulement l’identifiant et affiche le refus', (
    tester,
  ) async {
    final api = DistributorApi();
    await _open(tester, api);
    final decline = find.byKey(const ValueKey('distributor-decline-$_offerId'));
    await _scrollTo(tester, decline);
    api.mine['offers'] = [
      {
        ...(api.mine['offers'] as List).first,
        'state': 'declined',
        'decidedAt': '2026-01-02T09:00:00.000Z',
      },
    ];
    await tester.tap(decline);
    await tester.pumpAndSettle();
    final decision = api.calls.firstWhere((c) => c['path'] == 'distributor.decline');
    expect(decision['mutation'], isTrue);
    expect(decision['input'], {'proposalId': _offerId});
    expect(find.textContaining('TR-KONYA · Refusée'), findsOneWidget);
  });

  testWidgets('une réponse ok:false laisse la proposition à examiner', (
    tester,
  ) async {
    final api = DistributorApi()..acceptResult = false;
    await _open(tester, api);
    await _scrollTo(tester, find.byKey(const ValueKey('distributor-consent-$_offerId')));
    await tester.tap(find.byKey(const ValueKey('distributor-consent-$_offerId')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('distributor-accept-$_offerId')));
    await tester.pumpAndSettle();
    expect(find.text('Action impossible'), findsOneWidget);
    expect(find.textContaining('TR-KONYA · À examiner'), findsOneWidget);
  });

  testWidgets(
    'hors connexion : la dernière vue du compte est relue en lecture seule',
    (tester) async {
      final api = DistributorApi();
      await _open(tester, api);
      expect(api.preferences.keys, contains(distributorCacheKey('id:c1')));

      // Nouvelle ouverture hors connexion : la vue enregistrée revient.
      api.offline = true;
      api.calls.clear();
      await _open(tester, api);
      expect(find.textContaining('Hors connexion : dernière vue connue'), findsOneWidget);
      expect(find.textContaining('2 / 3'), findsOneWidget);
      expect(find.textContaining('Konya · TR-KONYA · À examiner'), findsOneWidget);
      final accept = find.byKey(const ValueKey('distributor-accept-$_offerId'));
      await _scrollTo(tester, accept);
      await tester.tap(find.byKey(const ValueKey('distributor-consent-$_offerId')));
      await tester.pumpAndSettle();
      // Hors connexion, aucune décision n'est possible ni mise en file.
      expect(tester.widget<FilledButton>(accept).onPressed, isNull);
      expect(
        tester
            .widget<TextButton>(
              find.byKey(const ValueKey('distributor-decline-$_offerId')),
            )
            .onPressed,
        isNull,
      );
      expect(api.calls.where((c) => c['mutation'] == true), isEmpty);
    },
  );

  testWidgets('hors connexion sans vue enregistrée : message et nouvel essai', (
    tester,
  ) async {
    final api = DistributorApi(offline: true);
    await _open(tester, api);
    expect(find.textContaining('Hors connexion : dernière vue connue'), findsNothing);
    expect(find.text('Réessayer'), findsOneWidget);
    api.offline = false;
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.textContaining('2 / 3'), findsOneWidget);
  });

  testWidgets('une décision hors connexion est refusée sans rien modifier', (
    tester,
  ) async {
    final api = DistributorApi();
    await _open(tester, api);
    await _scrollTo(tester, find.byKey(const ValueKey('distributor-consent-$_offerId')));
    await tester.tap(find.byKey(const ValueKey('distributor-consent-$_offerId')));
    await tester.pumpAndSettle();
    api.offline = true;
    await tester.tap(find.byKey(const ValueKey('distributor-accept-$_offerId')));
    await tester.pumpAndSettle();
    expect(
      find.text('Hors connexion : aucune décision possible pour le moment.'),
      findsOneWidget,
    );
    expect(find.textContaining('TR-KONYA · À examiner'), findsOneWidget);
    expect(api.calls.where((c) => c['mutation'] == true), hasLength(1));
  });

  testWidgets('un autre compte ne lit jamais la vue du compte précédent', (
    tester,
  ) async {
    final api = DistributorApi();
    await _open(tester, api);
    await _scrollTo(tester, find.byKey(const ValueKey('distributor-consent-$_offerId')));
    await tester.tap(find.byKey(const ValueKey('distributor-consent-$_offerId')));
    await tester.pumpAndSettle();

    // Changement de compte hors connexion : aucune donnée du compte c1.
    api.offline = true;
    await _open(tester, api, account: const {'id': 'c2', 'email': 'autre@example.test'});
    expect(find.textContaining('TR-KONYA'), findsNothing);
    expect(find.textContaining('2 / 3'), findsNothing);
    expect(find.textContaining('Hors connexion : dernière vue connue'), findsNothing);

    // Changement de compte en ligne : le consentement de c1 n'est pas repris.
    api.offline = false;
    await _open(tester, api, account: const {'id': 'c1', 'email': 'client@example.test'});
    await _scrollTo(tester, find.byKey(const ValueKey('distributor-consent-$_offerId')));
    expect(
      tester
          .widget<CheckboxListTile>(
            find.byKey(const ValueKey('distributor-consent-$_offerId')),
          )
          .value,
      isFalse,
    );
    expect(
      tester
          .widget<FilledButton>(
            find.byKey(const ValueKey('distributor-accept-$_offerId')),
          )
          .onPressed,
      isNull,
    );
  });

  testWidgets('session refusée : aucune donnée locale n’est montrée', (
    tester,
  ) async {
    final api = DistributorApi();
    await _open(tester, api);
    expect(api.preferences[distributorCacheKey('id:c1')], isNotNull);
    api.denied = true;
    await _open(tester, api);
    expect(find.textContaining('TR-KONYA'), findsNothing);
    expect(find.textContaining('Hors connexion'), findsNothing);
  });

  testWidgets('le menu du client ouvre le profil distributeur', (tester) async {
    final api = DistributorApi();
    await tester.pumpWidget(
      MaterialApp(
        home: ClientHome(
          api: api,
          user: _account,
          onLogout: () async {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byType(PopupMenuButton<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Programme distributeur'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Konya · TR-KONYA · À examiner'), findsOneWidget);
    expect(api.calls.where((c) => c['path'] == 'distributor.mine'), hasLength(1));
  });
}
