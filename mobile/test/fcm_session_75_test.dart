// Recette #75 — cloisonnement FCM au changement de compte, vérifié au niveau
// du code Dart de l'application, sans appareil.
//
// Firebase et le service de messagerie sont remplacés par des doubles de test
// (aucun réseau, aucun jeton réel, aucun compte réel). Ces cas prouvent ce que
// l'application fait des messages et des inscriptions ; ils ne remplacent pas
// la mesure sur deux appareils autorisés (réception réelle, premier plan,
// arrière-plan, après fermeture, délai).
//
// Sur le poste de test, bindAndroidForTest emprunte le parcours Android
// après la garde de plateforme. Le transport et l'API sont simulés.
import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
// ignore: depend_on_referenced_packages
import 'package:firebase_core_platform_interface/firebase_core_platform_interface.dart';
// ignore: depend_on_referenced_packages
import 'package:firebase_messaging_platform_interface/firebase_messaging_platform_interface.dart';
import 'package:flutter_test/flutter_test.dart';
// ignore: depend_on_referenced_packages
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:semel_stock/app_flavor.dart';
import 'package:semel_stock/push_notifications.dart';
import 'package:semel_stock/stock_api.dart';

const _fid = 'fid-appareil-test-0001';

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

class _FakeMessaging
    extends FirebaseMessagingPlatform
    with MockPlatformInterfaceMixin {
  _FakeMessaging();

  AuthorizationStatus status = AuthorizationStatus.authorized;
  final _registered = StreamController<String>.broadcast();
  final _unregistered = StreamController<String>.broadcast();
  int registerCalls = 0;
  int unregisterCalls = 0;
  int permissionCalls = 0;
  bool emitOnRegister = true;
  RemoteMessage? initial;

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
  }) async {
    permissionCalls++;
    return NotificationSettings(
      alert: AppleNotificationSetting.notSupported,
      announcement: AppleNotificationSetting.notSupported,
      authorizationStatus: status,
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
  }

  @override
  Future<void> register({
    String? vapidKey,
    String? serviceWorkerScriptPath,
  }) async {
    registerCalls++;
    if (emitOnRegister) _registered.add(_fid);
  }

  @override
  Future<void> unregister() async {
    unregisterCalls++;
    _unregistered.add(_fid);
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

class _FakeApi extends StockApi {
  _FakeApi(this.account);

  final String account;
  final List<Map<String, Object?>> calls = [];
  final Map<String, String> preferences = {};
  bool offline = false;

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
    if (offline) throw const ApiException('réseau indisponible');
    return {'ok': true};
  }
}

Iterable<Map<String, Object?>> _acks(_FakeApi api) =>
    api.calls.where((c) => c['path'] == 'clientPush.acknowledge');

Iterable<Map<String, Object?>> _registers(_FakeApi api) =>
    api.calls.where((c) => c['path'] == 'auth.registerPushDevice');

Iterable<Map<String, Object?>> _unregisters(_FakeApi api) =>
    api.calls.where((c) => c['path'] == 'auth.unregisterPushDevice');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  final fcm = _FakeMessaging();

  setUp(() {
    FirebasePlatform.instance = _FakeCore();
    FirebaseMessagingPlatform.instance = fcm;
    fcm
      ..status = AuthorizationStatus.authorized
      ..registerCalls = 0
      ..emitOnRegister = true
      ..initial = null
      ..unregisterCalls = 0
      ..permissionCalls = 0;
    PushNotifications.latestMessage.value = null;
  });

  Future<void> settle() async {
    for (var i = 0; i < 8; i++) {
      await Future<void>.delayed(Duration.zero);
    }
  }

  test('hors Android, bind n’inscrit rien et ne demande rien', () async {
    expect(Platform.isAndroid, isFalse);
    final api = _FakeApi('compte-1');
    await PushNotifications.bind(api);
    await settle();
    expect(fcm.permissionCalls, 0);
    expect(fcm.registerCalls, 0);
    expect(_registers(api), isEmpty);
    expect(_acks(api), isEmpty);
    expect(PushNotifications.latestMessage.value, isNull);
  });

  test('permission refusée : aucun jeton ni FID mémorisé', () async {
    final api = _FakeApi('compte-1');
    fcm.status = AuthorizationStatus.denied;
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    expect(fcm.permissionCalls, 1);
    expect(fcm.registerCalls, 0);
    expect(_registers(api), isEmpty);
    expect(api.preferences['push_fid'], isNull);
  });

  test('un FID mémorisé est réinscrit quand Firebase ne le réémet pas',
      () async {
    final api = _FakeApi('compte-1');
    fcm.emitOnRegister = false;
    api.preferences['push_fid'] = _fid;
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    expect(fcm.registerCalls, 1);
    expect(_registers(api).single['input'], {'token': _fid, 'app': appAudience});
    expect(api.preferences['push_fid'], _fid);
    await PushNotifications.unbind(api);
  });

  test('unbind vide le message courant avant tout autre compte', () async {
    final api = _FakeApi('compte-1');
    fcm.initial = const RemoteMessage(messageId: 'message-1');
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    expect(PushNotifications.latestMessage.value?.messageId, 'message-1');
    await PushNotifications.unbind(api);
    await settle();
    expect(PushNotifications.latestMessage.value, isNull);
  });

  test('changement de compte : le second compte n’acquitte rien', () async {
    final premier = _FakeApi('compte-1');
    await PushNotifications.bindAndroidForTest(premier);
    await settle();
    expect(_registers(premier), hasLength(1));
    await PushNotifications.unbind(premier);
    final second = _FakeApi('compte-2');
    await PushNotifications.bindAndroidForTest(second);
    await settle();
    expect(_registers(second), hasLength(1));
    expect(_unregisters(premier), hasLength(1));
    expect(_registers(premier), hasLength(1));
    expect(_acks(second), isEmpty);
    expect(PushNotifications.latestMessage.value, isNull);
    await PushNotifications.unbind(second);
  });

  test('unbind après une inscription retire le FID côté serveur', () async {
    final api = _FakeApi('compte-1');
    await PushNotifications.bindAndroidForTest(api);
    await settle();
    expect(_registers(api), hasLength(1));
    await PushNotifications.unbind(api);
    await settle();
    expect(_unregisters(api).single['input'], {'token': _fid});
    expect(fcm.unregisterCalls, 0);
    expect(_acks(api), isEmpty);
  });
}
