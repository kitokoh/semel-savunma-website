// ── Parcours commercial B2B unifié (#158/#159/#160/#162) ─────────────────────
// Source de vérité additive : un dossier multi-lignes porte les offres
// versionnées (immuables une fois publiées), l'acceptation horodatée de la
// version exacte, la commande unique (idempotente) et l'exécution par ligne
// (stock, fabrication, expédition, reliquat).
//
// Règles absolues :
//  - une demande de prix n'est jamais un achat ;
//  - l'acceptation d'une offre ne crée qu'UNE commande, jamais un doublon ;
//  - une offre publiée n'est jamais modifiée : toute correction crée une
//    révision, et une ancienne révision ne peut plus être acceptée ;
//  - les prix internes (coût, note interne) ne sortent jamais vers le client ;
//  - un envoi n'est « envoyé » que si le transport SMTP le confirme.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isPastDocumentValidity, turkeyToday } from "./document-validity";
import type { MarkChoices, SigningImages } from "@shared/documentCopy";
import { documentProfile,normalizeMarks } from "./trade-profile";
import { acceptedCopy } from "./invoice-pdf";
import { and, asc, desc, eq, getTableColumns, gte, inArray, ne, sql } from "drizzle-orm";
import {
  commercialAfterSales,
  commercialDateChanges,
  commercialProformas,
  commercialPackingLists,
  commercialShipmentLines,
  commercialDossierLines,
  commercialDossiers,
  commercialNotifications,
  commercialOfferLines,
  commercialOffers,
  commercialOrderEvents,
  commercialOrderLines,
  commercialOrders,
  commercialShipments,
  products,
  type CommercialFulfillmentPath,
} from "../../drizzle/schema";
import { atomic, db, isUniqueViolation } from "../_core/db";
import { env } from "../_core/env";
import { buildInvoicePdf, invoiceFilename } from "./invoice-pdf";
import { dispatchDocument } from "./document-mail";
import { buildPackingListPdf, packingListFilename } from "./packing-list";
import { localReady, submitLocal } from "./vds-mail";
import { writeAudit, findUserIdByEmail } from "../db";
import { readStoredSettings } from "../cms";
import { sendPushToAdmins, sendPushToUser, orderStepPushContent } from "./fcm";
import { priceCents, pricingError } from "./commercial-pricing";
export { priceCents, pricingError } from "./commercial-pricing";

export type CommercialLocale = "tr" | "fr" | "en" | "ar" | "ru" | "uk";
const LOCALES: CommercialLocale[] = ["tr", "fr", "en", "ar", "ru", "uk"];

export type OfferLineInput = {
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: string;
  fulfillmentPath?: CommercialFulfillmentPath;
  promisedQuantity?: number | null;
  targetDate?: string | null;
};

export type DossierLineInput = {
  productCode: string;
  productName: string;
  quantity: number;
  internalUnitCost?: string | null;
  fulfillmentPath?: CommercialFulfillmentPath;
  promisedQuantity?: number | null;
  targetDate?: string | null;
};

export type DossierInput = {
  customerName: string;
  customerEmail: string;
  customerCompany?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  customerCountry?: string | null;
  customerTaxId?: string | null;
  customerTaxOffice?: string | null;
  locale?: string;
  currency?: string;
  customerMessage?: string | null;
  internalNote?: string | null;
  lines: DossierLineInput[];
  legacyQuoteRequestId?: string | null;
  legacyCustomerOrderId?: string | null;
  legacyOrderId?: string | null;
  actorId?: string | null;
  actorEmail?: string | null;
};

// ── Utilitaires montants (centimes entiers, jamais de flottant) ──────────────


