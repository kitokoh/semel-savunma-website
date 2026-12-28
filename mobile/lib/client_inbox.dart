import 'package:material_ui/material_ui.dart';

import 'app_strings.dart';
import 'catalog.dart';
import 'client_dossiers.dart';
import 'push_notifications.dart';
import 'stock_api.dart';

class ClientInbox extends StatefulWidget {
  const ClientInbox({super.key, required this.api, required this.settings});
  final StockApi api;
  final Widget settings;

  @override
  State<ClientInbox> createState() => _ClientInboxState();
}

class _ClientInboxState extends State<ClientInbox> {
  static const copy = {
    'fr': [
      'Nouveautés et offres SEMEL',
      'Aucune annonce',
      'Actualiser',
      'Service indisponible',
      'Lecture non synchronisée',
      'Préférences',
    ],
    'en': [
      'SEMEL news and offers',
      'No announcements',
      'Refresh',
      'Service unavailable',
      'Read status not synced',
      'Preferences',
    ],
    'tr': [
      'SEMEL haber ve teklifleri',
      'Duyuru yok',
      'Yenile',
      'Hizmet kullanılamıyor',
      'Okundu bilgisi eşitlenemedi',
      'Tercihler',
    ],
    'uk': [
      'Новини та пропозиції SEMEL',
      'Немає оголошень',
      'Оновити',
      'Сервіс недоступний',
      'Статус читання не синхронізовано',
      'Налаштування',
    ],
    'ru': [
      'Новости и предложения SEMEL',
      'Нет уведомлений',
      'Обновить',
      'Сервис недоступен',
      'Статус прочтения не синхронизирован',
      'Настройки',
    ],
    'ar': [
      'أخبار وعروض SEMEL',
      'لا توجد إشعارات',
      'تحديث',
      'الخدمة غير متاحة',
      'لم تتم مزامنة حالة القراءة',
      'الإعدادات',
    ],
  };
  static const consentCopy = {
    'fr': 'J’accepte de recevoir les offres commerciales et nouveautés SEMEL. Je peux retirer ce consentement à tout moment.',
    'en': 'I agree to receive SEMEL commercial offers and news. I can withdraw this consent at any time.',
    'tr': 'SEMEL ticari teklif ve yeniliklerini almayı kabul ediyorum. Bu onayı istediğim zaman geri çekebilirim.',
    'uk': 'Я погоджуюся отримувати комерційні пропозиції та новини SEMEL. Згоду можна відкликати будь-коли.',
  };
  List<String> get labels => copy[AppStrings.of(context).locale] ?? copy['fr']!;
  String get consentLabel =>
      consentCopy[AppStrings.of(context).locale] ?? consentCopy['fr']!;
  List<Map<String, dynamic>>? entries;
  bool? subscribed;
  bool? consent;
  bool saving = false;
  bool failed = false;
  int request = 0;

  @override
  void initState() {
    super.initState();
    PushNotifications.latestMessage.addListener(_reload);
    _reload();
  }

  @override
  void dispose() {
    PushNotifications.latestMessage.removeListener(_reload);
    super.dispose();
  }

  Future<void> _reload() async {
    final current = ++request;
    try {
      final results = await Future.wait([
        widget.api.call('clientPush.inbox'),
        widget.api.call('clientPush.preference'),
        widget.api.call('clientPush.marketingConsent'),
      ]);
      if (!mounted || current != request) return;
      final items = (results[0] as List)
          .map((row) => Map<String, dynamic>.from(row as Map))
          .toList();
      final consentRow = results[2];
      setState(() {
        entries = items;
        if (!saving) subscribed = results[1] == true;
        consent = consentRow is Map && consentRow['consent'] == true;
        failed = false;
      });
    } catch (_) {
      if (mounted && current == request) setState(() => failed = true);
    }
  }

  Future<void> _subscribe(bool value) async {
    setState(() => saving = true);
    try {
      await widget.api.call(
        'clientPush.subscribe',
        mutation: true,
        input: value,
      );
      if (mounted) setState(() => subscribed = value);
    } catch (_) {
      if (mounted) _warn(labels[3]);
    } finally {
      if (mounted) {
        setState(() => saving = false);
        await _reload();
      }
    }
  }

  Future<void> _setConsent(bool value) async {
    setState(() => saving = true);
    try {
      await widget.api.call(
        'clientPush.setMarketingConsent',
        mutation: true,
        input: value,
      );
      if (mounted) setState(() => consent = value);
    } catch (_) {
      if (mounted) _warn(labels[3]);
    } finally {
      if (mounted) {
        setState(() => saving = false);
        await _reload();
      }
    }
  }

