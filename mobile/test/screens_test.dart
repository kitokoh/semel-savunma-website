import 'dart:async';
import 'dart:convert';
import 'package:flutter/services.dart' show MethodChannel;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/item_support.dart';
import 'package:semel_stock/stock_api.dart';

class ScreenApi extends StockApi {
  List<Map<String, dynamic>>? quotes;
  String? openedCode;
  Object? pdfRequest;
  Completer<dynamic>? pendingDetail;
  Object? balances;
  Future<List<dynamic>> Function(Map)? fetchBalances;
  List<Map<String, dynamic>>? dossiers;
  Object? submitted;
  final order = {'id': '1', 'reference': 'SEM-01', 'status': 'shipped'};

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'inventory.balances':
        balances = input;
        if (fetchBalances != null) return fetchBalances!(input as Map);
        return [];
      case 'inventory.products':
        return [
          {'code': 'REF-ABC', 'nameFr': 'Produit', 'barcode': 'BAR-XYZ'},
        ];
      case 'inventory.settings':
        return {};
      case 'inventory.locations':
        return [];
      case 'orders.mine':
        return [order];
      case 'commercialFlow.mine':
        return dossiers ?? <dynamic>[];
      case 'clientPush.inbox':
        return <dynamic>[];
      case 'quotes.submit':
        submitted = input;
        return {'reference': 'DEV-01', 'emailSent': true};
      case 'quotes.initialProforma':
        pdfRequest = input;
        return {'number': 'PF-DEMO-R1', 'pdf': base64Encode(utf8.encode('%PDF-1.4\n%%EOF'))};
      case 'quotes.mineByEmail':
        return quotes ?? [
          {
            'reference': 'DEV-01',
            'productCode': 'REF-01',
            'quantity': '4',
            'status': 'quoted',
            'quotationUnitPrice': '15.00',
            'quotationCurrency': 'EUR',
            'quotationValidUntil': '2030-01-01',
            'quotationNote': 'Offre spéciale',
            'expired': false,
          },
        ];
      case 'products.detail':
        openedCode = (input as Map)['code'].toString();
        if (pendingDetail != null) return pendingDetail!.future;
        return {
          'product': {'id': 'p2', 'code': openedCode, 'nameFr': 'Fiche de la pièce'}
        };
      case 'cms.publicMedia':
        return [];
      case 'orders.byId':
        return order;
      case 'products.search':
        return [
          {'id': 'p1', 'code': 'REF-01', 'nameFr': 'Pièce'},
        ];
      case 'support.mine':
        return [];
      case 'support.submit':
      case 'orders.create':
        submitted = input;
        return order;
      default:
        throw StateError(path);
    }
  }
}

