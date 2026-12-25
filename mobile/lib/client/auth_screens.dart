// ── Inscription et connexion sociale (Semel Client) ─────────────────────────
//
// Deux écrans :
//   * SignUpScreen      — création de compte e-mail + mot de passe
//   * SocialSignInButtons — boutons « Continuer avec Google / … » alimentés
//                           par /api/auth/providers (aucun bouton si le
//                           fournisseur n'est pas configuré côté serveur).
//
// Le flux OAuth est porté par StockApi.socialLogin : le site ouvre la session
// dans une vue système, renvoie un code à usage unique sur semelclient://auth,
// que l'application échange contre un cookie de session.
import 'package:material_ui/material_ui.dart';

import '../app_strings.dart';
import '../stock_api.dart';

const _navy = Color(0xFF14264B);
const _blue = Color(0xFF2588D8);
const _ink = Color(0xFF17253B);
const _muted = Color(0xFF758197);

/// Boutons des fournisseurs configurés. Se masque entièrement si la liste est
/// vide — l'écran de connexion reste utilisable sans SSO.
class SocialSignInButtons extends StatefulWidget {
  const SocialSignInButtons({
    super.key,
    required this.api,
    required this.onSignedIn,
    this.onError,
  });

  final StockApi api;
  final Future<void> Function() onSignedIn;
  final void Function(String message)? onError;

  @override
  State<SocialSignInButtons> createState() => _SocialSignInButtonsState();
}

class _SocialSignInButtonsState extends State<SocialSignInButtons> {
  List<Map<String, String>> providers = const [];
  bool loading = true;
  String? busyProvider;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final list = await widget.api.fetchAuthProviders();
    if (!mounted) return;
    setState(() {
      providers = list;
      loading = false;
    });
  }

  Future<void> _start(String provider) async {
    if (busyProvider != null) return;
    setState(() => busyProvider = provider);
    try {
      await widget.api.socialLogin(provider);
      await widget.onSignedIn();
    } catch (e) {
      final s = AppStrings.of(context);
      final message = e is ApiException ? s[e.message] : s['socialLoginFailed'];
      widget.onError?.call(message);
    }
    if (mounted) setState(() => busyProvider = null);
  }

  IconData _icon(String id) => switch (id) {
    'google' => Icons.g_mobiledata_rounded,
    'facebook' => Icons.facebook_rounded,
    'microsoft' => Icons.window_rounded,
    'apple' => Icons.apple,
    _ => Icons.login_rounded,
  };

  @override
  Widget build(BuildContext context) {
    if (loading || providers.isEmpty) return const SizedBox.shrink();
    final s = AppStrings.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Expanded(child: Divider()),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                s['or'],
                style: const TextStyle(color: _muted, fontSize: 12),
              ),
            ),
            const Expanded(child: Divider()),
          ],
        ),
        const SizedBox(height: 14),
        for (final provider in providers) ...[
          OutlinedButton.icon(
            onPressed: busyProvider == null
                ? () => _start(provider['id']!)
                : null,
            icon: busyProvider == provider['id']
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Icon(_icon(provider['id']!), size: 22),
            label: Text(
              '${s['continueWith']} ${provider['label']}',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(50),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

/// Création de compte client (e-mail + mot de passe).
class SignUpScreen extends StatefulWidget {
  const SignUpScreen({
    super.key,
    required this.api,
    required this.onSignedUp,
    required this.onBackToLogin,
  });

  final StockApi api;
  final Future<void> Function() onSignedUp;
  final VoidCallback onBackToLogin;

  @override
  State<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends State<SignUpScreen> {
  final name = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  bool busy = false;
  bool obscure = true;
  String? error;

  @override
  void dispose() {
    name.dispose();
    email.dispose();
    password.dispose();
    super.dispose();
  }

  String? _validate(AppStrings s) {
    if (name.text.trim().length < 2) return s['nameRequired'];
    final mail = email.text.trim();
    if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(mail)) {
      return s['invalidEmail'];
    }
    if (password.text.length < 8) return s['passwordTooShort'];
    return null;
  }

  Future<void> submit() async {
    final s = AppStrings.of(context);
    final problem = _validate(s);
    if (problem != null) {
      setState(() => error = problem);
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.api.signup(
        email: email.text,
        password: password.text,
        name: name.text,
        locale: Localizations.localeOf(context).languageCode,
      );
      await widget.onSignedUp();
    } catch (e) {
      if (mounted) {
        setState(() {
          error = e is ApiException ? s[e.message] : s['signUpFailed'];
        });
      }
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(s['signUp']),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: widget.onBackToLogin,
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text(
              s['signUpTitle'],
              style: const TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w800,
                color: _navy,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              s['signUpIntro'],
              style: const TextStyle(color: _muted, height: 1.4),
            ),
            const SizedBox(height: 22),
            TextField(
              controller: name,
              textCapitalization: TextCapitalization.words,
              autofillHints: const [AutofillHints.name],
              decoration: InputDecoration(
                labelText: s['fullName'],
                prefixIcon: const Icon(Icons.person_outline),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: email,
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              autofillHints: const [AutofillHints.email],
              decoration: InputDecoration(
                labelText: s['email'],
                prefixIcon: const Icon(Icons.alternate_email),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: password,
              obscureText: obscure,
              autofillHints: const [AutofillHints.newPassword],
              onSubmitted: (_) => submit(),
              decoration: InputDecoration(
                labelText: s['password'],
                helperText: s['passwordMin'],
                prefixIcon: const Icon(Icons.lock_outline),
                suffixIcon: IconButton(
                  onPressed: () => setState(() => obscure = !obscure),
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
                child: Text(error!, style: const TextStyle(color: Colors.red)),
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
                  : Text(
                      s['signUp'],
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
            ),
            const SizedBox(height: 18),
            SocialSignInButtons(
              api: widget.api,
              onSignedIn: widget.onSignedUp,
              onError: (message) => setState(() => error = message),
            ),
            const SizedBox(height: 10),
            TextButton(
              onPressed: widget.onBackToLogin,
              child: Text(
                '${s['alreadyHaveAccount']} ${s['signIn']}',
                style: const TextStyle(color: _blue),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
