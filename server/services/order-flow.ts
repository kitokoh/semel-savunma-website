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
import { and, desc, eq } from "drizzle-orm";
import { customerOrderDocuments, customerOrders, type CustomerOrderLine } from "../../drizzle/schema";
import { db } from "../_core/db";
import { env } from "../_core/env";
import { buildInvoicePdf, invoiceFilename } from "./invoice-pdf";
import { localReady, submitLocal } from "./vds-mail";
import { issueEfatura } from "./efatura";
import { mailPreferences } from "./email";
import { writeAudit, findUserIdByEmail } from "../db";
import { sendPushToAdmins, sendPushToUser, orderInvoicePushContent, orderStepPushContent } from "./fcm";

export type OrderStatus =
  | "received" | "offer_sent" | "accepted" | "proforma_sent" | "proforma_signed" | "invoiced";

export type OrderDocKind = "offer" | "proforma" | "invoice";

const SITE = () => env.config("SITE_URL", "https://semelsavunma.com.tr").replace(/\/$/, "");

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
  const total = items.reduce((sum, l) => sum + (Number(l.unitPrice) || 0) * Math.max(1, Math.trunc(l.quantity)), 0);
  return total.toFixed(2);
}

function orderReference(): string {
  const year = new Date().getUTCFullYear();
  return `CMD-${year}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

function docNumber(kind: OrderDocKind, reference: string): string {
  const prefix = kind === "offer" ? "OFF" : kind === "proforma" ? "PRO" : "FAC";
  return `${prefix}-${reference.replace(/^CMD-/, "")}`;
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
    .orderBy(desc(customerOrderDocuments.createdAt));
  return { ...order, documents: docs };
}

export async function getDocumentByToken(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const [doc] = await db.select().from(customerOrderDocuments)
    .where(eq(customerOrderDocuments.tokenHash, hashToken(token))).limit(1);
  if (!doc) return null;
  if (doc.tokenExpiresAt && doc.tokenExpiresAt.getTime() < Date.now()) return null;
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, doc.orderId)).limit(1);
  if (!order) return null;
  return { doc, order };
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

// ── Transport e-mail réel ────────────────────────────────────────────────────

type MailResult = { sent: boolean; detail: string | null; messageId: string | null };

async function sendMail(payload: { to: string; subject: string; html: string; pdf?: string; replyTo?: string }): Promise<MailResult> {
  if (!localReady()) {
    return { sent: false, detail: "Messagerie VDS inactive (VDS_MAIL_ENABLED / socket SMTP indisponible).", messageId: null };
  }
  try {
    const id = await submitLocal({ to: [payload.to], subject: payload.subject, html: payload.html, pdf: payload.pdf, sales: true, replyTo: payload.replyTo });
    return { sent: true, detail: null, messageId: id };
  } catch (error) {
    return { sent: false, detail: "Remise SMTP non confirmée : " + (error instanceof Error ? error.message : "erreur"), messageId: null };
  }
}

function pdfFor(order: typeof customerOrders.$inferSelect, kind: OrderDocKind, number: string, _amount: string, _validUntil?: string | null, note?: string | null) {
  const data = {
    reference: number,
    date: new Date().toISOString().slice(0, 10),
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerCompany: order.customerCompany,
    customerAddress: order.customerAddress,
    status: kind === "offer" ? "OFFER" : kind === "proforma" ? "PROFORMA" : "INVOICE",
    note: note ?? null,
    lines: order.items.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity })),
    locale: order.locale,
    currency: order.currency,
  };
  const pdf = buildInvoicePdf(data).toString("base64");
  return { pdf, filename: invoiceFilename(number) };
}

function mailHtml(opts: { title: string; intro: string; order: typeof customerOrders.$inferSelect; number: string; amount: string; validUntil?: string | null; link?: string; linkLabel?: string; note?: string | null }) {
  const rows = opts.order.items.map((l) =>
    `<tr><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(l.productCode)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(l.productName)}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${l.quantity}</td><td style="padding:6px 10px;border-bottom:1px solid #e6eaf0">${esc(l.unitPrice)} ${esc(opts.order.currency)}</td></tr>`).join("");
  return `<div style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px">
    <div style="padding:16px;background:#102e59;color:#fff"><b>SEMEL SAVUNMA</b> · ${esc(opts.number)}</div>
    <div style="padding:18px;border:1px solid #dfe6ef">
      <h1 style="font-size:20px;margin:0 0 8px">${esc(opts.title)}</h1>
      <p>${esc(opts.intro)}</p>
      <p><b>${esc(opts.order.reference)}</b> — ${esc(opts.order.customerName)}</p>
      <table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr><th style="text-align:left;padding:6px 10px">Réf.</th><th style="text-align:left;padding:6px 10px">Produit</th><th style="text-align:left;padding:6px 10px">Qté</th><th style="text-align:left;padding:6px 10px">P.U.</th></tr></thead><tbody>${rows}</tbody></table>
      <p style="font-size:16px"><b>Total : ${esc(opts.amount)} ${esc(opts.order.currency)}</b></p>
      ${opts.validUntil ? `<p>Valable jusqu'au ${esc(opts.validUntil)}</p>` : ""}
      ${opts.note ? `<p style="white-space:pre-wrap">${esc(opts.note)}</p>` : ""}
      ${opts.link ? `<p><a href="${esc(opts.link)}" style="display:inline-block;padding:12px 18px;background:#2457a7;color:#fff;text-decoration:none">${esc(opts.linkLabel ?? "Ouvrir")}</a></p>` : ""}
      <p style="font-size:12px;color:#526174">Le document PDF est joint à cet e-mail.</p>
    </div></div>`;
}

// ── 2. Envoi de l'offre ──────────────────────────────────────────────────────

export async function sendOffer(input: { orderId: string; amount: string; currency?: string; validUntil: string; note?: string | null; actorId: string; actorEmail?: string | null }) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status === "invoiced") return { ok: false as const, error: "Commande déjà facturée." };

  const number = docNumber("offer", order.reference);
  const token = newToken();
  const expires = new Date(Date.now() + 30 * 86400_000);
  const { pdf } = pdfFor(order, "offer", number, input.amount, input.validUntil, input.note);
  const link = `${SITE()}/offre/${token}`;

  const mail = await sendMail({
    to: order.customerEmail,
    subject: `Offre ${number} — ${order.reference}`,
    html: mailHtml({ title: "Votre offre", intro: "Voici notre offre pour votre commande. Vous pouvez l'accepter en ligne.", order, number, amount: input.amount, validUntil: input.validUntil, link, linkLabel: "Accepter l'offre", note: input.note }),
    pdf,
  });

  const [doc] = await db.insert(customerOrderDocuments).values({
    orderId: order.id, kind: "offer", number, tokenHash: hashToken(token), tokenExpiresAt: expires,
    amount: input.amount, currency: input.currency ?? order.currency, validUntil: input.validUntil,
    sentAt: mail.sent ? new Date() : null, sentTo: order.customerEmail,
    deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail, messageId: mail.messageId,
    pdfBase64: pdf,
  }).returning();

  if (mail.sent) {
    await db.update(customerOrders).set({ status: "offer_sent", updatedAt: new Date() }).where(eq(customerOrders.id, order.id));
  }
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.offer",
    entity: "customer_order", entityId: order.id, after: { number, sent: mail.sent, detail: mail.detail } });
  await notifyCustomer(order.customerEmail, order.locale, orderStepPushContent({ reference: order.reference, step: "offer", locale: order.locale, orderId: order.id }));
  return { ok: mail.sent, sent: mail.sent, detail: mail.detail, documentId: doc.id, number, link: mail.sent ? link : null,
    smtpConfigured: localReady(), pdf, mailto: mailtoLink(order.customerEmail, `Offre ${number} — ${order.reference}`) };
}

// ── 3. Acceptation de l'offre par le client ──────────────────────────────────

export async function acceptOffer(input: { token: string; name: string; ip?: string | null }) {
  const found = await getDocumentByToken(input.token);
  if (!found || found.doc.kind !== "offer") return { ok: false as const, error: "Lien d'offre invalide ou expiré." };
  if (found.doc.acceptedAt) return { ok: true as const, already: true, order: found.order, doc: found.doc };
  if (found.order.status === "invoiced") return { ok: false as const, error: "Cette commande est déjà facturée." };

  const now = new Date();
  await db.update(customerOrderDocuments).set({ acceptedAt: now, acceptedBy: input.name, acceptedIp: input.ip ?? null })
    .where(eq(customerOrderDocuments.id, found.doc.id));
  await db.update(customerOrders).set({ status: "accepted", updatedAt: now }).where(eq(customerOrders.id, found.order.id));

  const prefs = await mailPreferences();
  const teamMail = await sendMail({
    to: prefs.recipient || "contact@semelsavunma.com.tr",
    subject: `Offre acceptée — ${found.order.reference}`,
    html: `<div style="font-family:Helvetica,Arial,sans-serif"><h1>Offre acceptée</h1><p><b>${esc(found.order.reference)}</b> — ${esc(found.order.customerName)} (${esc(found.order.customerEmail)})</p><p>Offre ${esc(found.doc.number)} acceptée par <b>${esc(input.name)}</b> le ${now.toISOString()}.</p><p>Vous pouvez maintenant envoyer la proforma.</p></div>`,
  });
  await sendPushToAdmins(orderStepPushContent({ reference: found.order.reference, step: "accepted", locale: "fr", orderId: found.order.id, customerName: found.order.customerName }));
  await writeAudit({ actorId: null, actorEmail: found.order.customerEmail, action: "customer_order.accepted",
    entity: "customer_order", entityId: found.order.id, after: { name: input.name, ip: input.ip ?? null, teamNotified: teamMail.sent } });
  return { ok: true as const, already: false, order: found.order, doc: found.doc, teamNotified: teamMail.sent, teamDetail: teamMail.detail };
}

// ── 4. Envoi de la proforma ──────────────────────────────────────────────────

export async function sendProforma(input: { orderId: string; amount?: string; validUntil?: string | null; note?: string | null; actorId: string; actorEmail?: string | null }) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status === "received" || order.status === "offer_sent") {
    return { ok: false as const, error: "L'offre doit d'abord être acceptée par le client." };
  }
  if (order.status === "invoiced") return { ok: false as const, error: "Commande déjà facturée." };

  const [offer] = await db.select().from(customerOrderDocuments)
    .where(and(eq(customerOrderDocuments.orderId, order.id), eq(customerOrderDocuments.kind, "offer")))
    .orderBy(desc(customerOrderDocuments.createdAt)).limit(1);
  const amount = input.amount ?? offer?.amount ?? orderTotal(order.items);
  const number = docNumber("proforma", order.reference);
  const token = newToken();
  const expires = new Date(Date.now() + 30 * 86400_000);
  const { pdf } = pdfFor(order, "proforma", number, amount, input.validUntil, input.note);
  const link = `${SITE()}/proforma/${token}`;

  const mail = await sendMail({
    to: order.customerEmail,
    subject: `Proforma ${number} — ${order.reference}`,
    html: mailHtml({ title: "Votre facture proforma", intro: "Veuillez signer la proforma ci-jointe pour confirmer votre commande.", order, number, amount, validUntil: input.validUntil, link, linkLabel: "Signer la proforma", note: input.note }),
    pdf,
  });

  const [doc] = await db.insert(customerOrderDocuments).values({
    orderId: order.id, kind: "proforma", number, tokenHash: hashToken(token), tokenExpiresAt: expires,
    amount, currency: order.currency, validUntil: input.validUntil ?? null,
    sentAt: mail.sent ? new Date() : null, sentTo: order.customerEmail,
    deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail, messageId: mail.messageId,
    pdfBase64: pdf,
  }).returning();

  if (mail.sent) {
    await db.update(customerOrders).set({ status: "proforma_sent", updatedAt: new Date() }).where(eq(customerOrders.id, order.id));
  }
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.proforma",
    entity: "customer_order", entityId: order.id, after: { number, sent: mail.sent, detail: mail.detail } });
  await notifyCustomer(order.customerEmail, order.locale, orderStepPushContent({ reference: order.reference, step: "proforma", locale: order.locale, orderId: order.id }));
  return { ok: mail.sent, sent: mail.sent, detail: mail.detail, documentId: doc.id, number, link: mail.sent ? link : null,
    smtpConfigured: localReady(), pdf, mailto: mailtoLink(order.customerEmail, `Proforma ${number} — ${order.reference}`) };
}

// ── 5. Signature de la proforma ──────────────────────────────────────────────

export async function signProforma(input: { token: string; name: string; ip?: string | null }) {
  const found = await getDocumentByToken(input.token);
  if (!found || found.doc.kind !== "proforma") return { ok: false as const, error: "Lien de proforma invalide ou expiré." };
  if (found.doc.signedAt) return { ok: true as const, already: true, order: found.order, doc: found.doc };
  if (found.order.status === "invoiced") return { ok: false as const, error: "Cette commande est déjà facturée." };

  const now = new Date();
  await db.update(customerOrderDocuments).set({ signedAt: now, signedName: input.name, signedIp: input.ip ?? null })
    .where(eq(customerOrderDocuments.id, found.doc.id));
  await db.update(customerOrders).set({ status: "proforma_signed", updatedAt: now }).where(eq(customerOrders.id, found.order.id));

  const prefs = await mailPreferences();
  const teamMail = await sendMail({
    to: prefs.recipient || "contact@semelsavunma.com.tr",
    subject: `Proforma signée — ${found.order.reference}`,
    html: `<div style="font-family:Helvetica,Arial,sans-serif"><h1>Proforma signée</h1><p><b>${esc(found.order.reference)}</b> — ${esc(found.order.customerName)} (${esc(found.order.customerEmail)})</p><p>Proforma ${esc(found.doc.number)} signée par <b>${esc(input.name)}</b> le ${now.toISOString()}.</p><p>Vous pouvez maintenant émettre la facture e-Fatura.</p></div>`,
  });
  await sendPushToAdmins(orderStepPushContent({ reference: found.order.reference, step: "proforma_signed", locale: "fr", orderId: found.order.id, customerName: found.order.customerName }));
  await writeAudit({ actorId: null, actorEmail: found.order.customerEmail, action: "customer_order.proforma_signed",
    entity: "customer_order", entityId: found.order.id, after: { name: input.name, ip: input.ip ?? null, teamNotified: teamMail.sent } });
  return { ok: true as const, already: false, order: found.order, doc: found.doc, teamNotified: teamMail.sent, teamDetail: teamMail.detail };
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
    .orderBy(desc(customerOrderDocuments.createdAt)).limit(1);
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

  const { pdf } = pdfFor(order, "invoice", number, amount);
  const issueDate = new Date().toISOString().slice(0, 10);
  const invoiceHtml = mailHtml({
    title: "Votre facture électronique",
    intro: `Votre facture ${number} a été émise via le système e-Fatura (GİB).`,
    order, number, amount,
  }).replace("<p style=\"font-size:12px;color:#526174\">Le document PDF est joint à cet e-mail.</p>",
    `<table style="border-collapse:collapse;width:100%;font-size:13px;margin:12px 0">
      <tr><td style="padding:4px 0;color:#526174">Numéro de facture</td><td style="padding:4px 0"><b>${esc(number)}</b></td></tr>
      <tr><td style="padding:4px 0;color:#526174">Date d'émission</td><td style="padding:4px 0">${esc(issueDate)}</td></tr>
      <tr><td style="padding:4px 0;color:#526174">Montant</td><td style="padding:4px 0"><b>${esc(amount)} ${esc(order.currency)}</b></td></tr>
      <tr><td style="padding:4px 0;color:#526174">Référence commande</td><td style="padding:4px 0">${esc(order.reference)}</td></tr>
      <tr><td style="padding:4px 0;color:#526174">ETTN / UUID GİB</td><td style="padding:4px 0;font-family:monospace">${esc(issued.uuid)}</td></tr>
      <tr><td style="padding:4px 0;color:#526174">Statut e-Fatura</td><td style="padding:4px 0">${esc(issued.status)}</td></tr>
    </table>
    <p style="font-size:12px;color:#526174">Le document PDF est joint à cet e-mail.</p>`);
  const mail = await sendMail({
    to: order.customerEmail,
    subject: `Facture ${number} — ${order.reference}`,
    html: invoiceHtml,
    pdf,
  });

  const [doc] = await db.insert(customerOrderDocuments).values({
    orderId: order.id, kind: "invoice", number, amount, currency: order.currency,
    sentAt: mail.sent ? new Date() : null, sentTo: order.customerEmail,
    deliveryStatus: mail.sent ? "sent" : "failed", deliveryDetail: mail.detail, messageId: mail.messageId,
    providerUuid: issued.uuid, providerStatus: issued.status, issuedAt: new Date(), pdfBase64: pdf,
  }).returning();

  await db.update(customerOrders).set({ status: "invoiced", updatedAt: new Date() }).where(eq(customerOrders.id, order.id));
  await notifyCustomer(order.customerEmail, order.locale, orderInvoicePushContent({
    reference: order.reference, number, amount, currency: order.currency, uuid: issued.uuid, issueDate, locale: order.locale, orderId: order.id,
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
