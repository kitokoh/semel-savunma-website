// Recette DX — #75 « Ouverture de notification après changement de compte ».
//
// Test automatisé sur données factices : Firebase et le service de messagerie
// sont remplacés par des doubles de test ; aucun jeton réel, aucun envoi
// Firebase, aucune requête réseau, aucun compte réel. Ce fichier ne remplace
// pas la mesure sur appareils physiques autorisés (voir « Limites » à la fin).
//
// Cas couverts :
// - notification reçue hors session puis ouverte après déconnexion ou
//   connexion à un autre compte : la cible est validée par le serveur pour le
//   compte courant (liste `commercialFlow.mine` / `customerOrders.mine` et
//   acquittement serveur des annonces) ;
// - deux comptes fictifs A et B et un identifiant commun à un devis (dossier)
//   et à une commande ;
// - application fermée puis rouverte (message initial) : le même message
//   n'ouvre qu'une fois, même après reconnexion ;
// - événement livré deux fois : une seule ouverture ;
// - refus serveur : message localisé utilisable, aucun écran privé ;
// - écrans 360 et 1440 px, clavier (saisie d'une demande de révision), six
//   langues pour les refus du portail (FR, EN, TR, UK, AR, RU).
import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
// ignore: depend_on_referenced_packages
import 'package:firebase_core_platform_interface/firebase_core_platform_interface.dart';
// ignore: depend_on_referenced_packages
import 'package:firebase_messaging_platform_interface/firebase_messaging_platform_interface.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
// ignore: depend_on_referenced_packages
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:semel_stock/app_flavor.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/client/order_flow.dart';
import 'package:semel_stock/client_dossiers.dart';
import 'package:semel_stock/dossier_notification.dart';
import 'package:semel_stock/main.dart';
import 'package:semel_stock/push_notifications.dart';
import 'package:semel_stock/stock_api.dart';

// ---------------------------------------------------------------------------
// Doubles Firebase (aucun jeton réel, aucun envoi)
// ---------------------------------------------------------------------------

class _FakeCore extends FirebasePlatform with MockPlatformInterfaceMixin {
  static final _app = FirebaseAppPlatform(
    defaultFirebaseAppName,
    const FirebaseOptions(
      apiKey: 'test',
      appId: 'test',
      messagingSenderId: 'test',
      projectId: 'test',
    ),
  );

  @override
  List<FirebaseAppPlatform> get apps => [_app];

  @override
  Future<FirebaseAppPlatform> initializeApp({
    String? name,
    FirebaseOptions? options,
  }) async => _app;

  @override
  FirebaseAppPlatform app([String name = defaultFirebaseAppName]) => _app;
}

class _FakeMessaging extends FirebaseMessagingPlatform
    with MockPlatformInterfaceMixin {
  final _registered = StreamController<String>.broadcast();
  final _unregistered = StreamController<String>.broadcast();
  RemoteMessage? initial;
  bool emitOnRegister = true;

  @override
  FirebaseMessagingPlatform delegateFor({required FirebaseApp app}) => this;

  @override
  FirebaseMessagingPlatform setInitialValues({bool? isAutoInitEnabled}) =>
      this;

  @override
  Future<NotificationSettings> requestPermission({
    bool alert = true,
    bool announcement = false,
    bool badge = true,
    bool carPlay = false,
    bool criticalAlert = false,
    bool provisional = false,
    bool sound = true,
    bool providesAppNotificationSettings = false,
  }) async => NotificationSettings(
    alert: AppleNotificationSetting.notSupported,
    announcement: AppleNotificationSetting.notSupported,
    authorizationStatus: AuthorizationStatus.authorized,
    badge: AppleNotificationSetting.notSupported,
    carPlay: AppleNotificationSetting.notSupported,
    lockScreen: AppleNotificationSetting.notSupported,
    notificationCenter: AppleNotificationSetting.notSupported,
    showPreviews: AppleShowPreviewSetting.always,
    timeSensitive: AppleNotificationSetting.notSupported,
    criticalAlert: AppleNotificationSetting.notSupported,
    sound: AppleNotificationSetting.notSupported,
    providesAppNotificationSettings: AppleNotificationSetting.notSupported,
  );

  @override
  Future<void> register({
    String? vapidKey,
    String? serviceWorkerScriptPath,
  }) async {
    if (emitOnRegister) _registered.add('fid-dx-test-0001');
  }

  @override
  Future<void> unregister() async {
    _unregistered.add('fid-dx-test-0001');
  }

  @override
  Stream<String> get onRegistered => _registered.stream;

  @override
  Stream<String> get onUnregistered => _unregistered.stream;

  @override
  Future<RemoteMessage?> getInitialMessage() async => initial;

  @override
  void registerBackgroundMessageHandler(BackgroundMessageHandler handler) {}

  @override
  Future<void> setAutoInitEnabled(bool enabled) async {}

  @override
  Future<bool> isSupported() async => true;
}

