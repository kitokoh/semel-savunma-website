import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart' show visibleForTesting;
import 'package:material_ui/material_ui.dart';

import 'stock_api.dart';
import 'app_flavor.dart';
import 'dossier_notification.dart';

@pragma('vm:entry-point')
Future<void> semelFirebaseBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  // Confirmation de réception en arrière-plan, distincte de l'ouverture
  // (#141). Le cookie de session stocké appartient au compte connecté : un
  // message d'un autre compte est refusé par le serveur et n'est pas rejoué.
  if (appAudience != 'client') return;
  if (message.data['kind'] != 'announcement') return;
  final id = message.data['dispatchId'];
  if (id is! String || id.isEmpty) return;
  try {
    await StockApi().call(
      'clientPush.acknowledge',
      mutation: true,
      input: {'id': id, 'event': 'received'},
    );
  } catch (_) {
    // Hors ligne ou session absente : la réception reste non confirmée.
  }
}

class PushNotifications {
  PushNotifications._();

  static final GlobalKey<ScaffoldMessengerState> messengerKey =
      GlobalKey<ScaffoldMessengerState>();
  static final ValueNotifier<RemoteMessage?> latestMessage =
      ValueNotifier<RemoteMessage?>(null);
  static final dossierTap = DossierNotification();
  static int _session = 0;

  /// Messages initiaux déjà traités dans ce processus. `getInitialMessage()`
  /// peut renvoyer le même message à chaque `bind` (déconnexion puis
  /// reconnexion ou autre compte) : il ne doit ouvrir qu'une fois.
  static final Set<String> _handledInitial = <String>{};

  static String _messageKey(RemoteMessage message) {
    final id = message.messageId?.trim() ?? '';
    if (id.isNotEmpty) return 'id:$id';
    final data = message.data;
    const keys = [
      'kind',
      'step',
      'dossierId',
      'orderId',
      'customerOrderId',
      'dispatchId',
      'reference',
    ];
    return 'data:${keys.map((key) => '$key=${data[key] ?? ''}').join('|')}';
  }

  static bool _firebaseReady = false;
  static bool _initializing = false;
  static StockApi? _api;
  static String? _token;
  static StreamSubscription<String>? _tokenSubscription;
  static StreamSubscription<String>? _unregisteredSubscription;
  static StreamSubscription<RemoteMessage>? _foregroundSubscription;
  static StreamSubscription<RemoteMessage>? _openedSubscription;

  static Future<void> bind(StockApi api) async {
    if (!Platform.isAndroid) return;
    return _bindAndroid(api);
  }

  @visibleForTesting
  static Future<void> bindAndroidForTest(StockApi api) => _bindAndroid(api);

