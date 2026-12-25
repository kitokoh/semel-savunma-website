// ── Packing list (liste de colisage) ─────────────────────────────────────────
// Généré après la facture, avec les informations du partenaire logistique
// (transitaire / transporteur). Le PDF est construit avec les mêmes primitives
// que la facture (invoice-pdf.ts) : aucune dépendance, texte WinAnsi.
// Un packing list n'est marqué « envoyé » que si le transport SMTP confirme.

import { and, desc, eq } from "drizzle-orm";
import { customerOrderPackingLists, customerOrders } from "../../drizzle/schema";
import { db } from "../_core/db";
import { renderPdf, type Block } from "./invoice-pdf";
import { localReady, submitLocal } from "./vds-mail";
import { writeAudit } from "../db";
import { sendPushToAdmins, orderPackingListPushContent } from "./fcm";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

export type PackingListPartner = {
  partnerType: "forwarder" | "carrier";
  partnerName: string;
  partnerEmail?: string | null;
  partnerContact?: string | null;
  partnerAddress?: string | null;
  trackingNumber?: string | null;
  incoterm?: string | null;
  packages: number;
  grossWeightKg?: string | null;
  netWeightKg?: string | null;
  notes?: string | null;
};

export type PackingListData = PackingListPartner & {
  number: string;
  date: string;
  orderReference: string;
  customerName: string;
  customerCompany?: string | null;
  customerAddress?: string | null;
  customerCountry?: string | null;
  currency: string;
  lines: Array<{ productCode: string; productName: string; quantity: number }>;
};

function wrap(text: string, size: number, maxWidth: number): string[] {
  const approx = size * 0.52;
  const maxChars = Math.max(8, Math.floor(maxWidth / approx));
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars) {
      if (line) out.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line) out.push(line);
  return out.length ? out : [""];
}

/** Construit les pages du packing list (A4, texte). */
export function buildPackingListPages(data: PackingListData): Block[][] {
  const pages: Block[][] = [];
  let page: Block[] = [];
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    pages.push(page);
    page = [];
    y = PAGE_H - MARGIN;
  };
  const push = (block: Block) => {
    if (block.t === "text" && block.y < MARGIN + 24) {
      newPage();
      page.push({ ...block, y: PAGE_H - MARGIN });
      y = PAGE_H - MARGIN - 18;
      return;
    }
    page.push(block);
  };
  const text = (str: string, opts: { size?: number; bold?: boolean; gray?: number } = {}) => {
    const size = opts.size ?? 9.5;
    for (const line of wrap(str, size, CONTENT_W)) {
      push({ t: "text", x: MARGIN, y, size, text: line, bold: opts.bold, gray: opts.gray });
      y -= size + 3.2;
    }
  };
  const gap = (n = 8) => { y -= n; };
  const rule = () => {
    push({ t: "line", x1: MARGIN, y1: y + 4, x2: PAGE_W - MARGIN, y2: y + 4, gray: 0.75 });
    y -= 6;
  };

  push({ t: "text", x: MARGIN, y, size: 15, text: "SEMEL SAVUNMA", bold: true });
  y -= 18;
  text("TEKNOLOJI SANAYI VE TICARET LIMITED SIRKETI", { size: 8.5, gray: 0.35 });
  text("Tatlicak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Turkiye", { size: 8.5, gray: 0.35 });
  gap(10);
  rule();

  push({ t: "text", x: MARGIN, y, size: 17, text: "PACKING LIST", bold: true });
  y -= 22;
  push({ t: "text", x: MARGIN, y, size: 10, text: `Reference: ${data.number}`, bold: true });
  push({ t: "text", x: MARGIN + 260, y, size: 9.5, text: `Date: ${data.date}`, gray: 0.2 });
  y -= 16;
  text(`Order: ${data.orderReference}`, { size: 9.5, gray: 0.2 });
  gap(8);
  rule();

  text("CONSIGNEE", { size: 8, bold: true, gray: 0.4 });
  text(data.customerName, { size: 10.5, bold: true });
  if (data.customerCompany) text(data.customerCompany, { size: 9.5 });
  if (data.customerAddress) text(data.customerAddress, { size: 9.5, gray: 0.25 });
  if (data.customerCountry) text(data.customerCountry, { size: 9.5, gray: 0.25 });
  gap(10);

  text(data.partnerType === "carrier" ? "CARRIER" : "FORWARDER", { size: 8, bold: true, gray: 0.4 });
  text(data.partnerName, { size: 10.5, bold: true });
  if (data.partnerContact) text(data.partnerContact, { size: 9.5 });
  if (data.partnerEmail) text(data.partnerEmail, { size: 9.5, gray: 0.25 });
  if (data.partnerAddress) text(data.partnerAddress, { size: 9.5, gray: 0.25 });
  gap(10);

  text("SHIPMENT", { size: 8, bold: true, gray: 0.4 });
  text(`Incoterm: ${data.incoterm || "-"}`, { size: 9.5 });
  text(`Tracking number: ${data.trackingNumber || "-"}`, { size: 9.5 });
  text(`Packages: ${data.packages}`, { size: 9.5 });
  text(`Gross weight (kg): ${data.grossWeightKg || "-"}`, { size: 9.5 });
  text(`Net weight (kg): ${data.netWeightKg || "-"}`, { size: 9.5 });
  gap(10);
  rule();

  const colCode = MARGIN;
  const colName = MARGIN + 90;
  const colQty = PAGE_W - MARGIN - 50;
  push({ t: "text", x: colCode, y, size: 8.5, text: "Code", bold: true, gray: 0.3 });
  push({ t: "text", x: colName, y, size: 8.5, text: "Description", bold: true, gray: 0.3 });
  push({ t: "text", x: colQty, y, size: 8.5, text: "Qty", bold: true, gray: 0.3 });
  y -= 6;
  rule();

  let totalQty = 0;
  for (const line of data.lines) {
    totalQty += line.quantity;
    const nameLines = wrap(line.productName, 9, colQty - colName - 12);
    if (y - nameLines.length * 12 < MARGIN + 40) {
      newPage();
      push({ t: "text", x: colCode, y, size: 8.5, text: "Code", bold: true, gray: 0.3 });
      push({ t: "text", x: colName, y, size: 8.5, text: "Description", bold: true, gray: 0.3 });
      push({ t: "text", x: colQty, y, size: 8.5, text: "Qty", bold: true, gray: 0.3 });
      y -= 6;
      rule();
    }
    push({ t: "text", x: colCode, y, size: 9, text: line.productCode });
    nameLines.forEach((n, i) => push({ t: "text", x: colName, y: y - i * 12, size: 9, text: n }));
    push({ t: "text", x: colQty, y, size: 9, text: String(line.quantity) });
    y -= Math.max(1, nameLines.length) * 12 + 3;
  }
  rule();
  push({ t: "text", x: colCode, y, size: 9.5, text: "Total items", bold: true });
  push({ t: "text", x: colQty, y, size: 9.5, text: String(totalQty), bold: true });
  y -= 16;

  if (data.notes) {
    text("Notes", { size: 8, bold: true, gray: 0.4 });
    text(data.notes, { size: 9 });
    gap(10);
  }
  rule();
  text("This packing list accompanies the invoice and is not a tax document.", { size: 8.5, gray: 0.35 });

  pages.push(page);
  return pages;
}

