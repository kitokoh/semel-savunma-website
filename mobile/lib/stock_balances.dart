// Écran des soldes du stock (#79) : recherche paginée, ouverture de fiche.
//
// Extrait de `main.dart` pour que la recette #79 puisse être rejouée seule
// (données simulées) sans charger l'application entière. Le contrat serveur
// est celui de `inventory.balances` (voir `server/routers.ts` et
// `listInventoryBalances` dans `server/db.ts`) : `term`, `limit`, `offset`,
// tri « exact d'abord » puis date de mise à jour décroissante.
//
// The API orders matching stock by exact match, modification date and id.
import 'package:material_ui/material_ui.dart';

import 'app_strings.dart';
import 'stock_api.dart';

typedef BalanceActions = List<Widget> Function(BuildContext sheet, Map<String, dynamic> balance);

class StockBalancesScreen extends StatefulWidget {
  const StockBalancesScreen({
    super.key,
    required this.api,
    required this.role,
    this.initialTerm,
    this.actions,
    this.onOpenMovement,
    this.onOpenCatalog,
    this.pageSize = 50,
  });

  final StockApi api;
  final String role;
  final String? initialTerm;

  /// Taille d'un lot de soldes (50 par défaut, 100 pour la recette DW).
  final int pageSize;

  /// Ouvre le formulaire de mouvement (bouton « Ajouter du stock »).
  final Future<bool?> Function()? onOpenMovement;
  final BalanceActions? actions;

  /// Ouvre le catalogue (bouton « Parcourir le catalogue »).
  final VoidCallback? onOpenCatalog;

  @override
  State<StockBalancesScreen> createState() => _StockBalancesScreenState();
}

class _StockBalancesScreenState extends State<StockBalancesScreen> {
  final search = TextEditingController();
  final rows = <Map<String, dynamic>>[];
  int request = 0;
  int offset = 0;
  String appliedTerm = '';
  bool busy = true;
  bool hasMore = false;
  bool paging = false;
  bool resuming = false;
  String? error;
  String? dataOwner;
  int dataRevision = -1;
  bool _reloadScheduled = false;

  bool get _sameAccount =>
      widget.api.operatorId == dataOwner &&
      widget.api.accountRevision == dataRevision;

  /// Vrai quand une partie des soldes est affichée mais que la suite a échoué.
  bool get incomplete => rows.isNotEmpty && error != null;

  @override
  void initState() {
    super.initState();
    widget.api.addAccountListener(_onAccountChanged);
    search.text = widget.initialTerm ?? '';
    load();
  }

