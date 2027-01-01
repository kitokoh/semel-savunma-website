// ── Parcours de commande client en étapes + suivi ───────────────────────────
//
// OrderFlowScreen : 4 étapes (produit → quantité → récapitulatif → confirmation)
//   * recherche produit (products.search) avec ajout au panier
//   * quantités éditables, retrait d'une ligne
//   * récapitulatif avant envoi
//   * confirmation avec référence de commande
//
// OrderTrackingScreen : chronologie du statut d'une commande (orders.byId),
//   avec les événements, les documents et un bouton de rafraîchissement.
import 'package:material_ui/material_ui.dart';

import '../app_strings.dart';
import '../stock_api.dart';

const _navy = Color(0xFF14264B);
const _blue = Color(0xFF2588D8);
const _ink = Color(0xFF17253B);
const _muted = Color(0xFF758197);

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

String _date(dynamic v) {
  if (v == null) return '—';
  final parsed = DateTime.tryParse(v.toString())?.toLocal();
  if (parsed == null) return v.toString();
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(parsed.day)}.${two(parsed.month)}.${parsed.year} '
      '${two(parsed.hour)}:${two(parsed.minute)}';
}

/// Parcours de commande en étapes.
class OrderFlowScreen extends StatefulWidget {
  const OrderFlowScreen({super.key, required this.api});

  final StockApi api;

  @override
  State<OrderFlowScreen> createState() => _OrderFlowScreenState();
}

class _OrderFlowScreenState extends State<OrderFlowScreen> {
  int step = 0; // 0 produit, 1 quantité, 2 récapitulatif, 3 confirmation
  final search = TextEditingController();
  final note = TextEditingController();
  List<Map<String, dynamic>> found = [];
  final Map<String, Map<String, dynamic>> cart = {};
  final Map<String, TextEditingController> quantities = {};
  bool searching = false;
  bool sending = false;
  String? error;
  String? reference;

