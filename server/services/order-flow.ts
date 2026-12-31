// ── Parcours de commande client de bout en bout ───────────────────────────────
// 1. Réception d'une commande (saisie admin)            → statut `received`
// 2. Envoi de l'offre par e-mail (PDF + lien)           → `offer_sent`
// 3. Acceptation par le client via lien signé           → `accepted`
// 4. Envoi de la proforma (PDF + lien de signature)     → `proforma_sent`
// 5. Signature de la proforma par le client             → `proforma_signed`
// 6. Émission de la facture via e-Fatura GİB + e-mail   → `invoiced`
//
// Règle absolue : un envoi n'est marqué « envoyé » que si le transport SMTP
// (VDS) confirme ; une facture n'est marquée « émise » que si le fournisseur
// e-Fatura répond par un succès explicite. Aucune simulation.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { customerOrderDocuments, customerOrders, type CustomerOrderLine } from "../../drizzle/schema";
import { atomic, db, type AppDB } from "../_core/db";
import { env } from "../_core/env";
import { buildInvoicePdf, invoiceFilename } from "./invoice-pdf";
import { documentProfile } from "./trade-profile";
import { localReady, submitLocal } from "./vds-mail";
import { issueEfatura } from "./efatura";
import { mailPreferences } from "./email";
import { writeAudit, findUserIdByEmail } from "../db";
import { readStoredSettings } from "../cms";
import { sendPushToAdmins, sendPushToUser, orderInvoicePushContent, orderStepPushContent } from "./fcm";
import { customerOrderTarget } from "./customer-order-target";
import { isPastDocumentValidity } from "./document-validity";

export type OrderStatus =
  | "received" | "offer_sent" | "accepted" | "proforma_sent" | "proforma_signed" | "invoiced";

export type OrderDocKind = "offer" | "proforma" | "invoice";

type OrderEmailLocale = "tr" | "fr" | "en" | "ar" | "ru" | "uk";
const orderEmailCopy: Record<OrderEmailLocale, {
  offer: string; offerIntro: string; acceptOffer: string; acceptedSubject: string; acceptedTitle: string; acceptedNext: string;
  proforma: string; proformaIntro: string; signProforma: string; signedSubject: string; signedTitle: string; signedNext: string;
  invoice: string; invoiceSubject: string; invoiceIntro: (uuid: string) => string;
  reference: string; customer: string; code: string; product: string; quantity: string; unitPrice: string; lineTotal: string; total: string; validUntil: string; attachment: string;
  expiredDocument: string;
}> = {
  tr: {
    offer: "Teklifiniz", offerIntro: "Siparişiniz için teklifimizi inceleyip çevrim içi olarak kabul edebilirsiniz.", acceptOffer: "Teklifi kabul et",
    acceptedSubject: "Teklif kabul edildi", acceptedTitle: "Teklif kabul edildi", acceptedNext: "Şimdi proforma gönderilebilir.",
    proforma: "Proforma faturanız", proformaIntro: "Siparişinizi onaylamak için ekteki proformayı imzalayın.", signProforma: "Proformayı imzala",
    signedSubject: "Proforma imzalandı", signedTitle: "Proforma imzalandı", signedNext: "Şimdi e-Fatura faturası düzenlenebilir.",
    invoice: "Elektronik faturanız", invoiceSubject: "Fatura", invoiceIntro: uuid => `Faturanız e-Fatura (GİB) sistemi üzerinden düzenlendi. UUID: ${uuid}`,
    reference: "Referans", customer: "Müşteri", code: "Parça no.", product: "Ürün", quantity: "Miktar", unitPrice: "Birim fiyat", lineTotal: "Satır toplamı", total: "Toplam", validUntil: "Geçerlilik tarihi", attachment: "PDF belge bu e-postaya eklenmiştir.", expiredDocument: "Bu belgenin geçerlilik tarihi geçti. Lütfen güncel bir teklif isteyin.",
  },
  fr: {
    offer: "Votre offre", offerIntro: "Voici notre offre pour votre demande. Vous pouvez l’accepter en ligne.", acceptOffer: "Accepter l’offre",
    acceptedSubject: "Offre acceptée", acceptedTitle: "Offre acceptée", acceptedNext: "La proforma peut maintenant être envoyée.",
    proforma: "Votre facture proforma", proformaIntro: "Veuillez signer la proforma jointe pour confirmer votre commande.", signProforma: "Signer la proforma",
    signedSubject: "Proforma signée", signedTitle: "Proforma signée", signedNext: "La facture e-Fatura peut maintenant être émise.",
    invoice: "Votre facture électronique", invoiceSubject: "Facture", invoiceIntro: uuid => `Votre facture a été émise via le système e-Fatura (GİB). UUID : ${uuid}`,
    reference: "Référence", customer: "Client", code: "Réf.", product: "Produit", quantity: "Qté", unitPrice: "Prix unitaire", lineTotal: "Sous-total", total: "Total", validUntil: "Valable jusqu’au", attachment: "Le document PDF est joint à cet e-mail.", expiredDocument: "La date de validité de ce document est dépassée. Demandez une offre actualisée.",
  },
  en: {
    offer: "Your quotation", offerIntro: "Here is our quotation for your request. You can accept it online.", acceptOffer: "Accept quotation",
    acceptedSubject: "Quotation accepted", acceptedTitle: "Quotation accepted", acceptedNext: "The proforma can now be sent.",
    proforma: "Your proforma invoice", proformaIntro: "Please sign the attached proforma to confirm your order.", signProforma: "Sign proforma",
    signedSubject: "Proforma signed", signedTitle: "Proforma signed", signedNext: "The e-Fatura invoice can now be issued.",
    invoice: "Your electronic invoice", invoiceSubject: "Invoice", invoiceIntro: uuid => `Your invoice was issued through e-Fatura (GİB). UUID: ${uuid}`,
    reference: "Reference", customer: "Customer", code: "Part no.", product: "Product", quantity: "Qty", unitPrice: "Unit price", lineTotal: "Line total", total: "Total", validUntil: "Valid until", attachment: "The PDF document is attached to this email.", expiredDocument: "This document has passed its validity date. Please request an updated quotation.",
  },
  ar: {
    offer: "عرض السعر الخاص بكم", offerIntro: "نرفق عرض السعر لطلبكم. يمكنكم قبوله عبر الإنترنت.", acceptOffer: "قبول العرض",
    acceptedSubject: "تم قبول عرض السعر", acceptedTitle: "تم قبول عرض السعر", acceptedNext: "يمكن الآن إرسال الفاتورة الأولية.",
    proforma: "الفاتورة الأولية الخاصة بكم", proformaIntro: "يرجى توقيع الفاتورة الأولية المرفقة لتأكيد طلبكم.", signProforma: "توقيع الفاتورة الأولية",
    signedSubject: "تم توقيع الفاتورة الأولية", signedTitle: "تم توقيع الفاتورة الأولية", signedNext: "يمكن الآن إصدار فاتورة e-Fatura.",
    invoice: "فاتورتكم الإلكترونية", invoiceSubject: "فاتورة", invoiceIntro: uuid => `تم إصدار فاتورتكم عبر نظام e-Fatura (GİB). UUID: ${uuid}`,
    reference: "المرجع", customer: "العميل", code: "رقم القطعة", product: "المنتج", quantity: "الكمية", unitPrice: "سعر الوحدة", lineTotal: "إجمالي البند", total: "الإجمالي", validUntil: "صالحة حتى", attachment: "مستند PDF مرفق بهذه الرسالة.", expiredDocument: "انتهت صلاحية هذا المستند. يُرجى طلب عرض سعر مُحدّث.",
  },
  ru: {
    offer: "Ваше предложение", offerIntro: "Направляем предложение по вашему запросу. Его можно принять онлайн.", acceptOffer: "Принять предложение",
    acceptedSubject: "Предложение принято", acceptedTitle: "Предложение принято", acceptedNext: "Теперь можно отправить проформу.",
    proforma: "Ваш счёт-проформа", proformaIntro: "Подпишите приложенную проформу, чтобы подтвердить заказ.", signProforma: "Подписать проформу",
    signedSubject: "Проформа подписана", signedTitle: "Проформа подписана", signedNext: "Теперь можно выставить счёт e-Fatura.",
    invoice: "Ваш электронный счёт", invoiceSubject: "Счёт", invoiceIntro: uuid => `Счёт выставлен через систему e-Fatura (GİB). UUID: ${uuid}`,
    reference: "Номер", customer: "Клиент", code: "Код детали", product: "Товар", quantity: "Кол-во", unitPrice: "Цена за единицу", lineTotal: "Итого по позиции", total: "Итого", validUntil: "Действует до", attachment: "Документ PDF приложен к этому письму.", expiredDocument: "Срок действия документа истёк. Запросите обновлённое предложение.",
  },
  uk: {
    offer: "Ваша пропозиція", offerIntro: "Надсилаємо пропозицію за вашим запитом. Її можна прийняти онлайн.", acceptOffer: "Прийняти пропозицію",
    acceptedSubject: "Пропозицію прийнято", acceptedTitle: "Пропозицію прийнято", acceptedNext: "Тепер можна надіслати проформу.",
    proforma: "Ваш рахунок-проформа", proformaIntro: "Підпишіть додану проформу, щоб підтвердити замовлення.", signProforma: "Підписати проформу",
    signedSubject: "Проформу підписано", signedTitle: "Проформу підписано", signedNext: "Тепер можна виставити рахунок e-Fatura.",
    invoice: "Ваш електронний рахунок", invoiceSubject: "Рахунок", invoiceIntro: uuid => `Рахунок виставлено через систему e-Fatura (GİB). UUID: ${uuid}`,
    reference: "Номер", customer: "Клієнт", code: "Код деталі", product: "Товар", quantity: "К-сть", unitPrice: "Ціна за одиницю", lineTotal: "Сума за позицією", total: "Разом", validUntil: "Дійсний до", attachment: "Документ PDF додано до цього листа.", expiredDocument: "Строк дії документа минув. Запитайте оновлену пропозицію.",
  },
};

