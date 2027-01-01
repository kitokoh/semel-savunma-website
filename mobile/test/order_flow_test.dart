import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/client/order_flow.dart';
import 'package:semel_stock/stock_api.dart';

/// API factice : enregistre la commande envoyée et renvoie une référence.
class OrderApi extends StockApi {
  Map<String, dynamic>? submitted;
  Object? failure;
  int createCalls = 0;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'products.search':
        return [
          {
            'id': 'p1',
            'code': 'REF-01',
            'nameFr': 'Pièce A',
            'imageKey': '/images/products/ref-01.jpg',
            'nsn': '5945-00-768-7083',
            'partNumber': 'REF-A-01',
            'platform': 'M113',
            'specEn': 'Replacement seal for the hydraulic assembly.',
            'specFr': 'Joint de remplacement pour assemblage hydraulique.',
          },
          {'id': 'p2', 'code': 'REF-02', 'nameFr': 'Pièce B'},
        ];
      case 'orders.create':
        createCalls++;
        if (failure != null) throw failure!;
        submitted = Map<String, dynamic>.from(input as Map);
        return {'id': 'o1', 'reference': 'CMD-2026-001'};
      case 'orders.byId':
        return {
          'id': 'o1',
          'reference': 'CMD-2026-001',
          'status': 'confirmed',
          'createdAt': '2026-12-25T10:00:00Z',
          'items': [
            {'productCode': 'REF-01', 'name': 'Pièce A', 'quantity': 3},
          ],
          'events': [
            {'status': 'created', 'at': '2026-12-25T10:00:00Z'},
            {'status': 'confirmed', 'at': '2026-12-25T11:00:00Z'},
          ],
        };
      default:
        throw StateError(path);
    }
  }
}

void main() {
  Future<void> open(WidgetTester tester, OrderApi api) async {
    await tester.pumpWidget(MaterialApp(home: OrderFlowScreen(api: api)));
    await tester.pumpAndSettle();
  }

  testWidgets('le parcours complet crée la commande avec les bonnes lignes', (
    tester,
  ) async {
    final api = OrderApi();
    await open(tester, api);

    // Étape 1 : recherche puis sélection de deux produits.
    await tester.enterText(find.byType(TextField).first, 'REF');
    await tester.tap(find.byIcon(Icons.search).last);
    await tester.pumpAndSettle();
    expect(find.textContaining('REF-01'), findsOneWidget);

    await tester.tap(find.textContaining('REF-01'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('REF-02'));
    await tester.pumpAndSettle();

    // Étape 2 : quantités.
    await tester.tap(find.textContaining('Suivant'));
    await tester.pumpAndSettle();
    final quantityFields = find.byType(TextField);
    expect(quantityFields, findsNWidgets(2));
    await tester.enterText(quantityFields.at(0), '3');
    await tester.enterText(quantityFields.at(1), '5');
    await tester.pumpAndSettle();

    // Étape 3 : récapitulatif + note.
    await tester.tap(find.textContaining('Vérifier'));
    await tester.pumpAndSettle();
    expect(find.textContaining('REF-01'), findsOneWidget);
    expect(find.textContaining('REF-02'), findsOneWidget);
    await tester.enterText(find.byType(TextField).last, 'Livraison urgente');

    // Envoi.
    await tester.tap(find.textContaining('Confirmer'));
    await tester.pumpAndSettle();

    expect(api.createCalls, 1);
    expect(api.submitted, isNotNull);
    final items = api.submitted!['items'] as List;
    expect(items.length, 2);
    expect(items.map((e) => '${e['productId']}:${e['quantity']}').toSet(), {
      'p1:3',
      'p2:5',
    });
    expect(api.submitted!['customerNote'], 'Livraison urgente');

    // Étape 4 : confirmation avec la référence.
    expect(find.text('CMD-2026-001'), findsOneWidget);
  });

  testWidgets('une quantité invalide bloque le passage au récapitulatif', (
    tester,
  ) async {
    final api = OrderApi();
    await open(tester, api);

    await tester.enterText(find.byType(TextField).first, 'REF');
    await tester.tap(find.byIcon(Icons.search).last);
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('REF-01'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('Suivant'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '0');
    await tester.pumpAndSettle();
    final review = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Vérifier la commande'),
    );
    expect(review.onPressed, isNull);
    expect(api.createCalls, 0);
  });

  testWidgets(
    'the client can open a product sheet with photo and identifiers',
    (tester) async {
      final api = OrderApi();
      await open(tester, api);
      await tester.enterText(find.byType(TextField).first, 'REF');
      await tester.tap(find.byIcon(Icons.search).last);
      await tester.pumpAndSettle();

      await tester.tap(find.byIcon(Icons.info_outline).first);
      await tester.pump();
      expect(find.text('Détails du produit'), findsOneWidget);
      expect(find.text('5945-00-768-7083'), findsOneWidget);
      expect(find.text('REF-A-01'), findsOneWidget);
      expect(find.text('M113'), findsOneWidget);
      expect(
        find.textContaining('Replacement seal for the hydraulic'),
        findsOneWidget,
      );
      expect(find.byType(Image), findsWidgets);
    },
  );

  testWidgets(
    'un échec serveur laisse le récapitulatif ouvert et réessayable',
    (tester) async {
      final api = OrderApi()..failure = Exception('réseau');
      await open(tester, api);

      await tester.enterText(find.byType(TextField).first, 'REF');
      await tester.tap(find.byIcon(Icons.search).last);
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('REF-01'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Suivant'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Vérifier'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('Confirmer'));
      await tester.pumpAndSettle();

      expect(api.createCalls, 1);
      expect(find.textContaining('réseau'), findsOneWidget);
      expect(find.text('CMD-2026-001'), findsNothing);

      // Le bouton reste actif : un second essai doit partir.
      api.failure = null;
      await tester.tap(find.textContaining('Confirmer'));
      await tester.pumpAndSettle();
      expect(api.createCalls, 2);
      expect(find.text('CMD-2026-001'), findsOneWidget);
    },
  );

  testWidgets('le suivi affiche la chronologie de la commande', (tester) async {
    final api = OrderApi();
    await tester.pumpWidget(
      MaterialApp(
        home: OrderTrackingScreen(api: api, orderId: 'o1'),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('CMD-2026-001'), findsWidgets);
    expect(find.textContaining('REF-01'), findsOneWidget);
  });
}
