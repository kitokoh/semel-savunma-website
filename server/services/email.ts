// ── AGENT-OWNED: outbound e-mail ─────────────────────────────────────────────
// The platform's `_core/email.ts` is signature-only (it throws), so real
// delivery goes through a provider's HTTP API using the app owner's own key.
//
// Provider: Resend (https://resend.com) — one POST, one API key, no SDK.
//   RESEND_API_KEY      secret  — set under Web Admin → Secrets (dev AND prod)
//   QUOTE_NOTIFY_EMAIL  config  — where quote requests land (default below)
//   QUOTE_FROM_EMAIL    config  — verified sender (default: Resend's test sender)
//
// Nothing here pretends to have sent anything: every call returns an explicit
// outcome, and the caller stores it on the row so the admin screen can show the
// truth ("envoyé" vs "clé non configurée").
import { outboundFetch } from "../_core/fetch";
import { env } from "../_core/env";
import * as cms from "../cms";
import { readIntegration } from "./integration-settings";
import {
  customerStatusBody,
  customerStatusFooter,
  customerStatusGreeting,
  customerStatusHeading,
  customerStatusSubject,
  dirOf,
  emailLabel,
  orderStatusLabel,
  returnKindLabel,
  toEmailLocale,
  type EmailLocale,
} from "./email-i18n";

export type EmailOutcome =
  | { sent: true; id: string | null }
  | { sent: false; reason: "not_configured" | "disabled" | "provider_error"; detail: string };

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** The API key is a host secret and is never stored in the CMS database. */
export function emailConfigured(): boolean {
  try {
    return Boolean(env.secret("RESEND_API_KEY"));
  } catch {
    return false;
  }
}

const MAIL_SETTING_KEYS = [
  "email.recipient",
  "email.from",
  "email.notify.quotes",
  "email.notify.returns",
  "email.notify.newOrders",
  "email.notify.orderStatus",
] as const;

function enabled(value: string | undefined, fallback = true): boolean {
  return value === undefined ? fallback : value === "true";
}

async function mailPreferences() {
  const values = await cms.readStoredSettings([...MAIL_SETTING_KEYS]);
  const integration = await readIntegration("resend");
  let environmentKey: string | null = null;
  try { environmentKey = env.secret("RESEND_API_KEY"); } catch { /* configured later from the admin integrations screen */ }
  return {
    apiKey: integration.secret ?? environmentKey,
    recipient: values["email.recipient"] ?? env.config("QUOTE_NOTIFY_EMAIL", "info@semelsavunma.com"),
    from: values["email.from"] ?? env.config("QUOTE_FROM_EMAIL", "Semel Savunma <onboarding@resend.dev>"),
    notifyQuotes: enabled(values["email.notify.quotes"]),
    notifyReturns: enabled(values["email.notify.returns"]),
    notifyNewOrders: enabled(values["email.notify.newOrders"]),
    notifyOrderStatus: enabled(values["email.notify.orderStatus"]),
  };
}

export async function emailDeliveryStatus() {
  const settings = await mailPreferences();
  const { apiKey: _neverExpose, ...safe } = settings;
  return { configured: Boolean(settings.apiKey), ...safe };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Enveloppe commune : la direction d'écriture suit la langue du message, sans
 * quoi un e-mail arabe s'affiche de gauche à droite chez son destinataire.
 */
function wrapHtml(locale: EmailLocale, inner: string): string {
  return `<div dir="${dirOf(locale)}" style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px;text-align:start">${inner}</div>`;
}

async function send(payload: {
  to: string[];
  subject: string;
  html: string;
  replyTo?: string;
  enabled?: boolean;
}): Promise<EmailOutcome> {
  if (payload.enabled === false) {
    return { sent: false, reason: "disabled", detail: "Cette notification est désactivée dans les réglages e-mail." };
  }
  const settings = await mailPreferences();
  if (!settings.apiKey) {
    return {
      sent: false,
      reason: "not_configured",
      detail: "RESEND_API_KEY absent — la demande est enregistrée mais aucun e-mail n'a été envoyé.",
    };
  }
  try {
    if (!settings.from || /[\r\n]/.test(settings.from)) {
      return { sent: false, reason: "provider_error", detail: "L'adresse d'expédition configurée est invalide." };
    }
    const res = await outboundFetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: settings.from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
      }),
      timeoutMs: 12_000,
    });
    const text = await res.text();
    if (!res.ok) {
      return { sent: false, reason: "provider_error", detail: `Resend ${res.status}: ${text.slice(0, 300)}` };
    }
    let id: string | null = null;
    try {
      id = (JSON.parse(text) as { id?: string }).id ?? null;
    } catch {
      id = null;
    }
    return { sent: true, id };
  } catch (e) {
    return {
      sent: false,
      reason: "provider_error",
      detail: e instanceof Error ? e.message : "échec réseau inconnu",
    };
  }
}

