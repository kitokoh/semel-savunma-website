import { env } from "../_core/env";
import * as cms from "../cms";
import { automatic, localReady, submitLocal } from "./vds-mail";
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

export const emailConfigured = localReady;

const MAIL_SETTING_KEYS = [
  "email.recipient",
  "email.notify.quotes",
  "email.notify.returns",
  "email.notify.newOrders",
  "email.notify.orderStatus",
] as const;

function enabled(value: string | undefined, fallback = true): boolean {
  return value === undefined ? fallback : value === "true";
}

export function officeRecipient(value?: string) {
  const address = value?.trim().toLowerCase();
  if (!address || address === "info@semelsavunma.com") return "info@semelsavunma.com.tr";
  return ["contact@semelsavunma.com.tr","info@semelsavunma.com.tr"].includes(address) ? address : "";
}

export async function mailPreferences() {
  const values = await cms.readStoredSettings([...MAIL_SETTING_KEYS]);
  return {
    recipient: officeRecipient(values["email.recipient"] || env.config("QUOTE_NOTIFY_EMAIL", "")),
    from: automatic,
    notifyQuotes: enabled(values["email.notify.quotes"]),
    notifyReturns: enabled(values["email.notify.returns"]),
    notifyNewOrders: enabled(values["email.notify.newOrders"]),
    notifyOrderStatus: enabled(values["email.notify.orderStatus"]),
  };
}

export async function emailDeliveryStatus() {
  const settings = await mailPreferences();
  return { configured: localReady() && !!settings.recipient, ...settings };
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
  sales?: boolean;
  pdf?: string;
  replyTo?: string;
  enabled?: boolean;
}): Promise<EmailOutcome> {
  if (payload.enabled === false) {
    return { sent: false, reason: "disabled", detail: "Cette notification est désactivée dans les réglages e-mail." };
  }
  if (!localReady()) return { sent: false, reason: "not_configured", detail: "Messagerie VDS inactive." };
  try {
    return { sent: true, id: await submitLocal(payload) };
  } catch {
    return { sent: false, reason: "provider_error", detail: "Remise au VDS non confirmée. Vérifier la file avant de réessayer." };
  }
}

export async function notifySignup() {
  if (!localReady()) return;
  const settings = await mailPreferences();
  const result = await send({ to: [settings.recipient], subject: "Semel Savunma — Yeni hesap / New account",
    html: "<p>Yeni hesap oluşturuldu. / Nouveau compte créé. / New account created.</p>" });
  if (!result.sent) console.warn("signup.mail", result.reason);
}

export async function sendIntegrationTestEmail(to: string): Promise<EmailOutcome> {
  return send({
    to: [to], subject: "Semel Savunma — test de notification",
    html: wrapHtml("fr", "<h1>Connexion e-mail vérifiée</h1><p>Ce message confirme que l’envoi depuis l’espace d’administration fonctionne.</p>"),
  });
}

