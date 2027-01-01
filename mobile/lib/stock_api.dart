import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';
import 'app_update_policy.dart';
import 'core/catalog_cache.dart';

class StockApi {
  StockApi({String? baseUrl, CatalogCache? catalogCache})
    : _catalogCache = catalogCache,
      _dio = Dio(
        BaseOptions(
          baseUrl:
              (baseUrl ??
                      const String.fromEnvironment(
                        'API_BASE_URL',
                        defaultValue: 'https://semelsavunma.com',
                      ))
                  .replaceFirst(RegExp(r'/$'), ''),
          connectTimeout: const Duration(seconds: 12),
          receiveTimeout: const Duration(seconds: 20),
          validateStatus: (status) => status != null && status < 600,
        ),
      );

  static const _storage = FlutterSecureStorage();
  static const _cookieKey = 'semel_session_cookie';
  String? _operatorId;
  int _accountRevision = 0;
  final List<void Function()> _accountListeners = [];
  Future<void> _tail = Future.value();

  /// Compte magasin courant ; `null` hors session.
  String? get operatorId => _operatorId;

  /// Change à chaque changement de compte ou de session. Une réponse reçue
  /// avec une ancienne valeur ne doit jamais être affichée au nouveau compte.
  int get accountRevision => _accountRevision;

  void addAccountListener(void Function() listener) {
    if (!_accountListeners.contains(listener)) _accountListeners.add(listener);
  }

  void removeAccountListener(void Function() listener) {
    _accountListeners.remove(listener);
  }

  void _notifyAccountChanged() {
    for (final listener in List<void Function()>.of(_accountListeners)) {
      listener();
    }
  }

  Future<T> _serialized<T>(Future<T> Function() work) {
    final result = _tail.then((_) => work());
    _tail = result.then<void>((_) {}, onError: (Object _) {});
    return result;
  }

  void identifyOperator(String id) {
    _operatorId = id;
    _accountRevision++;
    restoreCatalogScope(id);
    _notifyAccountChanged();
  }

  String get _queueKey {
    if (_operatorId == null || _operatorId!.trim().isEmpty) {
      throw const ApiException('Session magasin requise.');
    }
    return 'semel_pending_operations_v1_$_operatorId';
  }

  // Capture the owner when the UI asks for work, before waiting for prior
  // requests. An acknowledgement can arrive after an operator change.
  Future<T> _withQueue<T>(Future<T> Function(String key) work) {
    final owner = _operatorId;
    return _serialized(() {
      if (owner != _operatorId) throw const ApiException('Session modifiée.');
      return work(_queueKey);
    });
  }

  static final _receiptId = RegExp(
    r'^[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$',
  );

  static const _cookieName = String.fromEnvironment(
    'SESSION_COOKIE_NAME',
    defaultValue: 'app_session_app',
  );
  final Dio _dio;
  CatalogCache? _catalogCache;

  /// Cache local du catalogue, s'il a été fourni. `null` en test ou si
  /// l'ouverture de la base a échoué : l'application retombe alors sur le
  /// comportement réseau d'origine.
  CatalogCache? get catalogCache => _catalogCache;

  /// Attache le cache une fois la base ouverte (l'ouverture est asynchrone,
  /// l'API est construite de façon synchrone au démarrage).
  String? _catalogAccount;
  void attachCatalogCache(CatalogCache cache) {
    _catalogCache = cache;
    cache.setScope(_scopeOf(_catalogAccount));
  }

  /// Portée du cache pour la session courante (serveur et compte).
  ///
  /// `null` quand la session est inconnue ou fermée : le cache ne répond
  /// alors rien et n'écrit rien. La portée ne change qu'ici, avec l'identité
  /// de l'opérateur.
  CatalogScope? _scopeOf(String? accountId) {
    final account = accountId?.trim() ?? '';
    if (account.isEmpty) return null;
    final scope = CatalogScope.of(baseUrl, account);
    return scope.isValid ? scope : null;
  }

  /// Rétablit la portée du cache pour l'opérateur identifié.
  void restoreCatalogScope(String accountId) {
    _catalogAccount = accountId;
    final scope = _scopeOf(accountId);
    _catalogCache?.setScope(scope);
  }

