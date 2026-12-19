import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/item_support.dart';
import 'package:semel_stock/stock_api.dart';

class ScreenApi extends StockApi {
  Object? balances;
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
        return [];
      case 'orders.mine':
        return [order];
      case 'quotes.submit':
        submitted = input;
        return {'reference': 'DEV-01', 'emailSent': true};
      case 'quotes.mineByEmail':
        return [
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
    // The product row and basket both show the same editable quantity.
    final quantities = tester.widgetList<TextField>(find.byType(TextField))
        .where((field) => field.keyboardType == TextInputType.number)
        .map((field) => field.controller)
        .toList();
    expect(quantities, hasLength(2));
    expect(quantities.first, same(quantities.last));
    expect(quantities.first!.text, '4');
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
    await tester.pumpWidget(MaterialApp(home: BalancesScreen(api: api, role: 'viewer')));
    await tester.pumpAndSettle();
    expect(api.balances, {'term': '', 'limit': 200});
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
    expect(find.text('Historique de la commande'), findsOneWidget);
    expect(find.text('Expédiée'), findsOneWidget);
    Navigator.pop(tester.element(find.text('Historique de la commande')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Nouvelle commande'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'REF');
    await tester.tap(find.byIcon(Icons.search));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.add_circle_outline));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(1), '3');
    await tester.ensureVisible(find.text('Passer la commande'));
    await tester.tap(find.text('Passer la commande'));
    await tester.pumpAndSettle();
    expect(api.submitted, {
      'items': [
        {'productId': 'p1', 'quantity': 3},
      ],
      'customerNote': '',
    });
  });
}
