import type { Locale } from "@/i18n/dictionary";

/**
 * Historique des actions du compte — vocabulaire local au panneau.
 *
 * Volontairement séparé de `@/i18n/dictionary` : l'historique ne partage
 * aucune clé avec les notifications non lues (cloche) ni avec le journal
 * de sécurité, et six langues doivent rester alignées sans toucher aux
 * dictionnaires globaux.
 */
export type ActivityKind =
  | "account"
  | "request"
  | "return"
  | "order"
  | "offer"
  | "status"
  | "file";

/** Ordre figé : il sert d'index de libellé (voir `ACTIVITY_KINDS`). */
export const ACTIVITY_KINDS: readonly ActivityKind[] = [
  "account",
  "request",
  "return",
  "order",
  "offer",
  "status",
  "file",
];

/** Une ligne telle que le serveur la renvoie (`activity`). */
export type ActivityRow = {
  kind: string;
  at: string;
  ref?: string | null;
};

type Copy = {
  /** Intitulé explicite du panneau, distinct de « Notifications ». */
  title: string;
  /** Étiquette courte du bouton (le titre reste le nom accessible). */
  open: string;
  close: string;
  loading: string;
  error: string;
  retry: string;
  empty: string;
  /** Colonnes : heure, action, destination. */
  when: string;
  what: string;
  where: string;
  /** Destination autorisée de chaque nature d'action. */
  actions: Record<ActivityKind, string>;
  /** Destination nommée quand aucune référence n'est fournie. */
  places: Record<ActivityKind, string>;
};

export const ACTIVITY_HISTORY_COPY: Record<Locale, Copy> = {
  tr: {
    title: "Hesap işlem geçmişi",
    open: "İşlem geçmişini aç",
    close: "Kapat",
    loading: "İşlem geçmişi yükleniyor…",
    error: "İşlem geçmişi yüklenemedi.",
    retry: "Yeniden dene",
    empty: "Henüz işlem yok.",
    when: "Saat",
    what: "İşlem",
    where: "Hedef",
    actions: {
      account: "Yeni hesap",
      request: "Talep alındı",
      return: "İade talebi",
      order: "Yeni sipariş",
      offer: "Teklif gönderildi",
      status: "Sipariş durumu",
      file: "Belge eklendi",
    },
    places: {
      account: "Hesaplar",
      request: "Teklif talepleri",
      return: "İade talepleri",
      order: "Siparişler",
      offer: "Teklif taleplerim",
      status: "Siparişler",
      file: "Siparişler",
    },
  },
  fr: {
    title: "Activité récente",
    open: "Activité récente",
    close: "Fermer",
    loading: "Chargement de l’historique des actions…",
    error: "Impossible de charger l’historique des actions.",
    retry: "Réessayer",
    empty: "Aucune action enregistrée pour le moment.",
    when: "Heure",
    what: "Action",
    where: "Destination",
    actions: {
      account: "Compte créé",
      request: "Demande reçue",
      return: "Retour demandé",
      order: "Nouvelle commande",
      offer: "Devis envoyé",
      status: "Suivi de commande",
      file: "Document ajouté",
    },
    places: {
      account: "Comptes",
      request: "Demandes",
      return: "Retours",
      order: "Commandes",
      offer: "Mes demandes",
      status: "Commandes",
      file: "Commandes",
    },
  },
  en: {
    title: "Action history",
    open: "Open action history",
    close: "Close",
    loading: "Loading action history…",
    error: "Could not load the action history.",
    retry: "Retry",
    empty: "No actions recorded yet.",
    when: "Time",
    what: "Action",
    where: "Destination",
    actions: {
      account: "Account created",
      request: "Request received",
      return: "Return requested",
      order: "New order",
      offer: "Quote sent",
      status: "Order update",
      file: "Document added",
    },
    places: {
      account: "Accounts",
      request: "Requests",
      return: "Returns",
      order: "Orders",
      offer: "My requests",
      status: "Orders",
      file: "Orders",
    },
  },
  ar: {
    title: "سجل الإجراءات",
    open: "فتح سجل الإجراءات",
    close: "إغلاق",
    loading: "جارٍ تحميل سجل الإجراءات…",
    error: "تعذر تحميل سجل الإجراءات.",
    retry: "إعادة المحاولة",
    empty: "لا توجد إجراءات مسجلة بعد.",
    when: "الوقت",
    what: "الإجراء",
    where: "الوجهة",
    actions: {
      account: "إنشاء حساب",
      request: "استلام طلب",
      return: "طلب إرجاع",
      order: "طلب شراء جديد",
      offer: "إرسال عرض سعر",
      status: "تحديث الطلب",
      file: "إضافة مستند",
    },
    places: {
      account: "الحسابات",
      request: "الطلبات",
      return: "الإرجاع",
      order: "الطلبات",
      offer: "طلباتي",
      status: "الطلبات",
      file: "الطلبات",
    },
  },
  ru: {
    title: "История действий",
    open: "Открыть историю действий",
    close: "Закрыть",
    loading: "Загрузка истории действий…",
    error: "Не удалось загрузить историю действий.",
    retry: "Повторить",
    empty: "Действий пока нет.",
    when: "Время",
    what: "Действие",
    where: "Назначение",
    actions: {
      account: "Создан аккаунт",
      request: "Получен запрос",
      return: "Запрос возврата",
      order: "Новый заказ",
      offer: "Отправлено предложение",
      status: "Статус заказа",
      file: "Добавлен документ",
    },
    places: {
      account: "Аккаунты",
      request: "Запросы",
      return: "Возвраты",
      order: "Заказы",
      offer: "Мои запросы",
      status: "Заказы",
      file: "Заказы",
    },
  },
  uk: {
    title: "Історія дій",
    open: "Відкрити історію дій",
    close: "Закрити",
    loading: "Завантаження історії дій…",
    error: "Не вдалося завантажити історію дій.",
    retry: "Повторити",
    empty: "Дій поки що немає.",
    when: "Час",
    what: "Дія",
    where: "Призначення",
    actions: {
      account: "Створено обліковий запис",
      request: "Отримано запит",
      return: "Запит на повернення",
      order: "Нове замовлення",
      offer: "Надіслано пропозицію",
      status: "Стан замовлення",
      file: "Додано документ",
    },
    places: {
      account: "Облікові записи",
      request: "Запити",
      return: "Повернення",
      order: "Замовлення",
      offer: "Мої запити",
      status: "Замовлення",
      file: "Замовлення",
    },
  },
};

