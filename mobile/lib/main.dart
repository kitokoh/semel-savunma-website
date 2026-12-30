import 'activity.dart';
import "catalog.dart";

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:image_picker/image_picker.dart';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart'
    show AppLifecycleState, WidgetsBinding, WidgetsBindingObserver;
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:barcode/barcode.dart' as barcode;
import 'package:pdf/pdf.dart' show PdfPageFormat;
import 'package:pdf/widgets.dart' as pdf;
import 'package:printing/printing.dart';
import 'package:uuid/uuid.dart';

import 'stock_api.dart';
import 'item_support.dart';
import 'app_strings.dart';
import 'app_update.dart';
import 'push_notifications.dart';
import 'client_inbox.dart';
import 'client_dossiers.dart';
import 'app_flavor.dart';
import 'client/auth_screens.dart';
import 'client/order_flow.dart';
import 'client/distributor_profile.dart';
import 'core/catalog_cache.dart';
import 'core/connectivity_service.dart';

const _navy = Color(0xFF14264B);
const _blue = Color(0xFF2588D8);
const _canvas = Color(0xFFF4F7FB);
const _ink = Color(0xFF17253B);
const _muted = Color(0xFF758197);
const _appVersion = String.fromEnvironment(
  'APP_VERSION',
  defaultValue: 'local',
);
const _appBuildNumber = String.fromEnvironment(
  'APP_BUILD_NUMBER',
  defaultValue: 'dev',
);
const _uuid = Uuid();

const clientBuild = appAudience == 'client';
void main() => runApp(const SemelStockApp());

@pragma('vm:entry-point')
Future<void> activityWorker() async {
  WidgetsFlutterBinding.ensureInitialized();
  int? latest;
  try {
    final rows = await StockApi().call('activity') as List;
    latest = activityStamp(rows);
  } catch (_) {
    // A failed request never advances the cursor.
  }
  await activityChannel.invokeMethod<void>('latest', latest);
}

class SemelStockApp extends StatefulWidget {
  const SemelStockApp({super.key, this.api});
  final StockApi? api;
  @override
  State<SemelStockApp> createState() => _SemelStockAppState();
}

class _SemelStockAppState extends State<SemelStockApp> {
  late final api = widget.api ?? StockApi();
  bool loading = true;
  String? restoreError;
  bool signedIn = false;
  Map<String, dynamic>? identity;
  String role = 'viewer';
  String localeCode = 'fr';

  @override
  void initState() {
    super.initState();
    localeCode = AppStrings.resolveLocale(
      null,
      WidgetsBinding.instance.platformDispatcher.locales,
    );
    unawaited(_openCatalogCache());
    _restore();
  }

  /// Ouvre le cache local du catalogue (P0.1) et l'attache à l'API.
  ///
  /// Un échec d'ouverture n'empêche jamais le démarrage : l'application
  /// retombe simplement sur le comportement réseau d'origine.
  Future<void> _openCatalogCache() async {
    try {
      final cache = await CatalogCache.open();
      api.attachCatalogCache(cache);
      if (await api.hasSession()) {
        unawaited(api.syncCatalog());
      }
    } catch (_) {
      // Cache indisponible : pas bloquant.
    }
  }

  Future<void> _restore() async {
    String? savedLocale;
    try {
      savedLocale = await api.localPreference('locale');
    } catch (_) {
      // App startup must not depend on the device preference store.
    }
    localeCode = AppStrings.resolveLocale(
      savedLocale,
      WidgetsBinding.instance.platformDispatcher.locales,
    );
    Map<String, dynamic>? restored;
    String? error;
    try {
      if (await api.hasSession()) {
        try {
          restored = await _identify();
        } catch (_) {
          error = 'serverUnavailable';
        }
      }
    } catch (_) {
      // Never clear credentials or a pending movement queue to repair storage.
      error = 'sessionUnavailable';
    }
    if (!mounted) return;
    setState(() {
      restoreError = error;
      identity = restored;
      role = restored?['role']?.toString() ?? 'client';
      signedIn = restored != null;
      loading = false;
    });
    if (signedIn && restored?['inventoryError'] == null) {
      unawaited(PushNotifications.bind(api));
    }
  }

  Future<void> _retrySession() async {
    if (loading) return;
    setState(() => loading = true);
    await _restore();
  }

  Future<void> _setLocale(String code) async {
    if (!AppStrings.supportedLocales.any(
      (locale) => locale.languageCode == code,
    )) {
      return;
    }
    setState(() => localeCode = code);
    await api.setLocalPreference('locale', code);
  }

  Future<void> _login(String email, String password) async {
    await disableActivityJob();
    await api.login(email, password);
    try {
      identity = await _identify();
    } catch (_) {
      if (!mounted) return;
      setState(() => restoreError = 'serverUnavailable');
      return;
    }
    if (identity == null) throw const ApiException('Compte introuvable.');
    role = identity?['role']?.toString() ?? 'client';
    if (mounted) setState(() => signedIn = true);
    if (identity?['inventoryError'] == null) {
      unawaited(PushNotifications.bind(api));
    }
  }

  /// Après une inscription ou une connexion sociale : la session est déjà
  /// ouverte par l'API, il reste à charger l'identité et à basculer l'écran.
  Future<void> _afterSignUp() async {
    await disableActivityJob();
    try {
      identity = await _identify();
    } catch (_) {
      if (!mounted) return;
      setState(() => restoreError = 'serverUnavailable');
      return;
    }
    if (identity == null) throw const ApiException('Compte introuvable.');
    role = identity?['role']?.toString() ?? 'client';
    if (mounted) setState(() => signedIn = true);
    if (identity?['inventoryError'] == null) {
      unawaited(PushNotifications.bind(api));
    }
  }

  Future<Map<String, dynamic>?> _identify() async {
    try {
      final account = await api.call('auth.me');
      if (account is! Map || account['id'] == null) return null;
      if (clientBuild)
        return {'user': Map<String, dynamic>.from(account), 'role': 'client'};
      try {
        final stock = Map<String, dynamic>.from(
          await api.call('inventory.me') as Map,
        );
        api.identifyOperator(account['id'].toString());
        return {...stock, 'user': Map<String, dynamic>.from(account)};
      } catch (e) {
        final detail = e.toString();
        final lowerDetail = detail.toLowerCase();
        return {
          'user': Map<String, dynamic>.from(account),
          'role': 'viewer',
          'inventoryError': e is AccessDenied ? detail : '',
          'inventoryDenied':
              e is AccessDenied ||
              lowerDetail.contains('403') ||
              lowerDetail.contains('forbidden') ||
              lowerDetail.contains('accès') ||
              lowerDetail.contains('permission'),
        };
      }
    } on AccessDenied {
      return null;
    }
  }

  Future<void> _logout() async {
    await disableActivityJob();
    await PushNotifications.unbind(api);
    await api.logout();
    if (mounted) {
      setState(() {
        signedIn = false;
        identity = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    scaffoldMessengerKey: PushNotifications.messengerKey,
    title: clientBuild ? 'Semel Client' : 'Semel Stock',
    locale: Locale(localeCode),
    supportedLocales: AppStrings.supportedLocales,
    localizationsDelegates: const [
      AppStringsDelegate(),
      ...GlobalMaterialLocalizations.delegates,
    ],
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: _canvas,
      colorScheme: ColorScheme.fromSeed(
        seedColor: _blue,
        primary: _blue,
        surface: Colors.white,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: _canvas,
        foregroundColor: _ink,
        elevation: 0,
        centerTitle: false,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 14,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: Color(0xFFE4EAF2)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: Color(0xFFE4EAF2)),
        ),
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: Color(0xFFE8EDF4)),
        ),
      ),
    ),
    home: loading
        ? const _Splash()
        : restoreError != null
        ? WarehouseAccessNotice(
            identity: const {},
            error: '',
            messageKey: restoreError,
            onRetry: _retrySession,
          )
        : signedIn && !clientBuild && identity?['inventoryError'] != null
        ? WarehouseAccessNotice(
            identity: identity ?? const {},
            error: identity?['inventoryError'].toString() ?? '',
            onRetry: _retrySession,
            onLogout: _logout,
          )
        : signedIn
        ? clientBuild
              ? ClientHome(
                  api: api,
                  user: Map<String, dynamic>.from(
                    identity?['user'] as Map? ?? {},
                  ),
                  onLogout: _logout,
                )
              : StockHome(
                  api: api,
                  identity: identity ?? {},
                  role: role,
                  onLogout: _logout,
                  localeCode: localeCode,
                  onLocaleChanged: _setLocale,
                )
        : LoginScreen(
            onLogin: _login,
            localeCode: localeCode,
            onLocaleChanged: _setLocale,
            api: api,
            onSignedUp: _afterSignUp,
          ),
  );
}

class WarehouseAccessNotice extends StatelessWidget {
  const WarehouseAccessNotice({
    super.key,
    required this.identity,
    required this.error,
    this.onLogout,
    this.onRetry,
    this.messageKey,
  });

