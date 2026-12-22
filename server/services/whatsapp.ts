import { outboundFetch } from "../_core/fetch";
import { readIntegration } from "./integration-settings";

export type WhatsAppOutcome = { sent: true; id: string | null } | { sent: false; detail: string };

function safePhone(value: string) { return /^\+[1-9]\d{7,14}$/.test(value); }

export async function sendWhatsAppTemplate(input: { to: string; template: string; language?: string; parameters?: string[]; jpeg?: Buffer }): Promise<WhatsAppOutcome> {
  const config = await readIntegration("whatsapp");
  const phoneId = config.settings.phoneNumberId;
  const version = (config.settings.graphApiVersion || "v27.0").replace(/^v?/, "v");
  if (!config.secret || !phoneId) return { sent: false, detail: "La connexion WhatsApp Cloud API n’est pas configurée." };
  if (!safePhone(input.to)) return { sent: false, detail: "Le numéro WhatsApp doit être au format international +..." };
  if (!/^[a-z0-9_]{3,120}$/i.test(input.template)) return { sent: false, detail: "Nom de modèle WhatsApp invalide." };
  try {
    let imageId: string | undefined;
    if (input.jpeg) {
      // Meta cannot open a customer session. Upload the attachment only for
      // this opted-in notification, never share a public URL or session.
      if (input.jpeg.length > 5_000_000) return { sent: false, detail: "La photo dépasse 5 Mo pour WhatsApp. Elle reste disponible dans la commande." };
      const data = new FormData();
      data.set("messaging_product", "whatsapp");
      data.set("type", "image/jpeg");
      data.set("file", new Blob([new Uint8Array(input.jpeg)], { type: "image/jpeg" }), "shipment.jpg");
      const upload = await outboundFetch(`https://graph.facebook.com/${version}/${encodeURIComponent(phoneId)}/media`, {
        method: "POST", headers: { Authorization: `Bearer ${config.secret}` }, body: data,
        timeoutMs: 25_000, redirect: "error",
      });
      const media = await upload.json().catch(() => ({})) as { id?: string };
      if (!upload.ok || typeof media.id !== "string" || !/^\d+$/.test(media.id)) {
        return { sent: false, detail: `Envoi de la photo à WhatsApp non confirmé (HTTP ${upload.status}).` };
      }
      imageId = media.id;
    }
    const components = [
      ...(imageId ? [{ type: "header", parameters: [{ type: "image", image: { id: imageId } }] }] : []),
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
    if (!payload.messages?.[0]?.id) return { sent: false, detail: "WhatsApp n’a pas confirmé la prise en charge du message." };
    return { sent: true, id: payload.messages[0].id };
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

export async function sendCustomerPhotoWhatsApp(input: { to: string; reference: string; jpeg?: Buffer; locale?: string | null }): Promise<WhatsAppOutcome> {
  if (!input.jpeg) return { sent: false, detail: "Mettre à jour l’application Stock pour joindre les photos privées à WhatsApp." };
  const config = await readIntegration("whatsapp");
  return sendWhatsAppTemplate({ to: input.to, template: config.settings.shipmentPhotoTemplate || "shipment_photo",
    language: input.locale || "fr", parameters: [input.reference], jpeg: input.jpeg });
}
