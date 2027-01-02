import { documentCopy, type SigningImages as Images } from "@shared/documentCopy";
import { SigningImages } from "@/components/SigningImages";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, localeTagOf, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ProductVisual } from "@/components/ProductVisual";
import { AccountShell } from "./ClientDashboard";
import { cn } from "@/lib/utils";

type ProductLite = { code: string; stockCode?: string | null; nsn?: string | null; imageKey?: string | null; category?: string | null } & Record<string, unknown>;
type OfferLine = { id?: string; decision?: string | null; productCode: string; productName: string; quantity: number; unitPrice: string; lineTotal: string; fulfillmentPath: string; promisedQuantity?: number | null; targetDate?: string | null };
type Offer = {
  id: string; revision: number; number: string; status: string; currency: string;
  subtotal: string; shippingAmount?: string | null; taxAmount?: string | null; total: string;
  validUntil?: string | null; customerMessage?: string | null; sentAt?: string | Date | null;
  acceptedAt?: string | Date | null; declinedAt?: string | Date | null; hasPdf?: boolean;
  requestCustomerMark?:boolean;hasAcceptedPdf?:boolean;
  lines?: OfferLine[];
};
type OrderLine = {
  id: string; productCode: string; productName: string; quantity: number;
  unitPrice: string; fulfillmentPath: string; status: string;
  shippedQuantity: number; deliveredQuantity: number; targetDate?: string | null; actualDate?: string | null;
};
type Shipment = {
  hasPackingList?:boolean;
  id: string; carrier?: string | null; trackingNumber?: string | null; shippedAt?: string | Date | null;
  deliveredAt?: string | Date | null; status: string; proofReference?: string | null; createdAt?: string | Date | null;
  lines?: { orderLineId: string; productCode: string; productName: string; quantity: number }[];
};
type DateChange = { id: string; lineId?: string | null; previousDate?: string | null; newDate: string; customerMessage?: string | null; createdAt: string | Date };
type EventRow = { id: string; lineId?: string | null; type: string; status?: string | null; createdAt: string | Date };
type Proforma = {
  id: string; number: string; currency: string; subtotal: string; total: string;
  validUntil?: string | null; issuedAt: string | Date; hasPdf?: boolean;
};
type Dossier = {
  id: string; reference: string; status: string; currency: string; locale?: string | null;
  customerMessage?: string | null; createdAt: string | Date;
  lines: { id: string; productCode: string; productName: string; quantity: number; fulfillmentPath: string; targetDate?: string | null }[];
  offers?: Offer[];
  order?: {
    id: string; reference: string; status: string; currency: string; total: string; createdAt: string | Date;
    lines: OrderLine[]; shipments: Shipment[]; events: EventRow[]; dateChanges: DateChange[]; proformas: Proforma[];
  } | null;
};

