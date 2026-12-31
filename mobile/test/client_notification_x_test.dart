import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/catalog.dart';
import 'package:semel_stock/client_dossiers.dart';
import 'package:semel_stock/client_inbox.dart';
import 'package:semel_stock/dossier_notification.dart';
import 'package:semel_stock/client/order_flow.dart';
import 'package:semel_stock/stock_api.dart';

/// Recette #161 — notifications client, lot X.
///
/// Tout est simulé : les réponses de l'API sont des données fictives
/// (`example.invalid`, références `DOS-2026-*`), aucun appel réseau n'est fait
/// et Firebase n'est jamais initialisé. Ce fichier ne prouve donc rien sur un
/// appareil réel (réception FCM, permission, push système) : voir
/// `docs/recette-X-161.md`, section « Limites ».
///
/// Les identifiants de notification reprennent exactement la forme produite
/// par le serveur (`server/services/client-notifications.ts`) :
/// `dossier-offer:<offerId>`, `dossier-shipment:<shipmentId>`, etc.
const _offerKey = 'dossier-offer:offer-2';
const _shipmentKey = 'dossier-shipment:ship-1';

class SixLocaleStrings extends LocalizationsDelegate<AppStrings> {
  const SixLocaleStrings();

  static const codes = ['fr', 'en', 'tr', 'uk', 'ar', 'ru'];

  @override
  bool isSupported(Locale locale) => codes.contains(locale.languageCode);

  @override
  Future<AppStrings> load(Locale locale) =>
      SynchronousFuture(AppStrings(locale.languageCode));

  @override
  bool shouldReload(SixLocaleStrings old) => false;
}

Map<String, dynamic> _dossier({
  required String id,
  required String reference,
  String? orderId,
  String? orderReference,
}) => {
  'id': id,
  'reference': reference,
  'status': 'offer_published',
  'currency': 'EUR',
  'locale': 'fr',
  'createdAt': '2026-02-04T10:00:00Z',
  'lines': [
    {
      'id': 'line-$id',
      'productCode': 'REF-FICTIF-01',
      'productName': 'Pièce fictive',
      'quantity': 1,
      'fulfillmentPath': 'stock',
    },
  ],
  'offers': [
    {
      'id': 'offer-$id',
      'revision': 2,
      'number': 'OFF-FICTIF-$id-R2',
      'status': 'published',
      'currency': 'EUR',
      'subtotal': '20.00',
      'total': '25.00',
      'validUntil': '2099-12-31',
      'lines': [],
    },
  ],
  'order': orderId == null
      ? null
      : {
          'id': orderId,
          'reference': orderReference ?? 'CMD-$id',
          'status': 'in_progress',
          'currency': 'EUR',
          'total': '25.00',
          'createdAt': '2026-02-05T10:00:00Z',
          'lines': [],
          'shipments': [],
          'events': [],
          'dateChanges': [],
          'proformas': [],
        },
};

/// Compte fictif A : deux dossiers (d1 sans commande, d2 avec commande) et
/// trois notifications : une annonce produit, une offre du dossier d1, une
/// expédition du dossier d2.
List<Map<String, dynamic>> _inboxA() => [
  {
    'id': 'announcement-1',
    'kind': 'announcement',
    'title': 'Nouvelle gamme',
    'body': 'Annonce fictive SEMEL.',
    'createdAt': '2026-12-26T10:00:00Z',
    'openedAt': null,
    'productCode': 'REF-FICTIF-01',
    'dossierId': null,
    'dossierReference': null,
  },
  {
    'id': _offerKey,
    'kind': 'offer',
    'title': 'Nouvelle offre R2',
    'body': 'L’offre OFF-2026-DOS-A-R2 est disponible.',
    'createdAt': '2026-12-27T10:00:00Z',
    'openedAt': null,
    'productCode': null,
    'dossierId': 'd1',
    'dossierReference': 'DOS-2026-AAAAAA',
  },
  {
    'id': _shipmentKey,
    'kind': 'shipment',
    'title': 'Expédition mise à jour',
    'body': 'Colis TRK-FICTIF : en transit.',
    'createdAt': '2026-12-27T11:00:00Z',
    'openedAt': null,
    'productCode': null,
    'dossierId': 'd2',
    'dossierReference': 'DOS-2026-BBBBBB',
  },
];

