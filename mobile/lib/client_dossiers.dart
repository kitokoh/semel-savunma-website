import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:printing/printing.dart';

import 'app_strings.dart';
import 'catalog.dart';
import 'stock_api.dart';

const _navy = Color(0xFF14264B);
const _blue = Color(0xFF2588D8);
const _muted = Color(0xFF758197);
const _ink = Color(0xFF17253B);

/// Libellés du portail client dans les six langues prises en charge par le site.
/// La langue de l'application mobile reste prioritaire ; l'anglais sert de repli.
const Map<String, Map<String, String>> portalCopy = {
  'fr': {
    'dossiers': 'Dossiers', 'noDossiers': 'Aucun dossier pour le moment.', 'revisionRequested': 'Révision demandée', 'nextAction': 'Prochaine étape', 'pendingOffer': 'Une offre attend votre décision.',
    'created': 'Créé le', 'request': 'Votre demande', 'latestOffer': 'Dernière offre',
    'previousOffers': 'Offres précédentes', 'offerPdf': 'Télécharger l’offre (PDF)', 'expired': 'Offre expirée',
    'acceptHint': 'En acceptant, vous confirmez cette version de l’offre. Une seule commande est créée.',
    'declineReason': 'Motif du refus (facultatif)', 'confirmDecline': 'Confirmer le refus',
    'revisionMessage': 'Message de demande de révision', 'revisionPlaceholder': 'Précisez ce qui doit être modifié…',
    'sendRevision': 'Envoyer la demande de révision', 'actionSaved': 'Décision enregistrée.',
    'orderStarted': 'Commande en cours d’exécution',
    'orderStartedHint': 'La commande a démarré son exécution. La livraison et la facturation seront confirmées séparément.',
    'progress': 'Progression', 'actualDate': 'Date réalisée', 'dateHistory': 'Historique des dates',
    'noDateHistory': 'Aucun changement de date.', 'proof': 'Preuve / photo', 'packingList': 'Liste de colisage', 'shipmentContents': 'Contenu du colis',
    'proformas': 'Proformas', 'timeline': 'Historique du dossier', 'noEvents': 'Aucun événement enregistré.',
    'notFound': 'Dossier introuvable.', 'subtotal': 'Sous-total', 'dateChange': 'Nouvelle date',
    'declineTitle': 'Refuser l’offre', 'revisionTitle': 'Demander une révision', 'noShipments': 'Aucune expédition pour le moment.',
    'validity': 'Valable jusqu’au', 'noOfferYet': 'Aucune offre pour le moment. Votre demande est en cours de traitement.',
    'offer': 'Offre', 'order': 'Commande', 'total': 'Total', 'shipping': 'Transport', 'tax': 'Taxes',
    'downloadPdf': 'Télécharger le PDF', 'lineStatus': 'Statut de ligne', 'accept': 'Accepter l’offre',
    'decline': 'Refuser', 'requestRevision': 'Demander une révision', 'shipped': 'Expédié', 'delivered': 'Livré',
    'targetDate': 'Date cible', 'carrier': 'Transporteur', 'tracking': 'N° de suivi', 'qty': 'Qté', 'overdue': 'En retard',
    'loading': 'Chargement…', 'error': 'Impossible de charger le dossier.', 'retry': 'Réessayer',
    'productUnavailable': 'La fiche produit est momentanément indisponible.',
    'offer_published': 'Offre envoyée', 'offer_accepted': 'Acceptée', 'offer_declined': 'Refusée',
    'offer_superseded': 'Remplacée', 'offer_draft': 'Brouillon', 'offer_expired': 'Expirée',
    'line_pending': 'En attente', 'line_allocated': 'Stock alloué', 'line_in_production': 'En fabrication',
    'line_qc': 'Contrôle qualité', 'line_ready': 'Prêt logistique', 'line_shipped': 'Expédié', 'line_delivered': 'Livré',
    'line_backorder': 'Reliquat en attente', 'order_confirmed': 'Confirmée', 'order_in_progress': 'En préparation',
    'order_partially_delivered': 'Partiellement livrée', 'awaitingDelivery': 'Reste à recevoir',
    'order_partially_shipped': 'Partiellement expédiée', 'order_shipped': 'Expédiée', 'order_delivered': 'Livrée',
    'order_cancelled': 'Annulée', 'ship_prepared': 'Préparé', 'ship_in_transit': 'En transit',
    'ship_delivered': 'Livré', 'ship_exception': 'Incident de transport',
  },
  'en': {
    'dossiers': 'Dossiers', 'noDossiers': 'No dossiers yet.', 'revisionRequested': 'Revision requested', 'nextAction': 'Next step', 'pendingOffer': 'An offer is waiting for your decision.',
    'created': 'Created on', 'request': 'Your request', 'latestOffer': 'Latest offer',
    'previousOffers': 'Previous offers', 'offerPdf': 'Download offer (PDF)', 'expired': 'Offer expired',
    'acceptHint': 'By accepting, you confirm this version of the offer. Only one order is created.',
    'declineReason': 'Reason for declining (optional)', 'confirmDecline': 'Confirm decline',
    'revisionMessage': 'Revision request message', 'revisionPlaceholder': 'Explain what should be changed…',
    'sendRevision': 'Send revision request', 'actionSaved': 'Decision recorded.',
    'orderStarted': 'Order being executed',
    'orderStartedHint': 'The order has started its execution. Delivery and invoicing will be confirmed separately.',
    'progress': 'Progress', 'actualDate': 'Actual date', 'dateHistory': 'Date history',
    'noDateHistory': 'No date change.', 'proof': 'Proof / photo', 'packingList': 'Packing list', 'shipmentContents': 'Shipment contents',
    'proformas': 'Proformas', 'timeline': 'Dossier history', 'noEvents': 'No events recorded.',
    'notFound': 'Dossier not found.', 'subtotal': 'Subtotal', 'dateChange': 'New date',
    'declineTitle': 'Decline offer', 'revisionTitle': 'Request a revision', 'noShipments': 'No shipment yet.',
    'validity': 'Valid until', 'noOfferYet': 'No offer yet. Your request is being processed.',
    'offer': 'Offer', 'order': 'Order', 'total': 'Total', 'shipping': 'Shipping', 'tax': 'Taxes',
    'downloadPdf': 'Download PDF', 'lineStatus': 'Line status', 'accept': 'Accept offer',
    'decline': 'Decline', 'requestRevision': 'Request a revision', 'shipped': 'Shipped', 'delivered': 'Delivered',
    'targetDate': 'Target date', 'carrier': 'Carrier', 'tracking': 'Tracking number', 'qty': 'Qty', 'overdue': 'Overdue',
    'loading': 'Loading…', 'error': 'Could not load the dossier.', 'retry': 'Retry',
    'productUnavailable': 'The product sheet is temporarily unavailable.',
    'offer_published': 'Offer sent', 'offer_accepted': 'Accepted', 'offer_declined': 'Declined',
    'offer_superseded': 'Superseded', 'offer_draft': 'Draft', 'offer_expired': 'Expired',
    'line_pending': 'Pending', 'line_allocated': 'Stock allocated', 'line_in_production': 'In production',
    'line_qc': 'Quality check', 'line_ready': 'Ready', 'line_shipped': 'Shipped', 'line_delivered': 'Delivered',
    'line_backorder': 'Backorder', 'order_confirmed': 'Confirmed', 'order_in_progress': 'In progress',
    'order_partially_delivered': 'Partially delivered', 'awaitingDelivery': 'Still to receive',
    'order_partially_shipped': 'Partially shipped', 'order_shipped': 'Shipped', 'order_delivered': 'Delivered',
    'order_cancelled': 'Cancelled', 'ship_prepared': 'Prepared', 'ship_in_transit': 'In transit',
    'ship_delivered': 'Delivered', 'ship_exception': 'Transport exception',
  },
  'tr': {
    'dossiers': 'Dosyalar', 'noDossiers': 'Henüz dosya yok.', 'revisionRequested': 'Revizyon istendi', 'nextAction': 'Sonraki adım', 'pendingOffer': 'Bir teklif kararınızı bekliyor.',
    'created': 'Oluşturulma', 'request': 'Talebiniz', 'latestOffer': 'Son teklif',
    'previousOffers': 'Önceki teklifler', 'offerPdf': 'Teklifi indir (PDF)', 'expired': 'Teklifin süresi doldu',
    'acceptHint': 'Kabul ederek teklifin bu sürümünü onaylarsınız. Yalnızca bir sipariş oluşturulur.',
    'declineReason': 'Red gerekçesi (isteğe bağlı)', 'confirmDecline': 'Reddi onayla',
    'revisionMessage': 'Revizyon talebi mesajı', 'revisionPlaceholder': 'Neyin değiştirilmesi gerektiğini belirtin…',
    'sendRevision': 'Revizyon talebini gönder', 'actionSaved': 'Karar kaydedildi.',
    'orderStarted': 'Sipariş uygulanıyor',
    'orderStartedHint': 'Sipariş uygulamaya başladı. Teslimat ve faturalandırma ayrıca teyit edilecek.',
    'progress': 'İlerleme', 'actualDate': 'Gerçekleşen tarih', 'dateHistory': 'Tarih geçmişi',
    'noDateHistory': 'Tarih değişikliği yok.', 'proof': 'Kanıt / fotoğraf', 'packingList': 'Paketleme listesi', 'shipmentContents': 'Koli içeriği',
    'proformas': 'Proformalar', 'timeline': 'Dosya geçmişi', 'noEvents': 'Kayıtlı olay yok.',
    'notFound': 'Dosya bulunamadı.', 'subtotal': 'Ara toplam', 'dateChange': 'Yeni tarih',
    'declineTitle': 'Teklifi reddet', 'revisionTitle': 'Revizyon iste', 'noShipments': 'Henüz sevkiyat yok.',
    'validity': 'Geçerlilik tarihi', 'noOfferYet': 'Henüz teklif yok. Talebiniz işleniyor.',
    'offer': 'Teklif', 'order': 'Sipariş', 'total': 'Toplam', 'shipping': 'Nakliye', 'tax': 'Vergiler',
    'downloadPdf': 'PDF indir', 'lineStatus': 'Satır durumu', 'accept': 'Teklifi kabul et',
    'decline': 'Reddet', 'requestRevision': 'Revizyon iste', 'shipped': 'Sevk edilen', 'delivered': 'Teslim edilen',
    'targetDate': 'Hedef tarih', 'carrier': 'Taşıyıcı', 'tracking': 'Takip no', 'qty': 'Adet', 'overdue': 'Gecikmiş',
    'loading': 'Yükleniyor…', 'error': 'Dosya yüklenemedi.', 'retry': 'Tekrar dene',
    'productUnavailable': 'Ürün kartı şu anda kullanılamıyor.',
    'offer_published': 'Teklif gönderildi', 'offer_accepted': 'Kabul edildi', 'offer_declined': 'Reddedildi',
    'offer_superseded': 'Yeni sürümle değiştirildi', 'offer_draft': 'Taslak', 'offer_expired': 'Süresi doldu',
    'line_pending': 'Bekliyor', 'line_allocated': 'Stok ayrıldı', 'line_in_production': 'Üretimde',
    'line_qc': 'Kalite kontrol', 'line_ready': 'Lojistiğe hazır', 'line_shipped': 'Sevk edildi', 'line_delivered': 'Teslim edildi',
    'line_backorder': 'Beklemede (reliquat)', 'order_confirmed': 'Onaylandı', 'order_in_progress': 'Hazırlanıyor',
    'order_partially_delivered': 'Kısmen teslim edildi', 'awaitingDelivery': 'Teslim alınacak',
    'order_partially_shipped': 'Kısmi sevk', 'order_shipped': 'Sevk edildi', 'order_delivered': 'Teslim edildi',
    'order_cancelled': 'İptal', 'ship_prepared': 'Hazırlandı', 'ship_in_transit': 'Yolda',
    'ship_delivered': 'Teslim edildi', 'ship_exception': 'Taşıma sorunu',
  },
  'uk': {
    'dossiers': 'Справи', 'noDossiers': 'Справ ще немає.', 'revisionRequested': 'Запрошено перегляд', 'nextAction': 'Наступний крок', 'pendingOffer': 'Пропозиція очікує вашого рішення.',
    'created': 'Створено', 'request': 'Ваш запит', 'latestOffer': 'Остання пропозиція',
    'previousOffers': 'Попередні пропозиції', 'offerPdf': 'Завантажити пропозицію (PDF)', 'expired': 'Термін пропозиції минув',
    'acceptHint': 'Приймаючи, ви підтверджуєте цю версію пропозиції. Створюється лише одне замовлення.',
    'declineReason': 'Причина відмови (необов’язково)', 'confirmDecline': 'Підтвердити відмову',
    'revisionMessage': 'Повідомлення для запиту змін', 'revisionPlaceholder': 'Укажіть, що потрібно змінити…',
    'sendRevision': 'Надіслати запит на зміни', 'actionSaved': 'Рішення збережено.',
    'orderStarted': 'Замовлення виконується',
    'orderStartedHint': 'Замовлення передано у виконання. Доставку та виставлення рахунку буде підтверджено окремо.',
    'progress': 'Хід виконання', 'actualDate': 'Фактична дата', 'dateHistory': 'Історія дат',
    'noDateHistory': 'Змін дати немає.', 'proof': 'Підтвердження / фото', 'packingList': 'Пакувальний лист', 'shipmentContents': 'Вміст відправлення',
    'proformas': 'Проформи', 'timeline': 'Історія справи', 'noEvents': 'Подій не зареєстровано.',
    'notFound': 'Справу не знайдено.', 'subtotal': 'Проміжний підсумок', 'dateChange': 'Нова дата',
    'declineTitle': 'Відхилити пропозицію', 'revisionTitle': 'Запросити зміни', 'noShipments': 'Відправлень поки немає.',
    'validity': 'Дійсна до', 'noOfferYet': 'Пропозиції ще немає. Ваш запит обробляється.',
    'offer': 'Пропозиція', 'order': 'Замовлення', 'total': 'Разом', 'shipping': 'Доставка', 'tax': 'Податки',
    'downloadPdf': 'Завантажити PDF', 'lineStatus': 'Статус позиції', 'accept': 'Прийняти пропозицію',
    'decline': 'Відхилити', 'requestRevision': 'Запросити зміни', 'shipped': 'Відправлено', 'delivered': 'Доставлено',
    'targetDate': 'Цільова дата', 'carrier': 'Перевізник', 'tracking': 'Номер відстеження', 'qty': 'К-сть', 'overdue': 'Прострочено',
    'loading': 'Завантаження…', 'error': 'Не вдалося завантажити справу.', 'retry': 'Спробувати ще раз',
    'productUnavailable': 'Картка товару зараз недоступна.',
    'offer_published': 'Пропозицію надіслано', 'offer_accepted': 'Прийнято', 'offer_declined': 'Відхилено',
    'offer_superseded': 'Замінено', 'offer_draft': 'Чернетка', 'offer_expired': 'Термін минув',
    'line_pending': 'Очікує', 'line_allocated': 'Склад виділено', 'line_in_production': 'У виробництві',
    'line_qc': 'Контроль якості', 'line_ready': 'Готово до логістики', 'line_shipped': 'Відправлено', 'line_delivered': 'Доставлено',
    'line_backorder': 'Очікуваний залишок', 'order_confirmed': 'Підтверджено', 'order_in_progress': 'У роботі',
    'order_partially_delivered': 'Частково доставлено', 'awaitingDelivery': 'Залишилося отримати',
    'order_partially_shipped': 'Частково відправлено', 'order_shipped': 'Відправлено', 'order_delivered': 'Доставлено',
    'order_cancelled': 'Скасовано', 'ship_prepared': 'Підготовлено', 'ship_in_transit': 'У дорозі',
    'ship_delivered': 'Доставлено', 'ship_exception': 'Проблема транспортування',
  },
  'ar': {
    'dossiers': 'الملفات', 'noDossiers': 'لا توجد ملفات بعد.', 'revisionRequested': 'طُلب تعديل', 'nextAction': 'الخطوة التالية', 'pendingOffer': 'يوجد عرض بانتظار قرارك.',
    'created': 'تاريخ الإنشاء', 'request': 'طلبك', 'latestOffer': 'أحدث عرض',
    'previousOffers': 'العروض السابقة', 'offerPdf': 'تنزيل العرض (PDF)', 'expired': 'انتهت صلاحية العرض',
    'acceptHint': 'بالقبول تؤكد هذه النسخة من العرض. يتم إنشاء طلب واحد فقط.',
    'declineReason': 'سبب الرفض (اختياري)', 'confirmDecline': 'تأكيد الرفض',
    'revisionMessage': 'رسالة طلب المراجعة', 'revisionPlaceholder': 'وضّح ما يجب تعديله…',
    'sendRevision': 'إرسال طلب المراجعة', 'actionSaved': 'تم تسجيل القرار.',
    'orderStarted': 'الطلب قيد التنفيذ',
    'orderStartedHint': 'بدأ تنفيذ الطلب. سيتم تأكيد التسليم والفوترة بشكل منفصل.',
    'progress': 'التقدم', 'actualDate': 'التاريخ الفعلي', 'dateHistory': 'سجل المواعيد',
    'noDateHistory': 'لا تغيير في الموعد.', 'proof': 'إثبات / صورة', 'packingList': 'قائمة التعبئة', 'shipmentContents': 'محتويات الشحنة',
    'proformas': 'الفواتير المبدئية', 'timeline': 'سجل الملف', 'noEvents': 'لا توجد أحداث مسجلة.',
    'notFound': 'الملف غير موجود.', 'subtotal': 'المجموع الفرعي', 'dateChange': 'موعد جديد',
    'declineTitle': 'رفض العرض', 'revisionTitle': 'طلب مراجعة', 'noShipments': 'لا توجد شحنات بعد.',
    'validity': 'صالحة حتى', 'noOfferYet': 'لا يوجد عرض بعد. تتم معالجة طلبك.',
    'offer': 'عرض', 'order': 'طلب', 'total': 'الإجمالي', 'shipping': 'الشحن', 'tax': 'الضرائب',
    'downloadPdf': 'تنزيل PDF', 'lineStatus': 'حالة البند', 'accept': 'قبول العرض',
    'decline': 'رفض', 'requestRevision': 'طلب مراجعة', 'shipped': 'تم الشحن', 'delivered': 'تم التسليم',
    'targetDate': 'الموعد المستهدف', 'carrier': 'الناقل', 'tracking': 'رقم التتبع', 'qty': 'الكمية', 'overdue': 'متأخر',
    'loading': 'جارٍ التحميل…', 'error': 'تعذر تحميل الملف.', 'retry': 'إعادة المحاولة',
    'productUnavailable': 'بطاقة المنتج غير متاحة مؤقتًا.',
    'offer_published': 'تم إرسال العرض', 'offer_accepted': 'مقبول', 'offer_declined': 'مرفوض',
    'offer_superseded': 'مستبدل', 'offer_draft': 'مسودة', 'offer_expired': 'منتهي الصلاحية',
    'line_pending': 'قيد الانتظار', 'line_allocated': 'تم تخصيص المخزون', 'line_in_production': 'قيد التصنيع',
    'line_qc': 'مراقبة الجودة', 'line_ready': 'جاهز للشحن', 'line_shipped': 'تم الشحن', 'line_delivered': 'تم التسليم',
    'line_backorder': 'كمية متبقية قيد الانتظار', 'order_confirmed': 'مؤكد', 'order_in_progress': 'قيد التنفيذ',
    'order_partially_delivered': 'تم التسليم جزئيًا', 'awaitingDelivery': 'المتبقي للاستلام',
    'order_partially_shipped': 'مشحون جزئيًا', 'order_shipped': 'تم الشحن', 'order_delivered': 'تم التسليم',
    'order_cancelled': 'ملغى', 'ship_prepared': 'تم التحضير', 'ship_in_transit': 'قيد النقل',
    'ship_delivered': 'تم التسليم', 'ship_exception': 'مشكلة في النقل',
  },
  'ru': {
    'dossiers': 'Дела', 'noDossiers': 'Дел пока нет.', 'revisionRequested': 'Запрошен пересмотр', 'nextAction': 'Следующий шаг', 'pendingOffer': 'Предложение ожидает вашего решения.',
    'created': 'Создано', 'request': 'Ваш запрос', 'latestOffer': 'Последнее предложение',
    'previousOffers': 'Предыдущие предложения', 'offerPdf': 'Скачать предложение (PDF)', 'expired': 'Срок предложения истёк',
    'acceptHint': 'Принимая, вы подтверждаете эту версию предложения. Создаётся только один заказ.',
    'declineReason': 'Причина отказа (необязательно)', 'confirmDecline': 'Подтвердить отказ',
    'revisionMessage': 'Сообщение для запроса изменений', 'revisionPlaceholder': 'Укажите, что нужно изменить…',
    'sendRevision': 'Отправить запрос на изменение', 'actionSaved': 'Решение сохранено.',
    'orderStarted': 'Заказ выполняется',
    'orderStartedHint': 'Заказ передан в исполнение. Доставка и выставление счёта будут подтверждены отдельно.',
    'progress': 'Ход выполнения', 'actualDate': 'Фактическая дата', 'dateHistory': 'История дат',
    'noDateHistory': 'Изменений даты нет.', 'proof': 'Подтверждение / фото', 'packingList': 'Упаковочный лист', 'shipmentContents': 'Содержимое отправления',
    'proformas': 'Проформы', 'timeline': 'История дела', 'noEvents': 'События не зарегистрированы.',
    'notFound': 'Дело не найдено.', 'subtotal': 'Подытог', 'dateChange': 'Новая дата',
    'declineTitle': 'Отклонить предложение', 'revisionTitle': 'Запросить изменение', 'noShipments': 'Отправлений пока нет.',
    'validity': 'Действует до', 'noOfferYet': 'Предложения пока нет. Ваш запрос обрабатывается.',
    'offer': 'Предложение', 'order': 'Заказ', 'total': 'Итого', 'shipping': 'Доставка', 'tax': 'Налоги',
    'downloadPdf': 'Скачать PDF', 'lineStatus': 'Статус позиции', 'accept': 'Принять предложение',
    'decline': 'Отклонить', 'requestRevision': 'Запросить изменение', 'shipped': 'Отгружено', 'delivered': 'Доставлено',
    'targetDate': 'Плановая дата', 'carrier': 'Перевозчик', 'tracking': 'Номер отслеживания', 'qty': 'Кол-во', 'overdue': 'Просрочено',
    'loading': 'Загрузка…', 'error': 'Не удалось загрузить дело.', 'retry': 'Повторить',
    'productUnavailable': 'Карточка товара временно недоступна.',
    'offer_published': 'Предложение отправлено', 'offer_accepted': 'Принято', 'offer_declined': 'Отклонено',
    'offer_superseded': 'Заменено', 'offer_draft': 'Черновик', 'offer_expired': 'Срок истёк',
    'line_pending': 'Ожидает', 'line_allocated': 'Склад выделен', 'line_in_production': 'В производстве',
    'line_qc': 'Контроль качества', 'line_ready': 'Готово к логистике', 'line_shipped': 'Отгружено', 'line_delivered': 'Доставлено',
    'line_backorder': 'Ожидаемый остаток', 'order_confirmed': 'Подтверждён', 'order_in_progress': 'В работе',
    'order_partially_delivered': 'Частично доставлено', 'awaitingDelivery': 'Осталось получить',
    'order_partially_shipped': 'Частично отгружен', 'order_shipped': 'Отгружен', 'order_delivered': 'Доставлен',
    'order_cancelled': 'Отменён', 'ship_prepared': 'Подготовлено', 'ship_in_transit': 'В пути',
    'ship_delivered': 'Доставлено', 'ship_exception': 'Проблема транспортировки',
  },
};