export function formatCents(cents: bigint): string {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export function lineTotalCents(unitPrice: string, quantity: number): bigint {
  return priceCents(unitPrice) * BigInt(Math.max(1, Math.trunc(quantity)));
}

export function offerTotals(lines: Array<{ unitPrice: string; quantity: number }>, shipping?: string | null, tax?: string | null) {
  const subtotal = lines.reduce((sum, line) => sum + lineTotalCents(line.unitPrice, line.quantity), 0n);
  const shippingCents = shipping ? priceCents(shipping) : 0n;
  const taxCents = tax ? priceCents(tax) : 0n;
  return {
    subtotal: formatCents(subtotal),
    total: formatCents(subtotal + shippingCents + taxCents),
  };
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newToken() {
  return randomBytes(32).toString("hex");
}

function normalizeLocale(locale: string | null | undefined): CommercialLocale {
  const value = (locale ?? "").trim().toLowerCase();
  return (LOCALES as string[]).includes(value) ? (value as CommercialLocale) : "fr";
}

function siteUrl() {
  return env.config("SITE_URL", "https://semelsavunma.com").replace(/\/$/, "");
}

function dossierReference() {
  const year = new Date().getUTCFullYear();
  return `DOS-${year}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

function orderReference() {
  const year = new Date().getUTCFullYear();
  return `CMD-${year}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

function offerNumber(reference: string, revision: number) {
  return `OFF-${reference.replace(/^DOS-/, "")}-R${revision}`;
}

// ── Textes client (6 langues) ────────────────────────────────────────────────

const copy = {
  fr: {
    offer: "Votre offre", offerIntro: "Voici notre offre pour votre demande. Vous pouvez l’accepter en ligne.",
    accept: "Accepter l’offre", decline: "Refuser", requestRevision: "Demander une révision",
    acceptedSubject: "Offre acceptée", acceptedTitle: "Offre acceptée",
    acceptedNext: "Votre commande est enregistrée. Vous serez informé de sa préparation et de son expédition.",
    declinedSubject: "Offre refusée", declinedTitle: "Offre refusée",
    revisionSubject: "Révision demandée", revisionTitle: "Révision demandée",
    reference: "Référence", customer: "Client", code: "Réf.", product: "Produit", quantity: "Qté",
    unitPrice: "Prix unitaire", lineTotal: "Sous-total", total: "Total", validUntil: "Valable jusqu’au",
    attachment: "Le document PDF est joint à cet e-mail.", revision: "Révision",
    shipping: "Transport", tax: "Taxes", dateChanged: "Nouvelle date prévue",
    shipped: "Expédition", tracking: "N° de suivi", carrier: "Transporteur",
  },
  en: {
    offer: "Your quotation", offerIntro: "Here is our quotation for your request. You can accept it online.",
    accept: "Accept quotation", decline: "Decline", requestRevision: "Request a revision",
    acceptedSubject: "Quotation accepted", acceptedTitle: "Quotation accepted",
    acceptedNext: "Your order is recorded. You will be informed of its preparation and shipment.",
    declinedSubject: "Quotation declined", declinedTitle: "Quotation declined",
    revisionSubject: "Revision requested", revisionTitle: "Revision requested",
    reference: "Reference", customer: "Customer", code: "Part no.", product: "Product", quantity: "Qty",
    unitPrice: "Unit price", lineTotal: "Line total", total: "Total", validUntil: "Valid until",
    attachment: "The PDF document is attached to this email.", revision: "Revision",
    shipping: "Shipping", tax: "Taxes", dateChanged: "New expected date",
    shipped: "Shipment", tracking: "Tracking number", carrier: "Carrier",
  },
  tr: {
    offer: "Teklifiniz", offerIntro: "Talebiniz için teklifimizi inceleyip çevrim içi kabul edebilirsiniz.",
    accept: "Teklifi kabul et", decline: "Reddet", requestRevision: "Revizyon iste",
    acceptedSubject: "Teklif kabul edildi", acceptedTitle: "Teklif kabul edildi",
    acceptedNext: "Siparişiniz kaydedildi. Hazırlık ve sevkiyat hakkında bilgilendirileceksiniz.",
    declinedSubject: "Teklif reddedildi", declinedTitle: "Teklif reddedildi",
    revisionSubject: "Revizyon istendi", revisionTitle: "Revizyon istendi",
    reference: "Referans", customer: "Müşteri", code: "Parça no.", product: "Ürün", quantity: "Miktar",
    unitPrice: "Birim fiyat", lineTotal: "Satır toplamı", total: "Toplam", validUntil: "Geçerlilik tarihi",
    attachment: "PDF belge bu e-postaya eklenmiştir.", revision: "Revizyon",
    shipping: "Nakliye", tax: "Vergiler", dateChanged: "Yeni tahmini tarih",
    shipped: "Sevkiyat", tracking: "Takip numarası", carrier: "Taşıyıcı",
  },
  ar: {
    offer: "عرض السعر الخاص بكم", offerIntro: "نرفق عرض السعر لطلبكم. يمكنكم قبوله عبر الإنترنت.",
    accept: "قبول العرض", decline: "رفض", requestRevision: "طلب مراجعة",
    acceptedSubject: "تم قبول عرض السعر", acceptedTitle: "تم قبول عرض السعر",
    acceptedNext: "تم تسجيل طلبكم. سيتم إبلاغكم بتحضيره وشحنه.",
    declinedSubject: "تم رفض عرض السعر", declinedTitle: "تم رفض عرض السعر",
    revisionSubject: "طُلب تعديل", revisionTitle: "طُلب تعديل",
    reference: "المرجع", customer: "العميل", code: "رقم القطعة", product: "المنتج", quantity: "الكمية",
    unitPrice: "سعر الوحدة", lineTotal: "إجمالي البند", total: "الإجمالي", validUntil: "صالحة حتى",
    attachment: "مستند PDF مرفق بهذه الرسالة.", revision: "المراجعة",
    shipping: "الشحن", tax: "الضرائب", dateChanged: "التاريخ المتوقع الجديد",
    shipped: "الشحنة", tracking: "رقم التتبع", carrier: "الناقل",
  },
  ru: {
    offer: "Ваше предложение", offerIntro: "Направляем предложение по вашему запросу. Его можно принять онлайн.",
    accept: "Принять предложение", decline: "Отклонить", requestRevision: "Запросить пересмотр",
    acceptedSubject: "Предложение принято", acceptedTitle: "Предложение принято",
    acceptedNext: "Ваш заказ зарегистрирован. Мы сообщим о его подготовке и отгрузке.",
    declinedSubject: "Предложение отклонено", declinedTitle: "Предложение отклонено",
    revisionSubject: "Запрошен пересмотр", revisionTitle: "Запрошен пересмотр",
    reference: "Номер", customer: "Клиент", code: "Код детали", product: "Товар", quantity: "Кол-во",
    unitPrice: "Цена за единицу", lineTotal: "Итого по позиции", total: "Итого", validUntil: "Действует до",
    attachment: "Документ PDF приложен к этому письму.", revision: "Ревизия",
    shipping: "Доставка", tax: "Налоги", dateChanged: "Новая ожидаемая дата",
    shipped: "Отгрузка", tracking: "Номер отслеживания", carrier: "Перевозчик",
  },
  uk: {
    offer: "Ваша пропозиція", offerIntro: "Надсилаємо пропозицію за вашим запитом. Її можна прийняти онлайн.",
    accept: "Прийняти пропозицію", decline: "Відхилити", requestRevision: "Запросити перегляд",
    acceptedSubject: "Пропозицію прийнято", acceptedTitle: "Пропозицію прийнято",
    acceptedNext: "Ваше замовлення зареєстровано. Ми повідомимо про його підготовку та відправлення.",
    declinedSubject: "Пропозицію відхилено", declinedTitle: "Пропозицію відхилено",
    revisionSubject: "Запрошено перегляд", revisionTitle: "Запрошено перегляд",
    reference: "Номер", customer: "Клієнт", code: "Код деталі", product: "Товар", quantity: "К-сть",
    unitPrice: "Ціна за одиницю", lineTotal: "Сума за позицією", total: "Разом", validUntil: "Дійсний до",
    attachment: "Документ PDF додано до цього листа.", revision: "Редакція",
    shipping: "Доставка", tax: "Податки", dateChanged: "Нова очікувана дата",
    shipped: "Відправлення", tracking: "Номер відстеження", carrier: "Перевізник",
  },
} as const;

function copyFor(locale: string | null | undefined) {
  return copy[normalizeLocale(locale)];
}

function dirOf(locale: string | null | undefined) {
  return normalizeLocale(locale) === "ar" ? "rtl" : "ltr";
}

function esc(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// ── Transport e-mail réel (même règle que order-flow) ────────────────────────

type MailResult = { sent: boolean; detail: string | null; messageId: string | null };

async function sendMail(payload: { to: string; subject: string; html: string; pdf?: string; pdfFilename?: string }): Promise<MailResult> {
  if (!localReady()) {
    return { sent: false, detail: "Messagerie VDS inactive (VDS_MAIL_ENABLED / socket SMTP indisponible).", messageId: null };
  }
  try {
    const id = await submitLocal({ to: [payload.to], subject: payload.subject, html: payload.html, pdf: payload.pdf, pdfFilename: payload.pdfFilename, sales: true });
    return { sent: true, detail: null, messageId: id };
  } catch (error) {
    return { sent: false, detail: "Remise SMTP non confirmée : " + (error instanceof Error ? error.message : "erreur"), messageId: null };
  }
}

async function logNotification(input: {
  dossierId?: string | null; orderId?: string | null; channel?: string; recipient?: string | null;
  template: string; locale: string; status: string; detail?: string | null;
}) {
  try {
    await db.insert(commercialNotifications).values({
      dossierId: input.dossierId ?? null,
      orderId: input.orderId ?? null,
      channel: input.channel ?? "email",
      recipient: input.recipient ?? null,
      template: input.template,
      locale: normalizeLocale(input.locale),
      status: input.status,
      detail: input.detail ?? null,
    });
  } catch {
    // Le journal de notification ne doit jamais faire échouer l'action métier.
  }
}

async function notifyCustomer(email: string, content: { title: string; body: string; data?: Record<string, string> }) {
  try {
    const userId = await findUserIdByEmail(email);
    if (userId) await sendPushToUser(userId, content);
  } catch {
    // Notification au mieux.
  }
}

// ── Dossiers ─────────────────────────────────────────────────────────────────

export async function createDossier(input: DossierInput) {
  const id = randomUUID();
  const reference = dossierReference();
  const lines = input.lines.map((line, index) => ({
    id: randomUUID(),
    dossierId: id,
    position: index,
    productCode: line.productCode.trim(),
    productName: line.productName.trim(),
    quantity: Math.max(1, Math.trunc(line.quantity)),
    internalUnitCost: line.internalUnitCost ?? null,
    fulfillmentPath: line.fulfillmentPath ?? "stock",
    promisedQuantity: line.promisedQuantity ?? null,
    targetDate: line.targetDate ?? null,
  }));
  const [[dossier]] = await atomic((d) => [
    d.insert(commercialDossiers).values({
      id,
      reference,
      customerName: input.customerName.trim(),
      customerEmail: input.customerEmail.trim().toLowerCase(),
      customerCompany: input.customerCompany ?? null,
      customerPhone: input.customerPhone ?? null,
      customerAddress: input.customerAddress ?? null,
      customerCountry: input.customerCountry ?? null,
      customerTaxId: input.customerTaxId ?? null,
      customerTaxOffice: input.customerTaxOffice ?? null,
      locale: normalizeLocale(input.locale),
      currency: input.currency ?? "EUR",
      status: "open",
      customerMessage: input.customerMessage ?? null,
      internalNote: input.internalNote ?? null,
      legacyQuoteRequestId: input.legacyQuoteRequestId ?? null,
      legacyCustomerOrderId: input.legacyCustomerOrderId ?? null,
      legacyOrderId: input.legacyOrderId ?? null,
      createdBy: input.actorId ?? null,
    }).returning(),
    d.insert(commercialDossierLines).values(lines).returning(),
  ]);
  await writeAudit({
    actorId: input.actorId ?? null, actorEmail: input.actorEmail ?? null,
    action: "commercial_dossier.create", entity: "commercial_dossier", entityId: id,
    after: { reference, lines: lines.length, currency: input.currency ?? "EUR" },
  });
  return { ...dossier, lines };
}

/** Create a customer-owned quotation request from catalogue product IDs.
 * Identity and product descriptions are resolved server-side so the browser
 * cannot submit a request on behalf of another customer or inject line data.
 */
export async function createCustomerDossier(input: {
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerCompany?: string | null;
  customerPhone?: string | null;
  customerCountry?: string | null;
  locale?: string;
  currency?: string;
  customerMessage?: string | null;
  lines: Array<{ productId: string; quantity: number }>;
}) {
  const productIds = [...new Set(input.lines.map((line) => line.productId))];
  const found = productIds.length
    ? await db.select({
      id: products.id, code: products.code, nsn: products.nsn,
      nameFr: products.nameFr, nameTr: products.nameTr, nameEn: products.nameEn,
      nameAr: products.nameAr, nameRu: products.nameRu, nameUk: products.nameUk,
      active: products.active,
    }).from(products).where(inArray(products.id, productIds))
    : [];
  const byId = new Map(found.map((product) => [product.id, product]));
  if (byId.size !== productIds.length || found.some((product) => !product.active)) {
    throw new Error("One or more requested products are unavailable.");
  }
  const locale = normalizeLocale(input.locale);
  const nameFor = (product: (typeof found)[number]) => {
    const localized = locale === "tr" ? product.nameTr
      : locale === "en" ? product.nameEn
        : locale === "ar" ? product.nameAr
          : locale === "ru" ? product.nameRu
            : locale === "uk" ? product.nameUk
              : product.nameFr;
    return localized?.trim() || product.nameEn?.trim() || product.nameFr;
  };
  const lines = input.lines.map((line) => {
    const product = byId.get(line.productId)!;
    return {
      productCode: product.code,
      productName: nameFor(product),
      quantity: line.quantity,
      fulfillmentPath: "stock" as const,
    };
  });
  return createDossier({
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerCompany: input.customerCompany ?? null,
    customerPhone: input.customerPhone ?? null,
    customerCountry: input.customerCountry ?? null,
    locale,
    currency: input.currency ?? "EUR",
    customerMessage: input.customerMessage ?? null,
    lines,
    actorId: input.customerId ?? null,
    actorEmail: input.customerEmail,
  });
}

export async function recentCommercialDossierCount(email: string, minutes = 10) {
  const since = new Date(Date.now() - Math.max(1, Math.min(minutes, 60)) * 60_000);
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(commercialDossiers)
    .where(and(sql`lower(${commercialDossiers.customerEmail}) = ${email.trim().toLowerCase()}`, gte(commercialDossiers.createdAt, since)));
  return row?.n ?? 0;
}

export async function listDossiers(filter?: { status?: string; term?: string; email?: string }) {
  const rows = await db.select().from(commercialDossiers).orderBy(desc(commercialDossiers.createdAt)).limit(200);
  return rows.filter((row) => {
    if (filter?.status && row.status !== filter.status) return false;
    if (filter?.email && row.customerEmail.toLowerCase() !== filter.email.trim().toLowerCase()) return false;
    if (filter?.term) {
      const term = filter.term.toLowerCase();
      if (!row.reference.toLowerCase().includes(term)
        && !row.customerName.toLowerCase().includes(term)
        && !row.customerEmail.toLowerCase().includes(term)) return false;
    }
    return true;
  });
}

export async function getDossier(id: string) {
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, id)).limit(1);
  if (!dossier) return null;
  const lines = await db.select().from(commercialDossierLines)
    .where(eq(commercialDossierLines.dossierId, id)).orderBy(asc(commercialDossierLines.position));
  const offers = await db.select().from(commercialOffers)
    .where(eq(commercialOffers.dossierId, id)).orderBy(desc(commercialOffers.revision));
  const offerIds = offers.map((offer) => offer.id);
  const offerLines = offerIds.length
    ? await db.select().from(commercialOfferLines)
      .where(inArray(commercialOfferLines.offerId, offerIds)).orderBy(asc(commercialOfferLines.position))
    : [];
  const [order] = await db.select().from(commercialOrders)
    .where(eq(commercialOrders.dossierId, id)).limit(1);
  const orderLines = order
    ? await db.select().from(commercialOrderLines)
      .where(eq(commercialOrderLines.orderId, order.id)).orderBy(asc(commercialOrderLines.position))
    : [];
  const shipments = order
    ? await db.select().from(commercialShipments)
      .where(eq(commercialShipments.orderId, order.id)).orderBy(desc(commercialShipments.createdAt))
    : [];
  const packed = order ? await packedByLine(order.id) : new Map<string,number>();
  const archives = await archivedShipments(shipments.map(s=>s.id));
  const proformas = order ? await db.select({id:commercialProformas.id,number:commercialProformas.number})
    .from(commercialProformas).where(eq(commercialProformas.orderId,order.id)) : [];
  const events = order
    ? await db.select().from(commercialOrderEvents)
      .where(eq(commercialOrderEvents.orderId, order.id)).orderBy(desc(commercialOrderEvents.createdAt)).limit(200)
    : [];
  const dateChanges = order
    ? await db.select().from(commercialDateChanges)
      .where(eq(commercialDateChanges.orderId, order.id)).orderBy(desc(commercialDateChanges.createdAt))
    : [];
  return {
    ...dossier,
    lines,
    offers: offers.map((offer) => ({
      ...offer,
      lines: offerLines.filter((line) => line.offerId === offer.id),
    })),
    order: order ? { ...order, status: ["shipped","partially_shipped","partially_delivered"].includes(order.status) && orderLines.length > 0
      ? computeOrderStatus(orderLines.map(line => ({ ...line, packed: packed.get(line.id) ?? 0 }))) : order.status,
      lines: orderLines.map(l=>({...l,packedQuantity:packed.get(l.id)??0})),
      shipments:shipments.map(s=>({...s,hasPackingList:archives.has(s.id)})),proformas,events,dateChanges } : null,
  };
}

/** Vue client : jamais de coût interne, de note interne ni de jeton brut. */
export async function listDossiersForEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  const rows = await db.select().from(commercialDossiers)
    .where(sql`lower(${commercialDossiers.customerEmail}) = ${normalized}`)
    .orderBy(desc(commercialDossiers.createdAt)).limit(100);
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const lines = await db.select().from(commercialDossierLines).where(inArray(commercialDossierLines.dossierId, ids));
  const offers = await db.select().from(commercialOffers)
    .where(and(inArray(commercialOffers.dossierId, ids), ne(commercialOffers.status, "draft")))
    .orderBy(desc(commercialOffers.revision));
  const offerIds = offers.map((offer) => offer.id);
  const offerLines = offerIds.length
    ? await db.select().from(commercialOfferLines).where(inArray(commercialOfferLines.offerId, offerIds))
    : [];
  const orders = await db.select().from(commercialOrders).where(inArray(commercialOrders.dossierId, ids));
  const orderIds = orders.map((order) => order.id);
  const orderLines = orderIds.length
    ? await db.select().from(commercialOrderLines).where(inArray(commercialOrderLines.orderId, orderIds))
    : [];
  const shipments = orderIds.length
    ? await db.select().from(commercialShipments).where(inArray(commercialShipments.orderId, orderIds))
      .orderBy(desc(commercialShipments.createdAt))
    : [];
  const shipmentIds = shipments.map((shipment) => shipment.id);
  const archives = await archivedShipments(shipmentIds);
  const shipmentLines = shipmentIds.length
    ? await db.select().from(commercialShipmentLines).where(inArray(commercialShipmentLines.shipmentId, shipmentIds))
    : [];
  const dispatched = new Set(shipments.filter(s => s.status !== "cancelled").map(s => s.id));
  const packed = new Map<string,number>();
  for (const line of shipmentLines) {
    if (dispatched.has(line.shipmentId)) packed.set(line.orderLineId, (packed.get(line.orderLineId) ?? 0) + line.quantity);
  }
  const events = orderIds.length
    ? await db.select().from(commercialOrderEvents).where(inArray(commercialOrderEvents.orderId, orderIds))
      .orderBy(desc(commercialOrderEvents.createdAt)).limit(500)
    : [];
  const dateChanges = orderIds.length
    ? await db.select().from(commercialDateChanges).where(inArray(commercialDateChanges.orderId, orderIds))
      .orderBy(desc(commercialDateChanges.createdAt))
    : [];
  const proformas = orderIds.length
    ? await db.select({
      id: commercialProformas.id, orderId: commercialProformas.orderId, number: commercialProformas.number,
      currency: commercialProformas.currency, subtotal: commercialProformas.subtotal,
      shippingAmount: commercialProformas.shippingAmount, taxAmount: commercialProformas.taxAmount,
      total: commercialProformas.total, deliveryTerms: commercialProformas.deliveryTerms,
      validUntil: commercialProformas.validUntil, issuedAt: commercialProformas.issuedAt,
      hasPdf: sql<boolean>`${commercialProformas.pdfBase64} IS NOT NULL`,
    }).from(commercialProformas).where(inArray(commercialProformas.orderId, orderIds))
      .orderBy(desc(commercialProformas.issuedAt))
    : [];
  return rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    status: row.status,
    currency: row.currency,
    locale: row.locale,
    customerMessage: row.customerMessage,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lines: lines.filter((line) => line.dossierId === row.id).map((line) => ({
      id: line.id, productCode: line.productCode, productName: line.productName,
      quantity: line.quantity, fulfillmentPath: line.fulfillmentPath,
      promisedQuantity: line.promisedQuantity, targetDate: line.targetDate,
    })),
    offers: offers.filter((offer) => offer.dossierId === row.id).map((offer) => {
      const quotedLines = offerLines.filter((line) => line.offerId === offer.id);
      return {
        id: offer.id, revision: offer.revision, number: offer.number, status: offer.status,
        currency: offer.currency, ...customerOfferAmounts(offer, quotedLines), validUntil: offer.validUntil,
        customerMessage: offer.customerMessage, sentAt: offer.sentAt, acceptedAt: offer.acceptedAt,
        declinedAt: offer.declinedAt, hasPdf: Boolean(offer.pdfBase64),
        requestCustomerMark:offer.requestCustomerMark,hasAcceptedPdf:Boolean(offer.acceptedPdfBase64),
        lines: quotedLines.map((line) => ({
          id: line.id,
          productCode: line.productCode, productName: line.productName, quantity: line.quantity,
          unitPrice: line.unitPrice, lineTotal: line.lineTotal, fulfillmentPath: line.fulfillmentPath,
          promisedQuantity: line.promisedQuantity, targetDate: line.targetDate,
          decision: line.decision, decidedAt: line.decidedAt, decisionReason: line.decisionReason,
        })),
      };
    }),
    order: (() => {
      const order = orders.find((candidate) => candidate.dossierId === row.id);
      if (!order) return null;
      const lines = orderLines.filter(line => line.orderId === order.id).map(line => {
        const shippedQuantity = Math.min(line.shippedQuantity, packed.get(line.id) ?? 0);
        const status = line.status === "shipped" && shippedQuantity < line.quantity
          ? (line.fulfillmentPath === "stock" ? "allocated" : "ready") : line.status;
        return { ...line, status, shippedQuantity };
      });
      return {
        id: order.id, reference: order.reference, currency: order.currency,
        status: ["shipped","partially_shipped","partially_delivered"].includes(order.status) && lines.length > 0
          ? computeOrderStatus(lines) : order.status,
        total: order.total, createdAt: order.createdAt,
        lines: lines.map((line) => ({
          id: line.id, productCode: line.productCode, productName: line.productName,
          quantity: line.quantity, unitPrice: line.unitPrice, fulfillmentPath: line.fulfillmentPath,
          status: line.status, shippedQuantity: line.shippedQuantity,
          deliveredQuantity: line.deliveredQuantity, targetDate: line.targetDate,
          actualDate: line.actualDate,
        })),
        shipments: shipments.filter((shipment) => shipment.orderId === order.id).map((shipment) => ({
          id: shipment.id, carrier: shipment.carrier, trackingNumber: shipment.trackingNumber,
          shippedAt: shipment.shippedAt, deliveredAt: shipment.deliveredAt, status: shipment.status,
          hasPackingList:archives.has(shipment.id),
          proofReference: shipment.proofReference, createdAt: shipment.createdAt,
          lines: shipmentLines.filter((line) => line.shipmentId === shipment.id).map((line) => {
            const orderLine = orderLines.find((candidate) => candidate.id === line.orderLineId);
            return {
              orderLineId: line.orderLineId, productCode: orderLine?.productCode ?? "",
              productName: orderLine?.productName ?? "", quantity: line.quantity,
            };
          }),
        })),
        events: events.filter((event) => event.orderId === order.id).map((event) => ({
          id: event.id, lineId: event.lineId, type: event.type, status: event.status,
          createdAt: event.createdAt,
        })),
        dateChanges: dateChanges.filter((change) => change.orderId === order.id).map((change) => ({
          id: change.id, lineId: change.lineId, previousDate: change.previousDate,
          newDate: change.newDate, customerMessage: change.customerMessage,
          createdAt: change.createdAt,
        })),
        proformas: proformas.filter((proforma) => proforma.orderId === order.id),
      };
    })(),
  }));
}

