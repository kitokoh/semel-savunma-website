import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';

import 'package:material_ui/material_ui.dart';

import 'stock_api.dart';
import 'app_strings.dart';

const activityChannel = MethodChannel('semel/activity');

int activityStamp(List rows) => rows.isEmpty
    ? 0
    : DateTime.parse(rows.first['at'] as String).millisecondsSinceEpoch;

Future<void> disableActivityJob() async {
  if (!Platform.isAndroid) return;
  try {
    await activityChannel.invokeMethod<bool>('disable');
  } on PlatformException {
    // Logout must still clear the account session.
  } on MissingPluginException {
    return;
  }
}

class _BackgroundToggle extends StatefulWidget {
  final int baseline;
  const _BackgroundToggle(this.baseline);
  @override
  State<_BackgroundToggle> createState() => _BackgroundToggleState();
}

class _BackgroundToggleState extends State<_BackgroundToggle> {
  bool? enabled;
  bool busy = false;
  bool failed = false;
  @override
  void initState() {
    super.initState();
    change('enabled');
  }

  Future<void> change(String method) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      final value = await activityChannel.invokeMethod<bool>(
        method,
        widget.baseline,
      );
      if (mounted) {
        setState(() {
          enabled = value ?? false;
          failed = method == 'enable' && enabled != true;
        });
      }
    } catch (_) {
      if (mounted) setState(() => failed = true);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final language = AppStrings.of(context).locale;
    const labels = {
      'fr': ['Alertes en arrière-plan', 'Vérifiez les autorisations Android'],
      'tr': ['Arka plan bildirimleri', 'Android izinlerini kontrol edin'],
      'uk': ['Фонові сповіщення', 'Перевірте дозволи Android'],
      'en': ['Background alerts', 'Check Android permissions'],
    };
    final text = labels[language] ?? labels['en']!;
    return SwitchListTile(
      title: Text(text.first),
      subtitle: failed ? Text(text.last) : null,
      value: enabled ?? false,
      onChanged: busy ? null : (value) => change(value ? 'enable' : 'disable'),
    );
  }
}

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
                if (Platform.isAndroid && !failed && !busy)
                  _BackgroundToggle(activityStamp(rows)),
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
