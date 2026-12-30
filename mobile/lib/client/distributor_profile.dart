// ── Profil du programme distributeur côté application Client (#165, lot AJ) ─
//
// Raccorde l'écran `distributor.mine` de `server/distributor-router.ts` :
//   * progression (commandes livrées / seuil / période) ;
//   * propositions : version, zone, exclusivité, durée, engagement, avantages,
//     validité, échéance ;
//   * acceptation explicite de la version, de la zone et de la durée par une
//     case à cocher, puis `distributor.accept` ;
//   * refus par `distributor.decline`.
//
// Le statut commercial n'ouvre aucun droit d'administration ni d'accès
// magasin : cet écran n'affiche que ce que `distributor.mine` renvoie.
//
// Hors connexion : la dernière réponse connue de `distributor.mine` est
// conservée par compte (clé `distributor_cache_v1_<compte>`) et relue telle
// quelle, avec sa date. Un changement de compte change de clé : la vue d'un
// autre compte n'est jamais réutilisée. Une décision (accept/decline) n'est
// jamais mise en file : sans réseau elle est refusée et rien n'est modifié
// localement.
import 'dart:async';
import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import '../app_strings.dart';
import '../stock_api.dart';

const _navy = Color(0xFF14264B);
const _blue = Color(0xFF2588D8);
const _ink = Color(0xFF17253B);
const _muted = Color(0xFF758197);

/// Clé de conservation locale, propre au compte connecté.
String distributorCacheKey(String accountKey) =>
    'distributor_cache_v1_${_accountDigest(accountKey)}';

/// Empreinte stable et courte du compte : l'adresse ou l'identifiant n'est
/// jamais écrit tel quel dans la clé de stockage.
String _accountDigest(String accountKey) {
  final normalized = accountKey.trim().toLowerCase();
  // FNV-1a 32 bits : suffisant pour distinguer deux comptes dans la clé.
  var hash = 0x811c9dc5;
  for (final unit in utf8.encode(normalized)) {
    hash ^= unit;
    hash = (hash * 0x01000193) & 0xffffffff;
  }
  return '${hash.toRadixString(16).padLeft(8, '0')}_${normalized.length}';
}

/// Résultat d'un chargement de `distributor.mine`.
class DistributorSnapshot {
  const DistributorSnapshot({
    required this.progress,
    required this.offers,
    required this.fetchedAt,
    this.fromCache = false,
  });

  final DistributorProgress? progress;
  final List<DistributorOffer> offers;
  final DateTime fetchedAt;

  /// Vrai quand la vue vient de la copie locale, faute de réseau.
  final bool fromCache;

  Map<String, dynamic> toJson() => {
    'progress': progress?.raw,
    'offers': offers.map((offer) => offer.raw).toList(growable: false),
    'fetchedAt': fetchedAt.toUtc().toIso8601String(),
  };

  static DistributorSnapshot? fromJson(dynamic raw) {
    if (raw is! Map) return null;
    final fetched = DateTime.tryParse('${raw['fetchedAt'] ?? ''}');
    if (fetched == null) return null;
    final progress = raw['progress'];
    final offers = raw['offers'];
    return DistributorSnapshot(
      progress: progress is Map
          ? DistributorProgress(Map<String, dynamic>.from(progress))
          : null,
      offers: (offers is List ? offers : const [])
          .whereType<Map>()
          .map((row) => Map<String, dynamic>.from(row))
          .where((row) => row['id'] is String && row['terms'] is Map)
          .map(DistributorOffer.new)
          .toList(growable: false),
      fetchedAt: fetched.toLocal(),
      fromCache: true,
    );
  }
}

class DistributorProgress {
  const DistributorProgress(this.raw);
  final Map<String, dynamic> raw;

  int get deliveredCount => _asInt(raw['deliveredCount']);
  int get threshold => _asInt(raw['threshold']);
  int get remaining => _asInt(raw['remaining']);
  int get periodDays => _asInt(raw['periodDays']);
  int get percent => _asInt(raw['percent']).clamp(0, 100);
  bool get eligible => raw['eligible'] == true;
}

