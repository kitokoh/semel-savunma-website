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
        if (fail) throw const ApiException('offline');
        return dossier == null ? <dynamic>[] : [dossier!];
      case 'commercialFlow.acceptMine':
      case 'commercialFlow.declineMine':
      case 'commercialFlow.requestRevisionMine':
        mutations.add({'path': path, 'input': input});
        return {'ok': true, 'already': false};
      case 'commercialFlow.offerPdfMine':
      case 'commercialFlow.proformaPdfMine':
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
    expect(find.textContaining('2099-12-31'), findsOneWidget);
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
      find.text('2026-12-01 → 2026-12-20'),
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
}