const copy = {
  fr: {
    back: "Retour aux dossiers", created: "Créé le", request: "Votre demande", latestOffer: "Dernière offre",
    previousOffers: "Offres précédentes", offerPdf: "Télécharger l’offre (PDF)", expired: "Offre expirée",
    acceptHint: "En acceptant, vous confirmez cette version de l’offre. Une seule commande est créée.",
    declineReason: "Motif du refus (facultatif)", confirmDecline: "Confirmer le refus",
    revisionMessage: "Message de demande de révision", revisionPlaceholder: "Précisez ce qui doit être modifié…",
    sendRevision: "Envoyer la demande de révision", actionSaved: "Décision enregistrée.",
    orderStarted: "Commande en cours d’exécution",
    orderStartedHint: "La commande a démarré son exécution. La livraison et la facturation seront confirmées séparément.",
    progress: "Progression", actualDate: "Date réalisée", dateHistory: "Historique des dates",
    noDateHistory: "Aucun changement de date.", proof: "Preuve / photo", shipmentContents: "Contenu du colis",
    proformas: "Proformas", timeline: "Historique du dossier", noEvents: "Aucun événement enregistré.",
    notFound: "Dossier introuvable.", viewDetail: "Voir le dossier", subtotal: "Sous-total",
    dateChange: "Nouvelle date", revisionTitle: "Demander une révision", declineTitle: "Refuser l’offre",
    noShipments: "Aucune expédition pour le moment.", offerLabel: "Offre", validity: "Valable jusqu’au",
    shipmentStatus: { prepared: "Préparé", in_transit: "En transit", delivered: "Livré", exception: "Incident" },
    qty: "Qté", noOfferYet: "Aucune offre pour le moment. Votre demande est en cours de traitement.",
  },
  en: {
    back: "Back to dossiers", created: "Created on", request: "Your request", latestOffer: "Latest offer",
    previousOffers: "Previous offers", offerPdf: "Download offer (PDF)", expired: "Offer expired",
    acceptHint: "By accepting, you confirm this version of the offer. Only one order is created.",
    declineReason: "Reason for declining (optional)", confirmDecline: "Confirm decline",
    revisionMessage: "Revision request message", revisionPlaceholder: "Explain what should be changed…",
    sendRevision: "Send revision request", actionSaved: "Decision recorded.",
    orderStarted: "Order being executed",
    orderStartedHint: "The order has started its execution. Delivery and invoicing will be confirmed separately.",
    progress: "Progress", actualDate: "Actual date", dateHistory: "Date history",
    noDateHistory: "No date change.", proof: "Proof / photo", shipmentContents: "Shipment contents",
    proformas: "Proformas", timeline: "Dossier history", noEvents: "No events recorded.",
    notFound: "Dossier not found.", viewDetail: "View dossier", subtotal: "Subtotal",
    dateChange: "New date", revisionTitle: "Request a revision", declineTitle: "Decline offer",
    noShipments: "No shipment yet.", offerLabel: "Offer", validity: "Valid until",
    shipmentStatus: { prepared: "Prepared", in_transit: "In transit", delivered: "Delivered", exception: "Exception" },
    qty: "Qty", noOfferYet: "No offer yet. Your request is being processed.",
  },
  tr: {
    back: "Dosyalara dön", created: "Oluşturulma", request: "Talebiniz", latestOffer: "Son teklif",
    previousOffers: "Önceki teklifler", offerPdf: "Teklifi indir (PDF)", expired: "Teklifin süresi doldu",
    acceptHint: "Kabul ederek teklifin bu sürümünü onaylarsınız. Yalnızca bir sipariş oluşturulur.",
    declineReason: "Red gerekçesi (isteğe bağlı)", confirmDecline: "Reddi onayla",
    revisionMessage: "Revizyon talebi mesajı", revisionPlaceholder: "Neyin değiştirilmesi gerektiğini belirtin…",
    sendRevision: "Revizyon talebini gönder", actionSaved: "Karar kaydedildi.",
    orderStarted: "Sipariş uygulanıyor",
    orderStartedHint: "Sipariş uygulamaya başladı. Teslimat ve faturalandırma ayrıca teyit edilecek.",
    progress: "İlerleme", actualDate: "Gerçekleşen tarih", dateHistory: "Tarih geçmişi",
    noDateHistory: "Tarih değişikliği yok.", proof: "Kanıt / fotoğraf", shipmentContents: "Koli içeriği",
    proformas: "Proformalar", timeline: "Dosya geçmişi", noEvents: "Kayıtlı olay yok.",
    notFound: "Dosya bulunamadı.", viewDetail: "Dosyayı gör", subtotal: "Ara toplam",
    dateChange: "Yeni tarih", revisionTitle: "Revizyon iste", declineTitle: "Teklifi reddet",
    noShipments: "Henüz sevkiyat yok.", offerLabel: "Teklif", validity: "Geçerlilik tarihi",
    shipmentStatus: { prepared: "Hazırlandı", in_transit: "Yolda", delivered: "Teslim edildi", exception: "Sorun" },
    qty: "Adet", noOfferYet: "Henüz teklif yok. Talebiniz işleniyor.",
  },
  ar: {
    back: "العودة إلى الملفات", created: "تاريخ الإنشاء", request: "طلبك", latestOffer: "أحدث عرض",
    previousOffers: "العروض السابقة", offerPdf: "تنزيل العرض (PDF)", expired: "انتهت صلاحية العرض",
    acceptHint: "بالقبول تؤكد هذه النسخة من العرض. يتم إنشاء طلب واحد فقط.",
    declineReason: "سبب الرفض (اختياري)", confirmDecline: "تأكيد الرفض",
    revisionMessage: "رسالة طلب المراجعة", revisionPlaceholder: "وضّح ما يجب تعديله…",
    sendRevision: "إرسال طلب المراجعة", actionSaved: "تم تسجيل القرار.",
    orderStarted: "الطلب قيد التنفيذ",
    orderStartedHint: "بدأ تنفيذ الطلب. سيتم تأكيد التسليم والفوترة بشكل منفصل.",
    progress: "التقدم", actualDate: "التاريخ الفعلي", dateHistory: "سجل المواعيد",
    noDateHistory: "لا تغيير في الموعد.", proof: "إثبات / صورة", shipmentContents: "محتويات الشحنة",
    proformas: "الفواتير المبدئية", timeline: "سجل الملف", noEvents: "لا توجد أحداث مسجلة.",
    notFound: "الملف غير موجود.", viewDetail: "عرض الملف", subtotal: "المجموع الفرعي",
    dateChange: "موعد جديد", revisionTitle: "طلب مراجعة", declineTitle: "رفض العرض",
    noShipments: "لا توجد شحنات بعد.", offerLabel: "عرض", validity: "صالحة حتى",
    shipmentStatus: { prepared: "تم التحضير", in_transit: "قيد النقل", delivered: "تم التسليم", exception: "مشكلة" },
    qty: "الكمية", noOfferYet: "لا يوجد عرض بعد. تتم معالجة طلبك.",
  },
  ru: {
    back: "К списку дел", created: "Создано", request: "Ваш запрос", latestOffer: "Последнее предложение",
    previousOffers: "Предыдущие предложения", offerPdf: "Скачать предложение (PDF)", expired: "Срок предложения истёк",
    acceptHint: "Принимая, вы подтверждаете эту версию предложения. Создаётся только один заказ.",
    declineReason: "Причина отказа (необязательно)", confirmDecline: "Подтвердить отказ",
    revisionMessage: "Сообщение для запроса изменений", revisionPlaceholder: "Укажите, что нужно изменить…",
    sendRevision: "Отправить запрос на изменение", actionSaved: "Решение сохранено.",
    orderStarted: "Заказ выполняется",
    orderStartedHint: "Заказ передан в исполнение. Доставка и выставление счёта будут подтверждены отдельно.",
    progress: "Ход выполнения", actualDate: "Фактическая дата", dateHistory: "История дат",
    noDateHistory: "Изменений даты нет.", proof: "Подтверждение / фото", shipmentContents: "Содержимое отправления",
    proformas: "Проформы", timeline: "История дела", noEvents: "События не зарегистрированы.",
    notFound: "Дело не найдено.", viewDetail: "Открыть дело", subtotal: "Подытог",
    dateChange: "Новая дата", revisionTitle: "Запросить изменение", declineTitle: "Отклонить предложение",
    noShipments: "Отправлений пока нет.", offerLabel: "Предложение", validity: "Действует до",
    shipmentStatus: { prepared: "Подготовлено", in_transit: "В пути", delivered: "Доставлено", exception: "Проблема" },
    qty: "Кол-во", noOfferYet: "Предложения пока нет. Ваш запрос обрабатывается.",
  },
  uk: {
    back: "До списку справ", created: "Створено", request: "Ваш запит", latestOffer: "Остання пропозиція",
    previousOffers: "Попередні пропозиції", offerPdf: "Завантажити пропозицію (PDF)", expired: "Термін пропозиції минув",
    acceptHint: "Приймаючи, ви підтверджуєте цю версію пропозиції. Створюється лише одне замовлення.",
    declineReason: "Причина відмови (необов’язково)", confirmDecline: "Підтвердити відмову",
    revisionMessage: "Повідомлення для запиту змін", revisionPlaceholder: "Укажіть, що потрібно змінити…",
    sendRevision: "Надіслати запит на зміни", actionSaved: "Рішення збережено.",
    orderStarted: "Замовлення виконується",
    orderStartedHint: "Замовлення передано у виконання. Доставку та виставлення рахунку буде підтверджено окремо.",
    progress: "Хід виконання", actualDate: "Фактична дата", dateHistory: "Історія дат",
    noDateHistory: "Змін дати немає.", proof: "Підтвердження / фото", shipmentContents: "Вміст відправлення",
    proformas: "Проформи", timeline: "Історія справи", noEvents: "Подій не зареєстровано.",
    notFound: "Справу не знайдено.", viewDetail: "Відкрити справу", subtotal: "Проміжний підсумок",
    dateChange: "Нова дата", revisionTitle: "Запросити зміни", declineTitle: "Відхилити пропозицію",
    noShipments: "Відправлень поки немає.", offerLabel: "Пропозиція", validity: "Дійсна до",
    shipmentStatus: { prepared: "Підготовлено", in_transit: "У дорозі", delivered: "Доставлено", exception: "Проблема" },
    qty: "К-сть", noOfferYet: "Пропозиції ще немає. Ваш запит обробляється.",
  },
} as const;

