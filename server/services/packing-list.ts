// Liste de colisage du parcours historique. Aucun prix sur le document logistique.
import { randomUUID } from "node:crypto";
import { documentProfile } from "./trade-profile";
import { and, desc, eq, ne, or, isNull } from "drizzle-orm";
import { customerOrderPackingLists, customerOrders } from "../../drizzle/schema";
import { db } from "../_core/db";
import { buildInvoicePdf, buildInvoicePages, type InvoiceData } from "./invoice-pdf";
import { localReady } from "./vds-mail";
import { sendDocumentMail } from "./document-mail";
import { writeAudit } from "../db";
import { sendPushToAdmins, orderPackingListPushContent } from "./fcm";
import { customerOrderTarget } from "./customer-order-target";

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
  dimensions?: string | null;
  netWeightKg?: string | null;
  notes?: string | null;
};

export type PackingListData = PackingListPartner & {
  company?: InvoiceData["company"];
  signatory?: InvoiceData["signatory"];
  number: string;
  locale?: string | null;
  date: string;
  orderReference: string;
  customerName: string;
  customerCompany?: string | null;
  customerAddress?: string | null;
  customerCountry?: string | null;
  currency: string;
  lines: Array<{ productCode: string; productName: string; quantity: number }>;
};

function packingDocument(data: PackingListData): InvoiceData {
  return {
    reference: data.number,
    date: data.date,
    orderReference: data.orderReference,
    customerName: data.customerName,
    customerEmail: null,
    customerCompany: data.customerCompany,
    customerCountry: data.customerCountry,
    customerAddress: data.customerAddress,
    locale: data.locale || "en",
    lines: data.lines,
    note: data.notes,
    packing: data,
    company: data.company,
    signatory: data.signatory,
  };
}
export function buildPackingListPages(data: PackingListData) {
  return buildInvoicePages(packingDocument(data));
}
export function buildPackingListPdf(data: PackingListData) {
  return buildInvoicePdf(packingDocument(data));
}

