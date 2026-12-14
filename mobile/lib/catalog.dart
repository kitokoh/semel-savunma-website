import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import 'stock_api.dart';
import 'app_strings.dart';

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
  const Catalog(this.api, this.edit, {super.key});
  final StockApi api;
  final bool edit;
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
        builder: (_) => ProductPage(
          widget.api,
          widget.edit,
          Map<String, dynamic>.from(row),
        ),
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
                return ListTile(
                  title: Text(
                    (p['name' + suffix] ??
                            p['nameEn'] ??
                            p['nameFr'] ??
                            p['code'])
                        .toString(),
                  ),
                  subtitle: Text(p['code']),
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

class _ProductPage extends State<ProductPage> {
  static const fields = [
    'code',
    'stockCode',
    'nsn',
    'partNumber',
    'platform',
    'material',
    'nameTr',
    'nameFr',
    'nameEn',
    'nameAr',
    'nameRu',
    'specTr',
    'specFr',
    'specEn',
    'specAr',
    'specRu',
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
      while (files.isNotEmpty) {
        final f = files.first;
        await widget.api.call(
          'inventory.attachMedia',
          mutation: true,
          input: {
            'id': p['id'],
            'filename': f.name,
            'contentType': mime(f),
            'dataBase64': base64Encode(await f.readAsBytes()),
          },
        );
        files.removeAt(0);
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

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(p['code'] ?? s['product'])),
      body: AbsorbPointer(
        absorbing: busy,
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            if (!widget.edit) ...[
              Text(
                p['nameEn'] ?? p['nameFr'] ?? '',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              Text(p['specEn'] ?? p['specFr'] ?? ''),
              if (p['imageKey'] != null)
                Image.network(widget.api.absoluteUrl(p['imageKey'])),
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
                            m['url'] != p['imageKey'])
                          m['contentType'] == 'video/mp4'
                              ? ClipPlayer(widget.api.absoluteUrl(m['url']))
                              : Image.network(widget.api.absoluteUrl(m['url'])),
                    ],
                  );
                },
              ),
            ] else ...[
              for (final k in fields)
                TextFormField(
                  initialValue: p[k]?.toString(),
                  decoration: InputDecoration(labelText: k),
                  onChanged: (v) => p[k] = v,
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
                ListTile(
                  title: Text(f.name),
                  trailing: IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => setState(() => files.remove(f)),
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
