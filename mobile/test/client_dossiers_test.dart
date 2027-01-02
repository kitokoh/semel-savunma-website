import 'dart:async';
import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/client_dossiers.dart';
import 'package:semel_stock/stock_api.dart';

class DossierApi extends StockApi {
  Map<String, dynamic>? dossier;
  bool fail = false;
  Future<Map<String, String>> Function()? packingResponse;
  /// Bloque les mutations tant qu'il n'est pas complété (double appui).
  Completer<void>? mutationGate;
  /// Erreur à renvoyer par la prochaine mutation, puis effacée.
  Object? mutationError;
  /// Réponse PDF par procédure : (`offline` = échec réseau simulé).
  final pdfResponses = <String, Future<Map<String, dynamic>> Function()>{};
  /// Dossiers visibles par compte, pour un changement de compte réel.
  final accounts = <String, List<Map<String, dynamic>>>{};
  final mutations = <Map<String, dynamic>>[];
  final calls = <Map<String, dynamic>>[];
  final binaryCalls = <String>[];

  @override
  Future<Uint8List> getBinary(String path) async {
    binaryCalls.add(path);
    return Uint8List(0);
  }

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add({'path': path, 'input': input});
    switch (path) {
      case 'commercialFlow.mine':
        if (fail) throw const ApiException('offline');
        final owner = operatorId;
        if (owner != null && accounts.containsKey(owner)) return accounts[owner]!;
        return dossier == null ? <dynamic>[] : [dossier!];
      case 'commercialFlow.acceptMine':
      case 'commercialFlow.declineMine':
      case 'commercialFlow.requestRevisionMine':
        mutations.add({'path': path, 'input': input});
        if (mutationGate != null) await mutationGate!.future;
        final failure = mutationError;
        if (failure != null) {
          mutationError = null;
          throw failure;
        }
        return {'ok': true, 'already': false};
      case 'commercialFlow.offerPdfMine':
      case 'commercialFlow.proformaPdfMine':
        final handler = pdfResponses[path];
        if (handler != null) return handler();
        return {'pdf': '', 'fileName': 'document.pdf'};
      case 'commercialFlow.packingListPdfMine':
        return packingResponse!();
      case 'products.detail':
        return {
          'product': {
            'code': (input as Map)['code'],
            'nameFr': 'Filtre à huile',
          },
        };
      case 'cms.publicMedia':
        return [];
      default:
        throw StateError(path);
    }
  }
}

Map<String, dynamic> offerDossier() => {
      'id': 'd1',
      'reference': 'DOS-2026-ABC123',
      'status': 'offer_published',
      'currency': 'EUR',
      'locale': 'fr',
      'createdAt': '2026-02-04T10:00:00Z',
      'customerMessage': 'Merci de chiffrer ces pièces.',
      'lines': [
        {
          'id': 'l1',
          'productCode': 'A-1',
          'productName': 'Filtre à huile',
          'quantity': 2,
          'fulfillmentPath': 'stock',
        },
      ],
      'offers': [
        {
          'id': 'offer-2',
          'revision': 2,
          'number': 'OFF-2026-ABC123-R2',
          'status': 'published',
          'currency': 'EUR',
          'subtotal': '20.00',
          'shippingAmount': '3.00',
          'taxAmount': '2.00',
          'total': '25.00',
          'validUntil': '2099-12-31',
          'customerMessage': 'Offre révisée.',
          'hasPdf': true,
          'lines': [
            {
              'productCode': 'A-1',
              'productName': 'Filtre à huile',
              'quantity': 2,
              'unitPrice': '10.00',
              'lineTotal': '20.00',
              'fulfillmentPath': 'stock',
            },
          ],
        },
        {
          'id': 'offer-1',
          'revision': 1,
          'number': 'OFF-2026-ABC123-R1',
          'status': 'superseded',
          'currency': 'EUR',
          'total': '22.00',
          'validUntil': '2026-02-20',
          'hasPdf': true,
          'lines': [],
        },
      ],
      'order': null,
    };