  void _onAccountChanged() {
    if (!mounted) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_sameAccount) load();
    });
  }

  @override
  void dispose() {
    widget.api.removeAccountListener(_onAccountChanged);
    search.dispose();
    super.dispose();
  }

  Future<void> load({bool append = false}) async {
    if (append && (busy || paging || !hasMore)) return;
    final owner = widget.api.operatorId;
    final revision = widget.api.accountRevision;
    final sameAccount = owner == dataOwner && revision == dataRevision;
    final term = search.text.trim();
    final more = append && term == appliedTerm && sameAccount;
    final start = more ? offset : 0;
    final current = ++request;
    if (!more) {
      dataOwner = owner;
      dataRevision = revision;
    }
    setState(() {
      // Ne jamais laisser les lignes d'un ancien compte sous le nouveau.
      if (!sameAccount && rows.isNotEmpty) rows.clear();
      if (!more) {
        hasMore = false;
        offset = 0;
      }
      busy = !more;
      paging = more;
      error = null;
    });
    try {
      final result = await widget.api.call(
        'inventory.balances',
        input: {'term': term, 'limit': widget.pageSize, 'offset': start},
      ) as List;
      if (!mounted || current != request) return;
      if (widget.api.operatorId != owner ||
          widget.api.accountRevision != revision) {
        // Réponse tardive de l'ancien compte : ignorée sans toucher aux lignes.
        setState(() => busy = paging = false);
        return;
      }
      // Ligne non conforme (null, objet inattendu) : ignorée, jamais d'erreur
      // de conversion qui casserait la recherche en cours.
      final page = result
          .whereType<Map>()
          .map((r) => Map<String, dynamic>.from(r))
          .toList();
      if (!more) rows.clear();
      final known = rows
          .map((row) => row['id'])
          .where((id) => id != null)
          .toSet();
      final before = rows.length;
      for (final row in page) {
        if (row['id'] == null || known.add(row['id'])) rows.add(row);
      }
      hasMore = page.length == widget.pageSize && rows.length > before;
      // Un chevauchement entre pages ne doit pas faire sauter le solde suivant.
      offset = start + (rows.length - before);
      appliedTerm = term;
    } catch (e) {
      if (!mounted || current != request) return;
      if (widget.api.operatorId != owner ||
          widget.api.accountRevision != revision) {
        setState(() => busy = paging = false);
        return;
      }
      if (!more) {
        rows.clear();
        hasMore = false;
        offset = 0;
      }
      error = e.toString();
    }
    if (mounted && current == request) setState(() => busy = paging = false);
  }

  /// Reprend le chargement au décalage courant, sans doublon, et enchaîne les
  /// lots restants jusqu'à la fin ou jusqu'à une nouvelle coupure.
  Future<void> resume() async {
    if (busy || paging || resuming || rows.isEmpty || !hasMore) return;
    final owner = widget.api.operatorId;
    final revision = widget.api.accountRevision;
    if (owner != dataOwner || revision != dataRevision) {
      await load();
      return;
    }
    setState(() {
      resuming = true;
      error = null;
    });
    var pages = 0;
    while (mounted && hasMore && pages < 1000) {
      pages++;
      await load(append: true);
      if (!mounted) break;
      if (error != null || !hasMore) break;
      if (widget.api.operatorId != owner ||
          widget.api.accountRevision != revision) break;
    }
    if (mounted) setState(() => resuming = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    // Compte changé hors listener : recharge au prochain frame.
    if (dataOwner != null && !_sameAccount && !_reloadScheduled) {
      _reloadScheduled = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _reloadScheduled = false;
        if (mounted) load();
      });
    }
    final stale = dataOwner != null && !_sameAccount;
    // Écran étroit (360 px) : les textes longs ne doivent jamais déborder.
    return Scaffold(
      appBar: AppBar(
        title: Text(
          s['stockTitle'],
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: [
          IconButton(
            onPressed: load,
            icon: const Icon(Icons.refresh),
            tooltip: s['refresh'],
          ),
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
                hintText: s['searchPlaceholder'],
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(
                  onPressed: load,
                  icon: const Icon(Icons.arrow_forward),
                ),
              ),
            ),
          ),
          if (incomplete && !stale)
            _incompleteBar(
              onResume: resuming ? null : resume,
              label: _label(
                'stockIncomplete',
                s['stockIncomplete'],
                locale,
                _incompleteLabels,
              ),
              resumeLabel: _label(
                'stockResume',
                s['stockResume'],
                locale,
                _resumeLabels,
              ),
              error: error!,
            ),
          Expanded(
            child: busy || stale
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
                          const Icon(Icons.inventory_2_outlined, size: 40),
                          const SizedBox(height: 8),
                          Text(
                            s['noStock'],
                            textAlign: TextAlign.center,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          Text(
                            appliedTerm.isEmpty
                                ? s['noStockHelp']
                                : s['stockNoMatch'],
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
                                : widget.onOpenMovement == null ? null : () async {
                                    final saved = await widget.onOpenMovement!();
                                    if (saved == true && mounted) await load();
                                  },
                            icon: const Icon(
                              Icons.playlist_add_check_rounded,
                            ),
                            label: Text(s['addOpeningStock']),
                          ),
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: widget.onOpenCatalog,
                            icon: const Icon(Icons.search),
                            label: Text(s['browseCatalog']),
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
                      itemCount:
                          rows.length + ((hasMore || resuming) ? 1 : 0),
                      separatorBuilder: (_, _) => const SizedBox(height: 7),
                      itemBuilder: (_, i) {
                        if (i < rows.length) {
                          return _balanceTile(context, rows[i], widget.api, widget.actions);
                        }
                        if (paging || resuming) {
                          return const Center(
                            child: CircularProgressIndicator(),
                          );
                        }
                        if (error != null && !incomplete) {
                          return _errorCard(error!, () => load(append: true));
                        }
                        return OutlinedButton.icon(
                          icon: const Icon(Icons.expand_more),
                          label: Text(s['loadMoreStock']),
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
}

/// Libellé local : clé `AppStrings` si elle existe, sinon repli local.
/// `AppStrings` renvoie la clé elle-même quand elle est absente.
String _label(
  String key,
  String value,
  String locale,
  Map<String, String> fallbacks,
) {
  final text = value.trim();
  if (text.isNotEmpty && text != key) return text;
  return fallbacks[locale] ?? fallbacks['fr']!;
}

const _incompleteLabels = {
  'fr': 'Liste incomplète',
  'en': 'Incomplete list',
  'tr': 'Liste eksik',
  'uk': 'Неповний список',
  'ar': 'قائمة غير مكتملة',
};

const _resumeLabels = {
  'fr': 'Reprendre',
  'en': 'Resume',
  'tr': 'Devam et',
  'uk': 'Продовжити',
  'ar': 'متابعة',
};

/// Bannière d'état incomplet : la suite du chargement a échoué.
Widget _incompleteBar({
  required VoidCallback? onResume,
  required String label,
  required String resumeLabel,
  required String error,
}) => Container(
  key: const ValueKey('stock-incomplete'),
  margin: const EdgeInsets.fromLTRB(16, 0, 16, 10),
  padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
  decoration: BoxDecoration(
    color: const Color(0xFFFFF3F0),
    borderRadius: BorderRadius.circular(14),
  ),
  child: Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(
        children: [
          const Icon(Icons.cloud_off, color: Colors.deepOrange, size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                color: _ink,
                fontSize: 13,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
      const SizedBox(height: 4),
      Text(error, style: const TextStyle(color: _muted, fontSize: 12)),
      const SizedBox(height: 8),
      FilledButton.icon(
        key: const ValueKey('stock-resume'),
        onPressed: onResume,
        icon: const Icon(Icons.refresh),
        label: Text(resumeLabel, overflow: TextOverflow.ellipsis),
      ),
    ],
  ),
);

const _navy = Color(0xFF14264B);
const _blue = Color(0xFF2588D8);
const _ink = Color(0xFF17253B);
const _muted = Color(0xFF758197);

Widget _balanceTile(
  BuildContext context,
  Map<String, dynamic> b,
  StockApi api,
  BalanceActions? actions,
) => Card(
  child: ListTile(
    onTap: () => _showBalanceDetails(context, b, api, actions),
    leading: StockThumbnail(api: api, imageKey: b['imageKey']?.toString()),
    title: Text(
      "${b['code'] ?? ''} · ${_productName(b, Localizations.localeOf(context).languageCode)}",
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: const TextStyle(fontWeight: FontWeight.w700),
    ),
    subtitle: Text(
      [
        if (b['locationCode'] != null)
          [b['locationCode'], b['locationName']]
              .whereType<String>()
              .where((v) => v.isNotEmpty)
              .join(' · ')
        else
          "${AppStrings.of(context)['location']} · ${AppStrings.of(context)['notSpecified']}",
        if (b['serialCode'] != null)
          "${AppStrings.of(context)['serialNumber']} ${b['serialCode']}",
        if (b['lotCode'] != null)
          "${AppStrings.of(context)['lotNumber']} ${b['lotCode']}",
      ].join('  •  '),
      maxLines: 3,
      overflow: TextOverflow.ellipsis,
    ),
    trailing: Column(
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
        Text(
          AppStrings.of(context)['pcs'],
          style: const TextStyle(fontSize: 10, color: _muted),
        ),
      ],
    ),
  ),
);

/// Nom lisible du produit : nom français, sinon turc, anglais, ukrainien.
String _productName(Map<String, dynamic> p, String locale) {
  final values = {
    'fr': p['nameFr'],
    'tr': p['name'],
    'en': p['nameEn'],
    'uk': p['nameUk'],
    'ar': p['nameAr'],
  };
  for (final key in [locale, 'fr', 'tr', 'en', 'uk', 'ar']) {
    final value = values[key]?.toString().trim();
    if (value != null && value.isNotEmpty) return value;
  }
  return p['code']?.toString() ?? '';
}

void _showBalanceDetails(
  BuildContext context,
  Map<String, dynamic> b,
  StockApi api,
  BalanceActions? actions,
) {
  final s = AppStrings.of(context);
  final locale = Localizations.localeOf(context).languageCode;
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
              _productName(b, locale),
              style: Theme.of(sheetContext).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 14),
            StockProductImage(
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
              [b['locationCode'], b['locationName']]
                  .where((v) => v != null && '$v'.isNotEmpty)
                  .join(' · '),
            ),
            _detailLine(
              s['lastUpdated'],
              b['updatedAt'] == null ? null : _date(b['updatedAt']),
            ),
            if (_localizedProductText(b, locale).isNotEmpty) ...[
              const Divider(height: 22),
              Text(
                s['productDescription'],
                style: const TextStyle(fontWeight: FontWeight.w700, color: _ink),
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
                style: const TextStyle(fontWeight: FontWeight.w700, color: _ink),
              ),
              const SizedBox(height: 4),
              for (final attribute in b['attributes'] as List)
                if (attribute is Map)
                  _detailLine(
                    attribute['label']?.toString() ?? '',
                    attribute['value'],
                  ),
            ],
            if (b['alternates'] is List &&
                (b['alternates'] as List).isNotEmpty)
              _detailLine(s['alternateCodes'], (b['alternates'] as List).join(' · ')),
            if (actions != null) ...actions(sheetContext, b),
          ],
        ),
      ),
    ),
  );
}

