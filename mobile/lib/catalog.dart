import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import 'package:printing/printing.dart';
import 'package:uuid/uuid.dart';
import 'package:video_player/video_player.dart';

import 'stock_api.dart';
import 'app_strings.dart';
import 'product_label.dart';
import 'quick_add.dart';

class CatalogButton extends StatelessWidget {
  const CatalogButton({super.key, required this.api, this.edit = false});
  final StockApi api;
  final bool edit;
  @override
  Widget build(BuildContext context) => IconButton(
    icon: Icon(edit ? Icons.edit_note : Icons.storefront),
    tooltip: AppStrings.of(context)['searchCatalog'],
    onPressed: () =>
        Navigator.of(context)
            .push(MaterialPageRoute(builder: (_) => Catalog(api, edit))),
  );
}

class Catalog extends StatefulWidget {
  const Catalog(this.api, this.edit, {super.key, this.initialBarcode});
  final StockApi api;
  final bool edit;
  final String? initialBarcode;
  @override
  State<Catalog> createState() => _Catalog();
}

class _Catalog extends State<Catalog> {
  int page = 1, total = 0;
  String term = '';
  List rows = [];
  bool loading = false;
  String? error;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    if (loading) return;
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final data = await widget.api.call(
        widget.edit ? 'inventory.catalog' : 'products.paged',
        input: {'term': term, 'page': page},
      ) as Map;
      rows = data['items'] as List;
      total = data['total'] as int;
    } catch (e) {
      error = e.toString();
    }
    if (mounted) setState(() => loading = false);
  }

  Future<void> open(Map row) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ProductPage(widget.api, widget.edit, {
          ...Map<String, dynamic>.from(row),
          if (row.isEmpty && widget.initialBarcode != null)
            'barcode': widget.initialBarcode,
        }),
      ),
    );
    if (mounted && widget.edit) await load();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    final suffix = lang[0].toUpperCase() + lang.substring(1);
    return Scaffold(
      appBar: AppBar(
        title: Text(s['product']),
        actions: [
          if (widget.edit)
            IconButton(
              tooltip: s['quickAdd'],
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => QuickAddPage(api: widget.api)),
              ),
              icon: const Icon(Icons.auto_awesome),
            ),
          if (widget.edit)
            IconButton(onPressed: () => open({}), icon: const Icon(Icons.add)),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              maxLength: 80,
              decoration: InputDecoration(labelText: s['searchCatalog']),
              onSubmitted: loading
                  ? null
                  : (v) {
                      term = v;
                      page = 1;
                      load();
                    },
            ),
          ),
          if (loading) const LinearProgressIndicator(),
          if (error != null) TextButton(onPressed: load, child: Text(error!)),
          Expanded(
            child: ListView.builder(
              itemCount: rows.length,
              itemBuilder: (_, i) {
                final p = rows[i] as Map;
                final image = _displayPhoto(p);
                return ListTile(
                  leading: image != null
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: Image.network(
                            widget.api.absoluteUrl(image),
                            width: 48,
                            height: 48,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const Icon(
                              Icons.precision_manufacturing_outlined,
                            ),
                          ),
                        )
                      : const Icon(Icons.precision_manufacturing_outlined),
                  title: Text(
                    (p['name' + suffix] ??
                            p['nameEn'] ??
                            p['nameFr'] ??
                            p['code'])
                        .toString(),
                  ),
                  subtitle: Text(
                    [
                          p['code'],
                          p['barcode'],
                          p['stockCode'],
                          p['nsn'],
                          p['partNumber'],
                        ]
                        .where((value) => value != null && '$value'.isNotEmpty)
                        .join(' · '),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  onTap: () => open(p),
                );
              },
            ),
          ),
          SafeArea(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton(
                  onPressed: loading || page == 1
                      ? null
                      : () {
                          page--;
                          load();
                        },
                  icon: const Icon(Icons.chevron_left),
                ),
                Text('$page / ${(total / 24).ceil()}'),
                IconButton(
                  onPressed: loading || page * 24 >= total
                      ? null
                      : () {
                          page++;
                          load();
                        },
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class ProductPage extends StatefulWidget {
  const ProductPage(this.api, this.edit, this.data, {super.key});
  final StockApi api;
  final bool edit;
  final Map<String, dynamic> data;
  @override
  State<ProductPage> createState() => _ProductPage();
}

// Never copy a server-provided preview into the editable image field.
String? _displayPhoto(Map product) {
  final image = product['imageKey']?.toString();
  if (image != null && image.trim().isNotEmpty) return image;
  final preview = product['previewImageKey']?.toString();
  return preview == null || preview.isEmpty ? null : preview;
}

class _ProductPage extends State<ProductPage> {
  static const fields = [
    'code',
    'stockCode',
    'barcode',
    'nsn',
    'partNumber',
    'platform',
    'material',
    'nameTr',
    'nameFr',
    'nameEn',
    'nameAr',
    'nameRu',
    'nameUk',
    'specTr',
    'specFr',
    'specEn',
    'specAr',
    'specRu',
    'specUk',
    'imageKey',
    'sortOrder',
  ];
  static const categories = [
    'hydraulique',
    'mecanique',
    'electromecanique',
    'transmission',
    'structure',
    'logiciel',
  ];
  final files = <XFile>[];
  final picker = ImagePicker();
  late final p = widget.data;
  late final media = widget.api.call('cms.publicMedia');
  bool busy = false;
  String? error;
  Future<void> pick(String source) async {
    try {
      final XFile? f = switch (source) {
        'camera' => await picker.pickImage(
          source: ImageSource.camera,
          imageQuality: 80,
          maxWidth: 1800,
        ),
        'video' => await picker.pickVideo(
          source: ImageSource.camera,
          maxDuration: const Duration(seconds: 10),
        ),
        _ => await picker.pickMedia(imageQuality: 80, maxWidth: 1800),
      };
      if (f == null) return;
      if (await f.length() > 8388608 || mime(f) == null)
        throw const FormatException('JPEG, PNG, WebP, MP4 ≤ 8 MiB');
      if (mounted)
        setState(() {
          files.add(f);
          error = null;
        });
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  void generateBarcode() {
    p['barcode'] =
        'SEM-${Uuid().v4().replaceAll('-', '').substring(0, 12).toUpperCase()}';
    setState(() {});
  }

  String? mime(XFile f) => const {
    'mp4': 'video/mp4',
    'jpeg': 'image/jpeg',
    'jpg': 'image/jpeg',
    'png': 'image/png',
    'webp': 'image/webp',
  }[f.name.split('.').last.toLowerCase()];
  Future<void> save() async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final product = <String, dynamic>{
        for (final k in fields) k: p[k]?.toString().trim(),
        'category': p['category'] ?? categories.first,
        'active': p['active'] ?? false,
      };
      product.removeWhere((k, v) => v == null);
      for (final key in product.keys.toList()) {
        if (product[key] == '' && key != 'sortOrder') product[key] = null;
      }
      if (product['sortOrder'] == '') product['sortOrder'] = '0';
      product['sortOrder'] = int.parse(product['sortOrder'] ?? '0');
      final saved = await widget.api.call(
        'inventory.saveProduct',
        mutation: true,
        input: {if (p['id'] != null) 'id': p['id'], 'product': product},
      ) as Map;
      p['id'] = saved['id'];
      var primaryImageAdded = false;
      while (files.isNotEmpty) {
        final f = files.first;
        final uploaded = await widget.api.call(
          'inventory.attachMedia',
          mutation: true,
          input: {
            'id': p['id'],
            'filename': f.name,
            'contentType': mime(f),
            'dataBase64': base64Encode(await f.readAsBytes()),
          },
        ) as Map;
        if (mime(f)?.startsWith('image/') == true &&
            (p['imageKey'] == null || p['imageKey'].toString().isEmpty)) {
          p['imageKey'] = uploaded['url'];
          product['imageKey'] = uploaded['url'];
          primaryImageAdded = true;
        }
        files.removeAt(0);
      }
      if (primaryImageAdded) {
        await widget.api.call(
          'inventory.saveProduct',
          mutation: true,
          input: {'id': p['id'], 'product': product},
        );
      }
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (mounted)
        setState(() {
          busy = false;
          error = e.toString();
        });
    }
  }

  Future<void> _sharePdf(Future<Uint8List> Function() build, String name) async {
    try {
      final bytes = await build();
      await Printing.sharePdf(bytes: bytes, filename: name);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final lang = Localizations.localeOf(context).languageCode;
    return Scaffold(
      appBar: AppBar(title: Text(p['code'] ?? s['product'])),
      body: AbsorbPointer(
        absorbing: busy,
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            if ((p['code']?.toString().trim() ?? '').isNotEmpty)
              Wrap(
              spacing: 10,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: () => _sharePdf(
                    () => buildBarcodePdf(p),
                    'semel-barcode-${p['code'] ?? 'piece'}.pdf',
                  ),
                  icon: const Icon(Icons.qr_code_2),
                  label: Text(s['downloadBarcode']),
                ),
                OutlinedButton.icon(
                  onPressed: () => _sharePdf(
                    () => buildProductPlatePdf(p, locale: lang),
                    'semel-plaque-${p['code'] ?? 'piece'}.pdf',
                  ),
                  icon: const Icon(Icons.badge_outlined),
                  label: Text(s['downloadPlate']),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (!widget.edit) ...[
              Builder(
                builder: (context) {
                  final lang = Localizations.localeOf(context).languageCode;
                  final suffix = lang[0].toUpperCase() + lang.substring(1);
                  final name =
                      p['name$suffix'] ??
                      p['nameEn'] ??
                      p['nameTr'] ??
                      p['nameFr'] ??
                      p['code'];
                  final spec =
                      p['spec$suffix'] ??
                      p['specEn'] ??
                      p['specTr'] ??
                      p['specFr'];
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name.toString(),
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 5),
                      Text('${s['productCode']}: ${p['code'] ?? '—'}'),
                      if (p['stockCode'] != null)
                        Text('${s['stockCode']}: ${p['stockCode']}'),
                      if (p['barcode'] != null)
                        Text('${s['barcode']}: ${p['barcode']}'),
                      if (p['nsn'] != null) Text('NSN: ${p['nsn']}'),
                      if (p['partNumber'] != null)
                        Text('P/N: ${p['partNumber']}'),
                      if (p['platform'] != null)
                        Text('${s['platform']}: ${p['platform']}'),
                      if (spec != null &&
                          spec.toString().trim().isNotEmpty) ...[
                        const SizedBox(height: 12),
                        Text(spec.toString()),
                      ],
                      const SizedBox(height: 14),
                      _ProductPhoto(
                        url: _displayPhoto(p),
                        api: widget.api,
                        height: 260,
                      ),
                    ],
                  );
                },
              ),
              FutureBuilder(
                future: media,
                builder: (context, snapshot) {
                  if (snapshot.hasError) return Text(snapshot.error.toString());
                  if (!snapshot.hasData) return const LinearProgressIndicator();
                  return Column(
                    children: [
                      for (final m in snapshot.data as List)
                        if (m['folder'] ==
                                'produit-${p['stockCode'] ?? p['code']}' &&
                            m['url'] != _displayPhoto(p))
                          m['contentType'] == 'video/mp4'
                              ? ClipPlayer(widget.api.absoluteUrl(m['url']))
                              : Padding(
                                  padding: const EdgeInsets.only(top: 12),
                                  child: _ProductPhoto(
                                    url: m['url']?.toString(),
                                    api: widget.api,
                                    height: 220,
                                  ),
                                ),
                    ],
                  );
                },
              ),
            ] else ...[
              for (final k in fields.where((key) => key != 'barcode'))
                TextFormField(
                  initialValue: p[k]?.toString(),
                  decoration: InputDecoration(labelText: k),
                  onChanged: (v) => p[k] = v,
                ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: TextFormField(
                      key: ValueKey('barcode-${p['barcode'] ?? ''}'),
                      initialValue: p['barcode']?.toString(),
                      decoration: InputDecoration(labelText: s['barcode']),
                      onChanged: (v) => p['barcode'] = v,
                    ),
                  ),
                  IconButton(
                    tooltip: s['generateBarcode'],
                    onPressed: generateBarcode,
                    icon: const Icon(Icons.qr_code_2),
                  ),
                ],
              ),
              DropdownButtonFormField<String>(
                initialValue: p['category'] ?? categories.first,
                items: [
                  for (final c in categories)
                    DropdownMenuItem(value: c, child: Text(c)),
                ],
                onChanged: (v) => p['category'] = v,
              ),
              SwitchListTile(
                title: Text(s['published']),
                value: p['active'] ?? false,
                onChanged: (v) => setState(() => p['active'] = v),
              ),
              if (files.length < 8)
                Row(
                  children: [
                    for (final entry in {
                      'camera': Icons.photo_camera,
                      'video': Icons.videocam,
                      'gallery': Icons.photo_library,
                    }.entries)
                      IconButton(
                        onPressed: () => pick(entry.key),
                        icon: Icon(entry.value),
                      ),
                  ],
                ),
              for (final f in files)
                Card(
                  child: ListTile(
                    leading: mime(f)?.startsWith('image/') == true
                        ? ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Image.file(
                              File(f.path),
                              width: 54,
                              height: 54,
                              fit: BoxFit.cover,
                            ),
                          )
                        : const Icon(Icons.video_file_outlined, size: 34),
                    title: Text(
                      f.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(
                      '${(File(f.path).lengthSync() / 1024 / 1024).toStringAsFixed(1)} MiB',
                    ),
                    trailing: IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => setState(() => files.remove(f)),
                    ),
                  ),
                ),
              if (error != null) Text(error!),
              if (busy) const LinearProgressIndicator(),
              FilledButton(onPressed: save, child: Text(s['saveProduct'])),
            ],
          ],
        ),
      ),
    );
  }
}