Map<String, dynamic> orderDossier({bool packingList = false}) => {
      ...offerDossier(),
      'status': 'ordered',
      'offers': [
        {
          ...(offerDossier()['offers'] as List).first as Map<String, dynamic>,
          'id': 'offer-2',
          'status': 'accepted',
          'acceptedAt': '2026-02-06T09:00:00Z',
        },
      ],
      'order': {
        'id': 'o1',
        'reference': 'CMD-2026-000777',
        'status': 'in_progress',
        'currency': 'EUR',
        'total': '25.00',
        'createdAt': '2026-02-06T09:00:00Z',
        'lines': [
          {
            'id': 'ol1',
            'productCode': 'A-1',
            'productName': 'Filtre à huile',
            'quantity': 4,
            'unitPrice': '10.00',
            'fulfillmentPath': 'production',
            'status': 'qc',
            'shippedQuantity': 0,
            'deliveredQuantity': 0,
            'targetDate': '2026-12-20',
            'actualDate': null,
          },
        ],
        'shipments': [
          {
            'id': 'sh1',
            'carrier': 'DHL',
            'trackingNumber': 'TRK-123',
            'shippedAt': '2026-12-10T08:00:00Z',
            'deliveredAt': null,
            'status': 'in_transit',
            'proofReference': '/app-storage/orders/o1/proof.pdf',
            'hasPackingList': packingList,
            'createdAt': '2026-12-10T08:00:00Z',
            'lines': [
              {
                'orderLineId': 'ol1',
                'productCode': 'A-1',
                'productName': 'Filtre à huile',
                'quantity': 2,
              },
            ],
          },
        ],
        'events': [
          {
            'id': 'e1',
            'lineId': 'ol1',
            'type': 'line_status',
            'status': 'qc',
            'createdAt': '2026-12-05T12:00:00Z',
          },
        ],
        'dateChanges': [
          {
            'id': 'ch1',
            'lineId': 'ol1',
            'previousDate': '2026-12-01',
            'newDate': '2026-12-20',
            'customerMessage': 'Délai fournisseur ajusté.',
            'createdAt': '2026-12-01T12:00:00Z',
          },
        ],
        'proformas': [
          {
            'id': 'pf1',
            'number': 'PF-2026-000777',
            'currency': 'EUR',
            'subtotal': '20.00',
            'total': '25.00',
            'validUntil': '2026-12-31',
            'issuedAt': '2026-12-02T10:00:00Z',
            'hasPdf': true,
          },
        ],
      },
    };

class _SixLocaleStrings extends LocalizationsDelegate<AppStrings> {
  const _SixLocaleStrings();

  static const codes = ['fr', 'en', 'tr', 'uk', 'ar', 'ru'];

  @override
  bool isSupported(Locale locale) => codes.contains(locale.languageCode);

  @override
  Future<AppStrings> load(Locale locale) =>
      SynchronousFuture(AppStrings(locale.languageCode));

  @override
  bool shouldReload(_SixLocaleStrings old) => false;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final shareCalls = <MethodCall>[];
  late Uint8List sample;
  setUpAll(() async {
    final doc = pw.Document();
    doc.addPage(pw.Page(build: (_) => pw.Text('Packing list - fictitious shipment')));
    sample = await doc.save();
  });

  setUp(() {
    shareCalls.clear();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(const MethodChannel('net.nfet.printing'), (call) async {
      if (call.method == 'sharePdf') shareCalls.add(call);
      return 1;
    });
  });

  Future<Map<String, String>> validPacking() async =>
      {'pdf': base64Encode(sample), 'fileName': 'packing-list-PL-42.pdf'};

  Future<void> open(
    WidgetTester tester,
    DossierApi api, {
    String locale = 'fr',
  }) async {
    await tester.pumpWidget(
      MaterialApp(
        key: ValueKey(api),
        locale: Locale(locale),
        supportedLocales: [for (final code in _SixLocaleStrings.codes) Locale(code)],
        localizationsDelegates: [
          const _SixLocaleStrings(),
          ...GlobalMaterialLocalizations.delegates,
        ],
        home: ClientDossierScreen(api: api, dossierId: 'd1'),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('shows successive offers and records a decline reason', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);

    expect(find.text('DOS-2026-ABC123'), findsWidgets);
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);
    expect(find.textContaining('31/12/2099'), findsOneWidget);
    expect(find.textContaining('2099-12-31'), findsNothing);
    expect(find.textContaining('25.00 EUR'), findsWidgets);
    expect(find.text('Accepter l’offre'), findsOneWidget);
    expect(find.text('Demander une révision'), findsOneWidget);
    expect(find.text('Refuser'), findsOneWidget);

    await tester.scrollUntilVisible(find.text('Refuser'), 180, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Refuser'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Refuser'));
    await tester.pumpAndSettle();
    expect(find.text('Refuser l’offre'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Trop cher');
    await tester.scrollUntilVisible(find.text('Confirmer le refus'), 180, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Confirmer le refus'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Confirmer le refus'));
    await tester.pumpAndSettle();

    expect(api.mutations, hasLength(1));
    expect(api.mutations.first['path'], 'commercialFlow.declineMine');
    expect(api.mutations.first['input'], {
      'offerId': 'offer-2',
      'reason': 'Trop cher',
    });
    expect(find.text('Décision enregistrée.'), findsOneWidget);

    await tester.scrollUntilVisible(find.text('OFF-2026-ABC123-R1'), 180, scrollable: find.byType(Scrollable).first);
    expect(find.textContaining('Remplacée'), findsOneWidget);
  });

  testWidgets('accept confirmation records the exact offer and revision message', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);