// ── Offres versionnées ───────────────────────────────────────────────────────

export async function saveOfferDraft(input: {
  dossierId: string;
  lines: OfferLineInput[];
  currency?: string;
  shippingAmount?: string | null;
  taxAmount?: string | null;
  validUntil?: string | null;
  customerMessage?: string | null;
  internalNote?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, input.dossierId)).limit(1);
  if (!dossier) return { ok: false as const, error: "Dossier introuvable." };
  if (["accepted", "ordered", "closed"].includes(dossier.status)) {
    return { ok: false as const, error: "Le dossier est déjà accepté ou commandé : créez un nouveau dossier." };
  }
  const [latest] = await db.select().from(commercialOffers)
    .where(eq(commercialOffers.dossierId, dossier.id)).orderBy(desc(commercialOffers.revision)).limit(1);
  // Only exact active catalogue matches. Never copy internal cost or guess a
  // reference from the display name. A revision owns the captured identifiers.
  const codes = [...new Set(input.lines.map(line => line.productCode.trim()))];
  const refs = codes.length ? await db.select({
    code: products.code, nsn: products.nsn, partNumber: products.partNumber,
  }).from(products).where(and(inArray(products.code, codes), eq(products.active, true))) : [];
  const references = new Map(refs.map(row => [row.code, {
    nsn:row.nsn?.trim() || null, partNumber:row.partNumber?.trim() || null,
  }]));
  if (latest && latest.status === "draft") {
    // Un brouillon non publié peut être corrigé sur place.
    const totals = offerTotals(input.lines, input.shippingAmount, input.taxAmount);
    if (!input.lines.length) return { ok:false as const, error:"Ajoutez une ligne au brouillon." };
    // Editing the header and replacing its lines must commit together. The
    // foreign key is read under the same lock and can never target a published offer.
    const draftId = sql<string>`(select id from commercial_offers where id=${latest.id}::uuid and status='draft')`;
    try {
      await atomic(d => [
        d.update(commercialOffers).set({
          validatedAt: null, validatedBy: null, validationNote: null,
          currency: input.currency ?? dossier.currency,
          subtotal: totals.subtotal,
          shippingAmount: input.shippingAmount ?? null,
          taxAmount: input.taxAmount ?? null,
          total: totals.total,
          validUntil: input.validUntil ?? null,
          customerMessage: input.customerMessage ?? null,
          internalNote: input.internalNote ?? null,
          updatedAt: new Date(),
        }).where(and(eq(commercialOffers.id, latest.id), eq(commercialOffers.status, "draft"))),
        d.delete(commercialOfferLines).where(eq(commercialOfferLines.offerId, draftId)),
        d.insert(commercialOfferLines).values(input.lines.map((line, index) => ({
          offerId: draftId, position: index, ...references.get(line.productCode.trim()),
          productCode: line.productCode.trim(), productName: line.productName.trim(),
          quantity: Math.max(1, Math.trunc(line.quantity)),
          unitPrice: line.unitPrice, lineTotal: formatCents(lineTotalCents(line.unitPrice, line.quantity)),
          fulfillmentPath: line.fulfillmentPath ?? "stock",
          promisedQuantity: line.promisedQuantity ?? null, targetDate: line.targetDate ?? null,
        }))),
      ]);
    } catch (error) {
      const [current] = await db.select({ status: commercialOffers.status }).from(commercialOffers)
        .where(eq(commercialOffers.id, latest.id)).limit(1);
      if (current?.status !== "draft") return {ok:false as const, error:"Cette offre a changé. Rechargez le dossier."};
      throw error;
    }
    await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_offer.draft_updated",
      entity: "commercial_offer", entityId: latest.id, after: { revision: latest.revision, total: totals.total } });
    return { ok: true as const, offerId: latest.id, revision: latest.revision, status: "draft" as const };
  }
  const revision = (latest?.revision ?? 0) + 1;
  const totals = offerTotals(input.lines, input.shippingAmount, input.taxAmount);
  const offerId = randomUUID();
  const [[created]] = await atomic((d) => [
    d.insert(commercialOffers).values({
      id: offerId, dossierId: dossier.id, revision,
      number: offerNumber(dossier.reference, revision), status: "draft",
      currency: input.currency ?? dossier.currency,
      subtotal: totals.subtotal, shippingAmount: input.shippingAmount ?? null,
      taxAmount: input.taxAmount ?? null, total: totals.total,
      validUntil: input.validUntil ?? null, customerMessage: input.customerMessage ?? null,
      internalNote: input.internalNote ?? null, createdBy: input.actorId,
    }).returning(),
    d.insert(commercialOfferLines).values(input.lines.map((line, index) => ({
      offerId, position: index, ...references.get(line.productCode.trim()),
      productCode: line.productCode.trim(), productName: line.productName.trim(),
      quantity: Math.max(1, Math.trunc(line.quantity)),
      unitPrice: line.unitPrice, lineTotal: formatCents(lineTotalCents(line.unitPrice, line.quantity)),
      fulfillmentPath: line.fulfillmentPath ?? "stock",
      promisedQuantity: line.promisedQuantity ?? null, targetDate: line.targetDate ?? null,
    }))).returning(),
  ]);
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_offer.draft_created",
    entity: "commercial_offer", entityId: offerId, after: { revision, total: totals.total } });
  return { ok: true as const, offerId: created.id, revision, status: "draft" as const };
}

function offerPdf(dossier: typeof commercialDossiers.$inferSelect, offer: typeof commercialOffers.$inferSelect, lines: Array<typeof commercialOfferLines.$inferSelect>,profile:Awaited<ReturnType<typeof documentProfile>>) {
  const data = {
    ...profile,
    reference: offer.number,
    date: turkeyToday(),
    customerName: dossier.customerName,
    customerEmail: dossier.customerEmail,
    customerCompany: dossier.customerCompany,
    customerAddress: dossier.customerAddress,
    status: "OFFER",
    validUntil: offer.validUntil, subtotal: offer.subtotal, shippingAmount: offer.shippingAmount, taxAmount: offer.taxAmount,
    customerCountry: dossier.customerCountry, customerTaxId: dossier.customerTaxId, customerTaxOffice: dossier.customerTaxOffice,
    note: offer.customerMessage ?? null,
    lines: lines.map((line) => ({
      productCode: line.productCode, productName: line.productName,
      nsn: line.nsn, partNumber: line.partNumber,
      quantity: line.quantity, unitPrice: line.unitPrice, lineTotal: line.lineTotal,
      targetDate: line.targetDate,
    })),
    locale: dossier.locale,
    currency: offer.currency,
    totalAmount: offer.total,
  };
  return { pdf: buildInvoicePdf(data).toString("base64"), filename: invoiceFilename(offer.number) };
}

function offerMailHtml(input: {
  dossier: typeof commercialDossiers.$inferSelect;
  offer: typeof commercialOffers.$inferSelect;
  lines: Array<typeof commercialOfferLines.$inferSelect>;
  link: string;
}) {
  const c = copyFor(input.dossier.locale);
  const rows = input.lines.map((line) =>
    `<tr><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(line.productCode)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(line.productName)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${line.quantity}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(line.unitPrice)} ${esc(input.offer.currency)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(line.lineTotal)} ${esc(input.offer.currency)}</td></tr>`).join("");
  return `<div lang="${normalizeLocale(input.dossier.locale)}" dir="${dirOf(input.dossier.locale)}" style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px">
    <div style="padding:16px;background:#102e59;color:#fff"><b>SEMEL SAVUNMA</b> · ${esc(input.offer.number)}</div>
    <div style="padding:18px;border:1px solid #dfe6ef">
      <h1 style="font-size:20px;margin:0 0 8px">${esc(c.offer)}</h1>
      <p>${esc(c.offerIntro)}</p>
      <p>${esc(c.reference)} : <b>${esc(input.dossier.reference)}</b> — ${esc(c.customer)} : ${esc(input.dossier.customerName)}</p>
      <table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr><th style="text-align:left;padding:6px 10px">${esc(c.code)}</th><th style="text-align:left;padding:6px 10px">${esc(c.product)}</th><th style="text-align:left;padding:6px 10px">${esc(c.quantity)}</th><th style="text-align:left;padding:6px 10px">${esc(c.unitPrice)}</th><th style="text-align:left;padding:6px 10px">${esc(c.lineTotal)}</th></tr></thead><tbody>${rows}</tbody></table>
      <p style="font-size:16px"><b>${esc(c.total)} : ${esc(input.offer.total)} ${esc(input.offer.currency)}</b></p>
      ${input.offer.validUntil ? `<p>${esc(c.validUntil)} : ${esc(input.offer.validUntil)}</p>` : ""}
      ${input.offer.customerMessage ? `<p style="white-space:pre-wrap">${esc(input.offer.customerMessage)}</p>` : ""}
      <p><a href="${esc(input.link)}" style="display:inline-block;padding:12px 18px;background:#2457a7;color:#fff;text-decoration:none">${esc(c.accept)}</a></p>
      <p style="font-size:12px;color:#526174">${esc(c.attachment)}</p>
    </div></div>`;
}

/**
 * Publie une révision : le brouillon devient `published`, toute révision
 * antérieure passe `superseded` (elle ne peut plus être acceptée), puis
 * l'e-mail est réellement tenté. Un échec SMTP laisse l'offre publiée mais
 * non envoyée, avec le détail consigné.
 */
export async function publishOffer(input: {
  marks?:MarkChoices;
  offerId: string;
  validUntil?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [offer] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, input.offerId)).limit(1);
  if (!offer) return { ok: false as const, error: "Offre introuvable." };
  if (offer.status !== "draft") return { ok: false as const, error: "Cette offre est déjà publiée : créez une nouvelle révision." };
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, offer.dossierId)).limit(1);
  if (!dossier) return { ok: false as const, error: "Dossier introuvable." };
  const lines = await db.select().from(commercialOfferLines)
    .where(eq(commercialOfferLines.offerId, offer.id)).orderBy(asc(commercialOfferLines.position));
  // Also protect previously validated drafts and grouped sends.
  const error = pricingError(lines, dossier.locale);
  if (error) return { ok: false as const, error };

  if (!offer.validatedAt || !offer.validatedBy) {
    return { ok: false as const, error: "Validez le brouillon avant publication." };
  }
  if (input.validUntil && input.validUntil !== offer.validUntil) {
    return { ok: false as const, error: "Enregistrez et validez la nouvelle échéance avant l’envoi." };
  }
  let validUntil = offer.validUntil;
  if (!validUntil) {
    const settings = await readStoredSettings(["commercial.offerValidityDays"]);
    const configured = Number(settings["commercial.offerValidityDays"] ?? "30");
    const days = Number.isInteger(configured) && configured >= 1 && configured <= 180 ? configured : 30;
    validUntil = turkeyToday(new Date(Date.now() + days * 86_400_000));
  }
  if (isPastDocumentValidity(validUntil)) {
    return { ok: false as const, error: "La date de validité est déjà passée." };
  }

  const token = newToken();
  const expires = new Date(Date.now() + 30 * 86_400_000);
  const profile=await documentProfile(input.actorId,input.marks,"quotation");
  const { pdf, filename } = offerPdf(dossier, { ...offer, validUntil }, lines,profile);
  const link = `${siteUrl()}/offre-commerciale/${token}`;
  const c = copyFor(dossier.locale);

  // Reserve exactly the approved revision before notifying anyone. Dependent
  // changes key off the unique token of the winner, including on HTTP batches.
  const claim = hashToken(token);
  const { validatedAt, validatedBy } = offer;
  const winner = sql`exists (select 1 from commercial_offers where id=${offer.id}::uuid
    and status='published' and token_hash=${claim})`;
  const now = new Date();
  const [,[published]] = await atomic(d => [
    d.select({ id: commercialDossiers.id }).from(commercialDossiers)
      .where(eq(commercialDossiers.id, dossier.id)).for("update"),
    d.update(commercialOffers).set({
      status: "published", validUntil, tokenHash: claim, tokenExpiresAt: expires,
      requestCustomerMark: profile.request, pdfBase64: pdf,
      sentAt: null, sentTo: dossier.customerEmail, deliveryStatus: "sending",
      deliveryDetail: null, messageId: null, updatedAt: now,
    }).where(and(
      eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "draft"),
      eq(commercialOffers.validatedBy, validatedBy), eq(commercialOffers.validatedAt, validatedAt),
      sql`exists (select 1 from commercial_dossiers where id=${dossier.id}::uuid
        and customer_email=${dossier.customerEmail} and status not in ('accepted','ordered','closed'))`,
      sql`not exists (select 1 from commercial_offers other where other.dossier_id=${dossier.id}::uuid
        and (other.revision>${offer.revision} or other.status='accepted'))`,
    )).returning({id:commercialOffers.id}),
    d.update(commercialOffers).set({ status: "superseded", tokenHash: null, tokenExpiresAt: null, updatedAt: now })
      .where(and(winner, eq(commercialOffers.dossierId, dossier.id),
        ne(commercialOffers.id, offer.id), eq(commercialOffers.status, "published"))),
    d.update(commercialDossiers).set({ status: "offer_published", updatedAt: now })
      .where(and(winner, eq(commercialDossiers.id, dossier.id))),
  ]);
  if (!published) return { ok: false as const, error: "L'offre a changé entre-temps. Rechargez le dossier." };

  const mail = await sendMail({
    to: dossier.customerEmail,
    subject: `${c.offer} ${offer.number} — ${dossier.reference}`,
    html: offerMailHtml({ dossier, offer: { ...offer, validUntil }, lines, link }),
    pdf, pdfFilename: filename,
  });

  await db.update(commercialOffers).set({
    sentAt: mail.sent ? new Date() : null, deliveryStatus: mail.sent ? "sent" : "failed",
    deliveryDetail: mail.detail, messageId: mail.messageId, updatedAt: new Date(),
  }).where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.tokenHash, claim)));

  await logNotification({
    dossierId: dossier.id, recipient: dossier.customerEmail, template: "offer_published",
    locale: dossier.locale, status: mail.sent ? "sent" : "failed", detail: mail.detail,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_offer.published",
    entity: "commercial_offer", entityId: offer.id,
    after: { revision: offer.revision, number: offer.number, sent: mail.sent, detail: mail.detail },
  });
  await notifyCustomer(dossier.customerEmail, orderStepPushContent({
    reference: dossier.reference, step: "offer", locale: dossier.locale, dossierId: dossier.id,
  }));
  return {
    ok: mail.sent, sent: mail.sent, detail: mail.detail, offerId: offer.id,
    revision: offer.revision, number: offer.number, link: mail.sent ? link : null,
    smtpConfigured: localReady(), pdf,
  };
}

