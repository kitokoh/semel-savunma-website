import type { Locale } from "@/i18n/dictionary";

/**
 * Tableau de bord EV : dictionnaire local dédié (lot/ev-tableau).
 *
 * Les six langues vivent ici, à côté de l'écran qui les emploie. Les fichiers
 * globaux de traduction (`i18n/dictionary.ts`, `i18n/uk.ts`,
 * `i18n/content-manifest.ts`) ne sont pas touchés par ce lot : le tableau de
 * bord lit ses libellés dans ce seul module.
 */
export type EvDashboardCopy = {
  /** Titre du bloc de recherche en tête de tableau de bord. */
  searchTitle: string;
  /** Consigne de recherche, sous le titre. */
  searchHint: string;
  /** Libellé de la liste des indicateurs compacts. */
  indicatorsLabel: string;
  /** Action Examiner : compteur nul, état vide. */
  review: string;
  reviewEmpty: string;
  reviewPending: string;
  reviewError: string;
  /** Panneau « État du courrier » : bouton, titre, états. */
  mailToggle: string;
  mailTitle: string;
  mailLoading: string;
  mailError: string;
  mailConfigured: string;
  mailAlertsOn: string;
  mailAlertsOff: string;
  mailNotConfigured: string;
  mailCheck: string;
  mailRetry: string;
  mailUnknown: string;
  mailNote: string;
};

export const EV_DASHBOARD_COPY: Record<Locale, EvDashboardCopy> = {
  fr: {
    searchTitle: "Recherche",
    searchHint: "Rechercher un produit, une référence ou un NSN dans le catalogue.",
    indicatorsLabel: "Indicateurs du tableau de bord",
    review: "Examiner",
    reviewEmpty: "Rien à examiner pour l’instant.",
    reviewPending: "Chargement…",
    reviewError: "Compteur indisponible.",
    mailToggle: "État du courrier",
    mailTitle: "État du courrier",
    mailLoading: "Vérification de l’acheminement…",
    mailError: "État du courrier indisponible.",
    mailConfigured: "Acheminement configuré. Destinataire des notifications :",
    mailAlertsOn: "Alertes des nouvelles demandes : activées.",
    mailAlertsOff: "Alertes des nouvelles demandes : désactivées.",
    mailNotConfigured: "Acheminement non configuré : aucun e-mail ne peut partir.",
    mailCheck: "Vérifier dans Intégrations",
    mailRetry: "Réessayer",
    mailUnknown: "Aucun destinataire renseigné.",
    mailNote: "Cet état dit la configuration, pas la réception d’un message.",
  },
  en: {
    searchTitle: "Search",
    searchHint: "Search a product, a reference or an NSN in the catalogue.",
    indicatorsLabel: "Dashboard indicators",
    review: "Review",
    reviewEmpty: "Nothing to review right now.",
    reviewPending: "Loading…",
    reviewError: "Count unavailable.",
    mailToggle: "Mail status",
    mailTitle: "Mail status",
    mailLoading: "Checking delivery…",
    mailError: "Mail status unavailable.",
    mailConfigured: "Delivery configured. Notification recipient:",
    mailAlertsOn: "New-request alerts: on.",
    mailAlertsOff: "New-request alerts: off.",
    mailNotConfigured: "Delivery not configured: no e-mail can leave.",
    mailCheck: "Check in Integrations",
    mailRetry: "Retry",
    mailUnknown: "No recipient set.",
    mailNote: "This status describes configuration, not receipt of a message.",
  },
  tr: {
    searchTitle: "Arama",
    searchHint: "Katalogda ürün, referans veya NSN arayın.",
    indicatorsLabel: "Gösterge panosu göstergeleri",
    review: "İncele",
    reviewEmpty: "Şu anda incelenecek bir şey yok.",
    reviewPending: "Yükleniyor…",
    reviewError: "Sayaç kullanılamıyor.",
    mailToggle: "Posta durumu",
    mailTitle: "Posta durumu",
    mailLoading: "İletim kontrol ediliyor…",
    mailError: "Posta durumu kullanılamıyor.",
    mailConfigured: "İletim yapılandırıldı. Bildirim alıcısı:",
    mailAlertsOn: "Yeni talep uyarıları: açık.",
    mailAlertsOff: "Yeni talep uyarıları: kapalı.",
    mailNotConfigured: "İletim yapılandırılmadı: hiçbir e-posta gönderilemez.",
    mailCheck: "Entegrasyonlar bölümünde kontrol edin",
    mailRetry: "Tekrar dene",
    mailUnknown: "Alıcı girilmemiş.",
    mailNote: "Bu durum yapılandırmayı anlatır, bir iletinin alındığını değil.",
  },
  ar: {
    searchTitle: "البحث",
    searchHint: "ابحث عن منتج أو مرجع أو رمز NSN في الكتالوج.",
    indicatorsLabel: "مؤشرات لوحة التحكم",
    review: "مراجعة",
    reviewEmpty: "لا يوجد ما يستوجب المراجعة حالياً.",
    reviewPending: "جارٍ التحميل…",
    reviewError: "العدّ غير متاح.",
    mailToggle: "حالة البريد",
    mailTitle: "حالة البريد",
    mailLoading: "جارٍ التحقق من الإرسال…",
    mailError: "حالة البريد غير متاحة.",
    mailConfigured: "الإرسال مهيأ. مستلم الإشعارات:",
    mailAlertsOn: "تنبيهات الطلبات الجديدة: مفعّلة.",
    mailAlertsOff: "تنبيهات الطلبات الجديدة: معطّلة.",
    mailNotConfigured: "الإرسال غير مهيأ: لا يمكن إرسال أي بريد.",
    mailCheck: "تحقّق في التكاملات",
    mailRetry: "إعادة المحاولة",
    mailUnknown: "لم يُحدَّد أي مستلم.",
    mailNote: "هذه الحالة تصف الإعداد، لا استلام رسالة.",
  },
  ru: {
    searchTitle: "Поиск",
    searchHint: "Поиск товара, артикула или кода NSN в каталоге.",
    indicatorsLabel: "Показатели панели",
    review: "Проверить",
    reviewEmpty: "Сейчас проверять нечего.",
    reviewPending: "Загрузка…",
    reviewError: "Счётчик недоступен.",
    mailToggle: "Состояние почты",
    mailTitle: "Состояние почты",
    mailLoading: "Проверка доставки…",
    mailError: "Состояние почты недоступно.",
    mailConfigured: "Доставка настроена. Получатель уведомлений:",
    mailAlertsOn: "Оповещения о новых запросах: включены.",
    mailAlertsOff: "Оповещения о новых запросах: отключены.",
    mailNotConfigured: "Доставка не настроена: ни одно письмо не отправить.",
    mailCheck: "Проверить в разделе интеграций",
    mailRetry: "Повторить",
    mailUnknown: "Получатель не указан.",
    mailNote: "Состояние описывает настройку, а не получение письма.",
  },
  uk: {
    searchTitle: "Пошук",
    searchHint: "Пошук товару, артикулу або коду NSN у каталозі.",
    indicatorsLabel: "Показники панелі",
    review: "Перевірити",
    reviewEmpty: "Зараз перевіряти нічого.",
    reviewPending: "Завантаження…",
    reviewError: "Лічильник недоступний.",
    mailToggle: "Стан пошти",
    mailTitle: "Стан пошти",
    mailLoading: "Перевірка доставки…",
    mailError: "Стан пошти недоступний.",
    mailConfigured: "Доставку налаштовано. Отримувач сповіщень:",
    mailAlertsOn: "Сповіщення про нові запити: увімкнено.",
    mailAlertsOff: "Сповіщення про нові запити: вимкнено.",
    mailNotConfigured: "Доставку не налаштовано: жоден лист не надіслати.",
    mailCheck: "Перевірити в розділі інтеграцій",
    mailRetry: "Повторити",
    mailUnknown: "Отримувача не вказано.",
    mailNote: "Стан описує налаштування, а не отримання листа.",
  },
};

