import { and, eq, inArray } from "drizzle-orm";
import { clientNotificationReads } from "../../drizzle/schema";
import { db } from "../_core/db";
import { listDossiersForEmail } from "./commercial-flow";

export type ClientNotificationKind =
  | "announcement" | "offer" | "offer_accepted" | "offer_declined"
  | "line_status" | "order_status" | "shipment" | "date_change" | "proforma";

export type ClientInboxRow = {
  id: string;
  kind: ClientNotificationKind;
  title: string;
  body: string;
  createdAt: Date;
  openedAt: Date | null;
  productCode: string | null;
  dossierId: string | null;
  dossierReference: string | null;
  offerId: string | null;
  offerNumber: string | null;
  offerRevision: number | null;
  proformaId: string | null;
  itemCode: string | null;
  newDate: string | null;
  status: string | null;
};

const PREFIX = "dossier-";

/** Clés de lecture des notifications commerciales (préfixe réservé). */
export function isCommercialNotificationKey(key: string) {
  return key.startsWith(PREFIX);
}

type NotificationLocale = "tr" | "fr" | "en" | "ar" | "ru" | "uk";
const LOCALES: NotificationLocale[] = ["tr", "fr", "en", "ar", "ru", "uk"];

function localeOf(value: string | null | undefined): NotificationLocale {
  const base = (value ?? "").trim().toLowerCase().split(/[-_]/)[0];
  return (LOCALES as string[]).includes(base) ? (base as NotificationLocale) : "en";
}