class NotificationApi extends StockApi {
  NotificationApi(this.rows, this.dossiers);

  List<Map<String, dynamic>> rows;
  List<Map<String, dynamic>> dossiers;
  bool enabled = false;
  bool consent = false;
  final reads = <Object?>[];
  final calls = <String>[];
  Completer<void>? gate;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add(path);
    switch (path) {
      case 'customerOrders.mine':
        return [{'id':'own', 'reference':'QA-LOCAL', 'status':'offer_sent', 'documents':[{'kind':'offer','number':'DOC-1'}]}];
      case 'clientPush.inbox':
        return rows.map((row) => Map<String, dynamic>.from(row)).toList();
      case 'clientPush.preference':
        return enabled;
      case 'clientPush.marketingConsent':
        return {'consent': consent, 'at': null};
      case 'clientPush.subscribe':
        enabled = input as bool;
        return null;
      case 'clientPush.setMarketingConsent':
        consent = input as bool;
        return null;
      case 'clientPush.acknowledge':
        reads.add(input);
        final id = (input as Map)['id'];
        for (final row in rows) {
          if (row['id'] == id) row['openedAt'] = '2026-12-27T12:00:00Z';
        }
        return true;
      case 'commercialFlow.mine':
        if (gate != null) await gate!.future;
        return dossiers.map((row) => Map<String, dynamic>.from(row)).toList();
      case 'products.detail':
        return {
          'product': {'code': (input as Map)['code'], 'nameFr': 'Pièce fictive'},
        };
      default:
        throw StateError(path);
    }
  }
}

Future<void> _pumpInbox(
  WidgetTester tester,
  NotificationApi api, {
  String locale = 'fr',
  Key? key,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      key: key ?? ValueKey(api),
      locale: Locale(locale),
      supportedLocales: [
        for (final code in SixLocaleStrings.codes) Locale(code),
      ],
      localizationsDelegates: const [
        SixLocaleStrings(),
        ...GlobalMaterialLocalizations.delegates,
      ],
      home: ClientInbox(api: api, settings: const SizedBox()),
    ),
  );
  await tester.pumpAndSettle();
}

/// Icônes « non lu » encore affichées dans la boîte de réception.
/// `skipOffstage` est désactivé : après une navigation, la boîte reste montée
/// sous la page du dossier et ses icônes ne doivent pas être comptées.
int _unreadIcons(WidgetTester tester) => tester
    .widgetList<Icon>(find.byIcon(Icons.mark_email_unread, skipOffstage: false))
    .length;