Map<String, String> portalStrings(String locale) =>
    portalCopy[locale] ?? portalCopy['en']!;

Future<void> openClientDossier(
  BuildContext context,
  StockApi api,
  String dossierId,
) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (_) => ClientDossierScreen(api: api, dossierId: dossierId),
  ),
);

String _two(int n) => n.toString().padLeft(2, '0');

/// Convertit une liste JSON en cartes Dart typées (vide si absente).
List<Map<String, dynamic>> _maps(dynamic value) => (value as List? ?? const [])
    .whereType<Map>()
    .map((v) => Map<String, dynamic>.from(v))
    .toList();

/// Vrai si la dernière offre attend une décision du client.
bool clientOfferAwaitingDecision(Map<String, dynamic> dossier) {
  if (dossier['order'] != null) return false;
  if (dossier['status'] == 'revision_requested') return false;
  final offers = _maps(dossier['offers']);
  if (offers.isEmpty) return false;
  final latest = offers.first;
  if (latest['status'] != 'published') return false;
  final validUntil = latest['validUntil']?.toString();
  if (validUntil == null || validUntil.isEmpty) return true;
  final today = DateTime.now().toIso8601String().substring(0, 10);
  return validUntil.compareTo(today) >= 0;
}

String _fmtDate(dynamic value) {
  if (value == null) return '—';
  try {
    final text = value.toString();
    // Les champs API date-only sont calendaires ; appliquer le fuseau local
    // pourrait les décaler d’un jour. Les horodatages restent localisés.
    final date = text.contains('T')
        ? DateTime.parse(text).toLocal()
        : DateTime.parse(text);
    return '${_two(date.day)}/${_two(date.month)}/${date.year}';
  } catch (_) {
    return value.toString();
  }
}