const copy = {
  fr: {
    offerTitle: "Nouvelle offre R{revision}",
    offerBody: "L’offre {number} du dossier {ref} est disponible. {validity}",
    acceptedTitle: "Offre acceptée",
    acceptedBody: "Votre acceptation de l’offre {number} ({ref}) est enregistrée. La commande démarre son exécution.",
    declinedTitle: "Offre refusée",
    declinedBody: "Vous avez refusé l’offre {number} ({ref}). Vous pouvez demander une nouvelle offre.",
    lineTitle: "Mise à jour de {item}",
    lineBody: "{item} : {status}.",
    orderTitle: "Mise à jour de la commande",
    orderBody: "Commande {orderRef} : {status}.",
    shipmentTitle: "Expédition mise à jour",
    shipmentBody: "Colis {tracking} : {status}.",
    dateTitle: "Nouvelle date prévue",
    dateBody: "{item} : nouvelle date {date}. {message}",
    proformaTitle: "Proforma disponible",
    proformaBody: "La proforma {number} ({total} {currency}) est disponible dans votre dossier.",
    until: "Valable jusqu’au {date}.",
    steps: {
      pending: "en attente", allocated: "stock alloué", in_production: "en fabrication",
      qc: "contrôle qualité", ready: "prêt", shipped: "expédié", delivered: "livré",
      backorder: "reliquat en attente", confirmed: "confirmée", in_progress: "en cours",
      partially_shipped: "partiellement expédiée", cancelled: "annulée",
      prepared: "préparé", in_transit: "en transit", exception: "incident de transport",
    },
  },
  en: {
    offerTitle: "New offer R{revision}",
    offerBody: "Offer {number} for dossier {ref} is available. {validity}",
    acceptedTitle: "Offer accepted",
    acceptedBody: "Your acceptance of offer {number} ({ref}) is recorded. The order has started its execution.",
    declinedTitle: "Offer declined",
    declinedBody: "You declined offer {number} ({ref}). You can request a new offer.",
    lineTitle: "Update for {item}",
    lineBody: "{item}: {status}.",
    orderTitle: "Order update",
    orderBody: "Order {orderRef}: {status}.",
    shipmentTitle: "Shipment update",
    shipmentBody: "Shipment {tracking}: {status}.",
    dateTitle: "New expected date",
    dateBody: "{item}: new date {date}. {message}",
    proformaTitle: "Proforma available",
    proformaBody: "Proforma {number} ({total} {currency}) is available in your dossier.",
    until: "Valid until {date}.",
    steps: {
      pending: "pending", allocated: "stock allocated", in_production: "in production",
      qc: "quality control", ready: "ready", shipped: "shipped", delivered: "delivered",
      backorder: "backorder", confirmed: "confirmed", in_progress: "in progress",
      partially_shipped: "partially shipped", cancelled: "cancelled",
      prepared: "prepared", in_transit: "in transit", exception: "transport exception",
    },
  },
  tr: {
    offerTitle: "Yeni teklif R{revision}",
    offerBody: "{ref} dosyasının {number} numaralı teklifi hazır. {validity}",
    acceptedTitle: "Teklif kabul edildi",
    acceptedBody: "{number} numaralı teklifi ({ref}) kabul ettiğiniz kaydedildi. Siparişin uygulaması başladı.",
    declinedTitle: "Teklif reddedildi",
    declinedBody: "{number} numaralı teklifi ({ref}) reddettiniz. Yeni bir teklif isteyebilirsiniz.",
    lineTitle: "{item} güncellendi",
    lineBody: "{item}: {status}.",
    orderTitle: "Sipariş güncellendi",
    orderBody: "Sipariş {orderRef}: {status}.",
    shipmentTitle: "Sevkiyat güncellendi",
    shipmentBody: "Koli {tracking}: {status}.",
    dateTitle: "Yeni planlanan tarih",
    dateBody: "{item}: yeni tarih {date}. {message}",
    proformaTitle: "Proforma hazır",
    proformaBody: "{number} numaralı proforma ({total} {currency}) dosyanızda hazır.",
    until: "{date} tarihine kadar geçerli.",
    steps: {
      pending: "bekliyor", allocated: "stok ayrıldı", in_production: "üretimde",
      qc: "kalite kontrol", ready: "hazır", shipped: "sevk edildi", delivered: "teslim edildi",
      backorder: "bekleyen reliquat", confirmed: "onaylandı", in_progress: "devam ediyor",
      partially_shipped: "kısmen sevk edildi", cancelled: "iptal edildi",
      prepared: "hazırlandı", in_transit: "yolda", exception: "taşıma sorunu",
    },
  },
  ar: {
    offerTitle: "عرض جديد R{revision}",
    offerBody: "العرض {number} للملف {ref} متاح. {validity}",
    acceptedTitle: "تم قبول العرض",
    acceptedBody: "تم تسجيل قبولك للعرض {number} ({ref}). بدأ تنفيذ الطلب.",
    declinedTitle: "تم رفض العرض",
    declinedBody: "لقد رفضت العرض {number} ({ref}). يمكنك طلب عرض جديد.",
    lineTitle: "تحديث {item}",
    lineBody: "{item}: {status}.",
    orderTitle: "تحديث الطلب",
    orderBody: "الطلب {orderRef}: {status}.",
    shipmentTitle: "تحديث الشحنة",
    shipmentBody: "الشحنة {tracking}: {status}.",
    dateTitle: "موعد متوقع جديد",
    dateBody: "{item}: الموعد الجديد {date}. {message}",
    proformaTitle: "الفاتورة المبدئية متاحة",
    proformaBody: "الفاتورة المبدئية {number} ({total} {currency}) متاحة في ملفك.",
    until: "صالحة حتى {date}.",
    steps: {
      pending: "قيد الانتظار", allocated: "تم تخصيص المخزون", in_production: "قيد التصنيع",
      qc: "مراقبة الجودة", ready: "جاهز", shipped: "تم الشحن", delivered: "تم التسليم",
      backorder: "كمية متبقية قيد الانتظار", confirmed: "مؤكد", in_progress: "قيد التنفيذ",
      partially_shipped: "مشحون جزئيًا", cancelled: "ملغى",
      prepared: "تم التحضير", in_transit: "قيد النقل", exception: "مشكلة في النقل",
    },
  },
  ru: {
    offerTitle: "Новое предложение R{revision}",
    offerBody: "Предложение {number} по делу {ref} доступно. {validity}",
    acceptedTitle: "Предложение принято",
    acceptedBody: "Ваше принятие предложения {number} ({ref}) зарегистрировано. Заказ передан в исполнение.",
    declinedTitle: "Предложение отклонено",
    declinedBody: "Вы отклонили предложение {number} ({ref}). Вы можете запросить новое предложение.",
    lineTitle: "Обновление позиции {item}",
    lineBody: "{item}: {status}.",
    orderTitle: "Обновление заказа",
    orderBody: "Заказ {orderRef}: {status}.",
    shipmentTitle: "Обновление отправления",
    shipmentBody: "Отправление {tracking}: {status}.",
    dateTitle: "Новая ожидаемая дата",
    dateBody: "{item}: новая дата {date}. {message}",
    proformaTitle: "Проформа доступна",
    proformaBody: "Проформа {number} ({total} {currency}) доступна в вашем деле.",
    until: "Действительно до {date}.",
    steps: {
      pending: "ожидает", allocated: "склад выделен", in_production: "в производстве",
      qc: "контроль качества", ready: "готово", shipped: "отгружено", delivered: "доставлено",
      backorder: "ожидаемый остаток", confirmed: "подтверждён", in_progress: "в работе",
      partially_shipped: "частично отгружен", cancelled: "отменён",
      prepared: "подготовлено", in_transit: "в пути", exception: "проблема транспортировки",
    },
  },
  uk: {
    offerTitle: "Нова пропозиція R{revision}",
    offerBody: "Пропозиція {number} за справою {ref} доступна. {validity}",
    acceptedTitle: "Пропозицію прийнято",
    acceptedBody: "Ваше прийняття пропозиції {number} ({ref}) зареєстровано. Замовлення передано у виконання.",
    declinedTitle: "Пропозицію відхилено",
    declinedBody: "Ви відхилили пропозицію {number} ({ref}). Можете запросити нову пропозицію.",
    lineTitle: "Оновлення позиції {item}",
    lineBody: "{item}: {status}.",
    orderTitle: "Оновлення замовлення",
    orderBody: "Замовлення {orderRef}: {status}.",
    shipmentTitle: "Оновлення відправлення",
    shipmentBody: "Відправлення {tracking}: {status}.",
    dateTitle: "Нова очікувана дата",
    dateBody: "{item}: нова дата {date}. {message}",
    proformaTitle: "Проформа доступна",
    proformaBody: "Проформа {number} ({total} {currency}) доступна у вашій справі.",
    until: "Дійсна до {date}.",
    steps: {
      pending: "очікує", allocated: "склад виділено", in_production: "у виробництві",
      qc: "контроль якості", ready: "готово", shipped: "відправлено", delivered: "доставлено",
      backorder: "очікуваний залишок", confirmed: "підтверджено", in_progress: "у роботі",
      partially_shipped: "частково відправлено", cancelled: "скасовано",
      prepared: "підготовлено", in_transit: "у дорозі", exception: "проблема транспортування",
    },
  },
} as const;

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "").replace(/\s+/g, " ").trim();
}