class DistributorOffer {
  const DistributorOffer(this.raw);
  final Map<String, dynamic> raw;

  String get id => raw['id']?.toString() ?? '';
  String get state => raw['state']?.toString() ?? '';
  String? get validUntil => raw['validUntil']?.toString();
  String? get decidedAt => raw['decidedAt']?.toString();

  Map<String, dynamic> get terms {
    final value = raw['terms'];
    return value is Map ? Map<String, dynamic>.from(value) : const {};
  }

  String get version => terms['version']?.toString() ?? '';
  int get durationDays => _asInt(terms['durationDays']);
  String get commitment => terms['commitment']?.toString() ?? '';

  Map<String, dynamic> get zone {
    final value = terms['zone'];
    return value is Map ? Map<String, dynamic>.from(value) : const {};
  }

  String get zoneCode => zone['code']?.toString() ?? '';
  String get zoneLabel => zone['label']?.toString() ?? '';
  bool get exclusive => zone['exclusive'] == true;

  List<Map<String, dynamic>> get benefits => (terms['benefits'] is List
          ? terms['benefits'] as List
          : const [])
      .whereType<Map>()
      .map((row) => Map<String, dynamic>.from(row))
      .toList(growable: false);

  /// Fin de l'accord accepté : date de décision + durée en jours, comme le
  /// calcul `visibleState` du routeur serveur.
  DateTime? get endsAt {
    final decision = DateTime.tryParse(decidedAt ?? '');
    if (decision == null || durationDays < 1) return null;
    return decision.toUtc().add(Duration(days: durationDays)).toLocal();
  }

  /// Même règle d'expiration visible que `visibleState` du routeur.
  ///
  /// L'état renvoyé par `distributor.mine` fait foi : le serveur décide de
  /// l'expiration (worker d'expiration, maintenance). L'écran n'anticipe pas
  /// une expiration que le serveur n'a pas prononcée ; il signale seulement
  /// qu'un accord accepté a dépassé sa date de fin.
  bool elapsedAt(DateTime now) =>
      state == 'accepted' &&
      endsAt != null &&
      !endsAt!.toUtc().isAfter(now.toUtc());
}

int _asInt(dynamic value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse('${value ?? ''}') ?? 0;
}

/// Erreur de décision : `offline` ou `refused` (réponse `ok: false`).
class DistributorDecisionFailure implements Exception {
  const DistributorDecisionFailure(this.offline);
  final bool offline;
}

