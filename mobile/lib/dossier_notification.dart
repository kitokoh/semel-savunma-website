/// Only a tap can start navigation. The payload never authorizes access:
/// resolve it against the dossiers returned for the current signed-in user.
class DossierNotification {
  static const kinds = {'order_step', 'order_invoice', 'order_packing_list'};
  String? _target;
  String? _lastMessageId;

  void recordTap(Map<String, dynamic> data, String? messageId) {
    if (messageId != null && messageId == _lastMessageId) return;
    _lastMessageId = messageId;
    _target = null;
    if (!kinds.contains(data['kind'])) return;
    final id = data['dossierId'] ?? data['orderId'];
    if (id is String && id.trim().isNotEmpty) _target = id;
  }

  String? consume(List<Map<String, dynamic>> mine) {
    final target = _target;
    _target = null;
    if (target == null) return null;
    // Offer events use the dossier id. Shipping events may use its order id.
    final matches = mine.where((row) {
      final order = row['order'];
      return row['id'] == target || (order is Map && order['id'] == target);
    });
    if (matches.length != 1) return null;
    final id = matches.single['id'];
    return id is String && id.isNotEmpty ? id : null;
  }

  void clear() {
    _target = null;
    _lastMessageId = null;
  }
}