export function packingListFilename(number: string): string {
  return `packing-list-${number.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
}

function packingNumber(reference: string): string {
  return `PL-${reference.replace(/^CMD-/, "")}`;
}

export async function listPackingLists(orderId: string) {
  return db
    .select()
    .from(customerOrderPackingLists)
    .where(eq(customerOrderPackingLists.orderId, orderId))
    .orderBy(desc(customerOrderPackingLists.createdAt));
}

export async function getPackingList(id: string) {
  const [row] = await db
    .select()
    .from(customerOrderPackingLists)
    .where(eq(customerOrderPackingLists.id, id))
    .limit(1);
  return row ?? null;
}

/** Enregistre (ou met à jour) le packing list d'une commande facturée. */
export async function savePackingList(
  input: PackingListPartner & {
    orderId: string;
    actorId: string;
    actorEmail?: string | null;
  },
) {
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, input.orderId)).limit(1);
  if (!order) return { ok: false as const, error: "Commande introuvable." };
  if (order.status !== "invoiced") {
    return { ok: false as const, error: "Le packing list se génère après l'émission de la facture." };
  }

  const [existing] = await db
    .select()
    .from(customerOrderPackingLists)
    .where(eq(customerOrderPackingLists.orderId, order.id))
    .orderBy(desc(customerOrderPackingLists.createdAt))
    .limit(1);

  const draft = existing?.status === "ready" && !existing.deliveryStatus ? existing : null;
  const number =
    draft?.number ?? packingNumber(order.reference) + (existing ? "-R" + randomUUID().slice(0, 8) : "");
  const data: PackingListData = {
    ...(await documentProfile(input.actorId,undefined,"packing")),
    number,
    date: new Date().toISOString().slice(0, 10),
    orderReference: order.reference,
    customerName: order.customerName,
    customerCompany: order.customerCompany,
    customerAddress: order.customerAddress,
    customerCountry: order.customerCountry,
    currency: order.currency,
    locale: order.locale,
    lines: order.items.map((l) => ({
      productCode: l.productCode,
      productName: l.productName,
      quantity: l.quantity,
    })),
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
    deliveryStatus: null,
    deliveryDetail: null,
    sentAt: null,
    sentTo: null,
    messageId: null,
    pdfBase64: pdf,
    updatedAt: new Date(),
  };

  const [row] = draft
    ? await db
        .update(customerOrderPackingLists)
        .set(values)
        .where(
          and(
            eq(customerOrderPackingLists.id, draft.id),
            eq(customerOrderPackingLists.status, "ready"),
            isNull(customerOrderPackingLists.deliveryStatus),
          ),
        )
        .returning()
    : await db.insert(customerOrderPackingLists).values(values).returning();
  if (!row) return { ok: false as const, error: "Document déjà en cours d'envoi." };

  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail,
    action: "customer_order.packing_list_saved",
    entity: "customer_order",
    entityId: order.id,
    after: { number, partner: input.partnerName },
  });
  return { ok: true as const, id: row.id, number, pdf };
}

/** Un envoi distinct par destinataire. En cas d'échec partiel, reprendre uniquement le destinataire manquant. */
export async function sendPackingList(input: { id: string; actorId: string; actorEmail?: string | null }) {
  const row = await getPackingList(input.id);
  if (!row) return { ok: false as const, error: "Packing list introuvable." };
  const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, row.orderId)).limit(1);
  if (!order || !order.customerEmail)
    return { ok: false as const, error: "Commande ou adresse client introuvable." };
  if (!row.pdfBase64) return { ok: false as const, error: "Générez d'abord le packing list." };
  if (row.deliveryStatus === "sent" && row.sentTo?.split(",").includes(order.customerEmail)) {
    return { ok: true as const, sent: true, detail: null, smtpConfigured: localReady(), pdf: row.pdfBase64 };
  }
  const table = customerOrderPackingLists;
  const [lock] = await db
    .update(table)
    .set({ deliveryStatus: "sending", updatedAt: new Date() })
    .where(
      and(
        eq(table.id, row.id),
        eq(table.pdfBase64, row.pdfBase64),
        row.deliveryStatus === null ? isNull(table.deliveryStatus) : eq(table.deliveryStatus, row.deliveryStatus),
        or(isNull(table.deliveryStatus), ne(table.deliveryStatus, "sending")),
      ),
    )
    .returning({ id: table.id });
  if (!lock) return { ok: false as const, error: "Envoi déjà en cours ou document modifié." };
  const addresses = [order.customerEmail];
  if (row.partnerEmail && row.partnerEmail.trim().toLowerCase() !== order.customerEmail.trim().toLowerCase())
    addresses.push(row.partnerEmail);
  const previous = row.deliveryStatus === "sent" || row.messageId ? row.sentTo : null;
  const confirmed = new Set((previous || "").split(",").filter((addr) => addresses.includes(addr)));
  const ids: string[] = row.messageId ? [row.messageId] : [];
  for (const recipient of addresses) {
    if (confirmed.has(recipient)) continue;
    const result = await sendDocumentMail({
      kind: "packing",
      number: row.number,
      reference: order.reference,
      recipient,
      locale: recipient === order.customerEmail ? order.locale || "en" : "en",
      pdf: row.pdfBase64,
      filename: packingListFilename(row.number),
    });
    if (result.sent) confirmed.add(recipient);
    if (result.messageId) ids.push(result.messageId);
  }
  const sent = confirmed.size === addresses.length;
  const detail = sent
    ? null
    : !confirmed.has(order.customerEmail)
      ? "Client : envoi non confirmé."
      : "Transporteur : envoi non confirmé.";
  await db
    .update(table)
    .set({
      sentAt: sent ? new Date() : null,
      sentTo: [...confirmed].join(",") || null,
      deliveryStatus: sent ? "sent" : "failed",
      deliveryDetail: detail,
      messageId: ids.join(",") || null,
      status: sent ? "sent" : "ready",
      updatedAt: new Date(),
    })
    .where(and(eq(table.id, row.id), eq(table.deliveryStatus, "sending"), eq(table.pdfBase64, row.pdfBase64)));
  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail,
    action: "customer_order.packing_list_sent",
    entity: "customer_order",
    entityId: order.id,
    after: { number: row.number, sent, detail },
  });
  if (sent) {
    await sendPushToAdmins(
      orderPackingListPushContent({
        reference: order.reference,
        number: row.number,
        partnerName: row.partnerName,
        locale: "fr",
        ...await customerOrderTarget(order.id,order.customerEmail),
      }),
    );
  }
  return { ok: sent, sent, detail, smtpConfigured: localReady(), pdf: row.pdfBase64 };
}

/** Marque le packing list comme envoyé manuellement (sans SMTP). */
export async function markPackingListSentManually(input: {
  id: string;
  actorId: string;
  actorEmail?: string | null;
}) {
  const row = await getPackingList(input.id);
  if (!row) return { ok: false as const, error: "Packing list introuvable." };
  await db
    .update(customerOrderPackingLists)
    .set({
      status: "sent",
      sentAt: new Date(),
      deliveryStatus: "manual",
      deliveryDetail: "Marqué envoyé manuellement.",
      updatedAt: new Date(),
    })
    .where(eq(customerOrderPackingLists.id, row.id));
  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail,
    action: "customer_order.packing_list_manual",
    entity: "customer_order",
    entityId: row.orderId,
    after: { number: row.number },
  });
  return { ok: true as const };
}

export async function getPackingListPdf(id: string) {
  const row = await getPackingList(id);
  return row?.pdfBase64 ?? null;
}

export { and };