function orderLocale(locale: string): OrderEmailLocale {
  const normalized = locale.trim().toLowerCase();
  return (Object.keys(orderEmailCopy) as OrderEmailLocale[]).includes(normalized as OrderEmailLocale)
    ? normalized as OrderEmailLocale : "fr";
}

function orderCopy(locale: string) {
  return orderEmailCopy[orderLocale(locale)];
}

function emailDirection(locale: string) {
  return orderLocale(locale) === "ar" ? "rtl" : "ltr";
}

const SITE = () => env.config("SITE_URL", "https://semelsavunma.com").replace(/\/$/, "");

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newToken() {
  return randomBytes(32).toString("hex");
}

function esc(v: string) {
  return v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function orderTotal(items: CustomerOrderLine[]): string {
  const cents = items.reduce((sum, line) => sum + priceCents(line.unitPrice) * BigInt(Math.max(1, Math.trunc(line.quantity))), 0n);
  return formatCents(cents);
}

function priceCents(value: string): bigint {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return 0n;
  return BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
}

function formatCents(cents: bigint): string {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

function itemTotal(line: CustomerOrderLine): string {
  return formatCents(priceCents(line.unitPrice) * BigInt(Math.max(1, Math.trunc(line.quantity))));
}

function orderReference(): string {
  const year = new Date().getUTCFullYear();
  return `CMD-${year}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

function docNumber(kind: OrderDocKind, reference: string): string {
  const prefix = kind === "offer" ? "OFF" : kind === "proforma" ? "PRO" : "FAC";
  return `${prefix}-${reference.replace(/^CMD-/, "")}`;
}

async function nextOfferNumber(orderId: string, reference: string): Promise<string> {
  const previous = await db.select({ id: customerOrderDocuments.id }).from(customerOrderDocuments)
    .where(and(eq(customerOrderDocuments.orderId, orderId), eq(customerOrderDocuments.kind, "offer")));
  return `${docNumber("offer", reference)}-R${previous.length + 1}`;
}

// ── Lecture ──────────────────────────────────────────────────────────────────

export async function listCustomerOrders(filter?: { status?: string; term?: string }) {
  const rows = await db.select().from(customerOrders).orderBy(desc(customerOrders.createdAt)).limit(200);
  return rows.filter((r) => {
    if (filter?.status && r.status !== filter.status) return false;
    if (filter?.term) {
      const t = filter.term.toLowerCase();
      if (!r.reference.toLowerCase().includes(t) && !r.customerName.toLowerCase().includes(t) && !r.customerEmail.toLowerCase().includes(t)) return false;
    }
    return true;
  });
}

export async function getCustomerOrder(id: string) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, id)).limit(1);
  if (!order) return null;
  const docs = await db.select().from(customerOrderDocuments)
    .where(eq(customerOrderDocuments.orderId, id))
    .orderBy(desc(customerOrderDocuments.createdAt), desc(customerOrderDocuments.id));
  return { ...order, documents: docs };
}

// ── Lecture publique par jeton (lien envoyé au client) ───────────────────────
// Le jeton ne donne accès qu'à un document réellement envoyé, à la dernière
// révision de son type et encore valide. Le parcours commercial versionné a sa
// propre protection (getOfferByToken) ; ici on ferme l'accès du parcours
// historique sans toucher à l'historique privé (listCustomerOrders,
// getCustomerOrder, documents archivés).

export type PublicTokenProblem =
  | "malformed" | "unknown" | "link_expired" | "not_sent" | "superseded" | "expired";

export type DocumentTokenResult =
  | { ok: true; doc: typeof customerOrderDocuments.$inferSelect; order: typeof customerOrders.$inferSelect }
  | { ok: false; reason: PublicTokenProblem };

/**
 * Lecture publique d'un document par jeton. `unknown`/`malformed` = lien
 * invalide ; `link_expired` = lien révoqué ou périmé ; `not_sent` = document
 * jamais remis au client ; `superseded` = révision remplacée ; `expired` =
 * date de validité dépassée. Aucune donnée n'est renvoyée dans ces cas.
 */
export async function getDocumentByTokenDetailed(token: string): Promise<DocumentTokenResult> {
  if (!/^[a-f0-9]{64}$/.test(token)) return { ok: false, reason: "malformed" };
  // One snapshot for the link, the order lines and the winning revision.
  const [row] = await db.select({
    doc: customerOrderDocuments,
    order: customerOrders,
    latest: sql<boolean>`not exists (
      select 1 from customer_order_documents newer
      where newer.order_id = ${customerOrderDocuments.orderId} and newer.kind = ${customerOrderDocuments.kind}
        and (newer.created_at, newer.id) > (${customerOrderDocuments.createdAt}, ${customerOrderDocuments.id})
    )`,
  }).from(customerOrderDocuments)
    .innerJoin(customerOrders, eq(customerOrders.id, customerOrderDocuments.orderId))
    .where(eq(customerOrderDocuments.tokenHash, hashToken(token))).limit(1);
  if (!row) return { ok: false, reason: "unknown" };
  const { doc, order } = row;
  // An operator can have reopened the order while its old link is being revoked.
  if (order.status === "received") return { ok: false, reason: "superseded" };
  // A delayed email may contain a real token for a revision never approved
  // for this order. This also covers historical rows written before the fix.
  if ((doc.kind === "offer" && !doc.acceptedAt && order.status !== "offer_sent") ||
      (doc.kind === "proforma" && !doc.signedAt && order.status !== "proforma_sent")) {
    return { ok: false, reason: "superseded" };
  }
  if (doc.tokenExpiresAt && doc.tokenExpiresAt.getTime() <= Date.now()) return { ok: false, reason: "link_expired" };
  if (!doc.sentAt || doc.deliveryStatus !== "sent") return { ok: false, reason: "not_sent" };
  if (!row.latest) return { ok: false, reason: "superseded" };
  if (isPastDocumentValidity(doc.validUntil)) return { ok: false, reason: "expired" };
  return { ok: true, doc, order };
}

/** Version courte : `null` dès que la lecture publique est refusée. */
export async function getDocumentByToken(token: string) {
  const result = await getDocumentByTokenDetailed(token);
  return result.ok ? { doc: result.doc, order: result.order } : null;
}

/** Revoke every other public token of the same document kind, in the same
 * transaction as the new document. The order row is locked first, so two
 * simultaneous sends run one after the other and only the last document keeps
 * a usable token. */
function revokeOtherTokens(d: AppDB, orderId: string, kind: OrderDocKind) {
  return d.update(customerOrderDocuments)
    .set({ tokenHash: null, tokenExpiresAt: new Date() })
    .where(and(
      eq(customerOrderDocuments.orderId, orderId),
      eq(customerOrderDocuments.kind, kind),
      sql`${customerOrderDocuments.id} <> (
        select id from customer_order_documents
        where order_id = ${orderId}::uuid and kind = ${kind}
        order by created_at desc, id desc limit 1)`,
    ));
}

// A public decision and an admin recording of the same agreement compete for
// the same rows. Keep the status and the signer together, also on HTTP Postgres.
async function decideDocument(input: {
  kind: "offer" | "proforma"; orderId: string; documentId: string; name: string; ip?: string | null;
} & ({ via: "link"; token: string } | { via: "operator"; kind: "offer" })) {
  const offer = input.kind === "offer";
  const link = input.via === "link"
    ? sql`and d.token_hash = ${hashToken(input.token)}
          and (d.token_expires_at is null or d.token_expires_at > statement_timestamp())`
    : sql``;
  const stamp = offer
    ? sql`accepted_at = now(), accepted_by = ${input.name}, accepted_ip = ${input.ip ?? null}`
    : sql`signed_at = now(), signed_name = ${input.name}, signed_ip = ${input.ip ?? null}`;
  const result = await db.execute(sql`
    with eligible as (
      select d.id from customer_orders o join customer_order_documents d on d.order_id = o.id
      where o.id = ${input.orderId}::uuid and d.id = ${input.documentId}::uuid
        and d.kind = ${input.kind} and o.status = ${offer ? "offer_sent" : "proforma_sent"}
        and d.sent_at is not null and d.delivery_status = 'sent' ${link}
        and ${offer ? sql`d.accepted_at is null` : sql`d.signed_at is null`}
        and (d.valid_until is null or d.valid_until >= (now() at time zone 'Europe/Istanbul')::date)
        and not exists (
          select 1 from customer_order_documents newer
          where newer.order_id = d.order_id and newer.kind = d.kind
            and (newer.created_at, newer.id) > (d.created_at, d.id)
        )
      for update of o, d
    ), decided as (
      update customer_order_documents set ${stamp}
      where id in (select id from eligible) returning order_id
    )
    update customer_orders set status = ${offer ? "accepted" : "proforma_signed"}, updated_at = now()
    where id in (select order_id from decided) returning id
  `);
  return result.rows.length === 1;
}

// ── 1. Réception de la commande ──────────────────────────────────────────────

export async function createCustomerOrder(input: {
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
  items: CustomerOrderLine[];
  note?: string | null;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [row] = await db.insert(customerOrders).values({
    reference: orderReference(),
    customerName: input.customerName,
    customerEmail: input.customerEmail.toLowerCase(),
    customerCompany: input.customerCompany ?? null,
    customerPhone: input.customerPhone ?? null,
    customerAddress: input.customerAddress ?? null,
    customerCountry: input.customerCountry ?? null,
    customerTaxId: input.customerTaxId ?? null,
    customerTaxOffice: input.customerTaxOffice ?? null,
    locale: input.locale ?? "fr",
    currency: input.currency ?? "EUR",
    items: input.items,
    note: input.note ?? null,
    status: "received",
  }).returning();
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.create",
    entity: "customer_order", entityId: row.id, after: { reference: row.reference, total: orderTotal(input.items) } });
  return row;
}

export async function updateCustomerOrderLines(input: {
  orderId: string; items: CustomerOrderLine[]; actorId: string; actorEmail?: string | null;
}) {
  const [before] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!before) return { ok: false as const, error: "Commande introuvable." };
  if (before.status !== "received" && before.status !== "offer_sent") {
    return { ok: false as const, error: "Les lignes ne peuvent plus être modifiées après l’acceptation d’une offre." };
  }
  const now = new Date();
  const [updated] = await db.update(customerOrders)
    .set({ items: input.items, status: "received", updatedAt: now })
    .where(and(eq(customerOrders.id, input.orderId), inArray(customerOrders.status, ["received", "offer_sent"])))
    .returning({ id: customerOrders.id });
  if (!updated) return { ok: false as const, error: "Le dossier a changé entre-temps. Rechargez-le avant de modifier les lignes." };
  await db.update(customerOrderDocuments)
    .set({ tokenHash: null, tokenExpiresAt: now })
    .where(and(eq(customerOrderDocuments.orderId, input.orderId), eq(customerOrderDocuments.kind, "offer"), isNull(customerOrderDocuments.acceptedAt)));
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.lines_updated",
    entity: "customer_order", entityId: input.orderId,
    before: { items: before.items, status: before.status }, after: { items: input.items, status: "received", expiredOffers: true } });
  return { ok: true as const };
}

// ── Transport e-mail réel ────────────────────────────────────────────────────

type MailResult = { sent: boolean; detail: string | null; messageId: string | null };

async function sendMail(payload: { to: string; subject: string; html: string; pdf?: string; pdfFilename?: string; replyTo?: string }): Promise<MailResult> {
  if (!localReady()) {
    return { sent: false, detail: "Messagerie VDS inactive (VDS_MAIL_ENABLED / socket SMTP indisponible).", messageId: null };
  }
  try {
    const id = await submitLocal({ to: [payload.to], subject: payload.subject, html: payload.html, pdf: payload.pdf, pdfFilename: payload.pdfFilename, sales: true, replyTo: payload.replyTo });
    return { sent: true, detail: null, messageId: id };
  } catch (error) {
    return { sent: false, detail: "Remise SMTP non confirmée : " + (error instanceof Error ? error.message : "erreur"), messageId: null };
  }
}

async function pdfFor(actorId:string,order: typeof customerOrders.$inferSelect, kind: OrderDocKind, number: string, amount: string, _validUntil?: string | null, note?: string | null) {
  const data = {
    reference: number,
    date: new Date().toISOString().slice(0, 10),
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerCompany: order.customerCompany,
    customerAddress: order.customerAddress,
    customerCountry: order.customerCountry, customerTaxId: order.customerTaxId,
    customerTaxOffice: order.customerTaxOffice, validUntil: _validUntil, orderReference: order.reference,
    status: kind === "offer" ? "OFFER" : kind === "proforma" ? "PROFORMA" : "INVOICE",
    note: note ?? null,
    lines: order.items.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: itemTotal(l) })),
    locale: order.locale,
    currency: order.currency,
    totalAmount: amount,
  };
  const pdf = buildInvoicePdf({...data,...await documentProfile(actorId,undefined,kind === "offer" ? "quotation" : kind === "proforma" ? "proforma" : "invoice")}).toString("base64");
  return { pdf, filename: invoiceFilename(number) };
}

function mailHtml(opts: { title: string; intro: string; order: typeof customerOrders.$inferSelect; number: string; amount: string; validUntil?: string | null; link?: string; linkLabel?: string; note?: string | null }) {
  const copy = orderCopy(opts.order.locale);
  const rows = opts.order.items.map((l) =>
    `<tr><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(l.productCode)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(l.productName)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${l.quantity}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(l.unitPrice)} ${esc(opts.order.currency)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(itemTotal(l))} ${esc(opts.order.currency)}</td></tr>`).join("");
  return `<div lang="${orderLocale(opts.order.locale)}" dir="${emailDirection(opts.order.locale)}" style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px">
    <div style="padding:16px;background:#102e59;color:#fff"><b>SEMEL SAVUNMA</b> · ${esc(opts.number)}</div>
    <div style="padding:18px;border:1px solid #dfe6ef">
      <h1 style="font-size:20px;margin:0 0 8px">${esc(opts.title)}</h1>
      <p>${esc(opts.intro)}</p>
      <p>${esc(copy.reference)} : <b>${esc(opts.order.reference)}</b> — ${esc(copy.customer)} : ${esc(opts.order.customerName)}</p>
      <table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr><th style="text-align:left;padding:6px 10px">${esc(copy.code)}</th><th style="text-align:left;padding:6px 10px">${esc(copy.product)}</th><th style="text-align:left;padding:6px 10px">${esc(copy.quantity)}</th><th style="text-align:left;padding:6px 10px">${esc(copy.unitPrice)}</th><th style="text-align:left;padding:6px 10px">${esc(copy.lineTotal)}</th></tr></thead><tbody>${rows}</tbody></table>
      <p style="font-size:16px"><b>${esc(copy.total)} : ${esc(opts.amount)} ${esc(opts.order.currency)}</b></p>
      ${opts.validUntil ? `<p>${esc(copy.validUntil)} : ${esc(opts.validUntil)}</p>` : ""}
      ${opts.note ? `<p style="white-space:pre-wrap">${esc(opts.note)}</p>` : ""}
      ${opts.link ? `<p><a href="${esc(opts.link)}" style="display:inline-block;padding:12px 18px;background:#2457a7;color:#fff;text-decoration:none">${esc(opts.linkLabel ?? "Ouvrir")}</a></p>` : ""}
      <p style="font-size:12px;color:#526174">${esc(copy.attachment)}</p>
    </div></div>`;
}

// ── 2. Envoi de l'offre ──────────────────────────────────────────────────────

export async function sendOffer(input: { orderId: string; amount: string; currency?: string; validUntil?: string; note?: string | null; actorId: string; actorEmail?: string | null }) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status !== "received" && order.status !== "offer_sent") return { ok: false as const, error: "Une nouvelle offre n’est possible qu’avant l’acceptation de l’offre ou de la proforma." };
  if (input.currency && input.currency !== order.currency) return { ok: false as const, error: "La devise de l’offre doit correspondre à celle des lignes de la commande." };
  const computedAmount = orderTotal(order.items);
  if (priceCents(input.amount) !== priceCents(computedAmount)) {
    return { ok: false as const, error: `Le total saisi ne correspond pas aux prix des lignes (${computedAmount} ${order.currency}).` };
  }
  let validUntil = input.validUntil;
  if (!validUntil) {
    const settings = await readStoredSettings(["commercial.offerValidityDays"]);
    const configuredDays = Number(settings["commercial.offerValidityDays"] ?? "30");
    const days = Number.isInteger(configuredDays) && configuredDays >= 1 && configuredDays <= 180 ? configuredDays : 30;
    validUntil = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  }
  const copy = orderCopy(order.locale);
  if (isPastDocumentValidity(validUntil)) return { ok: false as const, error: "La date de validité de l’offre doit être aujourd’hui ou plus tard." };

  const number = await nextOfferNumber(order.id, order.reference);
  const token = newToken();
  const expires = new Date(Date.now() + 30 * 86400_000);
  const { pdf } = await pdfFor(input.actorId,order, "offer", number, input.amount, validUntil, input.note);
  const link = `${SITE()}/offre/${token}`;

  const mail = await sendMail({
    to: order.customerEmail,
    subject: `${copy.offer} ${number} — ${order.reference}`,
    html: mailHtml({ title: copy.offer, intro: copy.offerIntro, order, number, amount: input.amount, validUntil, link, linkLabel: copy.acceptOffer, note: input.note }),
    pdf, pdfFilename: invoiceFilename(number),
  });

  const now = new Date();
  const [, [doc], , [statusUpdated]] = await atomic((d) => [
    d.select({ id: customerOrders.id }).from(customerOrders)
      .where(eq(customerOrders.id, order.id)).for("update"),
    d.insert(customerOrderDocuments).values({
      // clock_timestamp() runs after the lock is taken, so a send that waited
      // gets a later revision time than the send that committed before it.
      createdAt: sql`clock_timestamp()`,
      orderId: order.id, kind: "offer", number, tokenExpiresAt: expires,
      tokenHash: mail.sent ? sql`case when exists (select 1 from customer_orders
        where id = ${order.id}::uuid and status in ('received', 'offer_sent'))
        then ${hashToken(token)}::text end` : null,
      amount: input.amount, currency: order.currency, validUntil,
      sentAt: mail.sent ? now : null, sentTo: order.customerEmail,
      deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail, messageId: mail.messageId,
      pdfBase64: pdf,
    }).returning(),
    revokeOtherTokens(d, order.id, "offer"),
    // A slow send must not reopen an order that was accepted while the mail
    // was in flight. The lock protects the status read in the same transaction.
    d.update(customerOrders).set({ status: "offer_sent", updatedAt: now })
      .where(and(
        eq(customerOrders.id, order.id),
        inArray(customerOrders.status, ["received", "offer_sent"]),
        sql`${mail.sent} = true`,
      )).returning(),
  ]);
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.offer",
    entity: "customer_order", entityId: order.id, after: { number, sent: mail.sent, detail: mail.detail } });
  if (mail.sent && !statusUpdated) {
    return { ok: false as const, sent: true, error: "Le dossier a été accepté ou modifié entre-temps : cette offre n’a pas été publiée.",
      detail: mail.detail, documentId: doc.id, number, link: null, smtpConfigured: localReady(), pdf,
      mailto: mailtoLink(order.customerEmail, `Offre ${number} — ${order.reference}`) };
  }
  if (mail.sent) await notifyCustomer(order.customerEmail, order.locale, orderStepPushContent({ reference: order.reference, step: "offer", locale: order.locale, ...await customerOrderTarget(order.id,order.customerEmail) }));
  return { ok: mail.sent, sent: mail.sent, detail: mail.detail, documentId: doc.id, number, link: mail.sent ? link : null,
    smtpConfigured: localReady(), pdf, mailto: mailtoLink(order.customerEmail, `Offre ${number} — ${order.reference}`) };
}

// ── 3. Acceptation de l'offre par le client ──────────────────────────────────

export async function acceptOffer(input: { token: string; name: string; ip?: string | null }) {
  const found = await getDocumentByToken(input.token);
  if (!found || found.doc.kind !== "offer") return { ok: false as const, error: "Lien d'offre invalide ou expiré." };
  if (found.doc.acceptedAt) return { ok: true as const, already: true };
  const now = new Date();
  const copy = orderCopy(found.order.locale);
  const changed = await decideDocument({
    via: "link", kind: "offer", orderId: found.order.id, documentId: found.doc.id,
    token: input.token, name: input.name, ip: input.ip,
  });
  if (!changed) {
    const current = await getDocumentByToken(input.token);
    if (current?.doc.id === found.doc.id && current.doc.acceptedAt) return { ok: true as const, already: true };
    return { ok: false as const, error: "Le document a changé ou a expiré. Rechargez la page." };
  }

  const prefs = await mailPreferences();
  const teamMail = await sendMail({
    to: prefs.recipient || "contact@semelsavunma.com.tr",
    subject: `${copy.acceptedSubject} — ${found.order.reference}`,
    html: `<div lang="${orderLocale(found.order.locale)}" dir="${emailDirection(found.order.locale)}" style="font-family:Helvetica,Arial,sans-serif"><h1>${esc(copy.acceptedTitle)}</h1><p><b>${esc(found.order.reference)}</b> — ${esc(found.order.customerName)} (${esc(found.order.customerEmail)})</p><p>${esc(copy.offer)} ${esc(found.doc.number)} · ${esc(input.name)} · ${now.toISOString()}</p><p>${esc(copy.acceptedNext)}</p></div>`,
  });
  await sendPushToAdmins(orderStepPushContent({ reference: found.order.reference, step: "accepted", locale: "fr", ...await customerOrderTarget(found.order.id,found.order.customerEmail), customerName: found.order.customerName }));
  await writeAudit({ actorId: null, actorEmail: found.order.customerEmail, action: "customer_order.accepted",
    entity: "customer_order", entityId: found.order.id, after: { name: input.name, ip: input.ip ?? null, teamNotified: teamMail.sent } });
  return { ok: true as const, already: false };
}

/** Records an acceptance communicated outside the portal; the audit actor remains the admin. */
export async function recordOfferAcceptance(input: {
  orderId: string; customerName: string; evidence: string; actorId: string; actorEmail?: string | null;
}) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status !== "offer_sent") return { ok: false as const, error: "Seule une offre envoyée et en attente peut être acceptée." };
  const [offer] = await db.select().from(customerOrderDocuments)
    .where(and(eq(customerOrderDocuments.orderId, order.id), eq(customerOrderDocuments.kind, "offer")))
    .orderBy(desc(customerOrderDocuments.createdAt), desc(customerOrderDocuments.id)).limit(1);
  if (!offer || offer.deliveryStatus !== "sent" || !offer.sentAt) {
    return { ok: false as const, error: "Aucune offre envoyée n’est disponible pour cette commande." };
  }
  if (isPastDocumentValidity(offer.validUntil)) return { ok: false as const, error: orderCopy(order.locale).expiredDocument };
  const now = new Date();
  const changed = await decideDocument({
    via: "operator", kind: "offer", orderId: order.id, documentId: offer.id, name: input.customerName.trim(),
  });
  if (!changed) return { ok: false as const, error: "Le dossier a changé. Rechargez-le avant de continuer." };
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.acceptance_recorded_by_admin",
    entity: "customer_order", entityId: order.id,
    after: { offerDocumentId: offer.id, customerName: input.customerName.trim(), evidence: input.evidence.trim(), method: "admin_recorded_external_customer_acceptance", acceptedAt: now.toISOString() } });
  return { ok: true as const, orderId: order.id, documentId: offer.id };
}

// ── 4. Envoi de la proforma ──────────────────────────────────────────────────

export async function sendProforma(input: { orderId: string; amount?: string; validUntil?: string | null; note?: string | null; actorId: string; actorEmail?: string | null }) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status !== "accepted") return { ok: false as const, error: "L’offre doit être acceptée avant l’envoi de la proforma." };
  const copy = orderCopy(order.locale);
  if (input.validUntil && isPastDocumentValidity(input.validUntil)) {
    return { ok: false as const, error: "La date de validité de la proforma doit être aujourd’hui ou plus tard." };
  }

  // Ignore an unaccepted offer left by a send that finished after acceptance.
  const [offer] = await db.select().from(customerOrderDocuments)
    .where(and(
      eq(customerOrderDocuments.orderId, order.id),
      eq(customerOrderDocuments.kind, "offer"),
      isNotNull(customerOrderDocuments.acceptedAt),
    ))
    .orderBy(desc(customerOrderDocuments.acceptedAt), desc(customerOrderDocuments.id)).limit(1);
  if (!offer?.acceptedAt) return { ok: false as const, error: "Aucune offre acceptée n’est enregistrée pour cette commande." };
  const amount = offer.amount ?? orderTotal(order.items);
  if (input.amount && priceCents(input.amount) !== priceCents(amount)) {
    return { ok: false as const, error: "La proforma doit reprendre exactement le total de l’offre acceptée." };
  }
  const number = docNumber("proforma", order.reference);
  const token = newToken();
  const expires = new Date(Date.now() + 30 * 86400_000);
  const { pdf } = await pdfFor(input.actorId,order, "proforma", number, amount, input.validUntil, input.note);
  const link = `${SITE()}/proforma/${token}`;

  const mail = await sendMail({
    to: order.customerEmail,
    subject: `Proforma ${number} — ${order.reference}`,
    html: mailHtml({ title: copy.proforma, intro: copy.proformaIntro, order, number, amount, validUntil: input.validUntil, link, linkLabel: copy.signProforma, note: input.note }),
    pdf, pdfFilename: invoiceFilename(number),
  });

  const now = new Date();
  const [, [doc], , [statusUpdated]] = await atomic((d) => [
    d.select({ id: customerOrders.id }).from(customerOrders)
      .where(eq(customerOrders.id, order.id)).for("update"),
    d.insert(customerOrderDocuments).values({
      createdAt: sql`clock_timestamp()`,
      orderId: order.id, kind: "proforma", number, tokenExpiresAt: expires,
      tokenHash: mail.sent ? sql`case when exists (select 1 from customer_orders
        where id = ${order.id}::uuid and status = 'accepted')
        then ${hashToken(token)}::text end` : null,
      amount, currency: order.currency, validUntil: input.validUntil ?? null,
      sentAt: mail.sent ? now : null, sentTo: order.customerEmail,
      deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail, messageId: mail.messageId,
      pdfBase64: pdf,
    }).returning(),
    revokeOtherTokens(d, order.id, "proforma"),
    // A slow proforma send must not reopen an order signed while it was in flight.
    d.update(customerOrders).set({ status: "proforma_sent", updatedAt: now })
      .where(and(
        eq(customerOrders.id, order.id),
        eq(customerOrders.status, "accepted"),
        sql`${mail.sent} = true`,
      )).returning(),
  ]);
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.proforma",
    entity: "customer_order", entityId: order.id, after: { number, sent: mail.sent, detail: mail.detail } });
  if (mail.sent && !statusUpdated) {
    return { ok: false as const, sent: true, error: "Le dossier a changé entre-temps : cette proforma n’a pas été publiée.",
      detail: mail.detail, documentId: doc.id, number, link: null, smtpConfigured: localReady(), pdf,
      mailto: mailtoLink(order.customerEmail, `Proforma ${number} — ${order.reference}`) };
  }
  if (mail.sent) await notifyCustomer(order.customerEmail, order.locale, orderStepPushContent({ reference: order.reference, step: "proforma", locale: order.locale, ...await customerOrderTarget(order.id,order.customerEmail) }));
  return { ok: mail.sent, sent: mail.sent, detail: mail.detail, documentId: doc.id, number, link: mail.sent ? link : null,
    smtpConfigured: localReady(), pdf, mailto: mailtoLink(order.customerEmail, `Proforma ${number} — ${order.reference}`) };
}

// ── 5. Signature de la proforma ──────────────────────────────────────────────

export async function signProforma(input: { token: string; name: string; ip?: string | null }) {
  const found = await getDocumentByToken(input.token);
  if (!found || found.doc.kind !== "proforma") return { ok: false as const, error: "Lien de proforma invalide ou expiré." };
  if (found.doc.signedAt) return { ok: true as const, already: true };
  const now = new Date();
  const copy = orderCopy(found.order.locale);
  const changed = await decideDocument({
    via: "link", kind: "proforma", orderId: found.order.id, documentId: found.doc.id,
    token: input.token, name: input.name, ip: input.ip,
  });
  if (!changed) {
    const current = await getDocumentByToken(input.token);
    if (current?.doc.id === found.doc.id && current.doc.signedAt) return { ok: true as const, already: true };
    return { ok: false as const, error: "Le document a changé ou a expiré. Rechargez la page." };
  }

  const prefs = await mailPreferences();
  const teamMail = await sendMail({
    to: prefs.recipient || "contact@semelsavunma.com.tr",
    subject: `${copy.signedSubject} — ${found.order.reference}`,
    html: `<div lang="${orderLocale(found.order.locale)}" dir="${emailDirection(found.order.locale)}" style="font-family:Helvetica,Arial,sans-serif"><h1>${esc(copy.signedTitle)}</h1><p><b>${esc(found.order.reference)}</b> — ${esc(found.order.customerName)} (${esc(found.order.customerEmail)})</p><p>Proforma ${esc(found.doc.number)} · ${esc(input.name)} · ${now.toISOString()}</p><p>${esc(copy.signedNext)}</p></div>`,
  });
  await sendPushToAdmins(orderStepPushContent({ reference: found.order.reference, step: "proforma_signed", locale: "fr", ...await customerOrderTarget(found.order.id,found.order.customerEmail), customerName: found.order.customerName }));
  await writeAudit({ actorId: null, actorEmail: found.order.customerEmail, action: "customer_order.proforma_signed",
    entity: "customer_order", entityId: found.order.id, after: { name: input.name, ip: input.ip ?? null, teamNotified: teamMail.sent } });
  return { ok: true as const, already: false };
}

// ── 6. Émission de la facture via e-Fatura GİB ───────────────────────────────

export async function sendInvoice(input: { orderId: string; actorId: string; actorEmail?: string | null }) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status === "invoiced") return { ok: false as const, error: "Commande déjà facturée." };
  if (order.status !== "proforma_signed") {
    return { ok: false as const, error: "La proforma doit d'abord être signée par le client." };
  }

  const [proforma] = await db.select().from(customerOrderDocuments)
    .where(and(eq(customerOrderDocuments.orderId, order.id), eq(customerOrderDocuments.kind, "proforma")))
    .orderBy(desc(customerOrderDocuments.createdAt), desc(customerOrderDocuments.id)).limit(1);
  const amount = proforma?.amount ?? orderTotal(order.items);
  const number = docNumber("invoice", order.reference);

  const issued = await issueEfatura({
    invoiceNumber: number,
    issueDate: new Date().toISOString().slice(0, 10),
    currency: order.currency,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerCompany: order.customerCompany,
    customerAddress: order.customerAddress,
    customerCountry: order.customerCountry,
    customerTaxId: order.customerTaxId,
    customerTaxOffice: order.customerTaxOffice,
    lines: order.items.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity, unitPrice: l.unitPrice })),
    note: order.note,
  });

  if (!issued.ok) {
    await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.invoice_failed",
      entity: "customer_order", entityId: order.id, after: { number, error: issued.error } });
    return { ok: false as const, error: issued.error };
  }

  const { pdf } = await pdfFor(input.actorId,order, "invoice", number, amount);
  const issueDate = new Date().toISOString().slice(0, 10);
  const copy = orderCopy(order.locale);
  const mail = await sendMail({
    to: order.customerEmail,
    subject: `${copy.invoiceSubject} ${number} \u2014 ${order.reference}`,
    html: mailHtml({ title: copy.invoice, intro: copy.invoiceIntro(issued.uuid), order, number, amount }),
    pdf, pdfFilename: invoiceFilename(number),
  });

  const [doc] = await db.insert(customerOrderDocuments).values({
    orderId: order.id, kind: "invoice", number, amount, currency: order.currency,
    sentAt: mail.sent ? new Date() : null, sentTo: order.customerEmail,
    deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail, messageId: mail.messageId,
    providerUuid: issued.uuid, providerStatus: issued.status, issuedAt: new Date(), pdfBase64: pdf,
  }).returning();

  await db.update(customerOrders).set({ status: "invoiced", updatedAt: new Date() }).where(eq(customerOrders.id, order.id));
  await notifyCustomer(order.customerEmail, order.locale, orderInvoicePushContent({
    reference: order.reference, number, amount, currency: order.currency, uuid: issued.uuid, issueDate, locale: order.locale, ...await customerOrderTarget(order.id,order.customerEmail),
  }));
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.invoice",
    entity: "customer_order", entityId: order.id, after: { number, uuid: issued.uuid, status: issued.status, sent: mail.sent } });
  return { ok: true as const, sent: mail.sent, detail: mail.detail, documentId: doc.id, number, uuid: issued.uuid, status: issued.status,
    smtpConfigured: localReady(), pdf, mailto: mailtoLink(order.customerEmail, `Facture ${number} — ${order.reference}`) };
}

function mailtoLink(to: string, subject: string) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}`;
}

async function notifyCustomer(email: string, _locale: string | null | undefined, content: { title: string; body: string; data?: Record<string, string> }) {
  try {
    const userId = await findUserIdByEmail(email);
    if (userId) await sendPushToUser(userId, content);
  } catch {
    // La notification est au mieux : elle ne doit jamais faire échouer l'envoi.
  }
}

/** Marque un document comme envoyé manuellement (sans SMTP). */
export async function markDocumentSentManually(input: { documentId: string; actorId: string; actorEmail?: string | null }) {
  const [doc] = await db.select().from(customerOrderDocuments).where(eq(customerOrderDocuments.id, input.documentId)).limit(1);
  if (!doc) return { ok: false as const, error: "Document introuvable." };
  await db.update(customerOrderDocuments).set({
    sentAt: new Date(), deliveryStatus: "manual", deliveryDetail: "Marqué envoyé manuellement.",
  }).where(eq(customerOrderDocuments.id, doc.id));
  const nextStatus = doc.kind === "offer" ? "offer_sent" : doc.kind === "proforma" ? "proforma_sent" : null;
  if (nextStatus) {
    const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, doc.orderId)).limit(1);
    if (order && (order.status === "received" || order.status === "accepted")) {
      await db.update(customerOrders).set({ status: nextStatus, updatedAt: new Date() }).where(eq(customerOrders.id, order.id));
    }
  }
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.document_manual",
    entity: "customer_order", entityId: doc.orderId, after: { number: doc.number, kind: doc.kind } });
  return { ok: true as const };
}

