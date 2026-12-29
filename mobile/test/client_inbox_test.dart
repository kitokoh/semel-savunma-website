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
          {
            'id': 'dossier-offer:o1',
            'kind': 'offer',
            'title': 'Offre prête',
            'body': 'OFF-2026-ABC123-R2 est disponible.',
            'createdAt': '2026-12-24T12:00:00Z',
            'openedAt': null,
            'productCode': null,
            'dossierId': 'd1',
            'dossierReference': 'DOS-2026-ABC123',
          },
        ];
      case 'commercialFlow.mine':
        return [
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
                'lines': [],
              },
            ],
            'order': null,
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

  testWidgets(
    'tapping a dossier notification marks it read and opens the dossier without losing the inbox',
    (tester) async {
      final api = InboxApi();
      await tester.pumpWidget(
        MaterialApp(
          home: ClientInbox(api: api, settings: const SizedBox()),
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.text('Offre prête'), 160);
      await tester.tap(find.text('Offre prête'));
      await tester.pumpAndSettle();
      expect(api.reads, [
        {'id': 'dossier-offer:o1', 'event': 'read'},
      ]);
      expect(find.text('OFF-2026-ABC123-R2'), findsOneWidget);
      expect(find.text('DOS-2026-ABC123'), findsWidgets);
      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(find.text('Offre prête'), findsOneWidget);
      expect(find.text('Catalogue'), findsOneWidget);
    },
  );
}