String _localizedProductText(Map<String, dynamic> product, String locale) {
  // Locale vide ou inattendue : ne jamais lever pendant le rendu.
  final suffix = locale.isEmpty
      ? ''
      : '${locale[0].toUpperCase()}${locale.substring(1)}';
  return (product['spec$suffix'] ??
          product['specEn'] ??
          product['specTr'] ??
          product['specFr'] ??
          '')
      .toString();
}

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
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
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

String _date(dynamic v) {
  if (v == null) return '';
  try {
    final d = DateTime.parse(v.toString()).toLocal();
    return '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}';
  } catch (_) {
    return '';
  }
}

/// Vignette d'une ligne de solde : photo si la clé existe, sinon repli.
class StockThumbnail extends StatelessWidget {
  const StockThumbnail({super.key, required this.api, this.imageKey});
  final StockApi api;
  final String? imageKey;
  @override
  Widget build(BuildContext context) => SizedBox(
    width: 54,
    height: 54,
    child: ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: imageKey == null || imageKey!.isEmpty
          ? const StockImageFallback()
          : Image.network(
              api.absoluteUrl(imageKey!),
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => const StockImageFallback(),
            ),
    ),
  );
}

/// Photo de la fiche : agrandissable, repli si le chargement échoue.
class StockProductImage extends StatelessWidget {
  const StockProductImage({
    super.key,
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
          ? const StockImageFallback(iconSize: 44)
          : InteractiveViewer(
              minScale: 1,
              maxScale: 5,
              child: Image.network(
                api.absoluteUrl(imageKey!),
                fit: BoxFit.contain,
                width: double.infinity,
                height: height,
                errorBuilder: (_, _, _) =>
                    const StockImageFallback(iconSize: 44),
              ),
            ),
    ),
  );
}

/// Repli quand il n'y a pas de photo ou qu'elle est en erreur.
class StockImageFallback extends StatelessWidget {
  const StockImageFallback({super.key, this.iconSize = 25});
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