  static Future<void> _bindAndroid(StockApi api) async {
    final session = ++_session;
    try {
      if (!_firebaseReady) await _initializeFirebase();
      if (!_firebaseReady || session != _session) return;

      final settings = await FirebaseMessaging.instance.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      if (session != _session) return;
      if (settings.authorizationStatus == AuthorizationStatus.denied) {
        // Refus de permission : aucun appareil n'est inscrit pour ce compte.
        _api = null;
        return;
      }
      _api = api;

      await _tokenSubscription?.cancel();
      if (session != _session) return;
      String? registeredInSession;
      _tokenSubscription = FirebaseMessaging.instance.onRegistered.listen((
        next,
      ) {
        if (session != _session || next == registeredInSession) return;
        registeredInSession = next;
        _token = next;
        unawaited(_remember(next));
        unawaited(_register(next));
      });
      _unregisteredSubscription ??= FirebaseMessaging.instance.onUnregistered
          .listen((value) {
            final api = _api;
            if (api != null) {
              unawaited(
                api.call(
                  'auth.unregisterPushDevice',
                  mutation: true,
                  input: {'token': value},
                ),
              );
            }
            if (_token == value) _token = null;
            final storageApi = _api;
            if (storageApi != null) {
              unawaited(storageApi.setLocalPreference('push_fid', ''));
            }
          });
      await FirebaseMessaging.instance.register();
      if (session != _session) return;

      // Reconnexion : onRegistered ne se déclenche qu'à l'inscription. Le FID
      // mémorisé localement est réinscrit au compte qui vient de se connecter
      // pour que la reconnexion reçoive de nouveau les notifications (#75).
      final remembered = await api.localPreference('push_fid');
      if (session != _session) return;
      if (registeredInSession == null && remembered != null && remembered.isNotEmpty) {
        registeredInSession = remembered;
        _token = remembered;
        unawaited(_register(remembered));
      }

      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null && session == _session) {
        // Le même message initial ne doit pas être rejoué après une
        // déconnexion ou une reconnexion d'un autre compte (#75).
        if (_handledInitial.add(_messageKey(initial))) {
          await _notify(initial, foreground: false);
        }
      }
    } catch (_) {
      // Firebase availability and permission prompts must not block login.
    }
  }

  static Future<void> _initializeFirebase() async {
    if (_initializing) return;
    _initializing = true;
    try {
      FirebaseMessaging.onBackgroundMessage(semelFirebaseBackgroundHandler);
      await Firebase.initializeApp();
      _foregroundSubscription ??= FirebaseMessaging.onMessage.listen(
        (message) => _notify(message, foreground: true),
      );
      _openedSubscription ??= FirebaseMessaging.onMessageOpenedApp.listen(
        (message) => _notify(message, foreground: false),
      );
      _firebaseReady = true;
    } catch (_) {
      // Local builds without the private Firebase app configuration keep
      // working; release APK builds receive it from the protected CI secrets.
      _firebaseReady = false;
    } finally {
      _initializing = false;
    }
  }

  /// Événements du parcours de commande (offre, proforma, facture, packing list).
  static const orderEventKinds = DossierNotification.kinds;

  static bool isOrderEvent(RemoteMessage message) =>
      orderEventKinds.contains(message.data['kind']);

  static Future<void> _notify(RemoteMessage message, {required bool foreground}) async {
    final api = _api;
    final session = _session;
    // Aucune session ouverte : un message destiné au compte précédent ne doit
    // ni s'afficher ni être acquitté sous un autre compte (#75).
    if (api == null) return;
    final id = message.data['dispatchId'];
    if (appAudience == 'client' && message.data['kind'] == 'announcement') {
      if (id is! String || id.isEmpty) return;
      final mine = await _report(api, id, foreground ? 'received' : 'tap');
      if (!mine || session != _session || _api != api) return;
    }
    if (!foreground && appAudience == 'client') {
      dossierTap.recordTap(message.data, message.messageId);
    }
    latestMessage.value = message;
    if (!foreground) return;
    final title = message.notification?.title;
    final body = message.notification?.body;
    final text = [
      if (title?.isNotEmpty == true) title,
      if (body?.isNotEmpty == true) body,
    ].join(' · ');
    if (text.isEmpty) return;
    messengerKey.currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  static Future<bool> _report(StockApi api, String id, String event) async {
    try {
      final acknowledged = await api.call('clientPush.acknowledge',
          mutation: true, input: {'id': id, 'event': event});
      return acknowledged == true;
    } catch (_) {
      // Offline receipts remain unconfirmed. Do not replay under another account.
      return false;
    }
  }

  static Future<void> _remember(String token) async {
    final api = _api;
    if (api == null) return;
    try {
      await api.setLocalPreference('push_fid', token);
    } catch (_) {}
  }

  static Future<void> _register(String token) async {
    final api = _api;
    if (api == null) return;
    try {
      await api.call(
        'auth.registerPushDevice',
        mutation: true,
        input: {'token': token, 'app': appAudience == 'client' ? 'client' : 'stock'},
      );
    } catch (_) {
      // A temporary network failure is retried on the next app start or token
      // refresh. It must never prevent the user from signing in.
    }
  }

  static Future<void> unbind(StockApi api) async {
    _session++;
    _api = null;
    dossierTap.clear();
    final token = _token;
    await _tokenSubscription?.cancel();
    _tokenSubscription = null;
    // Le message du compte précédent ne doit plus apparaître après la
    // déconnexion ni être repris par le compte suivant (#75).
    latestMessage.value = null;
    if (token != null) {
      try {
        await api.call(
          'auth.unregisterPushDevice',
          mutation: true,
          input: {'token': token},
        );
      } catch (_) {}
    }
    _token = null;
    // Ne pas appeler FirebaseMessaging.unregister() ici : il invaliderait le
    // FID de l'installation et empêcherait la reconnexion de recevoir des
    // notifications. Le retrait côté serveur suffit à cloisonner le compte.
  }
}
