import 'package:material_ui/material_ui.dart';

import 'app_strings.dart';
import 'catalog.dart';
import 'client_dossiers.dart';
import 'push_notifications.dart';
import 'stock_api.dart';

/// Boîte de réception client (#161, lot X).
///
/// Source unique pour le web (`client/src/components/ClientNotificationBell.tsx`)
/// et le mobile : mêmes libellés par langue, même calcul du compteur non lu,
/// même plafond `99+`, même appel `clientPush.acknowledge {id, event: 'read'}`
/// déclenché sans ouvrir la notification.
class ClientInbox extends StatefulWidget {
  const ClientInbox({super.key, required this.api, required this.settings});
  final StockApi api;
  final Widget settings;

  @override
  State<ClientInbox> createState() => _ClientInboxState();
}

class _ClientInboxState extends State<ClientInbox> {
  /// Libellés de la boîte de réception, langue par langue.
  ///
  /// Repris mot pour mot de `client/src/components/ClientNotificationBell.tsx`
  /// (`copy`) afin que le web et le mobile affichent le même texte.
  static const copy = <String, Map<String, String>>{
    'fr': {
      'title': 'Notifications',
      'empty': 'Aucune notification pour le moment.',
      'refresh': 'Actualiser',
      'unavailable': 'Impossible de charger les notifications.',
      'retry': 'Réessayer',
      'notSynced': 'Lecture non synchronisée',
      'preferences': 'Préférences',
      'unread': 'non lues',
      'read': 'Marquer comme lue',
      'loading': 'Chargement des notifications',
      'announcements': 'Nouveautés et offres SEMEL',
    },
    'en': {
      'title': 'Notifications',
      'empty': 'No notifications yet.',
      'refresh': 'Refresh',
      'unavailable': 'Notifications could not be loaded.',
      'retry': 'Retry',
      'notSynced': 'Read status not synced',
      'preferences': 'Preferences',
      'unread': 'unread',
      'read': 'Mark as read',
      'loading': 'Loading notifications',
      'announcements': 'SEMEL news and offers',
    },
    'tr': {
      'title': 'Bildirimler',
      'empty': 'Henüz bildirim yok.',
      'refresh': 'Yenile',
      'unavailable': 'Bildirimler yüklenemedi.',
      'retry': 'Yeniden dene',
      'notSynced': 'Okundu bilgisi eşitlenemedi',
      'preferences': 'Tercihler',
      'unread': 'okunmamış',
      'read': 'Okundu olarak işaretle',
      'loading': 'Bildirimler yükleniyor',
      'announcements': 'SEMEL haber ve teklifleri',
    },
    'uk': {
      'title': 'Сповіщення',
      'empty': 'Поки що сповіщень немає.',
      'refresh': 'Оновити',
      'unavailable': 'Не вдалося завантажити сповіщення.',
      'retry': 'Повторити',
      'notSynced': 'Статус читання не синхронізовано',
      'preferences': 'Налаштування',
      'unread': 'непрочитаних',
      'read': 'Позначити як прочитане',
      'loading': 'Завантаження сповіщень',
      'announcements': 'Новини та пропозиції SEMEL',
    },
    'ru': {
      'title': 'Уведомления',
      'empty': 'Уведомлений пока нет.',
      'refresh': 'Обновить',
      'unavailable': 'Не удалось загрузить уведомления.',
      'retry': 'Повторить',
      'notSynced': 'Статус прочтения не синхронизирован',
      'preferences': 'Настройки',
      'unread': 'непрочитанных',
      'read': 'Отметить как прочитанное',
      'loading': 'Загрузка уведомлений',
      'announcements': 'Новости и предложения SEMEL',
    },
    'ar': {
      'title': 'الإشعارات',
      'empty': 'لا توجد إشعارات حاليًا.',
      'refresh': 'تحديث',
      'unavailable': 'تعذر تحميل الإشعارات.',
      'retry': 'إعادة المحاولة',
      'notSynced': 'لم تتم مزامنة حالة القراءة',
      'preferences': 'الإعدادات',
      'unread': 'غير مقروءة',
      'read': 'وضع علامة مقروء',
      'loading': 'جارٍ تحميل الإشعارات',
      'announcements': 'أخبار وعروض SEMEL',
    },
  };
  static const consentCopy = {
    'fr':
        'J’accepte de recevoir les offres commerciales et nouveautés SEMEL. Je peux retirer ce consentement à tout moment.',
    'en':
        'I agree to receive SEMEL commercial offers and news. I can withdraw this consent at any time.',
    'tr':
        'SEMEL ticari teklif ve yeniliklerini almayı kabul ediyorum. Bu onayı istediğim zaman geri çekebilirim.',
    'uk':
        'Я погоджуюся отримувати комерційні пропозиції та новини SEMEL. Згоду можна відкликати будь-коли.',
    'ru':
        'Я согласен получать коммерческие предложения и новости SEMEL. Согласие можно отозвать в любой момент.',
    'ar':
        'أوافق على تلقي العروض التجارية وأخبار SEMEL. يمكنني سحب هذا الموافقة في أي وقت.',
  };

  /// Langue active, avec repli français comme le reste de l'application.
  String get locale {
    final code = AppStrings.of(context).locale;
    return copy.containsKey(code) ? code : 'fr';
  }

  Map<String, String> get labels => copy[locale]!;
  String get consentLabel => consentCopy[locale] ?? consentCopy['fr']!;
  List<Map<String, dynamic>>? entries;
  bool? subscribed;
  bool? consent;
  bool saving = false;
  bool failed = false;
  int request = 0;