export async function sendOrderPhotoNotification(input: { to: string; customerName?: string | null; reference: string; orderId: string; locale?: string | null }): Promise<EmailOutcome> {
  const locale = toEmailLocale(input.locale);
  const origin = env.config("SITE_URL", "https://semelsavunma.com").replace(/\/$/, "");
  const url = `${origin}/${locale}/hesabim/siparisler/${encodeURIComponent(input.orderId)}`;
  const [hello, title, text, open] = {
    fr: ["Bonjour", "Nouvelle photo d’expédition", "Connectez-vous à votre espace client pour consulter la photo de votre commande.", "Voir la commande"],
    tr: ["Merhaba", "Yeni sevkiyat fotoğrafı", "Sipariş fotoğrafını görmek için müşteri hesabınıza giriş yapın.", "Siparişi görüntüle"],
    en: ["Hello", "New shipment photo", "Sign in to your account to view the photo attached to your order.", "View order"],
    ar: ["مرحبًا", "صورة جديدة للشحنة", "سجّل الدخول إلى حسابك لعرض الصورة المرفقة بطلبك.", "عرض الطلب"],
    ru: ["Здравствуйте", "Новое фото отправления", "Войдите в личный кабинет, чтобы увидеть фотографию заказа.", "Открыть заказ"],
    uk: ["Вітаємо", "Нове фото відправлення", "Увійдіть до свого облікового запису, щоб переглянути фото замовлення.", "Переглянути замовлення"],
  }[locale];
  const html = wrapHtml(locale, `<h1 style="font-size:22px">${escapeHtml([hello, input.customerName].filter(Boolean).join(" "))}</h1><p>${text}</p><p><strong>${escapeHtml(input.reference)}</strong></p><p><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 18px;background:#2457a7;color:#fff;text-decoration:none">${open}</a></p>`);
  return send({ to: [input.to], subject: `${title} — ${input.reference}`, html });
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
  // Une boîte de bureau refusée par `officeRecipient` laisse un destinataire
  // vide : on s'arrête ici plutôt que de remettre au transport une enveloppe
  // sans destinataire (constat BH-1).
  if (!settings.recipient) {
    return { sent: false, reason: "not_configured", detail: "Aucune boîte interne validée pour la notification." };
  }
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

/** Confirms receipt of an authenticated customer's multi-line quotation request.
 * No price is disclosed and no order is implied at this stage.
 */
export async function sendCustomerQuoteReceipt(input: {
  to: string;
  customerName: string;
  reference: string;
  locale?: string | null;
  lines: Array<{ productCode: string; productName: string; quantity: number }>;
}): Promise<EmailOutcome> {
  const locale = toEmailLocale(input.locale);
  const labels = locale === "tr"
    ? { title: "Talebiniz alındı", greeting: `Merhaba ${input.customerName},`, intro: "Fiyat talebinizi aldık. Ekibimiz fiyat ve teslimat koşullarını inceleyip size teklif gönderecektir.", reference: "Talep referansı", code: "Parça no.", product: "Ürün", quantity: "Miktar", footer: "Bu e-posta bir sipariş onayı değildir; henüz fiyat veya stok ayırma işlemi yapılmamıştır." }
    : locale === "fr"
      ? { title: "Demande bien reçue", greeting: `Bonjour ${input.customerName},`, intro: "Nous avons reçu votre demande de prix. Notre équipe vérifie les tarifs et les conditions de livraison avant de vous transmettre une offre.", reference: "Référence de demande", code: "Référence", product: "Produit", quantity: "Quantité", footer: "Cet e-mail ne confirme pas une commande. Aucun prix ni stock n’est réservé à ce stade." }
      : { title: "Request received", greeting: `Hello ${input.customerName},`, intro: "We received your quotation request. Our team is checking pricing and delivery terms and will send you an offer.", reference: "Request reference", code: "Part no.", product: "Product", quantity: "Quantity", footer: "This email does not confirm an order. No price or stock has been reserved at this stage." };
  const rows = input.lines.map((line) => `<tr><td style="padding:9px 8px;border-bottom:1px solid #e6e2d9;font-family:monospace">${escapeHtml(line.productCode)}</td><td style="padding:9px 8px;border-bottom:1px solid #e6e2d9">${escapeHtml(line.productName)}</td><td style="padding:9px 8px;border-bottom:1px solid #e6e2d9;text-align:right">${line.quantity}</td></tr>`).join("");
  const html = wrapHtml(locale, `<h1 style="font-size:22px">${escapeHtml(labels.title)}</h1><p>${escapeHtml(labels.greeting)}</p><p>${escapeHtml(labels.intro)}</p><p><strong>${escapeHtml(labels.reference)}:</strong> <span style="font-family:monospace">${escapeHtml(input.reference)}</span></p><table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr><th style="text-align:left;padding:8px">${escapeHtml(labels.code)}</th><th style="text-align:left;padding:8px">${escapeHtml(labels.product)}</th><th style="text-align:right;padding:8px">${escapeHtml(labels.quantity)}</th></tr></thead><tbody>${rows}</tbody></table><p style="font-size:12px;color:#5b6672;margin-top:20px">${escapeHtml(labels.footer)}</p>`);
  return send({ to: [input.to], subject: `${labels.title} — ${input.reference}`, html });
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
  return send({ sales: true, to: [input.to], subject: `${labels.title} — ${ref}`, html });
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
  // Même règle que pour la demande de devis (BH-1) : une boîte de bureau
  // refusée laisse un destinataire vide, la notification s'arrête avant le
  // transport.
  if (!settings.recipient) {
    return { sent: false, reason: "not_configured", detail: "Aucune boîte interne validée pour la notification." };
  }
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
  // Même règle que pour la demande de devis (BH-1) : un destinataire vide
  // n'atteint jamais le transport.
  if (!settings.recipient) {
    return { sent: false, reason: "not_configured", detail: "Aucune boîte interne validée pour la notification." };
  }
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

export async function sendDeskReply(to:string, message:string, reference:string, pdf?:string) {
  return send({sales:true,to:[to],subject:(pdf?"Proforma":"Semel Savunma")+" - "+reference,
    html:wrapHtml("fr",'<p dir="auto" style="white-space:pre-wrap">'+escapeHtml(message)+'</p>'),pdf});
}
