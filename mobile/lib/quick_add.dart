import 'dart:convert';
import 'dart:io';

import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

import 'app_strings.dart';
import 'catalog.dart';
import 'stock_api.dart';

/// Ajout rapide d'un produit : une photo et un nom. L'IA intégrée au projet
/// propose les champs (noms traduits, catégorie, NSN, P/N, description), le
/// serveur enregistre, puis la fiche s'ouvre pour correction éventuelle.
class QuickAddPage extends StatefulWidget {
  const QuickAddPage({super.key, required this.api});
  final StockApi api;

  @override
  State<QuickAddPage> createState() => _QuickAddPageState();
}

class _QuickAddPageState extends State<QuickAddPage> {
  final picker = ImagePicker();
  final name = TextEditingController();
  XFile? photo;
  bool busy = false;
  String? error;

  /// Emplacements proposés pour la réception initiale (si le module est actif).
  List<dynamic> locations = [];
  bool locationsEnabled = false;

  @override
  void initState() {
    super.initState();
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
            setState(() => locationsEnabled = s['locationsEnabled'] == true);
          }
        })
        .catchError((_) {});
  }

  @override
  void dispose() {
    name.dispose();
    super.dispose();
  }

  String? _mime(XFile f) => const {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'webp': 'image/webp',
  }[f.name.split('.').last.toLowerCase()];

  Future<void> pick(String source) async {
    try {
      final XFile? f = switch (source) {
        'camera' => await picker.pickImage(
          source: ImageSource.camera,
          imageQuality: 80,
          maxWidth: 1800,
        ),
        _ => await picker.pickImage(
          source: ImageSource.gallery,
          imageQuality: 80,
          maxWidth: 1800,
        ),
      };
      if (f == null) return;
      if (await f.length() > 8388608 || _mime(f) == null) {
        throw const FormatException('JPEG, PNG, WebP ≤ 8 MiB');
      }
      if (mounted) {
        setState(() {
          photo = f;
          error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  Future<void> submit() async {
    final s = AppStrings.of(context);
    final label = name.text.trim();
    if (photo == null) {
      setState(() => error = s['quickAddPhotoRequired']);
      return;
    }
    if (label.length < 2) {
      setState(() => error = s['quickAddNameRequired']);
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final f = photo!;
      final dataUrl =
          'data:${_mime(f)};base64,${base64Encode(await f.readAsBytes())}';
      final suggestion = await widget.api.call(
        'inventory.suggestProduct',
        mutation: true,
        input: {'image': dataUrl, 'name': label},
      );
      final created = await widget.api.call(
        'inventory.createProductFromPhoto',
        mutation: true,
        input: {
          'image': dataUrl,
          'name': label,
          if (suggestion is Map) 'suggestion': suggestion,
        },
      ) as Map;
      if (!mounted) return;
      // Réception immédiate : on saisit la quantité arrivée dans le stock.
      final receipt = await _askInitialQuantity(s);
      if (!mounted) return;
      if (receipt != null && receipt.quantity > 0) {
        try {
          await widget.api.recordMovement({
            'operationId': const Uuid().v4(),
            'productId': created['id'],
            'action': 'receipt',
            'quantity': receipt.quantity,
            'lotCode': null,
            'serialCodes': <String>[],
            'fromLocationId': null,
            'toLocationId': receipt.locationId,
            'reference': null,
            'note': null,
            'productCode': created['code'],
          });
          if (mounted) {
            ScaffoldMessenger.of(
              context,
            ).showSnackBar(SnackBar(content: Text(s['quickAddQtySaved'])));
          }
        } catch (e) {
          // La fiche s'ouvre quand même : la réception pourra être ressaisie.
          if (mounted) await _showReceiptFailure(s, e);
        }
      }
      if (!mounted) return;
      setState(() => busy = false);
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => ProductPage(
            widget.api,
            true,
            Map<String, dynamic>.from(created),
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      final message = e.toString();
      setState(() {
        busy = false;
        error = message.contains('AI_KEY_REQUIRED')
            ? s['quickAddAiKeyMissing']
            : message;
      });
    }
  }

  /// Demande la quantité reçue (et l'emplacement de destination) juste après
  /// la création par l'IA. Retourne null quand l'opérateur préfère saisir
  /// plus tard.
  Future<_InitialReceipt?> _askInitialQuantity(AppStrings s) async {
    final qty = TextEditingController(text: '1');
    String? locationId;
    final showLocations = locationsEnabled && locations.isNotEmpty;
    final value = await showDialog<_InitialReceipt>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(s['quickAddQtyTitle']),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                s['quickAddQtyHint'],
                style: const TextStyle(color: Color(0xFF758197), height: 1.3),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: qty,
                keyboardType: TextInputType.number,
                autofocus: true,
                decoration: InputDecoration(
                  labelText: s['quickAddQtyLabel'],
                  prefixIcon: const Icon(Icons.inventory_2_outlined),
                ),
              ),
              if (showLocations) ...[
                const SizedBox(height: 12),
                DropdownButtonFormField<String?>(
                  initialValue: locationId,
                  items: [
                    DropdownMenuItem<String?>(
                      value: null,
                      child: Text(s['notSpecified']),
                    ),
                    ...locations.map(
                      (l) => DropdownMenuItem<String?>(
                        value: l['id'].toString(),
                        child: Text('${l['code']} · ${l['name']}'),
                      ),
                    ),
                  ],
                  onChanged: (v) => setDialogState(() => locationId = v),
                  decoration: InputDecoration(
                    labelText: s['destinationLocation'],
                    prefixIcon: const Icon(Icons.place_outlined),
                  ),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(s['quickAddQtySkip']),
            ),
            FilledButton(
              onPressed: () {
                final parsed = int.tryParse(qty.text.trim());
                Navigator.of(ctx).pop(
                  _InitialReceipt(
                    quantity: parsed == null || parsed < 1
                        ? 0
                        : parsed.clamp(1, 100000),
                    locationId: locationId,
                  ),
                );
              },
              child: Text(s['quickAddQtySave']),
            ),
          ],
        ),
      ),
    );
    qty.dispose();
    return value;
  }

  /// Confirmation explicite quand la réception n'a pas pu être enregistrée.
  Future<void> _showReceiptFailure(AppStrings s, Object cause) async {
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: const Icon(Icons.error_outline, color: Colors.deepOrange),
        title: Text(s['quickAddQtyFailedTitle']),
        content: Text('${s['quickAddQtyFailed']}\n\n$cause'),
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(s['quickAddQtyFailedOk']),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(s['quickAdd'])),
      body: AbsorbPointer(
        absorbing: busy,
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            Text(
              s['quickAddHint'],
              style: const TextStyle(color: Color(0xFF758197), height: 1.35),
            ),
            const SizedBox(height: 14),
            GestureDetector(
              onTap: busy ? null : () => pick('camera'),
              child: Container(
                height: 220,
                width: double.infinity,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: const Color(0xFFEAF2FC),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: photo == null
                    ? Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(
                            Icons.add_a_photo_outlined,
                            color: Color(0xFF2588D8),
                            size: 44,
                          ),
                          const SizedBox(height: 8),
                          Text(s['quickAddTakePhoto']),
                        ],
                      )
                    : Image.file(
                        File(photo!.path),
                        fit: BoxFit.contain,
                      ),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: busy ? null : () => pick('camera'),
                    icon: const Icon(Icons.photo_camera_outlined),
                    label: Text(s['quickAddCamera']),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: busy ? null : () => pick('gallery'),
                    icon: const Icon(Icons.photo_library_outlined),
                    label: Text(s['quickAddGallery']),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            TextField(
              controller: name,
              maxLength: 160,
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => submit(),
              decoration: InputDecoration(
                labelText: s['quickAddName'],
                prefixIcon: const Icon(Icons.label_outline),
              ),
            ),
            if (error != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Text(
                  error!,
                  style: const TextStyle(color: Colors.deepOrange),
                ),
              ),
            if (busy) const LinearProgressIndicator(),
            const SizedBox(height: 8),
            FilledButton.icon(
              onPressed: busy ? null : submit,
              icon: const Icon(Icons.auto_awesome),
              label: Text(s['quickAddSubmit']),
            ),
          ],
        ),
      ),
    );
  }
}

/// Quantité et emplacement choisis pour la réception initiale.
class _InitialReceipt {
  const _InitialReceipt({required this.quantity, this.locationId});
  final int quantity;
  final String? locationId;
}
