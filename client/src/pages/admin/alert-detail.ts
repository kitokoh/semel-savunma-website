// Détail utile des alertes admin (boîte Mailbox et veille TED).
//
// Le serveur ne transmet que des compteurs ou des avis publics : aucune
// donnée personnelle ne doit être reconstituée ici. Ce module ne fait que
// décrire ce que le serveur a réellement livré, et refuse tout lien qui ne
// mène pas à la ressource autorisée.
import type { Locale } from "@/i18n/dictionary";

/** Dictionnaire local dédié : aucune clé ajoutée aux dictionnaires globaux. */
export const alertDetailCopy = {
  fr: {
    detail: "Détail de l’alerte",
    source: "Origine",
    sourceMailbox: "Boîte Mailbox · compteur du serveur",
    sourceTed: "Veille TED · avis publics",
    subject: "Sujet autorisé",
    subjectMailbox: "Relevé des boîtes Info et Contact",
    subjectTed: "Avis de pièces détachées de défense",
    date: "Date",
    dateMailbox: "Dernier relevé du compteur",
    dateTed: "Premier relevé de l’avis",
    status: "Statut",
    statusUnread: "Non lue",
    statusRead: "Lue",
    statusFailed: "Vérification impossible",
    statusPending: "Vérification en cours",
    link: "Lien précis",
    openMailbox: "Ouvrir la boîte Mailbox",
    openMailboxAccount: "Ouvrir la boîte {account}",
    openTed: "Ouvrir la veille pièces détachées",
    openNotice: "Ouvrir l’avis TED",
    preview: "Aperçu avant ouverture",
    previewHint: "Le contenu du message reste sur le serveur ; l’aperçu n’ouvre rien.",
    previewMailbox: "Compteurs non lus : Info {info}, Contact {contact}.",
    previewMailboxEmpty: "Aucune alerte non lue à afficher.",
    previewTed: "Avis publics TED à examiner : {count}.",
    previewTedEmpty: "Aucun avis TED à examiner.",
    noDate: "Date non communiquée par le serveur",
    noLink: "Aucun lien sûr n’est fourni par le serveur pour cette alerte.",
    accountScope: "Compte {account} uniquement",
    originServer: "Origine vérifiée : serveur de l’application",
    originRefused: "Origine refusée : le lien ne mène pas à la ressource autorisée.",
    lastSeen: "Dernière vérification : {time}",
  },
  en: {
    detail: "Alert detail",
    source: "Origin",
    sourceMailbox: "Mailbox · server counter",
    sourceTed: "TED watch · public notices",
    subject: "Allowed subject",
    subjectMailbox: "Info and Contact mailbox counters",
    subjectTed: "Defense spare-parts notices",
    date: "Date",
    dateMailbox: "Last counter check",
    dateTed: "First seen for this notice",
    status: "Status",
    statusUnread: "Unread",
    statusRead: "Read",
    statusFailed: "Check failed",
    statusPending: "Checking",
    link: "Exact link",
    openMailbox: "Open Mailbox",
    openMailboxAccount: "Open the {account} mailbox",
    openTed: "Open spare-parts watch",
    openNotice: "Open the TED notice",
    preview: "Preview before opening",
    previewHint: "Message content stays on the server; the preview opens nothing.",
    previewMailbox: "Unread counters: Info {info}, Contact {contact}.",
    previewMailboxEmpty: "No unread alert to show.",
    previewTed: "Public TED notices to review: {count}.",
    previewTedEmpty: "No TED notice to review.",
    noDate: "Date not provided by the server",
    noLink: "The server provides no safe link for this alert.",
    accountScope: "{account} account only",
    originServer: "Verified origin: the application server",
    originRefused: "Origin refused: the link does not lead to the allowed resource.",
    lastSeen: "Last check: {time}",
  },
  tr: {
    detail: "Uyarı ayrıntısı",
    source: "Kaynak",
    sourceMailbox: "Posta kutusu · sunucu sayacı",
    sourceTed: "TED takibi · kamu ilanları",
    subject: "İzin verilen konu",
    subjectMailbox: "Info ve Contact kutusu sayaçları",
    subjectTed: "Savunma yedek parça ilanları",
    date: "Tarih",
    dateMailbox: "Son sayaç denetimi",
    dateTed: "İlanın ilk görülme anı",
    status: "Durum",
    statusUnread: "Okunmadı",
    statusRead: "Okundu",
    statusFailed: "Denetlenemedi",
    statusPending: "Denetleniyor",
    link: "Tam bağlantı",
    openMailbox: "Posta kutusunu aç",
    openMailboxAccount: "{account} kutusunu aç",
    openTed: "Yedek parça takibini aç",
    openNotice: "TED ilanını aç",
    preview: "Açmadan önce önizleme",
    previewHint: "İleti içeriği sunucuda kalır; önizleme hiçbir şey açmaz.",
    previewMailbox: "Okunmamış sayaçlar: Info {info}, Contact {contact}.",
    previewMailboxEmpty: "Gösterilecek okunmamış uyarı yok.",
    previewTed: "İncelenecek kamu TED ilanı: {count}.",
    previewTedEmpty: "İncelenecek TED ilanı yok.",
    noDate: "Tarih sunucu tarafından verilmedi",
    noLink: "Bu uyarı için sunucu güvenli bağlantı vermiyor.",
    accountScope: "Yalnızca {account} hesabı",
    originServer: "Doğrulanmış kaynak: uygulama sunucusu",
    originRefused: "Kaynak reddedildi: bağlantı izin verilen kaynağa gitmiyor.",
    lastSeen: "Son denetim: {time}",
  },
  ar: {
    detail: "تفصيل التنبيه",
    source: "المصدر",
    sourceMailbox: "صندوق البريد · عدّاد الخادم",
    sourceTed: "متابعة TED · إعلانات عامة",
    subject: "الموضوع المسموح",
    subjectMailbox: "عدّادا صندوقي Info وContact",
    subjectTed: "إعلانات قطع غيار الدفاع",
    date: "التاريخ",
    dateMailbox: "آخر تحقق من العدّاد",
    dateTed: "أول رصد لهذا الإعلان",
    status: "الحالة",
    statusUnread: "غير مقروء",
    statusRead: "مقروء",
    statusFailed: "تعذّر التحقق",
    statusPending: "جارٍ التحقق",
    link: "الرابط الدقيق",
    openMailbox: "فتح صندوق البريد",
    openMailboxAccount: "فتح صندوق {account}",
    openTed: "فتح متابعة قطع الغيار",
    openNotice: "فتح إعلان TED",
    preview: "معاينة قبل الفتح",
    previewHint: "يبقى نص الرسالة على الخادم؛ المعاينة لا تفتح شيئًا.",
    previewMailbox: "العدّادات غير المقروءة: Info {info}، Contact {contact}.",
    previewMailboxEmpty: "لا توجد تنبيهات غير مقروءة للعرض.",
    previewTed: "إعلانات TED العامة للمراجعة: {count}.",
    previewTedEmpty: "لا توجد إعلانات TED للمراجعة.",
    noDate: "التاريخ غير مرفق من الخادم",
    noLink: "لا يوفّر الخادم رابطًا آمنًا لهذا التنبيه.",
    accountScope: "حساب {account} فقط",
    originServer: "مصدر موثّق: خادم التطبيق",
    originRefused: "مصدر مرفوض: الرابط لا يؤدي إلى المورد المسموح.",
    lastSeen: "آخر تحقق: {time}",
  },
  ru: {
    detail: "Подробности уведомления",
    source: "Источник",
    sourceMailbox: "Почтовый ящик · счётчик сервера",
    sourceTed: "Мониторинг TED · публичные объявления",
    subject: "Разрешённая тема",
    subjectMailbox: "Счётчики ящиков Info и Contact",
    subjectTed: "Объявления о запчастях для обороны",
    date: "Дата",
    dateMailbox: "Последняя проверка счётчика",
    dateTed: "Первое обнаружение объявления",
    status: "Статус",
    statusUnread: "Не прочитано",
    statusRead: "Прочитано",
    statusFailed: "Проверка не удалась",
    statusPending: "Проверяем",
    link: "Точная ссылка",
    openMailbox: "Открыть почтовый ящик",
    openMailboxAccount: "Открыть ящик {account}",
    openTed: "Открыть мониторинг запчастей",
    openNotice: "Открыть объявление TED",
    preview: "Предпросмотр перед открытием",
    previewHint: "Содержимое письма остаётся на сервере; предпросмотр ничего не открывает.",
    previewMailbox: "Непрочитанные счётчики: Info {info}, Contact {contact}.",
    previewMailboxEmpty: "Нет непрочитанных уведомлений.",
    previewTed: "Публичных объявлений TED для проверки: {count}.",
    previewTedEmpty: "Нет объявлений TED для проверки.",
    noDate: "Дата не передана сервером",
    noLink: "Сервер не даёт безопасной ссылки для этого уведомления.",
    accountScope: "Только аккаунт {account}",
    originServer: "Подтверждённый источник: сервер приложения",
    originRefused: "Источник отклонён: ссылка не ведёт к разрешённому ресурсу.",
    lastSeen: "Последняя проверка: {time}",
  },
  uk: {
    detail: "Подробиці сповіщення",
    source: "Джерело",
    sourceMailbox: "Поштова скринька · лічильник сервера",
    sourceTed: "Моніторинг TED · публічні оголошення",
    subject: "Дозволена тема",
    subjectMailbox: "Лічильники скриньок Info і Contact",
    subjectTed: "Оголошення про запчастини для оборони",
    date: "Дата",
    dateMailbox: "Остання перевірка лічильника",
    dateTed: "Перше виявлення оголошення",
    status: "Статус",
    statusUnread: "Не прочитано",
    statusRead: "Прочитано",
    statusFailed: "Перевірка не вдалася",
    statusPending: "Перевіряємо",
    link: "Точне посилання",
    openMailbox: "Відкрити поштову скриньку",
    openMailboxAccount: "Відкрити скриньку {account}",
    openTed: "Відкрити моніторинг запчастин",
    openNotice: "Відкрити оголошення TED",
    preview: "Попередній перегляд перед відкриттям",
    previewHint: "Вміст листа залишається на сервері; перегляд нічого не відкриває.",
    previewMailbox: "Непрочитані лічильники: Info {info}, Contact {contact}.",
    previewMailboxEmpty: "Немає непрочитаних сповіщень.",
    previewTed: "Публічних оголошень TED для перевірки: {count}.",
    previewTedEmpty: "Немає оголошень TED для перевірки.",
    noDate: "Дата не передана сервером",
    noLink: "Сервер не надає безпечного посилання для цього сповіщення.",
    accountScope: "Лише обліковий запис {account}",
    originServer: "Підтверджене джерело: сервер застосунку",
    originRefused: "Джерело відхилено: посилання не веде до дозволеного ресурсу.",
    lastSeen: "Остання перевірка: {time}",
  },
} satisfies Record<Locale, Record<string, string>>;

