import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/client_inbox.dart';
import 'package:semel_stock/stock_api.dart';

class InboxApi extends StockApi {
  bool enabled = false;
  bool consent = false;
  final reads = <Object?>[];

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    switch (path) {
      case 'clientPush.inbox':
        return [
          {
            'id': 'one',
            'title': 'Catalogue',
            'body': 'Nouvelle gamme',
            'createdAt': '2026-12-24T10:00:00Z',
            'openedAt': null,
          },
          {
            'id': 'two',
            'title': 'Offre produit',
            'body': 'Nouveau prix',
            'createdAt': '2026-12-24T11:00:00Z',
            'openedAt': null,
            'productCode': 'REF-01',
          },
        ];
      case 'products.detail':
        return {
          'product': {'code': 'REF-01', 'nameFr': 'Pièce A'},
        };
      case 'cms.publicMedia':
        return [];
      case 'clientPush.preference':
        return enabled;
      case 'clientPush.marketingConsent':
        return {'consent': consent, 'at': null};
      case 'clientPush.setMarketingConsent':
        consent = input as bool;
        return null;
      case 'clientPush.subscribe':
        enabled = input as bool;
        return null;
      case 'clientPush.acknowledge':
        reads.add(input);
        return true;
      default:
        throw StateError(path);
    }
  }
}

void main() {
  testWidgets('only expanding an announcement records a read', (tester) async {
    final api = InboxApi();
    await tester.pumpWidget(
      MaterialApp(
        home: ClientInbox(api: api, settings: const SizedBox()),
      ),
    );
    await tester.pumpAndSettle();
    expect(api.reads, isEmpty);
    expect(api.enabled, isFalse);
    await tester.tap(find.byType(SwitchListTile));
    await tester.pumpAndSettle();
    expect(api.enabled, isTrue);
    expect(api.reads, isEmpty);
    await tester.tap(find.text('Catalogue'));
    await tester.pumpAndSettle();
    expect(find.text('Nouvelle gamme'), findsOneWidget);
    expect(api.reads, [
      {'id': 'one', 'event': 'read'},
    ]);
    await tester.tap(find.text('Catalogue'));
    await tester.pumpAndSettle();
    expect(api.reads, hasLength(1));
  });

  testWidgets(
    'commercial consent is explicit, unchecked by default and revocable',
    (tester) async {
      final api = InboxApi();
      await tester.pumpWidget(
        MaterialApp(
          home: ClientInbox(api: api, settings: const SizedBox()),
        ),
      );
      await tester.pumpAndSettle();
      expect(api.consent, isFalse);
      final box = find.byType(CheckboxListTile);
      expect(tester.widget<CheckboxListTile>(box).value, isFalse);
      await tester.tap(box);
      await tester.pumpAndSettle();
      expect(api.consent, isTrue);
      expect(tester.widget<CheckboxListTile>(box).value, isTrue);
      await tester.tap(box);
      await tester.pumpAndSettle();
      expect(api.consent, isFalse);
    },
  );

  testWidgets(
    'tapping a product notification opens its product page and marks it read',
    (tester) async {
      final api = InboxApi();
      await tester.pumpWidget(
        MaterialApp(
          home: ClientInbox(api: api, settings: const SizedBox()),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Offre produit'));
      await tester.pumpAndSettle();
      expect(api.reads, [
        {'id': 'two', 'event': 'read'},
      ]);
      expect(find.text('REF-01'), findsWidgets);
    },
  );
}