  /// Oublie la portée du cache (déconnexion, session expirée).
  void forgetCatalogScope() {
    _catalogAccount = null;
    _catalogCache?.clearScope();
  }

  Future<bool> hasSession() => _storage.containsKey(key: _cookieKey);

  /// Recherche de produits **cache d'abord**, réseau ensuite.
  ///
  /// - Le cache répond immédiatement (mode avion, réseau lent).
  /// - Le réseau est interrogé en arrière-plan et alimente le cache.
  /// - Si le réseau échoue et que le cache a des résultats, on les retourne
  ///   sans erreur : c'est le critère d'acceptation P0.1.
  Future<List<dynamic>> searchProducts(
    String term, {
    int limit = 50,
    int offset = 0,
  }) async {
    final cache = _catalogCache;
    // La portée de la requête est celle de la session qui l'a demandée : la
    // réponse peut revenir après un changement de compte ou de serveur.
    final scope = cache?.scope;
    List<dynamic> cached = const [];
    if (cache != null) {
      try {
        cached = await cache.search(term, limit: limit, offset: offset);
      } catch (_) {
        cached = const [];
      }
    }
    try {
      final remote = await call(
        'inventory.products',
        input: {'term': term, 'limit': limit, 'offset': offset},
      ) as List;
      if (scope != cache?.scope) return const [];
      if (cache != null && scope != null && remote.isNotEmpty) {
        unawaited(
          cache
              .upsertAll(
                remote
                    .whereType<Map>()
                    .map((m) => Map<String, dynamic>.from(m))
                    .toList(growable: false),
                scope: scope,
              )
              .catchError((Object _) {}),
        );
      }
      return remote;
    } catch (e) {
      if (e is AccessDenied) rethrow;
      if (scope == cache?.scope && cached.isNotEmpty) return cached;
      rethrow;
    }
  }

  /// Résout un code scanné : cache d'abord, réseau ensuite.
  ///
  /// Retourne le produit correspondant exactement, ou `null`.
  Future<Map<String, dynamic>?> resolveProductCode(String identifier) async {
    final cache = _catalogCache;
    final scope = cache?.scope;
    if (cache != null) {
      try {
        final hit = await cache.findByCode(identifier);
        if (scope != cache.scope) return null;
        if (hit != null) return hit;
      } catch (_) {
        // Cache illisible : on tente le réseau.
      }
    }
    final result = await call(
      'inventory.products',
      input: {'term': identifier, 'limit': 50, 'offset': 0},
    ) as List;
    if (scope != cache?.scope) return null;
    final target = identifier.trim().toLowerCase();
    final matches = result
        .map((raw) => Map<String, dynamic>.from(raw as Map))
        .where((p) {
          final values = [
            p['code'],
            p['barcode'],
            p['stockCode'],
            p['nsn'],
            p['partNumber'],
            if (p['alternates'] is List) ...(p['alternates'] as List),
          ];
          return values.any(
            (v) => v?.toString().trim().toLowerCase() == target,
          );
        })
        .toList();
    if (matches.length == 1) {
      if (cache != null && scope != null) {
        unawaited(
          cache.upsertAll(matches, scope: scope).catchError((Object _) {}),
        );
      }
      return matches.first;
    }
    return null;
  }

  /// Synchronisation complète du catalogue (P0.1).
  ///
  /// Parcourt `inventory.products` par pages et remplit le cache. Retourne le
  /// nombre de produits écrits. Ne lève pas : retourne `0` en cas d'échec.
  Future<int> syncCatalog({int pageSize = 100, int maxPages = 1000}) async {
    // inventory.products accepts at most 100 rows; the previous 200 was rejected.
    pageSize = pageSize.clamp(1, 100);
    var complete = false;
    final cache = _catalogCache;
    final scope = cache?.scope;
    if (cache == null || scope == null) return 0;
    var written = 0;
    try {
      for (var page = 0; page < maxPages; page++) {
        final rows = await call(
          'inventory.products',
          input: {'term': '', 'limit': pageSize, 'offset': page * pageSize},
        ) as List;
        if (cache.scope != scope) return 0;
        complete = rows.length < pageSize;
        if (rows.isEmpty) break;
        final products = rows
            .whereType<Map>()
            .map((m) => Map<String, dynamic>.from(m))
            .toList(growable: false);
        await cache.upsertAll(products, scope: scope);
        written += products.length;
        if (cache.scope != scope) return 0;
        if (complete) break;
      }
      if (!complete || cache.scope != scope) return written;
      await cache.markSynced();
      if (cache.scope == scope) await cache.purgeInactive();
    } catch (_) {
      // Le cache reste utilisable avec ce qui a déjà été écrit.
    }
    return written;
  }

