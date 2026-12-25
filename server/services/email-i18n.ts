// ── AGENT-OWNED: e-mails sortants dans les 5 langues ─────────────────────────
// Deux familles d'e-mails partent du site :
//
//   1. les notifications internes (devis, retour, nouvelle commande) — elles
//      vont au service commercial, mais l'interface qui les entoure doit rester
//      lisible : on les écrit dans la langue du formulaire, comme le demandeur ;
//   2. l'e-mail au client (changement de statut de commande) — il part dans la
//      langue du compte du client, jamais en français par défaut.
//
// Aucune de ces fonctions ne devine : une langue inconnue retombe sur le
// français, qui est la langue de référence du site.

export const EMAIL_LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
export type EmailLocale = (typeof EMAIL_LOCALES)[number];

export function toEmailLocale(value: string | null | undefined): EmailLocale {
  const v = (value ?? "").trim().toLowerCase();
  return (EMAIL_LOCALES as readonly string[]).includes(v) ? (v as EmailLocale) : "fr";
}

/** `dir` de l'e-mail : l'arabe s'écrit de droite à gauche. */
export function dirOf(locale: EmailLocale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

type Dict = Record<EmailLocale, string>;

/** Libellés des notifications internes. */
const LABELS = {
  quoteTitle: {
    tr: "Semel Savunma — yeni teklif talebi",
    fr: "Semel Savunma — nouvelle demande de devis",
    en: "Semel Savunma — new quote request",
    ar: "Semel Savunma — طلب عرض سعر جديد",
    ru: "Semel Savunma — новый запрос коммерческого предложения",
    uk: "Semel Savunma — новий запит комерційної пропозиції",
  },
  returnTitle: {
    tr: "Semel Savunma — yeni iade / iptal talebi",
    fr: "Semel Savunma — nouvelle demande de retour / annulation",
    en: "Semel Savunma — new return / cancellation request",
    ar: "Semel Savunma — طلب إرجاع / إلغاء جديد",
    ru: "Semel Savunma — новый запрос на возврат / отмену",
    uk: "Semel Savunma — новий запит на повернення / скасування",
  },
  newOrderTitle: {
    tr: "Semel Savunma — yeni sipariş",
    fr: "Semel Savunma — nouvelle commande",
    en: "Semel Savunma — new order",
    ar: "Semel Savunma — طلب جديد",
    ru: "Semel Savunma — новый заказ",
    uk: "Semel Savunma — нове замовлення",
  },
  statusTitle: {
    tr: "Semel Savunma — sipariş takibi",
    fr: "Semel Savunma — suivi de commande",
    en: "Semel Savunma — order tracking",
    ar: "Semel Savunma — متابعة الطلب",
    ru: "Semel Savunma — отслеживание заказа",
    uk: "Semel Savunma — відстеження замовлення",
  },
  replyHint: {
    tr: "Talepte bulunan kişiye ulaşmak için bu e-postayı yanıtlayın.",
    fr: "Répondez directement à cet e-mail pour joindre le demandeur.",
    en: "Reply to this e-mail to reach the person who sent the request.",
    ar: "يمكنك الرد مباشرة على هذا البريد للتواصل مع مقدّم الطلب.",
    ru: "Ответьте на это письмо, чтобы связаться с заявителем.",
    uk: "Дайте відповідь на цей лист, щоб зв'язатися із заявником.",
  },
  message: {
    tr: "Mesaj",
    fr: "Message",
    en: "Message",
    ar: "الرسالة",
    ru: "Сообщение",
    uk: "Повідомлення",
  },
  fullName: {
    tr: "Ad soyad",
    fr: "Nom",
    en: "Name",
    ar: "الاسم الكامل",
    ru: "Имя и фамилия",
    uk: "Ім'я та прізвище",
  },
  company: {
    tr: "Firma",
    fr: "Société",
    en: "Company",
    ar: "الشركة",
    ru: "Компания",
    uk: "Компанія",
  },
  email: {
    tr: "E-posta",
    fr: "E-mail",
    en: "E-mail",
    ar: "البريد الإلكتروني",
    ru: "Эл. почта",
    uk: "Ел. пошта",
  },
  phone: {
    tr: "Telefon",
    fr: "Téléphone",
    en: "Phone",
    ar: "الهاتف",
    ru: "Телефон",
    uk: "Телефон",
  },
  country: { tr: "Ülke", fr: "Pays", en: "Country", ar: "الدولة", ru: "Страна", uk: "Країна" },
  productCode: {
    tr: "İstenen parça numarası",
    fr: "Référence demandée",
    en: "Requested part number",
    ar: "رقم القطعة المطلوب",
    ru: "Запрошенный номер детали",
    uk: "Запитуваний номер деталі",
  },
  quantity: {
    tr: "Adet",
    fr: "Quantité",
    en: "Quantity",
    ar: "الكمية",
    ru: "Количество",
    uk: "Кількість",
  },
  formLocale: {
    tr: "Form dili",
    fr: "Langue du formulaire",
    en: "Form language",
    ar: "لغة النموذج",
    ru: "Язык формы",
    uk: "Мова форми",
  },
  file: { tr: "Dosya", fr: "Dossier", en: "Reference", ar: "الملف", ru: "Дело", uk: "Справа" },
  orderNumber: {
    tr: "Sipariş numarası",
    fr: "Numéro de commande",
    en: "Order number",
    ar: "رقم الطلب",
    ru: "Номер заказа",
    uk: "Номер замовлення",
  },
  requestKind: {
    tr: "Talep türü",
    fr: "Type de demande",
    en: "Request type",
    ar: "نوع الطلب",
    ru: "Тип запроса",
    uk: "Тип запиту",
  },
  customer: {
    tr: "Müşteri",
    fr: "Client",
    en: "Customer",
    ar: "العميل",
    ru: "Клиент",
    uk: "Клієнт",
  },
  resetTitle: {
    tr: "Semel Savunma — şifre sıfırlama",
    fr: "Semel Savunma — réinitialisation du mot de passe",
    en: "Semel Savunma — password reset",
    ar: "Semel Savunma — إعادة تعيين كلمة المرور",
    ru: "Semel Savunma — сброс пароля",
    uk: "Semel Savunma — скидання пароля",
  },
  resetHeading: {
    tr: "Şifrenizi sıfırlayın",
    fr: "Réinitialisez votre mot de passe",
    en: "Reset your password",
    ar: "أعد تعيين كلمة المرور",
    ru: "Сбросьте пароль",
    uk: "Скиньте пароль",
  },
  resetBody: {
    tr: "Bu bağlantı 30 dakika geçerlidir ve yalnızca bir kez kullanılabilir. Bu isteği siz yapmadıysanız bu e-postayı yok sayın.",
    fr: "Ce lien est valable 30 minutes et ne peut être utilisé qu’une seule fois. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.",
    en: "This link is valid for 30 minutes and can be used only once. If you did not request it, ignore this e-mail.",
    ar: "هذا الرابط صالح لمدة 30 دقيقة ويمكن استخدامه مرة واحدة فقط. إذا لم تطلب ذلك، تجاهل هذه الرسالة.",
    ru: "Ссылка действительна 30 минут и может быть использована только один раз. Если вы не запрашивали сброс, проигнорируйте это письмо.",
    uk: "Посилання дійсне 30 хвилин і може бути використане лише один раз. Якщо ви не запитували скидання, проігноруйте цей лист.",
  },
  resetAction: {
    tr: "Şifremi sıfırla",
    fr: "Réinitialiser mon mot de passe",
    en: "Reset my password",
    ar: "إعادة تعيين كلمة المرور",
    ru: "Сбросить пароль",
    uk: "Скинути пароль",
  },
} satisfies Record<string, Dict>;

export type EmailLabelKey = keyof typeof LABELS;

export function emailLabel(locale: EmailLocale, key: EmailLabelKey): string {
  return LABELS[key][locale];
}

/** Libellés de la facture PDF jointe à l'e-mail de commande. */
const INVOICE = {
  title: {
    tr: "Sipariş özeti",
    fr: "Récapitulatif de commande",
    en: "Order summary",
    ar: "ملخص الطلب",
    ru: "Сводка заказа",
    uk: "Сводка замовлення",
  },
  reference: {
    tr: "Sipariş no",
    fr: "N° de commande",
    en: "Order no.",
    ar: "رقم الطلب",
    ru: "Номер заказа",
    uk: "Номер замовлення",
  },
  date: { tr: "Tarih", fr: "Date", en: "Date", ar: "التاريخ", ru: "Дата", uk: "Дата" },
  status: { tr: "Durum", fr: "Statut", en: "Status", ar: "الحالة", ru: "Статус", uk: "Статус" },
  customer: {
    tr: "Müşteri",
    fr: "Client",
    en: "Customer",
    ar: "العميل",
    ru: "Клиент",
    uk: "Клієнт",
  },
  code: {
    tr: "Parça no",
    fr: "Référence",
    en: "Part no.",
    ar: "رقم القطعة",
    ru: "Артикул",
    uk: "Артикул",
  },
  designation: {
    tr: "Açıklama",
    fr: "Désignation",
    en: "Description",
    ar: "البيان",
    ru: "Наименование",
    uk: "Найменування",
  },
  quantity: {
    tr: "Adet",
    fr: "Quantité",
    en: "Quantity",
    ar: "الكمية",
    ru: "Количество",
    uk: "Кількість",
  },
  totalItems: {
    tr: "Toplam kalem",
    fr: "Total des articles",
    en: "Total items",
    ar: "إجمالي القطع",
    ru: "Всего позиций",
    uk: "Усього позицій",
  },
  currency: {
    tr: "Para birimi",
    fr: "Devise",
    en: "Currency",
    ar: "العملة",
    ru: "Валюта",
    uk: "Валюта",
  },
  note: {
    tr: "Notunuz",
    fr: "Votre note",
    en: "Your note",
    ar: "ملاحظاتكم",
    ru: "Ваше примечание",
    uk: "Ваше примітка",
  },
  priceNote: {
    tr: "Fiyatlar teklif ve faturanızda belirtilmiştir; bu özet yalnızca sipariş içeriğini gösterir.",
    fr: "Les prix figurent sur le devis et la facture ; ce récapitulatif ne présente que le contenu de la commande.",
    en: "Prices appear on your quote and invoice; this summary shows the order content only.",
    ar: "الأسعار مذكورة في عرض السعر والفاتورة؛ هذا الملخص يعرض محتوى الطلب فقط.",
    ru: "Цены указаны в коммерческом предложении и счёте; эта сводка показывает только состав заказа.",
    uk: "Ціни зазначені в комерційній пропозиції та рахунку; ця сводка показує лише склад замовлення.",
  },
  taxLine: {
    tr: "Vergi dairesi: Selçuk (Konya) · Vergi no: 6191302258 · NCAGE: TN127",
    fr: "Bureau des impôts : Selçuk (Konya) · N° fiscal : 6191302258 · NCAGE : TN127",
    en: "Tax office: Selçuk (Konya) · Tax no.: 6191302258 · NCAGE: TN127",
    ar: "مكتب الضرائب: سلجوق (قونية) · الرقم الضريبي: 6191302258 · NCAGE: TN127",
    ru: "Налоговая инспекция: Сельчук (Конья) · ИНН: 6191302258 · NCAGE: TN127",
    uk: "Податкова інспекція: Сельчук (Конья) · ІПН: 6191302258 · NCAGE: TN127",
  },
  footer: {
    tr: "Bu belge bir ön bilgilendirme özetidir; mali fatura yerine geçmez.",
    fr: "Ce document est un récapitulatif d'information ; il ne tient pas lieu de facture fiscale.",
    en: "This document is an information summary; it is not a fiscal invoice.",
    ar: "هذا المستند ملخص إعلامي ولا يُعد فاتورة ضريبية.",
    ru: "Этот документ является информационной сводкой и не заменяет налоговый счёт-фактуру.",
    uk: "Цей документ є інформаційною сводкою і не замінює податковий рахунок-фактуру.",
  },
} satisfies Record<string, Dict>;

export type InvoiceLabelKey = keyof typeof INVOICE;

export function invoiceLabel(locale: EmailLocale, key: InvoiceLabelKey): string {
  return INVOICE[key][locale];
}

/** Libellés des types de demande de retour / annulation. */
const RETURN_KIND: Record<string, Dict> = {
  panne: {
    tr: "Arıza",
    fr: "Panne",
    en: "Fault",
    ar: "عطل",
    ru: "Неисправность",
    uk: "Несправність",
  },
  iade: {
    tr: "İade",
    fr: "Retour",
    en: "Return",
    ar: "إرجاع",
    ru: "Возврат",
    uk: "Повернення",
  },
  iptal: {
    tr: "İptal",
    fr: "Annulation",
    en: "Cancellation",
    ar: "إلغاء",
    ru: "Отмена",
    uk: "Скасування",
  },
};

export function returnKindLabel(locale: EmailLocale, kind: string): string {
  return RETURN_KIND[kind]?.[locale] ?? kind;
}

/** Statuts de commande, dits au client dans sa langue. */
const ORDER_STATUS: Record<string, Dict> = {
  submitted: {
    tr: "Alındı",
    fr: "Enregistrée",
    en: "Received",
    ar: "تم الاستلام",
    ru: "Принят",
    uk: "Прийнято",
  },
  review: {
    tr: "İnceleniyor",
    fr: "En cours d'examen",
    en: "Under review",
    ar: "قيد المراجعة",
    ru: "На рассмотрении",
    uk: "На розгляді",
  },
  production: {
    tr: "Üretimde",
    fr: "En production",
    en: "In production",
    ar: "قيد الإنتاج",
    ru: "В производстве",
    uk: "У виробництві",
  },
  shipped: {
    tr: "Kargoda",
    fr: "Expédiée",
    en: "Shipped",
    ar: "تم الشحن",
    ru: "Отправлен",
    uk: "Відправлено",
  },
  delivered: {
    tr: "Teslim edildi",
    fr: "Livrée",
    en: "Delivered",
    ar: "تم التسليم",
    ru: "Доставлен",
    uk: "Доставлено",
  },
  cancelled: {
    tr: "İptal edildi",
    fr: "Annulée",
    en: "Cancelled",
    ar: "ملغاة",
    ru: "Отменён",
    uk: "Скасовано",
  },
};

export function orderStatusLabel(locale: EmailLocale, status: string): string {
  return ORDER_STATUS[status]?.[locale] ?? status;
}

/** Corps de l'e-mail envoyé au client lors d'un changement de statut. */
const CUSTOMER_STATUS = {
  subject: {
    tr: "Sipariş {reference} — {status}",
    fr: "Commande {reference} — {status}",
    en: "Order {reference} — {status}",
    ar: "الطلب {reference} — {status}",
    ru: "Заказ {reference} — {status}",
    uk: "Замовлення {reference} — {status}",
  },
  heading: {
    tr: "Sipariş {reference}",
    fr: "Commande {reference}",
    en: "Order {reference}",
    ar: "الطلب {reference}",
    ru: "Заказ {reference}",
    uk: "Замовлення {reference}",
  },
  greeting: {
    tr: "Sayın {name},",
    fr: "Bonjour {name},",
    en: "Dear {name},",
    ar: "تحية طيبة {name}،",
    ru: "Здравствуйте, {name}!",
    uk: "Вітаємо, {name}!",
  },
  greetingAnonymous: {
    tr: "Sayın müşterimiz,",
    fr: "Bonjour,",
    en: "Dear customer,",
    ar: "تحية طيبة،",
    ru: "Здравствуйте!",
    uk: "Вітаємо!",
  },
  body: {
    tr: "Siparişinizin durumu artık: <strong>{status}</strong>.",
    fr: "Le statut de votre commande est désormais : <strong>{status}</strong>.",
    en: "The status of your order is now: <strong>{status}</strong>.",
    ar: "أصبحت حالة طلبكم الآن: <strong>{status}</strong>.",
    ru: "Статус вашего заказа теперь: <strong>{status}</strong>.",
    uk: "Статус вашого замовлення тепер: <strong>{status}</strong>.",
  },
  footer: {
    tr: "Siparişinizin durumunu müşteri panelinizden her zaman takip edebilirsiniz.",
    fr: "Vous pouvez suivre l'avancement à tout moment depuis votre espace client.",
    en: "You can follow its progress at any time from your customer account.",
    ar: "يمكنكم متابعة سير الطلب في أي وقت من حساب العميل.",
    ru: "Вы можете в любой момент отследить ход заказа в личном кабинете.",
    uk: "Ви можете будь-коли відстежити хід замовлення в особистому кабінеті.",
  },
} satisfies Record<string, Dict>;

export function customerStatusSubject(
  locale: EmailLocale,
  reference: string,
  statusLabel: string,
): string {
  return CUSTOMER_STATUS.subject[locale]
    .replace("{reference}", reference)
    .replace("{status}", statusLabel);
}

export function customerStatusHeading(locale: EmailLocale, reference: string): string {
  return CUSTOMER_STATUS.heading[locale].replace("{reference}", reference);
}

/** Formule d'appel ; `name` vide donne la formule sans nom. */
export function customerStatusGreeting(locale: EmailLocale, name: string | null): string {
  const clean = (name ?? "").trim();
  if (!clean) return CUSTOMER_STATUS.greetingAnonymous[locale];
  return CUSTOMER_STATUS.greeting[locale].replace("{name}", clean);
}

export function customerStatusBody(locale: EmailLocale, statusLabel: string): string {
  return CUSTOMER_STATUS.body[locale].replace("{status}", statusLabel);
}

export function customerStatusFooter(locale: EmailLocale): string {
  return CUSTOMER_STATUS.footer[locale];
}