void main() {
  Future<void> home(WidgetTester tester, ScreenApi api) async {
    await tester.pumpWidget(
      MaterialApp(
        home: ClientHome(
          api: api,
          user: const {'email': 'client@example.org'},
          onLogout: () async {},
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('a private R1 PDF opens without placing an order', (tester) async {
    final api = ScreenApi()..quotes = [
      {'id': 'request-one', 'reference': 'DEV-01', 'status': 'new', 'initialProforma': 'PF-DEMO-R1'},
    ];
    const channel = MethodChannel('net.nfet.printing');
    final messenger = tester.binding.defaultBinaryMessenger;
    final shared = <String>[];
    messenger.setMockMethodCallHandler(channel, (call) async {
      if (call.method == 'sharePdf') shared.add(call.arguments['name'] as String);
      return true;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    await home(tester, api);
    final pdf = find.textContaining('Proforma R1');
    await tester.scrollUntilVisible(pdf, 170, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    expect(api.pdfRequest, isNull);
    await tester.tap(pdf);
    await tester.pumpAndSettle();
    expect(api.pdfRequest, {'quoteId': 'request-one'});
    expect(shared, ['PF-DEMO-R1.pdf']);
    expect(api.submitted, isNull);
    expect(find.text('Préparer la commande'), findsNothing);
  });

  testWidgets('quote lines open their own product and return to the same request', (tester) async {
    final api = ScreenApi()..quotes = [
      {
        'reference': 'DEV-MULTI',
        'status': 'new',
        'items': [
          {'productCode': 'REF-01', 'name': 'Produit A', 'quantity': 3},
          {'productCode': 'REF-02', 'name': 'Produit B', 'quantity': 7},
        ],
      }
    ];
    await home(tester, api);
    final second = find.text('REF-02 × 7');
    await tester.scrollUntilVisible(second, 170, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    expect(find.text('REF-01 × 3'), findsOneWidget);
    expect(find.text('Produit B'), findsOneWidget);
    expect(find.text('Demande reçue'), findsOneWidget);
    expect(find.text('Préparer la commande'), findsNothing);
    await tester.tap(second);
    await tester.pumpAndSettle();
    expect(api.openedCode, 'REF-02');
    expect(find.text('Fiche de la pièce'), findsWidgets);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(second, findsOneWidget);
    expect(api.submitted, isNull);
  });

  testWidgets('a late product response cannot close the portal after Back', (tester) async {
    final api = ScreenApi()..pendingDetail = Completer<dynamic>();
    await home(tester, api);
    final line = find.text('REF-01 × 4');
    await tester.scrollUntilVisible(line, 180, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(line);
    await tester.pump();
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    api.pendingDetail!.complete({'product': {'id': 'p1', 'code': 'REF-01'}});
    await tester.pumpAndSettle();
    expect(line, findsOneWidget);
    expect(find.text('DEV-01'), findsOneWidget);
  });

  testWidgets('a client can submit a quote request after entering a message', (
    tester,
  ) async {
    final api = ScreenApi();
    await home(tester, api);
    await tester.tap(find.text('Demander un devis'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'REF-01');
    await tester.enterText(
      find.byType(TextField).last,
      'Merci de confirmer le prix',
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Envoyer la demande'));
    await tester.tap(find.text('Envoyer la demande'));
    await tester.pumpAndSettle();
    expect((api.submitted as Map)['productCode'], 'REF-01');
  });
  testWidgets('an offer prepares an order without submitting it', (
    tester,
  ) async {
    final api = ScreenApi();
    await home(tester, api);
    await tester.scrollUntilVisible(
      find.text('DEV-01'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('15.00 EUR'), findsOneWidget);
    await tester.tap(find.text('DEV-01'));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.add_circle_outline));
    await tester.pumpAndSettle();
    final quantityFields = tester
        .widgetList<TextField>(find.byType(TextField))
        .where((field) => field.controller?.text == '4')
        .toList();
    expect(quantityFields, hasLength(2));
    expect(identical(quantityFields[0].controller, quantityFields[1].controller), isTrue);
    expect(find.text('DEV-01'), findsOneWidget);
    expect(api.submitted, isNull);
  });
  for (final kind in ['private', 'public', 'return']) {
    testWidgets('send $kind feedback on a shipped item', (tester) async {
      final api = ScreenApi();
      await tester.pumpWidget(
        MaterialApp(
          home: ItemSupport(
            api: api,
            order: api.order,
            item: const {
              'id': 'line',
              'productId': 'p1',
              'productCode': 'REF',
              'productName': 'Pièce',
              'quantity': 2,
            },
          ),
        ),
      );
      await tester.pumpAndSettle();
      if (kind != 'private') {
        await tester.enterText(find.byType(TextField).last, 'confidentiel');
        await tester.tap(
          find.text(kind == 'return' ? 'Demander un retour' : 'Avis public'),
        );
        await tester.pumpAndSettle();
        expect(find.text('confidentiel'), findsNothing);
      }
      await tester.enterText(find.byType(TextField).last, 'Mon commentaire');
      await tester.pump();
      await tester.ensureVisible(find.text('Envoyer'));
      await tester.tap(find.text('Envoyer'));
      await tester.pumpAndSettle();
      expect(api.submitted, {
        'itemId': 'line',
        'kind': kind,
        'message': 'Mon commentaire',
        if (kind == 'return') 'quantity': 1,
        if (kind == 'public') 'rating': 5,
      });
    });
  }
  testWidgets('opening balances sends a valid optional search term', (
    tester,
  ) async {
    final api = ScreenApi();
    await tester.pumpWidget(
      MaterialApp(home: BalancesScreen(api: api, role: 'viewer')),
    );
    await tester.pumpAndSettle();
    expect(api.balances, {'term': '', 'limit': 50, 'offset': 0});
  });

  testWidgets('stock shows a second page, then searches and displays a location and barcode', (tester) async {
    final api = ScreenApi();
    final offsets = <int>[];
    api.fetchBalances = (input) async {
      final index = input['offset'] as int;
      offsets.add(index);
      final filtered = input['term'] != '';
      return List.generate(filtered || index == 50 ? 1 : 50, (i) => {
        'id': i + index,
        'code': filtered ? 'FILTRE' : 'REF-${index+i}',
        'barcode': 'BAR-XYZ',
        'locationName': 'Rayon nord',
        'locationCode': 'A1',
        'lotCode': 'LOT-7',
        'quantity': 10,
      });
    };
    await tester.pumpWidget(MaterialApp(home: BalancesScreen(api: api, role: 'viewer')));
    await tester.pumpAndSettle();
    final more = find.text('Afficher plus de stocks');
    await tester.scrollUntilVisible(more, 440, scrollable: find.byType(Scrollable).last);
    await tester.pumpAndSettle();
    await tester.ensureVisible(more);
    await tester.pumpAndSettle();
    await tester.tap(more);
    await tester.pumpAndSettle();
    expect(offsets, [0, 50]);
    expect(more, findsNothing);
    await tester.enterText(find.byType(TextField), 'BAR-XYZ');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(offsets, [0, 50, 0]);
    await tester.tap(find.textContaining('FILTRE'));
    await tester.pumpAndSettle();
    // Only the details sheet counts, not the matching search field behind it.
    expect(find.descendant(of: find.byType(BottomSheet), matching: find.text('BAR-XYZ')), findsOneWidget);
    expect(find.text('A1 · Rayon nord'), findsOneWidget);
    expect(find.text('LOT-7'), findsOneWidget);
  });

  testWidgets('a barcode resolves to the product in the receipt form', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: MovementScreen(api: ScreenApi(), initialIdentifier: 'bar-xyz'),
    ));
    await tester.pumpAndSettle();
    expect(find.textContaining('REF-ABC'), findsOneWidget);
  });

  testWidgets('customer can track an order and submit a new one', (
    tester,
  ) async {
    final api = ScreenApi();
    await tester.pumpWidget(
      MaterialApp(
        home: ClientHome(
          api: api,
          user: const {'email': 'client@example.org'},
          onLogout: () async {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('SEM-01'));
    await tester.pumpAndSettle();
    expect(find.text('Suivi de la commande'), findsWidgets);
    expect(find.textContaining('Expédiée'), findsOneWidget);
    Navigator.pop(tester.element(find.text('Suivi de la commande').first));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Nouvelle commande'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'REF');
    await tester.tap(find.byIcon(Icons.search).last);
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.add_circle_outline));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('Suivant'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, '3');
    await tester.tap(find.text('Vérifier la commande'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Confirmer la commande'));
    await tester.pumpAndSettle();
    expect(api.submitted, {
      'items': [
        {'productId': 'p1', 'quantity': 3},
      ],
      'customerNote': '',
    });
  });

  testWidgets('client home highlights the next dossier decision and opens it', (
    tester,
  ) async {
    final api = ScreenApi()
      ..dossiers = [
        {
          'id': 'd1',
          'reference': 'DOS-2026-ABC123',
          'status': 'offer_published',
          'currency': 'EUR',
          'createdAt': '2026-02-04T10:00:00Z',
          'lines': [],
          'offers': [
            {
              'id': 'offer-2',
              'revision': 2,
              'number': 'OFF-2026-ABC123-R2',
              'status': 'published',
              'currency': 'EUR',
              'total': '25.00',
              'validUntil': '2099-12-31',
              'hasPdf': false,
              'lines': [],
            },
          ],
          'order': null,
        },
      ];
    await home(tester, api);
    expect(find.text('Prochaine étape'), findsOneWidget);
    expect(find.text('Dossiers'), findsWidgets);
    expect(find.text('DOS-2026-ABC123'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Prochaine étape'),
      160,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Prochaine étape'));
    await tester.pumpAndSettle();
    expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.text('DOS-2026-ABC123'), findsOneWidget);
  });
}