  final Map<String, dynamic> identity;
  final String error;
  final Future<void> Function()? onLogout;
  final Future<void> Function()? onRetry;
  final String? messageKey;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final user = identity['user'] as Map?;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        messageKey != null
                            ? Icons.lock_outline
                            : Icons.inventory_2_outlined,
                        color: _blue,
                        size: 46,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        s[messageKey ?? (identity['inventoryDenied'] == true
                            ? 'warehouseAccessNeeded'
                            : 'serverUnavailable')],
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: _ink,
                          fontWeight: FontWeight.w700,
                          height: 1.4,
                        ),
                      ),
                      if (user?['email'] != null) ...[
                        const SizedBox(height: 8),
                        Text(
                          user!['email'].toString(),
                          style: const TextStyle(color: _muted),
                        ),
                      ],
                      if (error.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        Text(
                          error,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: _muted, fontSize: 11),
                        ),
                      ],
                      const SizedBox(height: 14),
                      Text(
                        '$_appVersion · ${s['buildNumber']} $_appBuildNumber',
                        style: const TextStyle(color: _muted, fontSize: 11),
                      ),
                      const SizedBox(height: 18),
                      if (onRetry != null)
                        FilledButton.icon(
                          onPressed: onRetry,
                          icon: const Icon(Icons.refresh),
                          label: Text(s['retrySession']),
                        ),
                      if (onLogout != null) ...[
                        const SizedBox(height: 8),
                        OutlinedButton.icon(
                          onPressed: onLogout,
                          icon: const Icon(Icons.logout),
                          label: Text(s['logout']),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Splash extends StatelessWidget {
  const _Splash();
  @override
  Widget build(BuildContext context) =>
      const Scaffold(body: Center(child: CircularProgressIndicator()));
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.onLogin,
    required this.localeCode,
    required this.onLocaleChanged,
    this.api,
    this.onSignedUp,
  });
  final Future<void> Function(String, String) onLogin;
  final String localeCode;
  final Future<void> Function(String) onLocaleChanged;
  final StockApi? api;
  final Future<void> Function()? onSignedUp;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool busy = false;
  bool obscure = true;
  String? error;

  Future<void> submit() async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.onLogin(email.text, password.text);
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final languages = {
      'fr': s['french'],
      'en': s['english'],
      'tr': s['turkish'],
      'uk': 'Українська',
    };
    return Scaffold(
      body: Stack(
        children: [
          Positioned(
            top: -120,
            right: -100,
            child: Container(
              width: 290,
              height: 290,
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                color: Color(0xFFE4F0FC),
              ),
            ),
          ),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(22),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 460),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Align(
                        alignment: Alignment.centerRight,
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<String>(
                            value: widget.localeCode,
                            icon: const Icon(Icons.language_rounded),
                            borderRadius: BorderRadius.circular(14),
                            items: languages.entries
                                .map(
                                  (e) => DropdownMenuItem(
                                    value: e.key,
                                    child: Text(e.value),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) {
                              if (v != null) widget.onLocaleChanged(v);
                            },
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(24),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [_navy, Color(0xFF294D85)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(28),
                          boxShadow: const [
                            BoxShadow(
                              color: Color(0x20213D6B),
                              blurRadius: 32,
                              offset: Offset(0, 16),
                            ),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              width: 72,
                              height: 72,
                              padding: const EdgeInsets.all(9),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(21),
                              ),
                              child: Image.asset(
                                'assets/brand/mark.png',
                                fit: BoxFit.contain,
                              ),
                            ),
                            const SizedBox(height: 25),
                            Text(
                              clientBuild ? s['clientPortal'] : s['brandEyebrow'],
                              style: const TextStyle(
                                color: Color(0xFFB8DDFB),
                                letterSpacing: 1.5,
                                fontWeight: FontWeight.w800,
                                fontSize: 10,
                              ),
                            ),
                            const SizedBox(height: 9),
                            Text(
                              clientBuild ? 'Semel Client' : s['loginTitle'],
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w800,
                                fontSize: 29,
                                height: 1.12,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              clientBuild ? s['clientLogin'] : s['loginDescription'],
                              style: const TextStyle(
                                color: Color(0xFFD8E3F2),
                                height: 1.5,
                              ),
                            ),
                            const SizedBox(height: 15),
                            Row(
                              children: [
                                const Icon(
                                  Icons.verified_user_outlined,
                                  size: 16,
                                  color: Color(0xFF9CCBF4),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    'SEMEL SAVUNMA  ·  ${clientBuild ? s['clientPortal'].toUpperCase() : s['navStock'].toUpperCase()}',
                                    style: TextStyle(
                                      color: Colors.white.withValues(alpha: .82),
                                      fontSize: 10,
                                      letterSpacing: 1.05,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                s['signIn'],
                                style: const TextStyle(
                                  color: _ink,
                                  fontWeight: FontWeight.w800,
                                  fontSize: 19,
                                ),
                              ),
                              const SizedBox(height: 16),
                              TextField(
                                controller: email,
                                keyboardType: TextInputType.emailAddress,
                                autocorrect: false,
                                decoration: InputDecoration(
                                  labelText: s['email'],
                                  prefixIcon: const Icon(Icons.alternate_email),
                                ),
                              ),
                              const SizedBox(height: 12),
                              TextField(
                                controller: password,
                                obscureText: obscure,
                                onSubmitted: (_) => submit(),
                                decoration: InputDecoration(
                                  labelText: s['password'],
                                  prefixIcon: const Icon(Icons.lock_outline),
                                  suffixIcon: IconButton(
                                    onPressed: () =>
                                        setState(() => obscure = !obscure),
                                    icon: Icon(
                                      obscure
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                    ),
                                  ),
                                ),
                              ),
                              if (error != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 12),
                                  child: Text(
                                    error!,
                                    style: const TextStyle(color: Colors.red),
                                  ),
                                ),
                              const SizedBox(height: 18),
                              FilledButton(
                                onPressed: busy ? null : submit,
                                style: FilledButton.styleFrom(
                                  backgroundColor: _navy,
                                  minimumSize: const Size.fromHeight(54),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(15),
                                  ),
                                ),
                                child: busy
                                    ? const SizedBox(
                                        width: 20,
                                        height: 20,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.center,
                                        children: [
                                          Text(
                                            s['signIn'],
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                          const SizedBox(width: 9),
                                          const Icon(
                                            Icons.arrow_forward_rounded,
                                            size: 18,
                                          ),
                                        ],
                                      ),
                              ),
                              if (clientBuild && widget.api != null) ...[
                                const SizedBox(height: 14),
                                SocialSignInButtons(
                                  api: widget.api!,
                                  onSignedIn: () async {
                                    await widget.onSignedUp?.call();
                                  },
                                  onError: (message) =>
                                      setState(() => error = message),
                                ),
                                const SizedBox(height: 6),
                                TextButton(
                                  onPressed: () => Navigator.of(context).push(
                                    MaterialPageRoute(
                                      builder: (_) => SignUpScreen(
                                        api: widget.api!,
                                        onSignedUp: () async {
                                          Navigator.of(context).pop();
                                          await widget.onSignedUp?.call();
                                        },
                                        onBackToLogin: () =>
                                            Navigator.of(context).pop(),
                                      ),
                                    ),
                                  ),
                                  child: Text(
                                    '${s['noAccount']} ${s['signUp']}',
                                    style: const TextStyle(color: _blue),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      Center(
                        child: Column(
                          children: [
                            Text(
                              clientBuild
                                  ? "${s['clientPortal'].toUpperCase()}  •  SEMEL SAVUNMA"
                                  : s['loginFooter'],
                              style: const TextStyle(
                                letterSpacing: 1,
                                color: _muted,
                                fontSize: 9,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 5),
                            Text(
                              '$_appVersion · ${s['buildNumber']} $_appBuildNumber',
                              style: const TextStyle(
                                color: _muted,
                                fontSize: 10,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class StockHome extends StatefulWidget {
  const StockHome({
    super.key,
    required this.api,
    required this.identity,
    required this.role,
    required this.onLogout,
    required this.localeCode,
    required this.onLocaleChanged,
  });
  final StockApi api;
  final Map<String, dynamic> identity;
  final String role;
  final Future<void> Function() onLogout;
  final String localeCode;
  final Future<void> Function(String) onLocaleChanged;
  @override
  State<StockHome> createState() => _StockHomeState();
}

class _StockHomeState extends State<StockHome> with WidgetsBindingObserver {
  int tab = 0;
  int? queued;
  String? queueWarning;
  int queueRequest = 0;
  int revision = 0;
  final _connectivity = ConnectivityService();
  StreamSubscription<bool>? _connectivitySub;
  bool _online = true;
  bool _autoSyncing = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    refreshQueue();
    _startConnectivity();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _connectivitySub?.cancel();
    _connectivity.dispose();
    super.dispose();
  }

  /// P0.2/P0.3 : écoute le retour du réseau et relance la file toute seule.
  Future<void> _startConnectivity() async {
    await _connectivity.start();
    if (!mounted) return;
    setState(() => _online = _connectivity.isOnline);
    _connectivitySub = _connectivity.onChanged.listen((online) {
      if (!mounted) return;
      setState(() => _online = online);
      if (online) unawaited(_autoSync());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_autoSync());
    }
  }

  /// Synchronise la file sans intervention de l'utilisateur.
  ///
  /// Un mouvement refusé n'est jamais bloquant : il est laissé en tête de file
  /// et l'utilisateur est invité à le corriger (le bouton manuel reste là).
  Future<void> _autoSync() async {
    if (_autoSyncing || widget.role == 'viewer') return;
    _autoSyncing = true;
    try {
      final pending = await widget.api.pendingOperations();
      if (pending.isEmpty) return;
      await widget.api.syncOperations();
      if (mounted) {
        final rejected = await widget.api.rejectedCount();
        final s = AppStrings.of(context);
        _toast(
          context,
          rejected > 0
              ? s['queueRejectedCount'].replaceAll('{count}', '$rejected')
              : s['syncDone'],
        );
      }
    } catch (_) {
      // Hors-ligne ou serveur indisponible : on réessaiera au prochain retour.
    } finally {
      _autoSyncing = false;
      if (mounted) {
        await refreshQueue();
        setState(() => revision++);
      }
    }
  }

  Future<void> refreshQueue() async {
    final request = ++queueRequest;
    try {
      final n = (await widget.api.pendingOperations()).length;
      final legacy = await widget.api.hasLegacyOperations();
      if (!mounted || request != queueRequest) return;
      setState(() {
        queued = legacy && n == 0 ? null : n;
        queueWarning = legacy ? 'legacyQueue' : null;
      });
    } catch (_) {
      if (!mounted || request != queueRequest) return;
      setState(() {
        queued = null;
        queueWarning = 'queueUnavailable';
      });
    }
  }

  void openTab(int index) => setState(() => tab = index);

  Future<void> _handleScannedCode(String code) async {
    final s = AppStrings.of(context);
    final action = await showDialog<String>(
      context: context,
      builder: (context) => SimpleDialog(
        title: Text('${s['scanActionTitle']} · $code'),
        children: [
          SimpleDialogOption(
            onPressed: () => Navigator.pop(context, 'details'),
            child: ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.inventory_2_outlined),
              title: Text(s['scanActionDetails']),
            ),
          ),
          if (widget.role != 'viewer') ...[
            SimpleDialogOption(
              onPressed: () => Navigator.pop(context, 'receipt'),
              child: ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.north_east),
                title: Text(s['scanActionReceive']),
              ),
            ),
            SimpleDialogOption(
              onPressed: () => Navigator.pop(context, 'issue'),
              child: ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.south_west),
                title: Text(s['scanActionIssue']),
              ),
            ),
          ],
        ],
      ),
    );
    if (!mounted) return;
    if (action == null) {
      setState(() => revision++);
      return;
    }
    if (action == 'details') {
      openTab(2);
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => BalancesScreen(
            api: widget.api,
            role: widget.role,
            initialTerm: code,
          ),
        ),
      );
      return;
    }
    final saved = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => MovementScreen(
          api: widget.api,
          initialIdentifier: code,
          initialAction: action,
        ),
      ),
    );
    if (!mounted) return;
    if (saved == true) {
      openTab(0);
      await refreshQueue();
    } else {
      setState(() => revision++);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final pages = [
      Dashboard(
        api: widget.api,
        role: widget.role,
        isAdmin: (widget.identity['user'] as Map?)?['role'] == 'admin',
        queued: queued,
        queueWarning: queueWarning,
        onTab: openTab,
        onQueueChanged: refreshQueue,
      ),
      ScannerScreen(api: widget.api, onFound: _handleScannedCode),
      BalancesScreen(api: widget.api, role: widget.role),
      SettingsScreen(
        api: widget.api,
        role: widget.role,
        identity: widget.identity,
        onLogout: widget.onLogout,
        localeCode: widget.localeCode,
        onLocaleChanged: widget.onLocaleChanged,
      ),
    ];
    return Scaffold(
      body: Column(
        children: [
          if (!_online)
            Material(
              color: const Color(0xFFFFF4DA),
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 8,
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.cloud_off_outlined, size: 18),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          queued == null || queued == 0
                              ? s['offlineBanner']
                              : '${s['offlineBanner']} — ${s['pending']}: $queued',
                          style: const TextStyle(fontSize: 13),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          Expanded(
            child: KeyedSubtree(key: ValueKey(revision), child: pages[tab]),
          ),
        ],
      ),
      floatingActionButton: widget.role == 'viewer' || tab == 3
          ? null
          : FloatingActionButton.extended(
              onPressed: () async {
                final done = await Navigator.of(context).push<bool>(
                  MaterialPageRoute(
                    builder: (_) => MovementScreen(api: widget.api),
                  ),
                );
                if (mounted && done == true) {
                  refreshQueue();
                  setState(() => revision++);
                }
              },
              backgroundColor: _navy,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add),
              label: Text(s['movement']),
            ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: openTab,
        backgroundColor: Colors.white,
        destinations: [
          NavigationDestination(
            icon: Icon(Icons.grid_view_rounded),
            label: s['navHome'],
          ),
          NavigationDestination(
            icon: Icon(Icons.qr_code_scanner_rounded),
            label: s['navScan'],
          ),
          NavigationDestination(
            icon: Icon(Icons.inventory_2_outlined),
            label: s['navStock'],
          ),
          NavigationDestination(
            icon: Icon(Icons.tune_rounded),
            label: s['navSettings'],
          ),
        ],
      ),
    );
  }
}

class Dashboard extends StatefulWidget {
  const Dashboard({
    super.key,
    required this.api,
    required this.role,
    required this.isAdmin,
    required this.queued,
    this.queueWarning,
    required this.onTab,
    required this.onQueueChanged,
  });
  final StockApi api;
  final String role;
  final bool isAdmin;
  final int? queued;
  final String? queueWarning;
  final ValueChanged<int> onTab;
  final Future<void> Function() onQueueChanged;
  @override
  State<Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<Dashboard> {
  Map<String, dynamic>? summary;
  List<dynamic> movements = [];
  String? error;
  bool syncing = false;
  late final VoidCallback _pushListener;
  @override
  void initState() {
    super.initState();
    _pushListener = load;
    PushNotifications.latestMessage.addListener(_pushListener);
    load();
  }

  @override
  void dispose() {
    PushNotifications.latestMessage.removeListener(_pushListener);
    super.dispose();
  }

  Future<void> load() async {
    try {
      final values = await Future.wait([
        widget.api.call('inventory.summary'),
        widget.api.call('inventory.movements', input: {'limit': 6}),
      ]);
      if (mounted) {
        setState(() {
          summary = Map<String, dynamic>.from(values[0] as Map);
          movements = values[1] as List;
          error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  Future<void> sync() async {
    setState(() => syncing = true);
    try {
      await widget.api.syncOperations();
      if (mounted && widget.queueWarning == null) {
        final rejected = await widget.api.rejectedCount();
        final s = AppStrings.of(context);
        _toast(
          context,
          rejected > 0
              ? s['queueRejectedCount'].replaceAll('{count}', '$rejected')
              : s['syncDone'],
        );
      }
    } catch (error) {
      if (mounted) _toast(context, error.toString());
    } finally {
      if (mounted) {
        await widget.onQueueChanged();
        if (mounted) await load();
        if (mounted) setState(() => syncing = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: () async {
      await Future.wait([widget.onQueueChanged(), load()]);
    },
    child: CustomScrollView(
      slivers: [
        SliverAppBar(
          pinned: true,
          backgroundColor: _canvas,
          title: Row(
            children: [
              Image.asset('assets/brand/mark.png', width: 36, height: 36),
              const SizedBox(width: 11),
              const Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    'SEMEL STOCK',
                    style: TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 14,
                      letterSpacing: 1.2,
                    ),
                  ),
                ),
              ),
            ],
          ),
          actions: [
            ActivityButton(api: widget.api),
            if (widget.role != 'viewer')
              CatalogButton(api: widget.api, edit: true),
            IconButton(
              tooltip: AppStrings.of(context)['refresh'],
              onPressed: () async {
                await Future.wait([widget.onQueueChanged(), load()]);
              },
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 110),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              Container(
                padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [_navy, Color(0xFF244477)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      AppStrings.of(context)['dashboardEyebrow'],
                      style: TextStyle(
                        color: Color(0xFFB8DDFB),
                        letterSpacing: 1.2,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 9),
                    Text(
                      AppStrings.of(context)['dashboardTitle'],
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 27,
                        fontWeight: FontWeight.w800,
                        height: 1.15,
                      ),
                    ),
                    const SizedBox(height: 17),
                    Row(
                      children: [
                        Expanded(
                          child: _heroMetric(
                            AppStrings.of(context)['unitsInStock'],
                            _fmt(summary?['quantity']),
                          ),
                        ),
                        Container(width: 1, height: 38, color: Colors.white24),
                        Expanded(
                          child: _heroMetric(
                            AppStrings.of(context)['references'],
                            _fmt(summary?['references']),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              if (widget.isAdmin) ...[
                const SizedBox(height: 12),
                Card(
                  child: ListTile(
                    leading: const CircleAvatar(
                      backgroundColor: Color(0xFFEAF1FC),
                      child: Icon(Icons.request_quote_outlined, color: _navy),
                    ),
                    title: Text(
                      AppStrings.of(context)['commercial'],
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    subtitle: Text(AppStrings.of(context)['quotes']),
                    trailing: const Icon(
                      Icons.arrow_forward_ios_rounded,
                      size: 16,
                    ),
                    onTap: () => Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => AdminCommercialScreen(api: widget.api),
                      ),
                    ),
                  ),
                ),
              ],
              if (error != null) _errorCard(error!, load),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: _metric(
                      AppStrings.of(context)['serialNumbers'],
                      _fmt(summary?['serials']),
                      Icons.tag,
                      const Color(0xFF4A78D0),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _metric(
                      AppStrings.of(context)['trackedLots'],
                      _fmt(summary?['lots']),
                      Icons.layers_outlined,
                      const Color(0xFF1A9B83),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _metric(
                      AppStrings.of(context)['locations'],
                      _fmt(summary?['locations']),
                      Icons.location_on_outlined,
                      const Color(0xFFE09332),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _metric(
                      AppStrings.of(context)['pending'],
                      widget.queued?.toString() ?? '—',
                      Icons.cloud_upload_outlined,
                      widget.queued == 0 ? _blue : Colors.deepOrange,
                    ),
                  ),
                ],
              ),
              if (widget.queueWarning != null)
                Card(
                  color: const Color(0xFFFFF4DA),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(AppStrings.of(context)[widget.queueWarning!]),
                        TextButton.icon(
                          onPressed: syncing ? null : widget.onQueueChanged,
                          icon: const Icon(Icons.refresh),
                          label: Text(AppStrings.of(context)['refresh']),
                        ),
                      ],
                    ),
                  ),
                ),
              if ((widget.queued ?? 0) > 0 && widget.role != 'viewer')
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: OutlinedButton.icon(
                    onPressed: syncing ? null : sync,
                    icon: syncing
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.sync),
                    label: Text(AppStrings.of(context)['syncOperations']),
                  ),
                ),
              if ((widget.queued ?? 0) > 0)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: TextButton.icon(
                    onPressed: () async {
                      await Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => QueueScreen(
                            api: widget.api,
                            role: widget.role,
                          ),
                        ),
                      );
                      if (mounted) await widget.onQueueChanged();
                    },
                    icon: const Icon(Icons.list_alt_outlined),
                    label: Text(AppStrings.of(context)['queueOpen']),
                  ),
                ),
              const SizedBox(height: 24),
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                children: [
                  Text(
                    AppStrings.of(context)['lastMovements'],
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: _ink,
                    ),
                  ),
                  TextButton(
                    onPressed: () => widget.onTab(2),
                    child: Text(AppStrings.of(context)['allStock']),
                  ),
                ],
              ),
              if (movements.isEmpty && error == null)
                _Empty(
                  icon: Icons.swap_horiz,
                  text: AppStrings.of(context)['noMovements'],
                ),
              ...movements.map(
                (m) =>
                    _movementTile(context, Map<String, dynamic>.from(m as Map)),
              ),
            ]),
          ),
        ),
      ],
    ),
  );
}

Widget _heroMetric(String label, String value) => Padding(
  padding: const EdgeInsets.only(right: 8),
  child: Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        value,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 25,
          fontWeight: FontWeight.w800,
        ),
      ),
      const SizedBox(height: 2),
      Text(
        label,
        style: const TextStyle(
          color: Color(0xFFC3D2E8),
          fontSize: 9,
          letterSpacing: .8,
        ),
      ),
    ],
  ),
);
Widget _metric(String label, String value, IconData icon, Color color) => Card(
  child: Padding(
    padding: const EdgeInsets.all(15),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: color, size: 20),
        const SizedBox(height: 12),
        Text(
          value,
          style: const TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w800,
            color: _ink,
          ),
        ),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: _muted, fontSize: 11),
        ),
      ],
    ),
  ),
);

