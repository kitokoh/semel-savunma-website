import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'stock_api.dart';
import 'app_strings.dart';

class ActivityButton extends StatefulWidget {
  final StockApi api;
  const ActivityButton({super.key, required this.api});
  @override
  State<ActivityButton> createState() => _ActivityButtonState();
}

class _ActivityButtonState extends State<ActivityButton> {
  Timer? timer;
  bool busy = false, failed = false, fresh = false;
  List<Map> rows = [];
  static const kinds = [
    'account',
    'request',
    'return',
    'order',
    'offer',
    'status',
    'file',
  ];
  static const labels = {
    'fr': [
      'Compte créé',
      'Demande reçue',
      'Demande de retour',
      'Commande',
      'Devis envoyé',
      'Suivi de commande',
      'Document ajouté',
      'Activité',
    ],
    'en': [
      'New account',
      'New request',
      'Return request',
      'New order',
      'Quote sent',
      'Order update',
      'New document',
      'Activity',
    ],
    'tr': [
      'Yeni hesap',
      'Yeni talep',
      'İade talebi',
      'Yeni sipariş',
      'Teklif gönderildi',
      'Sipariş durumu',
      'Yeni belge',
      'Etkinlik',
    ],
    'uk': [
      'Новий акаунт',
      'Запит',
      'Повернення',
      'Замовлення',
      'Пропозиція',
      'Статус замовлення',
      'Документ',
      'Події',
    ],
  };
  @override
  void initState() {
    super.initState();
    refresh();
    timer = Timer.periodic(const Duration(minutes: 1), (_) => refresh());
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  Future<void> refresh() async {
    if (busy) return;
    busy = true;
    try {
      final data = (await widget.api.call('activity') as List)
          .whereType<Map>()
          .toList();
      if (mounted) {
        setState(() {
          fresh =
              fresh ||
              (data.isNotEmpty &&
                  (rows.isEmpty || rows.first['at'] != data.first['at']));
          rows = data;
          failed = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          failed = true;
          rows = [];
        });
      }
    } finally {
      busy = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final words = labels[AppStrings.of(context).locale] ?? labels['en']!;
    return IconButton(
      tooltip: words.last,
      icon: Icon(fresh ? Icons.notifications_active : Icons.history),
      onPressed: () async {
        await refresh();
        if (!context.mounted) return;
        setState(() {
          fresh = false;
        });
        showModalBottomSheet<void>(
          context: context,
          builder: (ctx) => SafeArea(
            child: ListView(
              shrinkWrap: true,
              children: [
                ListTile(
                  title: Text(words.last),
                  trailing: Text(failed ? '!' : '${rows.length}'),
                ),
                for (final r in rows)
                  if (kinds.contains(r['kind']))
                    ListTile(
                      title: Text(words[kinds.indexOf(r['kind'] as String)]),
                      subtitle: Text(
                        "${r['ref'] ?? ''}  ${DateTime.parse(r['at'] as String).toLocal().toString().split('.').first}",
                      ),
                    ),
              ],
            ),
          ),
        );
      },
    );
  }
}