export async function sendIntegrationTestEmail(to: string): Promise<EmailOutcome> {
  return send({
    to: [to], subject: "Semel Savunma — test de notification",
    html: wrapHtml("fr", "<h1>Connexion e-mail vérifiée</h1><p>Ce message confirme que l’envoi depuis l’espace d’administration fonctionne.</p>"),
  });
}

export async function sendOrderPhotoNotification(input: { to: string; customerName?: string | null; reference: string; title: string; photoPath: string; locale?: string | null }): Promise<EmailOutcome> {
  const locale = toEmailLocale(input.locale);
  const origin = env.config("SITE_URL", "https://semelsavunma.com.tr").replace(/\/$/, "");
  const photoUrl = `${origin}${input.photoPath}`;
  const labels = locale === "fr"
    ? { hi: `Bonjour ${input.customerName || ""},`, intro: "Une nouvelle photo accompagne le suivi de votre commande.", open: "Voir la photo", title: "Mise à jour de commande" }
    : locale === "tr"
    ? { hi: `Merhaba ${input.customerName || ""},`, intro: "Sipariş takibinize yeni bir fotoğraf eklendi.", open: "Fotoğrafı görüntüle", title: "Sipariş güncellemesi" }
    : { hi: `Hello ${input.customerName || ""},`, intro: "A new photo has been added to your order updates.", open: "View photo", title: "Order update" };
  const html = wrapHtml(locale, `<h1 style="font-size:22px">${escapeHtml(labels.hi)}</h1><p>${escapeHtml(labels.intro)}</p><p><strong>${escapeHtml(input.reference)}</strong> · ${escapeHtml(input.title)}</p><p><a href="${escapeHtml(photoUrl)}" style="display:inline-block;padding:12px 18px;background:#2457a7;color:#fff;text-decoration:none">${escapeHtml(labels.open)}</a></p><p><img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(input.title)}" style="display:block;width:100%;max-width:560px;height:auto;border-radius:8px" /></p>`);
  return send({ to: [input.to], subject: `${labels.title} — ${input.reference}`, html });
}

export type QuoteEmailData = {
  fullName: string;
  company?: string | null;
  email: string;
  phone?: string | null;
  country?: string | null;
  productCode?: string | null;
  quantity?: string | null;
  message: string;
  locale: string;
  reference: string;
};