export async function getOfferByToken(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const expectedHash = hashToken(token);
  const [offer] = await db.select().from(commercialOffers)
    .where(eq(commercialOffers.tokenHash, expectedHash)).limit(1);
  if (!offer || offer.tokenHash !== expectedHash || !["published", "accepted", "declined"].includes(offer.status)) return null;
  // Publishing reserves a token before mail delivery. Only a sent revision may
  // be opened by link. A live token never extends the commercial validity date.
  if (offer.deliveryStatus !== "sent" || !offer.sentAt) return null;
  if (isPastDocumentValidity(offer.validUntil)) return null;
  if (offer.tokenExpiresAt && offer.tokenExpiresAt.getTime() <= Date.now()) return null;
  const [dossier] = await db.select().from(commercialDossiers)
    .where(eq(commercialDossiers.id, offer.dossierId)).limit(1);
  if (!dossier || dossier.id !== offer.dossierId) return null;
  const lines = await db.select().from(commercialOfferLines)
    .where(eq(commercialOfferLines.offerId, offer.id)).orderBy(asc(commercialOfferLines.position));
  if (lines.some(line => line.offerId !== offer.id)) return null;
  return { offer, dossier, lines };
}

export type OfferLineDecision = "pending" | "accepted" | "declined";

/**
 * Décision client sur une ligne d'offre publiée (#158/#159/#160). Une ligne
 * refusée n'entre pas dans la commande ; une ligne acceptée y entre. La
 * décision n'est possible que sur la dernière révision publiée, non expirée.
 */
export async function decideOfferLineByToken(input: {
  token: string;
  lineId: string;
  decision: "accepted" | "declined";
  reason?: string | null;
}) {
  const found = await getOfferByToken(input.token);
  if (!found) return { ok: false as const, error: "Lien d'offre invalide ou expiré." };
  const { offer, dossier, lines } = found;
  if (offer.status !== "published") {
    return { ok: false as const, error: "Cette offre n'est plus en attente de décision." };
  }
  if (isPastDocumentValidity(offer.validUntil)) {
    await db.update(commercialOffers).set({ status: "expired", updatedAt: new Date() })
      .where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "published")));
    return { ok: false as const, error: "Cette offre est expirée. Demandez une nouvelle révision." };
  }
  if (dossier.status === "revision_requested") {
    return { ok: false as const, error: "Une demande de révision est en cours. Attendez la nouvelle offre." };
  }
  const line = lines.find((candidate) => candidate.id === input.lineId);
  if (!line) return { ok: false as const, error: "Ligne d'offre introuvable." };
  const now = new Date();
  // Décision concurrente : la mise à jour n'est appliquée que si l'offre est
  // encore publiée au moment de l'écriture (une acceptation ou un refus
  // simultané ne doit pas laisser une décision de ligne orpheline).
  const [updated] = await db.update(commercialOfferLines).set({
    decision: input.decision,
    decidedAt: now,
    decisionReason: input.decision === "declined" ? (input.reason ?? null) : null,
  }).where(and(
    eq(commercialOfferLines.id, line.id),
    sql`EXISTS (SELECT 1 FROM commercial_offers o WHERE o.id = ${commercialOfferLines.offerId} AND o.status = 'published')`,
  )).returning();
  if (!updated) {
    return { ok: false as const, error: "Le statut de cette offre a changé. Rechargez le dossier." };
  }
  await writeAudit({
    actorId: null, actorEmail: dossier.customerEmail, action: "commercial_offer.line_decided",
    entity: "commercial_offer_line", entityId: line.id,
    before: { decision: line.decision }, after: { decision: input.decision, reason: input.reason ?? null },
  });
  return { ok: true as const, line: updated };
}

/** Lignes retenues pour la commande : toutes sauf celles explicitement refusées. */
export function acceptedOfferLines<T>(lines: T[]): T[] {
  return lines.filter((line) => (line as { decision?: string | null }).decision !== "declined");
}

/**
 * Totaux de la commande issue d'une offre acceptée (#218). Seules les lignes
 * retenues comptent. Le transport reste dû ; la taxe de l'offre est proratisée
 * au prorata du sous-total retenu quand une partie des lignes est refusée, et
 * reprise telle quelle quand toutes les lignes sont retenues.
 */
export function acceptedOrderTotals<T extends { unitPrice: string; quantity: number; decision?: string | null }>(
  offer: { subtotal: string; shippingAmount?: string | null; taxAmount?: string | null },
  allLines: T[],
) {
  const retained = acceptedOfferLines(allLines);
  const acceptedSubtotal = retained.reduce((sum, line) => sum + lineTotalCents(line.unitPrice, line.quantity), 0n);
  const offerSubtotal = allLines.reduce((sum, line) => sum + lineTotalCents(line.unitPrice, line.quantity), 0n);
  const shippingCents = offer.shippingAmount ? priceCents(offer.shippingAmount) : 0n;
  const offerTaxCents = offer.taxAmount ? priceCents(offer.taxAmount) : 0n;
  const partial = retained.length !== allLines.length;
  const taxCents = partial && offerSubtotal > 0n
    ? (offerTaxCents * acceptedSubtotal + offerSubtotal / 2n) / offerSubtotal
    : offerTaxCents;
  return {
    retained,
    subtotal: formatCents(acceptedSubtotal),
    shipping: formatCents(shippingCents),
    tax: formatCents(taxCents),
    total: formatCents(acceptedSubtotal + shippingCents + taxCents),
  };
}

/** Même calcul que la commande, sans altérer la révision publiée ni son PDF. */
export function customerOfferAmounts(
  offer: Pick<typeof commercialOffers.$inferSelect, "subtotal" | "shippingAmount" | "taxAmount" | "total">,
  lines: { unitPrice: string; quantity: number; decision?: string | null }[],
) {
  if (!lines.length || lines.every(line => line.decision === "declined")) {
    return { subtotal: "0.00", shippingAmount: "0.00", taxAmount: "0.00", total: "0.00" };
  }
  if (!lines.some(line => line.decision === "declined")) {
    const { subtotal, shippingAmount, taxAmount, total } = offer;
    return { subtotal, shippingAmount, taxAmount, total };
  }
  const { subtotal, shipping, tax, total } = acceptedOrderTotals(offer, lines);
  return { subtotal, shippingAmount: shipping, taxAmount: tax, total };
}

/** Acceptation explicite de la version exacte, horodatée, idempotente. */
export async function acceptOfferByToken(input: { token: string; name: string; ip?: string | null;images?:SigningImages }) {
  const found = await getOfferByToken(input.token);
  if (!found) return { ok: false as const, error: "Lien d'offre invalide ou expiré." };
  return acceptOfferRecord(found, input);
}

/** Account-scoped decision path used by the customer portal; never exposes a raw decision token. */
export async function acceptOfferForCustomer(input: {
  images?:SigningImages;
  offerId: string; customerId: string; email: string; name: string; ip?: string | null;
}) {
  const found = await ownedOfferForCustomer(input);
  if (!found) return { ok: false as const, error: "Offre introuvable." };
  return acceptOfferRecord(found, { name: input.name, ip: input.ip, actorId: input.customerId,images:input.images });
}

async function acceptOfferRecord(
  found: { offer: typeof commercialOffers.$inferSelect; dossier: typeof commercialDossiers.$inferSelect },
  input: { name: string; ip?: string | null; actorId?: string | null;images?:SigningImages },
) {
  const { offer, dossier } = found;
  if (offer.status === "accepted") {
    const order = await ensureOrderForAcceptedOffer(offer, dossier);
    return { ok: true as const, already: true, order, offer };
  }
  if (offer.status === "superseded") {
    return { ok: false as const, error: "Cette version de l'offre a été remplacée. Utilisez la dernière offre reçue." };
  }
  if (offer.status === "declined") return { ok: false as const, error: "Cette offre a été refusée." };
  if (offer.status !== "published") return { ok: false as const, error: "Cette offre n'est pas en attente d'acceptation." };
  if (dossier.status === "revision_requested") {
    return { ok: false as const, error: "Une demande de révision est en cours. Attendez la nouvelle offre." };
  }
  if (isPastDocumentValidity(offer.validUntil)) {
    await db.update(commercialOffers).set({ status: "expired", updatedAt: new Date() })
      .where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "published")));
    return { ok: false as const, error: "Cette offre est expirée. Demandez une nouvelle révision." };
  }
  if (offer.deliveryStatus !== "sent" && offer.deliveryStatus !== "manual") {
    return { ok: false as const, error: "Cette offre n'a pas été envoyée au client." };
  }
  // Refus de toutes les lignes : l'offre ne peut pas être acceptée et son
  // statut ne doit pas basculer (#218). Contrôle fait avant toute écriture.
  const offerLines = await db.select().from(commercialOfferLines)
    .where(eq(commercialOfferLines.offerId, offer.id)).orderBy(asc(commercialOfferLines.position));
  if (!acceptedOfferLines(offerLines).length) {
    return { ok: false as const, error: "Toutes les lignes ont été refusées : l'offre ne peut pas être acceptée." };
  }

  const now = new Date();
  const images = offer.requestCustomerMark && input.images ? normalizeMarks(input.images) : {};
  const acceptedPdfBase64 = offer.pdfBase64 ? await acceptedCopy(offer.pdfBase64,{
    name:input.name.trim().slice(0,160),number:offer.number,date:now,locale:dossier.locale,images,
    lines:acceptedOfferLines(offerLines),
  }) : null;
  const [accepted] = await db.update(commercialOffers).set({
    acceptedPdfBase64,
    status: "accepted", acceptedAt: now, acceptedBy: input.name.trim(), acceptedIp: input.ip ?? null, updatedAt: now,
  }).where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "published"))).returning();
  if (!accepted) {
    const [current] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, offer.id)).limit(1);
    if (current?.status === "accepted") {
      const order = await ensureOrderForAcceptedOffer(current, dossier);
      return { ok: true as const, already: true, order, offer: current };
    }
    return { ok: false as const, error: "Le statut de cette offre a changé. Rechargez le dossier." };
  }
  await db.update(commercialDossiers).set({ status: "accepted", updatedAt: now })
    .where(eq(commercialDossiers.id, dossier.id));

  const order = await ensureOrderForAcceptedOffer(accepted, dossier);
  const c = copyFor(dossier.locale);
  const prefs = await readStoredSettings(["commercial.notificationEmail"]);
  const teamMail = await sendMail({
    to: prefs["commercial.notificationEmail"] || "contact@semelsavunma.com.tr",
    subject: `${c.acceptedSubject} — ${dossier.reference}`,
    html: `<div lang="${normalizeLocale(dossier.locale)}" dir="${dirOf(dossier.locale)}" style="font-family:Helvetica,Arial,sans-serif"><h1>${esc(c.acceptedTitle)}</h1><p><b>${esc(dossier.reference)}</b> — ${esc(dossier.customerName)} (${esc(dossier.customerEmail)})</p><p>${esc(offer.number)} · ${esc(input.name)} · ${now.toISOString()}</p><p>${esc(c.acceptedNext)}</p></div>`,
  });
  if(acceptedPdfBase64 && order){
    await dispatchDocument({kind:"accepted",id:offer.id,orderId:order.id,dossierId:dossier.id,reference:order.reference,
      number:offer.number,recipient:dossier.customerEmail,locale:dossier.locale,pdf:acceptedPdfBase64,
      filename:"accepted-"+offer.number.replace(/[^A-Za-z0-9-]/g,"")+".pdf"});
  }
  await sendPushToAdmins(orderStepPushContent({
    reference: dossier.reference, step: "accepted", locale: "fr", dossierId: dossier.id, customerName: dossier.customerName,
  }));
  await writeAudit({
    actorId: input.actorId ?? null, actorEmail: dossier.customerEmail, action: "commercial_offer.accepted",
    entity: "commercial_offer", entityId: offer.id,
    after: { name: input.name, ip: input.ip ?? null, revision: offer.revision, orderId: order?.id ?? null, teamNotified: teamMail.sent },
  });
  return { ok: true as const, already: false, order, offer: accepted, teamNotified: teamMail.sent };
}

async function ownedOfferForCustomer(input: { offerId: string; email: string }) {
  const [offer] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, input.offerId)).limit(1);
  if (!offer || offer.status === "draft") return null;
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, offer.dossierId)).limit(1);
  if (!dossier || dossier.customerEmail.trim().toLowerCase() !== input.email.trim().toLowerCase()) return null;
  return { offer, dossier };
}