export function buildPackingListPdf(data: PackingListData): Buffer {
  return renderPdf(buildPackingListPages(data));
}

export function packingListFilename(number: string): string {
  return `packing-list-${number.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
}

function packingNumber(reference: string): string {
  return `PL-${reference.replace(/^CMD-/, "")}`;
}

function esc(v: string) {
  return v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export async function listPackingLists(orderId: string) {
  return db.select().from(customerOrderPackingLists)
    .where(eq(customerOrderPackingLists.orderId, orderId))
    .orderBy(desc(customerOrderPackingLists.createdAt));
}

export async function getPackingList(id: string) {
  const [row] = await db.select().from(customerOrderPackingLists).where(eq(customerOrderPackingLists.id, id)).limit(1);
  return row ?? null;
}

/** Enregistre (ou met à jour) le packing list d'une commande facturée. */
export async function savePackingList(input: PackingListPartner & {
  orderId: string;
  actorId: string;
  actorEmail?: string | null;
}) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status !== "invoiced") {
    return { ok: false as const, error: "Le packing list se génère après l'émission de la facture." };
  }

  const [existing] = await db.select().from(customerOrderPackingLists)
    .where(eq(customerOrderPackingLists.orderId, order.id))
    .orderBy(desc(customerOrderPackingLists.createdAt)).limit(1);

  const number = existing?.number ?? packingNumber(order.reference);
  const data: PackingListData = {
    number,
    date: new Date().toISOString().slice(0, 10),
    orderReference: order.reference,
    customerName: order.customerName,
    customerCompany: order.customerCompany,
    customerAddress: order.customerAddress,
    customerCountry: order.customerCountry,
    currency: order.currency,
    lines: order.items.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity })),
    ...input,
  };
  const pdf = buildPackingListPdf(data).toString("base64");

  const values = {
    orderId: order.id,
    number,
    partnerType: input.partnerType,
    partnerName: input.partnerName,
    partnerEmail: input.partnerEmail ?? null,
    partnerContact: input.partnerContact ?? null,
    partnerAddress: input.partnerAddress ?? null,
    trackingNumber: input.trackingNumber ?? null,
    incoterm: input.incoterm ?? null,
    packages: Math.max(1, Math.trunc(input.packages || 1)),
    grossWeightKg: input.grossWeightKg ?? null,
    netWeightKg: input.netWeightKg ?? null,
    notes: input.notes ?? null,
    status: "ready",
    pdfBase64: pdf,
    updatedAt: new Date(),
  };

  const [row] = existing
    ? await db.update(customerOrderPackingLists).set(values).where(eq(customerOrderPackingLists.id, existing.id)).returning()
    : await db.insert(customerOrderPackingLists).values(values).returning();

  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.packing_list_saved",
    entity: "customer_order", entityId: order.id, after: { number, partner: input.partnerName } });
  return { ok: true as const, id: row.id, number, pdf };
}

type MailResult = { sent: boolean; detail: string | null; messageId: string | null };

async function sendMail(payload: { to: string; subject: string; html: string; pdf?: string }): Promise<MailResult> {
  if (!localReady()) {
    return { sent: false, detail: "Messagerie VDS inactive (VDS_MAIL_ENABLED / socket SMTP indisponible).", messageId: null };
  }
  try {
    const id = await submitLocal({ to: [payload.to], subject: payload.subject, html: payload.html, pdf: payload.pdf, sales: true });
    return { sent: true, detail: null, messageId: id };
  } catch (error) {
    return { sent: false, detail: "Remise SMTP non confirmée : " + (error instanceof Error ? error.message : "erreur"), messageId: null };
  }
}

/** Envoie le packing list au partenaire logistique (et en copie au client). */
export async function sendPackingList(input: { id: string; actorId: string; actorEmail?: string | null }) {
  const row = await getPackingList(input.id);
  if (!row) return { ok: false as const, error: "Packing list introuvable." };
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, row.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (!row.partnerEmail) return { ok: false as const, error: "Renseignez l'e-mail du transitaire / transporteur." };
  if (!row.pdfBase64) return { ok: false as const, error: "Générez d'abord le packing list." };

  const html = `<div style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px">
    <div style="padding:16px;background:#102e59;color:#fff"><b>SEMEL SAVUNMA</b> · ${esc(row.number)}</div>
    <div style="padding:18px;border:1px solid #dfe6ef">
      <h1 style="font-size:20px;margin:0 0 8px">Packing list ${esc(row.number)}</h1>
      <p>Bonjour ${esc(row.partnerName)},</p>
      <p>Veuillez trouver ci-joint le packing list pour l'expédition de la commande <b>${esc(order.reference)}</b>.</p>
      <p>Destinataire : ${esc(order.customerName)}${order.customerCompany ? " — " + esc(order.customerCompany) : ""}</p>
      <p>Incoterm : ${esc(row.incoterm || "-")} · Colis : ${row.packages} · Poids brut : ${esc(row.grossWeightKg || "-")} kg · Poids net : ${esc(row.netWeightKg || "-")} kg</p>
      <p>N° de suivi : ${esc(row.trackingNumber || "-")}</p>
      <p style="font-size:12px;color:#526174">Le PDF est joint à cet e-mail.</p>
    </div></div>`;

  const mail = await sendMail({
    to: row.partnerEmail,
    subject: `Packing list ${row.number} — ${order.reference}`,
    html,
    pdf: row.pdfBase64,
  });

  await db.update(customerOrderPackingLists).set({
    sentAt: mail.sent ? new Date() : null,
    sentTo: row.partnerEmail,
    deliveryStatus: mail.sent ? "sent" : "failed",
    deliveryDetail: mail.detail,
    messageId: mail.messageId,
    status: mail.sent ? "sent" : row.status,
    updatedAt: new Date(),
  }).where(eq(customerOrderPackingLists.id, row.id));

  if (mail.sent) {
    await sendPushToAdmins(orderPackingListPushContent({
      reference: order.reference, number: row.number, partnerName: row.partnerName, locale: "fr", orderId: order.id,
    }));
  }
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.packing_list_sent",
    entity: "customer_order", entityId: order.id, after: { number: row.number, sent: mail.sent, detail: mail.detail } });

  return {
    ok: mail.sent,
    sent: mail.sent,
    detail: mail.detail,
    smtpConfigured: localReady(),
    pdf: row.pdfBase64,
    mailto: `mailto:${encodeURIComponent(row.partnerEmail)}?subject=${encodeURIComponent(`Packing list ${row.number} — ${order.reference}`)}`,
  };
}

/** Marque le packing list comme envoyé manuellement (sans SMTP). */
export async function markPackingListSentManually(input: { id: string; actorId: string; actorEmail?: string | null }) {
  const row = await getPackingList(input.id);
  if (!row) return { ok: false as const, error: "Packing list introuvable." };
  await db.update(customerOrderPackingLists).set({
    status: "sent", sentAt: new Date(), deliveryStatus: "manual", deliveryDetail: "Marqué envoyé manuellement.",
    updatedAt: new Date(),
  }).where(eq(customerOrderPackingLists.id, row.id));
  await writeAudit({ actorId: input.actorId, actorEmail: input.actorEmail, action: "customer_order.packing_list_manual",
    entity: "customer_order", entityId: row.orderId, after: { number: row.number } });
  return { ok: true as const };
}

export async function getPackingListPdf(id: string) {
  const row = await getPackingList(id);
  return row?.pdfBase64 ?? null;
}

export { and };