    await tester.scrollUntilVisible(find.text('Accepter l’offre'), 180, scrollable: find.byType(Scrollable).first);
    await tester.tap(find.text('Accepter l’offre'));
    await tester.pumpAndSettle();
    expect(
      find.textContaining('Une seule commande est créée'),
      findsOneWidget,
    );
    await tester.scrollUntilVisible(
      find.widgetWithText(FilledButton, 'Accepter l’offre').last,
      180,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Accepter l’offre').last);
    await tester.pumpAndSettle();
    expect(api.mutations.last, {
      'path': 'commercialFlow.acceptMine',
      'input': {'offerId': 'offer-2'},
    });
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(find.text('Demander une révision').first, 180, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Demander une révision').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Demander une révision').first);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Corriger le délai');
    await tester.pump();
    await tester.scrollUntilVisible(
      find.text('Envoyer la demande de révision'),
      180,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text('Envoyer la demande de révision'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Envoyer la demande de révision'));
    await tester.pumpAndSettle();
    expect(api.mutations.last, {
      'path': 'commercialFlow.requestRevisionMine',
      'input': {'offerId': 'offer-2', 'message': 'Corriger le délai'},
    });
  });

  testWidgets('shows order progress, date history, shipment and proforma', (
    tester,
  ) async {
    final api = DossierApi()..dossier = orderDossier();
    await open(tester, api);

    expect(find.text('Commande en cours d’exécution'), findsOneWidget);
    expect(find.text('CMD-2026-000777'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Délai fournisseur ajusté.'), 180, scrollable: find.byType(Scrollable).first);
    expect(find.text('Contrôle qualité'), findsWidgets);
    await tester.scrollUntilVisible(
      find.text('01/12/2026 → 20/12/2026'),
      180,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Délai fournisseur ajusté.'), findsOneWidget);
    await tester.scrollUntilVisible(find.textContaining('DHL · TRK-123'), 220, scrollable: find.byType(Scrollable).first);
    expect(find.textContaining('DHL · TRK-123'), findsOneWidget);
    expect(find.textContaining('/app-storage/orders/o1/proof.pdf'), findsOneWidget);
    expect(find.textContaining('A-1 · Filtre à huile × 2'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('PF-2026-000777'), 180, scrollable: find.byType(Scrollable).first);
    expect(find.text('PF-2026-000777'), findsOneWidget);
    expect(find.text('Accepter l’offre'), findsNothing);
  });

  testWidgets('disables acceptance when every offer line is declined', (
    tester,
  ) async {
    final dossier = offerDossier();
    final offer = (dossier['offers'] as List).first as Map<String, dynamic>;
    offer['lines'] = (offer['lines'] as List)
        .map((line) => <String, dynamic>{
              ...(line as Map<String, dynamic>),
              'decision': 'declined',
            })
        .toList();
    final api = DossierApi()..dossier = dossier;
    await open(tester, api);

    await tester.scrollUntilVisible(
      find.widgetWithText(FilledButton, 'Accepter l’offre'),
      180,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Refusée'), findsWidgets);
    final accept = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Accepter l’offre'),
    );
    expect(accept.onPressed, isNull);
    expect(find.text('Demander une révision'), findsOneWidget);
    expect(api.mutations, isEmpty);
  });

  testWidgets('error state offers a retry that restores the dossier', (
    tester,
  ) async {
    final api = DossierApi()
      ..dossier = offerDossier()
      ..fail = true;
    await open(tester, api);
    expect(find.text('Impossible de charger le dossier.'), findsOneWidget);

    api.fail = false;
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.text('DOS-2026-ABC123'), findsWidgets);
  });

  testWidgets('shows the packing list in all six languages and downloads it', (
    tester,
  ) async {
    const expected = {
      'fr': 'Liste de colisage · PDF',
      'en': 'Packing list · PDF',
      'tr': 'Paketleme listesi · PDF',
      'uk': 'Пакувальний лист · PDF',
      'ar': 'قائمة التعبئة · PDF',
      'ru': 'Упаковочный лист · PDF',
    };
    for (final entry in expected.entries) {
      expect(portalStrings(entry.key)['packingList'], isNotEmpty);
      final api = DossierApi()
        ..packingResponse = validPacking
        ..dossier = orderDossier(packingList: true);
      shareCalls.clear();
      await open(tester, api, locale: entry.key);
      await tester.scrollUntilVisible(
        find.text(entry.value),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text(entry.value), findsOneWidget);
      await tester.ensureVisible(find.text(entry.value));
      await tester.pumpAndSettle();
      await tester.tap(find.text(entry.value));
      await tester.pumpAndSettle();
      expect(shareCalls, hasLength(1));
      final shared = shareCalls.single.arguments as Map;
      expect(shared['name'], 'packing-list-PL-42.pdf');
      expect(shared['doc'], orderedEquals(sample));
      expect(
        api.calls.any(
          (call) =>
              call['path'] == 'commercialFlow.packingListPdfMine' &&
              (call['input'] as Map?)?['shipmentId'] == 'sh1',
        ),
        isTrue,
      );
    }
  });

  testWidgets('counts outstanding units independently of dispatched units', (tester) async {
    final data = orderDossier();
    data['order']['status'] = 'partially_delivered';
    data['order']['lines'][0]['shippedQuantity'] = 4;
    data['order']['lines'][0]['deliveredQuantity'] = 2;
    await open(tester, DossierApi()..dossier = data);
    expect(find.textContaining('Partiellement livrée'), findsWidgets);
    final outstanding = find.textContaining('Reste à recevoir : 2');
    await tester.scrollUntilVisible(outstanding, 160, scrollable: find.byType(Scrollable).first);
    expect(outstanding, findsOneWidget);
  });

  testWidgets('flags an overdue target date and leaves a missing one blank', (tester) async {
    final data = orderDossier();
    data['order']['lines'][0]['targetDate'] = '2020-01-31';
    await open(tester, DossierApi()..dossier = data);
    final overdue = find.textContaining('En retard');
    await tester.scrollUntilVisible(overdue, 160, scrollable: find.byType(Scrollable).first);
    expect(overdue, findsOneWidget);
    expect(find.textContaining('31/01/2020'), findsOneWidget);

    final missing = orderDossier();
    missing['order']['lines'][0]['targetDate'] = null;
    await open(tester, DossierApi()..dossier = missing);
    final blank = find.textContaining('Date cible : —');
    await tester.scrollUntilVisible(blank, 160, scrollable: find.byType(Scrollable).first);
    expect(blank, findsOneWidget);
    expect(find.textContaining('En retard'), findsNothing);
  });

  testWidgets('never turns a hostile proof reference into an image request', (tester) async {
    final data = orderDossier();
    data['order']['shipments'][0]['proofReference'] = 'javascript:alert(1)';
    final api = DossierApi()..dossier = data;
    await open(tester, api);
    final proof = find.textContaining('Preuve / photo : javascript:alert(1)');
    await tester.scrollUntilVisible(proof, 160, scrollable: find.byType(Scrollable).first);
    expect(proof, findsOneWidget);
    expect(find.byType(Image), findsNothing);
    expect(api.binaryCalls, isEmpty);
  });

  testWidgets('does not promise units on cancelled orders', (tester) async {
    final data = orderDossier();
    data['order']['status'] = 'cancelled';
    await open(tester, DossierApi()..dossier = data);
    expect(find.textContaining('Reste à recevoir'), findsNothing);
  });

  testWidgets('keeps partial parcels separate and allows retry after a failed download', (tester) async {
    final data = orderDossier(packingList: true);
    final shipments = data['order']['shipments'] as List;
    shipments.add(<String, Object?>{...shipments.first as Map<String, Object?>, 'id': 'sh2', 'trackingNumber': 'TRK-124', 'hasPackingList': false});
    final api = DossierApi()..dossier = data;
    await open(tester, api);
    final button = find.text('Liste de colisage · PDF');
    await tester.scrollUntilVisible(button, 180, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(button);
    await tester.pumpAndSettle();
    expect(button, findsOneWidget);
    for (final failure in ['offline', 'expired', 'empty', 'not-a-pdf']) {
      api.packingResponse = () async {
        if (failure == 'offline' || failure == 'expired') throw ApiException(failure);
        return {'pdf': failure == 'empty' ? '' : base64Encode(utf8.encode('<html>login</html>'))};
      };
      await tester.tap(button);
      await tester.pumpAndSettle();
      expect(find.text(portalStrings('fr')['error']!), findsOneWidget);
      expect(shareCalls, isEmpty);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
    }
    api.packingResponse = validPacking;
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(shareCalls, hasLength(1));
  });

  testWidgets('ignores a late document after leaving the dossier', (tester) async {
    final pending = Completer<Map<String, String>>();
    final api = DossierApi()
      ..dossier = orderDossier(packingList: true)
      ..packingResponse = () => pending.future;
    await open(tester, api);
    final button = find.text('Liste de colisage · PDF');
    await tester.scrollUntilVisible(button, 180, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(button);
    await tester.pumpAndSettle();
    await tester.tap(button);
    await tester.tap(button);
    expect(api.calls.where((c) => c['path'] == 'commercialFlow.packingListPdfMine'), hasLength(1));
    await tester.pumpWidget(const SizedBox.shrink());
    pending.complete(await validPacking());
    await tester.pumpAndSettle();
    expect(shareCalls, isEmpty);
  });

  testWidgets('empty or refused PDF shows a localized error and does not share', (tester) async {
    const labels = {
      'fr': ['Liste de colisage · PDF', 'Impossible de charger le dossier.'],
      'en': ['Packing list · PDF', 'Could not load the dossier.'],
      'tr': ['Paketleme listesi · PDF', 'Dosya yüklenemedi.'],
      'uk': ['Пакувальний лист · PDF', 'Не вдалося завантажити справу.'],
      'ar': ['قائمة التعبئة · PDF', 'تعذر تحميل الملف.'],
      'ru': ['Упаковочный лист · PDF', 'Не удалось загрузить дело.'],
    };
    for (final entry in labels.entries) {
      final api = DossierApi()
        ..dossier = orderDossier(packingList: true)
        ..packingResponse = () async => {'pdf': ''};
      await open(tester, api, locale: entry.key);
      final button = find.text(entry.value[0]);
      await tester.scrollUntilVisible(button, 200, scrollable: find.byType(Scrollable).first);
      await tester.ensureVisible(button);
      await tester.pumpAndSettle();
      await tester.tap(button);
      await tester.pumpAndSettle();
      expect(find.text(entry.value[1]), findsOneWidget);
      expect(shareCalls, isEmpty);
    }
  });

  testWidgets('hides the packing list button when the shipment has none', (
    tester,
  ) async {
    final api = DossierApi()..dossier = orderDossier();
    await open(tester, api);
    await tester.scrollUntilVisible(
      find.textContaining('DHL · TRK-123'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.textContaining(' · PDF'), findsNothing);
    expect(
      api.calls.where(
        (call) => call['path'] == 'commercialFlow.packingListPdfMine',
      ),
      isEmpty,
    );
  });

  // ── Décision mobile : aperçu de la dernière version et confirmation ──────

  Future<void> tapDecision(WidgetTester tester, String label) async {
    await tester.scrollUntilVisible(
      find.text(label).last,
      180,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text(label).last);
    await tester.pumpAndSettle();
    await tester.tap(find.text(label).last);
    await tester.pumpAndSettle();
  }

  /// Appuie sur le bouton de confirmation du panneau ouvert.
  Future<void> tapConfirm(WidgetTester tester, String label) async {
    final button = find.widgetWithText(FilledButton, label).last;
    await tester.scrollUntilVisible(
      button,
      180,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(button);
    await tester.pumpAndSettle();
    await tester.tap(button);
    await tester.pumpAndSettle();
  }

  testWidgets('acceptance requires the preview of the latest version and a confirmation', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);

    // Aucun envoi tant que le client n'a pas ouvert puis confirmé.
    expect(api.mutations, isEmpty);
    await tapDecision(tester, 'Accepter l’offre');
    expect(api.mutations, isEmpty);
    expect(find.textContaining('Une seule commande est créée'), findsOneWidget);
    // La version affichée est bien la dernière (R2), pas la précédente (R1).
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);
    expect(find.text('25.00 EUR'), findsWidgets);
    // Le panneau de confirmation ne cible que l'offre affichée.
    expect(find.widgetWithText(FilledButton, 'Accepter l’offre'), findsNWidgets(2));

    await tapConfirm(tester, 'Accepter l’offre');
    expect(api.mutations, hasLength(1));
    expect(api.mutations.single, {
      'path': 'commercialFlow.acceptMine',
      'input': {'offerId': 'offer-2'},
    });
  });

  testWidgets('date-only offer validity remains on its calendar day', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    final offer = (api.dossier!['offers'] as List).first as Map<String, dynamic>;
    offer['validUntil'] = '2027-01-15';
    await open(tester, api);

    expect(find.textContaining('15/01/2027'), findsWidgets);
    expect(find.textContaining('2027-01-15'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a new offer resets the open panel and the typed decision', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);
    await tapDecision(tester, 'Refuser');
    await tester.enterText(find.byType(TextField), 'Trop cher');
    await tester.pump();
    expect(find.text('Refuser l’offre'), findsOneWidget);

    // Une révision arrive pendant que le panneau est ouvert.
    final revised = offerDossier();
    final offer = (revised['offers'] as List).first as Map<String, dynamic>;
    offer['id'] = 'offer-3';
    offer['revision'] = 3;
    offer['number'] = 'OFF-2026-ABC123-R3';
    offer['total'] = '26.00';
    api.dossier = revised;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();

    expect(find.text('OFF-2026-ABC123-R3'), findsOneWidget);
    // Le panneau est refermé et le motif saisi est effacé.
    expect(find.text('Refuser l’offre'), findsNothing);
    expect(find.text('Trop cher'), findsNothing);
    expect(find.text('Accepter l’offre'), findsOneWidget);
    expect(api.mutations, isEmpty);

    // Une nouvelle confirmation cible la nouvelle offre, pas l'ancienne.
    await tapDecision(tester, 'Accepter l’offre');
    await tapConfirm(tester, 'Accepter l’offre');
    expect(api.mutations.single, {
      'path': 'commercialFlow.acceptMine',
      'input': {'offerId': 'offer-3'},
    });
  });

  testWidgets('an expired offer hides every decision action', (tester) async {
    final api = DossierApi()..dossier = offerDossier();
    final offer = (api.dossier!['offers'] as List).first as Map<String, dynamic>;
    offer['validUntil'] = '2020-01-01';
    await open(tester, api);

    await tester.scrollUntilVisible(
      find.textContaining('Offre expirée'),
      180,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.textContaining('Offre expirée'), findsOneWidget);
    expect(find.text('Accepter l’offre'), findsNothing);
    expect(find.text('Demander une révision'), findsNothing);
    expect(find.text('Refuser'), findsNothing);
    expect(api.mutations, isEmpty);
  });

  testWidgets('a revision request disables the decision actions until the next offer', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);

    await tapDecision(tester, 'Demander une révision');
    await tester.enterText(find.byType(TextField), 'Corriger le délai');
    await tester.pump();
    await tapConfirm(tester, 'Envoyer la demande de révision');
    expect(api.mutations.single, {
      'path': 'commercialFlow.requestRevisionMine',
      'input': {'offerId': 'offer-2', 'message': 'Corriger le délai'},
    });

    // Le serveur passe le dossier en révision demandée : plus de décision.
    final pending = offerDossier();
    pending['status'] = 'revision_requested';
    api.dossier = pending;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    expect(find.text('Révision demandée'), findsWidgets);
    expect(find.text('Accepter l’offre'), findsNothing);
    expect(find.text('Demander une révision'), findsNothing);
    expect(find.text('Refuser'), findsNothing);
    expect(api.mutations, hasLength(1));
  });

  testWidgets('a double tap sends a single decision', (tester) async {
    final api = DossierApi()
      ..dossier = offerDossier()
      ..mutationGate = Completer<void>();
    await open(tester, api);
    await tapDecision(tester, 'Accepter l’offre');

    final confirm = find.widgetWithText(FilledButton, 'Accepter l’offre').last;
    await tester.ensureVisible(confirm);
    await tester.pump();
    // Deux appuis dans la même image, avant tout rendu.
    await tester.tap(confirm);
    await tester.tap(confirm);
    await tester.pump();
    expect(api.mutations, hasLength(1));

    api.mutationGate!.complete();
    await tester.pumpAndSettle();
    expect(api.mutations, hasLength(1));
    expect(api.mutations.single['path'], 'commercialFlow.acceptMine');
    expect(find.text('Décision enregistrée.'), findsOneWidget);
  });

  testWidgets('a failed decision keeps the panel and shows the server message', (
    tester,
  ) async {
    final api = DossierApi()
      ..dossier = offerDossier()
      ..mutationError = const ApiException('Cette offre est expirée. Demandez une nouvelle révision.');
    await open(tester, api);
    await tapDecision(tester, 'Accepter l’offre');
    await tapConfirm(tester, 'Accepter l’offre');

    expect(api.mutations, hasLength(1));
    final message = find.textContaining('Cette offre est expirée');
    // Le bandeau d'erreur est en tête du dossier, hors de l'écran.
    await tester.scrollUntilVisible(
      message,
      -180,
      scrollable: find.byType(Scrollable).first,
    );
    expect(message, findsOneWidget);
    // Le panneau reste ouvert : le client peut réessayer ou changer d'avis.
    expect(find.textContaining('Une seule commande est créée'), findsOneWidget);
  });

  testWidgets('returning from the product sheet keeps the dossier and reloads it', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);
    await tapDecision(tester, 'Accepter l’offre');

    await tester.tap(find.text('Filtre à huile').first);
    await tester.pumpAndSettle();
    expect(find.text('A-1'), findsWidgets);
    final before = api.calls.where((c) => c['path'] == 'commercialFlow.mine').length;
    // Retour depuis la fiche produit (bouton retour de l'AppBar).
    await tester.tap(find.byType(BackButton).first);
    await tester.pumpAndSettle();
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);
    expect(find.textContaining('Une seule commande est créée'), findsOneWidget);
    expect(api.mutations, isEmpty);
    expect(
      api.calls.where((c) => c['path'] == 'commercialFlow.mine').length,
      greaterThanOrEqualTo(before),
    );
  });