/// API d'un compte fictif : le serveur simulé ne valide une annonce que pour
/// le compte auquel elle appartient (`dispatches`).
class PushApi extends StockApi {
  PushApi(this.account, {Set<String>? dispatches})
    : dispatches = dispatches ?? const <String>{},
      super(baseUrl: 'https://push.test');

  final String account;
  final Set<String> dispatches;
  final calls = <Map<String, Object?>>[];
  final preferences = <String, String>{};

  Iterable<Map<String, Object?>> acks() =>
      calls.where((c) => c['path'] == 'clientPush.acknowledge');

  @override
  Future<String?> localPreference(String key) async => preferences[key];

  @override
  Future<void> setLocalPreference(String key, String value) async {
    preferences[key] = value;
  }

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add({'path': path, 'input': input, 'mutation': mutation});
    if (path == 'clientPush.acknowledge') {
      final id = (input as Map)['id'];
      // Refus si l'annonce n'appartient pas à ce compte.
      return dispatches.contains(id);
    }
    return {'ok': true};
  }
}

/// API d'un compte client fictif pour les écrans réels (`ClientHome`,
/// `ClientDossierScreen`, `CustomerOrderTrackingScreen`).
class AccountApi extends StockApi {
  AccountApi({
    required this.account,
    required this.dossiers,
    this.customerOrders = const [],
    this.inbox = const [],
  }) : super(baseUrl: 'https://client.test');

  final String account;
  final List<Map<String, dynamic>> dossiers;
  final List<Map<String, dynamic>> customerOrders;
  final List<Map<String, dynamic>> inbox;
  final ackCalls = <Map<String, dynamic>>[];
  final calls = <String>[];

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add(path);
    switch (path) {
      case 'orders.mine':
        return customerOrders.map((row) => Map<String, dynamic>.from(row)).toList();
      case 'quotes.mineByEmail':
        return <dynamic>[];
      case 'commercialFlow.mine':
      case 'commercialFlow.detailMine':
        return dossiers.map((row) => Map<String, dynamic>.from(row)).toList();
      case 'customerOrders.mine':
        return customerOrders.map((row) => Map<String, dynamic>.from(row)).toList();
      case 'clientPush.inbox':
        return inbox.map((row) => Map<String, dynamic>.from(row)).toList();
      case 'clientPush.preference':
        return false;
      case 'clientPush.marketingConsent':
        return {'consent': false, 'at': null};
      case 'clientPush.acknowledge':
        final data = Map<String, dynamic>.from(input as Map);
        ackCalls.add(data);
        return false;
      case 'activity':
      case 'cms.publicMedia':
        return <dynamic>[];
      default:
        return <dynamic>[];
    }
  }
}