String _fmtDateTime(dynamic value) {
  final day = _fmtDate(value);
  if (day == '—') return day;
  try {
    final date = DateTime.parse(value.toString()).toLocal();
    return '$day ${_two(date.hour)}:${_two(date.minute)}';
  } catch (_) {
    return value.toString();
  }
}

/// Vrai quand l'échéance est passée et que la ligne n'est pas encore livrée.
/// Un dossier annulé ou une ligne sans date ne sont jamais « en retard ».
bool _isOverdue(Map<String, dynamic> line, bool cancelled) {
  if (cancelled) return false;
  final target = line['targetDate'];
  if (target == null || target.toString().trim().isEmpty) return false;
  if ((line['deliveredQuantity'] ?? 0) >= (line['quantity'] ?? 0)) return false;
  try {
    final text = target.toString();
    final date = text.contains('T') ? DateTime.parse(text).toLocal() : DateTime.parse(text);
    final today = DateTime.now();
    final day = DateTime(today.year, today.month, today.day);
    return date.isBefore(day);
  } catch (_) {
    return false;
  }
}

List<String> _lineSteps(String? path) => path == 'stock'
    ? const ['pending', 'allocated', 'shipped', 'delivered']
    : path == 'production'
        ? const ['pending', 'in_production', 'qc', 'ready', 'shipped', 'delivered']
        : const ['pending', 'in_production', 'ready', 'shipped', 'delivered'];

