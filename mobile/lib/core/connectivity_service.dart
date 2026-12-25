import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';

/// Détection de connectivité (P0.2 du plan hors-ligne).
///
/// Expose un `Stream<bool>` (vrai = au moins un transport réseau disponible)
/// et un état courant. Le service est volontairement tolérant : si la
/// plateforme ne répond pas, il se comporte comme « en ligne » pour ne jamais
/// bloquer l'application.
class ConnectivityService {
  ConnectivityService({Connectivity? connectivity})
    : _connectivity = connectivity ?? Connectivity();

  final Connectivity _connectivity;
  final _controller = StreamController<bool>.broadcast();
  StreamSubscription<List<ConnectivityResult>>? _subscription;
  bool _online = true;
  bool _started = false;

  /// Vrai quand au moins un transport (wifi, mobile, ethernet…) est actif.
  bool get isOnline => _online;

  Stream<bool> get onChanged => _controller.stream;

  /// Démarre l'écoute. Idempotent.
  Future<void> start() async {
    if (_started) return;
    _started = true;
    try {
      _online = _hasTransport(await _connectivity.checkConnectivity());
      _subscription = _connectivity.onConnectivityChanged.listen(
        (results) => _emit(_hasTransport(results)),
        onError: (Object _) {
          // Une erreur de la plateforme ne doit pas faire croire à une panne.
          _emit(true);
        },
      );
    } catch (_) {
      _online = true;
    }
  }

  void _emit(bool online) {
    if (online == _online) return;
    _online = online;
    if (!_controller.isClosed) _controller.add(online);
  }

  static bool _hasTransport(List<ConnectivityResult> results) =>
      results.any((r) => r != ConnectivityResult.none);

  Future<void> dispose() async {
    await _subscription?.cancel();
    await _controller.close();
  }
}