const _copy = {
  'fr': {
    'title': 'Notifications',
    'empty': 'Aucune notification pour le moment.',
    'refresh': 'Actualiser',
    'unavailable': 'Impossible de charger les notifications.',
    'retry': 'Réessayer',
    'notSynced': 'Lecture non synchronisée',
    'preferences': 'Préférences',
    'read': 'Marquer comme lue',
    'unread': 'non lues',
    'consent':
        'J’accepte de recevoir les offres commerciales et nouveautés SEMEL. Je peux retirer ce consentement à tout moment.',
  },
  'en': {
    'title': 'Notifications',
    'empty': 'No notifications yet.',
    'refresh': 'Refresh',
    'unavailable': 'Notifications could not be loaded.',
    'retry': 'Retry',
    'notSynced': 'Read status not synced',
    'preferences': 'Preferences',
    'read': 'Mark as read',
    'unread': 'unread',
    'consent':
        'I agree to receive SEMEL commercial offers and news. I can withdraw this consent at any time.',
  },
  'tr': {
    'title': 'Bildirimler',
    'empty': 'Henüz bildirim yok.',
    'refresh': 'Yenile',
    'unavailable': 'Bildirimler yüklenemedi.',
    'retry': 'Yeniden dene',
    'notSynced': 'Okundu bilgisi eşitlenemedi',
    'preferences': 'Tercihler',
    'read': 'Okundu olarak işaretle',
    'unread': 'okunmamış',
    'consent':
        'SEMEL ticari teklif ve yeniliklerini almayı kabul ediyorum. Bu onayı istediğim zaman geri çekebilirim.',
  },
  'uk': {
    'title': 'Сповіщення',
    'empty': 'Поки що сповіщень немає.',
    'refresh': 'Оновити',
    'unavailable': 'Не вдалося завантажити сповіщення.',
    'retry': 'Повторити',
    'notSynced': 'Статус читання не синхронізовано',
    'preferences': 'Налаштування',
    'read': 'Позначити як прочитане',
    'unread': 'непрочитаних',
    'consent':
        'Я погоджуюся отримувати комерційні пропозиції та новини SEMEL. Згоду можна відкликати будь-коли.',
  },
  'ru': {
    'title': 'Уведомления',
    'empty': 'Уведомлений пока нет.',
    'refresh': 'Обновить',
    'unavailable': 'Не удалось загрузить уведомления.',
    'retry': 'Повторить',
    'notSynced': 'Статус прочтения не синхронизирован',
    'preferences': 'Настройки',
    'read': 'Отметить как прочитанное',
    'unread': 'непрочитанных',
    'consent':
        'Я согласен получать коммерческие предложения и новости SEMEL. Согласие можно отозвать в любой момент.',
  },
  'ar': {
    'title': 'الإشعارات',
    'empty': 'لا توجد إشعارات حاليًا.',
    'refresh': 'تحديث',
    'unavailable': 'تعذر تحميل الإشعارات.',
    'retry': 'إعادة المحاولة',
    'notSynced': 'لم تتم مزامنة حالة القراءة',
    'preferences': 'الإعدادات',
    'read': 'وضع علامة مقروء',
    'unread': 'غير مقروءة',
    'consent':
        'أوافق على تلقي العروض التجارية وأخبار SEMEL. يمكنني سحب هذا الموافقة في أي وقت.',
  },
};