class ClientDossierScreen extends StatefulWidget {
  const ClientDossierScreen({
    super.key,
    required this.api,
    required this.dossierId,
  });
  final StockApi api;
  final String dossierId;

  @override
  State<ClientDossierScreen> createState() => _ClientDossierScreenState();
}

class _ClientDossierScreenState extends State<ClientDossierScreen> {
  bool loading = true;
  bool busy = false;
  String? error;
  String? actionError;
  bool actionSaved = false;
  String? decision;
  /// Offre affichée au moment où le panneau de décision a été ouvert.
  /// Une nouvelle offre rend le panneau caduc : la décision ne s'applique
  /// jamais à une révision que le client n'a pas relue.
  String? decisionOfferId;
  /// Verrou synchrone : un second appui part avant que `busy` ne soit rendu.
  bool _acting = false;
  Map<String, dynamic>? dossier;
  final reason = TextEditingController();
  final revision = TextEditingController();

  /// Jeton de chargement : une réponse tardive d'un chargement précédent
  /// (ou d'un autre compte) n'est jamais affichée.
  int _loadTicket = 0;
  bool _sharing = false;

  @override
  void initState() {
    super.initState();
    widget.api.addAccountListener(_onAccountChanged);
    _load();
  }

  @override
  void dispose() {
    widget.api.removeAccountListener(_onAccountChanged);
    reason.dispose();
    revision.dispose();
    super.dispose();
  }