/** Refus d'une offre publiée depuis l'espace client protégé, sans jeton brut. */
export async function declineOfferForCustomer(input: {
  offerId: string; customerId: string; email: string; reason?: string | null;
}) {
  const found = await ownedOfferForCustomer(input);
  if (!found) return { ok: false as const, error: "Offre introuvable." };
  const { offer, dossier } = found;
  if (offer.status === "declined") return { ok: true as const, already: true };
  if (offer.status !== "published") return { ok: false as const, error: "Cette offre n'est plus en attente de décision." };
  if (dossier.status === "revision_requested") return { ok: false as const, error: "Une demande de révision est en cours." };
  const now = new Date();
  const [declined] = await db.update(commercialOffers).set({
    status: "declined", declinedAt: now, declinedReason: input.reason?.trim() || null, updatedAt: now,
  }).where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "published"))).returning();
  if (!declined) return { ok: false as const, error: "Le statut de cette offre a changé. Rechargez le dossier." };
  await db.update(commercialDossiers).set({ status: "declined", updatedAt: now })
    .where(eq(commercialDossiers.id, dossier.id));
  await writeAudit({
    actorId: input.customerId, actorEmail: dossier.customerEmail, action: "commercial_offer.declined",
    entity: "commercial_offer", entityId: offer.id, after: { reason: input.reason?.trim() || null },
  });
  return { ok: true as const, already: false };
}

/** Demande de révision depuis l'espace client protégé, sans jeton brut. */
export async function requestOfferRevisionForCustomer(input: {
  offerId: string; customerId: string; email: string; message: string;
}) {
  const found = await ownedOfferForCustomer(input);
  if (!found) return { ok: false as const, error: "Offre introuvable." };
  const { offer, dossier } = found;
  if (offer.status !== "published") return { ok: false as const, error: "Cette offre n'est plus en attente de décision." };
  const message = input.message.trim();
  if (message.length < 2) return { ok: false as const, error: "Indiquez le motif de la révision." };
  const alreadyRequested = dossier.status === "revision_requested";
  await db.update(commercialDossiers).set({
    status: "revision_requested", customerMessage: message, updatedAt: new Date(),
  }).where(eq(commercialDossiers.id, dossier.id));
  if (alreadyRequested) return { ok: true as const };
  await writeAudit({
    actorId: input.customerId, actorEmail: dossier.customerEmail, action: "commercial_offer.revision_requested",
    entity: "commercial_offer", entityId: offer.id, after: { message },
  });
  await sendPushToAdmins({
    title: "Révision d'offre demandée",
    body: `${dossier.reference} — ${dossier.customerName}`,
    data: { kind: "commercial_revision", dossierId: dossier.id },
  });
  return { ok: true as const };
}

/** PDF d'offre accessible uniquement au titulaire du dossier. */
export async function getOfferPdfForCustomer(input: { offerId: string; email: string;accepted?:boolean }) {
  const found = await ownedOfferForCustomer(input);
  if (!found?.offer.pdfBase64) return null;
  if(input.accepted) return found.offer.acceptedPdfBase64 ?
    {pdf:found.offer.acceptedPdfBase64,fileName:found.offer.number+"-accepted.pdf"} : null;
  return { pdf: found.offer.pdfBase64, fileName: `${found.offer.number || "offre"}.pdf` };
}

/** PDF de proforma accessible uniquement au titulaire du dossier. */
export async function getProformaPdfForCustomer(input: { proformaId: string; email: string }) {
  const [proforma] = await db.select().from(commercialProformas)
    .where(eq(commercialProformas.id, input.proformaId)).limit(1);
  if (!proforma?.pdfBase64) return null;
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id, proforma.orderId)).limit(1);
  if (!order) return null;
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, order.dossierId)).limit(1);
  if (!dossier || dossier.customerEmail.trim().toLowerCase() !== input.email.trim().toLowerCase()) return null;
  return { pdf: proforma.pdfBase64, fileName: `${proforma.number || "proforma"}.pdf` };
}

export async function declineOfferByToken(input: { token: string; reason?: string | null }) {
  const found = await getOfferByToken(input.token);
  if (!found) return { ok: false as const, error: "Lien d'offre invalide ou expiré." };
  const { offer, dossier } = found;
  if (offer.status === "declined") return { ok: true as const, already: true };
  if (offer.status !== "published") return { ok: false as const, error: "Cette offre n'est plus en attente de décision." };
  const now = new Date();
  const [declined] = await db.update(commercialOffers).set({
    status: "declined", declinedAt: now, declinedReason: input.reason ?? null, updatedAt: now,
  }).where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "published"))).returning();
  if (!declined) return { ok: false as const, error: "Le statut de cette offre a changé." };
  await db.update(commercialDossiers).set({ status: "declined", updatedAt: now })
    .where(eq(commercialDossiers.id, dossier.id));
  await writeAudit({
    actorId: null, actorEmail: dossier.customerEmail, action: "commercial_offer.declined",
    entity: "commercial_offer", entityId: offer.id, after: { reason: input.reason ?? null },
  });
  return { ok: true as const, already: false };
}

export async function requestOfferRevisionByToken(input: { token: string; message: string }) {
  const found = await getOfferByToken(input.token);
  if (!found) return { ok: false as const, error: "Lien d'offre invalide ou expiré." };
  const { offer, dossier } = found;
  if (offer.status !== "published") return { ok: false as const, error: "Cette offre n'est plus en attente de décision." };
  const now = new Date();
  await db.update(commercialDossiers).set({
    status: "revision_requested",
    customerMessage: input.message.trim(),
    updatedAt: now,
  }).where(eq(commercialDossiers.id, dossier.id));
  await writeAudit({
    actorId: null, actorEmail: dossier.customerEmail, action: "commercial_offer.revision_requested",
    entity: "commercial_offer", entityId: offer.id, after: { message: input.message.trim() },
  });
  await sendPushToAdmins({
    title: "Révision d'offre demandée",
    body: `${dossier.reference} — ${dossier.customerName}`,
    data: { kind: "commercial_revision", dossierId: dossier.id },
  });
  return { ok: true as const };
}

// ── Commande unique (idempotente) ────────────────────────────────────────────

/**
 * Crée la commande d'une offre acceptée, une seule fois. L'unicité est portée
 * par l'index unique `commercial_orders_offer_uq` : un rejeu ou un double clic
 * retombe sur la commande existante au lieu d'en créer une seconde.
 */
export async function ensureOrderForAcceptedOffer(
  offer: typeof commercialOffers.$inferSelect,
  dossier: typeof commercialDossiers.$inferSelect,
) {
  if (offer.status !== "accepted" || offer.dossierId !== dossier.id) {
    throw new Error("Seule une offre acceptée dans ce dossier peut générer une commande.");
  }
  const [existing] = await db.select().from(commercialOrders)
    .where(eq(commercialOrders.offerId, offer.id)).limit(1);
  if (existing) return existing;

  const allOfferLines = await db.select().from(commercialOfferLines)
    .where(eq(commercialOfferLines.offerId, offer.id)).orderBy(asc(commercialOfferLines.position));
  const totals = acceptedOrderTotals(offer, allOfferLines);
  const offerLines = totals.retained;
  if (!offerLines.length) {
    throw new Error("Aucune ligne acceptée : la commande ne peut pas être créée.");
  }
  // Le total de la commande ne compte que les lignes retenues, plus le
  // transport et la taxe proratisée de l'offre (jamais les lignes refusées).
  const orderTotal = totals.total;
  const orderId = randomUUID();
  const reference = orderReference();
  try {
    const [[created]] = await atomic((d) => [
      d.insert(commercialOrders).values({
        id: orderId, dossierId: dossier.id, offerId: offer.id, reference,
        status: "confirmed", currency: offer.currency, total: orderTotal,
        idempotencyKey: `offer:${offer.id}`,
      }).returning(),
      d.insert(commercialOrderLines).values(offerLines.map((line, index) => ({
        orderId, offerLineId: line.id, position: index,
        productCode: line.productCode, productName: line.productName,
        quantity: line.quantity, unitPrice: line.unitPrice,
        fulfillmentPath: line.fulfillmentPath,
        status: line.fulfillmentPath === "stock" ? "pending" : "pending",
        targetDate: line.targetDate,
      }))).returning(),
      d.insert(commercialOrderEvents).values({
        orderId, type: "order_status", status: "confirmed",
        note: `Commande créée depuis l'offre ${offer.number} (révision ${offer.revision}).`,
      }).returning(),
      d.update(commercialDossiers).set({ status: "ordered", updatedAt: new Date() })
        .where(eq(commercialDossiers.id, dossier.id)),
    ]);
    await writeAudit({
      actorId: null, actorEmail: dossier.customerEmail, action: "commercial_order.created",
      entity: "commercial_order", entityId: orderId,
      after: { reference, offerId: offer.id, revision: offer.revision, total: orderTotal },
    });
    return created;
  } catch (error) {
    // PostgreSQL may report either constraint when two requests race on the same offer.
    if (isUniqueViolation(error, "commercial_orders_offer_uq") || isUniqueViolation(error, "commercial_orders_idem_uq")) {
      const [raced] = await db.select().from(commercialOrders)
        .where(eq(commercialOrders.offerId, offer.id)).limit(1);
      if (raced) return raced;
    }
    throw error;
  }
}

// ── Exécution par ligne : stock, fabrication, expédition, relais ─────────────

export const LINE_STATUSES = [
  "pending", "allocated", "in_production", "qc", "ready", "shipped", "delivered", "backorder",
] as const;
export type LineStatus = (typeof LINE_STATUSES)[number];

const PRODUCTION_FLOW: LineStatus[] = ["pending", "in_production", "qc", "ready", "shipped", "delivered"];
const STOCK_FLOW: LineStatus[] = ["pending", "allocated", "shipped", "delivered"];

export async function updateOrderLine(input: {
  lineId: string;
  status?: LineStatus;
  shippedQuantity?: number;
  deliveredQuantity?: number;
  targetDate?: string | null;
  actualDate?: string | null;
  owner?: string | null;
  note?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [line] = await db.select().from(commercialOrderLines).where(eq(commercialOrderLines.id, input.lineId)).limit(1);
  if (!line) return { ok: false as const, error: "Ligne de commande introuvable." };
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id, line.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status === "cancelled") return { ok: false as const, error: "Commande annulée." };

  const nextStatus = input.status ?? (line.status as LineStatus);
  if (input.status && !(LINE_STATUSES as readonly string[]).includes(input.status)) {
    return { ok: false as const, error: "Statut de ligne invalide." };
  }
  if (input.status && !isLineTransitionAllowed(line.fulfillmentPath, line.status, input.status)) {
    return {
      ok: false as const,
      error: line.fulfillmentPath === "production"
        ? "Une ligne en fabrication suit : en production → contrôle qualité → prêt → expédié → livré, une étape à la fois."
        : "Une ligne sur stock suit : en attente → stock alloué → expédié → livré, une étape à la fois.",
    };
  }
  const shipped = input.shippedQuantity ?? line.shippedQuantity;
  const delivered = input.deliveredQuantity ?? line.deliveredQuantity;
  if (shipped < 0 || shipped > line.quantity) return { ok: false as const, error: "Quantité expédiée hors limites." };
  if (delivered < 0 || delivered > shipped) return { ok: false as const, error: "La quantité livrée ne peut pas dépasser la quantité expédiée." };

  const now = new Date();
  const [updated] = await db.update(commercialOrderLines).set({
    status: nextStatus,
    shippedQuantity: shipped,
    deliveredQuantity: delivered,
    targetDate: input.targetDate === undefined ? line.targetDate : input.targetDate,
    actualDate: input.actualDate === undefined ? line.actualDate : input.actualDate,
    owner: input.owner === undefined ? line.owner : input.owner,
    updatedAt: now,
  }).where(eq(commercialOrderLines.id, line.id)).returning();

  await db.insert(commercialOrderEvents).values({
    orderId: order.id, lineId: line.id, type: "line_status", status: nextStatus,
    note: input.note ?? null, actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.line_updated",
    entity: "commercial_order_line", entityId: line.id,
    before: { status: line.status, shippedQuantity: line.shippedQuantity, deliveredQuantity: line.deliveredQuantity },
    after: { status: nextStatus, shippedQuantity: shipped, deliveredQuantity: delivered },
  });
  await refreshOrderStatus(order.id);
  return { ok: true as const, line: updated };
}

/**
 * Recalcule le statut global à partir des lignes, sans jamais bloquer les
 * lignes terminées. #162 — la mise à jour est conditionnée au statut lu :
 * si une autre transaction a changé le statut entre la lecture et l'écriture,
 * le calcul est rejoué, si bien que deux réceptions ou deux colis simultanés ne
 * peuvent plus laisser un statut calculé sur un état périmé. L'expédition
 * réelle vient des colis actifs (`packedByLine`), jamais de la sortie de réserve.
 */
export async function refreshOrderStatus(orderId: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const [current] = await db.select({ status: commercialOrders.status }).from(commercialOrders)
      .where(eq(commercialOrders.id, orderId));
    if (!current || current.status === "cancelled") return null;
    const lines = await db.select().from(commercialOrderLines).where(eq(commercialOrderLines.orderId, orderId));
    if (!lines.length) return null;
    const packed = await packedByLine(orderId);
    const status = computeOrderStatus(lines.map((line) => ({ ...line, packed: packed.get(line.id) ?? 0 })));
    const [order] = await db.update(commercialOrders).set({ status, updatedAt: new Date() })
      .where(and(eq(commercialOrders.id, orderId), eq(commercialOrders.status, current.status))).returning();
    if (order) return order;
  }
  return null;
}

/**
 * Sortie de stock d'une ligne : passe par la fonction SQL existante
 * `apply_inventory_operation` et le compteur de ligne partagent la même transaction.
 * Le verrou de commande puis celui de ligne sérialisent deux sorties concurrentes.
 */
