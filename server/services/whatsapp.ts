import { outboundFetch } from "../_core/fetch";
import { readIntegration } from "./integration-settings";

export type WhatsAppOutcome = { sent: true; id: string | null } | { sent: false; detail: string };

function safePhone(value: string) { return /^\+[1-9]\d{7,14}$/.test(value); }

export async function sendWhatsAppTemplate(input: { to: string; template: string; language?: string; parameters?: string[]; headerImageUrl?: string }): Promise<WhatsAppOutcome> {
  const config = await readIntegration("whatsapp");
  const phoneId = config.settings.phoneNumberId;
  const version = (config.settings.graphApiVersion || "v27.0").replace(/^v?/, "v");
  if (!config.secret || !phoneId) return { sent: false, detail: "La connexion WhatsApp Cloud API n’est pas configurée." };
  if (!safePhone(input.to)) return { sent: false, detail: "Le numéro WhatsApp doit être au format international +..." };
  if (!/^[a-z0-9_]{3,120}$/i.test(input.template)) return { sent: false, detail: "Nom de modèle WhatsApp invalide." };
  try {
    const components = [
      ...(input.headerImageUrl ? [{ type: "header", parameters: [{ type: "image", image: { link: input.headerImageUrl } }] }] : []),
      ...(input.parameters?.length ? [{ type: "body", parameters: input.parameters.map((text) => ({ type: "text", text: text.slice(0, 900) })) }] : []),
    ];
    const response = await outboundFetch(`https://graph.facebook.com/${version}/${encodeURIComponent(phoneId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: input.to.replace(/\D/g, ""), type: "template",
        template: { name: input.template, language: { code: input.language ?? "fr" }, ...(components.length ? { components } : {}) } }),
      timeoutMs: 15_000,
    });
    const payload = await response.json().catch(() => ({})) as { messages?: { id?: string }[]; error?: { message?: string } };
    if (!response.ok) return { sent: false, detail: `WhatsApp API ${response.status}: ${payload.error?.message ?? "envoi refusé"}` };
    return { sent: true, id: payload.messages?.[0]?.id ?? null };
  } catch (error) {
    return { sent: false, detail: error instanceof Error ? error.message : "Échec réseau WhatsApp." };
  }
}

export async function sendAdminNewOrderWhatsApp(input: { reference: string; customerName: string }) {
  const config = await readIntegration("whatsapp");
  if (!config.settings.adminPhone) return { sent: false as const, detail: "Numéro WhatsApp de réception non défini." };
  return sendWhatsAppTemplate({ to: config.settings.adminPhone, template: config.settings.newOrderTemplate || "new_order", parameters: [input.customerName, input.reference] });
}

export async function sendCustomerStatusWhatsApp(input: { to: string; reference: string; status: string; locale?: string | null }) {
  const config = await readIntegration("whatsapp");
  return sendWhatsAppTemplate({ to: input.to, template: config.settings.orderStatusTemplate || "order_status", language: input.locale || "fr", parameters: [input.reference, input.status] });
}

export async function sendWhatsAppTest(input: { to: string }) {
  const config = await readIntegration("whatsapp");
  return sendWhatsAppTemplate({ to: input.to, template: config.settings.testTemplate || "hello_world", language: config.settings.testLanguage || "en_US" });
}

export async function sendCustomerPhotoWhatsApp(input: { to: string; reference: string; photoUrl: string; locale?: string | null }) {
  const config = await readIntegration("whatsapp");
  return sendWhatsAppTemplate({ to: input.to, template: config.settings.shipmentPhotoTemplate || "shipment_photo",
    language: input.locale || "fr", parameters: [input.reference], headerImageUrl: input.photoUrl });
}