  testWidgets('decision labels exist in the six languages', (tester) async {
    const keys = [
      'accept',
      'acceptHint',
      'decline',
      'confirmDecline',
      'declineTitle',
      'requestRevision',
      'revisionTitle',
      'sendRevision',
      'actionSaved',
      'expired',
      'revisionRequested',
    ];
    for (final code in _SixLocaleStrings.codes) {
      final c = portalStrings(code);
      for (final key in keys) {
        expect(c[key], isNotNull, reason: '$code/$key');
        expect(c[key]!.trim(), isNotEmpty, reason: '$code/$key');
      }
    }
    // Chaque langue a ses propres libellés de décision (pas de repli anglais).
    final expected = {
      'fr': 'Accepter l’offre',
      'en': 'Accept offer',
      'tr': 'Teklifi kabul et',
      'uk': 'Прийняти пропозицію',
      'ar': 'قبول العرض',
      'ru': 'Принять предложение',
    };
    for (final entry in expected.entries) {
      expect(portalStrings(entry.key)['accept'], entry.value, reason: entry.key);
    }
    expect(portalStrings('fr')['acceptHint'], contains('Une seule commande'));
    expect(portalStrings('en')['acceptHint'], contains('Only one order'));
  });

  // ── Devis révisé : version affichée, PDF ouvert, proforma retrouvable ─────

