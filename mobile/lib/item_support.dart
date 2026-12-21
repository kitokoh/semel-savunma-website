import 'package:material_ui/material_ui.dart';

import 'stock_api.dart';
import 'push_notifications.dart';
import 'app_strings.dart';

class ItemSupport extends StatefulWidget {
  const ItemSupport({
    super.key,
    required this.api,
    required this.item,
    required this.order,
  });
  final StockApi api;
  final Map<String, dynamic> item, order;
  @override
  State<ItemSupport> createState() => _ItemSupportState();
}

class _ItemSupportState extends State<ItemSupport> {
  String kind = 'private';
  int rating = 5;
  final message = TextEditingController(),
      qty = TextEditingController(text: '1');
  bool sending = false;
  late Future<List> history;
  Future<List> load() async => await widget.api.call(
    'support.mine',
    input: {'orderId': widget.order['id']},
  ) as List;
  @override
  void initState() {
    super.initState();
    history = load();
    PushNotifications.latestMessage.addListener(onPush);
  }

  void onPush() {
    final data = PushNotifications.latestMessage.value?.data;
    if (data?['kind'] == 'support_reply' &&
        data?['itemId'] == widget.item['id']) {
      refresh();
    }
  }

  @override
  void dispose() {
    PushNotifications.latestMessage.removeListener(onPush);
    message.dispose();
    qty.dispose();
    super.dispose();
  }

  void refresh() => setState(() => history = load());
  Future<void> send() async {
    if (sending || message.text.trim().isEmpty) return;
    final count = int.tryParse(qty.text) ?? 0;
    final s = AppStrings.of(context);
    final bar = ScaffoldMessenger.of(context);
    if (kind == 'return' && (count < 1 || count > widget.item['quantity'])) {
      bar.showSnackBar(SnackBar(content: Text(s['errorQuantity'])));
      return;
    }
    setState(() => sending = true);
    try {
      await widget.api.call(
        'support.submit',
        mutation: true,
        input: {
          'itemId': widget.item['id'],
          'kind': kind,
          'message': message.text.trim(),
          if (kind == 'return') 'quantity': count,
          if (kind == 'public') 'rating': rating,
        },
      );
      if (!mounted) return;
      message.clear();
      kind = 'private';
      qty.text = '1';
      rating = 5;
      refresh();
      bar.showSnackBar(SnackBar(content: Text(s['svc_sent'])));
    } catch (e) {
      if (mounted) bar.showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final shipped = ['shipped', 'delivered'].contains(widget.order['status']);
    final kinds = [
      'private',
      if (shipped && widget.item['productId'] != null) 'public',
      if (shipped) 'return',
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(s['svc_support']),
        actions: [
          IconButton(onPressed: refresh, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          Text(
            "${widget.order['reference']} · ${widget.item['productCode']}",
            style: Theme.of(context).textTheme.titleMedium,
          ),
          Text("${widget.item['productName']} × ${widget.item['quantity']}"),
          const SizedBox(height: 16),
          for (final k in kinds)
            Padding(
              padding: const EdgeInsets.only(bottom: 5),
              child: ChoiceChip(
                label: Text(s['svc_$k']),
                selected: kind == k,
                onSelected: sending
                    ? null
                    : (_) {
                        if (k != kind)
                          setState(() {
                            kind = k;
                            message.clear();
                          });
                      },
              ),
            ),
          if (kind == 'public') ...[
            Text(s['svc_publicHint']),
            DropdownButton<int>(
              value: rating,
              isExpanded: true,
              items: [
                for (int i = 1; i <= 5; i++)
                  DropdownMenuItem(
                    value: i,
                    child: Text("${s['svc_rating']} · $i"),
                  ),
              ],
              onChanged: sending ? null : (v) => setState(() => rating = v!),
            ),
          ],
          if (kind == 'return')
            TextField(
              controller: qty,
              enabled: !sending,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: s['svc_quantity']),
            ),
          const SizedBox(height: 12),
          TextField(
            controller: message,
            enabled: !sending,
            minLines: 3,
            maxLines: 6,
            maxLength: 2000,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              labelText: s[kind == 'return' ? 'svc_reason' : 'svc_message'],
            ),
          ),
          FilledButton(
            onPressed: sending || message.text.trim().isEmpty ? null : send,
            child: Text(s['svc_send']),
          ),
          const Divider(height: 36),
          FutureBuilder<List>(
            future: history,
            builder: (context, snapshot) {
              if (snapshot.hasError) return Text(snapshot.error.toString());
              if (!snapshot.hasData) return const LinearProgressIndicator();
              return Column(
                children: [
                  for (final row in snapshot.data!.where(
                    (r) => r['itemId'] == widget.item['id'],
                  ))
                    Card(
                      child: ListTile(
                        title: Text(
                          "${s['svc_${row['kind']}']} ${row['quantity'] ?? ''} · ${s['svc_${row['status']}']}",
                        ),
                        subtitle: Text(
                          "${row['message']}${row['reply'] == null ? '' : '\n${s['svc_reply']} · ${row['reply']}'}",
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