function downloadBase64(base64: string, name: string) {
  if (typeof document === "undefined") return;
  const raw = base64.includes(",") ? base64.split(",")[1] ?? "" : base64;
  if (!raw) return;
  const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function safeProofReference(value: string | null | undefined) {
  if (!value) return null;
  const text = value.trim();
  if (text.startsWith("/") || /^https?:\/\//i.test(text)) return text;
  return null;
}

/** Échéance dépassée : la ligne n'est pas encore entièrement livrée. */
function isLineOverdue(line: { quantity: number; deliveredQuantity: number; targetDate?: string | null }, cancelled: boolean, today: string) {
  if (cancelled || !line.targetDate) return false;
  if (line.deliveredQuantity >= line.quantity) return false;
  return line.targetDate.slice(0, 10) < today;
}

function lineSteps(path: string) {
  return path === "stock"
    ? ["pending", "allocated", "shipped", "delivered"]
    : path === "production"
      ? ["pending", "in_production", "qc", "ready", "shipped", "delivered"]
      : ["pending", "in_production", "ready", "shipped", "delivered"];
}

const LINE_STATUS_KEYS: Record<string, string> = {
  pending: "cf.linePending", allocated: "cf.lineAllocated", in_production: "cf.lineInProduction",
  qc: "cf.lineQc", ready: "cf.lineReady", shipped: "cf.lineShipped",
  delivered: "cf.lineDelivered", backorder: "cf.lineBackorder",
};
const ORDER_STATUS_KEYS: Record<string, string> = {
  confirmed: "cf.orderConfirmed", in_progress: "cf.orderInProgress",
  partially_delivered: "st.partially_delivered", cancelled: "st.cancelled",
  partially_shipped: "cf.orderPartial", shipped: "cf.orderShipped", delivered: "cf.orderDelivered",
};

function lineStatusKey(status: string) {
  return LINE_STATUS_KEYS[status] ?? "cf.linePending";
}

function money(value: string | number | null | undefined, currency: string) {
  return value == null ? "—" : `${value} ${currency}`;
}

/**
 * Révision active d'un dossier : la dernière publiée, jamais un brouillon.
 * Les offres arrivent triées par révision décroissante ; on refait le tri ici
 * pour qu'un ordre de réponse différent ne fasse pas passer une ancienne offre
 * pour la révision active. Un dossier qui porte déjà une commande garde
 * l'offre qu'il a acceptée.
 */
export function activeOffer<T extends { id: string; revision: number; status: string }>(
  offers: T[],
  hasOrder: boolean,
): T | undefined {
  const published = offers.filter((offer) => offer.status !== "draft");
  if (!published.length) return undefined;
  const ordered = [...published].sort((a, b) => b.revision - a.revision);
  if (hasOrder) {
    const accepted = ordered.find((offer) => offer.status === "accepted");
    if (accepted) return accepted;
  }
  // La révision active est la plus récente non brouillon, quel que soit son
  // statut : une offre remplacée (refusée, expirée) ne redevient jamais active.
  return ordered[0];
}

/**
 * Une décision ne s'applique qu'à la révision qui a été lue. Si la révision
 * active a changé pendant la lecture (nouvelle révision, commande créée), le
 * clic sur l'ancienne offre est refusé et la page le dit.
 */
export function decisionTarget(
  offers: Array<{ id: string; revision: number; status: string }>,
  hasOrder: boolean,
  reviewId: string | undefined,
) {
  const current = activeOffer(offers, hasOrder);
  if (!current) return { ok: false as const, reason: "gone" as const, revision: 0 };
  if (!reviewId || reviewId !== current.id) {
    return { ok: false as const, reason: "stale" as const, revision: current.revision };
  }
  // Une offre déjà acceptée n'est pas une révision à accepter : le serveur
  // renvoie la commande existante, la page n'a pas à renvoyer de consentement.
  if (hasOrder || current.status !== "published") {
    return { ok: false as const, reason: "stale" as const, revision: current.revision };
  }
  return { ok: true as const, revision: current.revision };
}

export default function ClientDossierDetail() {
  const { t, locale } = useI18n();
  const tradeText=documentCopy(locale);
  const [marks,setMarks]=useState<{id:string;images:Images}>();
  const [reading,setReading]=useState(false);
  const L = copy[locale as keyof typeof copy] ?? copy.en;
  const params = useParams<{ id: string }>();
  const utils = trpc.useUtils();
  const [productCode, setProductCode] = useState<string | null>(null);
  const [reviewId, setReviewId] = useState<string | undefined>(undefined);
  const [openPanel, setDecision] = useState<"accept" | "decline" | "revision" | null>(null);
  const [reason, setReason] = useState("");
  const [revisionMessage, setRevisionMessage] = useState("");
  const [actionSaved, setActionSaved] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  // Garde synchrone : un second clic sur Accepter part avant que `isPending`
  // ne soit rendu. Le serveur reste idempotent, la page ne double pas l'envoi.
  const decisionLock = useRef(false);
  const listType = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("type");
  const backHref = listType ? `/hesabim/dossiers?type=${encodeURIComponent(listType)}` : "/hesabim/dossiers";

  useEffect(() => {
    decisionLock.current = false;
    setDecision(null);
    setReason("");
    setRevisionMessage("");
    setActionSaved(false);
    setActionError(null);
    setPdfError(null);
  }, [params.id]);

  // Le suivi (statut de ligne, expédition, date) se rafraîchit sans recharger.
  const mine = trpc.commercialFlow.mine.useQuery(undefined, { refetchInterval: 60000, refetchIntervalInBackground: false });
  const refresh = () => {
    void utils.commercialFlow.mine.invalidate();
    void utils.customerOrders.mine.invalidate();
    void utils.clientPush.inbox.invalidate();
  };
  const onError = (error: { message?: string }) => {
    decisionLock.current = false;
    setActionSaved(false);
    setActionError(error.message || t("adm.error"));
  };
  const onDone = () => {
    decisionLock.current = false;
    setMarks(undefined);
    setActionError(null);
    setActionSaved(true);
    setDecision(null);
    setReason("");
    setRevisionMessage("");
    refresh();
  };
  /**
   * Une seule décision par offre en vol : le verrou est posé avant l'appel.
   * Le consentement ne vaut que pour la révision lue : si la révision active
   * a changé entre l'ouverture du panneau et le clic, aucun appel ne part.
   */
  function decideOnce(offerId: string, run: () => void) {
    if (decisionLock.current) return;
    const target = decisionTarget(offers, Boolean(dossier?.order), offerId);
    if (!target.ok) {
      setActionError(target.reason === "stale" ? t("cf.staleRevision").replace("{revision}", String(target.revision)) : L.notFound);
      return;
    }
    decisionLock.current = true;
    run();
  }
  /** Ouvre/ferme un panneau de décision et donne le focus à son premier champ. */
  function toggleDecision(next: "accept" | "decline" | "revision") {
    const open = decision !== next;
    setReviewId(open ? latest?.id : undefined);
    setDecision(open ? next : null);
    if (!open) return;
    const id = next === "decline" ? "dossier-decline-reason" : next === "revision" ? "dossier-revision-message" : "dossier-accept-confirm";
    requestAnimationFrame(() => {
      const field = document.getElementById(id);
      if (field instanceof HTMLElement) field.focus({ preventScroll: false });
    });
  }
  const accept = trpc.commercialFlow.acceptMine.useMutation({ onSuccess: onDone, onError });
  const decline = trpc.commercialFlow.declineMine.useMutation({ onSuccess: onDone, onError });
  const revise = trpc.commercialFlow.requestRevisionMine.useMutation({ onSuccess: onDone, onError });

  const hasData = mine.data !== undefined;
  const rows = (Array.isArray(mine.data) ? mine.data : []) as unknown as Dossier[];
  const dossier = rows.find((row) => row.id === params.id);
  const offers = dossier?.offers ?? [];
  // La révision active est la dernière publiée, jamais un brouillon ni une
  // offre remplacée (superseded).
  const latest = activeOffer(offers, Boolean(dossier?.order));
  // Le rafraîchissement peut remplacer l'offre pendant la relecture du client.
  // Ne jamais appliquer un consentement ou une signature à la révision suivante.
  const decision = latest && reviewId === latest.id ? openPanel : null;
  useEffect(() => {
    setDecision(null);
    setReviewId(undefined);
    setMarks(undefined);
    setReason("");
    setRevisionMessage("");
    setActionError(null);
  }, [latest?.id]);
  const older = offers.filter((offer) => offer.id !== latest?.id);
  const order = dossier?.order ?? null;
  const codes = [...new Set([
    ...(dossier?.lines ?? []).map((line) => line.productCode),
    ...(order?.lines ?? []).map((line) => line.productCode),
    ...offers.flatMap((offer) => (offer.lines ?? []).map((line) => line.productCode)),
  ].filter(Boolean))].slice(0, 60);
  const products = trpc.products.byCodes.useQuery(
    { codes },
    { enabled: codes.length > 0, staleTime: 5 * 60_000 },
  );
  const byCode = new Map<string, ProductLite>();
  for (const product of (products.data ?? []) as unknown as ProductLite[]) {
    for (const key of [product.code, product.stockCode, product.nsn]) {
      if (typeof key === "string" && key.trim()) byCode.set(key.toLowerCase(), product);
    }
  }
  const product = (code: string) => byCode.get(code.toLowerCase());
  const productName = (code: string, fallback: string) => {
    const found = product(code);
    return (found ? pickLocalized(found, "name", locale) : "") || fallback || code;
  };
  const dateText = (value: string | Date | null | undefined) => {
    if (!value) return "—";
    // Une date seule (YYYY-MM-DD) se lit en calendrier local, sinon elle
    // recule d'un jour à l'ouest de Greenwich.
    const day = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
    return Number.isNaN(day.getTime()) ? "—" : day.toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" });
  };
  const dateTimeText = (value: string | Date | null | undefined) =>
    value ? new Date(value).toLocaleString(localeTagOf(locale), { dateStyle: "medium", timeStyle: "short" }) : "—";

  // Si la révision active change pendant la lecture (nouvelle révision reçue,
  // commande créée), le panneau de décision se ferme et l'écran le signale :
  // l'ancienne offre ne doit pas être acceptée à la place de la nouvelle.
  const activeOfferId = latest?.id;
  const previousOffer = useRef<string | undefined>(activeOfferId);
  useEffect(() => {
    const before = previousOffer.current;
    previousOffer.current = activeOfferId;
    if (before && activeOfferId && before !== activeOfferId) {
      setDecision(null);
      setReviewId(undefined);
      setMarks(undefined);
      setActionError(t("cf.staleRevision").replace("{revision}", String(latest?.revision ?? "")));
    }
    // Ne dépend que de l'identifiant de la révision active : le texte change à
    // chaque rendu et ne doit pas relancer l'effet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOfferId]);

  const today = new Date().toISOString().slice(0, 10);
  const expired = Boolean(latest?.validUntil && latest.validUntil < today);
  const revisionPending = Boolean(!order && dossier?.status === "revision_requested");
  const canDecide = Boolean(!order && latest && latest.status === "published" && !expired && !revisionPending);
  const hasRetainedLines = latest?.lines?.some(line => line.decision !== "declined");
  const pending = accept.isPending || decline.isPending || revise.isPending;
  // Proforma de la révision active : celle de la commande n'existe qu'après
  // acceptation ; avant, la proforma est jointe au dossier si l'admin l'a
  // émise, et le total de la révision active reste la référence.
  const activeProforma = order?.proformas?.[0];
  const acceptedOffer = offers.find((offer) => offer.status === "accepted");
  // Action suivante : accepter la révision active, ou suivre l'expédition.
  const nextAction = order
    ? { key: "order" as const, text: t("cf.nextOrder"), href: null as string | null }
    : latest && canDecide
      ? { key: "decide" as const, text: t("cf.nextAccept"), href: null as string | null }
      : null;

  async function downloadPdf(
    fetcher: () => Promise<{ pdf: string; fileName?: string | null }>,
    fallbackName: string,
  ) {
    setPdfError(null);
    try {
      const res = await fetcher();
      downloadBase64(res.pdf, res.fileName || fallbackName);
    } catch {
      setPdfError(t("adm.error"));
    }
  }
  const downloadOffer = (offer: Offer) =>
    downloadPdf(() => utils.commercialFlow.offerPdfMine.fetch({ offerId: offer.id }), `${offer.number}.pdf`);
  const downloadProforma = (proforma: Proforma) =>
    downloadPdf(() => utils.commercialFlow.proformaPdfMine.fetch({ proformaId: proforma.id }), `${proforma.number}.pdf`);

  function renderLine(line: { id?: string; decision?: string | null; productCode: string; productName: string; quantity: number; unitPrice?: string | null; currency?: string | null; targetDate?: string | null; lineTotal?: string | null }) {
    const found = product(line.productCode);
    const name = productName(line.productCode, line.productName);
    return (
      <div key={line.id ?? `${line.productCode}:${line.unitPrice ?? ""}:${line.targetDate ?? ""}`} className="flex items-center gap-3 py-3">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2">
          <ProductVisual
            src={found?.imageKey ?? undefined}
            alt={name}
            category={found?.category ?? "mecanique"}
            code={line.productCode}
            photoPendingLabel={t("cat.photoPending")}
          />
        </div>
        <button type="button" onClick={() => setProductCode(line.productCode)} aria-haspopup="dialog" className="group min-w-0 flex-1 rounded-md text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          <span className="block line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-brand">{name}</span>
          {line.decision === "declined" && <span className="text-xs text-destructive">{t("cf.offerDeclined")}</span>}
          <span className="mt-1 block truncate font-mono text-[0.625rem] text-muted-foreground" dir="ltr">{line.productCode}</span>
        </button>
        <div className="shrink-0 text-end">
          <span className="block rounded-md bg-paper-2 px-2.5 py-1 font-mono text-xs font-semibold text-ink">× {line.quantity}</span>
          {line.unitPrice != null && (
            <span className="mt-1 block font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
              {line.unitPrice} {line.currency ?? dossier?.currency}
            </span>
          )}
          {line.lineTotal != null && (
            <span className="mt-0.5 block font-mono text-[0.625rem] text-ink" dir="ltr">{line.lineTotal} {line.currency ?? dossier?.currency}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <AccountShell>
      <Link href={backHref} className="mb-4 inline-flex min-h-11 items-center gap-1.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground hover:text-ink">
        <span className="arw" aria-hidden="true">←</span> {L.back}
      </Link>

      {mine.isLoading && (
        <div role="status" aria-busy="true">
          <Spinner label={t("acc.loading")} />
        </div>
      )}

      {mine.isError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void mine.refetch()} className="btn btn--ghost btn--sm text-ink">{t("adm.retry")}</button>
        </div>
      )}

      {!mine.isLoading && !mine.isError && hasData && !dossier && (
        <EmptyState
          title={L.notFound}
          action={<Link href={backHref} className="btn btn--primary btn--sm">{L.back}</Link>}
        />
      )}

      {dossier && (
        <div className="space-y-5">
          <header className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-hairline bg-white p-4 sm:p-5">
            <div className="min-w-0">
              <p className="eyebrow">{L.request}</p>
              <h2 className="mt-1 break-all font-mono text-lg font-semibold text-ink" dir="ltr">{dossier.reference}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {L.created} {dateText(dossier.createdAt)}
              </p>
              {dossier.customerMessage && (
                <p className="mt-3 max-w-2xl whitespace-pre-wrap rounded-lg bg-paper-2 px-3 py-2 text-sm text-ink">{dossier.customerMessage}</p>
              )}
            </div>
            {revisionPending ? (
              <span className="pill pill--read">{t("cf.revisionRequested")}</span>
            ) : (
              <>
                <StatusPill status={order?.status ?? latest?.status ?? dossier.status} />
                {!order && !latest && dossier.status === "revision_requested" && (
                  <span className="pill pill--read">{t("cf.revisionRequested")}</span>
                )}
              </>
            )}
          </header>

          {actionSaved && (
            <p role="status" className="rounded-lg border border-brand/30 bg-brand/5 px-4 py-3 text-sm text-brand">
              {L.actionSaved}
            </p>
          )}
          {!actionSaved && revisionPending && (
            <p className="rounded-lg border border-brand/30 bg-brand/5 px-4 py-3 text-sm text-brand">
              {t("cf.revisionRequested")}
            </p>
          )}
          {(actionError || pdfError) && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {actionError ?? pdfError}
            </p>
          )}

          {order && (
            <section className="rounded-xl border border-brand/25 bg-brand/5 p-4">
              <h3 className="font-display text-lg font-semibold text-ink">{L.orderStarted}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{L.orderStartedHint}</p>
              {/* Accepter et expédier sont deux étapes distinctes : la commande
                  peut exister sans qu'une seule ligne soit expédiée. */}
              <p className="mt-3 text-sm font-medium text-ink">
                {t("cf.acceptance")} : {acceptedOffer ? `${acceptedOffer.number} · R${acceptedOffer.revision}` : "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{t("cf.dispatchNote")}</p>
              <p className="mt-1 text-sm text-ink" data-testid="dispatch-state">
                {t("cf.dispatch")} : {order.shipments.length > 0 ? `${order.shipments.length}` : t("cf.dispatchPending")}
              </p>
            </section>
          )}

          {!order && !latest && (
            <section className="rounded-xl border border-hairline bg-white p-5">
              <h3 className="font-display text-base font-semibold text-ink">{L.request}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{L.noOfferYet}</p>
              <div className="mt-2 divide-y divide-hairline">
                {dossier.lines.map((line) => renderLine({ ...line, currency: dossier.currency }))}
              </div>
            </section>
          )}

          {latest && (
            <section className="overflow-hidden rounded-xl border border-hairline bg-white">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper-2 px-4 py-4 sm:px-5">
                <div>
                  <p className="eyebrow">{L.latestOffer} · {t("cf.revision")} R{latest.revision}</p>
                  <h3 className="mt-1 font-mono text-sm font-semibold text-ink" dir="ltr">{latest.number}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {L.validity} <span dir="ltr" className="font-mono">{latest.validUntil ?? "—"}</span>
                  </p>
                  <p className="mt-1 text-xs font-medium text-brand" data-testid="active-revision">
                    {t("cf.activeRevision")} <span dir="ltr" className="font-mono">R{latest.revision}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={latest.status} />
                  {expired && latest.status === "published" && <StatusPill status="expired" />}
                  {latest.hasAcceptedPdf&&<button type="button" className="btn btn--primary btn--sm"
                    onClick={()=>void downloadPdf(()=>utils.commercialFlow.offerPdfMine.fetch({offerId:latest.id,accepted:true}),latest.number+"-accepted.pdf")}>{tradeText.accepted} · PDF</button>}
                  {latest.hasPdf && (
                    <button type="button" onClick={() => void downloadOffer(latest)} className="btn btn--ghost btn--sm text-ink">
                      {L.offerPdf}
                    </button>
                  )}
                </div>
              </header>
              {latest.customerMessage && (
                <p className="whitespace-pre-wrap border-b border-hairline px-4 py-3 text-sm text-ink sm:px-5">{latest.customerMessage}</p>
              )}
              <div className="divide-y divide-hairline px-4 sm:px-5">
                {(latest.lines ?? []).map((line) => renderLine({ ...line, currency: latest.currency }))}
              </div>
              <dl className="grid gap-2 border-t border-hairline px-4 py-4 text-sm sm:grid-cols-4 sm:px-5">
                <div><dt className="text-xs text-muted-foreground">{L.subtotal}</dt><dd className="font-mono" dir="ltr">{money(latest.subtotal, latest.currency)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("cf.shipping")}</dt><dd className="font-mono" dir="ltr">{money(latest.shippingAmount, latest.currency)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("cf.tax")}</dt><dd className="font-mono" dir="ltr">{money(latest.taxAmount, latest.currency)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("cf.total")}</dt><dd className="font-mono font-semibold" dir="ltr">{money(latest.total, latest.currency)}</dd></div>
              </dl>
              {activeProforma && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-3 text-sm sm:px-5">
                  <span className="min-w-0">
                    <span className="text-xs text-muted-foreground">{t("cf.proforma")} : </span>
                    <b className="break-all font-mono" dir="ltr">{activeProforma.number}</b>
                    <span className="text-muted-foreground"> · {money(activeProforma.total, activeProforma.currency)}</span>
                  </span>
                  {activeProforma.hasPdf && (
                    <button type="button" onClick={() => void downloadProforma(activeProforma)} className="btn btn--ghost btn--sm text-ink">
                      {t("cf.downloadPdf")}
                    </button>
                  )}
                </div>
              )}
              {!activeProforma && (
                <p className="border-t border-hairline px-4 py-3 text-xs text-muted-foreground sm:px-5">
                  {t("cf.proforma")} : {t("cf.notIssued")}
                </p>
              )}
              {nextAction && (
                <p className="border-t border-hairline bg-brand/5 px-4 py-3 text-sm font-medium text-ink sm:px-5" data-testid="next-action">
                  {nextAction.text}
                </p>
              )}

              {canDecide && (
                <div className="border-t border-hairline px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={pending || !hasRetainedLines} onClick={() => toggleDecision("accept")} className="btn btn--primary btn--sm" aria-expanded={decision === "accept"} aria-controls="dossier-accept-panel">
                      {t("cf.accept")}
                    </button>
                    <button type="button" disabled={pending} onClick={() => toggleDecision("revision")} className="btn btn--ghost btn--sm text-ink" aria-expanded={decision === "revision"} aria-controls="dossier-revision-panel">
                      {t("cf.requestRevision")}
                    </button>
                    <button type="button" disabled={pending} onClick={() => toggleDecision("decline")} className="btn btn--ghost btn--sm text-destructive" aria-expanded={decision === "decline"} aria-controls="dossier-decline-panel">
                      {t("cf.decline")}
                    </button>
                  </div>

                  {decision === "accept" && hasRetainedLines && (
                    <div id="dossier-accept-panel" className="mt-3 rounded-lg border border-hairline bg-paper-2 p-3">
                      <p className="text-sm text-ink">{L.acceptHint}</p>
                      {latest.requestCustomerMark&&<>
                        <p className="my-2 text-xs text-muted-foreground">{tradeText.optional}</p>
                        <SigningImages value={marks?.id===latest.id?marks.images:{}}
                          onChange={images=>setMarks({id:latest.id,images})} onBusy={setReading}/>
                      </>}
                      <button
                        id="dossier-accept-confirm"
                        type="button"
                        disabled={accept.isPending || reading}
                        aria-busy={accept.isPending}
                        onClick={() => decideOnce(latest.id, () => accept.mutate({ offerId: latest.id, ...(latest.requestCustomerMark && marks?.id === latest.id ? { images: marks.images } : {}) }))}
                        className="btn btn--primary btn--sm mt-3"
                      >
                        {accept.isPending ? t("acc.submitting") : t("cf.accept")}
                      </button>
                    </div>
                  )}

                  {decision === "decline" && (
                    <div id="dossier-decline-panel" className="mt-3 rounded-lg border border-hairline bg-paper-2 p-3">
                      <h4 className="text-sm font-semibold text-ink">{L.declineTitle}</h4>
                      <label htmlFor="dossier-decline-reason" className="mt-2 block text-xs text-muted-foreground">{L.declineReason}</label>
                      <textarea
                        id="dossier-decline-reason"
                        className="input mt-1 w-full"
                        rows={2}
                        maxLength={1000}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                      />
                      <button
                        type="button"
                        disabled={decline.isPending}
                        aria-busy={decline.isPending}
                        onClick={() => decideOnce(latest.id, () => decline.mutate({ offerId: latest.id, reason: reason.trim() || null }))}
                        className="btn btn--primary btn--sm mt-2"
                      >
                        {decline.isPending ? t("acc.submitting") : L.confirmDecline}
                      </button>
                    </div>
                  )}

                  {decision === "revision" && (
                    <div id="dossier-revision-panel" className="mt-3 rounded-lg border border-hairline bg-paper-2 p-3">
                      <h4 className="text-sm font-semibold text-ink">{L.revisionTitle}</h4>
                      <label htmlFor="dossier-revision-message" className="mt-2 block text-xs text-muted-foreground">{L.revisionMessage}</label>
                      <textarea
                        id="dossier-revision-message"
                        className="input mt-1 w-full"
                        rows={3}
                        maxLength={2000}
                        placeholder={L.revisionPlaceholder}
                        value={revisionMessage}
                        onChange={(event) => setRevisionMessage(event.target.value)}
                      />
                      <button
                        type="button"
                        disabled={revise.isPending || revisionMessage.trim().length < 2}
                        aria-busy={revise.isPending}
                        onClick={() => decideOnce(latest.id, () => revise.mutate({ offerId: latest.id, message: revisionMessage.trim() }))}
                        className="btn btn--primary btn--sm mt-2"
                      >
                        {revise.isPending ? t("acc.submitting") : L.sendRevision}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {older.length > 0 && (
            <section className="rounded-xl border border-hairline bg-white p-4 sm:p-5">
              <h3 className="font-display text-base font-semibold text-ink">{L.previousOffers}</h3>
              <ul className="mt-3 space-y-2">
                {older.map((offer) => (
                  <li key={offer.id} className="rounded-lg border border-hairline p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0">
                        <b className="break-all font-mono" dir="ltr">{offer.number}</b>
                        <span className="text-muted-foreground"> · {t("cf.revision")} R{offer.revision} · {money(offer.total, offer.currency)}</span>
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusPill status={offer.status} />
                        {offer.hasAcceptedPdf&&<button className="btn btn--primary btn--sm" type="button"
                          onClick={()=>void downloadPdf(()=>utils.commercialFlow.offerPdfMine.fetch({offerId:offer.id,accepted:true}),offer.number+"-accepted.pdf")}>{tradeText.accepted} · PDF</button>}
                        {offer.hasPdf && (
                          <button type="button" onClick={() => void downloadOffer(offer)} className="btn btn--ghost btn--sm text-ink">
                            {t("cf.downloadPdf")}
                          </button>
                        )}
                      </span>
                    </div>
                    {offer.validUntil && <p className="mt-1 text-xs text-muted-foreground">{L.validity} <span dir="ltr" className="font-mono">{offer.validUntil}</span></p>}
                    {/* Une offre remplacée reste consultable, jamais décidable :
                        aucune action d'acceptation n'est proposée sur une ancienne révision. */}
                    {offer.status === "superseded" && latest && (
                      <p className="mt-1 text-xs text-muted-foreground" data-testid="superseded-note">
                        {t("cf.staleRevision").replace("{revision}", String(latest.revision))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {order && (
            <>
              <section className="rounded-xl border border-hairline bg-white p-4 sm:p-5">
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="eyebrow">{t("cf.order")}</p>
                    <h3 className="mt-1 break-all font-mono text-sm font-semibold text-ink" dir="ltr">{order.reference}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold" dir="ltr">{money(order.total, order.currency)}</span>
                    <StatusPill status={order.status} />
                  </div>
                </header>

                <ul className="mt-4 space-y-4" aria-label={t("cf.lines")}>
                  {order.lines.map((line) => {
                    const steps = lineSteps(line.fulfillmentPath);
                    const currentIndex = steps.indexOf(line.status);
                    const changes = order.dateChanges.filter((change) => change.lineId === line.id);
                    const overdue = isLineOverdue(line, order.status === "cancelled", today);
                    const found = product(line.productCode);
                    const name = productName(line.productCode, line.productName);
                    return (
                      <li key={line.id} className="rounded-lg border border-hairline p-3">
                        <div className="flex flex-wrap items-start gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2">
                            <ProductVisual src={found?.imageKey ?? undefined} alt={name} category={found?.category ?? "mecanique"} code={line.productCode} photoPendingLabel={t("cat.photoPending")} />
                          </div>
                          <button type="button" onClick={() => setProductCode(line.productCode)} aria-haspopup="dialog" className="group min-w-0 flex-1 rounded-md text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                            <span className="block text-sm font-medium text-ink group-hover:text-brand">{name}</span>
                            <span className="mt-0.5 block font-mono text-[0.625rem] text-muted-foreground" dir="ltr">{line.productCode} · {L.qty} {line.quantity}</span>
                          </button>
                          <StatusPill status={line.status} label={t(lineStatusKey(line.status))} />
                        </div>

                        <div className="mt-3">
                          <p className="text-xs font-medium text-muted-foreground">{t("cf.lineStatus")} · {L.progress}</p>
                          <ol className="mt-2 flex flex-wrap items-center gap-1.5">
                            {steps.map((step, index) => {
                              const done = currentIndex >= index || line.status === "backorder" && index === 0;
                              return (
                                <li key={step} className="flex items-center gap-1.5">
                                  <span className={cn(
                                    "rounded-md border px-2 py-1 text-[0.6875rem] leading-tight",
                                    index === currentIndex ? "border-brand bg-brand/10 font-semibold text-brand"
                                      : done ? "border-brand/30 bg-brand/5 text-ink" : "border-hairline text-muted-foreground",
                                  )}>
                                    {t(lineStatusKey(step))}
                                  </span>
                                  {index < steps.length - 1 && <span aria-hidden="true" className={cn("h-px w-3", done ? "bg-brand/50" : "bg-hairline")} />}
                                </li>
                              );
                            })}
                          </ol>
                        </div>

                        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-4">
                          <div><dt className="text-muted-foreground">{t("cf.acceptedQty")}</dt><dd className="font-mono">{line.quantity}</dd></div>
                          <div><dt className="text-muted-foreground">{t("cf.shipped")}</dt><dd className="font-mono">{line.shippedQuantity}/{line.quantity}</dd></div>
                          <div><dt className="text-muted-foreground">{t("cf.delivered")}</dt><dd className="font-mono">{line.deliveredQuantity}/{line.quantity}</dd></div>
                          {order.status !== "cancelled" && <>
                            <div><dt className="text-muted-foreground">{t("st.in_transit")}</dt><dd className="font-mono">{Math.max(0, line.shippedQuantity - line.deliveredQuantity)}</dd></div>
                            <div><dt className="text-muted-foreground">{t("cf.awaitingDelivery")}</dt><dd className="font-mono">{Math.max(0,line.quantity-line.deliveredQuantity)}</dd></div>
                          </>}
                          <div>
                            <dt className="text-muted-foreground">{t("cf.targetDate")}</dt>
                            <dd className="font-mono" dir="ltr">
                              {line.targetDate ?? "—"}
                              {overdue && <span className="ms-1 font-sans font-semibold text-destructive">· {t("cf.overdue")}</span>}
                            </dd>
                          </div>
                          <div><dt className="text-muted-foreground">{L.actualDate}</dt><dd className="font-mono" dir="ltr">{line.actualDate ?? "—"}</dd></div>
                        </dl>

                        <div className="mt-3 border-t border-hairline pt-2">
                          <p className="text-xs font-medium text-muted-foreground">{L.dateHistory}</p>
                          {changes.length === 0
                            ? <p className="mt-1 text-xs text-muted-foreground">{L.noDateHistory}</p>
                            : (
                              <ul className="mt-1 space-y-1.5">
                                {changes.map((change) => (
                                  <li key={change.id} className="rounded-md bg-paper-2 px-2.5 py-2 text-xs">
                                    <span className="font-mono" dir="ltr">{change.previousDate ?? "—"} → {change.newDate}</span>
                                    {change.customerMessage && <span className="mt-1 block whitespace-pre-wrap text-ink">{change.customerMessage}</span>}
                                    <time className="mt-1 block text-muted-foreground" dateTime={new Date(change.createdAt).toISOString()}>{dateTimeText(change.createdAt)}</time>
                                  </li>
                                ))}
                              </ul>
                            )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="rounded-xl border border-hairline bg-white p-4 sm:p-5">
                <h3 className="font-display text-base font-semibold text-ink">{t("cf.shipment")}</h3>
                {order.shipments.length === 0 && <p className="mt-2 text-sm text-muted-foreground">{L.noShipments}</p>}
                <ul className="mt-3 space-y-3">
                  {order.shipments.map((shipment) => {
                    const proof = safeProofReference(shipment.proofReference);
                    return (
                      <li key={shipment.id} className="rounded-lg border border-hairline p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="text-sm">
                            <p className="break-words"><span className="text-muted-foreground">{t("cf.carrier")} : </span>{shipment.carrier || "—"}</p>
                            <p className="mt-1"><span className="text-muted-foreground">{t("cf.tracking")} : </span><span className="break-all font-mono" dir="ltr">{shipment.trackingNumber || "—"}</span></p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {dateText(shipment.shippedAt ?? shipment.createdAt)}
                              {shipment.deliveredAt ? ` · ${t("cf.delivered")} ${dateText(shipment.deliveredAt)}` : ""}
                            </p>
                          </div>
                          <StatusPill status={shipment.status} />
                        </div>
                        {shipment.hasPackingList&&<button type="button" className="btn btn--ghost btn--sm my-2"
                          onClick={()=>void downloadPdf(()=>utils.commercialFlow.packingListPdfMine.fetch({shipmentId:shipment.id}),"packing-list.pdf")}>
                          {tradeText.packing} · PDF
                        </button>}
                        {shipment.status in L.shipmentStatus && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t("cf.shipment")} : {L.shipmentStatus[shipment.status as keyof typeof L.shipmentStatus]}
                          </p>
                        )}
                        {shipment.proofReference && (
                          <p className="mt-2 text-xs">
                            <span className="text-muted-foreground">{L.proof} : </span>
                            {proof
                              ? <a href={proof} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">{shipment.proofReference}</a>
                              : <span className="break-all">{shipment.proofReference}</span>}
                          </p>
                        )}
                        {(shipment.lines ?? []).length > 0 && (
                          <div className="mt-2 border-t border-hairline pt-2">
                            <p className="text-xs font-medium text-muted-foreground">{L.shipmentContents}</p>
                            <ul className="mt-1 space-y-0.5 text-xs">
                              {(shipment.lines ?? []).map((line) => (
                                <li key={`${shipment.id}:${line.orderLineId}`} className="flex flex-wrap justify-between gap-2">
                                  <span><b className="font-mono" dir="ltr">{line.productCode}</b> · {productName(line.productCode, line.productName)}</span>
                                  <span className="font-mono">× {line.quantity}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {order.proformas.length > 0 && (
                  <div className="mt-4 border-t border-hairline pt-4">
                    <h4 className="font-display text-sm font-semibold text-ink">{L.proformas}</h4>
                    <ul className="mt-2 space-y-2">
                      {order.proformas.map((proforma) => (
                        <li key={proforma.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline p-3 text-sm">
                          <span>
                            <b className="font-mono" dir="ltr">{proforma.number}</b>
                            <span className="text-muted-foreground"> · {money(proforma.total, proforma.currency)}</span>
                            {proforma.validUntil && <span className="block text-xs text-muted-foreground">{L.validity} <span dir="ltr" className="font-mono">{proforma.validUntil}</span></span>}
                          </span>
                          {proforma.hasPdf && (
                            <button type="button" onClick={() => void downloadProforma(proforma)} className="btn btn--ghost btn--sm text-ink">
                              {t("cf.downloadPdf")}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-hairline bg-white p-4 sm:p-5">
                <h3 className="font-display text-base font-semibold text-ink">{L.timeline}</h3>
                {order.events.length === 0 && <p className="mt-2 text-sm text-muted-foreground">{L.noEvents}</p>}
                <ol className="mt-3 space-y-2">
                  {order.events.map((event) => {
                    const line = order.lines.find((candidate) => candidate.id === event.lineId);
                    const label = event.type === "line_status"
                      ? `${line?.productCode ?? ""} · ${t(lineStatusKey(event.status ?? ""))}`
                      : event.type === "order_status"
                        ? t(ORDER_STATUS_KEYS[event.status ?? ""] ?? "cf.order")
                        : event.type === "date_change"
                          ? L.dateChange
                          : event.type === "shipment"
                            ? `${t("cf.shipment")} · ${L.shipmentStatus[event.status as keyof typeof L.shipmentStatus] ?? event.status ?? ""}`
                            : event.type === "proforma" ? t("cf.proforma") : t("cf.order");
                    return (
                      <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-2 rounded-md bg-paper-2 px-3 py-2 text-xs">
                        <span className="text-ink">{label}</span>
                        <time className="text-muted-foreground" dateTime={new Date(event.createdAt).toISOString()}>{dateTimeText(event.createdAt)}</time>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </>
          )}
        </div>
      )}

      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AccountShell>
  );
}