  /// Un autre compte (ou une déconnexion) ne doit jamais voir le dossier du
  /// précédent : tout est effacé puis rechargé pour le compte courant.
  void _onAccountChanged() {
    if (!mounted) return;
    _loadTicket++;
    setState(() {
      dossier = null;
      loading = true;
      error = null;
      busy = false;
      actionError = null;
      actionSaved = false;
      decision = null;
      decisionOfferId = null;
    });
    reason.clear();
    revision.clear();
    _load();
  }

  Future<void> _load({bool silent = false}) async {
    final ticket = ++_loadTicket;
    final accountRevision = widget.api.accountRevision;
    final owner = widget.api.operatorId;
    bool current() =>
        mounted &&
        ticket == _loadTicket &&
        widget.api.accountRevision == accountRevision &&
        widget.api.operatorId == owner;
    if (!silent) {
      setState(() {
        loading = true;
        error = null;
      });
    }
    try {
      final rows = _maps(await widget.api.call('commercialFlow.mine'));
      if (!current()) return;
      Map<String, dynamic>? found;
      for (final row in rows) {
        if (row['id']?.toString() == widget.dossierId) {
          found = row;
          break;
        }
      }
      final nextLatest = _latestOfferId(found);
      final changed = nextLatest != _latestOfferId(dossier);
      setState(() {
        dossier = found;
        loading = false;
        error = null;
        if (changed) {
          decision = null;
          decisionOfferId = null;
          actionError = null;
          actionSaved = false;
        }
      });
      if (changed) {
        reason.clear();
        revision.clear();
      }
    } catch (_) {
      if (!current()) return;
      setState(() {
        loading = false;
        error = portalStrings(AppStrings.of(context).locale)['error'];
      });
    }
  }

