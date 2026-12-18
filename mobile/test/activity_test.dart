import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/activity.dart';
import 'package:semel_stock/stock_api.dart';

class _ActivityApi extends StockApi {
  bool offline = false;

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
      for (final kind in ['offer', 'request', 'account'])
        {'kind': kind, 'at': '2026-12-18T08:00:00Z'},
    ];
  }
}

void main() {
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