  void _warn(String text) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _openProduct(String code) async {
    try {
      final data = await widget.api.call(
        'products.detail',
        input: {'code': code},
      );
      if (!mounted) return;
      final product = data is Map ? data['product'] : null;
      if (product is! Map || product['code'] != code) {
        _warn(labels[3]);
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
    } catch (_) {
      if (mounted) _warn(labels[3]);
    }
  }

  Future<void> _read(Map<String, dynamic> row) async {
    if (row['openedAt'] != null) return;
    try {
      final ok = await widget.api.call(
        'clientPush.acknowledge',
        mutation: true,
        input: {'id': row['id'], 'event': 'read'},
      );
      if (!mounted) return;
      if (ok == true) {
        setState(() => row['openedAt'] = true);
      } else {
        _warn(labels[4]);
      }
    } catch (_) {
      if (mounted) _warn(labels[4]);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = labels;
    return Scaffold(
      appBar: AppBar(
        title: Text(AppStrings.of(context)['notificationSettings']),
        actions: [
          IconButton(
            tooltip: c[2],
            onPressed: _reload,
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: c[5],
            icon: const Icon(Icons.settings_outlined),
            onPressed: () =>
                Navigator.of(context)
                    .push(MaterialPageRoute(builder: (_) => widget.settings)),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SwitchListTile(
            title: Text(c[0]),
            value: subscribed == true,
            onChanged: saving || subscribed == null || failed
                ? null
                : _subscribe,
          ),
          CheckboxListTile(
            title: Text(consentLabel),
            value: consent == true,
            onChanged: saving || consent == null || failed
                ? null
                : (value) => _setConsent(value == true),
          ),
          const Divider(),
          if (failed)
            TextButton(onPressed: _reload, child: Text('${c[3]} · ${c[2]}'))
          else if (entries == null)
            const Center(child: CircularProgressIndicator())
          else if (entries!.isEmpty)
            Center(child: Text(c[1])),
          for (final row in entries ?? <Map<String, dynamic>>[])
            if (row['dossierId'] is String)
              Card(
                key: ValueKey(row['id']),
                child: ListTile(
                  leading: Icon(
                    row['openedAt'] == null
                        ? Icons.mark_email_unread
                        : Icons.drafts_outlined,
                  ),
                  title: Text(row['title'] as String),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(row['body'] as String),
                      if (row['dossierReference'] is String)
                        Text(
                          '${row['dossierReference']}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF2588D8),
                          ),
                        ),
                      Text(
                        DateTime.parse(row['createdAt'] as String)
                            .toLocal()
                            .toString()
                            .split('.')
                            .first,
                      ),
                    ],
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () async {
                    await _read(row);
                    if (!mounted || !context.mounted) return;
                    await openClientDossier(
                      context,
                      widget.api,
                      row['dossierId'] as String,
                    );
                    if (mounted) _reload();
                  },
                ),
              )
            else if (row['productCode'] is String)
              Card(
                key: ValueKey(row['id']),
                child: ListTile(
                  leading: Icon(
                    row['openedAt'] == null
                        ? Icons.mark_email_unread
                        : Icons.drafts_outlined,
                  ),
                  title: Text(row['title'] as String),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(row['body'] as String),
                      Text(
                        DateTime.parse(row['createdAt'] as String)
                            .toLocal()
                            .toString()
                            .split('.')[0],
                      ),
                    ],
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () async {
                    await _read(row);
                    if (mounted) {
                      await _openProduct(row['productCode'] as String);
                    }
                  },
                ),
              )
            else
              Card(
                key: ValueKey(row['id']),
                child: ExpansionTile(
                  leading: Icon(
                    row['openedAt'] == null
                        ? Icons.mark_email_unread
                        : Icons.drafts_outlined,
                  ),
                  title: Text(row['title'] as String),
                  subtitle: Text(
                    DateTime.parse(row['createdAt'] as String)
                        .toLocal()
                        .toString()
                        .split('.')[0],
                  ),
                  onExpansionChanged: (open) {
                    if (open) _read(row);
                  },
                  children: [
                    Padding(
                      padding: const EdgeInsets.all(16),
                      child: Text(row['body'] as String),
                    ),
                  ],
                ),
              ),
        ],
      ),
    );
  }
}