export async function allocateStockForLine(input: {
  lineId: string;
  quantity: number;
  actorId: string;
  actorEmail?: string | null;
  note?: string | null;
}) {
  const [line] = await db.select().from(commercialOrderLines).where(eq(commercialOrderLines.id, input.lineId)).limit(1);
  if (!line) return { ok: false as const, error: "Ligne de commande introuvable." };
  if (line.fulfillmentPath !== "stock") {
    return { ok: false as const, error: "Cette ligne n'est pas approvisionnée sur stock." };
  }
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id, line.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  const remaining = line.quantity - line.shippedQuantity;
  if (order.status === "cancelled" || order.status === "delivered") return { ok: false as const, error: "Commande clôturée." };
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 1 || input.quantity > remaining) {
    return { ok: false as const, error: `Quantité à sortir invalide (reste ${remaining}).` };
  }
  const [product] = await db.select({ id: products.id }).from(products)
    .where(eq(products.code, line.productCode)).limit(1);
  if (!product) return { ok: false as const, error: "Référence produit introuvable dans le catalogue." };

  const operationId = randomUUID();
  const payload = JSON.stringify({
    operationId, productId: product.id, action: "issue", quantity: input.quantity,
    reference: order.reference, note: input.note ?? `Sortie stock ligne ${line.productCode} (${order.reference})`,
  });
  const shipped = line.shippedQuantity + input.quantity;
  const current = and(
    eq(commercialOrderLines.id, line.id), eq(commercialOrderLines.orderId, order.id),
    eq(commercialOrderLines.fulfillmentPath, "stock"), eq(commercialOrderLines.productCode, line.productCode),
    eq(commercialOrderLines.quantity, line.quantity), eq(commercialOrderLines.shippedQuantity, line.shippedQuantity),
    sql`exists (select 1 from commercial_orders where id=${order.id}::uuid and status not in ('cancelled','delivered'))`,
  );
  const [, , [movement], [updated]] = await atomic(d => [
    d.select({id:commercialOrders.id}).from(commercialOrders).where(eq(commercialOrders.id, order.id)).for("update"),
    d.select({id:commercialOrderLines.id}).from(commercialOrderLines).where(eq(commercialOrderLines.id, line.id)).for("update"),
    d.select({result:sql<Record<string,unknown>>`apply_inventory_operation(${payload}::jsonb, ${input.actorId}::uuid)`})
      .from(commercialOrderLines).where(current),
    d.update(commercialOrderLines).set({
      shippedQuantity: shipped, status: shipped >= line.quantity ? "shipped" : "allocated", updatedAt: new Date(),
    }).where(and(current, sql`exists(select 1 from inventory_movements where client_operation_id=${operationId}::uuid)`)).returning(),
  ]);
  const result = movement?.result;
  if (result?.error) return {ok:false as const,error:`Mouvement de stock refusé : ${String(result.error)}`};
  if (!updated || !result) return {ok:false as const,error:"Stock ou commande modifié. Actualisez la fiche."};
  await db.insert(commercialOrderEvents).values({
    orderId: order.id, lineId: line.id, type: "line_status", status: updated.status,
    note: `Sortie de stock de ${input.quantity} (${line.productCode}).`,
    actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.stock_issued",
    entity: "commercial_order_line", entityId: line.id,
    after: { quantity: input.quantity, shippedQuantity: shipped, movement: result },
  });
  await refreshOrderStatus(order.id);
  return { ok: true as const, line: updated, movement: result };
}

export async function createShipment(input: {
  orderId: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  shippedAt?: string | null;
  proofReference?: string | null;
  note?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  // Compatibility for older clients. Only dispatch a complete, ready order.
  // Partial consignments must name their lines explicitly.
  const rows=await db.select().from(commercialOrderLines).where(eq(commercialOrderLines.orderId,input.orderId));
  const packed=await packedByLine(input.orderId);
  if (packed.size) return {ok:false as const,error:"Précisez les quantités du colis."};
  return createShipmentWithLines({...input,lines:rows.map(l=>({orderLineId:l.id,quantity:l.quantity}))});
}

/** Une expédition n'est « livrée » que sur preuve explicite, jamais sur simple acceptation transporteur. */
export async function markShipmentDelivered(input: {
  shipmentId: string;
  proofReference?: string | null;
  deliveredAt?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [shipment] = await db.select().from(commercialShipments).where(eq(commercialShipments.id, input.shipmentId)).limit(1);
  if (!shipment) return { ok: false as const, error: "Expédition introuvable." };
  if (shipment.status === "cancelled") return { ok: false as const, error: "Expédition annulée." };
  const now = input.deliveredAt ? new Date(input.deliveredAt) : new Date();
  const delivered = sql`(select coalesce(sum(l.quantity),0)::int from commercial_shipment_lines l
    join commercial_shipments s on s.id=l.shipment_id
    where l.order_line_id=commercial_order_lines.id and s.status='delivered')`;
  const activeOrder=sql`exists (select 1 from commercial_orders where id=${shipment.orderId}::uuid and status <> 'cancelled')`;
  const canDeliver=sql`exists (select 1 from commercial_shipments where id=${shipment.id}::uuid and status not in ('cancelled','delivered'))`;
  const [[lockedOrder],[lockedShipment],[updated]] = await atomic(d=>[
    d.select({status:commercialOrders.status}).from(commercialOrders).where(eq(commercialOrders.id,shipment.orderId)).for("update"),
    d.select().from(commercialShipments).where(eq(commercialShipments.id,shipment.id)).for("update"),
    d.update(commercialShipments).set({status:"delivered",deliveredAt:now,
      proofReference: input.proofReference ?? shipment.proofReference, updatedAt:now,
    }).where(and(eq(commercialShipments.id,shipment.id),activeOrder,canDeliver)).returning(),
    d.update(commercialOrderLines).set({
      deliveredQuantity:sql`greatest(delivered_quantity,${delivered})`,
      status:sql`case when ${delivered}>=quantity then 'delivered' else status end`,updatedAt:now,
    }).where(and(eq(commercialOrderLines.orderId,shipment.orderId),activeOrder,
      sql`exists (select 1 from commercial_shipments where id=${shipment.id}::uuid and status='delivered' and delivered_at=${now.toISOString()}::timestamptz)`,
      inArray(commercialOrderLines.id,d.select({id:commercialShipmentLines.orderLineId}).from(commercialShipmentLines)
        .where(eq(commercialShipmentLines.shipmentId,shipment.id))))),
  ]);
  if (!lockedOrder || lockedOrder.status === "cancelled") return {ok:false as const,error:"Commande annulée."};
  if (!lockedShipment || lockedShipment.status === "cancelled") return {ok:false as const,error:"Expédition annulée."};
  if (!updated) return {ok:true as const,already:true,shipment:lockedShipment};
  await refreshOrderStatus(shipment.orderId);
  await deliverShipmentDocument(shipment.id);
  await db.insert(commercialOrderEvents).values({
    orderId: shipment.orderId, type: "shipment", status: "delivered",
    note: input.proofReference ? `Preuve : ${input.proofReference}` : null,
    actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.shipment_delivered",
    entity: "commercial_shipment", entityId: shipment.id, after: { proofReference: input.proofReference ?? null },
  });
  return { ok: true as const, already: false, shipment: updated };
}

/** Révision d'échéance : conserve l'ancienne et la nouvelle date, la raison interne et le message client. */
export async function changeLineTargetDate(input: {
  lineId: string;
  newDate: string;
  reasonInternal?: string | null;
  customerMessage?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [line] = await db.select().from(commercialOrderLines).where(eq(commercialOrderLines.id, input.lineId)).limit(1);
  if (!line) return { ok: false as const, error: "Ligne de commande introuvable." };
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id, line.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, order.dossierId)).limit(1);
  const locale = dossier?.locale ?? "fr";
  const c = copyFor(locale);
  const now = new Date();
  const [change] = await db.insert(commercialDateChanges).values({
    orderId: order.id, lineId: line.id,
    previousDate: line.targetDate, newDate: input.newDate,
    reasonInternal: input.reasonInternal ?? null,
    customerMessage: input.customerMessage ?? null,
    locale: normalizeLocale(locale), createdBy: input.actorId,
  }).returning();
  await db.update(commercialOrderLines).set({ targetDate: input.newDate, updatedAt: now })
    .where(eq(commercialOrderLines.id, line.id));
  await db.insert(commercialOrderEvents).values({
    orderId: order.id, lineId: line.id, type: "date_change",
    note: `${line.targetDate ?? "—"} → ${input.newDate}`,
    actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });

  let mail: MailResult = { sent: false, detail: "Destinataire absent.", messageId: null };
  if (dossier?.customerEmail) {
    mail = await sendMail({
      to: dossier.customerEmail,
      subject: `${c.dateChanged} — ${order.reference}`,
      html: `<div lang="${normalizeLocale(locale)}" dir="${dirOf(locale)}" style="font-family:Helvetica,Arial,sans-serif;max-width:600px">
        <div style="padding:16px;background:#102e59;color:#fff"><b>SEMEL SAVUNMA</b> · ${esc(order.reference)}</div>
        <div style="padding:18px;border:1px solid #dfe6ef">
          <h1 style="font-size:20px">${esc(c.dateChanged)}</h1>
          <p>${esc(line.productCode)} — ${esc(line.productName)}</p>
          <p>${esc(c.dateChanged)} : <b>${esc(input.newDate)}</b></p>
          ${input.customerMessage ? `<p style="white-space:pre-wrap">${esc(input.customerMessage)}</p>` : ""}
        </div></div>`,
    });
  }
  await db.update(commercialDateChanges).set({ notifiedAt: mail.sent ? now : null })
    .where(eq(commercialDateChanges.id, change.id));
  await logNotification({
    dossierId: dossier?.id ?? null, orderId: order.id, recipient: dossier?.customerEmail ?? null,
    template: "date_changed", locale, status: mail.sent ? "sent" : "failed", detail: mail.detail,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.date_changed",
    entity: "commercial_order_line", entityId: line.id,
    before: { targetDate: line.targetDate }, after: { targetDate: input.newDate, notified: mail.sent },
  });
  return { ok: true as const, change, notified: mail.sent, detail: mail.detail };
}

/** Rattache un dossier historique (quote_requests / customer_orders / orders) sans réécrire la source. */
export async function linkLegacyDossier(input: {
  dossierId: string;
  legacyQuoteRequestId?: string | null;
  legacyCustomerOrderId?: string | null;
  legacyOrderId?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [updated] = await db.update(commercialDossiers).set({
    legacyQuoteRequestId: input.legacyQuoteRequestId ?? null,
    legacyCustomerOrderId: input.legacyCustomerOrderId ?? null,
    legacyOrderId: input.legacyOrderId ?? null,
    updatedAt: new Date(),
  }).where(eq(commercialDossiers.id, input.dossierId)).returning();
  if (!updated) return { ok: false as const, error: "Dossier introuvable." };
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_dossier.legacy_linked",
    entity: "commercial_dossier", entityId: input.dossierId,
    after: {
      legacyQuoteRequestId: input.legacyQuoteRequestId ?? null,
      legacyCustomerOrderId: input.legacyCustomerOrderId ?? null,
      legacyOrderId: input.legacyOrderId ?? null,
    },
  });
  return { ok: true as const, dossier: updated };
}

// ── Prévisualisation, envoi groupé isolé, après-vente (#81/#85/#160) ─────────

/** Prévisualisation du modèle d'offre : mêmes données que le PDF, sans envoi ni écriture. */
export function previewOfferModel(input: {
  reference: string;
  customerName: string;
  customerEmail: string;
  customerCompany?: string | null;
  customerAddress?: string | null;
  locale?: string | null;
  currency: string;
  lines: Array<{ productCode: string; productName: string; quantity: number; unitPrice: string }>;
  shippingAmount?: string | null;
  taxAmount?: string | null;
  validUntil?: string | null;
  customerMessage?: string | null;
}) {
  const totals = offerTotals(input.lines, input.shippingAmount, input.taxAmount);
  const c = copyFor(input.locale);
  return {
    reference: input.reference,
    locale: normalizeLocale(input.locale),
    currency: input.currency,
    subtotal: totals.subtotal,
    total: totals.total,
    validUntil: input.validUntil ?? null,
    customerMessage: input.customerMessage ?? null,
    labels: {
      offer: c.offer, reference: c.reference, customer: c.customer, code: c.code,
      product: c.product, quantity: c.quantity, unitPrice: c.unitPrice,
      lineTotal: c.lineTotal, total: c.total, validUntil: c.validUntil,
      shipping: c.shipping, tax: c.tax,
    },
    lines: input.lines.map((line) => ({
      ...line,
      lineTotal: formatCents(lineTotalCents(line.unitPrice, line.quantity)),
    })),
  };
}

/**
 * Envoi groupé : chaque offre est traitée isolément (un échec n'interrompt pas
 * les autres, aucun destinataire n'est mélangé). Le résultat par offre est
 * journalisé dans `commercial_notifications`.
 */
export async function publishOfferBatch(input: {
  offerIds: string[];
  actorId: string;
  actorEmail?: string | null;
}) {
  const results: Array<{ offerId: string; ok: boolean; sent: boolean; detail: string | null; number?: string }> = [];
  for (const offerId of input.offerIds) {
    try {
      const result = await publishOfferValidated({ offerId, actorId: input.actorId, actorEmail: input.actorEmail });
      results.push({
        offerId,
        ok: result.ok,
        sent: "sent" in result ? Boolean(result.sent) : false,
        detail: "detail" in result ? (result.detail ?? null) : ("error" in result ? result.error : null),
        number: "number" in result ? result.number : undefined,
      });
    } catch (error) {
      results.push({
        offerId, ok: false, sent: false,
        detail: error instanceof Error ? error.message : "Erreur inattendue.",
      });
    }
  }
  return {
    total: results.length,
    sent: results.filter((r) => r.sent).length,
    failed: results.filter((r) => !r.sent).length,
    results,
  };
}

