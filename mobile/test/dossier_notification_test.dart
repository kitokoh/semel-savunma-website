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
        'dossierId': 'second',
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

  test('a dossier target is never matched against an order id', () {
    final tap = DossierNotification();
    // Un événement d'offre porte le dossier ; `delivery` est l'id de la
    // commande du dossier `second`, pas un dossier.
    tap.recordTap({'kind': 'order_step', 'dossierId': 'delivery'}, 'm1');
    expect(tap.consume(mine), isNull);
    // Et un identifiant de dossier n'est pas cherché dans les commandes.
    tap.recordTap({'kind': 'order_step', 'dossierId': 'first'}, 'm2');
    expect(tap.consume(mine), 'first');
  });

  test('an order target is never matched against a dossier id', () {
    final tap = DossierNotification();
    // Facture de la commande `first` : `first` est un id de dossier, pas une
    // commande. Aucun dossier ne doit s'ouvrir par coïncidence.
    tap.recordTap({'kind': 'order_invoice', 'orderId': 'first'}, 'm1');
    expect(tap.consume(mine), isNull);
    tap.recordTap({'kind': 'order_invoice', 'orderId': 'delivery'}, 'm2');
    expect(tap.consume(mine), 'second');
  });

  test('a message carrying both ids prefers the order target', () {
    final tap = DossierNotification();
    tap.recordTap(
      {'kind': 'order_step', 'orderId': 'delivery', 'dossierId': 'first'},
      'm1',
    );
    expect(tap.consume(mine), 'second');
  });

  test('a customer order can never be resolved against a commercial order or dossier', () {
    final tap = DossierNotification();
    for (final kind in DossierNotification.kinds) {
      tap.recordTap({'kind': kind, 'customerOrderId': 'delivery'}, kind);
      expect(tap.consume(mine), isNull);
      expect(tap.takeCustomerOrder(), 'delivery');
      expect(tap.takeCustomerOrder(), isNull);
    }
    tap.recordTap({'kind':'order_step','customerOrderId':'first','orderId':'delivery'},'mixed');
    expect(tap.consume(mine),isNull);
    expect(tap.takeCustomerOrder(),isNull);
    tap.recordTap({'kind':'order_invoice','customerOrderId':'old'},'logout');
    tap.clear();
    expect(tap.takeCustomerOrder(),isNull);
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