/** Nature connue, ou `null` si le serveur en envoie une nouvelle. */
export function activityKindOf(row: ActivityRow): ActivityKind | null {
  return (ACTIVITY_KINDS as readonly string[]).includes(row.kind) ? (row.kind as ActivityKind) : null;
}

/**
 * Destination autorisée pour le visiteur connecté.
 *
 * Un client ne voit que ses propres pages ; l'administration n'est jamais
 * proposée par l'historique, et une nature inconnue n'ouvre rien.
 */
export function activityDestination(row: ActivityRow, viewer: { role?: string | null } | null | undefined): string | null {
  const kind = activityKindOf(row);
  if (!kind || !viewer?.role) return null;
  if (viewer?.role === "admin") {
    switch (kind) {
      case "account": return "/admin/kullanicilar";
      case "request":
      case "offer": return "/admin/talepler";
      case "order":
      case "status":
      case "file": return "/admin/siparisler";
      // Le formulaire public de retour ne permet pas de consulter une demande.
      case "return": return null;
    }
  }
  switch (kind) {
    case "offer": return "/hesabim/talepler";
    case "request": return "/hesabim/talepler";
    case "status": return "/hesabim/siparisler";
    case "file": return "/hesabim/siparisler";
    case "order": return "/hesabim/siparisler";
    // Aucun écran client ne liste les comptes ni les retours : pas de lien.
    case "account":
    case "return":
    default: return null;
  }
}

/**
 * Identité stable d'une ligne : même nature, même référence et même instant
 * ne s'affichent qu'une fois (un double déclenchement serveur ne crée pas de
 * doublon visuel).
 */
export function activityRowKey(row: ActivityRow): string {
  return `${row.kind}|${row.ref ?? ""}|${row.at}`;
}

/** Déduplique en conservant l'ordre et l'instant le plus récent par clé. */
export function dedupeActivity(rows: readonly ActivityRow[]): ActivityRow[] {
  const seen = new Set<string>();
  const out: ActivityRow[] = [];
  for (const row of rows) {
    const key = activityRowKey(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

/** Instant lisible, ou `null` si la valeur reçue n'est pas une date valide. */
export function activityTime(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