export async function createAfterSales(input: {
  orderId: string;
  lineId?: string | null;
  kind?: "return" | "repair" | "warranty" | "complaint";
  message?: string | null;
  attachmentReference?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (input.lineId) {
    const [line] = await db.select().from(commercialOrderLines).where(eq(commercialOrderLines.id, input.lineId)).limit(1);
    if (!line || line.orderId !== order.id) return { ok: false as const, error: "Ligne de commande introuvable." };
  }
  const [row] = await db.insert(commercialAfterSales).values({
    orderId: order.id,
    lineId: input.lineId ?? null,
    kind: input.kind ?? "return",
    message: input.message ?? null,
    attachmentReference: input.attachmentReference ?? null,
    status: "open",
    createdBy: input.actorId,
  }).returning();
  await db.insert(commercialOrderEvents).values({
    orderId: order.id, lineId: input.lineId ?? null, type: "after_sales", status: "open",
    note: input.message ?? null, actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.after_sales_created",
    entity: "commercial_after_sales", entityId: row.id,
    after: { kind: row.kind, lineId: row.lineId },
  });
  return { ok: true as const, afterSales: row };
}

export async function updateAfterSales(input: {
  id: string;
  status: "open" | "in_review" | "resolved" | "closed";
  resolution?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [row] = await db.select().from(commercialAfterSales).where(eq(commercialAfterSales.id, input.id)).limit(1);
  if (!row) return { ok: false as const, error: "Demande après-vente introuvable." };
  const now = new Date();
  const [updated] = await db.update(commercialAfterSales).set({
    status: input.status,
    resolution: input.resolution ?? row.resolution,
    closedAt: input.status === "closed" ? now : null,
    updatedAt: now,
  }).where(eq(commercialAfterSales.id, row.id)).returning();
  await db.insert(commercialOrderEvents).values({
    orderId: row.orderId, lineId: row.lineId, type: "after_sales", status: input.status,
    note: input.resolution ?? null, actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.after_sales_updated",
    entity: "commercial_after_sales", entityId: row.id,
    before: { status: row.status }, after: { status: input.status },
  });
  return { ok: true as const, afterSales: updated };
}

export async function listAfterSales(orderId: string) {
  return db.select().from(commercialAfterSales)
    .where(eq(commercialAfterSales.orderId, orderId))
    .orderBy(desc(commercialAfterSales.createdAt));
}

// ── Fonctions pures (testables sans base) ────────────────────────────────────

/**
 * Statut global déduit des lignes : jamais bloqué par une ligne terminée.
 * Sur une ligne stock, `shippedQuantity` compte la sortie de réserve (#162) ;
 * l'expédition réelle est la quantité remise au transporteur (`packed`, issue
 * des colis). Sans colis, une sortie de stock seule ne déclare jamais la
 * commande expédiée.
 */
export function computeOrderStatus(lines: Array<{ quantity: number; shippedQuantity: number; deliveredQuantity: number; status: string; packed?: number }>) {
  if (!lines.length) return "confirmed";
  const shipped = (line: { shippedQuantity: number; packed?: number }) =>
    Math.min(line.shippedQuantity, line.packed ?? line.shippedQuantity);
  const allDelivered = lines.every((line) => line.deliveredQuantity >= line.quantity);
  const allShipped = lines.every((line) => shipped(line) >= line.quantity);
  const anyShipped = lines.some((line) => shipped(line) > 0);
  const anyProgress = lines.some((line) => line.status !== "pending");
  return allDelivered ? "delivered"
    : allShipped && lines.some(line => line.deliveredQuantity > 0) ? "partially_delivered"
    : allShipped ? "shipped"
      : anyShipped ? "partially_shipped"
        : anyProgress ? "in_progress"
          : "confirmed";
}

/** Une ligne en fabrication suit un ordre strict ; une ligne stock peut être allouée puis expédiée. */
export function isLineTransitionAllowed(path: CommercialFulfillmentPath, from: string, to: string) {
  if (from === to) return true;
  const order: readonly string[] = path === "production" ? PRODUCTION_FLOW : STOCK_FLOW;
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a === -1 || b === -1) return false;
  // Une seule étape à la fois : on ne saute ni le contrôle qualité ni l'allocation.
  return b === a + 1;
}

/** Une offre n'est acceptable que si elle est publiée, envoyée, non expirée et la dernière révision. */
export function canAcceptOffer(input: {
  status: string;
  deliveryStatus: string | null;
  validUntil: string | null;
  isLatestRevision: boolean;
  today: string;
}) {
  if (input.status !== "published") return { ok: false as const, reason: "status" as const };
  if (input.deliveryStatus !== "sent" && input.deliveryStatus !== "manual") return { ok: false as const, reason: "not_sent" as const };
  if (!input.isLatestRevision) return { ok: false as const, reason: "superseded" as const };
  if (input.validUntil && input.validUntil < input.today) return { ok: false as const, reason: "expired" as const };
  return { ok: true as const };
}

// ── Validation par rôle habilité, proforma, colis multiples (#81/#85/#162) ───

/**
 * Validation d'une offre par un rôle habilité avant envoi. Un nouvel essai sur
 * une offre déjà validée ne crée pas de doublon : il renvoie l'état existant.
 */
export async function validateOffer(input: {
  offerId: string;
  note?: string | null;
  actorId: string;
  actorEmail?: string | null;
  actorRole: string;
}) {
  if (input.actorRole !== "admin") {
    return { ok: false as const, error: "Rôle non habilité à valider une offre." };
  }
  const [offer] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, input.offerId)).limit(1);
  if (!offer) return { ok: false as const, error: "Offre introuvable." };
  if (offer.status !== "draft") {
    return { ok: false as const, error: "Seul un brouillon peut être validé avant publication." };
  }
  const lines = await db.select({
    productCode: commercialOfferLines.productCode, unitPrice: commercialOfferLines.unitPrice,
  }).from(commercialOfferLines).where(eq(commercialOfferLines.offerId, offer.id));
  const [dossier] = await db.select({ locale: commercialDossiers.locale })
    .from(commercialDossiers).where(eq(commercialDossiers.id, offer.dossierId)).limit(1);
  const error = pricingError(lines, dossier?.locale);
  if (error) return { ok: false as const, error };
  if (offer.validatedAt) {
    return { ok: true as const, already: true, offer };
  }
  const now = new Date();
  const [updated] = await db.update(commercialOffers).set({
    validatedBy: input.actorId, validatedAt: now, validationNote: input.note ?? null, updatedAt: now,
  }).where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.status, "draft"),
    sql`${commercialOffers.validatedAt} is null`,
    sql`date_trunc('milliseconds', ${commercialOffers.updatedAt})=${offer.updatedAt.toISOString()}::timestamptz`,
  )).returning();
  if (!updated) {
    // The other validator can win after both reads. Acknowledge the same
    // approved draft only. Never overwrite a newer draft or emit a second audit.
    const [winner] = await db.select().from(commercialOffers)
      .where(eq(commercialOffers.id, offer.id)).limit(1);
    if (winner?.status === "draft" && winner.validatedAt && winner.revision === offer.revision) {
      return {ok:true as const, already:true as const, offer:winner};
    }
    return { ok: false as const, error: "L'offre a changé entre-temps." };
  }
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_offer.validated",
    entity: "commercial_offer", entityId: offer.id, after: { note: input.note ?? null },
  });
  return { ok: true as const, already: false, offer: updated };
}

/** La publication exige une validation préalable par un rôle habilité. */
export async function publishOfferValidated(input: {
  marks?:MarkChoices;
  offerId: string;
  validUntil?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [offer] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, input.offerId)).limit(1);
  if (!offer) return { ok: false as const, error: "Offre introuvable." };
  if (offer.status === "draft" && !offer.validatedAt) {
    return { ok: false as const, error: "L'offre doit être validée par un rôle habilité avant publication." };
  }
  return publishOffer(input);
}

// Keep the reference on the approved line even if the catalogue is updated.
function documentLines(orderId:string) {
  return db.select({
    ...getTableColumns(commercialOrderLines),
    nsn: commercialOfferLines.nsn, partNumber: commercialOfferLines.partNumber,
  }).from(commercialOrderLines)
    .leftJoin(commercialOfferLines,eq(commercialOfferLines.id,commercialOrderLines.offerLineId))
    .where(eq(commercialOrderLines.orderId, orderId)).orderBy(asc(commercialOrderLines.position));
}

/**
 * Émet une proforma pour une commande : document commercial (acompte, délais)
 * explicitement distinct de la facture fiscale. Numérotation PF-… unique.
 */
export async function issueProforma(input: {
  marks?:MarkChoices;
  orderId: string;
  deliveryTerms?: string | null;
  validUntil?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, order.dossierId)).limit(1);
  if (!dossier) return { ok: false as const, error: "Dossier introuvable." };
  const lines = await documentLines(order.id);
  const [offer] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, order.offerId)).limit(1);
  const number = `PF-${order.reference.replace(/^CMD-/, "")}`;
  const subtotal = lines.reduce((sum, line) => sum + lineTotalCents(line.unitPrice, line.quantity), 0n);
  const shipping = offer?.shippingAmount ?? null;
  // Taxe de l'offre proratisée si la commande ne retient qu'une partie des
  // lignes (refus partiel) ; reprise telle quelle sinon (#218).
  const offerSubtotal = offer ? priceCents(offer.subtotal) : 0n;
  const offerTax = offer?.taxAmount ? priceCents(offer.taxAmount) : 0n;
  const taxCents = offerSubtotal > 0n && subtotal !== offerSubtotal
    ? (offerTax * subtotal + offerSubtotal / 2n) / offerSubtotal
    : offerTax;
  const tax = offer?.taxAmount ? formatCents(taxCents) : null;
  const total = subtotal + (shipping ? priceCents(shipping) : 0n) + taxCents;
  const pdf = buildInvoicePdf({
    ...await documentProfile(input.actorId,input.marks,"proforma"),
    reference: number,
    date: turkeyToday(),
    customerName: dossier.customerName,
    customerEmail: dossier.customerEmail,
    customerCompany: dossier.customerCompany,
    customerAddress: dossier.customerAddress,
    status: "PROFORMA",
    orderReference: order.reference, validUntil: input.validUntil,
    subtotal: formatCents(subtotal), shippingAmount: shipping, taxAmount: tax,
    customerCountry: dossier.customerCountry, customerTaxId: dossier.customerTaxId, customerTaxOffice: dossier.customerTaxOffice,
    note: input.deliveryTerms ?? null,
    lines: lines.map((line) => ({
      nsn: line.nsn, partNumber: line.partNumber,
      productCode: line.productCode, productName: line.productName,
      quantity: line.quantity, unitPrice: line.unitPrice,
      targetDate: line.targetDate,
      lineTotal: formatCents(lineTotalCents(line.unitPrice, line.quantity)),
    })),
    locale: dossier.locale,
    currency: order.currency,
    totalAmount: formatCents(total),
  }).toString("base64");
  const [proforma] = await db.insert(commercialProformas).values({
    orderId: order.id, number, currency: order.currency,
    subtotal: formatCents(subtotal), shippingAmount: shipping, taxAmount: tax,
    total: formatCents(total), deliveryTerms: input.deliveryTerms ?? null,
    validUntil: input.validUntil ?? null, pdfBase64: pdf, issuedBy: input.actorId,
  }).onConflictDoNothing({ target: commercialProformas.number }).returning();
  if (!proforma) return {ok:false as const, error:"Proforma déjà émise. Rechargez le dossier."};
  await db.insert(commercialOrderEvents).values({
    orderId: order.id, type: "proforma", status: "issued",
    note: `Proforma ${number} émise (document commercial, non fiscal).`,
    actorId: input.actorId, actorEmail: input.actorEmail ?? null,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.proforma_issued",
    entity: "commercial_proforma", entityId: proforma.id, after: { number, total: formatCents(total) },
  });
  const sent = await dispatchDocument({kind:"proforma",id:proforma.id,dossierId:dossier.id,orderId:order.id,
    recipient:dossier.customerEmail,locale:dossier.locale,reference:order.reference,number,pdf,filename:invoiceFilename(number)});
  return { ok: true as const, proforma, sent };
}

export async function listProformas(orderId: string) {
  return db.select().from(commercialProformas)
    .where(eq(commercialProformas.orderId, orderId))
    .orderBy(desc(commercialProformas.createdAt));
}

/**
 * Expédition multi-colis : chaque colis porte ses lignes et quantités. Les
 * quantités expédiées sont cumulées par ligne ; le reliquat reste visible.
 */
export async function shipmentDocument(shipmentId:string, access:{customerEmail:string}|{admin:true}) {
  const [row] = await db.select({
    carrier: commercialShipments.carrier,
    pdf: commercialPackingLists.pdfBase64, number: commercialPackingLists.number,
    recipient:commercialPackingLists.recipient, locale:commercialPackingLists.locale,
    orderId:commercialOrders.id, dossierId:commercialOrders.dossierId, reference:commercialOrders.reference,
    email:commercialDossiers.customerEmail,
  }).from(commercialPackingLists)
    .innerJoin(commercialShipments,eq(commercialShipments.id,commercialPackingLists.shipmentId))
    .innerJoin(commercialOrders,eq(commercialOrders.id,commercialShipments.orderId))
    .innerJoin(commercialDossiers,eq(commercialDossiers.id,commercialOrders.dossierId))
    .where(eq(commercialPackingLists.shipmentId,shipmentId)).limit(1);
  if (!row) return null;
  const owner=row.email.trim().toLowerCase();
  if (!owner || row.recipient.trim().toLowerCase()!==owner ||
      ("customerEmail" in access && owner!==access.customerEmail.trim().toLowerCase())) return null;
  return {...row,fileName:packingListFilename(row.number)};
}

export async function deliverShipmentDocument(shipmentId:string) {
  const doc = await shipmentDocument(shipmentId,{admin:true});
  if (!doc) return null;
  return dispatchDocument({...doc,id:shipmentId,kind:"packing",filename:doc.fileName});
}

// Separate, stable UUIDv8 per shipment. Never vary the claim with the
// address: a second operator cannot redirect an archived packing list.
function carrierClaim(shipmentId: string) {
  const hex = createHash("sha256").update("carrier-packing:" + shipmentId.toLowerCase()).digest("hex");
  return [hex.slice(0,8), hex.slice(8,12), "8" + hex.slice(13,16),
    "a" + hex.slice(17,20), hex.slice(20,32)].join("-");
}

export async function carrierDelivery(shipmentId: string) {
  const t = commercialNotifications;
  const [row] = await db.select({ recipient: t.recipient, status: t.status }).from(t)
    .where(and(eq(t.id, carrierClaim(shipmentId)), eq(t.template, "shipment_carrier_packing_list"))).limit(1);
  return row ?? null;
}

