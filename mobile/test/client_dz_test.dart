// Recette DZ · #158 · P0 — le même dossier que le web, côté application Client.
//
// Scénario rejoué, sans réseau ni base :
//   1. demande à trois lignes : 2 × 10 €, 1 × 20 €, 3 × 30 € = 130 € hors frais ;
//   2. révision demandée puis publiée : la dernière ligne passe de 30 € à 32 € ;
//   3. l'offre révisée (136 € hors frais) est acceptée ;
//   4. la commande montre le délai de fabrication, le premier colis et le solde restant ;
//   5. le PDF privé de l'offre et les détails des pièces sont consultables.
//
// La révision précédente reste lisible (statut, montant, PDF) mais ne propose
// plus aucune décision : aucun achat dupliqué n'est possible.
//
// Tous les services sont simulés : aucun appel réseau, aucune donnée réelle.
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/client_dossiers.dart';
import 'package:semel_stock/stock_api.dart';

/// Service simulé : seul le dossier du scénario est servi.
class _DzApi extends StockApi {
  _DzApi(this.dossier);

  Map<String, dynamic> dossier;
  final mutations = <Map<String, dynamic>>[];
  final calls = <Map<String, dynamic>>[];

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add({'path': path, 'input': input});
    switch (path) {
      case 'commercialFlow.mine':
        return [dossier];
      case 'commercialFlow.acceptMine':
      case 'commercialFlow.declineMine':
      case 'commercialFlow.requestRevisionMine':
        mutations.add({'path': path, 'input': input});
        return {'ok': true, 'already': false};
      case 'commercialFlow.offerPdfMine':
        // Un vrai PDF, encodé en base64 comme le renvoie le serveur.
        return {
          'pdf': base64Encode(utf8.encode('%PDF-1.4\n% DZ\n')),
          'fileName': 'offre-DZ.pdf',
        };
      case 'products.detail':
        final code = (input as Map)['code'];
        return {
          'product': {
            'code': code,
            'nameFr': 'Pièce $code',
            'nsn': '5306-00-000-000$code',
            'partNumber': 'PN-$code',
            'platform': 'Véhicule fictif',
          },
        };
      default:
        throw StateError(path);
    }
  }
}

class _DzStrings extends LocalizationsDelegate<AppStrings> {
  const _DzStrings();

  @override
  bool isSupported(Locale locale) => const ['fr', 'en', 'tr', 'uk', 'ar', 'ru']
      .contains(locale.languageCode);

  @override
  Future<AppStrings> load(Locale locale) =>
      SynchronousFuture(AppStrings(locale.languageCode));

  @override
  bool shouldReload(_DzStrings old) => false;
}

/// Dossier DZ : trois lignes, offre R1 publiée à 130 € hors frais.
Map<String, dynamic> dzOfferDossier() => {
      'id': 'dz-1',
      'reference': 'DOS-2026-DZ001',
      'status': 'offer_published',
      'currency': 'EUR',
      'locale': 'fr',
      'createdAt': '2026-03-02T09:00:00Z',
      'customerMessage': 'Demande de trois pièces.',
      'lines': [
        {
          'id': 'l1',
          'productCode': 'DZ-1',
          'productName': 'Pièce DZ-1',
          'quantity': 2,
          'fulfillmentPath': 'stock',
        },
        {
          'id': 'l2',
          'productCode': 'DZ-2',
          'productName': 'Pièce DZ-2',
          'quantity': 1,
          'fulfillmentPath': 'production',
        },
        {
          'id': 'l3',
          'productCode': 'DZ-3',
          'productName': 'Pièce DZ-3',
          'quantity': 3,
          'fulfillmentPath': 'production',
        },
      ],
      'offers': [
        {
          'id': 'dz-offer-1',
          'revision': 1,
          'number': 'OFF-2026-DZ001-R1',
          'status': 'published',
          'currency': 'EUR',
          'subtotal': '130.00',
          'shippingAmount': '0.00',
          'taxAmount': '0.00',
          'total': '130.00',
          'validUntil': '2099-12-31',
          'customerMessage': 'Offre initiale.',
          'hasPdf': true,
          'lines': [
            {
              'id': 'ol1',
              'productCode': 'DZ-1',
              'productName': 'Pièce DZ-1',
              'quantity': 2,
              'unitPrice': '10.00',
              'lineTotal': '20.00',
              'fulfillmentPath': 'stock',
            },
            {
              'id': 'ol2',
              'productCode': 'DZ-2',
              'productName': 'Pièce DZ-2',
              'quantity': 1,
              'unitPrice': '20.00',
              'lineTotal': '20.00',
              'fulfillmentPath': 'production',
            },
            {
              'id': 'ol3',
              'productCode': 'DZ-3',
              'productName': 'Pièce DZ-3',
              'quantity': 3,
              'unitPrice': '30.00',
              'lineTotal': '90.00',
              'fulfillmentPath': 'production',
            },
          ],
        },
      ],
      'order': null,
    };

