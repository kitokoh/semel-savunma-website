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

export type EmailOutcome =
  | { sent: true; id: string | null }
  | { sent: false; reason: "not_configured" | "provider_error"; detail: string };

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** True when a provider key is present — used to tell the UI what to expect. */
export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function quoteRecipient(): string {
  return env.config("QUOTE_NOTIFY_EMAIL", "info@semelsavunma.com");
}

function fromAddress(): string {
  return env.config("QUOTE_FROM_EMAIL", "Semel Savunma <onboarding@resend.dev>");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function send(payload: {
  to: string[];
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<EmailOutcome> {
  if (!emailConfigured()) {
    return {
      sent: false,
      reason: "not_configured",
      detail: "RESEND_API_KEY absent — la demande est enregistrée mais aucun e-mail n'a été envoyé.",
    };
  }
  try {
    const res = await outboundFetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.secret("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress(),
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
  const rows: [string, string | null | undefined][] = [
    ["Nom", q.fullName],
    ["Société", q.company],
    ["E-mail", q.email],
    ["Téléphone", q.phone],
    ["Pays", q.country],
    ["Référence demandée", q.productCode],
    ["Quantité", q.quantity],
    ["Langue du formulaire", q.locale],
    ["Dossier", q.reference],
  ];
  const html = `
    <div style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px">
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b8873c;margin:0 0 6px">
        Semel Savunma — nouvelle demande de devis
      </p>
      <h1 style="font-size:22px;margin:0 0 18px">${escapeHtml(q.fullName)}${
        q.company ? ` — ${escapeHtml(q.company)}` : ""
      }</h1>
      <table style="border-collapse:collapse;width:100%;font-size:14px">
        ${rows
          .filter(([, v]) => v)
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px 6px 0;color:#5b6672;white-space:nowrap">${k}</td>
                   <td style="padding:6px 0;border-bottom:1px solid #e6e2d9">${escapeHtml(String(v))}</td></tr>`,
          )
          .join("")}
      </table>
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5b6672;margin:22px 0 6px">Message</p>
      <div style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f4f1eb;padding:14px 16px;border-left:3px solid #b8873c">
        ${escapeHtml(q.message)}
      </div>
      <p style="font-size:12px;color:#5b6672;margin-top:22px">
        Répondez directement à cet e-mail pour joindre le demandeur.
      </p>
    </div>`;

  return send({
    to: [quoteRecipient()],
    subject: `[Devis] ${q.productCode ? q.productCode + " — " : ""}${q.fullName}${
      q.company ? ` (${q.company})` : ""
    }`,
    html,
    replyTo: q.email,
  });
}

/** Tells the customer their order status changed. */
export async function sendOrderStatusEmail(input: {
  to: string;
  customerName: string | null;
  reference: string;
  statusLabel: string;
  note?: string | null;
}): Promise<EmailOutcome> {
  const html = `
    <div style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:600px">
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b8873c;margin:0 0 6px">
        Semel Savunma — suivi de commande
      </p>
      <h1 style="font-size:22px;margin:0 0 14px">Commande ${escapeHtml(input.reference)}</h1>
      <p style="font-size:15px;line-height:1.6">
        Bonjour ${escapeHtml(input.customerName ?? "")},<br>
        le statut de votre commande est désormais : <strong>${escapeHtml(input.statusLabel)}</strong>.
      </p>
      ${
        input.note
          ? `<div style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f4f1eb;padding:14px 16px;border-left:3px solid #b8873c;margin-top:16px">${escapeHtml(
              input.note,
            )}</div>`
          : ""
      }
      <p style="font-size:13px;color:#5b6672;margin-top:22px">
        Vous pouvez suivre l'avancement à tout moment depuis votre espace client.
      </p>
    </div>`;

  return send({
    to: [input.to],
    subject: `Commande ${input.reference} — ${input.statusLabel}`,
    html,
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

const RETURN_KIND_LABEL: Record<string, string> = {
  panne: "Arıza / panne",
  iade: "İade / retour",
  iptal: "İptal / annulation",
};

/** Notifies the sales desk that a return / cancellation request arrived. */
export async function sendReturnNotification(r: ReturnEmailData): Promise<EmailOutcome> {
  const rows: [string, string | null | undefined][] = [
    ["E-mail", r.email],
    ["Numéro de commande", r.orderReference],
    ["Type de demande", RETURN_KIND_LABEL[r.kind] ?? r.kind],
    ["Langue du formulaire", r.locale],
    ["Dossier", r.reference],
  ];
  const html = `
    <div style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px">
      <p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#b8873c;margin:0 0 6px">
        Semel Savunma — nouvelle demande de retour / annulation
      </p>
      <h1 style="font-size:22px;margin:0 0 18px">${escapeHtml(r.orderReference)}</h1>
      <table style="border-collapse:collapse;width:100%;font-size:14px">
        ${rows
          .filter(([, v]) => v)
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px 6px 0;color:#5b6672;white-space:nowrap">${k}</td>
                   <td style="padding:6px 0;border-bottom:1px solid #e6e2d9">${escapeHtml(String(v))}</td></tr>`,
          )
          .join("")}
      </table>
      ${
        r.message
          ? `<p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5b6672;margin:22px 0 6px">Message</p>
             <div style="white-space:pre-wrap;font-size:14px;line-height:1.6;background:#f4f1eb;padding:14px 16px;border-left:3px solid #b8873c">${escapeHtml(
               r.message,
             )}</div>`
          : ""
      }
      <p style="font-size:12px;color:#5b6672;margin-top:22px">
        Répondez directement à cet e-mail pour joindre le demandeur.
      </p>
    </div>`;

  return send({
    to: [quoteRecipient()],
    subject: `[Retour] ${r.orderReference} — ${RETURN_KIND_LABEL[r.kind] ?? r.kind}`,
    html,
    replyTo: r.email,
  });
}