  @override
  void dispose() {
    search.dispose();
    note.dispose();
    for (final c in quantities.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _find() async {
    if (searching || search.text.trim().isEmpty) return;
    setState(() {
      searching = true;
      error = null;
    });
    try {
      final result = await widget.api.call(
        'products.search',
        input: {'term': search.text.trim()},
      );
      if (mounted) {
        setState(
          () => found = (result as List)
              .map((v) => Map<String, dynamic>.from(v as Map))
              .toList(),
        );
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
    if (mounted) setState(() => searching = false);
  }

  void _toggle(Map<String, dynamic> product) {
    final id = product['id'].toString();
    setState(() {
      if (cart.remove(id) == null) {
        cart[id] = product;
        quantities[id] = TextEditingController(text: '1');
      } else {
        quantities.remove(id)?.dispose();
      }
    });
  }

  Future<void> _showProductDetails(Map<String, dynamic> product) async {
    final language = Localizations.localeOf(context).languageCode;
    final suffix = language[0].toUpperCase() + language.substring(1);
    final name = _productName(product, language);
    final imageKey = product['imageKey']?.toString().trim();
    final description = product['spec$suffix']?.toString().trim();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (sheetContext) {
        final s = AppStrings.of(sheetContext);
        return ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(sheetContext).height * .86,
          ),
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        s['productDetails'],
                        style: const TextStyle(
                          color: _navy,
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: s['close'],
                      onPressed: () => Navigator.of(sheetContext).pop(),
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
                if (imageKey != null && imageKey.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: Image.network(
                      widget.api.absoluteUrl(imageKey),
                      width: double.infinity,
                      height: 190,
                      fit: BoxFit.contain,
                      errorBuilder: (_, _, _) => _productImageFallback(),
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                Text(
                  name,
                  style: const TextStyle(
                    color: _ink,
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                _ProductDetailLine(
                  label: s['productCode'],
                  value: product['code'],
                ),
                _ProductDetailLine(label: s['nsn'], value: product['nsn']),
                _ProductDetailLine(
                  label: s['partNumber'],
                  value: product['partNumber'],
                ),
                _ProductDetailLine(
                  label: s['platform'],
                  value: product['platform'],
                ),
                if (description != null && description.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(
                    s['productDescription'],
                    style: const TextStyle(color: _muted, fontSize: 12),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    description,
                    style: const TextStyle(color: _ink, height: 1.4),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _productImageFallback({double width = 320, double height = 190}) =>
      SizedBox(
        width: width,
        height: height,
        child: Container(
          alignment: Alignment.center,
          color: const Color(0xFFF2F5F8),
          child: Icon(
            Icons.precision_manufacturing_outlined,
            size: width < 80 ? 24 : 48,
            color: _muted,
          ),
        ),
      );

  bool get _quantitiesValid => cart.keys.every((id) {
    final q = int.tryParse(quantities[id]?.text ?? '') ?? 0;
    return q >= 1 && q <= 9999;
  });

  Future<void> _submit() async {
    if (sending || cart.isEmpty || !_quantitiesValid) return;
    setState(() {
      sending = true;
      error = null;
    });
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
        setState(() {
          reference = res is Map ? res['reference']?.toString() : null;
          step = 3;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
    if (mounted) setState(() => sending = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final titles = [
      s['orderStepProduct'],
      s['orderStepQuantity'],
      s['orderStepReview'],
      s['orderStepDone'],
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(s['newOrder']),
        leading: step == 0
            ? null
            : IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: () => setState(() => step -= 1),
              ),
      ),
      body: Column(
        children: [
          _StepBar(step: step, titles: titles),
          Expanded(
            child: switch (step) {
              0 => _productStep(s),
              1 => _quantityStep(s),
              2 => _reviewStep(s),
              _ => _doneStep(s),
            },
          ),
        ],
      ),
    );
  }

  Widget _productStep(AppStrings s) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: search,
                onSubmitted: (_) => _find(),
                decoration: InputDecoration(
                  labelText: s['searchProduct'],
                  prefixIcon: const Icon(Icons.search),
                ),
              ),
            ),
            IconButton(
              onPressed: searching ? null : _find,
              icon: const Icon(Icons.search),
            ),
          ],
        ),
        if (searching) const LinearProgressIndicator(),
        if (error != null)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: Text(error!, style: const TextStyle(color: Colors.red)),
          ),
        const SizedBox(height: 8),
        ...found.map((p) {
          final id = p['id'].toString();
          final selected = cart.containsKey(id);
          return Card(
            clipBehavior: Clip.antiAlias,
            child: ListTile(
              onTap: () => _toggle(p),
              leading: p['imageKey']?.toString().trim().isNotEmpty == true
                  ? ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Image.network(
                        widget.api.absoluteUrl(p['imageKey'].toString()),
                        width: 54,
                        height: 54,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) =>
                            _productImageFallback(width: 54, height: 54),
                      ),
                    )
                  : Icon(
                      selected ? Icons.check_circle : Icons.add_circle_outline,
                      color: _blue,
                    ),
              trailing: IconButton(
                tooltip: s['details'],
                onPressed: () => _showProductDetails(p),
                icon: const Icon(Icons.info_outline),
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
            ),
          );
        }),
        if (cart.isNotEmpty) ...[
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () => setState(() => step = 1),
            style: FilledButton.styleFrom(
              backgroundColor: _navy,
              minimumSize: const Size.fromHeight(52),
            ),
            child: Text(
              '${s['next']} (${cart.length} ${s['totalItems']})',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ],
    );
  }

  Widget _quantityStep(AppStrings s) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          s['selectedProducts'],
          style: const TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w800,
            color: _ink,
          ),
        ),
        const SizedBox(height: 10),
        ...cart.entries.map(
          (e) => Card(
            child: ListTile(
              title: Text(
                '${e.value['code']} · ${_productName(e.value, Localizations.localeOf(context).languageCode)}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              subtitle: TextButton(
                onPressed: () => _toggle(e.value),
                child: Text(s['remove']),
              ),
              trailing: SizedBox(
                width: 110,
                child: TextField(
                  controller: quantities[e.key],
                  keyboardType: TextInputType.number,
                  textAlign: TextAlign.center,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(labelText: s['quantity']),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: _quantitiesValid ? () => setState(() => step = 2) : null,
          style: FilledButton.styleFrom(
            backgroundColor: _navy,
            minimumSize: const Size.fromHeight(52),
          ),
          child: Text(
            s['reviewOrder'],
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
        ),
      ],
    );
  }

  Widget _reviewStep(AppStrings s) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          s['orderSummary'],
          style: const TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w800,
            color: _ink,
          ),
        ),
        const SizedBox(height: 10),
        ...cart.entries.map(
          (e) => Card(
            child: ListTile(
              title: Text(
                '${e.value['code']} · ${_productName(e.value, Localizations.localeOf(context).languageCode)}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              trailing: Text(
                '× ${quantities[e.key]?.text ?? '1'}',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: note,
          maxLength: 2000,
          minLines: 2,
          maxLines: 4,
          decoration: InputDecoration(labelText: s['customerNote']),
        ),
        if (error != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(error!, style: const TextStyle(color: Colors.red)),
          ),
        const SizedBox(height: 12),
        FilledButton(
          onPressed: sending ? null : _submit,
          style: FilledButton.styleFrom(
            backgroundColor: _navy,
            minimumSize: const Size.fromHeight(54),
          ),
          child: sending
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : Text(
                  s['confirmOrder'],
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
        ),
      ],
    );
  }

  Widget _doneStep(AppStrings s) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.check_circle, size: 72, color: _blue),
            const SizedBox(height: 16),
            Text(
              s['orderConfirmed'],
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: _navy,
              ),
            ),
            if (reference != null) ...[
              const SizedBox(height: 8),
              Text(
                reference!,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: _blue,
                ),
              ),
            ],
            const SizedBox(height: 10),
            Text(
              s['orderConfirmedBody'],
              textAlign: TextAlign.center,
              style: const TextStyle(color: _muted, height: 1.4),
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              style: FilledButton.styleFrom(
                backgroundColor: _navy,
                minimumSize: const Size.fromHeight(50),
              ),
              child: Text(s['continueShopping']),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProductDetailLine extends StatelessWidget {
  const _ProductDetailLine({required this.label, required this.value});

  final String label;
  final dynamic value;

  @override
  Widget build(BuildContext context) {
    final text = value?.toString().trim() ?? '';
    if (text.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 118,
            child: Text(
              label,
              style: const TextStyle(color: _muted, fontSize: 12),
            ),
          ),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(color: _ink, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}

class _StepBar extends StatelessWidget {
  const _StepBar({required this.step, required this.titles});

  final int step;
  final List<String> titles;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
      child: Row(
        children: [
          for (var i = 0; i < titles.length; i++) ...[
            Expanded(
              child: Column(
                children: [
                  Container(
                    height: 4,
                    decoration: BoxDecoration(
                      color: i <= step ? _blue : const Color(0xFFE4EAF2),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    titles[i],
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: i == step ? FontWeight.w800 : FontWeight.w500,
                      color: i <= step ? _ink : _muted,
                    ),
                  ),
                ],
              ),
            ),
            if (i < titles.length - 1) const SizedBox(width: 6),
          ],
        ],
      ),
    );
  }
}

/// Suivi d'une commande : chronologie des statuts et documents.
class OrderTrackingScreen extends StatefulWidget {
  const OrderTrackingScreen({
    super.key,
    required this.api,
    required this.orderId,
  });

  final StockApi api;
  final String orderId;

  @override
  State<OrderTrackingScreen> createState() => _OrderTrackingScreenState();
}

class _OrderTrackingScreenState extends State<OrderTrackingScreen> {
  Map<String, dynamic>? detail;
  bool loading = true;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final result = await widget.api.call(
        'orders.byId',
        input: {'id': widget.orderId},
      );
      if (mounted) {
        setState(() => detail = Map<String, dynamic>.from(result as Map));
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
    if (mounted) setState(() => loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final events = (detail?['events'] as List? ?? const [])
        .map((v) => Map<String, dynamic>.from(v as Map))
        .toList();
    final items = (detail?['items'] as List? ?? const [])
        .map((v) => Map<String, dynamic>.from(v as Map))
        .toList();
    return Scaffold(
      appBar: AppBar(
        title: Text(s['orderTimeline']),
        actions: [
          IconButton(
            onPressed: loading ? null : _load,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (loading) const LinearProgressIndicator(),
            if (error != null)
              Card(
                child: ListTile(
                  leading: const Icon(Icons.error_outline, color: Colors.red),
                  title: Text(error!),
                  trailing: TextButton(
                    onPressed: _load,
                    child: Text(s['retrySession']),
                  ),
                ),
              ),
            if (detail != null) ...[
              Text(
                '${detail!['reference']}',
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: _navy,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '${s['orderStatus']}: ${s[detail!['status']?.toString() ?? '']}',
                style: const TextStyle(color: _muted),
              ),
              const SizedBox(height: 16),
              Text(
                s['orderTimeline'],
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: _ink,
                ),
              ),
              const SizedBox(height: 8),
              if (events.isEmpty)
                Text(s['noEvents'], style: const TextStyle(color: _muted)),
              for (var i = 0; i < events.length; i++)
                _TimelineRow(
                  event: events[i],
                  isLast: i == events.length - 1,
                  label: s[events[i]['status']?.toString() ?? ''],
                ),
              const SizedBox(height: 20),
              Text(
                s['selectedProducts'],
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: _ink,
                ),
              ),
              const SizedBox(height: 8),
              ...items.map(
                (item) => Card(
                  child: ListTile(
                    leading: const Icon(Icons.inventory_2_outlined),
                    title: Text('${item['productCode']}'),
                    subtitle: Text('${item['productName'] ?? ''}'),
                    trailing: Text(
                      '× ${item['quantity']}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Suivi d'une commande du parcours client (`customerOrders`).
///
/// Source : `customerOrders.mine` (lecture seule, limitée à l'adresse du compte
/// connecté). Sert au tap d'une notification quand la cible ne correspond à
/// aucun dossier commercial : commande sans dossier lié, ou dossier dont
/// l'offre a été remplacée par une commande. Aucun jeton, aucun PDF brut :
/// seuls le statut et les documents du dossier sont affichés.
class CustomerOrderTrackingScreen extends StatefulWidget {
  const CustomerOrderTrackingScreen({
    super.key,
    required this.api,
    required this.orderId,
  });

  final StockApi api;
  final String orderId;

  @override
  State<CustomerOrderTrackingScreen> createState() =>
      _CustomerOrderTrackingScreenState();
}

class _CustomerOrderTrackingScreenState
    extends State<CustomerOrderTrackingScreen> {
  Map<String, dynamic>? order;
  bool loading = true;
  String? error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final rows = await widget.api.call('customerOrders.mine');
      if (!mounted) return;
      final found = (rows as List? ?? const [])
          .whereType<Map>()
          .map((row) => Map<String, dynamic>.from(row))
          .where((row) => row['id'] == widget.orderId)
          .toList();
      if (found.length != 1) {
        setState(() {
          order = null;
          error = AppStrings.of(context)['orderNotFound'];
          loading = false;
        });
        return;
      }
      setState(() {
        order = found.single;
        loading = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          order = null;
          error = AppStrings.of(context)['serverUnavailable'];
          loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final current = order;
    String label(Object? value) {
      final name = value?.toString() ?? '';
      final key = 'trade_$name';
      return s[key] == key ? s[name] : s[key];
    }

    final items = (current?['items'] as List? ?? const [])
        .whereType<Map>()
        .map((v) => Map<String, dynamic>.from(v))
        .toList();
    final documents = (current?['documents'] as List? ?? const [])
        .whereType<Map>()
        .map((v) => Map<String, dynamic>.from(v))
        .toList();
    return Scaffold(
      appBar: AppBar(
        title: Text(s['orderTimeline']),
        actions: [
          IconButton(
            onPressed: loading ? null : _load,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (loading) const LinearProgressIndicator(),
            if (error != null)
              Card(
                child: ListTile(
                  leading: const Icon(Icons.error_outline, color: Colors.red),
                  title: Text(error!),
                  trailing: TextButton(
                    onPressed: _load,
                    child: Text(s['retrySession']),
                  ),
                ),
              ),
            if (current != null) ...[
              Text(
                '${current['reference']}',
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: _navy,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '${s['orderStatus']}: ${label(current['status'])}',
                style: const TextStyle(color: _muted),
              ),
              const SizedBox(height: 16),
              Text(
                s['selectedProducts'],
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: _ink,
                ),
              ),
              const SizedBox(height: 8),
              ...items.map(
                (item) => Card(
                  child: ListTile(
                    leading: const Icon(Icons.inventory_2_outlined),
                    title: Text('${item['productCode'] ?? item['code'] ?? ''}'),
                    subtitle: Text(
                      '${item['productName'] ?? item['name'] ?? ''}',
                    ),
                    trailing: Text(
                      '× ${item['quantity'] ?? ''}',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ),
              if (documents.isNotEmpty) ...[
                const SizedBox(height: 20),
                Text(
                  s['trade_documents'],
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    color: _ink,
                  ),
                ),
                const SizedBox(height: 8),
                ...documents.map(
                  (doc) => Card(
                    child: ListTile(
                      leading: const Icon(Icons.description_outlined),
                      title: Text('${doc['number'] ?? doc['kind'] ?? ''}'),
                      subtitle: Text(label(doc['kind'])),
                    ),
                  ),
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }
}

class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.event,
    required this.isLast,
    required this.label,
  });

  final Map<String, dynamic> event;
  final bool isLast;
  final String label;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              const Icon(Icons.check_circle, size: 18, color: _blue),
              if (!isLast)
                Expanded(
                  child: Container(width: 2, color: const Color(0xFFDCE6F2)),
                ),
            ],
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  if ((event['note'] ?? '').toString().isNotEmpty)
                    Text(
                      '${event['note']}',
                      style: const TextStyle(color: _muted),
                    ),
                  Text(
                    _date(event['createdAt']),
                    style: const TextStyle(fontSize: 11, color: _muted),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