export async function getOrderDocumentPdf(documentId: string) {
  const [doc] = await db.select().from(customerOrderDocuments).where(eq(customerOrderDocuments.id, documentId)).limit(1);
  return doc?.pdfBase64 ?? null;
}


// -- Espace client connecte : offres, proformas et factures du dossier -----
// Lecture seule, limitee a l'adresse du compte connecte. Aucun jeton brut
// n'est expose (seul son hachage est stocke) et le PDF n'est servi qu'au
// titulaire de l'adresse du dossier.
export async function listCustomerOrdersForEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  const rows = await db.select().from(customerOrders)
    .where(sql`lower(${customerOrders.customerEmail}) = ${normalized}`)
    .orderBy(desc(customerOrders.createdAt)).limit(100);
  if (!rows.length) return [];
  const docs = await db.select({
    id: customerOrderDocuments.id, orderId: customerOrderDocuments.orderId,
    kind: customerOrderDocuments.kind, number: customerOrderDocuments.number,
    amount: customerOrderDocuments.amount, currency: customerOrderDocuments.currency,
    validUntil: customerOrderDocuments.validUntil, sentAt: customerOrderDocuments.sentAt,
    acceptedAt: customerOrderDocuments.acceptedAt, signedAt: customerOrderDocuments.signedAt,
    issuedAt: customerOrderDocuments.issuedAt, createdAt: customerOrderDocuments.createdAt,
    hasPdf: sql<boolean>`${customerOrderDocuments.pdfBase64} IS NOT NULL`,
  }).from(customerOrderDocuments)
    .where(inArray(customerOrderDocuments.orderId, rows.map((row) => row.id)))
    .orderBy(desc(customerOrderDocuments.createdAt), desc(customerOrderDocuments.id));
  const byOrder = new Map<string, typeof docs>();
  for (const doc of docs) {
    const list = byOrder.get(doc.orderId) ?? [];
    list.push(doc);
    byOrder.set(doc.orderId, list);
  }
  return rows.map((row) => ({
    id: row.id, reference: row.reference, status: row.status,
    currency: row.currency, locale: row.locale,
    items: row.items, createdAt: row.createdAt, updatedAt: row.updatedAt,
    documents: byOrder.get(row.id) ?? [],
  }));
}

export async function getCustomerOrderPdfForEmail(documentId: string, email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const [row] = await db.select({ pdf: customerOrderDocuments.pdfBase64 })
    .from(customerOrderDocuments)
    .innerJoin(customerOrders, eq(customerOrderDocuments.orderId, customerOrders.id))
    .where(and(
      eq(customerOrderDocuments.id, documentId),
      sql`lower(${customerOrders.customerEmail}) = ${normalized}`,
    )).limit(1);
  return row?.pdf ?? null;
}