  Future<void> downloadUpdate({
    required String flavor,
    required File target,
    required CancelToken cancel,
    required void Function(double) progress,
  }) async {
    if (baseUrl != 'https://$canonicalUpdateHost') {
      throw const UpdateFailure('updateUnavailable');
    }
    final path = switch (flavor) {
      'client' => '/api/mobile/client/latest.apk',
      'stock' => '/api/admin/mobile/latest.apk',
      _ => throw const UpdateFailure('updateIncompatible'),
    };
    final opts = Options(
      responseType: ResponseType.stream,
      followRedirects: false,
      headers: {'Accept': 'application/vnd.android.package-archive'},
    );
    await _attachCookie(opts);
    if (opts.headers?['Cookie'] == null) {
      throw const UpdateFailure('updateLogin');
    }
    final response = await _dio.get<ResponseBody>(path, options: opts, cancelToken: cancel);
    final body = response.data;
    if (body == null) throw const UpdateFailure('updateUnavailable');
    try {
      await saveUpdate(body, target, progress);
    } catch (_) {
      // Drop the HTTP response even for a rejected status before the first byte.
      cancel.cancel();
      rethrow;
    }
  }

  String get baseUrl => _dio.options.baseUrl;
  String absoluteUrl(String path) =>
      path.startsWith('http') ? path : '$baseUrl$path';

  Future<void> uploadBinary(
    String url,
    Uint8List bytes, {
    required String contentType,
  }) async {
    final response = await Dio().put<dynamic>(
      url,
      data: bytes,
      options: Options(
        headers: {'Content-Type': contentType},
        responseType: ResponseType.plain,
        validateStatus: (s) => s != null && s < 500,
      ),
    );
    if (response.statusCode == null || response.statusCode! >= 400) {
      throw ApiException(
        'Le téléversement de la photo a échoué (${response.statusCode}).',
      );
    }
  }

  Future<Uint8List> getBinary(String path) async {
    final options = Options(responseType: ResponseType.bytes);
    if (Uri.parse(baseUrl).resolve(path).origin == Uri.parse(baseUrl).origin) {
      await _attachCookie(options);
    }
    final response = await _dio.get<List<int>>(path, options: options);
    if (response.statusCode == null ||
        response.statusCode! >= 400 ||
        response.data == null) {
      throw ApiException('La photo ne peut pas être chargée.');
    }
    return Uint8List.fromList(response.data!);
  }

  Future<String?> localPreference(String key) =>
      _storage.read(key: 'semel_pref_$key');

  Future<void> setLocalPreference(String key, String value) =>
      _storage.write(key: 'semel_pref_$key', value: value);