  Future<void> _act(String procedure, Map<String, dynamic> input) async {
    if (_acting) return;
    _acting = true;
    final accountRevision = widget.api.accountRevision;
    final owner = widget.api.operatorId;
    setState(() {
      busy = true;
      actionError = null;
      actionSaved = false;
    });
    try {
      await widget.api.call(procedure, input: input, mutation: true);
      if (!mounted ||
          widget.api.accountRevision != accountRevision ||
          widget.api.operatorId != owner) {
        return;
      }
      setState(() {
        busy = false;
        actionSaved = true;
        decision = null;
      });
      reason.clear();
      revision.clear();
      await _load(silent: true);
      if (!mounted || !context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(portalStrings(AppStrings.of(context).locale)['actionSaved']!)),
      );
    } catch (e) {
      if (!mounted) return;
      final c = portalStrings(AppStrings.of(context).locale);
      setState(() {
        busy = false;
        actionError = e is ApiException ? e.message : c['error'];
      });
    } finally {
      _acting = false;
    }
  }

  Future<void> _downloadPdf(
    String procedure,
    Map<String, dynamic> input,
    String fallbackName,
  ) async {
    // Un seul téléchargement à la fois, mais un échec réseau n'empêche pas
    // une relance immédiate : le verrou est libéré dans `finally`.
    if (_sharing) return;
    _sharing = true;
    final api = widget.api;
    final dossierId = widget.dossierId;
    final accountRevision = api.accountRevision;
    final owner = api.operatorId;
    final c = portalStrings(AppStrings.of(context).locale);
    bool current() =>
        mounted &&
        identical(widget.api, api) &&
        widget.dossierId == dossierId &&
        api.accountRevision == accountRevision &&
        api.operatorId == owner &&
        (ModalRoute.of(context)?.isCurrent ?? true);
    try {
      final raw = await api.call(procedure, input: input);
      if (!current()) return;
      if (raw is! Map || raw['pdf'] is! String) throw const FormatException();
      final bytes = base64Decode(raw['pdf'] as String);
      if (bytes.length < 8 || String.fromCharCodes(bytes.take(5)) != '%PDF-') {
        throw const FormatException();
      }
      final name = raw['fileName'];
      final safeName = name is String &&
              RegExp(r'^[a-zA-Z0-9_-]{1,180}\.pdf$', caseSensitive: false).hasMatch(name)
          ? name
          : fallbackName;
      await Printing.sharePdf(bytes: bytes, filename: safeName);
    } catch (_) {
      if (mounted && current()) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(c['error']!)),
        );
      }
    } finally {
      _sharing = false;
    }
  }

  /// Le document d'offre se demande par identifiant d'offre : la version
  /// affichée est celle de la carte, jamais une version déduite du numéro.
  Widget _offerPdfButton(Map<String, dynamic> offer, Map<String, String> c) {
    final id = offer['id']?.toString();
    if (offer['hasPdf'] != true || id == null || id.isEmpty) {
      return const SizedBox.shrink();
    }
    return TextButton(
      onPressed: () => _downloadPdf(
        'commercialFlow.offerPdfMine',
        {'offerId': offer['id']},
        '${offer['number'] ?? 'offre'}.pdf',
      ),
      child: Text(
        c['offerPdf']!,
        textAlign: TextAlign.end,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
      ),
    );
  }

  Future<void> _openProduct(String code) async {
    final c = portalStrings(AppStrings.of(context).locale);
    try {
      final result = await widget.api.call(
        'products.detail',
        input: {'code': code},
      );
      final product = result is Map ? result['product'] : null;
      if (!mounted) return;
      if (product is! Map) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(c['productUnavailable']!)),
        );
        return;
      }
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ProductPage(
            widget.api,
            false,
            Map<String, dynamic>.from(product),
          ),
        ),
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(c['productUnavailable']!)),
        );
      }
    }
  }

  bool get _canDecide =>
      dossier != null && clientOfferAwaitingDecision(dossier!);

  /// Identifiant de l'offre la plus récente affichée (la première de la liste).
  static String? _latestOfferId(Map<String, dynamic>? dossier) {
    if (dossier == null) return null;
    final offers = _maps(dossier['offers']);
    if (offers.isEmpty) return null;
    return offers.first['id']?.toString();
  }

  /// Panneau ouvert pour l'offre affichée ; null dès qu'une autre offre arrive.
  String? _panelFor(Map<String, dynamic> offer) {
    if (decision == null) return null;
    if (decisionOfferId != offer['id']?.toString()) return null;
    return decision;
  }

  void _toggleDecision(Map<String, dynamic> offer, String next) {
    setState(() {
      final same =
          decision == next && decisionOfferId == offer['id']?.toString();
      decision = same ? null : next;
      decisionOfferId = same ? null : offer['id']?.toString();
    });
  }

  Widget _box({required Widget child, EdgeInsets padding = const EdgeInsets.all(14)}) =>
      Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: padding,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFDDE4EE)),
        ),
        child: child,
      );

  Widget _chip(String text, {Color background = const Color(0xFFEDF4FB), Color? foreground}) =>
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          text,
          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: foreground ?? _blue),
        ),
      );

  Widget _lineTile(
    Map<String, dynamic> line,
    Map<String, String> c, {
    String? currency,
    String? unitPrice,
    String? lineTotal,
  }) {
    final code = line['productCode']?.toString() ?? '';
    final name = line['productName']?.toString() ?? code;
    return InkWell(
      onTap: code.isEmpty ? null : () => _openProduct(code),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name, style: const TextStyle(fontWeight: FontWeight.w700, color: _ink)),
                  if (line['decision'] == 'declined')
                    Text(c['offer_declined']!, style: TextStyle(color: Colors.red.shade700)),
                  const SizedBox(height: 2),
                  Text(code, style: const TextStyle(fontSize: 11, color: _muted)),
                  if (unitPrice != null)
                    Text(
                      '$unitPrice ${currency ?? ''}',
                      style: const TextStyle(fontSize: 11, color: _muted),
                    ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                _chip('× ${line['quantity'] ?? '—'}'),
                if (lineTotal != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text(
                      '$lineTotal ${currency ?? ''}',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _ink),
                    ),
                  ),
              ],
            ),
            const Icon(Icons.chevron_right, size: 18, color: _muted),
          ],
        ),
      ),
    );
  }

  Widget _offerCard(Map<String, dynamic> offer, Map<String, String> c) {
    final currency = offer['currency']?.toString() ?? '';
    final lines = _maps(offer['lines']);
    final hasRetainedLines = lines.any((line) => line['decision'] != 'declined');
    final status = offer['status']?.toString() ?? '';
    final isExpired = status == 'published' &&
        offer['validUntil'] != null &&
        offer['validUntil'].toString().compareTo(DateTime.now().toIso8601String().substring(0, 10)) < 0;
    final panel = _panelFor(offer);
    return _box(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${c['latestOffer']} · R${offer['revision']}',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _blue),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${offer['number']}',
                      style: const TextStyle(fontWeight: FontWeight.w800, color: _ink),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${c['validity']} ${_fmtDate(offer['validUntil'])}',
                      style: const TextStyle(fontSize: 12, color: _muted),
                    ),
                  ],
                ),
              ),
              Flexible(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    _chip('${c['offer_$status'] ?? status}${isExpired ? ' · ${c['expired']}' : ''}'),
                    _offerPdfButton(offer, c),
                  ],
                ),
              ),
            ],
          ),
          if (offer['customerMessage'] != null &&
              offer['customerMessage'].toString().trim().isNotEmpty) ...[
            const SizedBox(height: 8),
            Text('${offer['customerMessage']}', style: const TextStyle(color: _ink)),
          ],
          const Divider(height: 20),
          for (final line in lines)
            _lineTile(
              line,
              c,
              currency: currency,
              unitPrice: line['unitPrice']?.toString(),
              lineTotal: line['lineTotal']?.toString(),
            ),
          const Divider(height: 16),
          _totalRow(c['subtotal']!, '${offer['subtotal'] ?? '—'} $currency'),
          _totalRow(c['shipping']!, '${offer['shippingAmount'] ?? '—'} $currency'),
          _totalRow(c['tax']!, '${offer['taxAmount'] ?? '—'} $currency'),
          _totalRow(c['total']!, '${offer['total'] ?? '—'} $currency', bold: true),
          if (_canDecide) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                FilledButton(
                  onPressed: busy || !hasRetainedLines ? null : () => _toggleDecision(offer, 'accept'),
                  child: Text(c['accept']!),
                ),
                OutlinedButton(
                  onPressed: busy ? null : () => _toggleDecision(offer, 'revision'),
                  child: Text(c['requestRevision']!),
                ),
                TextButton(
                  onPressed: busy ? null : () => _toggleDecision(offer, 'decline'),
                  style: TextButton.styleFrom(foregroundColor: Colors.red.shade700),
                  child: Text(c['decline']!),
                ),
              ],
            ),
            if (panel == 'accept' && hasRetainedLines)
              _decisionPanel(
                c,
                title: c['accept']!,
                hint: c['acceptHint']!,
                actionLabel: c['accept']!,
                onConfirm: () => _act('commercialFlow.acceptMine', {'offerId': offer['id']}),
              ),
            if (panel == 'decline')
              _decisionPanel(
                c,
                title: c['declineTitle']!,
                field: TextField(
                  controller: reason,
                  maxLines: 2,
                  decoration: InputDecoration(labelText: c['declineReason']),
                ),
                actionLabel: c['confirmDecline']!,
                onConfirm: () => _act('commercialFlow.declineMine', {
                  'offerId': offer['id'],
                  'reason': reason.text.trim().isEmpty ? null : reason.text.trim(),
                }),
              ),
            if (panel == 'revision')
              _decisionPanel(
                c,
                title: c['revisionTitle']!,
                field: TextField(
                  controller: revision,
                  maxLines: 3,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    labelText: c['revisionMessage'],
                    hintText: c['revisionPlaceholder'],
                  ),
                ),
                actionLabel: c['sendRevision']!,
                onConfirm: revision.text.trim().length < 2
                    ? null
                    : () => _act('commercialFlow.requestRevisionMine', {
                          'offerId': offer['id'],
                          'message': revision.text.trim(),
                        }),
              ),
          ],
        ],
      ),
    );
  }

  Widget _totalRow(String label, String value, {bool bold = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 2),
        child: Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 10,
          runSpacing: 2,
          children: [
            Text(label, style: const TextStyle(fontSize: 13, color: _muted)),
            Text(
              value,
              style: TextStyle(
                fontSize: 13,
                fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
                color: _ink,
              ),
            ),
          ],
        ),
      );

  Widget _decisionPanel(
    Map<String, String> c, {
    required String title,
    String? hint,
    Widget? field,
    required String actionLabel,
    VoidCallback? onConfirm,
  }) => Container(
        margin: const EdgeInsets.only(top: 10),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: const Color(0xFFF5F8FC),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
            if (hint != null) ...[
              const SizedBox(height: 4),
              Text(hint, style: const TextStyle(fontSize: 13, color: _muted)),
            ],
            if (field != null) ...[const SizedBox(height: 8), field],
            const SizedBox(height: 8),
            FilledButton(
              onPressed: busy ? null : onConfirm,
              child: Text(busy ? c['loading']! : actionLabel),
            ),
          ],
        ),
      );

  Widget _orderSection(Map<String, dynamic> order, Map<String, String> c) {
    final currency = order['currency']?.toString() ?? '';
    final lines = _maps(order['lines']);
    final dates = _maps(order['dateChanges']);
    final shipments = _maps(order['shipments']);
    final proformas = _maps(order['proformas']);
    final events = _maps(order['events']);
    final globalDates = dates.where((d) => d['lineId'] == null).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _box(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(c['order']!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _blue)),
                    const SizedBox(height: 2),
                    Text('${order['reference']}', style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
                    const SizedBox(height: 2),
                    Text('${c['total']} ${order['total'] ?? '—'} $currency', style: const TextStyle(fontSize: 12, color: _muted)),
                  ],
                ),
              ),
              _chip('${c['order_${order['status']}'] ?? order['status']}'),
            ],
          ),
        ),
        for (final line in lines)
          _orderLineCard(line, dates, c, currency, order['status'] == 'cancelled'),
        if (globalDates.isNotEmpty) _dateHistoryCard(globalDates, c),
        if (proformas.isNotEmpty)
          _box(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(c['proformas']!, style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
                const SizedBox(height: 6),
                for (final p in proformas)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${p['number']}', style: const TextStyle(fontWeight: FontWeight.w700, color: _ink)),
                            Text(
                              '${p['total'] ?? '—'} ${p['currency'] ?? currency}',
                              style: const TextStyle(fontSize: 12, color: _muted),
                            ),
                          ],
                        ),
                      ),
                      if (p['hasPdf'] == true)
                        Flexible(
                          child: OutlinedButton(
                            onPressed: () => _downloadPdf(
                              'commercialFlow.proformaPdfMine',
                              {'proformaId': p['id']},
                              '${p['number'] ?? 'proforma'}.pdf',
                            ),
                            child: Text(
                              c['downloadPdf']!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        _box(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${c['carrier']} · ${c['tracking']}', style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
              const SizedBox(height: 6),
              if (shipments.isEmpty)
                Text(c['noShipments']!, style: const TextStyle(fontSize: 12, color: _muted)),
              for (final shipment in shipments) _shipmentCard(shipment, c),
            ],
          ),
        ),
        if (events.isNotEmpty)
          _box(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(c['timeline']!, style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
                const SizedBox(height: 6),
                for (final event in events)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: Text(_eventLabel(event, lines, c), style: const TextStyle(fontSize: 13, color: _ink))),
                        const SizedBox(width: 8),
                        Text(_fmtDateTime(event['createdAt']), style: const TextStyle(fontSize: 11, color: _muted)),
                      ],
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _orderLineCard(
    Map<String, dynamic> line,
    List<Map<String, dynamic>> dates,
    Map<String, String> c,
    String currency,
    bool cancelled,
  ) {
    final quantity = int.tryParse('${line['quantity']}') ?? 0;
    final received = int.tryParse('${line['deliveredQuantity']}') ?? 0;
    final status = line['status']?.toString() ?? 'pending';
    final path = line['fulfillmentPath']?.toString();
    final steps = _lineSteps(path);
    final current = steps.indexOf(status);
    final changes = dates.where((d) => d['lineId'] == line['id']).toList();
    final code = line['productCode']?.toString() ?? '';
    final name = line['productName']?.toString() ?? code;
    final overdue = _isOverdue(line, cancelled);
    return _box(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: InkWell(
                  onTap: code.isEmpty ? null : () => _openProduct(code),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: const TextStyle(fontWeight: FontWeight.w700, color: _ink)),
                      const SizedBox(height: 2),
                      Text('$code · ${line['quantity']} ${c['qty']}', style: const TextStyle(fontSize: 11, color: _muted)),
                    ],
                  ),
                ),
              ),
              _chip(c['line_$status'] ?? status),
            ],
          ),
          const SizedBox(height: 8),
          Text(c['progress']!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _muted)),
          const SizedBox(height: 4),
          Wrap(
            spacing: 5,
            runSpacing: 5,
            children: [
              for (var i = 0; i < steps.length; i++)
                _chip(
                  c['line_${steps[i]}'] ?? steps[i],
                  background: i == current
                      ? const Color(0xFFE3F0FC)
                      : i <= current
                          ? const Color(0xFFF0F6FC)
                          : const Color(0xFFF4F6F9),
                  foreground: i <= current ? _blue : _muted,
                ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 14,
            runSpacing: 4,
            children: [
              Text('${c['shipped']} : ${line['shippedQuantity'] ?? 0}/${line['quantity'] ?? 0}', style: const TextStyle(fontSize: 12, color: _muted)),
              Text('${c['delivered']} : ${line['deliveredQuantity'] ?? 0}/${line['quantity'] ?? 0}', style: const TextStyle(fontSize: 12, color: _muted)),
              if (!cancelled)
                Text('${c['awaitingDelivery']} : ${quantity > received ? quantity - received : 0}', style: const TextStyle(fontSize: 12, color: _muted)),
              Text(
                '${c['targetDate']} : ${line['targetDate'] != null ? _fmtDate(line['targetDate']) : '—'}'
                '${overdue ? ' · ${c['overdue']}' : ''}',
                style: TextStyle(
                  fontSize: 12,
                  color: overdue ? const Color(0xFFB3261E) : _muted,
                  fontWeight: overdue ? FontWeight.w700 : FontWeight.w400,
                ),
              ),
              Text('${c['actualDate']} : ${line['actualDate'] != null ? _fmtDate(line['actualDate']) : '—'}', style: const TextStyle(fontSize: 12, color: _muted)),
            ],
          ),
          const SizedBox(height: 6),
          if (changes.isEmpty)
            Text(c['noDateHistory']!, style: const TextStyle(fontSize: 11, color: _muted))
          else
            _dateHistoryCard(changes, c, compact: true),
        ],
      ),
    );
  }

  Widget _dateHistoryCard(List<Map<String, dynamic>> changes, Map<String, String> c, {bool compact = false}) {
    final rows = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(c['dateHistory']!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _muted)),
        const SizedBox(height: 4),
        for (final change in changes)
          Container(
            margin: const EdgeInsets.only(bottom: 4),
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFF5F8FC),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${change['previousDate'] != null ? _fmtDate(change['previousDate']) : '—'} → '
                  '${change['newDate'] != null ? _fmtDate(change['newDate']) : '—'}',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _ink),
                ),
                if (change['customerMessage'] != null &&
                    change['customerMessage'].toString().trim().isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text('${change['customerMessage']}', style: const TextStyle(fontSize: 12, color: _ink)),
                  ),
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Text(_fmtDateTime(change['createdAt']), style: const TextStyle(fontSize: 10, color: _muted)),
                ),
              ],
            ),
          ),
      ],
    );
    return compact ? rows : _box(child: rows);
  }

  Widget _shipmentCard(Map<String, dynamic> shipment, Map<String, String> c) {
    final status = shipment['status']?.toString() ?? '';
    final proof = shipment['proofReference']?.toString();
    final lines = _maps(shipment['lines']);
    final canShowProofImage = proof != null &&
        proof.startsWith('/') &&
        !proof.toLowerCase().endsWith('.pdf');
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFFF7F9FC),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '${shipment['carrier'] ?? '—'} · ${shipment['trackingNumber'] ?? '—'}',
                  style: const TextStyle(fontWeight: FontWeight.w700, color: _ink),
                ),
              ),
              _chip(c['ship_$status'] ?? status),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            '${_fmtDate(shipment['shippedAt'] ?? shipment['createdAt'])}'
            '${shipment['deliveredAt'] != null ? ' · ${c['delivered']} ${_fmtDate(shipment['deliveredAt'])}' : ''}',
            style: const TextStyle(fontSize: 11, color: _muted),
          ),
          if (shipment['hasPackingList'] == true) ...[
            const SizedBox(height: 6),
            OutlinedButton.icon(
              onPressed: () => _downloadPdf(
                'commercialFlow.packingListPdfMine',
                {'shipmentId': shipment['id']},
                'packing-list.pdf',
              ),
              icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
              label: Text('${c['packingList']} · PDF'),
            ),
          ],
          if (proof != null && proof.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text('${c['proof']} : $proof', style: const TextStyle(fontSize: 11, color: _ink)),
            if (canShowProofImage)
              FutureBuilder(
                future: widget.api.getBinary(proof),
                builder: (context, snapshot) {
                  if (!snapshot.hasData) return const SizedBox(height: 6);
                  return Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Image.memory(
                        snapshot.data!,
                        height: 140,
                        width: double.infinity,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => const SizedBox.shrink(),
                      ),
                    ),
                  );
                },
              ),
          ],
          if (lines.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(c['shipmentContents']!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _muted)),
            for (final line in lines)
              Text(
                '${line['productCode']} · ${line['productName']} × ${line['quantity']}',
                style: const TextStyle(fontSize: 12, color: _ink),
              ),
          ],
        ],
      ),
    );
  }

  String _eventLabel(Map<String, dynamic> event, List<Map<String, dynamic>> lines, Map<String, String> c) {
    final type = event['type']?.toString();
    final status = event['status']?.toString() ?? '';
    if (type == 'line_status') {
      final lineId = event['lineId'];
      final line = lines.where((l) => l['id'] == lineId).toList();
      final code = line.isEmpty ? '' : '${line.first['productCode']} · ';
      return '$code${c['line_$status'] ?? status}';
    }
    if (type == 'order_status') return c['order_$status'] ?? status;
    if (type == 'date_change') return c['dateChange']!;
    if (type == 'shipment') return '${c['order']} · ${c['ship_$status'] ?? status}';
    if (type == 'proforma') return c['proformas']!;
    return c['order']!;
  }

  @override
  Widget build(BuildContext context) {
    final c = portalStrings(AppStrings.of(context).locale);
    final order = dossier?['order'] == null
        ? null
        : Map<String, dynamic>.from(dossier!['order'] as Map);
    final offers = _maps(dossier?['offers']);
    final latest = offers.isEmpty ? null : offers.first;
    final older = offers.length > 1 ? offers.sublist(1) : const <Map<String, dynamic>>[];
    final requestedLines = _maps(dossier?['lines']);

    return Scaffold(
      appBar: AppBar(
        title: Text(
          dossier?['reference']?.toString() ?? c['dossiers']!,
          style: const TextStyle(fontWeight: FontWeight.w800, color: _navy),
        ),
        actions: [
          IconButton(
            tooltip: AppStrings.of(context)['refresh'],
            onPressed: loading ? null : () => _load(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => _load(),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
          children: [
            if (loading) const LinearProgressIndicator(),
            if (loading) const SizedBox(height: 8),
            if (error != null)
              _box(
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, color: Colors.red),
                    const SizedBox(width: 8),
                    Expanded(child: Text(error!)),
                    TextButton(onPressed: _load, child: Text(c['retry']!)),
                  ],
                ),
              ),
            if (!loading && error == null && dossier == null)
              _box(
                child: Column(
                  children: [
                    const Icon(Icons.folder_off_outlined, size: 40, color: _muted),
                    const SizedBox(height: 8),
                    Text(c['notFound']!, style: const TextStyle(color: _ink)),
                    const SizedBox(height: 8),
                    OutlinedButton(onPressed: _load, child: Text(c['retry']!)),
                  ],
                ),
              ),
            if (dossier != null) ...[
              _box(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(c['request']!, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: _blue)),
                              const SizedBox(height: 3),
                              Text('${dossier!['reference']}', style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: _navy)),
                              const SizedBox(height: 3),
                              Text('${c['created']} ${_fmtDate(dossier!['createdAt'])}', style: const TextStyle(fontSize: 12, color: _muted)),
                            ],
                          ),
                        ),
                        _chip(
                          order != null
                              ? '${c['order_${order['status']}'] ?? order['status']}'
                              : dossier!['status'] == 'revision_requested'
                                  ? c['revisionRequested']!
                                  : latest != null
                                      ? '${c['offer_${latest['status']}'] ?? latest['status']}'
                                      : '${dossier!['status']}',
                        ),
                      ],
                    ),
                    if (dossier!['customerMessage'] != null &&
                        dossier!['customerMessage'].toString().trim().isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text('${dossier!['customerMessage']}', style: const TextStyle(color: _ink)),
                    ],
                  ],
                ),
              ),
              if (actionSaved)
                _box(
                  padding: const EdgeInsets.all(10),
                  child: Text(c['actionSaved']!, style: const TextStyle(color: _blue, fontWeight: FontWeight.w700)),
                ),
              if (order == null && dossier!['status'] == 'revision_requested')
                _box(
                  padding: const EdgeInsets.all(10),
                  child: Text(c['revisionRequested']!, style: const TextStyle(color: _blue, fontWeight: FontWeight.w700)),
                ),
              if (actionError != null)
                _box(
                  padding: const EdgeInsets.all(10),
                  child: Text('$actionError', style: TextStyle(color: Colors.red.shade700)),
                ),
              if (order != null)
                _box(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c['orderStarted']!, style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
                      const SizedBox(height: 3),
                      Text(c['orderStartedHint']!, style: const TextStyle(fontSize: 13, color: _muted)),
                    ],
                  ),
                ),
              if (order == null && latest == null)
                _box(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c['request']!, style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
                      const SizedBox(height: 4),
                      Text(c['noOfferYet']!, style: const TextStyle(fontSize: 13, color: _muted)),
                      for (final line in requestedLines) _lineTile(line, c, currency: dossier!['currency']?.toString()),
                    ],
                  ),
                ),
              if (order == null && latest != null) _offerCard(latest, c),
              if (older.isNotEmpty)
                _box(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c['previousOffers']!, style: const TextStyle(fontWeight: FontWeight.w800, color: _ink)),
                      const SizedBox(height: 4),
                      for (final offer in older)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text('${offer['number']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: Text(
                            '${c['offer_${offer['status']}'] ?? offer['status']} · ${offer['total'] ?? '—'} ${offer['currency'] ?? ''}'
                            '${offer['validUntil'] != null ? '\n${c['validity']} ${_fmtDate(offer['validUntil'])}' : ''}',
                          ),
                          trailing: offer['hasPdf'] == true
                              ? IconButton(
                                  tooltip: c['downloadPdf'],
                                  icon: const Icon(Icons.picture_as_pdf_outlined),
                                  onPressed: () => _downloadPdf(
                                    'commercialFlow.offerPdfMine',
                                    {'offerId': offer['id']},
                                    '${offer['number'] ?? 'offre'}.pdf',
                                  ),
                                )
                              : null,
                        ),
                    ],
                  ),
                ),
              if (order != null) _orderSection(order, c),
            ],
          ],
        ),
      ),
    );
  }
}