  /// PDF fictif distinct par document : le nom partagé prouve quel fichier
  /// a été ouvert, sans aucune donnée client.
  Future<Map<String, dynamic>> docPdf(String name) async =>
      {'pdf': base64Encode(sample), 'fileName': '$name.pdf'};

  Map<String, dynamic> acceptedDossier() {
    final data = orderDossier();
    final offers = data['offers'] as List;
    offers.insert(1, <String, dynamic>{
      'id': 'offer-1',
      'revision': 1,
      'number': 'OFF-2026-ABC123-R1',
      'status': 'superseded',
      'currency': 'EUR',
      'total': '22.00',
      'validUntil': '2026-02-20',
      'hasPdf': true,
      'lines': [],
    });
    return data;
  }

  Future<void> tapPdf(WidgetTester tester, Finder target) async {
    await tester.scrollUntilVisible(target, 180, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  testWidgets('a revised quote shows R3 and opens only the PDF of the displayed version', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);
    expect(find.textContaining('Dernière offre · R2'), findsOneWidget);
    expect(find.textContaining('Dernière offre · R3'), findsNothing);

    // Révision 3 : le serveur marque R2 « remplacée » et publie R3.
    final revised = offerDossier();
    final offers = List<Map<String, dynamic>>.from(
      (revised['offers'] as List).map((o) => Map<String, dynamic>.from(o as Map)),
    );
    revised['offers'] = offers;
    offers.first['status'] = 'superseded';
    offers.insert(0, <String, dynamic>{
      ...offers.first,
      'id': 'offer-3',
      'revision': 3,
      'number': 'OFF-2026-ABC123-R3',
      'status': 'published',
      'total': '24.50',
      'customerMessage': 'Offre révisée une seconde fois.',
      'hasPdf': true,
    });
    api.dossier = revised;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();

    expect(find.textContaining('Dernière offre · R3'), findsOneWidget);
    expect(find.text('OFF-2026-ABC123-R3'), findsOneWidget);
    expect(find.textContaining('24.50 EUR'), findsWidgets);
    expect(find.textContaining('Dernière offre · R2'), findsNothing);

    api.pdfResponses['commercialFlow.offerPdfMine'] = () async {
      final requested = api.calls
          .lastWhere((c) => c['path'] == 'commercialFlow.offerPdfMine')['input'] as Map;
      return docPdf('offer-${requested['offerId']}');
    };
    await tapPdf(tester, find.text('Télécharger l’offre (PDF)'));
    expect(shareCalls, hasLength(1));
    expect((shareCalls.single.arguments as Map)['name'], 'offer-offer-3.pdf');
    expect(
      api.calls.where((c) => c['path'] == 'commercialFlow.offerPdfMine').last['input'],
      {'offerId': 'offer-3'},
    );

    // Chaque offre précédente ouvre son propre PDF, pas celui de R3.
    final previous = find.byTooltip('Télécharger le PDF');
    expect(previous, findsNWidgets(2));
    await tapPdf(tester, previous.first);
    expect((shareCalls.last.arguments as Map)['name'], 'offer-offer-2.pdf');
    await tapPdf(tester, previous.last);
    expect(shareCalls, hasLength(3));
    expect((shareCalls.last.arguments as Map)['name'], 'offer-offer-1.pdf');
  });