/** Notifies the sales desk that a new quote request arrived. */
export async function sendQuoteNotification(q: QuoteEmailData): Promise<EmailOutcome> {
  const settings = await mailPreferences();
  const locale = toEmailLocale(q.locale);
  const rows: [string, string | null | undefined][] = [
    [emailLabel(locale, "fullName"), q.fullName],
    [emailLabel(locale, "company"), q.company],
    [emailLabel(locale, "email"), q.email],
    [emailLabel(locale, "phone"), q.phone],
    [emailLabel(locale, "country"), q.country],
    [emailLabel(locale, "productCode"), q.productCode],
    [emailLabel(locale, "quantity"), q.quantity],
    [emailLabel(locale, "formLocale"), locale],
    [emailLabel(locale, "file"), q.reference],
  ];
  const html = wrapHtml(
    locale,
    `
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b8873c;margin:0 0 6px">
        ${escapeHtml(emailLabel(locale, "quoteTitle"))}
      </p>
      <h1 style="font-size:22px;margin:0 0 18px">${escapeHtml(q.fullName)}${
        q.company ? ` — ${escapeHtml(q.company)}` : ""
      }</h1>
      <table style="border-collapse:collapse;width:100%;font-size:14px">
        ${rows
          .filter(([, v]) => v)
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px 6px 0;color:#5b6672;white-space:nowrap">${escapeHtml(k)}</td>
                   <td style="padding:6px 0;border-bottom:1px solid #e6e2d9">${escapeHtml(String(v))}</td></tr>`,
          )
          .join("")}
      </table>
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5b6672;margin:22px 0 6px">${escapeHtml(
        emailLabel(locale, "message"),
      )}</p>
      <div style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f4f1eb;padding:14px 16px;border-left:3px solid #b8873c">
        ${escapeHtml(q.message)}
      </div>
      <p style="font-size:12px;color:#5b6672;margin-top:22px">
        ${escapeHtml(emailLabel(locale, "replyHint"))}
      </p>`,
  );

  return send({
    to: [settings.recipient],
    subject: `[Devis] ${q.productCode ? q.productCode + " — " : ""}${q.fullName}${
      q.company ? ` (${q.company})` : ""
    }`,
    html,
    replyTo: q.email,
    enabled: settings.notifyQuotes,
  });
}

/** Sends a reviewed, request-specific quotation. Prices are never published publicly. */
export async function sendCustomerQuotation(input: {
  to: string; customerName: string; productCode: string; quantity?: string | null;
  reference: string; unitPrice: string; currency: string; validUntil: string;
  adminNote?: string | null; locale?: string | null;
}): Promise<EmailOutcome> {
  const locale = toEmailLocale(input.locale);
  const labels = locale === "tr"
    ? { title: "Fiyat teklifiniz", greeting: `Merhaba ${input.customerName},`, intro: "Talebiniz için hazırlanan teklif aşağıdadır.", reference: "Teklif referansı", product: "Ürün referansı", quantity: "Miktar", price: "Birim fiyat", valid: "Son geçerlilik tarihi", note: "Not", footer: "Bu teklif, siparişin yazılı olarak onaylanmasına tabidir." }
    : locale === "fr"
    ? { title: "Votre offre de prix", greeting: `Bonjour ${input.customerName},`, intro: "Voici l’offre préparée pour votre demande.", reference: "Référence du devis", product: "Référence produit", quantity: "Quantité", price: "Prix unitaire", valid: "Valable jusqu’au", note: "Note", footer: "Cette offre doit être confirmée par écrit avant toute commande." }
    : { title: "Your quotation", greeting: `Hello ${input.customerName},`, intro: "Please find our quotation for your request below.", reference: "Quotation reference", product: "Product reference", quantity: "Quantity", price: "Unit price", valid: "Valid until", note: "Note", footer: "Please confirm the quotation in writing before placing an order." };
  const ref = `DEV-${new Date().getFullYear()}-${input.reference.slice(0, 6).toUpperCase()}`;
  const rows: [string, string][] = [
    [labels.reference, ref], [labels.product, input.productCode],
    ...(input.quantity ? [[labels.quantity, input.quantity] as [string, string]] : []),
    [labels.price, `${input.unitPrice} ${input.currency}`], [labels.valid, input.validUntil],
  ];
  const html = wrapHtml(locale, `<p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#2457a7">${escapeHtml(labels.title)}</p>
    <h1 style="font-size:22px">${escapeHtml(labels.greeting)}</h1><p>${escapeHtml(labels.intro)}</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([k,v]) => `<tr><td style="padding:8px 12px 8px 0;color:#526174">${escapeHtml(k)}</td><td style="padding:8px 0;border-bottom:1px solid #e6eaf0"><b>${escapeHtml(v)}</b></td></tr>`).join("")}</table>
    ${input.adminNote ? `<h2 style="font-size:15px;margin-top:22px">${escapeHtml(labels.note)}</h2><p style="white-space:pre-wrap">${escapeHtml(input.adminNote)}</p>` : ""}
    <p style="font-size:12px;color:#526174;margin-top:24px">${escapeHtml(labels.footer)}</p>`);
  return send({ to: [input.to], subject: `${labels.title} — ${ref}`, html });
}

/** Tells the customer their order status changed — in the customer's language. */
export async function sendOrderStatusEmail(input: {
  to: string;
  customerName: string | null;
  reference: string;
  /** Code du statut (`shipped`…) : le libellé est traduit ici. */
  status: string;
  /** Libellé déjà traduit, si l'appelant en fournit un. */
  statusLabel?: string | null;
  locale?: string | null;
  note?: string | null;
}): Promise<EmailOutcome> {
  const settings = await mailPreferences();
  const locale = toEmailLocale(input.locale);
  const statusLabel = (input.statusLabel ?? "").trim() || orderStatusLabel(locale, input.status);
  const html = wrapHtml(
    locale,
    `
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b8873c;margin:0 0 6px">
        ${escapeHtml(emailLabel(locale, "statusTitle"))}
      </p>
      <h1 style="font-size:22px;margin:0 0 14px">${escapeHtml(customerStatusHeading(locale, input.reference))}</h1>
      <p style="font-size:15px;line-height:1.6">
        ${escapeHtml(customerStatusGreeting(locale, input.customerName))}<br>
        ${customerStatusBody(locale, escapeHtml(statusLabel))}
      </p>
      ${
        input.note
          ? `<div style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f4f1eb;padding:14px 16px;border-left:3px solid #b8873c;margin-top:16px">${escapeHtml(
              input.note,
            )}</div>`
          : ""
      }
      <p style="font-size:13px;color:#5b6672;margin-top:22px">
        ${escapeHtml(customerStatusFooter(locale))}
      </p>`,
  );

  return send({
    to: [input.to],
    subject: customerStatusSubject(locale, input.reference, statusLabel),
    html,
    enabled: settings.notifyOrderStatus,
  });
}

/** Notifies the sales desk when a signed-in customer creates an order. */
export async function sendNewOrderNotification(input: {
  reference: string;
  customerName: string | null;
  customerEmail: string | null;
  locale?: string | null;
  note?: string | null;
}): Promise<EmailOutcome> {
  const settings = await mailPreferences();
  const locale = toEmailLocale(input.locale);
  const html = wrapHtml(
    locale,
    `
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#0047ba;margin:0 0 6px">${escapeHtml(
        emailLabel(locale, "newOrderTitle"),
      )}</p>
      <h1 style="font-size:22px;margin:0 0 18px">${escapeHtml(input.reference)}</h1>
      <p><strong>${escapeHtml(emailLabel(locale, "customer"))} :</strong> ${escapeHtml(
        input.customerName || emailLabel(locale, "customer"),
      )}</p>
      <p><strong>${escapeHtml(emailLabel(locale, "email"))} :</strong> ${escapeHtml(input.customerEmail || "—")}</p>
      ${input.note ? `<p style="white-space:pre-wrap;background:#f4f1eb;padding:14px">${escapeHtml(input.note)}</p>` : ""}`,
  );
  return send({
    to: [settings.recipient],
    subject: `[Commande] ${input.reference} — ${input.customerName || input.customerEmail || "Nouveau client"}`,
    html,
    replyTo: input.customerEmail ?? undefined,
    enabled: settings.notifyNewOrders,
  });
}

export type ReturnEmailData = {
  email: string;
  orderReference: string;
  kind: string;
  message?: string | null;
  locale: string;
  reference: string;
};

/** Notifies the sales desk that a return / cancellation request arrived. */
export async function sendReturnNotification(r: ReturnEmailData): Promise<EmailOutcome> {
  const settings = await mailPreferences();
  const locale = toEmailLocale(r.locale);
  const kindLabel = returnKindLabel(locale, r.kind);
  const rows: [string, string | null | undefined][] = [
    [emailLabel(locale, "email"), r.email],
    [emailLabel(locale, "orderNumber"), r.orderReference],
    [emailLabel(locale, "requestKind"), kindLabel],
    [emailLabel(locale, "formLocale"), locale],
    [emailLabel(locale, "file"), r.reference],
  ];
  const html = wrapHtml(
    locale,
    `
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b8873c;margin:0 0 6px">
        ${escapeHtml(emailLabel(locale, "returnTitle"))}
      </p>
      <h1 style="font-size:22px;margin:0 0 18px">${escapeHtml(r.orderReference)}</h1>
      <table style="border-collapse:collapse;width:100%;font-size:14px">
        ${rows
          .filter(([, v]) => v)
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px 6px 0;color:#5b6672;white-space:nowrap">${escapeHtml(k)}</td>
                   <td style="padding:6px 0;border-bottom:1px solid #e6e2d9">${escapeHtml(String(v))}</td></tr>`,
          )
          .join("")}
      </table>
      ${
        r.message
          ? `<p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5b6672;margin:22px 0 6px">${escapeHtml(
              emailLabel(locale, "message"),
            )}</p>
             <div style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f4f1eb;padding:14px 16px;border-left:3px solid #b8873c">${escapeHtml(
               r.message,
             )}</div>`
          : ""
      }
      <p style="font-size:12px;color:#5b6672;margin-top:22px">
        ${escapeHtml(emailLabel(locale, "replyHint"))}
      </p>`,
  );

  return send({
    to: [settings.recipient],
    subject: `[Retour] ${r.orderReference} — ${kindLabel}`,
    html,
    replyTo: r.email,
    enabled: settings.notifyReturns,
  });
}

/** Sends a delivery check only to the admin-configured recipient. */
export async function sendTestEmail(): Promise<EmailOutcome> {
  const settings = await mailPreferences();
  return send({
    to: [settings.recipient],
    subject: "Semel Savunma — test de messagerie",
    html: "<p>La configuration des e-mails Semel Savunma fonctionne.</p>",
  });
}