/// Écran « File d'attente » (P1.1 du plan hors-ligne).
///
/// Affiche chaque mouvement local avec son statut (`pending` ou `rejected`),
/// le message du serveur en cas de refus, et permet à l'opérateur de retirer
/// un mouvement refusé. Un élément refusé n'est jamais supprimé tout seul.
class QueueScreen extends StatefulWidget {
  const QueueScreen({super.key, required this.api, required this.role});
  final StockApi api;
  final String role;
  @override
  State<QueueScreen> createState() => _QueueScreenState();
}

class _QueueScreenState extends State<QueueScreen> {
  List<Map<String, dynamic>> rows = [];
  bool busy = true;
  bool syncing = false;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final pending = await widget.api.pendingOperations();
      if (!mounted) return;
      setState(() {
        rows = pending;
        error = null;
        busy = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        error = e.toString();
        busy = false;
      });
    }
  }

  Future<void> sync() async {
    if (syncing) return;
    setState(() => syncing = true);
    try {
      await widget.api.syncOperations();
    } catch (e) {
      if (mounted) _toast(context, e.toString());
    } finally {
      if (mounted) {
        setState(() => syncing = false);
        await load();
      }
    }
  }

  Future<void> discard(Map<String, dynamic> item) async {
    final s = AppStrings.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: Text(s['queueRejected']),
        content: Text(s['discardPrompt']),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(s['cancel']),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(s['discard']),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await widget.api.discardRejected(item['operationId'] as String);
    await load();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final rejected = rows.where((r) => r['status'] == 'rejected').length;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          s['queueTitle'],
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: [
          IconButton(
            onPressed: syncing ? null : sync,
            tooltip: s['syncOperations'],
            icon: syncing
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.sync),
          ),
        ],
      ),
      body: busy
          ? const Center(child: CircularProgressIndicator())
          : error != null
          ? _errorCard(error!, load)
          : rows.isEmpty
          ? _Empty(icon: Icons.cloud_done_outlined, text: s['queueEmpty'])
          : ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 30),
              itemCount: rows.length + (rejected > 0 ? 1 : 0),
              separatorBuilder: (_, _) => const SizedBox(height: 7),
              itemBuilder: (_, i) {
                if (rejected > 0 && i == 0) {
                  return Card(
                    color: const Color(0xFFFFF4DA),
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Text(
                        s['queueRejectedCount'].replaceAll(
                          '{count}',
                          '$rejected',
                        ),
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  );
                }
                final item = rows[rejected > 0 ? i - 1 : i];
                return _queueTile(context, item);
              },
            ),
    );
  }

  Widget _queueTile(BuildContext context, Map<String, dynamic> item) {
    final s = AppStrings.of(context);
    final isRejected = item['status'] == 'rejected';
    final action = _localizedActionLabels(s)[item['action']] ?? item['action'];
    final product = item['productCode'] ?? item['productId'] ?? '';
    final quantity = item['quantity'];
    final serverError = item['error']?.toString();
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              isRejected ? Icons.error_outline : Icons.schedule,
              color: isRejected ? Colors.deepOrange : _blue,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$action · $product · $quantity',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    isRejected ? s['queueRejected'] : s['queuePending'],
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: isRejected ? Colors.deepOrange : _muted,
                    ),
                  ),
                  if (isRejected) ...[
                    const SizedBox(height: 6),
                    Text(
                      s['queueRejectedHint'],
                      style: const TextStyle(fontSize: 12, color: _muted),
                    ),
                    if (serverError != null && serverError.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        '${s['queueServerError']}: $serverError',
                        style: const TextStyle(fontSize: 12, color: _ink),
                      ),
                    ],
                  ],
                ],
              ),
            ),
            if (isRejected && widget.role != 'viewer')
              IconButton(
                tooltip: s['discard'],
                onPressed: () => discard(item),
                icon: const Icon(Icons.delete_outline),
              ),
          ],
        ),
      ),
    );
  }
}

class BalancesScreen extends StatefulWidget {
  const BalancesScreen({
    super.key,
    required this.api,
    required this.role,
    this.initialTerm,
  });
  final StockApi api;
  final String role;
  final String? initialTerm;
  @override
  State<BalancesScreen> createState() => _BalancesScreenState();
}

class _BalancesScreenState extends State<BalancesScreen> {
  final search = TextEditingController();
  static const pageSize = 50;
  final rows = <Map<String, dynamic>>[];
  int request = 0, offset = 0;
  String appliedTerm = '';
  bool busy = true;
  bool hasMore = false, paging = false;
  String? error;
  @override
  void initState() {
    super.initState();
    search.text = widget.initialTerm ?? '';
    load();
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  Future<void> load({bool append = false}) async {
    if (append && (busy || paging || !hasMore)) return;
    final term = search.text.trim();
    final more = append && term == appliedTerm;
    final start = more ? offset : 0;
    final current = ++request;
    setState(() {
      busy = !more;
      paging = more;
      error = null;
    });
    try {
      final result = await widget.api.call(
        'inventory.balances',
        input: {'term': term, 'limit': pageSize, 'offset': start},
      ) as List;
      if (!mounted || current != request) return;
      final page = result.map((r) => Map<String, dynamic>.from(r as Map)).toList();
      if (!more) rows.clear();
      final known = rows.map((row) => row['id']).toSet();
      final before = rows.length;
      for (final row in page) {
        if (row['id'] == null || known.add(row['id'])) rows.add(row);
      }
      hasMore = page.length == pageSize && rows.length > before;
      offset = start + page.length;
      appliedTerm = term;
    } catch (e) {
      if (!mounted || current != request) return;
      if (!more) rows.clear();
      error = e.toString();
    }
    if (mounted && current == request) setState(() => busy = paging = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        AppStrings.of(context)['stockTitle'],
        style: TextStyle(fontWeight: FontWeight.w800),
      ),
      actions: [
        CatalogButton(api: widget.api, edit: widget.role != 'viewer'),
        IconButton(onPressed: load, icon: const Icon(Icons.refresh)),
      ],
    ),
    body: Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
          child: TextField(
            controller: search,
            textInputAction: TextInputAction.search,
            maxLength: 100,
            onSubmitted: (_) => load(),
            decoration: InputDecoration(
              counterText: '',
              hintText: AppStrings.of(context)['searchPlaceholder'],
              prefixIcon: const Icon(Icons.search),
              suffixIcon: IconButton(
                onPressed: load,
                icon: const Icon(Icons.arrow_forward),
              ),
            ),
          ),
        ),
        Expanded(
          child: busy
              ? const Center(child: CircularProgressIndicator())
              : error != null && rows.isEmpty
              ? _errorCard(error!, load)
              : rows.isEmpty
              ? SingleChildScrollView(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _Empty(
                          icon: Icons.inventory_2_outlined,
                          text: AppStrings.of(context)['noStock'],
                        ),
                        Text(
                          AppStrings.of(context)[appliedTerm.isEmpty ? 'noStockHelp' : 'stockNoMatch'],
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: _muted,
                            fontSize: 12,
                            height: 1.45,
                          ),
                        ),
                        const SizedBox(height: 14),
                        FilledButton.icon(
                          onPressed: widget.role == 'viewer'
                              ? null
                              : () async {
                                  final saved = await Navigator.of(context)
                                      .push<bool>(
                                        MaterialPageRoute(
                                          builder: (_) => MovementScreen(
                                            api: widget.api,
                                            initialAction: 'opening',
                                          ),
                                        ),
                                      );
                                  if (saved == true && mounted) load();
                                },
                          icon: const Icon(Icons.playlist_add_check_rounded),
                          label: Text(
                            AppStrings.of(context)['addOpeningStock'],
                          ),
                        ),
                        const SizedBox(height: 8),
                        OutlinedButton.icon(
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => Catalog(widget.api, false),
                            ),
                          ),
                          icon: const Icon(Icons.search),
                          label: Text(AppStrings.of(context)['browseCatalog']),
                        ),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: load,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                    physics: const AlwaysScrollableScrollPhysics(),
                    itemCount: rows.length + (hasMore ? 1 : 0),
                    separatorBuilder: (_, _) => const SizedBox(height: 7),
                    itemBuilder: (_, i) {
                      if (i < rows.length) return _balanceTile(context, rows[i], widget.api);
                      if (paging) return const Center(child: CircularProgressIndicator());
                      if (error != null) return _errorCard(error!, () => load(append: true));
                      return OutlinedButton.icon(
                        icon: const Icon(Icons.expand_more),
                        label: Text(AppStrings.of(context)['loadMoreStock']),
                        onPressed: () => load(append: true),
                      );
                    },
                  ),
                ),
        ),
      ],
    ),
  );
}

class MovementScreen extends StatefulWidget {
  const MovementScreen({
    super.key,
    required this.api,
    this.initialIdentifier,
    this.initialAction,
  });
  final StockApi api;
  final String? initialIdentifier;
  final String? initialAction;
  @override
  State<MovementScreen> createState() => _MovementScreenState();
}

class _MovementScreenState extends State<MovementScreen> {
  final qty = TextEditingController(text: '1');
  final lot = TextEditingController();
  final serials = TextEditingController();
  final note = TextEditingController();
  final reference = TextEditingController();
  String action = 'receipt';
  Map<String, dynamic>? product;
  List<dynamic> locations = [];
  String? from, to;
  bool busy = false;
  bool lotAvailable = true, serialAvailable = true, locationAvailable = true;
  bool useLot = false, useSerials = false, useLocation = false;
  String? scanLookupError;
  bool get adds => [
    'opening',
    'receipt',
    'production',
    'return',
    'adjustment_add',
  ].contains(action);
  @override
  void initState() {
    super.initState();
    if (widget.initialAction != null &&
        _localizedActionLabels(const AppStrings('fr'))
            .containsKey(widget.initialAction)) {
      action = widget.initialAction!;
    }
    if (widget.initialIdentifier != null) _resolveInitialProduct();
    widget.api
        .call('inventory.locations')
        .then((v) {
          if (mounted) setState(() => locations = v as List);
        })
        .catchError((_) {});
    widget.api
        .call('inventory.settings')
        .then((v) {
          final s = v as Map;
          if (mounted) {
            setState(() {
              lotAvailable = s['lotsEnabled'] == true;
              serialAvailable = s['serialsEnabled'] == true;
              locationAvailable = s['locationsEnabled'] == true;
            });
          }
        })
        .catchError((_) {});
  }

  Future<void> _resolveInitialProduct() async {
    final identifier = widget.initialIdentifier!.trim();
    try {
      // Cache d'abord : un code scanné se résout même en mode avion.
      final match = await widget.api.resolveProductCode(identifier);
      if (!mounted || product != null) return;
      if (match != null) {
        setState(() => product = match);
      } else {
        setState(() => scanLookupError = AppStrings.of(context)['scanNoMatch']);
      }
    } catch (e) {
      if (mounted) setState(() => scanLookupError = e.toString());
    }
  }

  Future<void> chooseProduct() async {
    final result = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => _ProductPicker(
        api: widget.api,
        initialTerm: widget.initialIdentifier,
      ),
    );
    if (mounted && result != null) {
      setState(() {
        product = result;
        scanLookupError = null;
      });
    }
  }

  Future<void> generateSerials() async {
    final n = max(1, min(100, int.tryParse(qty.text) ?? 1));
    final prefix = product?['stockCode']?.toString().isNotEmpty == true
        ? product!['stockCode'].toString()
        : product?['code']?.toString() ?? 'SEM';
    final codes = List.generate(
      n,
      (i) =>
          '$prefix-${DateTime.now().year.toString().substring(2)}-${_uuid.v4().split('-').first.toUpperCase()}',
    );
    setState(() => serials.text = codes.join('\n'));
  }

  @override
  void dispose() {
    for (final controller in [qty, lot, serials, note, reference]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> save() async {
    if (busy) return;
    if (action == 'transfer' && (!useLocation || from == to)) {
      _toast(context, AppStrings.of(context)['transferError']);
      return;
    }
    if (product == null) {
      _toast(context, AppStrings.of(context)['errorProduct']);
      return;
    }
    final amount = int.tryParse(qty.text);
    if (amount == null || amount < 1 || amount > 100000) {
      _toast(context, AppStrings.of(context)['errorQuantity']);
      return;
    }
    final codes = useSerials
        ? serials.text
              .split(RegExp(r'[\s,;]+'))
              .map((s) => s.trim())
              .where((s) => s.isNotEmpty)
              .toList()
        : <String>[];
    if (useSerials && (codes.length != amount || codes.length > 500 || codes.toSet().length != amount)) {
      _toast(context, AppStrings.of(context)['errorSerialCount']);
      return;
    }
    final payload = <String, dynamic>{
      'operationId': _uuid.v4(),
      'productId': product!['id'],
      'action': action,
      'quantity': amount,
      'lotCode': !useLot || lot.text.trim().isEmpty ? null : lot.text.trim(),
      'serialCodes': codes,
      'fromLocationId': !useLocation || adds ? null : from,
      'toLocationId': !useLocation || (!adds && action != 'transfer') ? null : to,
      'reference': reference.text.trim().isEmpty ? null : reference.text.trim(),
      'note': note.text.trim().isEmpty ? null : note.text.trim(),
    };
    setState(() => busy = true);
    try {
      final count = await widget.api.recordMovement({
        ...payload,
        'productCode': product!['code'],
      });
      if (mounted) {
        final s = AppStrings.of(context);
        _toast(context, count > 0 ? s['queuedCount'].replaceAll('{count}', '$count') : s['movementSaved']);
        Navigator.pop(context, true);
      }
    } catch (error) {
      if (mounted) _toast(context, error.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        AppStrings.of(context)['operationTitle'],
        style: TextStyle(fontWeight: FontWeight.w800),
      ),
    ),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 30),
      children: [
        _SectionTitle(AppStrings.of(context)['operation']),
        DropdownButtonFormField<String>(
          initialValue: action,
          isExpanded: true,
          items: _localizedActionLabels(AppStrings.of(context)).entries
              .map((e) => DropdownMenuItem(value: e.key, child: Text(e.value, maxLines: 1, overflow: TextOverflow.ellipsis)))
              .toList(),
          onChanged: (v) => setState(() {
            action = v ?? action;
            if (action == 'transfer') useLocation = true;
            from = to = null;
          }),
          decoration: const InputDecoration(prefixIcon: Icon(Icons.swap_horiz)),
        ),
        _SectionTitle(AppStrings.of(context)['product']),
        InkWell(
          onTap: chooseProduct,
          child: Container(
            padding: const EdgeInsets.all(15),
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border.all(color: const Color(0xFFE4EAF2)),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.precision_manufacturing_outlined,
                  color: _blue,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    product == null
                        ? AppStrings.of(context)['chooseProduct']
                        : '${product!['code']} · ${_productName(product!, Localizations.localeOf(context).languageCode)}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
        ),
        if (scanLookupError != null)
          Padding(
            padding: const EdgeInsets.only(top: 7),
            child: Text(
              scanLookupError!,
              style: const TextStyle(color: Colors.deepOrange),
            ),
          ),
        _SectionTitle(AppStrings.of(context)['quantity']),
        TextField(
          controller: qty,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(
            labelText: AppStrings.of(context)['pieces'],
            prefixIcon: Icon(Icons.numbers),
          ),
        ),
        if (lotAvailable || serialAvailable)
          _SectionTitle(AppStrings.of(context)['traceOptional']),
        if (lotAvailable)
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(AppStrings.of(context)['trackLot']),
            subtitle: Text(AppStrings.of(context)['thisOperationOnly']),
            value: useLot,
            onChanged: (v) => setState(() => useLot = v),
          ),
        if (useLot)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: TextField(
              controller: lot,
              decoration: InputDecoration(
                labelText: AppStrings.of(context)['lotNumber'],
                prefixIcon: Icon(Icons.layers_outlined),
              ),
            ),
          ),
        if (serialAvailable)
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(AppStrings.of(context)['identifyEach']),
            subtitle: Text(AppStrings.of(context)['serialPerPiece']),
            value: useSerials,
            onChanged: (v) => setState(() => useSerials = v),
          ),
        if (useSerials)
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: TextField(
              controller: serials,
              minLines: 1,
              maxLines: 5,
              decoration: InputDecoration(
                labelText: AppStrings.of(context)['serialsPerLine'],
                prefixIcon: const Icon(Icons.tag),
                helperText: AppStrings.of(context)['serialHelp'],
                suffixIcon: IconButton(
                  tooltip: AppStrings.of(context)['generateSerials'],
                  onPressed: generateSerials,
                  icon: const Icon(Icons.auto_awesome),
                ),
              ),
            ),
          ),
        if (locationAvailable && locations.isNotEmpty) ...[
          _SectionTitle(AppStrings.of(context)['placeOptional']),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(AppStrings.of(context)['enterLocation']),
            subtitle: Text(AppStrings.of(context)['thisOperationOnly']),
            value: useLocation,
            onChanged: action == 'transfer' ? null : (v) => setState(() => useLocation = v),
          ),
          if (useLocation) ...[
            if (!adds)
              _locationDropdown(
                AppStrings.of(context)['sourceLocation'],
                from,
                (v) => setState(() => from = v),
              ),
            if (adds || action == 'transfer')
              _locationDropdown(
                AppStrings.of(context)['destinationLocation'],
                to,
                (v) => setState(() => to = v),
              ),
          ],
        ],
        _SectionTitle(AppStrings.of(context)['documentComment']),
        TextField(
          controller: reference,
          decoration: InputDecoration(
            labelText: AppStrings.of(context)['referenceDoc'],
            prefixIcon: Icon(Icons.description_outlined),
          ),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: note,
          maxLines: 2,
          decoration: InputDecoration(
            labelText: AppStrings.of(context)['internalNote'],
            prefixIcon: Icon(Icons.notes),
          ),
        ),
        const SizedBox(height: 22),
        FilledButton.icon(
          onPressed: busy ? null : save,
          style: FilledButton.styleFrom(
            backgroundColor: _navy,
            minimumSize: const Size.fromHeight(54),
          ),
          icon: busy
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : const Icon(Icons.check_circle_outline),
          label: Text(AppStrings.of(context)['saveMovement']),
        ),
      ],
    ),
  );
  Widget _locationDropdown(
    String label,
    String? value,
    ValueChanged<String?> changed,
  ) {
    final items = <DropdownMenuItem<String?>>[
      DropdownMenuItem<String?>(
        value: null,
        child: Text(AppStrings.of(context)['notSpecified']),
      ),
      ...locations.map(
        (l) => DropdownMenuItem<String?>(
          value: l['id'].toString(),
          child: Text('${l['code']} · ${l['name']}'),
        ),
      ),
    ];
    return DropdownButtonFormField<String?>(
      key: ValueKey((action, label)),
      isExpanded: true,
      initialValue: value,
      items: items,
      onChanged: changed,
      decoration: InputDecoration(
        labelText: label,
        prefixIcon: const Icon(Icons.place_outlined),
      ),
    );
  }
}