/** Libellés EV du tableau de bord pour la langue courante. */
export function evDashboardCopy(locale: Locale): EvDashboardCopy {
  return EV_DASHBOARD_COPY[locale] ?? EV_DASHBOARD_COPY.tr;
}

/** Compteur tel que l'affiche un indicateur : jamais un zéro si la lecture a échoué. */
export type EvCount =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; value: number };

/** Valeur d'un indicateur compact, ou l'état qui l'empêche d'être un chiffre. */
export function evCount({
  loading,
  error,
  value,
}: {
  loading: boolean;
  error: boolean;
  value: number;
}): EvCount {
  if (error) return { state: "error" };
  if (loading) return { state: "loading" };
  return { state: "ready", value };
}

/**
 * Compteur de l'action « Examiner » : demandes jamais lues et commandes
 * envoyées mais pas encore passées en revue. Les deux lectures doivent avoir
 * abouti — sinon on annonce l'état, pas un zéro trompeur.
 */
export function evReviewCount({
  statsLoading,
  statsError,
  newQuotes,
  submittedOrders,
}: {
  statsLoading: boolean;
  statsError: boolean;
  newQuotes: number;
  submittedOrders: number;
}): EvCount {
  return evCount({
    loading: statsLoading,
    error: statsError,
    value: newQuotes + submittedOrders,
  });
}

/** Destination de l'action « Examiner » : les commandes à revoir d'abord. */
export const EV_REVIEW_ORDERS_HREF = "/admin/siparisler";
/** Destination quand seules les demandes restent à traiter. */
export const EV_REVIEW_QUOTES_HREF = "/admin/talepler";

/** État du courrier, tel que le panneau l'annonce. */
export type EvMailStatus = "loading" | "error" | "configured" | "notConfigured";

/** Lecture du statut d'acheminement (procédure `quotes.deliveryStatus`). */
export function evMailStatus({
  loading,
  error,
  configured,
}: {
  loading: boolean;
  error: boolean;
  configured?: boolean;
}): EvMailStatus {
  if (error) return "error";
  if (loading) return "loading";
  return configured ? "configured" : "notConfigured";
}
