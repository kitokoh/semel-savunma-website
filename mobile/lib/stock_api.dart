import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class StockApi {
  StockApi({String? baseUrl})
    : _dio = Dio(
        BaseOptions(
          baseUrl:
              (baseUrl ??
                      const String.fromEnvironment(
                        'API_BASE_URL',
                        defaultValue: 'https://semelsavunma.com.tr',
                      ))
                  .replaceFirst(RegExp(r'/$'), ''),
          connectTimeout: const Duration(seconds: 12),
          receiveTimeout: const Duration(seconds: 20),
          validateStatus: (status) => status != null && status < 600,
        ),
      );

  static const _storage = FlutterSecureStorage();
  static const _cookieKey = 'semel_session_cookie';
  static const _queueKey = 'semel_pending_operations_v1';
  static const _cookieName = String.fromEnvironment(
    'SESSION_COOKIE_NAME',
    defaultValue: 'app_session_app',
  );
  final Dio _dio;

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
    await _attachCookie(options);
    final response = await _dio.get<List<int>>(
      path.startsWith('http') ? path : path,
      options: options,
    );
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
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw ApiException(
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
      return payload['json'] ?? payload;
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
      throw ApiException(
        _errorMessage(response.data) ?? 'Connexion impossible. Vérifiez votre e-mail et votre mot de passe.',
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

  Future<void> logout() async {
    try {
      await call('auth.logout', mutation: true);
    } catch (_) {}
    await _storage.delete(key: _cookieKey);
  }

  Future<List<Map<String, dynamic>>> pendingOperations() async {
    final raw = await _storage.read(key: _queueKey);
    if (raw == null) return [];
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    } catch (_) {
      await _storage.delete(key: _queueKey);
      return [];
    }
  }

  Future<int> queueOperation(Map<String, dynamic> operation) async {
    final pending = await pendingOperations();
    pending.add(operation);
    await _storage.write(key: _queueKey, value: jsonEncode(pending));
    return pending.length;
  }

  Future<int> syncOperations() async {
    final pending = await pendingOperations();
    final unsynced = <Map<String, dynamic>>[];
    for (final operation in pending) {
      try {
        await call('inventory.record', input: operation, mutation: true);
      } catch (_) {
        unsynced.add(operation);
      }
    }
    await _storage.write(key: _queueKey, value: jsonEncode(unsynced));
    return unsynced.length;
  }
}

class ApiException implements Exception {
  const ApiException(this.message);
  final String message;
  @override
  String toString() => message;
}