export type AlertDetailKey = keyof typeof alertDetailCopy.fr;

export function alertDetailText(locale: Locale, key: AlertDetailKey, values?: Record<string, string>) {
  let text: string = alertDetailCopy[locale][key];
  if (values) for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, value);
  return text;
}

/** Les seules boîtes que le serveur Mailbox sait alimenter. */
export const MAILBOX_ACCOUNTS = ["info", "contact"] as const;
export type MailboxAccount = (typeof MAILBOX_ACCOUNTS)[number];

export type MailboxAlertDetail = {
  account: MailboxAccount;
  label: string;
  unread: number;
  /** Le compteur n'est jamais un contenu de message : rien d'autre n'est promis. */
  href: string;
};

/** Une entrée par boîte non lue, dans l'ordre du compteur serveur. */
export function mailboxAlertDetails(counts: { info: number; contact: number }): MailboxAlertDetail[] {
  return MAILBOX_ACCOUNTS.filter(account => counts[account] > 0).map(account => ({
    account,
    label: account,
    unread: counts[account],
    href: `/admin/communication?tab=mailbox&account=${account}`,
  }));
}

export const TED_ORIGIN = "https://ted.europa.eu";
const TED_NOTICE = /^\/fr\/notice\/[0-9]{1,8}-20[0-9]{2}\/html$/;

/**
 * Un lien TED n'est rendu que s'il pointe sur l'avis public annoncé. Toute
 * autre valeur est refusée plutôt que d'ouvrir une destination inconnue.
 */
export function tedNoticeHref(notice: { officialNoticeUrl?: unknown; publicationNumber?: unknown }): string | null {
  const url = notice.officialNoticeUrl;
  const number = notice.publicationNumber;
  if (typeof url !== "string" || typeof number !== "string") return null;
  if (!/^(?!0+-)[0-9]{1,8}-20[0-9]{2}$/.test(number)) return null;
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.origin !== TED_ORIGIN) return null;
  if (!TED_NOTICE.test(parsed.pathname)) return null;
  if (parsed.pathname !== `/fr/notice/${number}/html`) return null;
  return parsed.toString();
}

/** Date lisible ou `null` : on n'affiche jamais une date que le serveur n'a pas donnée. */
export function alertDate(value: unknown, locale: Locale): string | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(date);
}