class _ProductPicker extends StatefulWidget {
  const _ProductPicker({required this.api, this.initialTerm});
  final StockApi api;
  final String? initialTerm;
  @override
  State<_ProductPicker> createState() => _ProductPickerState();
}

class _ProductPickerState extends State<_ProductPicker> {
  late final term = TextEditingController(text: widget.initialTerm ?? '');
  List<dynamic> products = [];
  bool busy = false;
  String? error;
  Future<void> search() async {
    setState(() => busy = true);
    try {
      // Cache d'abord, réseau ensuite : la recherche fonctionne hors-ligne.
      products = await widget.api.searchProducts(term.text, limit: 50);
      error = null;
    } catch (e) {
      error = e.toString();
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  void initState() {
    super.initState();
    search();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(AppStrings.of(context)['chooseProductTitle']),
    content: SizedBox(
      width: 480,
      height: 470,
      child: Column(
        children: [
          TextField(
            controller: term,
            onSubmitted: (_) => search(),
            decoration: InputDecoration(
              hintText: AppStrings.of(context)['searchProducts'],
              prefixIcon: const Icon(Icons.search),
              suffixIcon: IconButton(
                onPressed: search,
                icon: const Icon(Icons.arrow_forward),
              ),
            ),
          ),
          const SizedBox(height: 10),
          if (error != null)
            Text(error!, style: const TextStyle(color: Colors.deepOrange)),
          Expanded(
            child: busy
                ? const Center(child: CircularProgressIndicator())
                : products.isEmpty
                ? Center(
                    child: Text(
                      widget.initialTerm != null
                          ? AppStrings.of(context)['scanNoMatch']
                          : AppStrings.of(context)['noProducts'],
                      textAlign: TextAlign.center,
                    ),
                  )
                : ListView.builder(
                    itemCount: products.length,
                    itemBuilder: (_, index) {
                      final p = Map<String, dynamic>.from(
                        products[index] as Map,
                      );
                      return ListTile(
                        dense: true,
                        title: Text(
                          '${p['code'] ?? ''} · ${_productName(p, Localizations.localeOf(context).languageCode)}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: Text(
                          '${p['barcode'] ?? p['stockCode'] ?? p['nsn'] ?? p['partNumber'] ?? ''}',
                          maxLines: 2,
                        ),
                        onTap: () => Navigator.pop(context, p),
                      );
                    },
                  ),
          ),
        ],
      ),
    ),
    actions: [
      if (widget.initialTerm != null && widget.initialTerm!.isNotEmpty)
        TextButton.icon(
          onPressed: () async {
            await Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => Catalog(
                  widget.api,
                  true,
                  initialBarcode: widget.initialTerm,
                ),
              ),
            );
            if (mounted) search();
          },
          icon: const Icon(Icons.add_box_outlined),
          label: Text(AppStrings.of(context)['addProduct']),
        ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: Text(AppStrings.of(context)['close']),
      ),
    ],
  );

  @override
  void dispose() {
    term.dispose();
    super.dispose();
  }
}

class ScannerScreen extends StatefulWidget {
  const ScannerScreen({super.key, required this.api, required this.onFound});
  final StockApi api;
  final ValueChanged<String> onFound;
  @override
  State<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends State<ScannerScreen> {
  bool handled = false;
  late MobileScannerController controller;
  List<BarcodeFormat> formats = [BarcodeFormat.qrCode];
  @override
  void initState() {
    super.initState();
    controller = MobileScannerController(
      detectionSpeed: DetectionSpeed.noDuplicates,
      formats: formats,
    );
    widget.api
        .call('inventory.settings')
        .then((v) {
          final enabled = (v as Map)['enabledCodeTypes'];
          if (enabled is List) {
            final parsed = <BarcodeFormat>[
              if (enabled.contains('qrCode')) BarcodeFormat.qrCode,
              if (enabled.contains('dataMatrix')) BarcodeFormat.dataMatrix,
              if (enabled.contains('code128')) BarcodeFormat.code128,
            ];
            if (mounted && parsed.isNotEmpty) {
              final previous = controller;
              setState(() {
                formats = parsed;
                controller = MobileScannerController(
                  detectionSpeed: DetectionSpeed.noDuplicates,
                  formats: parsed,
                );
              });
              previous.dispose();
            }
          }
        })
        .catchError((_) {});
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        AppStrings.of(context)['scannerTitle'],
        style: TextStyle(fontWeight: FontWeight.w800),
      ),
    ),
    body: Column(
      children: [
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: Container(
              margin: const EdgeInsets.fromLTRB(16, 2, 16, 10),
              color: _navy,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  MobileScanner(
                    key: ObjectKey(controller),
                    controller: controller,
                    onDetect: (capture) {
                      if (handled) return;
                      final value = capture.barcodes.firstOrNull?.rawValue;
                      if (value != null && value.isNotEmpty) {
                        handled = true;
                        HapticFeedback.selectionClick();
                        widget.onFound(value);
                      }
                    },
                  ),
                  IgnorePointer(
                    child: Container(
                      width: 250,
                      height: 170,
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.white, width: 2),
                        borderRadius: BorderRadius.circular(20),
                      ),
                    ),
                  ),
                  const Positioned(
                    left: 18,
                    right: 18,
                    bottom: 22,
                    child: Text(
                      'QR  •  DataMatrix  •  Code 128',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(22, 12, 22, 30),
          child: Text(
            AppStrings.of(context)['scannerHint'],
            textAlign: TextAlign.center,
            style: TextStyle(color: _muted, height: 1.4),
          ),
        ),
      ],
    ),
  );
}

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({
    super.key,
    required this.api,
    required this.role,
    required this.identity,
    required this.onLogout,
    required this.localeCode,
    required this.onLocaleChanged,
  });
  final StockApi api;
  final String role;
  final Map<String, dynamic> identity;
  final Future<void> Function() onLogout;
  final String localeCode;
  final Future<void> Function(String) onLocaleChanged;
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool lots = true, serials = true, locations = true, busy = true;
  Set<String> types = {'qrCode'};
  Map<String, dynamic> settings = {};
  DateTime? catalogSyncedAt;
  bool catalogSyncing = false;
  bool get manager => widget.role == 'manager';
  @override
  void initState() {
    super.initState();
    load();
    loadCatalogFreshness();
  }

  /// P1.2 : date de la dernière synchronisation complète du catalogue local.
  Future<void> loadCatalogFreshness() async {
    final cache = widget.api.catalogCache;
    if (cache == null) return;
    try {
      final at = await cache.lastSync();
      if (mounted) setState(() => catalogSyncedAt = at);
    } catch (_) {
      // Cache indisponible : on n'affiche rien de plus.
    }
  }

  Future<void> syncCatalog() async {
    if (catalogSyncing) return;
    setState(() => catalogSyncing = true);
    try {
      final written = await widget.api.syncCatalog();
      await loadCatalogFreshness();
      if (mounted) {
        _toast(
          context,
          written > 0
              ? AppStrings.of(context)['catalogSynced']
              : AppStrings.of(context)['catalogNeverSynced'],
        );
      }
    } catch (_) {
      if (mounted) _toast(context, AppStrings.of(context)['catalogNeverSynced']);
    } finally {
      if (mounted) setState(() => catalogSyncing = false);
    }
  }

  String _catalogFreshnessLabel(AppStrings s) {
    final at = catalogSyncedAt;
    if (at == null) return s['catalogNeverSynced'];
    final minutes = DateTime.now().difference(at).inMinutes;
    return s['catalogFreshness'].replaceAll('{minutes}', '${minutes < 0 ? 0 : minutes}');
  }

  Future<void> load() async {
    try {
      settings = Map<String, dynamic>.from(
        await widget.api.call('inventory.settings') as Map,
      );
      lots = settings['lotsEnabled'] == true;
      serials = settings['serialsEnabled'] == true;
      locations = settings['locationsEnabled'] == true;
      types = Set<String>.from(settings['enabledCodeTypes'] ?? ['qrCode']);
    } catch (_) {}
    if (mounted) setState(() => busy = false);
  }

  Future<void> save() async {
    setState(() => busy = true);
    try {
      await widget.api.call(
        'inventory.saveSettings',
        mutation: true,
        input: {
          'lotsEnabled': lots,
          'serialsEnabled': serials,
          'locationsEnabled': locations,
          'enabledCodeTypes': types.toList(),
        },
      );
      if (!mounted) return;
      _toast(context, AppStrings.of(context)['settingsSaved']);
    } catch (e) {
      if (mounted) _toast(context, e.toString());
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        AppStrings.of(context)['settingsTitle'],
        style: TextStyle(fontWeight: FontWeight.w800),
      ),
    ),
    body: busy
        ? const Center(child: CircularProgressIndicator())
        : ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 30),
            children: [
              Card(
                child: ListTile(
                  leading: const CircleAvatar(
                    backgroundColor: Color(0xFFE8F2FF),
                    child: Icon(Icons.translate_rounded, color: _blue),
                  ),
                  title: Text(
                    AppStrings.of(context)['language'],
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  trailing: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: widget.localeCode,
                      items: [
                        DropdownMenuItem(
                          value: 'fr',
                          child: Text(AppStrings.of(context)['french']),
                        ),
                        DropdownMenuItem(
                          value: 'en',
                          child: Text(AppStrings.of(context)['english']),
                        ),
                        DropdownMenuItem(
                          value: 'tr',
                          child: Text(AppStrings.of(context)['turkish']),
                        ),
                        const DropdownMenuItem(
                          value: 'uk',
                          child: Text('Українська'),
                        ),
                      ],
                      onChanged: (v) {
                        if (v != null) widget.onLocaleChanged(v);
                      },
                    ),
                  ),
                ),
              ),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      CircleAvatar(
                        backgroundColor: const Color(0xFFE8F2FF),
                        child: const Icon(Icons.person_outline, color: _blue),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              widget.identity['user']?['name']?.toString() ??
                                  widget.identity['name']?.toString() ??
                                  'Compte magasin',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              "${widget.identity['user']?['email'] ?? widget.identity['email'] ?? ''} • ${AppStrings.of(context)[widget.role == 'manager'
                                  ? 'manager'
                                  : widget.role == 'operator'
                                  ? 'operator'
                                  : 'readOnly']}",
                              style: const TextStyle(
                                fontSize: 12,
                                color: _muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: widget.onLogout,
                        icon: const Icon(Icons.logout, color: _muted),
                      ),
                    ],
                  ),
                ),
              ),
              _SectionTitle(AppStrings.of(context)['traceSettings']),
              Text(
                AppStrings.of(context)['traceExplanation'],
                style: TextStyle(color: _muted, height: 1.4),
              ),
              Card(
                child: Column(
                  children: [
                    _switch(
                      AppStrings.of(context)['lotSettings'],
                      AppStrings.of(context)['lotDetail'],
                      lots,
                      manager ? (v) => setState(() => lots = v) : null,
                    ),
                    const Divider(height: 1),
                    _switch(
                      AppStrings.of(context)['serialSettings'],
                      AppStrings.of(context)['serialDetail'],
                      serials,
                      manager ? (v) => setState(() => serials = v) : null,
                    ),
                    const Divider(height: 1),
                    _switch(
                      AppStrings.of(context)['locationSettings'],
                      AppStrings.of(context)['locationDetail'],
                      locations,
                      manager ? (v) => setState(() => locations = v) : null,
                    ),
                  ],
                ),
              ),
              _SectionTitle(AppStrings.of(context)['barcodeFormats']),
              Card(
                child: Column(
                  children: [
                    _check(
                      AppStrings.of(context)['qr'],
                      types.contains('qrCode'),
                      manager
                          ? (v) {
                              if (types.length > 1 || v == true) {
                                setState(
                                  () => v == true
                                      ? types.add('qrCode')
                                      : types.remove('qrCode'),
                                );
                              }
                            }
                          : null,
                    ),
                    const Divider(height: 1),
                    _check(
                      AppStrings.of(context)['dataMatrix'],
                      types.contains('dataMatrix'),
                      manager
                          ? (v) {
                              if (types.length > 1 || v == true) {
                                setState(
                                  () => v == true
                                      ? types.add('dataMatrix')
                                      : types.remove('dataMatrix'),
                                );
                              }
                            }
                          : null,
                    ),
                    const Divider(height: 1),
                    _check(
                      AppStrings.of(context)['code128'],
                      types.contains('code128'),
                      manager
                          ? (v) {
                              if (types.length > 1 || v == true) {
                                setState(
                                  () => v == true
                                      ? types.add('code128')
                                      : types.remove('code128'),
                                );
                              }
                            }
                          : null,
                    ),
                  ],
                ),
              ),
              if (manager)
                FilledButton.icon(
                  onPressed: save,
                  icon: const Icon(Icons.save_outlined),
                  label: Text(AppStrings.of(context)['saveSettings']),
                ),
              _SectionTitle(AppStrings.of(context)['administration']),
              if (manager) ...[
                OutlinedButton.icon(
                  onPressed: () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => LocationManager(api: widget.api),
                    ),
                  ),
                  icon: const Icon(Icons.place_outlined),
                  label: Text(AppStrings.of(context)['manageLocations']),
                ),
                OutlinedButton.icon(
                  onPressed: () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => AccessManager(api: widget.api),
                    ),
                  ),
                  icon: const Icon(Icons.manage_accounts_outlined),
                  label: Text(AppStrings.of(context)['manageAccess']),
                ),
              ] else
                Text(
                  AppStrings.of(context)['settingsManaged'],
                  style: TextStyle(color: _muted),
                ),
              const SizedBox(height: 20),
              Card(
                child: ListTile(
                  dense: true,
                  leading: const Icon(
                    Icons.info_outline_rounded,
                    color: _muted,
                  ),
                  title: Text(AppStrings.of(context)['appVersion']),
                  subtitle: Text(
                    '$_appVersion · ${AppStrings.of(context)['buildNumber']} $_appBuildNumber',
                  ),
                ),
              ),
              const Card(child: AppUpdateCheck()),
              if (widget.api.catalogCache != null)
                Card(
                  child: ListTile(
                    dense: true,
                    leading: const Icon(
                      Icons.offline_pin_outlined,
                      color: _muted,
                    ),
                    title: Text(_catalogFreshnessLabel(AppStrings.of(context))),
                    trailing: catalogSyncing
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : IconButton(
                            tooltip: AppStrings.of(context)['catalogSyncNow'],
                            onPressed: syncCatalog,
                            icon: const Icon(Icons.sync),
                          ),
                  ),
                ),
              const SizedBox(height: 26),
              Center(
                child: Text(
                  AppStrings.of(context)['footerBrand'],
                  style: TextStyle(
                    fontSize: 10,
                    letterSpacing: 1.2,
                    color: _muted,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
  );
  Widget _switch(
    String title,
    String detail,
    bool value,
    ValueChanged<bool>? onChanged,
  ) => SwitchListTile(
    value: value,
    onChanged: onChanged,
    title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
    subtitle: Text(detail, style: const TextStyle(fontSize: 11)),
  );
  Widget _check(String title, bool value, ValueChanged<bool?>? onChanged) =>
      CheckboxListTile(
        value: value,
        onChanged: onChanged,
        title: Text(title),
        controlAffinity: ListTileControlAffinity.leading,
      );
}

class LocationManager extends StatefulWidget {
  const LocationManager({super.key, required this.api});
  final StockApi api;
  @override
  State<LocationManager> createState() => _LocationManagerState();
}

class _LocationManagerState extends State<LocationManager> {
  List<dynamic> rows = [];
  bool busy = true;
  Future<void> load() async {
    try {
      rows = await widget.api.call('inventory.locations') as List;
    } catch (_) {}
    if (mounted) setState(() => busy = false);
  }

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> add() async {
    final code = TextEditingController(), name = TextEditingController();
    final result = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(AppStrings.of(context)['locationTitle']),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: code,
              textCapitalization: TextCapitalization.characters,
              decoration: InputDecoration(
                labelText: AppStrings.of(context)['locationCode'],
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: name,
              decoration: InputDecoration(
                labelText: AppStrings.of(context)['locationName'],
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(AppStrings.of(context)['cancel']),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(AppStrings.of(context)['add']),
          ),
        ],
      ),
    );
    if (result != true) return;
    try {
      await widget.api.call(
        'inventory.createLocation',
        mutation: true,
        input: {'code': code.text, 'name': name.text},
      );
      await load();
    } catch (e) {
      if (mounted) _toast(context, e.toString());
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(AppStrings.of(context)['locationsTitle'])),
    floatingActionButton: FloatingActionButton(
      onPressed: add,
      child: const Icon(Icons.add_location_alt_outlined),
    ),
    body: busy
        ? const Center(child: CircularProgressIndicator())
        : ListView.builder(
            itemCount: rows.length,
            itemBuilder: (_, i) {
              final l = Map<String, dynamic>.from(rows[i] as Map);
              return Card(
                margin: const EdgeInsets.fromLTRB(16, 5, 16, 5),
                child: ListTile(
                  leading: const Icon(Icons.place_outlined, color: _blue),
                  title: Text(l['code']?.toString() ?? ''),
                  subtitle: Text(l['name']?.toString() ?? ''),
                ),
              );
            },
          ),
  );
}

