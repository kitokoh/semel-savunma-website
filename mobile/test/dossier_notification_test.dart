import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/dossier_notification.dart';

void main() {
  const mine = <Map<String, dynamic>>[
    {'id': 'first'},
    {
      'id': 'second',
      'order': {'id': 'delivery'},
    },
  ];

  test(
    'offer tap resolves a dossier only once, including duplicate delivery',
    () {
      final tap = DossierNotification();
      const offer = {
        'kind': 'order_step',
        'step': 'offer',
        'orderId': 'second',
      };
      tap.recordTap(offer, 'message');
      expect(tap.consume(mine), 'second');
      tap.recordTap(offer, 'message');
      expect(tap.consume(mine), isNull);
    },
  );

  test('invoice and packing list route via the nested order id', () {
    final tap = DossierNotification();
    for (final kind in ['order_invoice', 'order_packing_list']) {
      tap.recordTap({'kind': kind, 'orderId': 'delivery'}, kind);
      expect(tap.consume(mine), 'second');
    }
  });

  test('foreign, ambiguous and malformed targets never open a dossier', () {
    final tap = DossierNotification();
    for (final data in [
      {'kind': 'order_step', 'orderId': 'other'},
      {'kind': 'announcement', 'orderId': 'first'},
      {'kind': 'order_invoice', 'orderId': 1},
      {'kind': 'order_packing_list', 'orderId': ' '},
    ]) {
      tap.recordTap(data, null);
      expect(tap.consume(mine), isNull);
    }
    tap.recordTap({'kind': 'order_step', 'orderId': 'first'}, null);
    expect(tap.consume([...mine, mine.first]), isNull);
  });

  test('logout or an empty session drops a pending cold start tap', () {
    final tap = DossierNotification();
    const data = {'kind': 'order_step', 'dossierId': 'first'};
    tap.recordTap(data, 'one');
    tap.clear();
    expect(tap.consume(mine), isNull);
    tap.recordTap(data, 'two');
    expect(tap.consume([]), isNull);
    expect(tap.consume(mine), isNull);
  });
}
