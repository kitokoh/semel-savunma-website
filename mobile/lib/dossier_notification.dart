/// Only a tap can start navigation. The payload never authorizes access:
/// resolve it against the dossiers returned for the current signed-in user.
class DossierNotification {
  static const kinds = {'order_step', 'order_invoice', 'order_packing_list'};
  String? _target;
  String? _customerOrder;
  // Only the customerOrders.mine endpoint can resolve this third namespace.
  String? takeCustomerOrder() {
    final id = _customerOrder;
    _customerOrder = null;
    return id;
  }

  /// Vrai quand la cible désigne une commande (`order.id`) et non un dossier.
  ///
  /// Un identifiant de commande et un identifiant de dossier vivent dans deux
  /// tables : rien ne garantit qu'ils ne coïncident pas. La nature du champ
  /// porteur est donc conservée jusqu'à la résolution.
  bool _byOrder = false;

  /// Événements déjà traités, dans l'ordre d'arrivée (borne de 64).
  ///
  /// Conservés après [clear] : un événement livré deux fois — même plus tard,
  /// même après une déconnexion ou un changement de compte — ne rouvre rien.
  final List<String> _handled = <String>[];
  static const _maxHandled = 64;

  /// Empreinte de repli quand le message n'a pas d'identifiant.
  static String _fingerprint(Map<String, dynamic> data) {
    const keys = [
      'kind',
      'step',
      'dossierId',
      'orderId',
      'customerOrderId',
      'reference',
      'dispatchId',
      'number',
    ];
    return keys.map((key) => '$key=${data[key] ?? ''}').join('|');
  }

  void recordTap(Map<String, dynamic> data, String? messageId) {
    final id = messageId?.trim() ?? '';
    final key = id.isNotEmpty ? 'id:$id' : 'data:${_fingerprint(data)}';
    if (_handled.contains(key)) return;
    _handled.add(key);
    if (_handled.length > _maxHandled) _handled.removeAt(0);
    _target = null;
    _byOrder = false;
    _customerOrder = null;
    if (!kinds.contains(data['kind'])) return;
    final customer = data['customerOrderId'];
    if (customer != null) {
      if (data['orderId'] == null && data['dossierId'] == null &&
          customer is String && customer.trim().isNotEmpty) {
        _customerOrder = customer.trim();
      }
      return;
    }
    final orderId = data['orderId'];
    final dossierId = data['dossierId'];
    if (orderId is String && orderId.trim().isNotEmpty) {
      _target = orderId.trim();
      _byOrder = true;
    } else if (dossierId is String && dossierId.trim().isNotEmpty) {
      _target = dossierId.trim();
      _byOrder = false;
    }
  }

  String? consume(List<Map<String, dynamic>> mine) {
    final target = _target;
    final byOrder = _byOrder;
    _target = null;
    _byOrder = false;
    if (target == null) return null;
    final matches = mine.where((row) {
      if (byOrder) {
        final order = row['order'];
        return order is Map && order['id'] == target;
      }
      return row['id'] == target;
    }).toList();
    if (matches.length != 1) return null;
    final id = matches.single['id'];
    return id is String && id.isNotEmpty ? id : null;
  }

  /// Abandonne le tap en attente (déconnexion, session vide). Les événements
  /// déjà traités restent mémorisés pour refuser un doublon.
  void clear() {
    _target = null;
    _byOrder = false;
    _customerOrder = null;
  }
}