class AccessManager extends StatefulWidget {
  const AccessManager({super.key, required this.api});
  final StockApi api;
  @override
  State<AccessManager> createState() => _AccessManagerState();
}

class _AccessManagerState extends State<AccessManager> {
  List<dynamic> rows = [];
  bool busy = true;
  Future<void> load() async {
    try {
      rows = await widget.api.call('inventory.access') as List;
    } catch (_) {}
    if (mounted) setState(() => busy = false);
  }

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> add() async {
    final email = TextEditingController();
    String role = 'operator';
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, dialogSet) => AlertDialog(
          title: Text(AppStrings.of(context)['grantAccess']),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: email,
                keyboardType: TextInputType.emailAddress,
                decoration: InputDecoration(
                  labelText: AppStrings.of(context)['existingAccount'],
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: role,
                items: [
                  DropdownMenuItem(
                    value: 'viewer',
                    child: Text(AppStrings.of(context)['roleViewer']),
                  ),
                  DropdownMenuItem(
                    value: 'operator',
                    child: Text(AppStrings.of(context)['operator']),
                  ),
                  DropdownMenuItem(
                    value: 'manager',
                    child: Text(AppStrings.of(context)['manager']),
                  ),
                ],
                onChanged: (v) => dialogSet(() => role = v ?? 'operator'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text(AppStrings.of(context)['cancel']),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(AppStrings.of(context)['authorize']),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.call(
        'inventory.grantAccess',
        mutation: true,
        input: {'email': email.text.trim(), 'role': role},
      );
      await load();
    } catch (e) {
      if (mounted) _toast(context, e.toString());
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(AppStrings.of(context)['accessTitle'])),
    floatingActionButton: FloatingActionButton(
      onPressed: add,
      child: const Icon(Icons.person_add_alt_1),
    ),
    body: busy
        ? const Center(child: CircularProgressIndicator())
        : ListView.builder(
            itemCount: rows.length,
            itemBuilder: (_, index) {
              final user = Map<String, dynamic>.from(rows[index] as Map);
              return Card(
                margin: const EdgeInsets.fromLTRB(16, 5, 16, 5),
                child: ListTile(
                  leading: const CircleAvatar(
                    child: Icon(Icons.person_outline),
                  ),
                  title: Text(
                    user['name']?.toString() ?? user['email']?.toString() ?? '',
                  ),
                  subtitle: Text(
                    '${user['email']} · ${_roleLabel(user['role']?.toString() ?? '')}',
                  ),
                  trailing: IconButton(
                    icon: const Icon(Icons.remove_circle_outline),
                    onPressed: () async {
                      try {
                        await widget.api.call(
                          'inventory.revokeAccess',
                          mutation: true,
                          input: {'id': user['id']},
                        );
                        await load();
                      } catch (e) {
                        if (context.mounted) _toast(context, e.toString());
                      }
                    },
                  ),
                ),
              );
            },
          ),
  );
}

class LabelPrintDialog extends StatefulWidget {
  const LabelPrintDialog({super.key, required this.api, required this.balance});
  final StockApi api;
  final Map<String, dynamic> balance;

  @override
  State<LabelPrintDialog> createState() => _LabelPrintDialogState();
}

class _LabelPrintDialogState extends State<LabelPrintDialog> {
  List<String> formats = ['qrCode'];
  String selected = 'qrCode';
  bool loading = true;
  bool printing = false;

  @override
  void initState() {
    super.initState();
    widget.api
        .call('inventory.settings')
        .then((value) {
          final enabled = (value as Map)['enabledCodeTypes'];
          if (enabled is List && enabled.isNotEmpty && mounted) {
            setState(() {
              formats = enabled.map((e) => e.toString()).toList();
              selected = formats.first;
            });
          }
        })
        .catchError((_) {})
        .whenComplete(() {
          if (mounted) setState(() => loading = false);
        });
  }

  Future<void> printLabel() async {
    setState(() => printing = true);
    final item = widget.balance;
    final code = item['serialCode']?.toString().isNotEmpty == true
        ? item['serialCode'].toString()
        : item['barcode']?.toString().isNotEmpty == true
        ? item['barcode'].toString()
        : item['code']?.toString() ?? '';
    final document = pdf.Document();
    final format = switch (selected) {
      'dataMatrix' => barcode.Barcode.dataMatrix(),
      'code128' => barcode.Barcode.code128(),
      _ => barcode.Barcode.qrCode(),
    };
    document.addPage(
      pdf.Page(
        pageFormat: const PdfPageFormat(
          80 * PdfPageFormat.mm,
          50 * PdfPageFormat.mm,
          marginAll: 4 * PdfPageFormat.mm,
        ),
        build: (_) => pdf.Column(
          crossAxisAlignment: pdf.CrossAxisAlignment.start,
          children: [
            pdf.Text(
              'SEMEL SAVUNMA',
              style: pdf.TextStyle(
                fontSize: 9,
                fontWeight: pdf.FontWeight.bold,
              ),
            ),
            pdf.SizedBox(height: 2),
            pdf.Text(
              'REF: ${item['code'] ?? ''}',
              maxLines: 1,
              style: const pdf.TextStyle(fontSize: 8),
            ),
            pdf.SizedBox(height: 4),
            pdf.Center(
              child: pdf.BarcodeWidget(
                barcode: format,
                data: code,
                width: 62 * PdfPageFormat.mm,
                height: 22 * PdfPageFormat.mm,
                drawText: false,
              ),
            ),
            pdf.SizedBox(height: 3),
            pdf.Text(
              code,
              style: pdf.TextStyle(
                fontSize: 9,
                fontWeight: pdf.FontWeight.bold,
              ),
            ),
            if (item['lotCode'] != null)
              pdf.Text(
                'LOT: ${item['lotCode']}',
                style: const pdf.TextStyle(fontSize: 7),
              ),
            if (item['locationCode'] != null)
              pdf.Text(
                'LOCATION: ${item['locationCode']}',
                style: const pdf.TextStyle(fontSize: 7),
              ),
          ],
        ),
      ),
    );
    try {
      await Printing.layoutPdf(
        name: 'semel-label-${item['code'] ?? 'piece'}.pdf',
        onLayout: (_) async => document.save(),
      );
    } catch (e) {
      if (mounted) _toast(context, 'Impression impossible : $e');
    }
    if (mounted) setState(() => printing = false);
  }

  @override
  Widget build(BuildContext context) {
    final code = widget.balance['serialCode']?.toString().isNotEmpty == true
        ? widget.balance['serialCode'].toString()
        : widget.balance['code']?.toString() ?? '';
    return AlertDialog(
      title: const Text('Étiquette de la pièce'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${widget.balance['code'] ?? ''} · ${widget.balance['name'] ?? ''}',
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 5),
          Text(code, style: const TextStyle(color: _muted)),
          const SizedBox(height: 17),
          DropdownButtonFormField<String>(
            initialValue: selected,
            items: [
              for (final f in formats)
                DropdownMenuItem(value: f, child: Text(_formatLabel(f))),
            ],
            onChanged: (v) => setState(() => selected = v ?? selected),
            decoration: const InputDecoration(
              labelText: 'Format d’étiquette',
              prefixIcon: Icon(Icons.qr_code_2),
            ),
          ),
          if (loading)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: LinearProgressIndicator(),
            ),
          const SizedBox(height: 8),
          const Text(
            'L’impression ouvre les options disponibles sur votre téléphone ou imprimante.',
            style: TextStyle(fontSize: 12, color: _muted, height: 1.35),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Fermer'),
        ),
        FilledButton.icon(
          onPressed: printing ? null : printLabel,
          icon: printing
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.print_outlined),
          label: const Text('Imprimer'),
        ),
      ],
    );
  }
}

Widget _movementTile(BuildContext context, Map<String, dynamic> m) {
  final action = m['action']?.toString() ?? '';
  return Card(
    child: ListTile(
      leading: CircleAvatar(
        backgroundColor: const Color(0xFFEAF2FC),
        child: Icon(_actionIcon(action), color: _blue, size: 20),
      ),
      title: Text(
        "${m['code'] ?? ''} · ${_productName({'nameFr': m['nameFr'], 'nameTr': m['name'], 'nameEn': m['nameEn'], 'nameUk': m['nameUk']}, Localizations.localeOf(context).languageCode)}",
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontWeight: FontWeight.w700),
      ),
      subtitle: Text(
        '${_localizedActionLabels(AppStrings.of(context))[action] ?? action} · ${m['quantity']} ${AppStrings.of(context)['pcs']}${m['lotCode'] == null ? '' : ' · Lot ${m['lotCode']}'}',
        maxLines: 2,
      ),
      trailing: Text(
        _date(m['createdAt']),
        style: const TextStyle(color: _muted, fontSize: 10),
      ),
    ),
  );
}

Widget _balanceTile(
  BuildContext context,
  Map<String, dynamic> b,
  StockApi api,
) => Card(
  child: ListTile(
    onTap: () => _showBalanceDetails(context, b, api),
    leading: _InventoryThumbnail(api: api, imageKey: b['imageKey']?.toString()),
    title: Text(
      "${b['code'] ?? ''} · ${_productName({'nameFr': b['nameFr'], 'nameTr': b['name'], 'nameEn': b['nameEn'], 'nameUk': b['nameUk']}, Localizations.localeOf(context).languageCode)}",
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: const TextStyle(fontWeight: FontWeight.w700),
    ),
    subtitle: Text(
      [
        if (b['locationCode'] != null)
          [b['locationCode'], b['locationName']].whereType<String>().join(' · ')
        else
          "${AppStrings.of(context)['location']} · ${AppStrings.of(context)['notSpecified']}",
        if (b['serialCode'] != null) "${AppStrings.of(context)['serialNumber']} ${b['serialCode']}",
        if (b['lotCode'] != null) "${AppStrings.of(context)['lotNumber']} ${b['lotCode']}",
      ].join('  •  '),
      maxLines: 3,
      overflow: TextOverflow.ellipsis,
    ),
    trailing: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '${b['quantity']}',
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: _navy,
              ),
            ),
            Text(AppStrings.of(context)['pcs'], style: const TextStyle(fontSize: 10, color: _muted)),
          ],
        ),
        IconButton(
          tooltip: AppStrings.of(context)['printLabel'],
          visualDensity: VisualDensity.compact,
          onPressed: () => showDialog<void>(
            context: context,
            builder: (_) => LabelPrintDialog(api: api, balance: b),
          ),
          icon: const Icon(Icons.qr_code_2, size: 18),
        ),
      ],
    ),
  ),
);

