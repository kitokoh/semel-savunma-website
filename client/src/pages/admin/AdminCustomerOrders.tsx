import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { ProductQuickView } from "@/components/ProductQuickView";
import { cn } from "@/lib/utils";
import OperationsHelp from "./OperationsHelp";

const COPY = {
  fr: {
    title: "Commandes clients", newOrder: "Nouvelle commande", customer: "Client", email: "E-mail",
    company: "Société", phone: "Téléphone", address: "Adresse", country: "Pays", taxId: "VKN / TCKN",
    taxOffice: "Bureau des impôts", locale: "Langue", currency: "Devise", note: "Note",
    lines: "Lignes", addLine: "Ajouter une ligne", code: "Référence", name: "Désignation", qty: "Qté", unit: "P.U.",
    create: "Enregistrer la commande", creating: "Enregistrement…", cancel: "Annuler",
    sendOffer: "Envoyer l'offre", offerAmount: "Montant de l'offre", validUntil: "Valable jusqu'au",
    sendProforma: "Envoyer la proforma", sendInvoice: "Émettre la facture e-Fatura",
    sent: "Envoyé", failed: "Échec", notSent: "Non envoyé", detail: "Détail", documents: "Documents",
    noOrders: "Aucune commande", noOrdersHint: "Créez une commande pour démarrer le parcours.",
    status: "Statut", actions: "Actions", close: "Fermer", loading: "Chargement…",
    offerSent: "Offre envoyée", offerFailed: "Offre non envoyée", proformaSent: "Proforma envoyée",
    proformaFailed: "Proforma non envoyée", invoiceIssued: "Facture émise", invoiceFailed: "Facture non émise",
    invoiceUuid: "UUID GİB", acceptedBy: "Acceptée par", signedBy: "Signée par", at: "le",
    efaturaMissing: "Intégration e-Fatura non configurée : renseignez-la dans Intégrations → e-Fatura.",
    link: "Lien client", copy: "Copier", copied: "Copié",
  },
  en: {
    title: "Customer orders", newOrder: "New order", customer: "Customer", email: "Email",
    company: "Company", phone: "Phone", address: "Address", country: "Country", taxId: "VKN / TCKN",
    taxOffice: "Tax office", locale: "Language", currency: "Currency", note: "Note",
    lines: "Lines", addLine: "Add a line", code: "Reference", name: "Description", qty: "Qty", unit: "Unit price",
    create: "Save order", creating: "Saving…", cancel: "Cancel",
    sendOffer: "Send offer", offerAmount: "Offer amount", validUntil: "Valid until",
    sendProforma: "Send proforma", sendInvoice: "Issue e-Fatura invoice",
    sent: "Sent", failed: "Failed", notSent: "Not sent", detail: "Detail", documents: "Documents",
    noOrders: "No orders", noOrdersHint: "Create an order to start the flow.",
    status: "Status", actions: "Actions", close: "Close", loading: "Loading…",
    offerSent: "Offer sent", offerFailed: "Offer not sent", proformaSent: "Proforma sent",
    proformaFailed: "Proforma not sent", invoiceIssued: "Invoice issued", invoiceFailed: "Invoice not issued",
    invoiceUuid: "GİB UUID", acceptedBy: "Accepted by", signedBy: "Signed by", at: "on",
    efaturaMissing: "e-Fatura integration not configured: set it in Integrations → e-Fatura.",
    link: "Customer link", copy: "Copy", copied: "Copied",
  },
  tr: {
    title: "Müşteri siparişleri", newOrder: "Yeni sipariş", customer: "Müşteri", email: "E-posta",
    company: "Şirket", phone: "Telefon", address: "Adres", country: "Ülke", taxId: "VKN / TCKN",
    taxOffice: "Vergi dairesi", locale: "Dil", currency: "Para birimi", note: "Not",
    lines: "Satırlar", addLine: "Satır ekle", code: "Referans", name: "Açıklama", qty: "Adet", unit: "Birim fiyat",
    create: "Siparişi kaydet", creating: "Kaydediliyor…", cancel: "İptal",
    sendOffer: "Teklifi gönder", offerAmount: "Teklif tutarı", validUntil: "Geçerlilik tarihi",
    sendProforma: "Proformayı gönder", sendInvoice: "e-Fatura düzenle",
    sent: "Gönderildi", failed: "Başarısız", notSent: "Gönderilmedi", detail: "Ayrıntı", documents: "Belgeler",
    noOrders: "Sipariş yok", noOrdersHint: "Akışı başlatmak için bir sipariş oluşturun.",
    status: "Durum", actions: "İşlemler", close: "Kapat", loading: "Yükleniyor…",
    offerSent: "Teklif gönderildi", offerFailed: "Teklif gönderilemedi", proformaSent: "Proforma gönderildi",
    proformaFailed: "Proforma gönderilemedi", invoiceIssued: "Fatura düzenlendi", invoiceFailed: "Fatura düzenlenemedi",
    invoiceUuid: "GİB UUID", acceptedBy: "Kabul eden", signedBy: "İmzalayan", at: "tarih",
    efaturaMissing: "e-Fatura entegrasyonu yapılandırılmadı: Entegrasyonlar → e-Fatura bölümünden ayarlayın.",
    link: "Müşteri bağlantısı", copy: "Kopyala", copied: "Kopyalandı",
  },
  ar: {
    title: "طلبات العملاء", newOrder: "طلب جديد", customer: "العميل", email: "البريد الإلكتروني",
    company: "الشركة", phone: "الهاتف", address: "العنوان", country: "البلد", taxId: "VKN / TCKN",
    taxOffice: "مكتب الضرائب", locale: "اللغة", currency: "العملة", note: "ملاحظة",
    lines: "البنود", addLine: "إضافة بند", code: "المرجع", name: "الوصف", qty: "الكمية", unit: "سعر الوحدة",
    create: "حفظ الطلب", creating: "جارٍ الحفظ…", cancel: "إلغاء",
    sendOffer: "إرسال العرض", offerAmount: "مبلغ العرض", validUntil: "صالح حتى",
    sendProforma: "إرسال الفاتورة المبدئية", sendInvoice: "إصدار فاتورة e-Fatura",
    sent: "أُرسل", failed: "فشل", notSent: "لم يُرسل", detail: "التفاصيل", documents: "المستندات",
    noOrders: "لا توجد طلبات", noOrdersHint: "أنشئ طلبًا لبدء المسار.",
    status: "الحالة", actions: "الإجراءات", close: "إغلاق", loading: "جارٍ التحميل…",
    offerSent: "أُرسل العرض", offerFailed: "لم يُرسل العرض", proformaSent: "أُرسلت الفاتورة المبدئية",
    proformaFailed: "لم تُرسل الفاتورة المبدئية", invoiceIssued: "أُصدرت الفاتورة", invoiceFailed: "لم تُصدر الفاتورة",
    invoiceUuid: "UUID GİB", acceptedBy: "قبله", signedBy: "وقّعه", at: "في",
    efaturaMissing: "تكامل e-Fatura غير مُعد: اضبطه في التكاملات → e-Fatura.",
    link: "رابط العميل", copy: "نسخ", copied: "تم النسخ",
  },
  ru: {
    title: "Заказы клиентов", newOrder: "Новый заказ", customer: "Клиент", email: "Эл. почта",
    company: "Компания", phone: "Телефон", address: "Адрес", country: "Страна", taxId: "VKN / TCKN",
    taxOffice: "Налоговая инспекция", locale: "Язык", currency: "Валюта", note: "Примечание",
    lines: "Позиции", addLine: "Добавить позицию", code: "Артикул", name: "Наименование", qty: "Кол-во", unit: "Цена",
    create: "Сохранить заказ", creating: "Сохранение…", cancel: "Отмена",
    sendOffer: "Отправить предложение", offerAmount: "Сумма предложения", validUntil: "Действует до",
    sendProforma: "Отправить проформу", sendInvoice: "Выставить счёт e-Fatura",
    sent: "Отправлено", failed: "Ошибка", notSent: "Не отправлено", detail: "Подробности", documents: "Документы",
    noOrders: "Заказов нет", noOrdersHint: "Создайте заказ, чтобы начать процесс.",
    status: "Статус", actions: "Действия", close: "Закрыть", loading: "Загрузка…",
    offerSent: "Предложение отправлено", offerFailed: "Предложение не отправлено", proformaSent: "Проформа отправлена",
    proformaFailed: "Проформа не отправлена", invoiceIssued: "Счёт выставлен", invoiceFailed: "Счёт не выставлен",
    invoiceUuid: "UUID GİB", acceptedBy: "Принял", signedBy: "Подписал", at: "дата",
    efaturaMissing: "Интеграция e-Fatura не настроена: задайте её в разделе Интеграции → e-Fatura.",
    link: "Ссылка для клиента", copy: "Копировать", copied: "Скопировано",
  },
  uk: {
    title: "Замовлення клієнтів", newOrder: "Нове замовлення", customer: "Клієнт", email: "Ел. пошта",
    company: "Компанія", phone: "Телефон", address: "Адреса", country: "Країна", taxId: "VKN / TCKN",
    taxOffice: "Податкова інспекція", locale: "Мова", currency: "Валюта", note: "Примітка",
    lines: "Позиції", addLine: "Додати позицію", code: "Артикул", name: "Найменування", qty: "К-сть", unit: "Ціна",
    create: "Зберегти замовлення", creating: "Збереження…", cancel: "Скасувати",
    sendOffer: "Надіслати пропозицію", offerAmount: "Сума пропозиції", validUntil: "Дійсна до",
    sendProforma: "Надіслати проформу", sendInvoice: "Виставити рахунок e-Fatura",
    sent: "Надіслано", failed: "Помилка", notSent: "Не надіслано", detail: "Деталі", documents: "Документи",
    noOrders: "Замовлень немає", noOrdersHint: "Створіть замовлення, щоб почати процес.",
    status: "Статус", actions: "Дії", close: "Закрити", loading: "Завантаження…",
    offerSent: "Пропозицію надіслано", offerFailed: "Пропозицію не надіслано", proformaSent: "Проформу надіслано",
    proformaFailed: "Проформу не надіслано", invoiceIssued: "Рахунок виставлено", invoiceFailed: "Рахунок не виставлено",
    invoiceUuid: "UUID GİB", acceptedBy: "Прийняв", signedBy: "Підписав", at: "дата",
    efaturaMissing: "Інтеграцію e-Fatura не налаштовано: задайте її в розділі Інтеграції → e-Fatura.",
    link: "Посилання для клієнта", copy: "Копіювати", copied: "Скопійовано",
  },
} as const;