/// Libellés de l'écran dans les langues de l'application (fr, en, tr, uk),
/// avec repli français comme `AppStrings`.
const Map<String, List<String>> _copy = {
  'fr': [
    'Programme distributeur',
    'Commandes livrées',
    'Jours',
    'Territoire',
    'Exclusivité',
    'Conditions',
    'Accepter ces conditions',
    'Refuser',
    'À examiner',
    'Acceptée',
    'Refusée',
    'Expirée',
    'Révoquée',
    'Offre valable jusqu’au',
    'Durée dès acceptation',
    'Version',
    'Remise',
    'Le client n’a pas atteint le nombre de livraisons requis.',
    'Seuil atteint. Notre équipe peut vous proposer un partenariat.',
    'Je confirme le territoire, la durée et les conditions ci-dessus.',
    'Fin de l’accord',
    'Le statut exige une invitation et votre accord explicite.',
    'Chargement…',
    'Action impossible',
    'Décision enregistrée.',
    'Hors connexion : dernière vue connue',
    'Hors connexion : aucune décision possible pour le moment.',
    'Aucune proposition pour le moment.',
    'Réessayer',
    'Retirer ma demande',
    'Progression enregistrée',
  ],
  'en': [
    'Distributor programme',
    'Delivered orders',
    'Days',
    'Territory',
    'Exclusive rights',
    'Terms',
    'Accept these terms',
    'Decline',
    'Awaiting decision',
    'Accepted',
    'Declined',
    'Expired',
    'Revoked',
    'Offer valid until',
    'Duration from acceptance',
    'Version',
    'Discount',
    'The customer has not reached the required number of deliveries.',
    'Eligible for an invitation. Our team reviews each application.',
    'Confirm acceptance of the territory, duration and terms above.',
    'End of agreement',
    'An invitation and your explicit acceptance are required.',
    'Loading…',
    'Unable to complete this action',
    'Decision recorded.',
    'Offline: last known view',
    'Offline: no decision possible right now.',
    'No proposal for now.',
    'Retry',
    'Withdraw my request',
    'Saved progress',
  ],
  'tr': [
    'Distribütör programı',
    'Teslim edilen siparişler',
    'Gün',
    'Bölge',
    'Münhasır hak',
    'Koşullar',
    'Koşulları kabul et',
    'Reddet',
    'Karar bekliyor',
    'Kabul edildi',
    'Reddedildi',
    'Süresi doldu',
    'İptal edildi',
    'Son kabul tarihi',
    'Kabulden itibaren süre',
    'Sürüm',
    'İndirim',
    'Müşteri gerekli teslimat sayısına ulaşmadı.',
    'Eşiğe ulaştınız. Ekibimiz ortaklık için davet gönderebilir.',
    'Yukarıdaki bölgeyi, süreyi ve koşulları onaylıyorum.',
    'Sözleşme bitişi',
    'Distribütörlük için davet ve açık onayınız gerekir.',
    'Yükleniyor…',
    'İşlem yapılamadı',
    'Karar kaydedildi.',
    'Çevrimdışı: bilinen son görünüm',
    'Çevrimdışı: şu anda karar verilemiyor.',
    'Henüz teklif yok.',
    'Yeniden dene',
    'Talebimi geri çek',
    'Kaydedilen ilerleme',
  ],
  'uk': [
    'Програма дистриб’юторів',
    'Доставлені замовлення',
    'Днів',
    'Територія',
    'Виключне право',
    'Умови',
    'Прийняти умови',
    'Відхилити',
    'Очікує рішення',
    'Прийнято',
    'Відхилено',
    'Термін минув',
    'Скасовано',
    'Дійсна до',
    'Строк після прийняття',
    'Версія',
    'Знижка',
    'Недостатньо доставок.',
    'Ви досягли порогу. Команда може надіслати запрошення.',
    'Підтверджую територію, строк і умови вище.',
    'Кінець угоди',
    'Потрібне запрошення та ваша явна згода.',
    'Завантаження…',
    'Не вдалося виконати дію',
    'Рішення збережено.',
    'Офлайн: останній відомий стан',
    'Офлайн: рішення зараз неможливе.',
    'Ще немає пропозицій.',
    'Повторити',
    'Відкликати запит',
    'Збережений прогрес',
  ],
};

class _Labels {
  _Labels(String locale) : _values = _copy[locale] ?? _copy['fr']!;
  final List<String> _values;
  String operator [](int index) => _values[index];
}

// Index des libellés dans _copy.
const _title = 0, _delivered = 1, _days = 2, _exclusive = 4,
    _accept = 6, _decline = 7, _until = 13, _duration = 14,
    _version = 15, _discount = 16, _below = 17, _eligible = 18, _consent = 19,
    _end = 20, _intro = 21, _error = 23, _saved = 24,
    _cached = 25, _offlineDecision = 26, _noOffer = 27, _retry = 28;

const Map<String, int> _statusIndex = {
  'proposed': 8,
  'accepted': 9,
  'declined': 10,
  'expired': 11,
  'revoked': 12,
};

/// Libellé du menu client qui ouvre le profil distributeur.
String distributorMenuLabel(String locale) =>
    _Labels(locale)[_title];

String _accountOf(Map<String, dynamic> user) {
  final id = user['id']?.toString().trim() ?? '';
  if (id.isNotEmpty) return 'id:$id';
  final email = user['email']?.toString().trim().toLowerCase() ?? '';
  return email.isEmpty ? '' : 'email:$email';
}

String _two(int n) => n.toString().padLeft(2, '0');

String _fmtDate(DateTime? date) => date == null
    ? '—'
    : '${_two(date.day)}/${_two(date.month)}/${date.year} ${_two(date.hour)}:${_two(date.minute)}';

/// Écran du profil distributeur dans l'espace client.
class DistributorProfileScreen extends StatefulWidget {
  const DistributorProfileScreen({
    super.key,
    required this.api,
    required this.user,
    this.now,
  });

