import { env } from "../_core/env";
import { submitLocal, localReady } from "./vds-mail";
import { buildStockBulletinXlsx, stockBulletinFilename } from "./stock-bulletin-xlsx";
import { bulletinDraft, bulletinSubject, type BulletinLocale, type BulletinScope, type BulletinSnapshot } from "@shared/stock-bulletin";

export type BulletinSendOutcome = { sent: true; id: string } | { sent: false; reason: string };

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Origine canonique configurée (jamais une URL locale). */
export function bulletinOrigin(): string {
  const fallback = "https://semelsavunma.com";
  try {
    const url = new URL(env.config("SITE_URL", fallback));
    if (url.protocol === "https:" && !url.username && !url.password &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) && !/\.(?:localhost|local|internal|test|invalid)$/i.test(url.hostname)) {
      return url.origin;
    }
  } catch { /* Invalid local configuration must never appear in a customer email. */ }
  return fallback;
}

/** Rend le corps texte du brouillon en HTML simple, liens cliquables. */
export function bulletinHtml(body: string): string {
  const lines = body.split("\n").map((line) => {
    const escaped = escapeHtml(line);
    return escaped.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
  });
  return `<div style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:720px">${lines
    .map((line) => `<p style="margin:0 0 6px">${line || "&nbsp;"}</p>`)
    .join("")}</div>`;
}

/** Envoie le bulletin à un destinataire avec le fichier XLSX en pièce jointe. */
export async function sendBulletinTo(input: {
  to: string;
  locale: BulletinLocale;
  snapshot: BulletinSnapshot;
  scope: BulletinScope;
  subject?: string;
  body?: string;
}): Promise<BulletinSendOutcome> {
  if (!localReady()) return { sent: false, reason: "not_configured" };
  const draft = bulletinDraft(input.locale, input.snapshot, input.scope);
  const subject = input.subject?.trim() || draft.subject;
  const body = input.body?.trim() ? input.body : draft.body;
  const xlsx = buildStockBulletinXlsx(input.snapshot, { locale: input.locale, showQuantities: input.scope.showQuantities });
  try {
    const id = await submitLocal({
      to: [input.to],
      subject: subject || bulletinSubject(input.locale),
      html: bulletinHtml(body),
      sales: true,
      xlsx: { filename: stockBulletinFilename(input.snapshot.generatedAt), base64: xlsx.toString("base64") },
    });
    return { sent: true, id };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}