class _ProductPhoto extends StatelessWidget {
  const _ProductPhoto({
    required this.url,
    required this.api,
    required this.height,
  });

  final String? url;
  final StockApi api;
  final double height;

  @override
  Widget build(BuildContext context) {
    final imageUrl = url == null || url!.isEmpty ? null : api.absoluteUrl(url!);
    return GestureDetector(
      onTap: imageUrl == null
          ? null
          : () => showDialog<void>(
              context: context,
              builder: (context) => Dialog.fullscreen(
                child: Scaffold(
                  backgroundColor: const Color(0xFF10141B),
                  appBar: AppBar(
                    backgroundColor: const Color(0xFF10141B),
                    foregroundColor: Colors.white,
                    leading: IconButton(
                      tooltip: AppStrings.of(context)['close'],
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.close),
                    ),
                  ),
                  body: Center(
                    child: InteractiveViewer(
                      minScale: 1,
                      maxScale: 8,
                      child: Image.network(
                        imageUrl,
                        fit: BoxFit.contain,
                        errorBuilder: (_, _, _) => const Icon(
                          Icons.broken_image_outlined,
                          color: Colors.white54,
                          size: 60,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
      child: Container(
        height: height,
        width: double.infinity,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: const Color(0xFFEAF2FC),
          borderRadius: BorderRadius.circular(16),
        ),
        child: imageUrl == null
            ? const Icon(
                Icons.precision_manufacturing_outlined,
                color: Color(0xFF2588D8),
                size: 54,
              )
            : Stack(
                fit: StackFit.expand,
                children: [
                  Image.network(
                    imageUrl,
                    fit: BoxFit.contain,
                    errorBuilder: (_, _, _) => const Icon(
                      Icons.broken_image_outlined,
                      color: Color(0xFF758197),
                      size: 48,
                    ),
                  ),
                  const Positioned(
                    right: 10,
                    bottom: 10,
                    child: CircleAvatar(
                      radius: 16,
                      backgroundColor: Color(0xCC14264B),
                      child: Icon(
                        Icons.zoom_in_rounded,
                        color: Colors.white,
                        size: 19,
                      ),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

class ClipPlayer extends StatefulWidget {
  const ClipPlayer(this.url, {super.key});
  final String url;
  @override
  State<ClipPlayer> createState() => _ClipPlayer();
}

class _ClipPlayer extends State<ClipPlayer> {
  late final player = VideoPlayerController.networkUrl(Uri.parse(widget.url));
  late final ready = player.initialize();
  @override
  void dispose() {
    player.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: ready,
    builder: (_, snapshot) {
      if (snapshot.hasError) return Text(snapshot.error.toString());
      if (snapshot.connectionState != ConnectionState.done)
        return const LinearProgressIndicator();
      return Column(
        children: [
          AspectRatio(
            aspectRatio: player.value.aspectRatio,
            child: VideoPlayer(player),
          ),
          VideoProgressIndicator(player, allowScrubbing: true),
          IconButton(
            icon: const Icon(Icons.play_arrow),
            onPressed: () =>
                player.value.isPlaying ? player.pause() : player.play(),
          ),
        ],
      );
    },
  );
}