  Future<void> _attachCookie(Options options) async {
    final cookie = await _storage.read(key: _cookieKey);
    if (cookie != null && cookie.isNotEmpty) {
      options.headers = {...?options.headers, 'Cookie': cookie};
    }
  }

  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    final encodedInput = jsonEncode({'json': input ?? <String, dynamic>{}});
    final options = Options(method: mutation ? 'POST' : 'GET');
    await _attachCookie(options);
    final response = await _dio.request<dynamic>(
      '/trpc/$path${mutation ? '' : '?input=${Uri.encodeComponent(encodedInput)}'}',
      data: mutation ? encodedInput : null,
      options: options
        ..headers = {
          ...?options.headers,
          if (mutation) 'Content-Type': 'application/json',
        },
    );
    final data = response.data;
    if (path == 'inventory.record' &&
        response.statusCode == 400 &&
        data is Map &&
        data['error'] != null) {
      throw MovementRejected(
        _errorMessage(data) ?? 'Mouvement refusé.',
        Map<String, dynamic>.from(input as Map),
      );
    }
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw AccessDenied(
        _errorMessage(data) ??
            'Accès refusé. Vérifiez votre compte et son accès au magasin.',
      );
    }
    if (response.statusCode == null ||
        response.statusCode! >= 400 ||
        data is! Map) {
      throw ApiException(
        _errorMessage(data) ?? 'Le serveur est momentanément indisponible.',
      );
    }
    if (data['error'] != null) {
      throw ApiException(_errorMessage(data) ?? 'La demande n’a pas abouti.');
    }
    final result = data['result'];
    if (result is Map && result['data'] is Map) {
      final payload = result['data'];
      return payload.containsKey('json') ? payload['json'] : payload;
    }
    return result;
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await _dio.post<dynamic>(
      '/trpc/auth.login',
      data: jsonEncode({
        'json': {'email': email.trim(), 'password': password},
      }),
      options: Options(headers: {'Content-Type': 'application/json'}),
    );
    if (response.statusCode == null ||
        response.statusCode! >= 400 ||
        response.data is! Map ||
        response.data['error'] != null) {
      final status = response.statusCode;
      throw ApiException(
        status == 400 || status == 401 || status == 403
            ? 'loginRejected'
            : 'serverUnavailable',
      );
    }
    final cookieHeaders = response.headers['set-cookie'] ?? const <String>[];
    final session = cookieHeaders
        .map((v) => v.split(';').first)
        .where((v) => v.startsWith('$_cookieName='))
        .firstOrNull;
    if (session == null) {
      throw ApiException('Le serveur n’a pas ouvert de session mobile.');
    }
    await _storage.write(key: _cookieKey, value: session);
    final data = response.data['result']?['data']?['json'];
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  /// Crée un compte client (e-mail + mot de passe) et ouvre la session.
  Future<Map<String, dynamic>> signup({
    required String email,
    required String password,
    String? name,
    String? locale,
  }) async {
    final response = await _dio.post<dynamic>(
      '/trpc/auth.signup',
      data: jsonEncode({
        'json': {
          'email': email.trim(),
          'password': password,
          if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
          if (locale != null) 'locale': locale,
        },
      }),
      options: Options(headers: {'Content-Type': 'application/json'}),
    );
    if (response.statusCode == null ||
        response.statusCode! >= 400 ||
        response.data is! Map ||
        response.data['error'] != null) {
      final message = _errorMessage(response.data) ?? '';
      if (response.statusCode == 409 ||
          message.toLowerCase().contains('already registered') ||
          message.toLowerCase().contains('déjà')) {
        throw const ApiException('emailTaken');
      }
      throw ApiException(message.isEmpty ? 'signUpFailed' : message);
    }
    final cookieHeaders = response.headers['set-cookie'] ?? const <String>[];
    final session = cookieHeaders
        .map((v) => v.split(';').first)
        .where((v) => v.startsWith('$_cookieName='))
        .firstOrNull;
    if (session == null) {
      throw const ApiException('signUpFailed');
    }
    await _storage.write(key: _cookieKey, value: session);
    final data = response.data['result']?['data']?['json'];
    return data is Map<String, dynamic> ? data : <String, dynamic>{};
  }

  /// Fournisseurs de connexion réellement configurés côté serveur.
  /// Retourne une liste de `{id, label}` — vide si aucun n'est configuré.
  Future<List<Map<String, String>>> fetchAuthProviders() async {
    try {
      final response = await _dio.get<dynamic>('/api/auth/providers');
      final data = response.data;
      if (data is! Map || data['providers'] is! List) return const [];
      return (data['providers'] as List)
          .whereType<Map>()
          .map(
            (p) => {
              'id': p['id']?.toString() ?? '',
              'label': p['label']?.toString() ?? '',
            },
          )
          .where((p) => p['id']!.isNotEmpty)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  /// Connexion via un fournisseur (Google, Facebook, Microsoft…).
  ///
  /// Ouvre le flux OAuth du site dans une vue système, récupère le code à
  /// usage unique sur `semelclient://auth?code=…`, puis l'échange contre une
  /// session (cookie stocké comme pour `login`).
  Future<Map<String, dynamic>> socialLogin(String provider) async {
    final startUrl =
        '$baseUrl/api/auth/$provider/start?mobile=1';
    final String resultUrl;
    try {
      resultUrl = await FlutterWebAuth2.authenticate(
        url: startUrl,
        callbackUrlScheme: 'semelclient',
      );
    } catch (_) {
      throw const ApiException('socialLoginFailed');
    }
    final uri = Uri.tryParse(resultUrl);
    final code = uri?.queryParameters['code'];
    if (code == null || code.isEmpty) {
      throw const ApiException('socialLoginFailed');
    }
    final response = await _dio.post<dynamic>(
      '/api/auth/mobile/exchange',
      data: jsonEncode({'code': code}),
      options: Options(headers: {'Content-Type': 'application/json'}),
    );
    if (response.statusCode == null || response.statusCode! >= 400) {
      throw const ApiException('socialLoginFailed');
    }
    final cookieHeaders = response.headers['set-cookie'] ?? const <String>[];
    final session = cookieHeaders
        .map((v) => v.split(';').first)
        .where((v) => v.startsWith('$_cookieName='))
        .firstOrNull;
    if (session == null) {
      throw const ApiException('socialLoginFailed');
    }
    await _storage.write(key: _cookieKey, value: session);
    return <String, dynamic>{};
  }

  static String? _errorMessage(dynamic data) {
    if (data is Map) {
      final error = data['error'];
      if (error is Map && error['json'] is Map) {
        return error['json']['message']?.toString();
      }
      if (error is Map && error['message'] != null) {
        return error['message'].toString();
      }
      if (data['message'] != null) return data['message'].toString();
    }
    return null;
  }

  Future<void> logout() => _serialized(() async {
    _operatorId = null;
    _accountRevision++;
    _notifyAccountChanged();
    forgetCatalogScope();
    try {
      await call('auth.logout', mutation: true);
    } catch (_) {}
    await _storage.delete(key: _cookieKey);
  });

  Future<List<Map<String, dynamic>>> pendingOperations() async {
    return _readPending(_queueKey);
  }

  Future<List<Map<String, dynamic>>> _readPending(String key) async {
    final raw = await _storage.read(key: key);
    if (raw == null) return [];
    try {
      final rows = (jsonDecode(raw) as List)
          .cast<Map<String, dynamic>>()
          .toList();
      final seen = <String>{};
      for (final row in rows) {
        final id = row['operationId'];
        if (id is! String || id.trim().isEmpty || !seen.add(id)) {
          throw const FormatException();
        }
      }
      return rows;
    } catch (_) {
      throw const ApiException(
        'File locale illisible. Les données sont conservées.',
      );
    }
  }

  Future<int> recordMovement(Map<String, dynamic> operation) => _withQueue((
    key,
  ) async {
    final id = operation['operationId'];
    if (id is! String || id.trim().isEmpty) {
      throw const ApiException('Identifiant de mouvement manquant.');
    }
    final pending = await _readPending(key);
    if (pending.any(
      (item) => item['operationId'] == operation['operationId'],
    )) {
      return pending.length;
    }
    // Persist the id before sending so an interrupted request can be replayed.
    pending.add(operation);
    await _storage.write(key: key, value: jsonEncode(pending));
    if (pending.length > 1) return pending.length;
    try {
      await _sendMovement(operation, key);
    } on AccessDenied {
      await _storage.write(key: key, value: '[]');
      rethrow;
    } on MovementRejected {
      // The form is still open and the operator can correct the input.
      await _storage.write(key: key, value: '[]');
      rethrow;
    } on DioException {
      return pending.length;
    } on ApiException {
      return pending.length;
    }
    await _storage.write(key: key, value: '[]');
    return 0;
  });

  Future<void> _sendMovement(Map<String, dynamic> operation, String key) async {
    if (key != _queueKey) throw const ApiException('Session modifiée.');
    final result = await call(
      'inventory.record',
      input: operation,
      mutation: true,
    );
    final receipt = result is Map ? result['movementId'] : null;
    if (receipt is! String || !_receiptId.hasMatch(receipt)) {
      throw const ApiException('Mouvement non confirmé.');
    }
  }

  Future<bool> hasLegacyOperations() async {
    final raw = await _storage.read(key: 'semel_pending_operations_v1');
    return raw != null && raw != '[]';
  }

  /// Retire un mouvement de la file locale.
  ///
  /// Seul l'élément en tête peut être retiré tant qu'il est en attente : la
  /// file est ordonnée et un mouvement plus récent peut dépendre du précédent.
  /// Un élément **refusé** par le serveur peut en revanche être retiré où qu'il
  /// soit, puisque l'opérateur a tranché sur son sort.
  Future<void> discardRejected(String operationId) => _withQueue((key) async {
    final pending = await _readPending(key);
    if (pending.isEmpty) return;
    final head = pending.first['operationId'] == operationId;
    final rejected = pending.any(
      (item) =>
          item['operationId'] == operationId && item['status'] == 'rejected',
    );
    if (!head && !rejected) return;
    pending.removeWhere((item) => item['operationId'] == operationId);
    await _storage.write(key: key, value: jsonEncode(pending));
  });

  /// Rejoue la file dans l'ordre.
  ///
  /// Un mouvement refusé par le serveur (stock insuffisant, emplacement
  /// inconnu…) est marqué `rejected` avec le message du serveur et **ne bloque
  /// pas** les suivants : l'opérateur décide ensuite de le corriger ou de le
  /// retirer. Une erreur réseau ou de session, elle, arrête la boucle pour
  /// préserver l'ordre et les dépendances (réception avant sortie).
  Future<int> syncOperations() => _withQueue((key) async {
    final pending = await _readPending(key);
    var index = 0;
    while (index < pending.length) {
      final item = pending[index];
      if (item['status'] == 'rejected') {
        index++;
        continue;
      }
      try {
        await _sendMovement(item, key);
      } on MovementRejected catch (error) {
        pending[index] = {
          ...item,
          'status': 'rejected',
          'error': error.message,
          'rejectedAt': DateTime.now().toIso8601String(),
        };
        await _storage.write(key: key, value: jsonEncode(pending));
        index++;
        continue;
      }
      pending.removeAt(index);
      await _storage.write(key: key, value: jsonEncode(pending));
    }
    return pending.length;
  });

  /// Nombre de mouvements refusés en attente de décision de l'opérateur.
  Future<int> rejectedCount() async {
    final pending = await pendingOperations();
    return pending.where((item) => item['status'] == 'rejected').length;
  }
}

class UpdateFailure implements Exception {
  const UpdateFailure(this.key);
  final String key;
}

// Write only to the app's private cache. A partial transfer is never handed
// to the Android package installer, even if another version was cached.
Future<void> saveUpdate(ResponseBody body, File target, void Function(double) progress) async {
  if (body.statusCode == 401) throw const UpdateFailure('updateLogin');
  if (body.statusCode == 403) throw const UpdateFailure('updateDenied');
  final headers = Headers.fromMap(body.headers);
  final type = headers.value('content-type')?.split(';').first.trim().toLowerCase();
  final length = int.tryParse(headers.value('content-length') ?? '') ?? 0;
  if (body.statusCode != 200 || type != 'application/vnd.android.package-archive' ||
      length < 1 || length > 192 * 1024 * 1024) {
    throw const UpdateFailure('updateUnavailable');
  }
  final partial = File('${target.path}.part');
  int received = 0;
  try {
    final file = await partial.open(mode: FileMode.write);
    try {
      await for (final bytes in body.stream.timeout(const Duration(seconds: 30))) {
        received += bytes.length;
        if (received > length) throw const UpdateFailure('updateUnavailable');
        await file.writeFrom(bytes);
        progress(received / length);
      }
    } finally {
      await file.close();
    }
    if (received != length) throw const UpdateFailure('updateUnavailable');
    await partial.rename(target.path);
  } finally {
    if (await partial.exists()) await partial.delete();
  }
}

class AccessDenied extends ApiException {
  const AccessDenied(super.message);
}

class MovementRejected extends ApiException {
  const MovementRejected(super.message, this.operation);
  final Map<String, dynamic> operation;
}

class ApiException implements Exception {
  const ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}