Map<String, dynamic> _dossier(
  String id,
  String reference, {
  Map<String, dynamic>? order,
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
  'order': order,
};

final _order = <String, dynamic>{
  'id': 'partage',
  'reference': 'CMD-FICTIF-A',
  'status': 'in_progress',
  'currency': 'EUR',
  'total': '25.00',
  'createdAt': '2026-02-05T10:00:00Z',
  'lines': [],
  'shipments': [],
  'events': [],
  'dateChanges': [],
  'proformas': [],
};

/// Bundle de test : logo de l'en-tête en mémoire.
class _TestAssets extends CachingAssetBundle {
  static final _pixel = Uint8List.fromList(<int>[
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
    0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41,
    0x54, 0x78, 0xda, 0x63, 0xfc, 0xcf, 0xc0, 0x50,
    0x0f, 0x00, 0x04, 0x85, 0x01, 0x80, 0x84, 0xa9,
    0x8c, 0x21, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
    0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
  static final _emptyManifest = const StandardMessageCodec()
      .encodeMessage(<Object?, Object?>{})!;

  @override
  Future<ByteData> load(String key) async {
    if (key == 'assets/brand/mark.png') return ByteData.sublistView(_pixel);
    if (key == 'AssetManifest.bin') return _emptyManifest;
    throw FlutterError('asset absent en test : $key');
  }

  @override
  Future<T> loadStructuredBinaryData<T>(
    String key,
    FutureOr<T> Function(ByteData data) parser,
  ) async {
    if (key == 'AssetManifest.bin') return parser(_emptyManifest);
    return super.loadStructuredBinaryData<T>(key, parser);
  }
}

/// Six langues demandées : FR, EN, TR, UK, AR, RU.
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

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final fcm = _FakeMessaging();

  setUp(() {
    FirebasePlatform.instance = _FakeCore();
    FirebaseMessagingPlatform.instance = fcm;
    fcm
      ..initial = null
      ..emitOnRegister = true;
    PushNotifications.latestMessage.value = null;
  });

  Future<void> settle() async {
    for (var i = 0; i < 10; i++) {
      await Future<void>.delayed(Duration.zero);
    }
  }

  Widget app(Widget home, {String locale = 'fr'}) => MaterialApp(
    theme: ThemeData(useMaterial3: true, fontFamily: 'Roboto'),
    locale: Locale(locale),
    supportedLocales: [for (final code in SixLocaleStrings.codes) Locale(code)],
    localizationsDelegates: const [
      SixLocaleStrings(),
      ...GlobalMaterialLocalizations.delegates,
    ],
    home: DefaultAssetBundle(bundle: _TestAssets(), child: home),
  );

  Widget clientHome(AccountApi api, String name) => ClientHome(
    api: api,
    user: {'email': '${api.account}@example.invalid', 'name': name},
    onLogout: () async {},
  );

  // -------------------------------------------------------------------------
  // 1. Résolution de la cible : deux comptes, identifiant commun
  // -------------------------------------------------------------------------

  test('identifiant commun à un devis et à une commande : chaque cible reste dans sa table (deux comptes)', () {
    // Le compte A porte un devis d'identifiant `partage` et une commande du
    // même identifiant dans un autre dossier. Le compte B n'a que `b-1`.
    final mineA = <Map<String, dynamic>>[
      {'id': 'partage'},
      {'id': 'dossier-cmd-a', 'order': {'id': 'partage'}},
    ];
    final mineB = <Map<String, dynamic>>[
      {'id': 'b-1'},
    ];
    final tap = DossierNotification();

    // Un événement d'offre porte un dossier : chez B (compte étranger) il ne
    // donne rien ; chez A il ouvre le devis `partage`.
    const offer = {'kind': 'order_step', 'step': 'offer', 'dossierId': 'partage'};
    tap.recordTap(offer, 'm-dev-b');
    expect(tap.consume(mineB), isNull, reason: 'compte B : devis étranger refusé');
    tap.recordTap(offer, 'm-dev-a');
    expect(tap.consume(mineA), 'partage', reason: 'table des dossiers uniquement');

    // Une facture porte une commande : chez B elle ne donne rien ; chez A elle
    // ouvre le dossier qui porte cette commande, jamais le devis qui a le même
    // identifiant.
    const invoice = {'kind': 'order_invoice', 'orderId': 'partage'};
    tap.recordTap(invoice, 'm-cmd-b');
    expect(tap.consume(mineB), isNull, reason: 'compte B : commande étrangère refusée');
    tap.recordTap(invoice, 'm-cmd-a');
    expect(tap.consume(mineA), 'dossier-cmd-a',
        reason: 'table des commandes uniquement, jamais le devis partage');

    // Commande client : seule `customerOrders.mine` peut la résoudre.
    tap.recordTap({'kind': 'order_step', 'customerOrderId': 'partage'}, 'm-cli-1');
    expect(tap.consume(mineA), isNull);
    expect(tap.takeCustomerOrder(), 'partage');
    expect(tap.takeCustomerOrder(), isNull);
  });

  test('événement livré deux fois : une seule ouverture, même non consécutif ou sans identifiant', () {
    final mine = <Map<String, dynamic>>[
      {'id': 'd1'},
      {'id': 'd2', 'order': {'id': 'o2'}},
    ];
    final tap = DossierNotification();
    const offer = {'kind': 'order_step', 'step': 'offer', 'dossierId': 'd1'};
    const invoice = {'kind': 'order_invoice', 'orderId': 'o2'};

    tap.recordTap(offer, 'm-1');
    expect(tap.consume(mine), 'd1');
    tap.recordTap(offer, 'm-1');
    expect(tap.consume(mine), isNull, reason: 'doublon consécutif ignoré');

    // Un autre événement passe entre les deux livraisons du premier.
    tap.recordTap(invoice, 'm-2');
    expect(tap.consume(mine), 'd2');
    tap.recordTap(offer, 'm-1');
    expect(tap.consume(mine), isNull, reason: 'doublon non consécutif ignoré');

    // Sans identifiant de message : l'empreinte du contenu dédoublonne.
    const noId = {'kind': 'order_step', 'step': 'proforma', 'dossierId': 'd1'};
    tap.recordTap(noId, null);
    expect(tap.consume(mine), 'd1');
    tap.recordTap(noId, null);
    expect(tap.consume(mine), isNull, reason: 'double livraison sans identifiant');

    // Un nouvel événement reste accepté.
    tap.recordTap(offer, 'm-3');
    expect(tap.consume(mine), 'd1');
  });

  test('déconnexion : le tap en attente est abandonné, un doublon déjà traité reste ignoré', () {
    final mine = <Map<String, dynamic>>[
      {'id': 'd1'},
    ];
    final tap = DossierNotification();
    const data = {'kind': 'order_step', 'dossierId': 'd1'};
    tap.recordTap(data, 'm-one');
    tap.clear();
    expect(tap.consume(mine), isNull, reason: 'tap en attente abandonné');
    // Même événement relivré après reconnexion : déjà traité.
    tap.recordTap(data, 'm-one');
    expect(tap.consume(mine), isNull);
    // Nouvel événement : accepté.
    tap.recordTap(data, 'm-two');
    expect(tap.consume(mine), 'd1');
  });

  // -------------------------------------------------------------------------
  // 2. Notification reçue hors session, ouverture après changement de compte
  // -------------------------------------------------------------------------

  final clientOnly = appAudience != 'client'
      ? 'flavor client requis (--dart-define=FLUTTER_APP_FLAVOR=client)'
      : null;

  test('hors session puis connexion à un autre compte : annonce refusée par le serveur, rien affiché', skip: clientOnly, () async {
    final apiB = PushApi('compte-b', dispatches: {'disp-b'});
    // Message initial d'une annonce destinée au compte A.
    fcm.initial = const RemoteMessage(
      messageId: 'm-refus-1',
      data: {'kind': 'announcement', 'dispatchId': 'disp-a'},
      notification: RemoteNotification(title: 'Annonce A', body: 'Contenu A'),
    );
    await PushNotifications.bindAndroidForTest(apiB);
    await settle();
    expect(apiB.acks().single['input'], {'id': 'disp-a', 'event': 'tap'});
    expect(PushNotifications.latestMessage.value, isNull);
    expect(PushNotifications.dossierTap.consume([
      {'id': 'd1'},
    ]), isNull);
    await PushNotifications.unbind(apiB);
  });

  test('compte courant : annonce acceptée par le serveur et affichée', skip: clientOnly, () async {
    final apiA = PushApi('compte-a', dispatches: {'disp-a'});
    fcm.initial = const RemoteMessage(
      messageId: 'm-ok-1',
      data: {'kind': 'announcement', 'dispatchId': 'disp-a'},
    );
    await PushNotifications.bindAndroidForTest(apiA);
    await settle();
    expect(apiA.acks().single['input'], {'id': 'disp-a', 'event': 'tap'});
    expect(PushNotifications.latestMessage.value?.messageId, 'm-ok-1');
    await PushNotifications.unbind(apiA);
    expect(PushNotifications.latestMessage.value, isNull);
  });

  test('application fermée puis rouverte : le message initial n’ouvre qu’une fois, même après reconnexion', skip: clientOnly, () async {
    final api = PushApi('compte-a');
    fcm.initial = const RemoteMessage(
      messageId: 'm-cold-1',
      data: {'kind': 'order_step', 'step': 'offer', 'dossierId': 'd1'},
    );
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    final mine = <Map<String, dynamic>>[
      {'id': 'd1'},
    ];
    expect(PushNotifications.dossierTap.consume(mine), 'd1');
    await PushNotifications.unbind(api);

    // Déconnexion puis reconnexion : le même message initial est renvoyé par
    // Firebase ; il ne doit pas rouvrir le dossier.
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    expect(PushNotifications.dossierTap.consume(mine), isNull);
    await PushNotifications.unbind(api);

    // Un nouveau message initial, lui, est bien traité une fois.
    fcm.initial = const RemoteMessage(
      messageId: 'm-cold-2',
      data: {'kind': 'order_step', 'step': 'proforma', 'dossierId': 'd1'},
    );
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    expect(PushNotifications.dossierTap.consume(mine), 'd1');
    await PushNotifications.unbind(api);
  });

  test('événement livré deux fois par onMessageOpenedApp : une seule cible', skip: clientOnly, () async {
    final api = PushApi('compte-a');
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    final mine = <Map<String, dynamic>>[
      {'id': 'd1'},
    ];
    FirebaseMessagingPlatform.onMessageOpenedApp.add(
      const RemoteMessage(
        messageId: 'm-op-1',
        data: {'kind': 'order_step', 'step': 'offer', 'dossierId': 'd1'},
      ),
    );
    await settle();
    expect(PushNotifications.dossierTap.consume(mine), 'd1');
    FirebaseMessagingPlatform.onMessageOpenedApp.add(
      const RemoteMessage(
        messageId: 'm-op-1',
        data: {'kind': 'order_step', 'step': 'offer', 'dossierId': 'd1'},
      ),
    );
    await settle();
    expect(PushNotifications.dossierTap.consume(mine), isNull);
    await PushNotifications.unbind(api);
  });

  // -------------------------------------------------------------------------
  // 3. Écrans réels : aucun écran privé chez le nouveau compte
  // -------------------------------------------------------------------------

  for (final size in [const Size(360, 900), const Size(1440, 900)]) {
    testWidgets(
      'changement de compte (${size.width.toInt()} px) : la cible de l’ancien compte n’ouvre aucun écran privé',
      (tester) async {
        await tester.binding.setSurfaceSize(size);
        addTearDown(() => tester.binding.setSurfaceSize(null));
        final tag = size.width.toInt();
        final apiA = AccountApi(
          account: 'compte-a',
          dossiers: [
            _dossier('partage', 'DOS-A-DEVIS'),
            _dossier('dossier-cmd-a', 'DOS-A-CMD', order: _order),
          ],
        );
        final apiB = AccountApi(
          account: 'compte-b',
          dossiers: [_dossier('b-1', 'DOS-B-1')],
        );

        // Compte A connecté : facture portant l'identifiant de commande
        // `partage` (identique à l'identifiant du devis `partage`).
        PushNotifications.dossierTap.recordTap({
          'kind': 'order_invoice',
          'orderId': 'partage',
          'reference': 'CMD-FICTIF-A',
          'number': 'FACT-FICTIVE-1',
        }, 'm-w-$tag-a');
        await tester.pumpWidget(app(clientHome(apiA, 'Compte A')));
        await tester.pumpAndSettle();
        expect(find.byType(ClientDossierScreen), findsOneWidget);
        expect(find.text('DOS-A-CMD'), findsWidgets);
        expect(find.textContaining('DOS-A-DEVIS'), findsNothing);
        expect(tester.takeException(), isNull);

        // Déconnexion du compte A : le tap en attente est effacé.
        await tester.pumpWidget(const SizedBox());
        await tester.pumpAndSettle();
        PushNotifications.dossierTap.clear();

        // Connexion du compte B : doublon de l'ancien événement + nouvel
        // événement encore adressé au compte A.
        PushNotifications.dossierTap.recordTap({
          'kind': 'order_invoice',
          'orderId': 'partage',
          'reference': 'CMD-FICTIF-A',
          'number': 'FACT-FICTIVE-1',
        }, 'm-w-$tag-a');
        PushNotifications.dossierTap.recordTap({
          'kind': 'order_step',
          'step': 'offer',
          'dossierId': 'partage',
          'reference': 'DOS-A-DEVIS',
        }, 'm-w-$tag-b');
        await tester.pumpWidget(app(clientHome(apiB, 'Compte B')));
        await tester.pumpAndSettle();
        expect(find.byType(ClientDossierScreen), findsNothing);
        expect(find.textContaining('DOS-A'), findsNothing);
        expect(find.textContaining('OFF-FICTIF-dossier-cmd-a'), findsNothing);
        expect(find.text('DOS-B-1'), findsOneWidget);
        expect(apiB.ackCalls, isEmpty);
        expect(tester.takeException(), isNull);

        await tester.pumpWidget(const SizedBox());
        await tester.pumpAndSettle();
      },
    );
  }

  testWidgets('refus serveur : message localisé utilisable dans les six langues, aucun contenu privé', (tester) async {
    await tester.binding.setSurfaceSize(const Size(360, 900));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final apiB = AccountApi(
      account: 'compte-b',
      dossiers: [_dossier('b-1', 'DOS-B-1')],
      customerOrders: [
        {
          'id': 'cmd-b',
          'reference': 'CMD-FICTIF-B',
          'status': 'offer_sent',
          'documents': <dynamic>[],
        },
      ],
    );
    for (final locale in SixLocaleStrings.codes) {
      // Commande étrangère (celle du compte A) : message localisé.
      await tester.pumpWidget(
        app(
          CustomerOrderTrackingScreen(api: apiB, orderId: 'partage'),
          locale: locale,
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.text(AppStrings(locale)['orderNotFound']),
        findsOneWidget,
        reason: 'commande étrangère en $locale',
      );
      expect(find.textContaining('CMD-FICTIF-A'), findsNothing);
      expect(find.textContaining('DOS-A'), findsNothing);
      expect(tester.takeException(), isNull);

      // Dossier étranger (devis `partage` du compte A) : message localisé.
      await tester.pumpWidget(
        app(
          ClientDossierScreen(api: apiB, dossierId: 'partage'),
          locale: locale,
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.text(portalCopy[locale]!['notFound']!),
        findsOneWidget,
        reason: 'dossier étranger en $locale',
      );
      expect(find.textContaining('DOS-A'), findsNothing);
      expect(find.textContaining('OFF-FICTIF-dossier-cmd-a'), findsNothing);
      expect(tester.takeException(), isNull);
    }
    await tester.pumpWidget(const SizedBox());
    await tester.pumpAndSettle();
  });

  // -------------------------------------------------------------------------
  // 4. Clavier et écrans 360 / 1440 px sur un dossier du compte courant
  // -------------------------------------------------------------------------

  for (final size in [const Size(360, 900), const Size(1440, 900)]) {
    testWidgets(
      'clavier (${size.width.toInt()} px) : saisie d’une demande de révision sans débordement',
      (tester) async {
        await tester.binding.setSurfaceSize(size);
        addTearDown(() => tester.binding.setSurfaceSize(null));
        final apiA = AccountApi(
          account: 'compte-a',
          dossiers: [_dossier('partage', 'DOS-A-DEVIS')],
        );
        await tester.pumpWidget(
          app(ClientDossierScreen(api: apiA, dossierId: 'partage')),
        );
        await tester.pumpAndSettle();
        expect(find.text('DOS-A-DEVIS'), findsWidgets);
        final c = portalCopy['fr']!;
        final revision = find.text(c['requestRevision']!);
        await tester.scrollUntilVisible(
          revision,
          200,
          scrollable: find.byType(Scrollable).last,
        );
        await tester.ensureVisible(revision);
        await tester.pumpAndSettle();
        await tester.tap(revision);
        await tester.pumpAndSettle();
        final field = find.byType(TextField);
        expect(field, findsOneWidget);
        await tester.enterText(field, 'Merci de corriger la quantité');
        await tester.pump();
        expect(find.text('Merci de corriger la quantité'), findsOneWidget);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
        await tester.pumpAndSettle();
      },
    );
  }

  // Sur un hôte Windows, `Platform.isAndroid` est faux : ce fichier passe par
  // `bindAndroidForTest` (même parcours Android, garde de plateforme franchie).
  test('poste de test hors Android (garde de plateforme)', () {
    expect(Platform.isAndroid, isFalse);
  });
}

// ---------------------------------------------------------------------------
// Limites et cas qui nécessitent un vrai appareil autorisé
// ---------------------------------------------------------------------------
//
// Ce fichier est un test automatisé : Firebase, le transport et l'API sont des
// doubles de test. Aucun jeton réel, aucun envoi Firebase, aucune requête
// réseau, aucune donnée client. Ne sont PAS prouvés ici :
// 1. Réception réelle d'une notification (premier plan, arrière-plan, app
//    fermée) et ouverture par un appui physique dans le tiroir Android.
// 2. Comportement réel de `getInitialMessage()` d'un appareil à l'autre.
// 3. Changement de compte réel sur un téléphone avec deux comptes autorisés.
// 4. Clavier physique d'un appareil (ici `TextInputAction`/saisie de test) ;
//    les tailles 360 et 1440 px sont des tailles logiques de test.
// 5. Envois Firebase et jetons : jamais utilisés ; l'acquittement serveur et
//    les listes `commercialFlow.mine` / `customerOrders.mine` sont simulés.