void _showBalanceDetails(
  BuildContext context,
  Map<String, dynamic> b,
  StockApi api,
) {
  final s = AppStrings.of(context);
  final locale = Localizations.localeOf(context).languageCode;
  final name = _productName({
    'nameFr': b['nameFr'],
    'nameTr': b['name'],
    'nameEn': b['nameEn'],
    'nameUk': b['nameUk'],
  }, locale);
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              name,
              style: Theme.of(sheetContext).textTheme.titleLarge
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 14),
            _InventoryProductImage(
              api: api,
              imageKey: b['imageKey']?.toString(),
              height: 240,
            ),
            const SizedBox(height: 14),
            _detailLine(s['productCode'], b['code']),
            _detailLine(s['stockCode'], b['stockCode']),
            _detailLine(s['barcode'], b['barcode']),
            _detailLine('NSN', b['nsn']),
            _detailLine('P/N', b['partNumber']),
            _detailLine(s['platform'], b['platform']),
            _detailLine(s['family'], b['category']),
            _detailLine(s['material'], b['material']),
            _detailLine(s['quantity'], '${b['quantity']} ${s['pieces']}'),
            _detailLine(s['lotNumber'], b['lotCode']),
            _detailLine(s['serialNumber'], b['serialCode']),
            _detailLine(
              s['location'],
              [
                b['locationCode'],
                b['locationName'],
              ].where((v) => v != null && '$v'.isNotEmpty).join(' · '),
            ),
            _detailLine(
              s['lastUpdated'],
              b['updatedAt'] == null ? null : _date(b['updatedAt']),
            ),
            if (_localizedProductText(b, locale).isNotEmpty) ...[
              const Divider(height: 22),
              Text(
                s['productDescription'],
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: _ink,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                _localizedProductText(b, locale),
                style: const TextStyle(color: _muted, height: 1.45),
              ),
            ],
            if (b['attributes'] is List &&
                (b['attributes'] as List).isNotEmpty) ...[
              const Divider(height: 22),
              Text(
                s['technicalData'],
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: _ink,
                ),
              ),
              const SizedBox(height: 4),
              for (final attribute in b['attributes'] as List)
                if (attribute is Map)
                  _detailLine(
                    attribute['label']?.toString() ?? '',
                    attribute['value'],
                  ),
            ],
            if (b['alternates'] is List && (b['alternates'] as List).isNotEmpty)
              _detailLine(
                s['alternateCodes'],
                (b['alternates'] as List).join(' · '),
              ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: () => showDialog<void>(
                context: context,
                builder: (_) => LabelPrintDialog(api: api, balance: b),
              ),
              icon: const Icon(Icons.qr_code_2),
              label: Text(s['printLabel']),
            ),
            const SizedBox(height: 8),
            FilledButton.tonalIcon(
              onPressed: () async {
                Navigator.of(sheetContext).pop();
                try {
                  final result = await api.call(
                    'products.detail',
                    input: {'code': b['code']},
                  ) as Map?;
                  final product = result?['product'];
                  if (!context.mounted || product is! Map) return;
                  await Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ProductPage(
                        api,
                        false,
                        Map<String, dynamic>.from(product),
                      ),
                    ),
                  );
                } catch (e) {
                  if (context.mounted) _toast(context, e.toString());
                }
              },
              icon: const Icon(Icons.open_in_new),
              label: Text(s['productDetails']),
            ),
          ],
        ),
      ),
    ),
  );
}

String _localizedProductText(Map<String, dynamic> product, String locale) =>
    (product['spec${locale[0].toUpperCase()}${locale.substring(1)}'] ??
            product['specEn'] ??
            product['specTr'] ??
            product['specFr'] ??
            '')
        .toString();

Widget _detailLine(String label, Object? value) {
  final text = value?.toString().trim() ?? '';
  if (text.isEmpty) return const SizedBox.shrink();
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 7),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 116,
          child: Text(
            label,
            style: const TextStyle(color: _muted, fontSize: 12),
          ),
        ),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(
              color: _ink,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    ),
  );
}

class _InventoryThumbnail extends StatelessWidget {
  const _InventoryThumbnail({required this.api, this.imageKey});
  final StockApi api;
  final String? imageKey;
  @override
  Widget build(BuildContext context) => SizedBox(
    width: 54,
    height: 54,
    child: ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: imageKey == null || imageKey!.isEmpty
          ? const _InventoryImageFallback()
          : Image.network(
              api.absoluteUrl(imageKey!),
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => const _InventoryImageFallback(),
            ),
    ),
  );
}

class _InventoryProductImage extends StatelessWidget {
  const _InventoryProductImage({
    required this.api,
    required this.imageKey,
    required this.height,
  });
  final StockApi api;
  final String? imageKey;
  final double height;
  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(18),
    child: Container(
      height: height,
      color: const Color(0xFFEAF2FC),
      alignment: Alignment.center,
      child: imageKey == null || imageKey!.isEmpty
          ? const _InventoryImageFallback(iconSize: 44)
          : InteractiveViewer(
              minScale: 1,
              maxScale: 5,
              child: Image.network(
                api.absoluteUrl(imageKey!),
                fit: BoxFit.contain,
                width: double.infinity,
                height: height,
                errorBuilder: (_, _, _) =>
                    const _InventoryImageFallback(iconSize: 44),
              ),
            ),
    ),
  );
}

class _InventoryImageFallback extends StatelessWidget {
  const _InventoryImageFallback({this.iconSize = 25});
  final double iconSize;
  @override
  Widget build(BuildContext context) => Container(
    color: const Color(0xFFEAF2FC),
    alignment: Alignment.center,
    child: Icon(
      Icons.precision_manufacturing_outlined,
      color: _blue,
      size: iconSize,
    ),
  );
}

Widget _errorCard(String error, VoidCallback retry) => Card(
  color: const Color(0xFFFFF3F0),
  child: Padding(
    padding: const EdgeInsets.all(14),
    child: Row(
      children: [
        const Icon(Icons.cloud_off, color: Colors.deepOrange),
        const SizedBox(width: 10),
        Expanded(
          child: Text(error, style: const TextStyle(color: _ink, fontSize: 12)),
        ),
        IconButton(onPressed: retry, icon: const Icon(Icons.refresh)),
      ],
    ),
  ),
);

class _Empty extends StatelessWidget {
  const _Empty({required this.icon, required this.text});
  final IconData icon;
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.all(36),
    child: Column(
      children: [
        Icon(icon, size: 36, color: const Color(0xFFBAC4D2)),
        const SizedBox(height: 10),
        Text(
          text,
          textAlign: TextAlign.center,
          style: const TextStyle(color: _muted),
        ),
      ],
    ),
  );
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(2, 18, 2, 9),
    child: Text(
      text.toUpperCase(),
      style: const TextStyle(
        fontSize: 11,
        letterSpacing: .9,
        fontWeight: FontWeight.w800,
        color: _muted,
      ),
    ),
  );
}

void _toast(BuildContext context, String text) => ScaffoldMessenger.of(context)
    .showSnackBar(
      SnackBar(content: Text(text), behavior: SnackBarBehavior.floating),
    );
String _fmt(dynamic v) => v?.toString() ?? '—';
String _date(dynamic v) {
  if (v == null) return '';
  try {
    final d = DateTime.parse(v.toString()).toLocal();
    return '${d.day.toString().padLeft(2, '0')}/'
        '${d.month.toString().padLeft(2, '0')}/${d.year}';
  } catch (_) {
    return '';
  }
}

/// Libellé d'un statut de commande : la clé existe dans les six langues
/// (`shipped` -> Відправлено en ukrainien). Repli sur le code serveur si la
/// clé est inconnue.
String _statusLabel(AppStrings s, dynamic status) {
  final code = status?.toString() ?? '';
  if (code.isEmpty) return '';
  return s[code] ?? code;
}

String _roleLabel(String role) => switch (role) {
  'manager' => 'Responsable',
  'operator' => 'Opérateur',
  'viewer' => 'Lecture seule',
  _ => role,
};

Map<String, String> _localizedActionLabels(AppStrings s) => {
  'opening': s['actionOpening'],
  'receipt': s['actionReceipt'],
  'production': s['actionProduction'],
  'return': s['actionReturn'],
  'transfer': s['actionTransfer'],
  'issue': s['actionIssue'],
  'adjustment_add': s['actionAdjustmentAdd'],
  'adjustment_remove': s['actionAdjustmentRemove'],
};

class AdminCommercialScreen extends StatefulWidget {
  const AdminCommercialScreen({super.key, required this.api});
  final StockApi api;
  @override
  State<AdminCommercialScreen> createState() => _AdminCommercialScreenState();
}