  final StockApi api;

  /// Identifiant du compte connecté (e-mail ou identifiant) : sépare la copie
  /// locale et invalide toute vue d'un autre compte.
  final Map<String, dynamic> user;

  /// Identifiant stable du compte : l'identifiant, sinon le courriel.
  String get accountKey => _accountOf(user);

  /// Horloge injectable pour les tests ; `DateTime.now` par défaut.
  final DateTime Function()? now;

  @override
  State<DistributorProfileScreen> createState() =>
      _DistributorProfileScreenState();
}

class _DistributorProfileScreenState extends State<DistributorProfileScreen> {
  DistributorSnapshot? _snapshot;
  bool _loading = true;
  bool _busy = false;
  bool _offline = false;
  String? _notice;
  final Map<String, bool> _consents = {};
  final Map<String, Map<String, dynamic>> _settled = {};
  int _loadVersion = 0;

  DateTime _now() => (widget.now ?? DateTime.now)();

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void didUpdateWidget(covariant DistributorProfileScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_accountOf(oldWidget.user) != _accountOf(widget.user) ||
        !identical(oldWidget.api, widget.api)) {
      // Changement de compte : la vue du compte précédent disparaît avant
      // tout affichage, et un chargement en cours ne peut plus l'écraser.
      _loadVersion++;
      _busy = false;
      _notice = null;
      _consents.clear();
      _settled.clear();
      _snapshot = null;
      setState(() => _loading = true);
      load();
    }
  }

  Future<void> load() async {
    final version = ++_loadVersion;
    final owner = _accountOf(widget.user);
    setState(() {
      _loading = true;
      _notice = null;
    });
    try {
      final raw = await widget.api.call('distributor.mine');
      if (!mounted || version != _loadVersion || owner != _accountOf(widget.user)) {
        return;
      }
      final snapshot = _parse(raw, _now());
      // Un identifiant de proposition déjà décidé sur cet écran garde la
      // décision affichée même si la relecture renvoie encore « proposed ».
      final merged = snapshot.offers
          .map((offer) => _settled.containsKey(offer.id)
              ? DistributorOffer({...offer.raw, ..._settled[offer.id]!})
              : offer)
          .toList(growable: false);
      final settledSnapshot = DistributorSnapshot(
        progress: snapshot.progress,
        offers: merged,
        fetchedAt: snapshot.fetchedAt,
      );
      setState(() {
        _snapshot = settledSnapshot;
        _loading = false;
        _offline = false;
      });
      await _writeCache(owner, settledSnapshot);
    } on AccessDenied {
      // Session refusée : aucune donnée du compte, ni en ligne ni en cache.
      if (!mounted || version != _loadVersion || owner != _accountOf(widget.user)) {
        return;
      }
      setState(() {
        _loading = false;
        _offline = false;
        _snapshot = null;
        _notice = _labels[_error];
      });
      await _clearCache(owner);
    } catch (_) {
      final cached = await _readCache(owner);
      if (!mounted || version != _loadVersion || owner != _accountOf(widget.user)) {
        return;
      }
      setState(() {
        _loading = false;
        _offline = true;
        if (cached != null) {
          _snapshot = cached;
        } else {
          _notice = _labels[_error];
        }
      });
    }
  }

  DistributorSnapshot _parse(dynamic raw, DateTime at) {
    final map = raw is Map ? Map<String, dynamic>.from(raw) : const <String, dynamic>{};
    final progress = map['progress'];
    final offers = map['offers'];
    return DistributorSnapshot(
      progress: progress is Map
          ? DistributorProgress(Map<String, dynamic>.from(progress))
          : null,
      offers: (offers is List ? offers : const [])
          .whereType<Map>()
          .map((row) => Map<String, dynamic>.from(row))
          .where((row) => row['id'] is String && row['terms'] is Map)
          .map(DistributorOffer.new)
          .toList(growable: false),
      fetchedAt: at,
    );
  }

  Future<void> _writeCache(String owner, DistributorSnapshot snapshot) async {
    try {
      await widget.api.setLocalPreference(
        distributorCacheKey(owner),
        jsonEncode(snapshot.toJson()),
      );
    } catch (_) {
      // Le stockage local ne conditionne jamais l'affichage.
    }
  }

  Future<void> _clearCache(String owner) async {
    try {
      await widget.api.setLocalPreference(distributorCacheKey(owner), '');
    } catch (_) {
      // Le stockage local ne conditionne jamais l'affichage.
    }
  }

  Future<DistributorSnapshot?> _readCache(String owner) async {
    try {
      final raw = await widget.api.localPreference(distributorCacheKey(owner));
      if (raw == null || raw.isEmpty) return null;
      return DistributorSnapshot.fromJson(jsonDecode(raw));
    } catch (_) {
      return null;
    }
  }

  _Labels get _labels =>
      _Labels(AppStrings.of(context).locale);

  Future<void> _decide(
    DistributorOffer offer, {
    required bool accept,
  }) async {
    // Une décision exige le serveur : jamais de mise en file hors connexion.
    if (_busy || _offline) return;
    final owner = _accountOf(widget.user);
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      final result = await widget.api.call(
        accept ? 'distributor.accept' : 'distributor.decline',
        mutation: true,
        input: accept
            ? {
                'proposalId': offer.id,
                'acceptedVersion': offer.version,
                'acceptedZoneCode': offer.zoneCode,
                'acceptedDurationDays': offer.durationDays,
              }
            : {'proposalId': offer.id},
      );
      if (!mounted || owner != _accountOf(widget.user)) return;
      final ok = result is Map && result['ok'] == true;
      if (!ok) {
        setState(() {
          _busy = false;
          _notice = _labels[_error];
        });
        return;
      }
      // Décision enregistrée par le serveur : la proposition ne peut plus
      // recevoir de seconde décision sur cet écran, puis on relit l'état.
      setState(() {
        _busy = false;
        _notice = _labels[_saved];
        _consents.remove(offer.id);
        _settled[offer.id] = {
          'state': accept ? 'accepted' : 'declined',
          'decidedAt': _now().toUtc().toIso8601String(),
        };
      });
      await load();
      if (mounted && owner == _accountOf(widget.user)) {
        setState(() => _notice = _labels[_saved]);
      }
    } on AccessDenied {
      // Session refusée : rien de ce compte n'est montré ni conservé.
      if (!mounted || owner != _accountOf(widget.user)) return;
      setState(() {
        _busy = false;
        _snapshot = null;
        _notice = _labels[_error];
      });
      await _clearCache(owner);
    } catch (_) {
      // Pas de mise en file : une décision exige le serveur. Rien n'est
      // modifié localement, la case de consentement reste décochée.
      if (!mounted || owner != _accountOf(widget.user)) return;
      setState(() {
        _busy = false;
        _notice = _labels[_offlineDecision];
      });
    }
  }

  Widget _offerCard(DistributorOffer offer, _Labels l, DateTime now) {
    // État décidé par le serveur (visibleState) ; seul l'affichage de
    // l'échéance d'un accord accepté dépend de l'horloge.
    final state = offer.state;
    final elapsed = offer.elapsedAt(now);
    final terms = offer.terms;
    final exclusive = offer.exclusive;
    final benefits = offer.benefits;
    final endsAt = offer.endsAt;
    final validUntil = DateTime.tryParse(offer.validUntil ?? '')?.toLocal();
    final consented = _consents[offer.id] == true;
    return Card(
      key: ValueKey('distributor-offer-${offer.id}'),
      margin: const EdgeInsets.only(top: 12),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${offer.zoneLabel} · ${offer.zoneCode} · '
              '${l[_statusIndex[state] ?? 8]}',
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                color: _navy,
                fontSize: 15,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              [
                '${l[_version]} ${offer.version}',
                '${l[_duration]}: ${offer.durationDays} ${l[_days]}',
                if (exclusive) l[_exclusive],
              ].join(' · '),
              style: const TextStyle(color: _muted, fontSize: 12),
            ),
            if (offer.commitment.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                offer.commitment,
                style: const TextStyle(color: _ink),
              ),
            ],
            for (final benefit in benefits)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  benefit['kind'] == 'offer_discount'
                      ? '${l[_discount]} · ${benefit['label'] ?? ''}'
                      : '${benefit['label'] ?? ''}',
                  style: const TextStyle(color: _ink, fontSize: 13),
                ),
              ),
            if (state == 'accepted' && endsAt != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  elapsed
                      ? '${l[_end]} · ${_fmtDate(endsAt)} · ${l[_statusIndex['expired']!]}'
                      : '${l[_end]} · ${_fmtDate(endsAt)}',
                  style: const TextStyle(fontWeight: FontWeight.w700, color: _ink),
                ),
              ),
            if (state == 'proposed') ...[
              const SizedBox(height: 8),
              Text(
                '${l[_until]} ${_fmtDate(validUntil)}',
                style: const TextStyle(color: _muted, fontSize: 12),
              ),
              CheckboxListTile(
                key: ValueKey('distributor-consent-${offer.id}'),
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                value: consented,
                onChanged: _busy || _offline
                    ? null
                    : (value) =>
                        setState(() => _consents[offer.id] = value ?? false),
                title: Text(l[_consent], style: const TextStyle(fontSize: 13)),
              ),
              Wrap(
                spacing: 12,
                runSpacing: 8,
                children: [
                  FilledButton(
                    key: ValueKey('distributor-accept-${offer.id}'),
                    onPressed: _busy || _offline || !consented
                        ? null
                        : () => _decide(offer, accept: true),
                    child: Text(l[_accept]),
                  ),
                  TextButton(
                    key: ValueKey('distributor-decline-${offer.id}'),
                    onPressed: _busy || _offline
                        ? null
                        : () => _decide(offer, accept: false),
                    child: Text(l[_decline]),
                  ),
                ],
              ),
              if (!consented)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text(
                    l[_intro],
                    style: const TextStyle(color: _muted, fontSize: 11),
                  ),
                ),
            ],
            if (terms.isEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(l[_error], style: const TextStyle(color: _muted)),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = _labels;
    final snapshot = _snapshot;
    final progress = snapshot?.progress;
    final now = _now();
    return Scaffold(
      backgroundColor: const Color(0xFFF4F7FB),
      appBar: AppBar(
        title: Text(
          l[_title],
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: load,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
            if (_loading && snapshot == null) const LinearProgressIndicator(),
            if (snapshot != null && (snapshot.fromCache || _offline))
              Container(
                key: const ValueKey('offline_banner'),
                padding: const EdgeInsets.all(10),
                margin: const EdgeInsets.only(bottom: 10),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF4D6),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '${l[_cached]} · ${_fmtDate(snapshot.fetchedAt)}',
                  style: const TextStyle(color: _ink, fontSize: 12),
                ),
              ),
            if (progress != null) ...[
              Text(
                '${l[_delivered]} · ${progress.deliveredCount} / '
                '${progress.threshold} · ${progress.periodDays} ${l[_days]}',
                style: const TextStyle(fontWeight: FontWeight.w700, color: _ink),
              ),
              const SizedBox(height: 6),
              LinearProgressIndicator(
                value: progress.percent / 100,
                minHeight: 8,
                color: _blue,
                backgroundColor: const Color(0xFFDCE6F2),
              ),
              const SizedBox(height: 6),
              Text(
                progress.eligible ? l[_eligible] : l[_below],
                style: const TextStyle(color: _muted, fontSize: 13),
              ),
            ],
            if (_notice != null)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  _notice!,
                  key: const ValueKey('notice'),
                  style: const TextStyle(color: _navy, fontWeight: FontWeight.w700),
                ),
              ),
            if (snapshot != null && snapshot.offers.isEmpty && !_loading)
              Padding(
                padding: const EdgeInsets.only(top: 14),
                child: Text(l[_noOffer], style: const TextStyle(color: _muted)),
              ),
            for (final offer in snapshot?.offers ?? const <DistributorOffer>[])
              _offerCard(offer, l, now),
            if (_notice == l[_error] || (snapshot == null && !_loading))
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: OutlinedButton(
                  onPressed: load,
                  child: Text(l[_retry]),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