  testWidgets('a network failure on the offer PDF keeps the version and allows a retry', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api);
    var attempt = 0;
    api.pdfResponses['commercialFlow.offerPdfMine'] = () async {
      attempt++;
      if (attempt == 1) throw const ApiException('offline');
      return docPdf('offer-offer-2');
    };

    final button = find.text('Télécharger l’offre (PDF)');
    await tapPdf(tester, button);
    expect(find.text(portalStrings('fr')['error']!), findsOneWidget);
    expect(shareCalls, isEmpty);
    // La version affichée et la décision restent intactes après l'échec.
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);
    expect(find.text('Accepter l’offre'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();

    // Relance immédiate : le verrou de téléchargement a bien été libéré.
    await tapPdf(tester, button);
    expect(attempt, 2);
    expect(shareCalls, hasLength(1));
    expect((shareCalls.single.arguments as Map)['name'], 'offer-offer-2.pdf');
  });

  testWidgets('the recipient finds the proforma after acceptance and opens its PDF', (
    tester,
  ) async {
    final api = DossierApi()..dossier = acceptedDossier();
    await open(tester, api);

    // Après acceptation : plus de décision, la commande et sa proforma restent.
    expect(find.text('Accepter l’offre'), findsNothing);
    expect(find.text('Demander une révision'), findsNothing);
    expect(find.text('Refuser'), findsNothing);
    await tester.scrollUntilVisible(
      find.text('CMD-2026-000777'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('CMD-2026-000777'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('PF-2026-000777'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Proformas'), findsWidgets);

    api.pdfResponses['commercialFlow.proformaPdfMine'] = () async {
      final requested = api.calls
          .lastWhere((c) => c['path'] == 'commercialFlow.proformaPdfMine')['input'] as Map;
      return docPdf('proforma-${requested['proformaId']}');
    };
    // Le bouton de la proforma, distinct de celui de l'offre acceptée.
    final proformaButton = find.widgetWithText(OutlinedButton, 'Télécharger le PDF');
    await tapPdf(tester, proformaButton);
    expect(shareCalls, hasLength(1));
    expect((shareCalls.single.arguments as Map)['name'], 'proforma-pf1.pdf');
    expect(
      api.calls.where((c) => c['path'] == 'commercialFlow.proformaPdfMine').last['input'],
      {'proformaId': 'pf1'},
    );
    expect(
      api.calls.where((c) => c['path'] == 'commercialFlow.offerPdfMine'),
      isEmpty,
    );
  });

  testWidgets('an offline proforma download can be retried without leaving the order', (
    tester,
  ) async {
    final api = DossierApi()..dossier = orderDossier();
    await open(tester, api);
    var attempt = 0;
    api.pdfResponses['commercialFlow.proformaPdfMine'] = () async {
      attempt++;
      if (attempt == 1) throw const ApiException('offline');
      return docPdf('proforma-pf1');
    };
    final proformaButton = find.widgetWithText(OutlinedButton, 'Télécharger le PDF');
    await tapPdf(tester, proformaButton);
    expect(find.text(portalStrings('fr')['error']!), findsOneWidget);
    expect(shareCalls, isEmpty);
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    await tapPdf(tester, proformaButton);
    expect(attempt, 2);
    expect(shareCalls, hasLength(1));
    expect((shareCalls.single.arguments as Map)['name'], 'proforma-pf1.pdf');
  });

  testWidgets('switching account clears the dossier and never shows the previous one', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    final other = offerDossier();
    other['id'] = 'd2';
    other['reference'] = 'DOS-2026-XYZ999';
    api.accounts['account-a'] = [offerDossier()];
    api.accounts['account-b'] = [other];
    api.identifyOperator('account-a');
    await open(tester, api);
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);

    // Changement de compte : le dossier du précédent disparaît aussitôt.
    api.identifyOperator('account-b');
    await tester.pumpAndSettle();
    expect(find.text('OFF-2026-ABC123-R2'), findsNothing);
    expect(find.text('OFF-2026-ABC123-R3'), findsNothing);
    expect(
      api.calls.where((c) => c['path'] == 'commercialFlow.mine').length,
      greaterThanOrEqualTo(2),
    );
  });

  testWidgets('a PDF answer for the previous account is not shared after a switch', (
    tester,
  ) async {
    final pending = Completer<Map<String, dynamic>>();
    final api = DossierApi()..dossier = offerDossier();
    api.accounts['account-a'] = [offerDossier()];
    api.accounts['account-b'] = <Map<String, dynamic>>[];
    api.identifyOperator('account-a');
    api.pdfResponses['commercialFlow.offerPdfMine'] = () => pending.future;
    await open(tester, api);

    await tapPdf(tester, find.text('Télécharger l’offre (PDF)'));
    api.identifyOperator('account-b');
    await tester.pumpAndSettle();
    pending.complete(await docPdf('offer-offer-2'));
    await tester.pumpAndSettle();

    expect(shareCalls, isEmpty);
    expect(find.text('OFF-2026-ABC123-R2'), findsNothing);
  });

  testWidgets('an Arabic client sees the revised offer and keeps its proforma after acceptance', (
    tester,
  ) async {
    final api = DossierApi()..dossier = offerDossier();
    await open(tester, api, locale: 'ar');
    expect(find.textContaining('أحدث عرض · R2'), findsOneWidget);
    expect(find.text('تنزيل العرض (PDF)'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('تنزيل العرض (PDF)'),
      180,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);

    final accepted = DossierApi()..dossier = acceptedDossier();
    await open(tester, accepted, locale: 'ar');
    await tester.scrollUntilVisible(
      find.text('PF-2026-000777'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('الفواتير المبدئية'), findsWidgets);
    expect(find.text('قبول العرض'), findsNothing);
  });
}