class _AdminCommercialScreenState extends State<AdminCommercialScreen>
    with SingleTickerProviderStateMixin {
  late final tabs = TabController(length: 3, vsync: this);
  final code = TextEditingController();
  final amount = TextEditingController();
  final validFrom = TextEditingController(
    text: DateTime.now().toIso8601String().substring(0, 10),
  );
  final validUntil = TextEditingController();
  final note = TextEditingController();
  final Set<String> selected = {};
  final Map<String, TextEditingController> amounts = {};
  List<dynamic> prices = [];
  List<dynamic> requests = [];
  List<dynamic> orders = [];
  String currency = 'EUR';
  String? feedback;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    tabs.dispose();
    code.dispose();
    amount.dispose();
    validFrom.dispose();
    validUntil.dispose();
    note.dispose();
    for (final c in amounts.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> load() async {
    try {
      final result = await Future.wait([
        widget.api.call('commercialPrices.list', input: {}),
        widget.api.call('quotes.adminList', input: {}),
        widget.api.call('admin.orders', input: {'page': 1, 'pageSize': 50}),
      ]);
      if (!mounted) return;
      setState(() {
        prices = result[0] as List;
        requests = result[1] as List;
        orders = (result[2] as Map)['items'] as List;
        for (final item in requests) {
          final q = item as Map;
          final id = q['id'].toString();
          amounts.putIfAbsent(id, () {
            final price = prices
                .where((p) => (p as Map)['code'] == q['productCode'])
                .firstOrNull;
            return TextEditingController(
              text: price is Map ? price['amount'].toString() : '',
            );
          });
        }
      });
    } catch (e) {
      if (mounted) setState(() => feedback = e.toString());
    }
  }

  Future<void> savePrice() async {
    setState(() {
      busy = true;
      feedback = null;
    });
    try {
      await widget.api.call(
        'commercialPrices.create',
        input: {
          'productCode': code.text.trim(),
          'amount': amount.text.trim(),
          'currency': currency,
          'validFrom': validFrom.text,
          'validUntil': validUntil.text.isEmpty ? null : validUntil.text,
          'note': note.text.trim().isEmpty ? null : note.text.trim(),
        },
        mutation: true,
      );
      code.clear();
      amount.clear();
      note.clear();
      validUntil.clear();
      if (mounted)
        setState(() => feedback = AppStrings.of(context)['settingsSaved']);
      await load();
    } catch (e) {
      if (mounted) setState(() => feedback = e.toString());
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> sendSelected() async {
    final rows = requests
        .where((r) => selected.contains((r as Map)['id'].toString()))
        .map((r) => Map<String, dynamic>.from(r as Map))
        .toList();
    if (rows.isEmpty) return;
    setState(() {
      busy = true;
      feedback = null;
    });
    try {
      final result = await widget.api.call(
        'quotes.sendQuotationBatch',
        input: {
          'items': rows
              .map(
                (q) => {
                  'id': q['id'],
                  'amount': amounts[q['id'].toString()]?.text.trim() ?? '',
                  'currency': currency,
                  'validUntil': validUntil.text.isEmpty
                      ? DateTime.now()
                            .add(const Duration(days: 30))
                            .toIso8601String()
                            .substring(0, 10)
                      : validUntil.text,
                  'note': note.text.trim().isEmpty ? null : note.text.trim(),
                },
              )
              .toList(),
        },
        mutation: true,
      );
      if (mounted)
        setState(() {
          feedback =
              '${result['sent']} ${AppStrings.of(context)['sent']} · ${result['failed']} ${AppStrings.of(context)['failed']}';
          if (result['failed'] == 0) selected.clear();
        });
      await load();
    } catch (e) {
      if (mounted) setState(() => feedback = e.toString());
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> takeShipmentPhoto(Map<String, dynamic> order) async {
    final strings = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final picker = ImagePicker();
    final image = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 76,
      maxWidth: 1920,
    );
    if (image == null || !mounted) return;
    final bytes = await image.readAsBytes();
    if (!mounted) return;
    if (bytes.length > 8 * 1024 * 1024) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(strings['photoTooLarge'])));
      return;
    }
    setState(() {
      busy = true;
      feedback = null;
    });
    try {
      final prepared = Map<String, dynamic>.from(
        await widget.api.call(
          'admin.prepareOrderPhotoUpload',
          input: {
            'orderId': order['id'],
            'fileName': image.name,
            'privatePhoto': true,
          },
          mutation: true,
        ) as Map,
      );
      final privatePhoto = prepared['privatePhoto'] == true;
      if (!privatePhoto) {
        await widget.api.uploadBinary(
          prepared['uploadUrl'] as String,
          bytes,
          contentType: 'image/jpeg',
        );
      }
      final result = Map<String, dynamic>.from(
        await widget.api.call(
          'admin.commitOrderPhoto',
          input: {
            'orderId': order['id'],
            'storageKey': prepared['storageKey'],
            if (privatePhoto) 'photoBase64': base64Encode(bytes),
            'fileName': image.name,
            'title': strings['shipmentPhotoTitle'],
            'locale': locale,
          },
          mutation: true,
        ) as Map,
      );
      final mail = (result['notificationEmail'] as Map?)?['sent'] == true;
      final wa = (result['notificationWhatsApp'] as Map?)?['sent'] == true;
      if (mounted) {
        setState(
          () => feedback =
              '${strings['photoSent']} · ${mail ? 'Email ✓' : 'Email —'} · ${wa ? 'WhatsApp ✓' : 'WhatsApp —'}',
        );
      }
    } catch (e) {
      if (mounted) setState(() => feedback = e.toString());
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(s['commercial']),
        bottom: TabBar(
          controller: tabs,
          tabs: [
            Tab(text: s['priceHistory']),
            Tab(text: s['quotes']),
            Tab(text: s['shipmentPhotos']),
          ],
        ),
      ),
      body: Column(
        children: [
          if (feedback != null)
            Padding(
              padding: const EdgeInsets.all(10),
              child: Text(feedback!, style: const TextStyle(color: _muted)),
            ),
          Expanded(
            child: TabBarView(
              controller: tabs,
              children: [
                RefreshIndicator(
                  onRefresh: load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      TextField(
                        controller: code,
                        decoration: InputDecoration(labelText: s['productRef']),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: amount,
                              keyboardType:
                                  const TextInputType.numberWithOptions(
                                    decimal: true,
                                  ),
                              decoration: InputDecoration(
                                labelText: s['price'],
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          DropdownButton<String>(
                            value: currency,
                            items: ['EUR', 'TRY', 'USD', 'GBP']
                                .map(
                                  (v) => DropdownMenuItem(
                                    value: v,
                                    child: Text(v),
                                  ),
                                )
                                .toList(),
                            onChanged: (v) {
                              if (v != null) setState(() => currency = v);
                            },
                          ),
                        ],
                      ),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: validFrom,
                              decoration: InputDecoration(
                                labelText: s['validFrom'],
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextField(
                              controller: validUntil,
                              decoration: InputDecoration(
                                labelText: s['validUntil'],
                              ),
                            ),
                          ),
                        ],
                      ),
                      TextField(
                        controller: note,
                        decoration: InputDecoration(
                          labelText: s['internalNote'],
                        ),
                      ),
                      const SizedBox(height: 8),
                      FilledButton(
                        onPressed: busy ? null : savePrice,
                        child: Text(s['savePrice']),
                      ),
                      const Divider(height: 26),
                      ...prices.map((p) {
                        final row = Map<String, dynamic>.from(p as Map);
                        return Card(
                          child: ListTile(
                            title: Text(
                              '${row['code']} · ${row['amount']} ${row['currency']}',
                            ),
                            subtitle: Text(
                              '${row['validFrom']} → ${row['validUntil'] ?? '∞'} · ${row['name'] ?? ''}',
                            ),
                          ),
                        );
                      }),
                    ],
                  ),
                ),
                RefreshIndicator(
                  onRefresh: load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      ...requests.map((item) {
                        final q = Map<String, dynamic>.from(item as Map);
                        final id = q['id'].toString();
                        return Card(
                          child: CheckboxListTile(
                            value: selected.contains(id),
                            onChanged: (v) => setState(
                              () => v == true
                                  ? selected.add(id)
                                  : selected.remove(id),
                            ),
                            title: Text(
                              '${q['productCode'] ?? s['productRef']} · ${q['fullName']}',
                            ),
                            subtitle: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${q['email']} · ×${q['quantity'] ?? '—'}',
                                ),
                                TextField(
                                  controller: amounts[id],
                                  keyboardType:
                                      const TextInputType.numberWithOptions(
                                        decimal: true,
                                      ),
                                  decoration: InputDecoration(
                                    labelText: s['price'],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                      TextField(
                        controller: validUntil,
                        decoration: InputDecoration(labelText: s['validUntil']),
                      ),
                      TextField(
                        controller: note,
                        decoration: InputDecoration(
                          labelText: s['internalNote'],
                        ),
                      ),
                      const SizedBox(height: 8),
                      FilledButton(
                        onPressed: busy || selected.isEmpty
                            ? null
                            : sendSelected,
                        child: Text(
                          '${s['sendQuotation']} (${selected.length})',
                        ),
                      ),
                    ],
                  ),
                ),
                RefreshIndicator(
                  onRefresh: load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: orders.map((raw) {
                      final order = Map<String, dynamic>.from(raw as Map);
                      return Card(
                        child: ListTile(
                          leading: const Icon(
                            Icons.local_shipping_outlined,
                            color: _blue,
                          ),
                          title: Text(
                            '${order['reference']} · ${order['customerName'] ?? order['customerEmail'] ?? ''}',
                          ),
                          subtitle: Text(
                            '${order['status']} · ${order['customerEmail'] ?? ''}',
                          ),
                          trailing: IconButton(
                            tooltip: s['takeShipmentPhoto'],
                            icon: const Icon(Icons.photo_camera_outlined),
                            onPressed: busy
                                ? null
                                : () => takeShipmentPhoto(order),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: load,
        child: const Icon(Icons.refresh),
      ),
    );
  }
}

class ClientHome extends StatefulWidget {
  const ClientHome({
    super.key,
    required this.api,
    required this.user,
    required this.onLogout,
  });
  final StockApi api;
  final Map<String, dynamic> user;
  final Future<void> Function() onLogout;
  @override
  State<ClientHome> createState() => _ClientHomeState();
}

class _ClientHomeState extends State<ClientHome> {
  List<Map<String, dynamic>> orders = [];
  List<Map<String, dynamic>> quotes = [];
  List<Map<String, dynamic>> commercialDossiers = [];
  int _loadVersion = 0;
  int unreadNotifications = 0;
  bool loading = true;
  String? error;
  late final VoidCallback _pushListener;

  @override
  void initState() {
    super.initState();
    _pushListener = load;
    PushNotifications.latestMessage.addListener(_pushListener);
    load();
  }

  @override
  void dispose() {
    PushNotifications.latestMessage.removeListener(_pushListener);
    super.dispose();
  }

  Future<void> load() async {
    final version = ++_loadVersion;
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final results = await Future.wait([
        widget.api.call('orders.mine'),
        widget.api.call(
          'quotes.mineByEmail',
          input: {'email': widget.user['email']},
        ),
        // Le portail unifié reste lisible même si une API plus ancienne ne
        // connaît pas encore les dossiers commerciaux ou l'inbox.
        widget.api
            .call('commercialFlow.mine')
            .catchError((Object _) => <dynamic>[]),
        widget.api
            .call('clientPush.inbox')
            .catchError((Object _) => <dynamic>[]),
      ]);
      if (!mounted || version != _loadVersion) return;
      List<Map<String, dynamic>> rows(dynamic raw) => (raw as List? ?? const [])
          .whereType<Map>()
          .map((v) => Map<String, dynamic>.from(v))
          .toList();
      setState(() {
        orders = rows(results[0]);
        quotes = rows(results[1]);
        commercialDossiers = rows(results[2]);
        unreadNotifications = rows(results[3])
            .where((row) => row['openedAt'] == null)
            .length;
        loading = false;
      });
      final target = PushNotifications.dossierTap.consume(commercialDossiers);
      if (target != null) unawaited(_openDossier(target));
    } catch (e) {
      if (mounted && version == _loadVersion)
        setState(() {
          loading = false;
          error = e.toString();
        });
    }
  }

  Future<void> _openOrder(Map<String, dynamic> order) async {
    try {
      final detail = Map<String, dynamic>.from(
        await widget.api.call('orders.byId', input: {'id': order['id']}) as Map,
      );
      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        builder: (context) {
          final s = AppStrings.of(context);
          final events = (detail['events'] as List? ?? [])
              .map((v) => Map<String, dynamic>.from(v as Map))
              .toList();
          final items = (detail['items'] as List? ?? [])
              .map((v) => Map<String, dynamic>.from(v as Map))
              .toList();
          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: ListView(
                shrinkWrap: true,
                children: [
                  Text(
                    '${detail['reference']}',
                    style: const TextStyle(
                      fontSize: 21,
                      fontWeight: FontWeight.w800,
                      color: _navy,
                    ),
                  ),
                  Text(
                    '${s['orderStatus']}: ${_statusLabel(s, detail['status'])}',
                    style: const TextStyle(color: _muted),
                  ),
                  const Divider(height: 28),
                  ...items.map(
                    (item) => Card(
                      child: ListTile(
                        leading: const Icon(Icons.inventory_2_outlined),
                        title: Text('${item['productCode']}'),
                        subtitle: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${item['productName']}'),
                            TextButton(
                              onPressed: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => ItemSupport(api: widget.api, item: item, order: detail),
                                ),
                              ),
                              child: Text(s['svc_support']),
                            ),
                          ],
                        ),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('× ${item['quantity']}'),
                            const SizedBox(width: 8),
                            const Icon(Icons.open_in_new, size: 16),
                          ],
                        ),
                        onTap: () => _openOrderedProduct(item),
                      ),
                    ),
                  ),
                  ...(detail['documents'] as List? ?? []).map((raw) {
                    final document = Map<String, dynamic>.from(raw as Map);
                    final photoUrl = document['url']?.toString();
                    if (photoUrl == null) return const SizedBox.shrink();
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          FutureBuilder(
                            future: widget.api.getBinary(photoUrl),
                            builder: (context, snapshot) => snapshot.hasData
                                ? Image.memory(
                                    snapshot.data!,
                                    width: double.infinity,
                                    height: 210,
                                    fit: BoxFit.cover,
                                  )
                                : SizedBox(
                                    height: 110,
                                    child: Center(
                                      child: snapshot.hasError
                                          ? const Icon(
                                              Icons.broken_image_outlined,
                                            )
                                          : const CircularProgressIndicator(),
                                    ),
                                  ),
                          ),
                          ListTile(
                            leading: const Icon(Icons.photo_outlined),
                            title: Text('${document['title']}'),
                            subtitle: Text('${document['createdAt'] ?? ''}'),
                          ),
                        ],
                      ),
                    );
                  }),
                  const SizedBox(height: 8),
                  Text(
                    s['latestUpdates'],
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      color: _navy,
                    ),
                  ),
                  ...events.map(
                    (event) => ListTile(
                      dense: true,
                      leading: const Icon(
                        Icons.check_circle_outline,
                        color: _blue,
                      ),
                      title: Text(_statusLabel(s, event['status'])),
                      subtitle: Text(
                        '${event['note'] ?? ''} · ${_date(event['createdAt'])}',
                      ),
                    ),
                  ),
                  if (events.isEmpty) Text(_statusLabel(s, detail['status'])),
                ],
              ),
            ),
          );
        },
      );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _openOrderedProduct(Map<String, dynamic> item) async {
    final navigator = Navigator.of(context, rootNavigator: true);
    final loading = DialogRoute<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );
    unawaited(navigator.push(loading));
    try {
      final result = await widget.api.call(
        'products.detail',
        input: {'code': item['productCode']},
      ) as Map?;
      final product = result?['product'];
      if (!mounted || !loading.isCurrent) return;
      navigator.removeRoute(loading);
      if (product is! Map) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppStrings.of(context)['productUnavailable'])),
        );
        return;
      }
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => ProductPage(
            widget.api,
            false,
            Map<String, dynamic>.from(product),
          ),
        ),
      );
    } catch (e) {
      if (mounted && loading.isCurrent) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (navigator.mounted && loading.isActive) navigator.removeRoute(loading);
    }
  }

  Widget _quoteCard(Map<String, dynamic> quote) {
    final s = AppStrings.of(context);
    final items = [
      for (final row in (quote['items'] as List? ?? const []))
        if (row is Map && row['productCode'] is String)
          Map<String, dynamic>.from(row),
    ];
    // Older API versions return just one product on the request itself.
    if (items.isEmpty && quote['productCode'] != null) {
      items.add({'productCode': quote['productCode'], 'quantity': quote['quantity']});
    }
    final status = switch (quote['status']) {
      'new' => s['requestNew'],
      'read' => s['requestRead'],
      'quoted' => s['requestQuoted'],
      'closed' => s['requestClosed'],
      _ => quote['status']?.toString() ?? '',
    };
    final offered = quote['quotationUnitPrice'] != null;
    final canOrder = offered && quote['expired'] != true && items.length == 1 &&
        quote['productCode'] == items.single['productCode'];
    void prepare() => _push(_CustomerOrderComposer(api: widget.api, quote: quote));
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ListTile(
            leading: const CircleAvatar(child: Icon(Icons.description_outlined)),
            title: Text('${quote['reference']}', style: const TextStyle(fontWeight: FontWeight.w800)),
            subtitle: Text(status),
            onTap: canOrder ? prepare : null,
          ),
          for (final item in items) ...[
            const Divider(height: 1),
            ListTile(
              title: Text(
                "${item['productCode']} × ${item['quantity'] ?? '—'}",
                style: const TextStyle(fontWeight: FontWeight.w700, color: _blue),
              ),
              subtitle: item['name'] == null ? null : Text('${item['name']}'),
              trailing: Tooltip(message: s['productDetails'], child: const Icon(Icons.chevron_right)),
              onTap: () => _openOrderedProduct(item),
            ),
          ],
          if (offered)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
              child: Text([
                "${s['svc_offer']} · ${quote['quotationUnitPrice']} ${quote['quotationCurrency']}",
                if (quote['quotationValidUntil'] != null) "${s['validUntil']} ${quote['quotationValidUntil']}",
                if (quote['quotationNote'] != null) quote['quotationNote'].toString(),
                if (quote['expired'] == true) s['svc_expired'],
              ].join('\n')),
            ),
          if (canOrder)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
              child: OutlinedButton.icon(
                onPressed: prepare,
                icon: const Icon(Icons.shopping_cart_outlined),
                label: Text(s['svc_order']),
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _push(Widget page) async {
    final changed = await Navigator.of(context)
        .push<bool>(MaterialPageRoute(builder: (_) => page));
    if (mounted && changed == true) load();
  }

  String _dossierSubtitle(Map<String, dynamic> dossier, Map<String, String> c) {
    final order = dossier['order'];
    if (order is Map) {
      final status = order['status']?.toString() ?? '';
      return '${c['order']} · ${c['order_$status'] ?? status}';
    }
    final offers = dossier['offers'];
    if (offers is List && offers.isNotEmpty && offers.first is Map) {
      final latest = offers.first as Map;
      return '${c['offer']} R${latest['revision']} · ${latest['total'] ?? '—'} ${latest['currency'] ?? ''}';
    }
    return c['request']!;
  }

  Future<void> _openDossier(String dossierId) async {
    await openClientDossier(context, widget.api, dossierId);
    if (mounted) load();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final c = portalStrings(s.locale);
    final pendingDossiers = commercialDossiers.where(clientOfferAwaitingDecision).toList();
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 8,
        title: LayoutBuilder(
          builder: (context, width) => Row(
            children: [
              if (width.maxWidth >= 160) ...[
                Image.asset('assets/brand/mark.png', width: 34, height: 34),
                const SizedBox(width: 10),
              ],
              Expanded(
                child: Text(
                  s['clientPortal'],
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                ),
              ),
            ],
          ),
        ),
        actions: [
          ActivityButton(api: widget.api),
          CatalogButton(api: widget.api),
          IconButton(
            tooltip: s['notificationSettings'],
            icon: Stack(
              clipBehavior: Clip.none,
              children: [
                const Icon(Icons.notifications_outlined),
                if (unreadNotifications > 0)
                  Positioned(
                    right: -6,
                    top: -6,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                      decoration: BoxDecoration(
                        color: Colors.red,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        unreadNotifications > 99 ? '99+' : '$unreadNotifications',
                        style: const TextStyle(fontSize: 9, color: Colors.white, fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
              ],
            ),
            onPressed: () async {
              await Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => ClientInbox(
                    api: widget.api,
                    settings: ClientNotificationSettings(api: widget.api),
                  ),
                ),
              );
              if (mounted) load();
            },
          ),
          IconButton(onPressed: load, icon: const Icon(Icons.refresh)),
          PopupMenuButton<String>(
            onSelected: (v) {
              if (v == 'logout') widget.onLogout();
              if (v == 'distributor') {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => DistributorProfileScreen(
                      api: widget.api,
                      user: widget.user,
                    ),
                  ),
                );
              }
              if (v == 'version') {
                final s = AppStrings.of(context);
                showAboutDialog(
                  context: context,
                  applicationName: 'Semel Client',
                  applicationVersion:
                      '$_appVersion · ${s['buildNumber']} $_appBuildNumber',
                  applicationLegalese: 'Semel Savunma',
                  children: const [AppUpdateCheck()],
                );
              }
            },
            itemBuilder: (_) => [
              PopupMenuItem(
                value: 'distributor',
                child: Text(distributorMenuLabel(AppStrings.of(context).locale)),
              ),
              PopupMenuItem(value: 'version', child: Text(s['appVersion'])),
              PopupMenuItem(value: 'logout', child: Text(s['logout'])),
            ],
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 32),
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [_navy, Color(0xFF28518E)],
                ),
                borderRadius: BorderRadius.circular(22),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${s['account']} · ${widget.user['name'] ?? widget.user['email']}',
                    style: const TextStyle(color: Colors.white70),
                  ),
                  const SizedBox(height: 9),
                  Text(
                    c['dossiers']!,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 25,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 15),
                  Row(
                    children: [
                      Expanded(
                        child: _metric(
                          s['myOrders'],
                          '${orders.length}',
                          Icons.local_shipping_outlined,
                          Colors.lightBlueAccent,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _metric(
                          s['quoteRequests'],
                          '${quotes.length}',
                          Icons.request_quote_outlined,
                          Colors.amber,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _metric(
                          c['dossiers']!,
                          '${commercialDossiers.length}',
                          Icons.folder_outlined,
                          Colors.tealAccent,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () =>
                        _push(OrderFlowScreen(api: widget.api)),
                    icon: const Icon(Icons.add_shopping_cart),
                    label: Text(s['newOrder']),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _push(
                      _CustomerQuoteComposer(
                        api: widget.api,
                        user: widget.user,
                      ),
                    ),
                    icon: const Icon(Icons.request_quote_outlined),
                    label: Text(s['requestQuote']),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.only(top: 15),
              child: Text(
                s['emailNotice'],
                style: const TextStyle(fontSize: 11, color: _muted),
              ),
            ),
            if (error != null) _errorCard(error!, load),
            if (pendingDossiers.isNotEmpty) ...[
              const SizedBox(height: 14),
              Card(
                clipBehavior: Clip.antiAlias,
                child: ListTile(
                  tileColor: const Color(0xFFEAF4FD),
                  leading: const Icon(Icons.pending_actions, color: _blue),
                  title: Text(
                    c['nextAction']!,
                    style: const TextStyle(fontWeight: FontWeight.w800, color: _navy),
                  ),
                  subtitle: Text(c['pendingOffer']!),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _openDossier(pendingDossiers.first['id'].toString()),
                ),
              ),
            ],
            const SizedBox(height: 20),
            Text(
              c['dossiers']!,
              style: const TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: _ink,
              ),
            ),
            if (loading) const LinearProgressIndicator(),
            if (!loading &&
                error == null &&
                commercialDossiers.isEmpty &&
                orders.isEmpty &&
                quotes.isEmpty)
              _Empty(icon: Icons.folder_outlined, text: c['noDossiers']!),
            for (final dossier in commercialDossiers)
              Card(
                child: ListTile(
                  leading: const CircleAvatar(
                    child: Icon(Icons.folder_outlined),
                  ),
                  title: Text(
                    '${dossier['reference']}',
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  subtitle: Text(
                    '${_dossierSubtitle(dossier, c)} · ${_date(dossier['createdAt'])}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _openDossier(dossier['id'].toString()),
                ),
              ),
            ...orders.map(
              (order) => Card(
                child: ListTile(
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => OrderTrackingScreen(
                        api: widget.api,
                        orderId: order['id'].toString(),
                      ),
                    ),
                  ),
                  leading: const CircleAvatar(
                    child: Icon(Icons.local_shipping_outlined),
                  ),
                  title: Text(
                    '${order['reference']}',
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  subtitle: Text(
                    '${s['orderStatus']}: ${_statusLabel(s, order['status'])} · ${_date(order['createdAt'])}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                ),
              ),
            ),
            ...quotes.map(_quoteCard),
          ],
        ),
      ),
    );
  }
}

class ClientNotificationSettings extends StatefulWidget {
  const ClientNotificationSettings({super.key, required this.api});
  final StockApi api;
  @override
  State<ClientNotificationSettings> createState() =>
      _ClientNotificationSettingsState();
}

class _ClientNotificationSettingsState
    extends State<ClientNotificationSettings> {
  bool email = true;
  bool whatsapp = false;
  bool loading = true;
  bool saving = false;
  final phone = TextEditingController();
  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    phone.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final data = Map<String, dynamic>.from(
        await widget.api.call('auth.notificationPreferences') as Map,
      );
      if (!mounted) return;
      setState(() {
        email = data['emailEnabled'] == true;
        whatsapp = data['whatsappEnabled'] == true;
        phone.text = data['whatsappPhone']?.toString() ?? '';
        loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _save() async {
    setState(() => saving = true);
    try {
      await widget.api.call(
        'auth.updateNotificationPreferences',
        input: {
          'emailEnabled': email,
          'whatsappEnabled': whatsapp,
          'whatsappPhone': phone.text.trim().isEmpty ? null : phone.text.trim(),
        },
        mutation: true,
      );
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppStrings.of(context)['settingsSaved'])),
        );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
    if (mounted) setState(() => saving = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(s['notificationSettings'])),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                SwitchListTile(
                  value: email,
                  onChanged: (v) => setState(() => email = v),
                  title: Text(s['emailNotifications']),
                ),
                SwitchListTile(
                  value: whatsapp,
                  onChanged: (v) => setState(() => whatsapp = v),
                  title: Text(s['whatsappNotifications']),
                ),
                if (whatsapp)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: TextField(
                      controller: phone,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: s['whatsappPhone'],
                        helperText: '+905xxxxxxxxx',
                      ),
                    ),
                  ),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: saving ? null : _save,
                  child: Text(s['settingsSaved']),
                ),
              ],
            ),
    );
  }
}