export async function sendCarrierPacking(input: {
  shipmentId: string; recipient: string; carrier: string; confirmed: true;
  actorId: string; actorEmail?: string | null;
}) {
  const doc = await shipmentDocument(input.shipmentId, { admin: true });
  const recipient = input.recipient.trim().toLowerCase();
  if (!doc?.carrier?.trim() || doc.carrier.trim() !== input.carrier.trim() || input.confirmed !== true
      || !recipient || recipient === doc.email.trim().toLowerCase()) return { outcome: "invalid" as const };
  const id = carrierClaim(input.shipmentId);
  const existing = await carrierDelivery(input.shipmentId);
  if (existing && existing.recipient !== recipient) return { outcome: "locked" as const };
  // The only attachment comes from the archived price-free packing list.
  // Never use the order PDF, a supplied file, a client address or a CC.
  const sent = await dispatchDocument({
    id, carrierCopy: true, kind: "packing", recipient, orderId: doc.orderId, dossierId: doc.dossierId,
    number: doc.number, reference: doc.reference, locale: doc.locale, pdf: doc.pdf, filename: doc.fileName,
  });
  const state = await carrierDelivery(input.shipmentId);
  const outcome = state && state.recipient !== recipient ? "locked" as const :
    sent ? "sent" as const : state?.status === "sending" ? "sending" as const : "failed" as const;
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_order.carrier_packing",
    entity: "commercial_shipment", entityId: input.shipmentId, after: { number: doc.number, notificationId: id, outcome },
  });
  return { outcome };
}

export async function retryProforma(proformaId:string) {
  const [row] = await db.select({
    pdf: commercialProformas.pdfBase64, number:commercialProformas.number, reference:commercialOrders.reference,
    orderId:commercialOrders.id, dossierId:commercialOrders.dossierId, recipient:commercialDossiers.customerEmail,
    locale:commercialDossiers.locale,
  }).from(commercialProformas)
    .innerJoin(commercialOrders,eq(commercialOrders.id,commercialProformas.orderId))
    .innerJoin(commercialDossiers,eq(commercialDossiers.id,commercialOrders.dossierId))
    .where(eq(commercialProformas.id,proformaId)).limit(1);
  if (!row?.pdf) return false;
  return dispatchDocument({...row,pdf:row.pdf,id:proformaId,kind:"proforma",filename:invoiceFilename(row.number)});
}

export type ParcelLine = {orderLineId:string;quantity:number};
export function parcelContents(
  orderLines: Array<Pick<typeof commercialOrderLines.$inferSelect,"id"|"quantity"|"productName"|"productCode"|"shippedQuantity"|"fulfillmentPath"|"status"> & {nsn?:string|null;partNumber?:string|null}>,
  packed: Map<string, number>, requested: ParcelLine[],
) {
  const seen = new Set<string>();
  if(!requested.length) return null;
  const contents = [];
  for(const item of requested){
    const line = orderLines.find(l=>l.id===item.orderLineId);
    if(!line || seen.has(line.id) || !Number.isSafeInteger(item.quantity) || item.quantity<=0) return null;
    seen.add(line.id);
    const previous = packed.get(line.id) ?? 0;
    // A stock issue already increments shippedQuantity. Linking those pieces
    // to their parcel must never debit them a second time.
    const available = line.fulfillmentPath==="stock" ? line.shippedQuantity :
      ["ready","shipped"].includes(line.status) ? line.quantity : line.shippedQuantity;
    if (previous+item.quantity > Math.min(line.quantity,available)) return null;
    contents.push({ productCode:line.productCode,productName:line.productName,quantity:item.quantity,
      nsn:line.nsn, partNumber:line.partNumber });
  }
  return contents;
}


async function packedByLine(orderId:string) {
  const rows=await db.select({id:commercialShipmentLines.orderLineId,quantity:sql<number>`sum(${commercialShipmentLines.quantity})::int`})
    .from(commercialShipmentLines)
    .innerJoin(commercialOrderLines,eq(commercialOrderLines.id,commercialShipmentLines.orderLineId))
    .innerJoin(commercialShipments,eq(commercialShipments.id,commercialShipmentLines.shipmentId))
    .where(and(eq(commercialOrderLines.orderId,orderId),eq(commercialShipments.orderId,orderId),
      ne(commercialShipments.status,"cancelled"))).groupBy(commercialShipmentLines.orderLineId);
  return new Map(rows.map(row=>[row.id,Number(row.quantity)]));
}

async function archivedShipments(ids:string[]){
  const rows=ids.length ? await db.select({id:commercialPackingLists.shipmentId}).from(commercialPackingLists)
    .where(inArray(commercialPackingLists.shipmentId,ids)) : [];
  return new Set(rows.map(r=>r.id));
}

export async function createShipmentWithLines(input: {
  marks?:MarkChoices;
  orderId:string;
  carrier?:string|null;
  trackingNumber?:string|null;
  shippedAt?:string|null;
  proofReference?:string|null;
  note?:string|null;
  packages?:number;
  incoterm?:string|null;
  grossWeightKg?:string|null;
  dimensions?:string|null;
  netWeightKg?:string|null;
  lines:ParcelLine[];
  actorId:string;
  actorEmail?:string|null;
}) {
  const [order] = await db.select().from(commercialOrders).where(eq(commercialOrders.id,input.orderId)).limit(1);
  if (!order || ["cancelled","delivered"].includes(order.status)) return { ok:false as const,error:"Commande introuvable ou clôturée." };
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id,order.dossierId)).limit(1);
  if (!dossier?.customerEmail) return { ok:false as const,error:"Coordonnées du destinataire manquantes." };
  const lines = await documentLines(order.id);
  const packed = await packedByLine(order.id);
  const contents = parcelContents(lines,packed,input.lines);
  if (!contents) return { ok:false as const,error:"Vérifiez les lignes disponibles, les quantités et les colis déjà expédiés." };
  const now=new Date();
  const shippedAt=input.shippedAt ? new Date(input.shippedAt) : now;
  if (!Number.isFinite(shippedAt.getTime()) || (input.netWeightKg && input.grossWeightKg && Number(input.netWeightKg)>Number(input.grossWeightKg)))
    return {ok:false as const,error:"Date ou poids invalide."};
  const shipmentId=randomUUID();
  const number="PL-"+order.reference.replace(/^CMD-/,"")+"-"+shipmentId.slice(0,8).toUpperCase();
  const pdfBase64=buildPackingListPdf({
    ...await documentProfile(input.actorId,input.marks,"packing"),
    number,date:shippedAt.toISOString().slice(0,10),orderReference:order.reference,customerName:dossier.customerName,
    customerCompany:dossier.customerCompany,customerAddress:dossier.customerAddress,customerCountry:dossier.customerCountry,
    locale:dossier.locale,currency:order.currency,lines:contents,partnerType:"carrier",partnerName:input.carrier || "—",
    trackingNumber:input.trackingNumber,packages:input.packages ?? 1,incoterm:input.incoterm,
    grossWeightKg:input.grossWeightKg,netWeightKg:input.netWeightKg,dimensions:input.dimensions,
  }).toString("base64");
  // Serialize parcels for the same order. Check each snapshot AFTER taking
  // the lock, so concurrent validation cannot overpack a line.
  const ids=input.lines.map(l=>l.orderLineId);
  const guards=input.lines.map(item=>{
    const line=lines.find(l=>l.id===item.orderLineId)!;
    return sql`exists (select 1 from commercial_order_lines l where l.id=${line.id}::uuid and l.order_id=o.id
      and l.quantity=${line.quantity} and l.shipped_quantity=${line.shippedQuantity} and l.status=${line.status}
      and l.fulfillment_path=${line.fulfillmentPath}
      and (select coalesce(sum(s.quantity),0) from commercial_shipment_lines s where s.order_line_id=l.id)=${packed.get(line.id)??0})`;
  });
  const validOrder=sql`(select o.id from commercial_orders o where o.id=${order.id}::uuid
    and o.status not in ('delivered','cancelled') and ${sql.join(guards,sql` and `)})`;
  const total=sql`(select sum(s.quantity)::int from commercial_shipment_lines s where s.order_line_id=commercial_order_lines.id)`;
  let shipment: typeof commercialShipments.$inferSelect;
  try {
    const [,,[created]]=await atomic(d=>[
      d.select({id:commercialOrders.id}).from(commercialOrders).where(eq(commercialOrders.id,order.id)).for("update"),
      d.select({id:commercialOrderLines.id}).from(commercialOrderLines).where(inArray(commercialOrderLines.id,ids)).for("update"),
      d.insert(commercialShipments).values({
        id:shipmentId,orderId:validOrder,carrier:input.carrier??null,trackingNumber:input.trackingNumber??null,shippedAt,
        proofReference:input.proofReference??null,status:"in_transit",note:input.note??null,
      }).returning(),
      d.insert(commercialShipmentLines).values(input.lines.map(item=>({...item,shipmentId}))),
      d.insert(commercialPackingLists).values({shipmentId,number,recipient:dossier.customerEmail,locale:dossier.locale,pdfBase64}),
      d.update(commercialOrderLines).set({
        shippedQuantity:sql`greatest(shipped_quantity,${total})`,
        status:sql`case when ${total}>=quantity then 'shipped' else status end`,updatedAt:now,
      }).where(inArray(commercialOrderLines.id,ids)),
      d.insert(commercialOrderEvents).values({
        orderId:order.id,type:"shipment",status:"in_transit",note:[input.carrier,input.trackingNumber].filter(Boolean).join(" · ")||null,
        actorId:input.actorId,actorEmail:input.actorEmail??null,
      }),
    ]);
    shipment=created;
  } catch(error){
    // A stale snapshot makes validOrder NULL. The NOT NULL constraint
    // rolls back the complete batch, including its document.
    const cause=(error as {cause?:{code?:string;column?:string}}).cause;
    if(cause?.code==="23502" && cause.column==="order_id") return {ok:false as const,error:"Commande modifiée. Actualisez les quantités."};
    throw error;
  }
  await writeAudit({actorId:input.actorId,actorEmail:input.actorEmail,action:"commercial_order.shipment_created",
    entity:"commercial_shipment",entityId:shipmentId,after:{number,lines:input.lines,carrier:input.carrier??null,trackingNumber:input.trackingNumber??null}});
  await refreshOrderStatus(order.id);
  const sent=await dispatchDocument({kind:"packing",id:shipmentId,orderId:order.id,dossierId:dossier.id,reference:order.reference,
    number,recipient:dossier.customerEmail,locale:dossier.locale,pdf:pdfBase64,filename:packingListFilename(number)});
  return {ok:true as const,shipment,sent};
}

/** Reliquat par ligne : ce qui reste à expédier, sans bloquer les lignes terminées. */
export function computeBackorder(lines: Array<{ quantity: number; shippedQuantity: number; deliveredQuantity: number }>) {
  return lines.map((line) => ({
    quantity: line.quantity,
    shipped: line.shippedQuantity,
    delivered: line.deliveredQuantity,
    remainingToShip: Math.max(0, line.quantity - line.shippedQuantity),
    remainingToDeliver: Math.max(0, line.shippedQuantity - line.deliveredQuantity),
  }));
}

/**
 * Reprise d'envoi : une offre publiée dont l'e-mail a échoué peut être
 * renvoyée sans créer de nouvelle révision. Un envoi confirmé reste intact.
 */
export async function resendOffer(input: { offerId: string; actorId: string; actorEmail?: string | null }) {
  const [offer] = await db.select().from(commercialOffers).where(eq(commercialOffers.id, input.offerId)).limit(1);
  if (!offer) return { ok: false as const, error: "Offre introuvable." };
  if (offer.status !== "published") {
    return { ok: false as const, error: "Seule une offre publiée peut être renvoyée." };
  }
  const [dossier] = await db.select().from(commercialDossiers).where(eq(commercialDossiers.id, offer.dossierId)).limit(1);
  if (!dossier) return { ok: false as const, error: "Dossier introuvable." };
  const lines = await db.select().from(commercialOfferLines)
    .where(eq(commercialOfferLines.offerId, offer.id)).orderBy(asc(commercialOfferLines.position));
  const token = newToken();
  const expires = new Date(Date.now() + 30 * 86_400_000);
  if (!offer.pdfBase64 || isPastDocumentValidity(offer.validUntil)) {
    return {ok:false as const, error:"Document absent ou offre expirée. Préparez une nouvelle révision."};
  }
  const claim=hashToken(token);
  const [reserved] = await db.update(commercialOffers).set({
    tokenHash:claim, tokenExpiresAt:expires, deliveryStatus:"sending", updatedAt:new Date(),
  }).where(and(eq(commercialOffers.id,offer.id),eq(commercialOffers.status,"published"),
    sql`(${commercialOffers.deliveryStatus}='failed' or
      (${commercialOffers.deliveryStatus}='sending' and ${commercialOffers.updatedAt}<now()-interval '15 minutes'))`,
    sql`(${commercialOffers.sentTo} is null or ${commercialOffers.sentTo}=${dossier.customerEmail})`,
  )).returning({id:commercialOffers.id});
  if (!reserved) return {ok:false as const,error:"Envoi déjà confirmé, en cours ou destinataire modifié."};
  const link = `${siteUrl()}/offre-commerciale/${token}`;
  const c = copyFor(dossier.locale);
  const mail = await sendMail({
    to: dossier.customerEmail,
    subject: `${c.offer} ${offer.number} — ${dossier.reference}`,
    html: offerMailHtml({ dossier, offer, lines, link }),
    pdf: offer.pdfBase64 ?? undefined,
    pdfFilename: invoiceFilename(offer.number),
  });
  const now = new Date();
  await db.update(commercialOffers).set({
    sentAt: mail.sent ? now : offer.sentAt, sentTo: dossier.customerEmail,
    deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail,
    messageId: mail.messageId ?? offer.messageId, updatedAt: now,
  }).where(and(eq(commercialOffers.id, offer.id), eq(commercialOffers.tokenHash, claim)));
  await logNotification({
    dossierId: dossier.id, recipient: dossier.customerEmail, template: "offer_resent",
    locale: dossier.locale, status: mail.sent ? "sent" : "failed", detail: mail.detail,
  });
  await writeAudit({
    actorId: input.actorId, actorEmail: input.actorEmail, action: "commercial_offer.resent",
    entity: "commercial_offer", entityId: offer.id, after: { sent: mail.sent, detail: mail.detail },
  });
  return { ok: mail.sent, sent: mail.sent, detail: mail.detail, link: mail.sent ? link : null };
}