const EXTRA = {
  fr: {
    editLines: "Modifier les lignes et les prix", saveLines: "Enregistrer la nouvelle version", removeLine: "Retirer", linesUpdated: "Lignes mises à jour. L’ancienne offre est expirée.",
    recordAcceptance: "Consigner l’accord reçu hors du site", acceptanceName: "Nom de la personne ayant accepté", acceptanceEvidence: "Trace de l’accord (appel, e-mail ou WhatsApp)", acceptanceHint: "Cette action sera enregistrée comme saisie par un administrateur, pas comme un clic du client.", acceptanceSaved: "Accord client consigné.", offerValidityHelp: "Durée par défaut réglable dans Paramètres → Parcours commercial.",
    importPdf: "Importer un PDF", importing: "Lecture du PDF…", importHint: "Le PDF est analysé et pré-remplit le formulaire ; rien n'est créé avant votre confirmation.",
    importWarnings: "Points à vérifier", importFailed: "Import impossible",
    smtpOff: "Aucun serveur SMTP n'est configuré : l'e-mail ne partira pas. Vous pouvez télécharger le PDF, l'envoyer depuis votre messagerie, puis marquer le document comme envoyé.",
    downloadPdf: "Télécharger le PDF", openMail: "Ouvrir dans ma messagerie", markSent: "Marquer envoyé manuellement", marked: "Marqué envoyé manuellement.",
    packingTitle: "Packing list (après facture)", packingHint: "Renseignez le transitaire ou le transporteur, générez le packing list puis envoyez-le.",
    partnerType: "Partenaire", forwarder: "Transitaire", carrier: "Transporteur", partnerName: "Nom du partenaire",
    partnerEmail: "E-mail du partenaire", partnerContact: "Contact", partnerAddress: "Adresse", tracking: "N° de suivi",
    incoterm: "Incoterm", packages: "Nombre de colis", grossWeight: "Poids brut (kg)", netWeight: "Poids net (kg)",
    savePacking: "Générer le packing list", packingSaved: "Packing list généré.", sendPacking: "Envoyer le packing list",
    packingSent: "Packing list envoyé", packingFailed: "Packing list non envoyé", packingNeedsInvoice: "Le packing list se génère après l'émission de la facture.",
  },
  en: {
    editLines: "Edit lines and prices", saveLines: "Save revised lines", removeLine: "Remove", linesUpdated: "Lines updated. The previous offer has expired.",
    recordAcceptance: "Record acceptance received outside the site", acceptanceName: "Name of the person who accepted", acceptanceEvidence: "Evidence (call, email or WhatsApp)", acceptanceHint: "This is recorded as an administrator entry, not as a customer click.", acceptanceSaved: "Customer acceptance recorded.", offerValidityHelp: "Default duration is adjustable in Settings → Commercial workflow.",
    importPdf: "Import a PDF", importing: "Reading PDF…", importHint: "The PDF is parsed and pre-fills the form; nothing is created until you confirm.",
    importWarnings: "Points to check", importFailed: "Import failed",
    smtpOff: "No SMTP server is configured: the email will not be sent. You can download the PDF, send it from your mailbox, then mark the document as sent.",
    downloadPdf: "Download PDF", openMail: "Open in my mail app", markSent: "Mark as sent manually", marked: "Marked as sent manually.",
    packingTitle: "Packing list (after invoice)", packingHint: "Fill in the forwarder or carrier, generate the packing list, then send it.",
    partnerType: "Partner", forwarder: "Forwarder", carrier: "Carrier", partnerName: "Partner name",
    partnerEmail: "Partner email", partnerContact: "Contact", partnerAddress: "Address", tracking: "Tracking number",
    incoterm: "Incoterm", packages: "Number of packages", grossWeight: "Gross weight (kg)", netWeight: "Net weight (kg)",
    savePacking: "Generate packing list", packingSaved: "Packing list generated.", sendPacking: "Send packing list",
    packingSent: "Packing list sent", packingFailed: "Packing list not sent", packingNeedsInvoice: "The packing list is generated after the invoice is issued.",
  },
  tr: {
    editLines: "Satırları ve fiyatları düzenle", saveLines: "Yeni sürümü kaydet", removeLine: "Kaldır", linesUpdated: "Satırlar güncellendi. Önceki teklifin süresi sona erdi.",
    recordAcceptance: "Site dışından alınan kabulü kaydet", acceptanceName: "Kabul eden kişinin adı", acceptanceEvidence: "Kabul kaydı (arama, e-posta veya WhatsApp)", acceptanceHint: "Bu işlem müşteri tıklaması olarak değil, yönetici kaydı olarak tutulur.", acceptanceSaved: "Müşteri kabulü kaydedildi.", offerValidityHelp: "Varsayılan süre Ayarlar → Ticari süreç bölümünden değiştirilebilir.",
    importPdf: "PDF içe aktar", importing: "PDF okunuyor…", importHint: "PDF analiz edilip formu doldurur; onayınız olmadan sipariş oluşturulmaz.",
    importWarnings: "Kontrol edilmesi gerekenler", importFailed: "İçe aktarma başarısız",
    smtpOff: "SMTP sunucusu yapılandırılmamış; e-posta gönderilmeyecek. PDF’yi indirip e-posta uygulamanızdan gönderin, ardından belgeyi manuel olarak gönderildi işaretleyin.",
    downloadPdf: "PDF indir", openMail: "E-posta uygulamamda aç", markSent: "Manuel gönderildi işaretle", marked: "Manuel olarak gönderildi işaretlendi.",
    packingTitle: "Paketleme listesi (faturadan sonra)", packingHint: "Nakliyeci veya taşıyıcı bilgilerini girin, listeyi oluşturun ve gönderin.",
    partnerType: "İş ortağı", forwarder: "Nakliyeci", carrier: "Taşıyıcı", partnerName: "İş ortağı adı",
    partnerEmail: "İş ortağı e-postası", partnerContact: "İrtibat", partnerAddress: "Adres", tracking: "Takip numarası",
    incoterm: "Incoterm", packages: "Paket sayısı", grossWeight: "Brüt ağırlık (kg)", netWeight: "Net ağırlık (kg)",
    savePacking: "Paketleme listesi oluştur", packingSaved: "Paketleme listesi oluşturuldu.", sendPacking: "Paketleme listesini gönder",
    packingSent: "Paketleme listesi gönderildi", packingFailed: "Paketleme listesi gönderilemedi", packingNeedsInvoice: "Paketleme listesi fatura düzenlendikten sonra oluşturulur.",
  },
  ar: {
    editLines: "تعديل البنود والأسعار", saveLines: "حفظ النسخة المعدلة", removeLine: "إزالة", linesUpdated: "تم تحديث البنود وانتهت صلاحية العرض السابق.",
    recordAcceptance: "تسجيل الموافقة المستلمة خارج الموقع", acceptanceName: "اسم الشخص الذي وافق", acceptanceEvidence: "دليل الموافقة (مكالمة أو بريد أو واتساب)", acceptanceHint: "سيُسجّل هذا الإجراء كإدخال من المسؤول، وليس كنقرة من العميل.", acceptanceSaved: "تم تسجيل موافقة العميل.", offerValidityHelp: "يمكن تعديل المدة الافتراضية من الإعدادات ← المسار التجاري.",
    importPdf: "استيراد PDF", importing: "جارٍ قراءة PDF…", importHint: "يُحلَّل الملف ويملأ النموذج؛ لا يُنشأ شيء قبل تأكيدك.",
    importWarnings: "نقاط للمراجعة", importFailed: "تعذّر الاستيراد",
    smtpOff: "لم يُعدّ خادم SMTP؛ لن يُرسل البريد. نزّل PDF وأرسله من تطبيق البريد ثم علّم المستند بأنه أُرسل يدويًا.",
    downloadPdf: "تنزيل PDF", openMail: "فتح في تطبيق البريد", markSent: "وضع علامة أُرسل يدويًا", marked: "تم وضع علامة أُرسل يدويًا.",
    packingTitle: "قائمة التعبئة (بعد الفاتورة)", packingHint: "أدخل بيانات وكيل الشحن أو الناقل، وأنشئ القائمة ثم أرسلها.",
    partnerType: "الشريك", forwarder: "وكيل الشحن", carrier: "الناقل", partnerName: "اسم الشريك",
    partnerEmail: "بريد الشريك", partnerContact: "جهة الاتصال", partnerAddress: "العنوان", tracking: "رقم التتبع",
    incoterm: "شرط التسليم", packages: "عدد الطرود", grossWeight: "الوزن الإجمالي (كغ)", netWeight: "الوزن الصافي (كغ)",
    savePacking: "إنشاء قائمة التعبئة", packingSaved: "تم إنشاء قائمة التعبئة.", sendPacking: "إرسال قائمة التعبئة",
    packingSent: "تم إرسال قائمة التعبئة", packingFailed: "تعذّر إرسال قائمة التعبئة", packingNeedsInvoice: "تُنشأ قائمة التعبئة بعد إصدار الفاتورة.",
  },
  ru: {
    editLines: "Изменить позиции и цены", saveLines: "Сохранить новую версию", removeLine: "Удалить", linesUpdated: "Позиции обновлены. Срок прежнего предложения истёк.",
    recordAcceptance: "Записать согласие, полученное вне сайта", acceptanceName: "Имя согласившегося лица", acceptanceEvidence: "Подтверждение (звонок, письмо или WhatsApp)", acceptanceHint: "Действие будет записано администратором, а не как нажатие клиента.", acceptanceSaved: "Согласие клиента записано.", offerValidityHelp: "Срок по умолчанию меняется в Настройки → Коммерческий процесс.",
    importPdf: "Импорт PDF", importing: "Чтение PDF…", importHint: "PDF заполняет форму; заказ не создаётся до вашего подтверждения.",
    importWarnings: "Проверьте данные", importFailed: "Не удалось импортировать",
    smtpOff: "SMTP-сервер не настроен; письмо не отправится. Скачайте PDF, отправьте его из почты и отметьте документ как отправленный вручную.",
    downloadPdf: "Скачать PDF", openMail: "Открыть почту", markSent: "Отметить отправленным вручную", marked: "Отмечено как отправленное вручную.",
    packingTitle: "Упаковочный лист (после счёта)", packingHint: "Укажите экспедитора или перевозчика, сформируйте лист и отправьте его.",
    partnerType: "Партнёр", forwarder: "Экспедитор", carrier: "Перевозчик", partnerName: "Название партнёра",
    partnerEmail: "Эл. почта партнёра", partnerContact: "Контакт", partnerAddress: "Адрес", tracking: "Номер отслеживания",
    incoterm: "Инкотермс", packages: "Количество мест", grossWeight: "Вес брутто (кг)", netWeight: "Вес нетто (кг)",
    savePacking: "Создать упаковочный лист", packingSaved: "Упаковочный лист создан.", sendPacking: "Отправить упаковочный лист",
    packingSent: "Упаковочный лист отправлен", packingFailed: "Не удалось отправить упаковочный лист", packingNeedsInvoice: "Упаковочный лист создаётся после выставления счёта.",
  },
  uk: {
    editLines: "Змінити позиції та ціни", saveLines: "Зберегти нову версію", removeLine: "Видалити", linesUpdated: "Позиції оновлено. Попередня пропозиція втратила чинність.",
    recordAcceptance: "Зафіксувати згоду, отриману поза сайтом", acceptanceName: "Ім’я особи, яка погодилася", acceptanceEvidence: "Підтвердження (дзвінок, лист або WhatsApp)", acceptanceHint: "Дію буде записано адміністратором, а не як натискання клієнта.", acceptanceSaved: "Згоду клієнта зафіксовано.", offerValidityHelp: "Типовий строк можна змінити в Налаштування → Комерційний процес.",
    importPdf: "Імпортувати PDF", importing: "Читання PDF…", importHint: "PDF заповнить форму; замовлення не створюється без вашого підтвердження.",
    importWarnings: "Перевірте дані", importFailed: "Не вдалося імпортувати",
    smtpOff: "SMTP-сервер не налаштовано; лист не буде надіслано. Завантажте PDF, надішліть його зі своєї пошти й позначте документ як надісланий вручну.",
    downloadPdf: "Завантажити PDF", openMail: "Відкрити пошту", markSent: "Позначити надісланим вручну", marked: "Позначено як надісланий вручну.",
    packingTitle: "Пакувальний лист (після рахунку)", packingHint: "Укажіть експедитора або перевізника, створіть лист і надішліть його.",
    partnerType: "Партнер", forwarder: "Експедитор", carrier: "Перевізник", partnerName: "Назва партнера",
    partnerEmail: "Ел. пошта партнера", partnerContact: "Контакт", partnerAddress: "Адреса", tracking: "Номер відстеження",
    incoterm: "Інкотермс", packages: "Кількість місць", grossWeight: "Вага брутто (кг)", netWeight: "Вага нетто (кг)",
    savePacking: "Створити пакувальний лист", packingSaved: "Пакувальний лист створено.", sendPacking: "Надіслати пакувальний лист",
    packingSent: "Пакувальний лист надіслано", packingFailed: "Не вдалося надіслати пакувальний лист", packingNeedsInvoice: "Пакувальний лист створюється після виставлення рахунку.",
  },
} as const;