void main() {
  for (final id in ['own','foreign']) {
    testWidgets('customer order tracking checks customerOrders.mine for $id', (tester) async {
      final api=NotificationApi([],[]);
      await tester.pumpWidget(MaterialApp(
        locale: const Locale('fr'),
        supportedLocales:const [Locale('fr')],
        localizationsDelegates:const [SixLocaleStrings(),...GlobalMaterialLocalizations.delegates],
        home:CustomerOrderTrackingScreen(api:api,orderId:id),
      ));
      await tester.pumpAndSettle();
      expect(api.calls,['customerOrders.mine']);
      expect(find.text('QA-LOCAL'),id=='own'?findsOneWidget:findsNothing);
      expect(find.text('DOC-1'),id=='own'?findsOneWidget:findsNothing);
      if(id=='foreign') expect(find.text('Commande introuvable.'),findsOneWidget);
    });
  }
  testWidgets('le compteur non lu mobile part de l’inbox et décroît à la lecture',
      (tester) async {
    final api = NotificationApi(_inboxA(), [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
      _dossier(
        id: 'd2',
        reference: 'DOS-2026-BBBBBB',
        orderId: 'order-d2',
        orderReference: 'CMD-FICTIF-D2',
      ),
    ]);
    await _pumpInbox(tester, api);

    // Trois notifications non lues dans l'inbox du compte A.
    expect(_unreadIcons(tester), 3);
    // Rien n'est acquitté à l'affichage seul.
    expect(api.reads, isEmpty);

    await tester.tap(find.text('Nouvelle gamme'));
    await tester.pumpAndSettle();
    expect(api.reads, [
      {'id': 'announcement-1', 'event': 'read'},
    ]);
    expect(_unreadIcons(tester), 2);
  });

  testWidgets('l’ouverture depuis la boîte de réception ouvre le bon dossier',
      (tester) async {
    final api = NotificationApi(_inboxA(), [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
      _dossier(
        id: 'd2',
        reference: 'DOS-2026-BBBBBB',
        orderId: 'order-d2',
        orderReference: 'CMD-FICTIF-D2',
      ),
    ]);
    await _pumpInbox(tester, api);

    await tester.tap(find.text('Nouvelle offre R2'));
    await tester.pumpAndSettle();
    expect(api.reads, [
      {'id': _offerKey, 'event': 'read'},
    ]);
    // Le dossier d1 s'ouvre, pas d2.
    expect(find.text('DOS-2026-AAAAAA'), findsWidgets);
    expect(find.text('DOS-2026-BBBBBB'), findsNothing);
    expect(find.text('OFF-FICTIF-d1-R2'), findsOneWidget);
    expect(find.text('OFF-FICTIF-d2-R2'), findsNothing);

    // Retour par la flèche de l'AppBar (pas de bouton Cupertino ici).
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Expédition mise à jour'));
    await tester.pumpAndSettle();
    expect(api.reads, [
      {'id': _offerKey, 'event': 'read'},
      {'id': _shipmentKey, 'event': 'read'},
    ]);
    expect(find.text('DOS-2026-BBBBBB'), findsWidgets);
    expect(find.text('CMD-FICTIF-D2'), findsWidgets);
  });

  testWidgets('une notification déjà lue n’est pas réacquittée', (tester) async {
    final rows = _inboxA();
    rows[1]['openedAt'] = '2026-12-27T09:00:00Z';
    final api = NotificationApi(rows, [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
      _dossier(id: 'd2', reference: 'DOS-2026-BBBBBB', orderId: 'order-d2'),
    ]);
    await _pumpInbox(tester, api);
    expect(_unreadIcons(tester), 2);

    await tester.tap(find.text('Nouvelle offre R2'));
    await tester.pumpAndSettle();
    expect(api.reads, isEmpty);
    expect(find.text('OFF-FICTIF-d1-R2'), findsOneWidget);
  });

  testWidgets('l’icône passe de « non lu » à « lu » sans double envoi',
      (tester) async {
    final api = NotificationApi(_inboxA(), [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
      _dossier(id: 'd2', reference: 'DOS-2026-BBBBBB', orderId: 'order-d2'),
    ]);
    await _pumpInbox(tester, api);
    expect(_unreadIcons(tester), 3);
    await tester.tap(find.text('Nouvelle gamme'));
    await tester.pumpAndSettle();
    // Le tap ouvre la fiche produit : la boîte reste montée dessous et sa
    // ligne passe à l'icône « lu ». On inspecte donc les icônes hors scène.
    final drafts = tester
        .widgetList<Icon>(find.byIcon(Icons.drafts_outlined, skipOffstage: false))
        .length;
    expect(drafts, 1, reason: 'une seule ligne lue');
    expect(_unreadIcons(tester), 2);
    expect(find.byType(ProductPage), findsOneWidget);
    expect(api.reads, hasLength(1));
  });

  testWidgets('changement de compte : la boîte du compte B ne montre rien de A',
      (tester) async {
    final apiA = NotificationApi(_inboxA(), [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
    ]);
    await _pumpInbox(tester, apiA, key: const ValueKey('compte-a'));
    expect(find.text('Nouvelle offre R2'), findsOneWidget);
    expect(_unreadIcons(tester), 3);

    // Déconnexion de A puis connexion de B : nouvelle boîte, nouveau compte,
    // inbox vide côté serveur (filtre par destinataire).
    final apiB = NotificationApi([], []);
    await _pumpInbox(tester, apiB, key: const ValueKey('compte-b'));
    expect(find.text('Nouvelle offre R2'), findsNothing);
    expect(find.text('DOS-2026-AAAAAA'), findsNothing);
    expect(find.text('Aucune notification pour le moment.'), findsOneWidget);
    expect(_unreadIcons(tester), 0);
    expect(apiB.reads, isEmpty);
  });

  testWidgets('un dossier d’un autre compte n’ouvre rien (ligne filtrée)',
      (tester) async {
    // Le serveur ne renvoie pour B que son propre dossier ; l'inbox de B ne
    // contient aucune ligne de A. Une ligne sans dossierId n'ouvre pas de
    // dossier et reste dans la boîte.
    final apiB = NotificationApi(
      [
        {
          'id': 'announcement-b',
          'kind': 'announcement',
          'title': 'Annonce du compte B',
          'body': 'Texte fictif.',
          'createdAt': '2026-12-27T10:00:00Z',
          'openedAt': null,
          'productCode': null,
          'dossierId': null,
          'dossierReference': null,
        },
      ],
      [_dossier(id: 'd9', reference: 'DOS-2026-ZZZZZZ')],
    );
    await _pumpInbox(tester, apiB);
    await tester.tap(find.text('Annonce du compte B'));
    await tester.pumpAndSettle();
    expect(find.text('DOS-2026-ZZZZZZ'), findsNothing);
    expect(apiB.reads, [
      {'id': 'announcement-b', 'event': 'read'},
    ]);
  });

  test('double réception : un même messageId n’ouvre qu’une fois', () {
    const mine = <Map<String, dynamic>>[
      {'id': 'd1'},
      {
        'id': 'd2',
        'order': {'id': 'order-d2'},
      },
    ];
    final tap = DossierNotification();
    // Offre : le serveur envoie dossierId = dossier.id.
    const offer = {'kind': 'order_step', 'step': 'offer', 'dossierId': 'd1'};
    tap.recordTap(offer, 'message-1');
    expect(tap.consume(mine), 'd1');
    // Deuxième livraison du même message (foreground + tap, ou rejeu) : ignorée.
    tap.recordTap(offer, 'message-1');
    expect(tap.consume(mine), isNull);
    // Message suivant : de nouveau accepté.
    tap.recordTap(offer, 'message-2');
    expect(tap.consume(mine), 'd1');
  });

  test('facture et liste de colisage routent par l’identifiant de commande', () {
    const mine = <Map<String, dynamic>>[
      {'id': 'd1'},
      {
        'id': 'd2',
        'order': {'id': 'order-d2'},
      },
    ];
    final tap = DossierNotification();
    for (final kind in ['order_invoice', 'order_packing_list']) {
      tap.recordTap({'kind': kind, 'orderId': 'order-d2'}, 'message-$kind');
      expect(tap.consume(mine), 'd2');
    }
  });

  test('un identifiant de commande ne s’ouvre jamais comme un dossier', () {
    // Une facture porte l'identifiant de commande : il n'est cherché que dans
    // `row['order']['id']`, jamais dans `row['id']`. Le dossier `d2` porte la
    // commande `d1` (même UUID fictif que le dossier `d1`) : seule la commande
    // correspond, le dossier `d1` n'est jamais ouvert par coïncidence.
    const mine = <Map<String, dynamic>>[
      {'id': 'd1'},
      {'id': 'd2', 'order': {'id': 'd1'}},
    ];
    final tap = DossierNotification();
    tap.recordTap({'kind': 'order_invoice', 'orderId': 'd1'}, 'message-x');
    expect(tap.consume(mine), 'd2', reason: 'seule la commande correspond');
    tap.recordTap({'kind': 'order_invoice', 'orderId': 'd1'}, 'message-y');
    // Même cible portée par une seule commande : elle résout vers `d3`, et
    // jamais vers le dossier `d1` qui porte le même identifiant.
    expect(
      tap.consume([
        {'id': 'd1'},
        {'id': 'd3', 'order': {'id': 'd1'}},
      ]),
      'd3',
      reason: 'jamais le dossier d1 par coïncidence',
    );
  });

  test('cible étrangère, ambiguë ou malformée : aucun dossier ouvert', () {
    const mine = <Map<String, dynamic>>[
      {'id': 'd1'},
      {'id': 'd2', 'order': {'id': 'order-d2'}},
    ];
    final tap = DossierNotification();
    for (final data in [
      {'kind': 'order_step', 'dossierId': 'd-autre-compte'},
      {'kind': 'announcement', 'dossierId': 'd1'},
      {'kind': 'order_invoice', 'orderId': 42},
      {'kind': 'order_packing_list', 'orderId': '   '},
      {'kind': 'order_step'},
    ]) {
      tap.recordTap(data, null);
      expect(tap.consume(mine), isNull, reason: '$data');
    }
    // Deux lignes du même dossier : ambigu, rien n'est ouvert.
    tap.recordTap({'kind': 'order_step', 'dossierId': 'd1'}, null);
    expect(tap.consume([...mine, {'id': 'd1'}]), isNull);
  });

  test('déconnexion ou session vide : le tap en attente est abandonné', () {
    const mine = <Map<String, dynamic>>[
      {'id': 'd1'},
    ];
    final tap = DossierNotification();
    const data = {'kind': 'order_step', 'dossierId': 'd1'};
    tap.recordTap(data, 'message-1');
    tap.clear();
    expect(tap.consume(mine), isNull);
    // Session vide (compte suivant sans dossier) : le tap est consommé sans effet.
    tap.recordTap(data, 'message-2');
    expect(tap.consume([]), isNull);
    expect(tap.consume(mine), isNull);
  });

  testWidgets('libellés web du lot X : mêmes textes sur le mobile',
      (tester) async {
    // Textes lus dans client/src/components/ClientNotificationBell.tsx
    // (constante `copy`) au commit 92631725, puis alignés sur le mobile.
    const web = {
      'fr': ['Notifications', 'Aucune notification pour le moment.', 'non lues', 'Marquer comme lue'],
      'en': ['Notifications', 'No notifications yet.', 'unread', 'Mark as read'],
      'tr': ['Bildirimler', 'Henüz bildirim yok.', 'okunmamış', 'Okundu olarak işaretle'],
      'uk': ['Сповіщення', 'Поки що сповіщень немає.', 'непрочитаних', 'Позначити як прочитане'],
    };
    for (final entry in web.entries) {
      final locale = entry.key;
      final api = NotificationApi(_inboxA(), [
        _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
      ]);
      await _pumpInbox(tester, api, locale: locale, key: ValueKey('web-$locale'));
      // Titre de l'AppBar et compteur non lu identiques au web.
      expect(find.text(entry.value[0]), findsWidgets, reason: locale);
      expect(find.text('3 ${entry.value[2]}'), findsOneWidget, reason: locale);
      // Action « Marquer comme lue » distincte de l'ouverture.
      expect(find.byTooltip(entry.value[3]), findsNWidgets(3), reason: locale);

      // Boîte vide : même texte que le web.
      await _pumpInbox(
        tester,
        NotificationApi([], []),
        locale: locale,
        key: ValueKey('web-vide-$locale'),
      );
      expect(find.text(entry.value[1]), findsOneWidget, reason: locale);
    }
  });

  testWidgets('le compteur est plafonné à 99+ au-delà de 99 non lues',
      (tester) async {
    final rows = [
      for (var i = 0; i < 120; i++)
        {
          'id': 'announcement-$i',
          'kind': 'announcement',
          'title': 'Annonce $i',
          'body': 'Texte fictif.',
          'createdAt': '2026-12-27T10:00:00Z',
          'openedAt': null,
          'productCode': null,
          'dossierId': null,
          'dossierReference': null,
        },
    ];
    await _pumpInbox(tester, NotificationApi(rows, []));
    expect(find.text('99+'), findsOneWidget);
    expect(find.text('120 non lues'), findsOneWidget);
    expect(find.text('99'), findsNothing);
  });

  testWidgets('marquer comme lu sans ouvrir : aucun dossier ni fiche produit',
      (tester) async {
    final api = NotificationApi(_inboxA(), [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
    ]);
    await _pumpInbox(tester, api);
    expect(_unreadIcons(tester), 3);
    expect(find.text('3 non lues'), findsOneWidget);

    // Bouton « Marquer comme lue » de la notification produit.
    await tester.tap(
      find.descendant(
        of: find.ancestor(
          of: find.text('Nouvelle gamme'),
          matching: find.byType(Card),
        ),
        matching: find.byTooltip('Marquer comme lue'),
      ),
    );
    await tester.pumpAndSettle();
    expect(api.reads, [
      {'id': 'announcement-1', 'event': 'read'},
    ]);
    // Rien n'est ouvert : la boîte reste au premier plan.
    expect(find.byType(ProductPage), findsNothing);
    expect(find.byType(ClientDossierScreen), findsNothing);
    expect(find.text('Nouvelle gamme'), findsOneWidget);
    expect(_unreadIcons(tester), 2);
    expect(find.text('2 non lues'), findsOneWidget);
  });

  testWidgets('double appui : un seul acquittement et une seule ouverture',
      (tester) async {
    final api = NotificationApi(_inboxA(), [
      _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
    ]);
    await _pumpInbox(tester, api);
    final target = find.text('Nouvelle offre R2');
    await tester.tap(target);
    await tester.tap(target, warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(api.reads, [
      {'id': _offerKey, 'event': 'read'},
    ]);
    expect(find.byType(ClientDossierScreen), findsOneWidget);
    expect(find.text('OFF-FICTIF-d1-R2'), findsOneWidget);
  });

  testWidgets('échec d’acquittement : la ligne reste non lue et peut être relue',
      (tester) async {
    final api = _ThrowingAckApi(_inboxA());
    await _pumpInbox(tester, api);
    await tester.tap(
      find.descendant(
        of: find.ancestor(
          of: find.text('Nouvelle gamme'),
          matching: find.byType(Card),
        ),
        matching: find.byTooltip('Marquer comme lue'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Lecture non synchronisée'), findsOneWidget);
    expect(_unreadIcons(tester), 3);
    expect(find.text('3 non lues'), findsOneWidget);
    // L'action reste disponible pour réessayer.
    final button = tester.widget<IconButton>(
      find.descendant(
        of: find.ancestor(
          of: find.text('Nouvelle gamme'),
          matching: find.byType(Card),
        ),
        matching: find.byType(IconButton),
      ),
    );
    expect(button.onPressed, isNotNull);
  });

  for (final locale in ['fr', 'en', 'tr', 'ar', 'ru', 'uk']) {
    testWidgets('textes de la boîte de réception en $locale', (tester) async {
      final api = NotificationApi(_inboxA(), [
        _dossier(id: 'd1', reference: 'DOS-2026-AAAAAA'),
      ]);
      await _pumpInbox(tester, api, locale: locale);
      final copy = _copy[locale]!;
      expect(find.text(copy['title']!), findsWidgets);
      expect(find.text(copy['consent']!), findsOneWidget);
      expect(find.byTooltip(copy['refresh']!), findsOneWidget);
      expect(find.byTooltip(copy['preferences']!), findsOneWidget);

      // Boîte vide localisée.
      await _pumpInbox(
        tester,
        NotificationApi([], []),
        locale: locale,
        key: ValueKey('vide-$locale'),
      );
      expect(find.text(copy['empty']!), findsOneWidget);
    });
  }

  testWidgets('lecture non synchronisée : message localisé selon la langue',
      (tester) async {
    for (final locale in ['fr', 'en', 'tr', 'ar', 'ru', 'uk']) {
      final api = _RefusingAckApi(_inboxA());
      await _pumpInbox(tester, api, locale: locale, key: ValueKey(locale));
      await tester.tap(find.text('Nouvelle gamme'));
      await tester.pumpAndSettle();
      expect(find.text(_copy[locale]!['notSynced']!), findsOneWidget);
    }
  });

  testWidgets('erreur de chargement : message localisé et bouton Actualiser',
      (tester) async {
    for (final locale in ['fr', 'en', 'tr', 'ar', 'ru', 'uk']) {
      final api = _FailingInboxApi();
      await _pumpInbox(tester, api, locale: locale, key: ValueKey('err-$locale'));
      final copy = _copy[locale]!;
      expect(find.text('${copy['unavailable']} · ${copy['retry']}'), findsOneWidget);
    }
  });
}

/// Répond `false` à l'acquittement : le serveur a refusé (hors session, etc.).
class _RefusingAckApi extends NotificationApi {
  _RefusingAckApi(List<Map<String, dynamic>> rows) : super(rows, []);

  @override
  Future<dynamic> call(String path, {Object? input, bool mutation = false}) async {
    if (path == 'clientPush.acknowledge') {
      reads.add(input);
      return false;
    }
    return super.call(path, input: input, mutation: mutation);
  }
}

/// Lève une erreur à l'acquittement : coupure réseau ou serveur en panne.
class _ThrowingAckApi extends NotificationApi {
  _ThrowingAckApi(List<Map<String, dynamic>> rows) : super(rows, []);

  @override
  Future<dynamic> call(String path, {Object? input, bool mutation = false}) async {
    if (path == 'clientPush.acknowledge') {
      reads.add(input);
      throw const ApiException('hors ligne');
    }
    return super.call(path, input: input, mutation: mutation);
  }
}

/// Échoue sur l'inbox : l'écran doit proposer le message et « Actualiser ».
class _FailingInboxApi extends NotificationApi {
  _FailingInboxApi() : super([], []);

  @override
  Future<dynamic> call(String path, {Object? input, bool mutation = false}) async {
    if (path == 'clientPush.inbox') throw const ApiException('indisponible');
    return super.call(path, input: input, mutation: mutation);
  }
}