class _CustomerQuoteComposer extends StatefulWidget {
  const _CustomerQuoteComposer({required this.api, required this.user});
  final StockApi api;
  final Map<String, dynamic> user;
  @override
  State<_CustomerQuoteComposer> createState() => _CustomerQuoteComposerState();
}

class _CustomerQuoteComposerState extends State<_CustomerQuoteComposer> {
  final code = TextEditingController();
  final quantity = TextEditingController(text: '1');
  final message = TextEditingController();
  bool busy = false;
  @override
  void dispose() {
    code.dispose();
    quantity.dispose();
    message.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    setState(() => busy = true);
    try {
      final result = await widget.api.call(
        'quotes.submit',
        input: {
          'fullName': (widget.user['name']?.toString().trim().length ?? 0) >= 2
              ? widget.user['name'] : widget.user['email'],
          'company': widget.user['company'],
          'email': widget.user['email'],
          'phone': widget.user['phone'],
          'productCode': code.text.trim(),
          'quantity': quantity.text.trim(),
          'message': message.text.trim(),
          'locale': Localizations.localeOf(context).languageCode,
        },
        mutation: true,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              '${result['reference']} · ${result['emailSent'] == true ? AppStrings.of(context)['quoteSent'] : result['emailReason'] ?? AppStrings.of(context)['emailNotice']}',
            ),
          ),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(s['requestQuote'])),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          Text(
            '${widget.user['email']}',
            style: const TextStyle(color: _muted),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: code,
            decoration: InputDecoration(labelText: s['productRef']),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: quantity,
            keyboardType: TextInputType.number,
            decoration: InputDecoration(labelText: s['quantity']),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: message,
            minLines: 4,
            maxLines: 8,
            maxLength: 4000,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(labelText: "${s['svc_message']} (min. 10)"),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: busy || message.text.trim().length < 10 ? null : submit,
            child: Text(s['sendRequest']),
          ),
        ],
      ),
    );
  }
}

class _CustomerOrderComposer extends StatefulWidget {
  const _CustomerOrderComposer({required this.api, this.quote});
  final Map<String, dynamic>? quote;
  final StockApi api;
  @override
  State<_CustomerOrderComposer> createState() => _CustomerOrderComposerState();
}

class _CustomerOrderComposerState extends State<_CustomerOrderComposer> {
  final search = TextEditingController();
  final note = TextEditingController();
  List<Map<String, dynamic>> found = [];
  final Map<String, Map<String, dynamic>> cart = {};
  final Map<String, TextEditingController> quantities = {};
  bool searching = false;
  bool sending = false;
  @override
  void initState() {
    super.initState();
    final quote = widget.quote;
    if (quote != null) {
      search.text = quote['productCode']?.toString() ?? '';
      note.text = quote['reference'].toString();
      find();
    }
  }
  @override
  void dispose() {
    search.dispose();
    note.dispose();
    for (final c in quantities.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> find() async {
    if (searching || search.text.trim().isEmpty) return;
    setState(() => searching = true);
    try {
      final result = await widget.api.call(
        'products.search',
        input: {'term': search.text.trim()},
      );
      if (mounted)
        setState(
          () => found = (result as List)
              .map((v) => Map<String, dynamic>.from(v as Map))
              .toList(),
        );
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
    if (mounted) setState(() => searching = false);
  }

  void toggle(Map<String, dynamic> p) {
    final id = p['id'].toString();
    setState(() {
      if (sending) return;
      if (!cart.containsKey(id) && cart.length >= 50) {
        _toast(context, '50 références maximum.');
        return;
      }
      if (cart.remove(id) == null) {
        cart[id] = p;
        final quote = widget.quote;
        final count = quote != null && quote['productCode'] == p['code']
            ? int.tryParse(quote['quantity'].toString()) ?? 1 : 1;
        quantities[id] = TextEditingController(text: count.clamp(1, 9999).toString());
      } else {
        quantities.remove(id)?.dispose();
      }
    });
  }

  Future<void> openProductDetails(Map<String, dynamic> item) async {
    try {
      final result = await widget.api.call(
        'products.detail',
        input: {'code': item['code']},
      ) as Map?;
      final product = result?['product'];
      if (!mounted) return;
      if (product is! Map) {
        _toast(context, AppStrings.of(context)['productUnavailable']);
        return;
      }
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => ProductPage(
            widget.api,
            false,
            Map<String, dynamic>.from(product),
          ),
        ),
      );
    } catch (e) {
      if (mounted) _toast(context, e.toString());
    }
  }

  Future<void> submit() async {
    if (sending || cart.isEmpty) return;
    if (cart.keys.any((id) {
      final quantity = int.tryParse(quantities[id]?.text ?? '') ?? 0;
      return quantity < 1 || quantity > 9999;
    })) {
      _toast(context, AppStrings.of(context)['errorQuantity']);
      return;
    }
    setState(() => sending = true);
    try {
      final items = cart.entries
          .map(
            (e) => {
              'productId': e.key,
              'quantity': int.tryParse(quantities[e.key]?.text ?? '') ?? 0,
            },
          )
          .toList();
      final res = await widget.api.call(
        'orders.create',
        input: {'items': items, 'customerNote': note.text.trim()},
        mutation: true,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              '${res['reference']} · ${AppStrings.of(context)['orderPlaced']}',
            ),
          ),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
    }
    if (mounted) setState(() => sending = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(s['newOrder'])),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (widget.quote case final quote?)
            Card(
              child: ListTile(
                title: Text("${quote['productCode']} × ${quote['quantity'] ?? '—'}"),
                subtitle: Text("${s['svc_offer']} · ${quote['quotationUnitPrice']} ${quote['quotationCurrency']}\n${s['validUntil']} ${quote['quotationValidUntil']}"),
              ),
            ),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: search,
                  onSubmitted: (_) => find(),
                  decoration: InputDecoration(labelText: s['searchCatalog']),
                ),
              ),
              IconButton(
                onPressed: searching ? null : find,
                icon: const Icon(Icons.search),
              ),
            ],
          ),
          if (searching) const LinearProgressIndicator(),
          ...found.map((p) {
            final id = p['id'].toString();
            final selected = cart.containsKey(id);
            return Card(
              clipBehavior: Clip.antiAlias,
              child: ListTile(
                onTap: () => toggle(p),
                leading: p['imageKey']?.toString().isNotEmpty == true
                    ? ClipRRect(
                        borderRadius: BorderRadius.circular(9),
                        child: Image.network(
                          widget.api.absoluteUrl(p['imageKey'].toString()),
                          width: 48,
                          height: 48,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => Icon(
                            selected
                                ? Icons.check_circle
                                : Icons.add_circle_outline,
                            color: _blue,
                          ),
                        ),
                      )
                    : Icon(
                        selected
                            ? Icons.check_circle
                            : Icons.add_circle_outline,
                        color: _blue,
                      ),
                title: Text(
                  '${p['code']} · ${_productName(p, Localizations.localeOf(context).languageCode)}',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(
                  '${p['platform'] ?? ''}${p['nsn'] == null ? '' : ' · NSN ${p['nsn']}'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                trailing: SizedBox(
                  width: selected ? 118 : 48,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        tooltip: s['productDetails'],
                        onPressed: () => openProductDetails(p),
                        icon: const Icon(Icons.visibility_outlined),
                      ),
                      if (selected)
                        Expanded(
                          child: TextField(
                            controller: quantities[id],
                            keyboardType: TextInputType.number,
                            decoration: InputDecoration(
                              labelText: s['quantity'],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            );
          }),
          const Divider(height: 28),
          ...cart.entries.map(
            (e) => Card(
              child: ListTile(
                title: Text(
                  '${e.value['code']} · ${_productName(e.value, Localizations.localeOf(context).languageCode)}',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                leading: e.value['imageKey']?.toString().isNotEmpty == true
                    ? ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.network(
                          widget.api.absoluteUrl(
                            e.value['imageKey'].toString(),
                          ),
                          width: 44,
                          height: 44,
                          fit: BoxFit.cover,
                        ),
                      )
                    : const Icon(Icons.precision_manufacturing_outlined),
                trailing: SizedBox(
                  width: 112,
                  child: Row(
                    children: [
                      IconButton(
                        tooltip: s['productDetails'],
                        onPressed: () => openProductDetails(e.value),
                        icon: const Icon(Icons.visibility_outlined),
                      ),
                      Expanded(
                        child: TextField(
                          controller: quantities[e.key],
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(labelText: s['quantity']),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          TextField(
            controller: note,
            maxLength: 2000,
            minLines: 2,
            maxLines: 4,
            decoration: InputDecoration(labelText: s['customerNote']),
          ),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: cart.isEmpty || sending ? null : submit,
            child: Text(sending ? s['placeOrder'] + '…' : s['placeOrder']),
          ),
        ],
      ),
    );
  }
}

String _productName(Map<dynamic, dynamic> product, String language) {
  final field = switch (language) {
    'en' => 'nameEn',
    'tr' => 'nameTr',
    'uk' => 'nameUk',
    _ => 'nameFr',
  };
  final value = product[field]?.toString().trim();
  return value == null || value.isEmpty
      ? (product['nameFr'] ?? product['nameTr'] ?? product['nameEn'] ?? '')
            .toString()
      : value;
}

String _formatLabel(String format) => switch (format) {
  'dataMatrix' => 'DataMatrix',
  'code128' => 'Code 128',
  _ => 'QR Code',
};
IconData _actionIcon(String action) => switch (action) {
  'transfer' => Icons.swap_horiz,
  'issue' || 'adjustment_remove' => Icons.south_west,
  'production' => Icons.precision_manufacturing_outlined,
  _ => Icons.north_east,
};
