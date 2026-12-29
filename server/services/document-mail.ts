import { and, eq } from "drizzle-orm";
import { commercialNotifications } from "../../drizzle/schema";
import { db } from "../_core/db";
import { documentCopy } from "@shared/documentCopy";
import { documentTerms } from "./invoice-pdf";
import { dirOf, toEmailLocale } from "./email-i18n";
import { localReady, submitLocal } from "./vds-mail";

export type DocumentMail = {
  kind: "packing" | "proforma" | "accepted";
  number: string;
  reference: string;
  recipient: string;
  locale: string;
  pdf: string;
  filename: string;
};
export type Delivery = { sent: boolean; detail: string | null; messageId: string | null };
function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export async function sendDocumentMail(doc: DocumentMail): Promise<Delivery> {
  const lang = toEmailLocale(doc.locale || "en");
  const t = documentTerms(lang);
  const title = doc.kind === "accepted" ? documentCopy(lang).accepted : t[doc.kind];
  const html =
    '<div lang="' +
    lang +
    '" dir="' +
    dirOf(lang) +
    '" style="font:15px/1.6 Arial,sans-serif;color:#112d53;max-width:600px;border:1px solid #dae4ee">' +
    '<div style="padding:15px 24px;background:#112d53;color:white;font-weight:bold;letter-spacing:2px">SEMEL SAVUNMA</div>' +
    '<div style="padding:20px 24px"><h2 style="font-size:18px">' +
    title +
    " · " +
    escapeHtml(doc.number) +
    "</h2><p>" +
    t.attached +
    " <strong>" +
    escapeHtml(doc.reference) +
    '</strong>.</p><p style="color:#155ba2">PDF &nbsp; ' +
    escapeHtml(doc.filename) +
    "</p></div></div>";
  if (!localReady()) return { sent: false, detail: "SMTP unavailable", messageId: null };
  try {
    const messageId = await submitLocal({
      to: [doc.recipient],
      sales: true,
      subject: title + " " + doc.number + " — " + doc.reference,
      html,
      pdf: doc.pdf,
      pdfFilename: doc.filename,
    });
    return { sent: true, detail: null, messageId };
  } catch {
    return { sent: false, detail: "SMTP submission not confirmed", messageId: null };
  }
}

// The document UUID is also the notification key. A second click, a replay
// or delivery confirmation cannot resend a successful dispatch. Only a known
// failure can be retried. Never release an uncertain claim after an SMTP crash.
export async function dispatchDocument(doc: DocumentMail & { id: string; dossierId: string; orderId: string; carrierCopy?: boolean }) {
  if (doc.carrierCopy && doc.kind !== "packing") throw new Error("Packing list required");
  const table = commercialNotifications;
  const template =
    doc.kind === "packing"
      ? (doc.carrierCopy ? "shipment_carrier_packing_list" : "shipment_packing_list")
      : doc.kind === "accepted"
        ? "offer_accepted"
        : "order_proforma";
  const match = and(
    eq(table.id, doc.id),
    eq(table.orderId, doc.orderId),
    eq(table.recipient, doc.recipient),
    eq(table.template, template),
  );
  try {
    const [claim] = await db
      .insert(table)
      .values({
        id: doc.id,
        dossierId: doc.dossierId,
        orderId: doc.orderId,
        recipient: doc.recipient,
        template,
        locale: doc.locale,
        status: "sending",
      })
      .onConflictDoUpdate({
        target: table.id,
        set: { status: "sending", detail: null, createdAt: new Date() },
        setWhere: and(match, eq(table.status, "failed")),
      })
      .returning({ id: table.id });
    if (!claim) {
      const [existing] = await db.select({ status: table.status }).from(table).where(match).limit(1);
      return existing?.status === "sent";
    }
    const result = await sendDocumentMail(doc);
    await db
      .update(table)
      .set({ status: result.sent ? "sent" : "failed", detail: result.messageId ?? result.detail })
      .where(match);
    return result.sent;
  } catch {
    // The document or parcel is already recorded. Report incomplete delivery
    // without prompting the operator to create a second shipment.
    return false;
  }
}