type Line = { productCode: string; productName: string; quantity: number; unitPrice: string };

function priceCents(value: string): bigint {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value.trim());
  return match ? BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0") : 0n;
}

function formattedTotal(lines: Line[]): string {
  const cents = lines.reduce((sum, line) => sum + priceCents(line.unitPrice) * BigInt(Math.max(1, Math.trunc(line.quantity))), 0n);
  return formatCents(cents);
}

function formatCents(cents: bigint): string {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

function lineSubtotal(line: Line): string {
  return formatCents(priceCents(line.unitPrice) * BigInt(Math.max(1, Math.trunc(line.quantity))));
}

export default function AdminCustomerOrders() {
  const { locale } = useI18n();
  const c = COPY[locale as keyof typeof COPY] ?? COPY.fr;
  const x = EXTRA[locale as keyof typeof EXTRA] ?? EXTRA.fr;
  const flowHints: Record<string, string> = {
    fr: { received: "Étape 1 · Vérifiez les lignes et les prix, puis envoyez l’offre. La demande n’est pas encore une commande acceptée.", offer_sent: "Étape 2 · Attendez la décision du client. Une révision des lignes invalide l’offre précédente.", accepted: "Étape 3 · L’offre est acceptée. Préparez puis envoyez la proforma.", proforma_sent: "Étape 4 · La proforma est envoyée. La facture attend la signature du client.", proforma_signed: "Étape 5 · La proforma est signée. Vous pouvez émettre la facture e-Fatura.", invoiced: "Étape 6 · Facture émise. Préparez les informations de transport et le packing list." },
    en: { received: "Step 1 · Review the lines and prices, then send the offer. The request is not an accepted order yet.", offer_sent: "Step 2 · Wait for the customer’s decision. Revising lines invalidates the previous offer.", accepted: "Step 3 · The offer is accepted. Prepare and send the proforma.", proforma_sent: "Step 4 · The proforma was sent. Invoicing waits for the customer’s signature.", proforma_signed: "Step 5 · The proforma is signed. You can issue the e-Fatura invoice.", invoiced: "Step 6 · Invoice issued. Prepare shipping details and the packing list." },
    tr: { received: "1. adım · Satırları ve fiyatları kontrol edip teklifi gönderin. Talep henüz kabul edilmiş sipariş değildir.", offer_sent: "2. adım · Müşterinin kararını bekleyin. Satırları değiştirmek önceki teklifi geçersiz kılar.", accepted: "3. adım · Teklif kabul edildi. Proformayı hazırlayıp gönderin.", proforma_sent: "4. adım · Proforma gönderildi. Fatura için müşterinin imzası bekleniyor.", proforma_signed: "5. adım · Proforma imzalandı. e-Fatura düzenleyebilirsiniz.", invoiced: "6. adım · Fatura düzenlendi. Nakliye bilgilerini ve paketleme listesini hazırlayın." },
    ar: { received: "الخطوة 1 · راجع البنود والأسعار ثم أرسل العرض. لم يصبح الطلب مقبولًا بعد.", offer_sent: "الخطوة 2 · انتظر قرار العميل. تعديل البنود يُبطل العرض السابق.", accepted: "الخطوة 3 · تم قبول العرض. أعد الفاتورة الأولية وأرسلها.", proforma_sent: "الخطوة 4 · أُرسلت الفاتورة الأولية. ننتظر توقيع العميل قبل إصدار الفاتورة.", proforma_signed: "الخطوة 5 · وُقّعت الفاتورة الأولية. يمكنك إصدار فاتورة e-Fatura.", invoiced: "الخطوة 6 · أُصدرت الفاتورة. جهّز بيانات الشحن وقائمة التعبئة." },
    ru: { received: "Шаг 1 · Проверьте позиции и цены, затем отправьте предложение. Запрос ещё не стал принятым заказом.", offer_sent: "Шаг 2 · Дождитесь решения клиента. Изменение позиций аннулирует предыдущее предложение.", accepted: "Шаг 3 · Предложение принято. Подготовьте и отправьте проформу.", proforma_sent: "Шаг 4 · Проформа отправлена. Для выставления счёта нужна подпись клиента.", proforma_signed: "Шаг 5 · Проформа подписана. Можно выставить счёт e-Fatura.", invoiced: "Шаг 6 · Счёт выставлен. Подготовьте данные перевозки и упаковочный лист." },
    uk: { received: "Крок 1 · Перевірте позиції та ціни й надішліть пропозицію. Запит ще не став прийнятим замовленням.", offer_sent: "Крок 2 · Дочекайтеся рішення клієнта. Зміна позицій анулює попередню пропозицію.", accepted: "Крок 3 · Пропозицію прийнято. Підготуйте та надішліть проформу.", proforma_sent: "Крок 4 · Проформу надіслано. Для рахунку потрібен підпис клієнта.", proforma_signed: "Крок 5 · Проформу підписано. Можна виставити рахунок e-Fatura.", invoiced: "Крок 6 · Рахунок виставлено. Підготуйте дані перевезення та пакувальний лист." },
  }[locale] ?? {
    received: "Review the lines and prices, then send the offer.", offer_sent: "Wait for the customer’s decision.", accepted: "Prepare and send the proforma.", proforma_sent: "Wait for the customer’s signature.", proforma_signed: "Issue the e-Fatura invoice.", invoiced: "Prepare shipping details and the packing list.",
  };
  const [importing, setImporting] = useState(false);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [packing, setPacking] = useState({
    partnerType: "forwarder", partnerName: "", partnerEmail: "", partnerContact: "", partnerAddress: "",
    trackingNumber: "", incoterm: "", packages: 1, grossWeightKg: "", netWeightKg: "", notes: "",
  });
  const [packingId, setPackingId] = useState<string | null>(null);
  const [packingPdf, setPackingPdf] = useState<string | null>(null);
  const [docPdf, setDocPdf] = useState<string | null>(null);
  const [docMailto, setDocMailto] = useState<string | null>(null);
  const [smtpOff, setSmtpOff] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [productCode, setProductCode] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [form, setForm] = useState({
    customerName: "", customerEmail: "", customerCompany: "", customerPhone: "", customerAddress: "",
    customerCountry: "", customerTaxId: "", customerTaxOffice: "", locale: "fr", currency: "EUR", note: "",
  });
  const [lines, setLines] = useState<Line[]>([{ productCode: "", productName: "", quantity: 1, unitPrice: "" }]);
  const [offer, setOffer] = useState({ validUntil: "", note: "" });
  const [proforma, setProforma] = useState({ validUntil: "", note: "" });
  const [acceptanceName, setAcceptanceName] = useState("");
  const [acceptanceEvidence, setAcceptanceEvidence] = useState("");
  const [editingLines, setEditingLines] = useState(false);
  const [draftLines, setDraftLines] = useState<Line[]>([]);

  const list = trpc.customerOrders.list.useQuery({});
  const detail = trpc.customerOrders.get.useQuery({ id: openId ?? "" }, { enabled: Boolean(openId) });
  const efatura = trpc.customerOrders.efaturaStatus.useQuery();
  const commercialSettings = trpc.cms.adminSettings.useQuery();
  const defaultOfferDays = Number(commercialSettings.data?.find((row) => row.key === "commercial.offerValidityDays")?.value ?? 30);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());

  const create = trpc.customerOrders.create.useMutation({
    onSuccess: () => { setCreating(false); setFeedback({ ok: true, text: c.create }); void list.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const updateLines = trpc.customerOrders.updateLines.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? x.linesUpdated : r.error });
      if (r.ok) { setEditingLines(false); void list.refetch(); void detail.refetch(); }
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendOffer = trpc.customerOrders.sendOffer.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? c.offerSent : `${c.offerFailed} — ${r.detail ?? ""}` });
      setLink(r.link ?? null);
      void list.refetch(); void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const recordAcceptance = trpc.customerOrders.recordOfferAcceptance.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? x.acceptanceSaved : r.error });
      if (r.ok) { setAcceptanceName(""); setAcceptanceEvidence(""); void list.refetch(); void detail.refetch(); }
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendProforma = trpc.customerOrders.sendProforma.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? c.proformaSent : `${c.proformaFailed} — ${r.detail ?? ""}` });
      setLink(r.link ?? null);
      void list.refetch(); void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendInvoice = trpc.customerOrders.sendInvoice.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? `${c.invoiceIssued} · ${c.invoiceUuid} ${r.uuid}` : `${c.invoiceFailed} — ${r.error ?? ""}` });
      setSmtpOff(r.ok && r.smtpConfigured === false);
      setDocPdf(r.pdf ?? null); setDocMailto(r.mailto ?? null);
      void list.refetch(); void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const importPdf = trpc.customerOrders.importFromPdf.useMutation({
    onSuccess: (r) => {
      setImporting(false);
      if (!r.ok) { setFeedback({ ok: false, text: `${x.importFailed} — ${r.error}` }); return; }
      const d = r.draft;
      setForm((v) => ({
        ...v,
        customerName: d.customerName ?? v.customerName,
        customerEmail: d.customerEmail ?? v.customerEmail,
        customerCompany: d.customerCompany ?? v.customerCompany,
        customerAddress: d.customerAddress ?? v.customerAddress,
        customerTaxId: d.customerTaxId ?? v.customerTaxId,
        customerTaxOffice: d.customerTaxOffice ?? v.customerTaxOffice,
        currency: d.currency ?? v.currency,
      }));
      if (d.lines.length) setLines(d.lines);
      setImportWarnings(d.warnings);
      setCreating(true);
      setFeedback({ ok: true, text: d.reference ? `PDF importé (${d.reference}) — vérifiez puis enregistrez.` : "PDF importé — vérifiez puis enregistrez." });
    },
    onError: (e) => { setImporting(false); setFeedback({ ok: false, text: e.message }); },
  });
  const savePacking = trpc.customerOrders.savePackingList.useMutation({
    onSuccess: (r) => {
      if (!r.ok) { setFeedback({ ok: false, text: r.error }); return; }
      setPackingId(r.id); setPackingPdf(r.pdf);
      setFeedback({ ok: true, text: `${x.packingSaved} ${r.number}` });
      void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const sendPacking = trpc.customerOrders.sendPackingList.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? x.packingSent : `${x.packingFailed} — ${r.detail ?? r.error ?? ""}` });
      setSmtpOff(r.smtpConfigured === false);
      setPackingPdf(r.pdf ?? null);
      void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const markDoc = trpc.customerOrders.markDocumentSent.useMutation({
    onSuccess: () => { setFeedback({ ok: true, text: x.marked }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const markPacking = trpc.customerOrders.markPackingListSent.useMutation({
    onSuccess: () => { setFeedback({ ok: true, text: x.marked }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });

  function onPickPdf(file: File | null) {
    if (!file) return;
    setImporting(true); setImportWarnings([]);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result ?? "").split(",")[1] ?? "";
      importPdf.mutate({ filename: file.name, base64 });
    };
    reader.onerror = () => { setImporting(false); setFeedback({ ok: false, text: x.importFailed }); };
    reader.readAsDataURL(file);
  }

  function downloadBase64(base64: string, name: string) {
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  }

  const rows = list.data ?? [];
  const open = detail.data;

  function submitCreate() {
    create.mutate({
      ...form,
      customerCompany: form.customerCompany || null, customerPhone: form.customerPhone || null,
      customerAddress: form.customerAddress || null, customerCountry: form.customerCountry || null,
      customerTaxId: form.customerTaxId || null, customerTaxOffice: form.customerTaxOffice || null,
      note: form.note || null,
      locale: form.locale as "fr" | "en" | "ar" | "tr" | "ru" | "uk",
      currency: form.currency as "EUR" | "TRY" | "USD" | "GBP",
      items: lines.filter((l) => l.productCode && l.productName && l.unitPrice),
    });
  }

  return (
    <AdminShell>
      <OperationsHelp id="customerOrders" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-paper">{c.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <label className="btn btn--ghost btn--sm cursor-pointer text-paper">
            {importing ? x.importing : x.importPdf}
            <input type="file" accept="application/pdf" className="hidden"
              onChange={(e) => { onPickPdf(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          </label>
          <button type="button" onClick={() => setCreating((v) => !v)} className="btn btn--primary btn--sm">
            {creating ? c.cancel : c.newOrder}
          </button>
        </div>
      </div>
      <p className="mb-3 text-xs text-paper/45">{x.importHint}</p>
      {importWarnings.length > 0 && (
        <ul className="mb-4 list-disc border border-amber-400/30 bg-amber-400/10 px-6 py-2 text-xs text-amber-200">
          <li className="font-semibold">{x.importWarnings}</li>
          {importWarnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}
      {smtpOff && (
        <p className="mb-4 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{x.smtpOff}</p>
      )}

      {efatura.isSuccess && !efatura.data.configured && (
        <p className="mb-4 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{c.efaturaMissing}</p>
      )}

      {feedback && (
        <p role="status" className={cn("mb-4 border px-3 py-2 text-xs", feedback.ok ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" : "border-destructive/40 bg-destructive/10 text-red-200")}>
          {feedback.text}
        </p>
      )}
      {link && (
        <p className="mb-4 flex flex-wrap items-center gap-2 border border-paper/20 bg-ink/40 px-3 py-2 text-xs text-paper/80">
          <span>{c.link}:</span>
          <code className="break-all" dir="ltr">{link}</code>
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => { void navigator.clipboard?.writeText(link); setFeedback({ ok: true, text: c.copied }); }}>{c.copy}</button>
        </p>
      )}

      {creating && (
        <div className="mb-6 border border-paper/15 bg-steel p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["customerName", c.customer], ["customerEmail", c.email], ["customerCompany", c.company],
              ["customerPhone", c.phone], ["customerAddress", c.address], ["customerCountry", c.country],
              ["customerTaxId", c.taxId], ["customerTaxOffice", c.taxOffice],
            ] as const).map(([key, label]) => (
              <label key={key} className="text-xs text-paper/55">{label}
                <input value={form[key]} onChange={(e) => setForm((v) => ({ ...v, [key]: e.target.value }))}
                  className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
            ))}
            <label className="text-xs text-paper/55">{c.locale}
              <select value={form.locale} onChange={(e) => setForm((v) => ({ ...v, locale: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper">
                {["fr", "en", "tr", "ar", "ru", "uk"].map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="text-xs text-paper/55">{c.currency}
              <select value={form.currency} onChange={(e) => setForm((v) => ({ ...v, currency: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper">
                {["EUR", "TRY", "USD", "GBP"].map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="text-xs text-paper/55 sm:col-span-2">{c.note}
              <input value={form.note} onChange={(e) => setForm((v) => ({ ...v, note: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
            </label>
          </div>
          <p className="mt-4 text-xs uppercase tracking-[0.08em] text-paper/40">{c.lines}</p>
          <div className="mt-2 space-y-2">
            {lines.map((line, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_5rem_7rem]">
                <input placeholder={c.code} value={line.productCode} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, productCode: e.target.value } : l))} className="input border-paper/20 bg-ink text-paper" />
                <input placeholder={c.name} value={line.productName} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, productName: e.target.value } : l))} className="input border-paper/20 bg-ink text-paper" />
                <input type="number" min={1} placeholder={c.qty} value={line.quantity} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, quantity: Number(e.target.value) || 1 } : l))} className="input border-paper/20 bg-ink text-paper" />
                <input placeholder={c.unit} value={line.unitPrice} onChange={(e) => setLines((v) => v.map((l, j) => j === i ? { ...l, unitPrice: e.target.value } : l))} className="input border-paper/20 bg-ink text-paper" />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setLines((v) => [...v, { productCode: "", productName: "", quantity: 1, unitPrice: "" }])} className="btn btn--ghost btn--sm mt-2 text-paper">{c.addLine}</button>
          <div className="mt-4">
            <button type="button" disabled={create.isPending} onClick={submitCreate} className="btn btn--primary btn--sm">
              {create.isPending ? c.creating : c.create}
            </button>
          </div>
        </div>
      )}

      {list.isLoading && <Spinner label={c.loading} />}
      {list.isSuccess && rows.length === 0 && <EmptyState title={c.noOrders} hint={c.noOrdersHint} />}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead><tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
              <th>Réf.</th><th>{c.customer}</th><th>{c.email}</th><th>{c.status}</th><th />
            </tr></thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-xs" dir="ltr">{r.reference}</td>
                  <td className="text-sm">{r.customerName}</td>
                  <td className="font-mono text-xs" dir="ltr">{r.customerEmail}</td>
                  <td><StatusPill status={r.status} /></td>
                  <td className="text-end">
                    <button type="button" onClick={() => { setOpenId(r.id); setDraftLines(r.items.map((item) => ({ ...item }))); setEditingLines(false); setAcceptanceName(""); setAcceptanceEvidence(""); setOffer({ validUntil: "", note: "" }); setProforma({ validUntil: "", note: "" }); setFeedback(null); setLink(null); }} className="font-mono text-[0.625rem] uppercase text-brand hover:underline">
                      {c.actions} →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/70" onClick={() => setOpenId(null)} aria-hidden="true" />
          <div className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto border border-paper/20 bg-steel p-6 text-paper">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow mb-1">{open.reference}</p>
                <h3 className="font-display text-xl">{open.customerName}</h3>
                <p className="font-mono text-xs text-paper/50" dir="ltr">{open.customerEmail}</p>
              </div>
              <button type="button" onClick={() => setOpenId(null)} aria-label={c.close} className="text-2xl text-paper/50">×</button>
            </div>

            <p className="mb-3"><StatusPill status={open.status} /></p>
            {flowHints[open.status] && <p className="mb-4 border-s-2 border-brand/60 bg-ink/35 px-3 py-2 text-xs leading-relaxed text-paper/70">{flowHints[open.status]}</p>}

            {editingLines ? (
              <div className="space-y-2 border border-paper/15 p-3">
                {draftLines.map((line, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[1fr_2fr_5rem_7rem_auto]">
                    <input aria-label={c.code} value={line.productCode} onChange={(e) => setDraftLines((v) => v.map((item, i) => i === index ? { ...item, productCode: e.target.value } : item))} className="input border-paper/20 bg-ink text-paper" />
                    <input aria-label={c.name} value={line.productName} onChange={(e) => setDraftLines((v) => v.map((item, i) => i === index ? { ...item, productName: e.target.value } : item))} className="input border-paper/20 bg-ink text-paper" />
                    <input aria-label={c.qty} type="number" min={1} max={9999} value={line.quantity} onChange={(e) => setDraftLines((v) => v.map((item, i) => i === index ? { ...item, quantity: Math.max(1, Number(e.target.value) || 1) } : item))} className="input border-paper/20 bg-ink text-paper" />
                    <input aria-label={c.unit} inputMode="decimal" value={line.unitPrice} onChange={(e) => setDraftLines((v) => v.map((item, i) => i === index ? { ...item, unitPrice: e.target.value } : item))} className="input border-paper/20 bg-ink text-paper" />
                    <button type="button" disabled={draftLines.length < 2} onClick={() => setDraftLines((v) => v.filter((_, i) => i !== index))} className="btn btn--ghost btn--sm text-paper">{x.removeLine}</button>
                  </div>
                ))}
                <button type="button" onClick={() => setDraftLines((v) => [...v, { productCode: "", productName: "", quantity: 1, unitPrice: "" }])} className="btn btn--ghost btn--sm text-paper">{c.addLine}</button>
                <button type="button" disabled={updateLines.isPending || draftLines.some((line) => !line.productCode.trim() || !line.productName.trim() || !/^\d{1,12}(?:\.\d{1,2})?$/.test(line.unitPrice.trim()))}
                  onClick={() => updateLines.mutate({ orderId: open.id, items: draftLines.map((line) => ({ ...line, productCode: line.productCode.trim(), productName: line.productName.trim(), unitPrice: line.unitPrice.trim() })) })}
                  className="btn btn--primary btn--sm">{x.saveLines}</button>
              </div>
            ) : (
              <ul className="divide-y divide-paper/10 border border-paper/15">
                {open.items.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <button type="button" onClick={() => setProductCode(l.productCode)}
                      aria-label={`${c.code} ${l.productCode}`} className="min-w-0 text-start hover:text-brand-soft hover:underline">
                      <span className="font-mono text-xs text-brand-soft" dir="ltr">{l.productCode}</span> · {l.productName}
                    </button>
                    <span className="shrink-0 text-end font-mono text-xs text-paper/60">× {l.quantity} · {l.unitPrice} {open.currency}<br /><b className="text-paper">{lineSubtotal(l)} {open.currency}</b></span>
                  </li>
                ))}
              </ul>
            )}
            {(open.status === "received" || open.status === "offer_sent") && !editingLines && (
              <button type="button" onClick={() => { setDraftLines(open.items.map((item) => ({ ...item }))); setEditingLines(true); }} className="btn btn--ghost btn--sm mt-2 text-paper">{x.editLines}</button>
            )}

            {(open.status === "received" || open.status === "offer_sent") && <>
              <div className="mt-4 grid gap-3 border-t border-paper/15 pt-4 sm:grid-cols-2">
                <label className="text-xs text-paper/55">{c.offerAmount}
                  <input type="text" inputMode="decimal" value={open ? formattedTotal(open.items) : "0.00"} readOnly className="input mt-1 w-full border-paper/20 bg-ink/60 text-paper" />
                </label>
                <label className="text-xs text-paper/55">{c.validUntil}
                  <input type="date" min={today} value={offer.validUntil} onChange={(e) => setOffer((v) => ({ ...v, validUntil: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
                  <span className="mt-1 block text-[0.6875rem] text-paper/40">{x.offerValidityHelp} ({Number.isInteger(defaultOfferDays) && defaultOfferDays >= 1 && defaultOfferDays <= 180 ? defaultOfferDays : 30} {locale === "fr" ? "jours" : locale === "tr" ? "gün" : "days"})</span>
                </label>
                <label className="text-xs text-paper/55 sm:col-span-2">{c.note}
                  <textarea maxLength={1500} value={offer.note} onChange={(e) => setOffer((v) => ({ ...v, note: e.target.value }))} rows={2} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
                </label>
              </div>
              <button type="button" disabled={sendOffer.isPending || !open.items.length} onClick={() => sendOffer.mutate({ orderId: open.id, amount: formattedTotal(open.items), validUntil: offer.validUntil || undefined, note: offer.note || null })} className="btn btn--primary btn--sm mt-3">
                {c.sendOffer}
              </button>
            </>}
            {open.status === "accepted" && <div className="mt-4 grid gap-3 border-t border-paper/15 pt-4 sm:grid-cols-2">
              <label className="text-xs text-paper/55">{c.validUntil}
                <input type="date" min={today} value={proforma.validUntil} onChange={(e) => setProforma((v) => ({ ...v, validUntil: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              <label className="text-xs text-paper/55 sm:col-span-2">{c.note}
                <textarea maxLength={1500} value={proforma.note} onChange={(e) => setProforma((v) => ({ ...v, note: e.target.value }))} rows={2} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              <button type="button" disabled={sendProforma.isPending} onClick={() => sendProforma.mutate({ orderId: open.id, validUntil: proforma.validUntil || null, note: proforma.note || null })} className="btn btn--primary btn--sm">
                {c.sendProforma}
              </button>
            </div>}
            {open.status === "proforma_signed" && <button type="button" disabled={sendInvoice.isPending} onClick={() => sendInvoice.mutate({ orderId: open.id })} className="btn btn--primary btn--sm mt-3">
                {c.sendInvoice}
              </button>}

            {open.status === "offer_sent" && (
              <section className="mt-4 border border-paper/15 bg-ink/30 p-3">
                <h4 className="text-sm font-semibold">{x.recordAcceptance}</h4>
                <p className="mt-1 text-xs text-paper/50">{x.acceptanceHint}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <label className="text-xs text-paper/60">{x.acceptanceName}
                    <input value={acceptanceName || open.customerName} onChange={(e) => setAcceptanceName(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
                  </label>
                  <label className="text-xs text-paper/60">{x.acceptanceEvidence}
                    <textarea value={acceptanceEvidence} onChange={(e) => setAcceptanceEvidence(e.target.value)} rows={2} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
                  </label>
                </div>
                <button type="button" disabled={recordAcceptance.isPending || acceptanceEvidence.trim().length < 12 || (acceptanceName || open.customerName).trim().length < 2}
                  onClick={() => recordAcceptance.mutate({ orderId: open.id, customerName: (acceptanceName || open.customerName).trim(), evidence: acceptanceEvidence.trim() })}
                  className="btn btn--ghost btn--sm mt-3 text-paper">
                  {x.recordAcceptance}
                </button>
              </section>
            )}

            {(docPdf || docMailto) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {docPdf && (
                  <button type="button" className="btn btn--ghost btn--sm text-paper"
                    onClick={() => downloadBase64(docPdf, "document.pdf")}>{x.downloadPdf}</button>
                )}
                {docMailto && (
                  <a className="btn btn--ghost btn--sm text-paper" href={docMailto}>{x.openMail}</a>
                )}
              </div>
            )}

            {open.status === "invoiced" && (
              <div className="mt-5 border-t border-paper/15 pt-4">
                <p className="mb-1 text-xs uppercase tracking-[0.08em] text-paper/40">{x.packingTitle}</p>
                <p className="mb-3 text-xs text-paper/45">{x.packingHint}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs text-paper/55">{x.partnerType}
                    <select value={packing.partnerType} onChange={(e) => setPacking((v) => ({ ...v, partnerType: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper">
                      <option value="forwarder">{x.forwarder}</option>
                      <option value="carrier">{x.carrier}</option>
                    </select>
                  </label>
                  {([
                    ["partnerName", x.partnerName], ["partnerEmail", x.partnerEmail], ["partnerContact", x.partnerContact],
                    ["partnerAddress", x.partnerAddress], ["trackingNumber", x.tracking], ["incoterm", x.incoterm],
                    ["grossWeightKg", x.grossWeight], ["netWeightKg", x.netWeight],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="text-xs text-paper/55">{label}
                      <input value={packing[key]} onChange={(e) => setPacking((v) => ({ ...v, [key]: e.target.value }))}
                        className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
                    </label>
                  ))}
                  <label className="text-xs text-paper/55">{x.packages}
                    <input type="number" min={1} value={packing.packages} onChange={(e) => setPacking((v) => ({ ...v, packages: Number(e.target.value) || 1 }))}
                      className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={savePacking.isPending || !packing.partnerName}
                    onClick={() => savePacking.mutate({
                      orderId: open.id, partnerType: packing.partnerType as "forwarder" | "carrier",
                      partnerName: packing.partnerName, partnerEmail: packing.partnerEmail || null,
                      partnerContact: packing.partnerContact || null, partnerAddress: packing.partnerAddress || null,
                      trackingNumber: packing.trackingNumber || null, incoterm: packing.incoterm || null,
                      packages: packing.packages, grossWeightKg: packing.grossWeightKg || null,
                      netWeightKg: packing.netWeightKg || null, notes: packing.notes || null,
                    })}
                    className="btn btn--ghost btn--sm text-paper">{x.savePacking}</button>
                  <button type="button" disabled={sendPacking.isPending || !packingId}
                    onClick={() => packingId && sendPacking.mutate({ id: packingId })}
                    className="btn btn--primary btn--sm">{x.sendPacking}</button>
                  {packingPdf && (
                    <button type="button" className="btn btn--ghost btn--sm text-paper"
                      onClick={() => downloadBase64(packingPdf, "packing-list.pdf")}>{x.downloadPdf}</button>
                  )}
                  {packingId && (
                    <button type="button" className="btn btn--ghost btn--sm text-paper"
                      onClick={() => markPacking.mutate({ id: packingId })}>{x.markSent}</button>
                  )}
                </div>
              </div>
            )}

            <div className="mt-5 border-t border-paper/15 pt-4">
              <p className="mb-2 text-xs uppercase tracking-[0.08em] text-paper/40">{c.documents}</p>
              <ul className="space-y-2">
                {open.documents.map((d) => (
                  <li key={d.id} className="border border-paper/15 px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono" dir="ltr">{d.kind.toUpperCase()} · {d.number}</span>
                      <span className={cn("font-mono uppercase", d.deliveryStatus === "sent" ? "text-emerald-300" : "text-brand-soft")}>
                        {d.deliveryStatus === "sent" ? c.sent : d.deliveryStatus === "failed" ? c.failed : c.notSent}
                      </span>
                    </div>
                    {d.deliveryDetail && <p className="mt-1 text-paper/50">{c.detail}: {d.deliveryDetail}</p>}
                    {d.acceptedAt && <p className="mt-1 text-paper/60">{c.acceptedBy} {d.acceptedBy} · {c.at} {new Date(d.acceptedAt).toLocaleString(locale)}</p>}
                    {d.signedAt && <p className="mt-1 text-paper/60">{c.signedBy} {d.signedName} · {c.at} {new Date(d.signedAt).toLocaleString(locale)}</p>}
                    {d.providerUuid && <p className="mt-1 font-mono text-paper/60" dir="ltr">{c.invoiceUuid}: {d.providerUuid} ({d.providerStatus})</p>}
                    {d.providerError && <p className="mt-1 text-red-200">{d.providerError}</p>}
                    {d.deliveryStatus !== "sent" && (
                      <button type="button" className="mt-2 font-mono text-[0.625rem] uppercase text-brand hover:underline"
                        onClick={() => markDoc.mutate({ documentId: d.id })}>{x.markSent}</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AdminShell>
  );
}
