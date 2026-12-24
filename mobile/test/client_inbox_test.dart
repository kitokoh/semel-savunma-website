import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/client_inbox.dart';
import 'package:semel_stock/stock_api.dart';

class InboxApi extends StockApi {
  bool enabled = false;
  final reads = <Object?>[];

  @override
  Future<dynamic> call(String path, {Object? input, bool mutation = false}) async {
    switch (path) {
      case 'clientPush.inbox':
        return [
          {'id': 'one', 'title': 'Catalogue', 'body': 'Nouvelle gamme',
            'createdAt': '2026-12-24T10:00:00Z', 'openedAt': null},
        ];
      case 'clientPush.preference':
        return enabled;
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
    await tester.pumpWidget(MaterialApp(
      home: ClientInbox(api: api, settings: const SizedBox()),
    ));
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
    expect(api.reads, [{'id': 'one', 'event': 'read'}]);
    await tester.tap(find.text('Catalogue'));
    await tester.pumpAndSettle();
    expect(api.reads, hasLength(1));
  });
}