const empty = {
  productCode: null, dossierId: null, dossierReference: null, offerId: null,
  offerNumber: null, offerRevision: null, proformaId: null, itemCode: null,
  newDate: null, status: null,
};

function stepLabel(locale: NotificationLocale, status: string | null) {
  if (!status) return "";
  const steps = copy[locale].steps as Record<string, string>;
  return steps[status] ?? steps.partially_shipped ?? status;
}

type NotificationDraft = Omit<ClientInboxRow, "openedAt">;

/** Construit le fil unifié des notifications commerciales du compte, localisées. */
export async function buildCommercialNotifications(input: { userId: string; email?: string | null }): Promise<ClientInboxRow[]> {
  if (!input.email) return [];
  const dossiers = await listDossiersForEmail(input.email);
  if (!dossiers.length) return [];
  const drafts: NotificationDraft[] = [];

  for (const dossier of dossiers) {
    const locale = localeOf(dossier.locale);
    const c = copy[locale];
    const base = {
      ...empty,
      dossierId: dossier.id,
      dossierReference: dossier.reference,
    };
    const lineName = (lineId: string | null) => {
      const line = dossier.order?.lines.find((candidate) => candidate.id === lineId);
      return line ? line.productCode : dossier.reference;
    };

    for (const offer of dossier.offers ?? []) {
      if (offer.status === "draft" && !offer.sentAt) continue;
      const at = offer.sentAt ?? offer.acceptedAt ?? offer.declinedAt ?? dossier.createdAt;
      drafts.push({
        ...base,
        id: `dossier-offer:${offer.id}`,
        kind: "offer",
        title: fill(c.offerTitle, { revision: String(offer.revision) }),
        body: fill(c.offerBody, {
          number: offer.number, ref: dossier.reference,
          validity: offer.validUntil ? fill(c.until, { date: offer.validUntil }) : "",
        }),
        createdAt: new Date(at),
        offerId: offer.id, offerNumber: offer.number, offerRevision: offer.revision,
        status: offer.status,
      });
      if (offer.acceptedAt) {
        drafts.push({
          ...base,
          id: `dossier-offer-accepted:${offer.id}`,
          kind: "offer_accepted",
          title: c.acceptedTitle,
          body: fill(c.acceptedBody, { number: offer.number, ref: dossier.reference }),
          createdAt: new Date(offer.acceptedAt),
          offerId: offer.id, offerNumber: offer.number, offerRevision: offer.revision,
          status: "accepted",
        });
      }
      if (offer.declinedAt) {
        drafts.push({
          ...base,
          id: `dossier-offer-declined:${offer.id}`,
          kind: "offer_declined",
          title: c.declinedTitle,
          body: fill(c.declinedBody, { number: offer.number, ref: dossier.reference }),
          createdAt: new Date(offer.declinedAt),
          offerId: offer.id, offerNumber: offer.number, offerRevision: offer.revision,
          status: "declined",
        });
      }
    }

    const order = dossier.order;
    if (!order) continue;
    for (const shipment of order.shipments) {
      const at = shipment.shippedAt ?? shipment.createdAt ?? order.createdAt;
      drafts.push({
        ...base,
        id: `dossier-shipment:${shipment.id}`,
        kind: "shipment",
        title: c.shipmentTitle,
        body: fill(c.shipmentBody, {
          tracking: shipment.trackingNumber || shipment.carrier || order.reference,
          status: stepLabel(locale, shipment.status),
        }),
        createdAt: new Date(at),
        status: shipment.status,
      });
    }
    for (const change of order.dateChanges) {
      const item = lineName(change.lineId);
      drafts.push({
        ...base,
        id: `dossier-date:${change.id}`,
        kind: "date_change",
        title: c.dateTitle,
        body: fill(c.dateBody, {
          item, date: change.newDate ?? "—", message: change.customerMessage ?? "",
        }),
        createdAt: new Date(change.createdAt),
        itemCode: item === dossier.reference ? null : item,
        newDate: change.newDate ?? null,
        status: "date_change",
      });
    }
    for (const proforma of order.proformas) {
      drafts.push({
        ...base,
        id: `dossier-proforma:${proforma.id}`,
        kind: "proforma",
        title: c.proformaTitle,
        body: fill(c.proformaBody, {
          number: proforma.number, total: proforma.total, currency: proforma.currency,
        }),
        createdAt: new Date(proforma.issuedAt),
        proformaId: proforma.id, status: "issued",
      });
    }
    for (const event of order.events) {
      if (event.type === "line_status") {
        const item = lineName(event.lineId);
        drafts.push({
          ...base,
          id: `dossier-event:${event.id}`,
          kind: "line_status",
          title: fill(c.lineTitle, { item }),
          body: fill(c.lineBody, { item, status: stepLabel(locale, event.status) }),
          createdAt: new Date(event.createdAt),
          itemCode: item === dossier.reference ? null : item,
          status: event.status,
        });
      } else if (event.type === "order_status" && event.status !== "confirmed") {
        drafts.push({
          ...base,
          id: `dossier-event:${event.id}`,
          kind: "order_status",
          title: c.orderTitle,
          body: fill(c.orderBody, { orderRef: order.reference, status: stepLabel(locale, event.status) }),
          createdAt: new Date(event.createdAt),
          status: event.status,
        });
      }
    }
  }

  if (!drafts.length) return [];
  drafts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const top = drafts.slice(0, 80);
  const keys = top.map((row) => row.id);
  const reads = await db.select({
    notificationKey: clientNotificationReads.notificationKey,
    readAt: clientNotificationReads.readAt,
  }).from(clientNotificationReads)
    .where(and(eq(clientNotificationReads.userId, input.userId), inArray(clientNotificationReads.notificationKey, keys)));
  const readAt = new Map(reads.map((row) => [row.notificationKey, row.readAt]));
  return top.map((row) => ({ ...row, openedAt: readAt.get(row.id) ?? null }));
}
