import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/activity.dart';
import 'package:semel_stock/stock_api.dart';

class _ActivityApi extends StockApi {
  bool offline = false;
  List<String> kinds = ['offer', 'request', 'account'];

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    expect(path, 'activity');
    expect(mutation, isFalse);
    if (offline) throw StateError('offline');
    return [
      for (final kind in kinds) {'kind': kind, 'at': '2026-12-18T08:00:00Z'},
    ];
  }
}

void main() {
  const feeds = {
    'Stock (admin)': {
      'account': 'Compte créé',
      'request': 'Demande reçue',
      'return': 'Demande de retour',
      'order': 'Commande',
      'file': 'Document ajouté',
    },
    'Client': {
      'offer': 'Devis envoyé',
      'status': 'Suivi de commande',
      'file': 'Document ajouté',
    },
  };
  for (final feed in feeds.entries) {
    testWidgets('${feed.key} foreground activity refresh and read state', (
      tester,
    ) async {
      final api = _ActivityApi()..kinds = [];
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: ActivityButton(api: api)),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.history), findsOneWidget);
      api.kinds = feed.value.keys.toList();
      await tester.pump(const Duration(minutes: 1));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.notifications_active), findsOneWidget);
      await tester.tap(find.byTooltip('Activité'));
      await tester.pumpAndSettle();
      for (final label in feed.value.values) {
        await tester.scrollUntilVisible(
          find.text(label),
          80,
          scrollable: find.byType(Scrollable),
          maxScrolls: 6,
        );
        expect(find.text(label), findsOneWidget);
      }
      await tester.tapAt(const Offset(5, 5));
      await tester.pumpAndSettle();
      await tester.pump(const Duration(minutes: 1));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.history), findsOneWidget);
      expect(find.byIcon(Icons.notifications_active), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }

  test('Activity cursor uses the first event and respects UTC offsets', () {
    expect(activityStamp([]), 0);
    expect(
      activityStamp([
        {'at': '2026-12-18T11:00:00+03:00'},
        {'at': '2026-12-17T11:00:00+03:00'},
      ]),
      DateTime.utc(2026, 12, 18, 8).millisecondsSinceEpoch,
    );
  });

  testWidgets(
    'Activity lists account, request and offer then clears on failure',
    (tester) async {
      final api = _ActivityApi();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: ActivityButton(api: api)),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byType(ActivityButton));
      await tester.pumpAndSettle();
      for (final label in ['Compte créé', 'Demande reçue', 'Devis envoyé']) {
        expect(find.text(label), findsOneWidget);
      }
      await tester.tapAt(const Offset(5, 5));
      await tester.pumpAndSettle();
      api.offline = true;
      await tester.tap(find.byType(ActivityButton));
      await tester.pumpAndSettle();
      expect(find.text('!'), findsOneWidget);
      expect(find.text('Devis envoyé'), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