  /// Notifications dont l'acquittement « read » est en cours d'envoi.
  final Set<String> _pending = <String>{};

  /// Notifications déjà acquittées dans cette boîte : un double appui ne
  /// renvoie pas un second `clientPush.acknowledge`.
  final Set<String> _settled = <String>{};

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
      if (mounted) _warn(labels['unavailable']!);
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
      if (mounted) _warn(labels['unavailable']!);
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
        _warn(labels['unavailable']!);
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
      if (mounted) _warn(labels['unavailable']!);
    }
  }

  /// Marque une notification comme lue sans ouvrir son contenu.
  ///
  /// Un double appui (ou un appui pendant l'envoi) ne produit qu'un seul
  /// acquittement : l'identifiant est réservé dans [_pending] jusqu'à la
  /// réponse du serveur. Une notification déjà lue n'est jamais réacquittée.
  Future<bool> _markRead(Map<String, dynamic> row) async {
    final id = row['id'];
    if (id is! String || id.isEmpty) return false;
    if (row['openedAt'] != null || _settled.contains(id)) return true;
    if (!_pending.add(id)) return false;
    try {
      final ok = await widget.api.call(
        'clientPush.acknowledge',
        mutation: true,
        input: {'id': id, 'event': 'read'},
      );
      if (!mounted) return false;
      if (ok == true) {
        setState(() {
          row['openedAt'] = true;
          _settled.add(id);
        });
        return true;
      }
      _warn(labels['notSynced']!);
      return false;
    } catch (_) {
      if (mounted) _warn(labels['notSynced']!);
      return false;
    } finally {
      _pending.remove(id);
    }
  }

  /// Appui sur le corps de la notification : elle est lue puis ouverte.
  Future<void> _openRow(Map<String, dynamic> row) async {
    final id = row['id'];
    if (id is String && _pending.contains(id)) return;
    await _markRead(row);
    if (!mounted) return;
    if (row['dossierId'] is String) {
      await openClientDossier(context, widget.api, row['dossierId'] as String);
      if (mounted) await _reload();
    } else if (row['productCode'] is String) {
      await _openProduct(row['productCode'] as String);
    }
  }

  /// Nombre de notifications non lues de la boîte courante.
  int get unreadCount =>
      (entries ?? const <Map<String, dynamic>>[])
          .where((row) => row['openedAt'] == null)
          .length;

  /// Badge du compteur : `N` jusqu'à 99, `99+` au-delà, vide à zéro.
  static String badgeLabel(int unread) {
    if (unread <= 0) return '';
    return unread > 99 ? '99+' : '$unread';
  }

  String _created(Map<String, dynamic> row) {
    final value = row['createdAt'];
    if (value is! String) return '';
    final parsed = DateTime.tryParse(value);
    if (parsed == null) return value;
    final local = parsed.toLocal();
    String two(int n) => n.toString().padLeft(2, '0');
    return '${two(local.day)}/${two(local.month)}/${local.year} ${two(local.hour)}:${two(local.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    final c = labels;
    final unread = unreadCount;
    final badge = badgeLabel(unread);
    return Scaffold(
      appBar: AppBar(
        title: Text(c['title']!),
        actions: [
          if (unread > 0)
            Center(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Semantics(
                  label: '$unread ${c['unread']}',
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.error,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      badge,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: Theme.of(context).colorScheme.onError,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          IconButton(
            tooltip: c['refresh']!,
            onPressed: _reload,
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: c['preferences']!,
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => widget.settings),
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SwitchListTile(
            title: Text(c['announcements']!),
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
            TextButton(
              onPressed: _reload,
              child: Text('${c['unavailable']} · ${c['retry']}'),
            )
          else if (entries == null)
            Center(child: Text(c['loading']!))
          else if (entries!.isEmpty)
            Center(child: Text(c['empty']!))
          else ...[
            if (unread > 0)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                  '$unread ${c['unread']}',
                  style: Theme.of(context).textTheme.labelLarge,
                ),
              ),
            for (final row in entries!) _row(row, c),
          ],
        ],
      ),
    );
  }

  Widget _row(Map<String, dynamic> row, Map<String, String> c) {
    final id = row['id'];
    final opened = row['openedAt'] != null;
    final busy = id is String && _pending.contains(id);
    final created = _created(row);
    final leading = Icon(
      opened ? Icons.drafts_outlined : Icons.mark_email_unread,
    );
    final readAction = IconButton(
      tooltip: c['read']!,
      icon: const Icon(Icons.done_all),
      onPressed: opened || busy ? null : () => _markRead(row),
    );
    if (row['dossierId'] is String) {
      return Card(
        key: ValueKey(id),
        child: ListTile(
          leading: leading,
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
              Text(created),
            ],
          ),
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [readAction, const Icon(Icons.chevron_right)],
          ),
          onTap: () => _openRow(row),
        ),
      );
    }
    if (row['productCode'] is String) {
      return Card(
        key: ValueKey(id),
        child: ListTile(
          leading: leading,
          title: Text(row['title'] as String),
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [Text(row['body'] as String), Text(created)],
          ),
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [readAction, const Icon(Icons.chevron_right)],
          ),
          onTap: () => _openRow(row),
        ),
      );
    }
    return Card(
      key: ValueKey(id),
      child: ExpansionTile(
        leading: leading,
        title: Text(row['title'] as String),
        subtitle: Text(created),
        trailing: readAction,
        onExpansionChanged: (open) {
          if (open) _markRead(row);
        },
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Text(row['body'] as String),
          ),
        ],
      ),
    );
  }
}