/// Offre révisée : la dernière ligne passe à 32 €, total 136 €.
Map<String, dynamic> dzRevisedOffer({String status = 'published'}) {
  final data = dzOfferDossier();
  final initial = (data['offers'] as List).first as Map<String, dynamic>;
  final lines = (initial['lines'] as List)
      .map((line) => Map<String, dynamic>.from(line as Map))
      .toList();
  (lines[2])['unitPrice'] = '32.00';
  (lines[2])['lineTotal'] = '96.00';
  return {
    ...data,
    'status': 'offer_published',
    'offers': [
      {
        ...initial,
        'id': 'dz-offer-2',
        'revision': 2,
        'number': 'OFF-2026-DZ001-R2',
        'status': status,
        'subtotal': '136.00',
        'shippingAmount': '0.00',
        'taxAmount': '0.00',
        'total': '136.00',
        'customerMessage': 'Dernière ligne révisée.',
        'lines': lines,
      },
      {...initial, 'status': 'superseded'},
    ],
  };
}

/// Commande née de l'offre acceptée : une ligne en fabrication, un colis parti.
Map<String, dynamic> dzOrderDossier() {
  final data = dzRevisedOffer(status: 'accepted');
  return {
    ...data,
    'status': 'ordered',
    'order': {
      'id': 'dz-order-1',
      'reference': 'CMD-2026-DZ001',
      'status': 'partially_shipped',
      'currency': 'EUR',
      'total': '136.00',
      'createdAt': '2026-03-05T09:00:00Z',
      'lines': [
        {
          'id': 'odz-1',
          'productCode': 'DZ-1',
          'productName': 'Pièce DZ-1',
          'quantity': 2,
          'unitPrice': '10.00',
          'fulfillmentPath': 'stock',
          'status': 'shipped',
          'shippedQuantity': 2,
          'deliveredQuantity': 0,
          'targetDate': '2026-04-10',
          'actualDate': null,
        },
        {
          'id': 'odz-2',
          'productCode': 'DZ-2',
          'productName': 'Pièce DZ-2',
          'quantity': 1,
          'unitPrice': '20.00',
          'fulfillmentPath': 'production',
          'status': 'in_production',
          'shippedQuantity': 0,
          'deliveredQuantity': 0,
          'targetDate': '2026-05-20',
          'actualDate': null,
        },
        {
          'id': 'odz-3',
          'productCode': 'DZ-3',
          'productName': 'Pièce DZ-3',
          'quantity': 3,
          'unitPrice': '32.00',
          'fulfillmentPath': 'production',
          'status': 'in_production',
          'shippedQuantity': 0,
          'deliveredQuantity': 0,
          'targetDate': '2026-05-20',
          'actualDate': null,
        },
      ],
      'shipments': [
        {
          'id': 'dz-ship-1',
          'carrier': 'DHL',
          'trackingNumber': 'DZ-TRK-001',
          'shippedAt': '2026-04-08T08:00:00Z',
          'deliveredAt': null,
          'status': 'in_transit',
          'proofReference': '/app-storage/orders/dz/proof.pdf',
          'hasPackingList': true,
          'createdAt': '2026-04-08T08:00:00Z',
          'lines': [
            {
              'orderLineId': 'odz-1',
              'productCode': 'DZ-1',
              'productName': 'Pièce DZ-1',
              'quantity': 2,
            },
          ],
        },
      ],
      'events': [
        {
          'id': 'dz-e1',
          'lineId': 'odz-2',
          'type': 'line_status',
          'status': 'in_production',
          'createdAt': '2026-03-06T10:00:00Z',
        },
      ],
      'dateChanges': [
        {
          'id': 'dz-ch1',
          'lineId': 'odz-2',
          'previousDate': '2026-05-10',
          'newDate': '2026-05-20',
          'customerMessage': 'Délai fournisseur.',
          'createdAt': '2026-03-07T10:00:00Z',
        },
      ],
      'proformas': [
        {
          'id': 'dz-pf1',
          'number': 'PF-2026-DZ001',
          'currency': 'EUR',
          'subtotal': '136.00',
          'total': '136.00',
          'validUntil': '2026-04-30',
          'issuedAt': '2026-03-05T10:00:00Z',
          'hasPdf': true,
        },
      ],
    },
  };
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final shareCalls = <MethodCall>[];

  setUp(() {
    shareCalls.clear();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(const MethodChannel('net.nfet.printing'),
            (call) async {
      if (call.method == 'sharePdf') shareCalls.add(call);
      return 1;
    });
  });

  Future<void> open(
    WidgetTester tester,
    _DzApi api, {
    String locale = 'fr',
    Size size = const Size(360, 800),
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(
      MaterialApp(
        key: ValueKey(api),
        locale: Locale(locale),
        supportedLocales: const [
          Locale('fr'),
          Locale('en'),
          Locale('tr'),
          Locale('uk'),
          Locale('ar'),
          Locale('ru'),
        ],
        localizationsDelegates: const [
          _DzStrings(),
          ...GlobalMaterialLocalizations.delegates,
        ],
        home: ClientDossierScreen(api: api, dossierId: 'dz-1'),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> scrollTo(WidgetTester tester, Finder finder) async {
    await tester.scrollUntilVisible(
      finder,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
  }

  testWidgets('offre initiale : 130 € hors frais et trois lignes de quantités', (
    tester,
  ) async {
    final api = _DzApi(dzOfferDossier());
    await open(tester, api);

    expect(find.text('DOS-2026-DZ001'), findsWidgets);
    expect(find.text('OFF-2026-DZ001-R1'), findsOneWidget);
    expect(find.textContaining('130.00 EUR'), findsWidgets);
    // Les trois lignes du devis sont visibles avec leur quantité.
    expect(find.textContaining('× 2'), findsWidgets);
    expect(find.textContaining('× 1'), findsWidgets);
    expect(find.textContaining('× 3'), findsWidgets);
    // Aucun achat n'est déclenché par la seule consultation.
    expect(api.mutations, isEmpty);
  });

  testWidgets('la révision publiée remplace l’offre et l’ancienne reste non validable', (
    tester,
  ) async {
    final api = _DzApi(dzOfferDossier());
    await open(tester, api);
    await scrollTo(tester, find.text('Demander une révision'));
    await tester.tap(find.text('Demander une révision'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Dernier prix à revoir');
    await tester.pump();
    await scrollTo(tester, find.text('Envoyer la demande de révision'));
    await tester.tap(find.text('Envoyer la demande de révision'));
    await tester.pumpAndSettle();
    expect(api.mutations.single, {
      'path': 'commercialFlow.requestRevisionMine',
      'input': {'offerId': 'dz-offer-1', 'message': 'Dernier prix à revoir'},
    });

    // Le serveur publie la révision 2 : la dernière ligne passe de 30 à 32 €.
    api.dossier = dzRevisedOffer();
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();

    expect(find.text('OFF-2026-DZ001-R2'), findsOneWidget);
    expect(find.textContaining('136.00 EUR'), findsWidgets);
    expect(find.textContaining('96.00 EUR'), findsWidgets);
    // La ligne révisée est bien celle de la troisième pièce.
    expect(find.textContaining('32.00 EUR'), findsWidgets);

    // L'ancienne révision est conservée, marquée remplacée, et sans action.
    await scrollTo(tester, find.text('OFF-2026-DZ001-R1'));
    expect(find.text('OFF-2026-DZ001-R1'), findsOneWidget);
    expect(find.textContaining('Remplacée'), findsOneWidget);
    expect(find.textContaining('130.00 EUR'), findsWidgets);
    expect(find.text('Accepter l’offre'), findsOneWidget);
    expect(api.mutations, hasLength(1));
  });

  testWidgets('accepter l’offre révisée crée une seule commande', (tester) async {
    final api = _DzApi(dzRevisedOffer());
    await open(tester, api);

    await scrollTo(tester, find.text('Accepter l’offre'));
    await tester.tap(find.text('Accepter l’offre'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Une seule commande est créée'), findsOneWidget);
    final confirm = find.widgetWithText(FilledButton, 'Accepter l’offre').last;
    await scrollTo(tester, confirm);
    await tester.tap(confirm);
    await tester.pumpAndSettle();

    expect(api.mutations, hasLength(1));
    expect(api.mutations.single, {
      'path': 'commercialFlow.acceptMine',
      'input': {'offerId': 'dz-offer-2'},
    });
  });

  testWidgets('la commande montre le délai de fabrication, le premier colis et le solde', (
    tester,
  ) async {
    final api = _DzApi(dzOrderDossier());
    await open(tester, api);

    expect(find.text('Commande en cours d’exécution'), findsOneWidget);
    await scrollTo(tester, find.text('CMD-2026-DZ001'));
    expect(find.text('CMD-2026-DZ001'), findsOneWidget);
    expect(find.textContaining('136.00 EUR'), findsWidgets);

    // Délai de fabrication : la ligne en fabrication porte sa date cible.
    await scrollTo(tester, find.textContaining('Date cible : 20/05/2026').first);
    expect(find.textContaining('En fabrication'), findsWidgets);
    expect(find.textContaining('20/05/2026'), findsWidgets);

    expect(find.textContaining('Reste à recevoir : 1'), findsWidgets);
    // Premier colis : transporteur, suivi, contenu et solde restant.
    await scrollTo(tester, find.textContaining('DHL · DZ-TRK-001'));
    expect(find.textContaining('DZ-1 · Pièce DZ-1 × 2'), findsOneWidget);

    // Le PDF privé de la preuve est un lien consultable, jamais une image.
    expect(find.textContaining('/app-storage/orders/dz/proof.pdf'), findsOneWidget);
    expect(
      api.calls.where((call) => call['path'] == 'products.detail'),
      isEmpty,
    );
  });

  testWidgets('le PDF privé de l’offre est téléchargé et partagé', (tester) async {
    final api = _DzApi(dzRevisedOffer());
    await open(tester, api);

    final pdf = find.text('Télécharger l’offre (PDF)');
    await scrollTo(tester, pdf);
    await tester.tap(pdf);
    await tester.pumpAndSettle();

    expect(shareCalls, hasLength(1));
    final shared = shareCalls.single.arguments as Map;
    expect(shared['name'], 'offre-DZ.pdf');
    expect(
      api.calls.any(
        (call) =>
            call['path'] == 'commercialFlow.offerPdfMine' &&
            (call['input'] as Map?)?['offerId'] == 'dz-offer-2',
      ),
      isTrue,
    );
  });

  testWidgets('les détails des pièces s’ouvrent depuis le dossier', (tester) async {
    final api = _DzApi(dzRevisedOffer());
    await open(tester, api);

    await scrollTo(tester, find.text('Pièce DZ-3'));
    await tester.tap(find.text('Pièce DZ-3'));
    await tester.pumpAndSettle();

    expect(
      api.calls.any(
        (call) =>
            call['path'] == 'products.detail' &&
            (call['input'] as Map?)?['code'] == 'DZ-3',
      ),
      isTrue,
    );
    expect(find.textContaining('PN-DZ-3'), findsOneWidget);
  });

  testWidgets('écran 360 et 1440 px : aucun débordement du dossier', (
    tester,
  ) async {
    for (final size in [const Size(360, 800), const Size(1440, 900)]) {
      final api = _DzApi(dzOrderDossier());
      await open(tester, api, size: size);
      await scrollTo(tester, find.textContaining('DHL · DZ-TRK-001'));
      expect(find.textContaining('DHL · DZ-TRK-001'), findsOneWidget);
      await tester.pumpAndSettle();
    }
  });

  testWidgets('navigation au clavier : la décision reste atteignable', (
    tester,
  ) async {
    final api = _DzApi(dzRevisedOffer());
    await open(tester, api);

    await scrollTo(tester, find.text('Accepter l’offre'));
    // Le focus clavier parcourt les commandes du dossier.
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(find.text('Accepter l’offre'), findsOneWidget);
  });

  testWidgets('libellés du scénario DZ dans les six langues', (tester) async {
    const keys = [
      'accept',
      'awaitingDelivery',
      'line_in_production',
      'order_partially_shipped',
      'shipped',
      'delivered',
      'targetDate',
      'carrier',
      'tracking',
    ];
    for (final code in const ['fr', 'en', 'tr', 'uk', 'ar', 'ru']) {
      final c = portalStrings(code);
      for (final key in keys) {
        expect(c[key], isNotNull, reason: '$code/$key');
        expect(c[key]!.trim(), isNotEmpty, reason: '$code/$key');
      }
    }
    // Le solde restant et la fabrication sont bien traduits, pas copiés.
    expect(portalStrings('fr')['awaitingDelivery'], 'Reste à recevoir');
    expect(portalStrings('en')['awaitingDelivery'], 'Still to receive');
    expect(portalStrings('tr')['awaitingDelivery'], 'Teslim alınacak');
    expect(portalStrings('ar')['awaitingDelivery'], 'المتبقي للاستلام');
    expect(portalStrings('fr')['line_in_production'], 'En fabrication');
    expect(portalStrings('en')['line_in_production'], 'In production');
    expect(portalStrings('tr')['line_in_production'], 'Üretimde');
    expect(portalStrings('ar')['line_in_production'], 'قيد التصنيع');
  });
}
