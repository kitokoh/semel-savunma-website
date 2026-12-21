import { createSign } from "node:crypto";
import { outboundFetch } from "../_core/fetch";
import * as q from "../db";
import { orderStatusLabel, toEmailLocale } from "./email-i18n";
import { readIntegration } from "./integration-settings";

type ServiceAccount = { type?: string; project_id: string; client_email: string; private_key: string };
type PushContent = { title: string; body: string; data?: Record<string, string> };
type PushResult = { configured: boolean; sent: number; failed: number; detail: string | null };

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
let cachedAccessToken: { value: string; expiresAt: number; identity: string } | null = null;

function encode(value: string) {
  return Buffer.from(value).toString("base64url");
}

async function serviceAccount(): Promise<ServiceAccount | null> {
  const integration = await readIntegration("firebase");
  if (!integration.secret) return null;
  try {
    const value = JSON.parse(integration.secret) as Partial<ServiceAccount>;
    if (value.type !== "service_account") return null;
    if (!value.project_id || !value.client_email || !value.private_key) return null;
    return value as ServiceAccount;
  } catch {
    return null;
  }
}

async function accessToken(account: ServiceAccount): Promise<string> {
  const identity = `${account.project_id}:${account.client_email}`;
  if (cachedAccessToken?.identity === identity && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value;
  }
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${encode(JSON.stringify({
    iss: account.client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  }))}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${signer.sign(account.private_key, "base64url")}`;
  const response = await outboundFetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    timeoutMs: 10_000,
  });
  const result = await response.json().catch(() => ({})) as { access_token?: string; expires_in?: number };
  if (!response.ok || !result.access_token) {
    cachedAccessToken = null;
    throw new Error(`Google OAuth n’a pas délivré de jeton (${response.status}).`);
  }
  cachedAccessToken = { value: result.access_token, expiresAt: Date.now() + (result.expires_in ?? 3600) * 1000, identity };
  return result.access_token;
}

async function sendTokens(devices: Array<{ id: string; token: string }>, content: PushContent): Promise<PushResult> {
  const account = await serviceAccount();
  if (!account) return { configured: false, sent: 0, failed: devices.length, detail: "La clé de compte de service Firebase n’est pas configurée dans Administration → Intégrations." };
  if (!devices.length) return { configured: true, sent: 0, failed: 0, detail: "Aucun appareil inscrit aux notifications." };

  try {
    const bearer = await accessToken(account);
    const invalidIds: string[] = [];
    let sent = 0;
    for (let start = 0; start < devices.length; start += 500) {
      const batch = devices.slice(start, start + 500);
      const outcomes = await Promise.all(batch.map(async (device) => {
        try {
          const response = await outboundFetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.project_id)}/messages:send`, {
            method: "POST",
            headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
            body: JSON.stringify({ message: {
              token: device.token,
              notification: { title: content.title, body: content.body },
              data: Object.fromEntries(Object.entries(content.data ?? {}).map(([key, value]) => [key, String(value)])),
              android: { priority: "HIGH" },
            } }),
            timeoutMs: 10_000,
          });
          const payload = await response.json().catch(() => ({})) as { error?: { details?: Array<{ errorCode?: string }> } };
          const invalid = payload.error?.details?.some((item) => item.errorCode === "UNREGISTERED");
          return { ok: response.ok, invalid: !response.ok && invalid };
        } catch {
          return { ok: false, invalid: false };
        }
      }));
      sent += outcomes.filter((outcome) => outcome.ok).length;
      invalidIds.push(...outcomes.flatMap((outcome, index) => outcome.invalid ? [batch[index]!.id] : []));
    }
    await q.removePushDevicesById(invalidIds);
    const failed = devices.length - sent;
    return { configured: true, sent, failed, detail: failed ? "Certains appareils n’ont pas accepté la notification." : null };
  } catch (error) {
    cachedAccessToken = null;
    return { configured: true, sent: 0, failed: devices.length, detail: error instanceof Error ? error.message : "Échec de l’envoi FCM." };
  }
}

export async function sendPushToUser(userId: string, content: PushContent) {
  try {
    // The integration test can be launched from either app. Customer events
    // belong only on devices registered to the client application.
    const app = content.data?.kind === "test" ? undefined : "client";
    return await sendTokens(await q.listPushDevicesForUser(userId, app), content);
  } catch {
    // Push delivery is best-effort: an FCM outage or a temporary database
    // issue must never turn a saved order into a failed customer request.
    return { configured: false, sent: 0, failed: 0, detail: "Envoi de la notification impossible pour le moment." } satisfies PushResult;
  }
}

export async function sendPushToAdmins(content: PushContent) {
  try {
    return await sendTokens(await q.listAdminPushDevices(), content);
  } catch {
    return { configured: false, sent: 0, failed: 0, detail: "Envoi de la notification impossible pour le moment." } satisfies PushResult;
  }
}

export function supportReplyContent(itemId: string, locale?: string | null): PushContent {
  const body = {
    fr: "Une réponse est disponible dans le détail de votre commande.",
    en: "A reply is available in your order details.",
    tr: "Sipariş ayrıntılarınızda yeni bir yanıt var.",
    ar: "يتوفر رد جديد في تفاصيل طلبك.",
    ru: "В деталях вашего заказа доступен новый ответ.",
    uk: "У деталях вашого замовлення є нова відповідь.",
  }[toEmailLocale(locale)];
  return { title: "Semel", body, data: { kind: "support_reply", itemId } };
}

export async function testPushForUser(userId: string, locale?: string | null) {
  const copy = {
    tr: { title: "Semel Savunma", body: "Anlık bildirimler bu cihazda etkin." },
    fr: { title: "Semel Savunma", body: "Les notifications instantanées sont activées sur cet appareil." },
    en: { title: "Semel Savunma", body: "Instant notifications are enabled on this device." },
    ar: { title: "Semel Savunma", body: "تم تفعيل الإشعارات الفورية على هذا الجهاز." },
    ru: { title: "Semel Savunma", body: "Мгновенные уведомления включены на этом устройстве." },
    uk: { title: "Semel Savunma", body: "Миттєві сповіщення ввімкнено на цьому пристрої." },
  }[toEmailLocale(locale)];
  return sendPushToUser(userId, {
    ...copy,
    data: { kind: "test" },
  });
}

export function orderPushContent(input: { reference: string; status?: string; locale?: string | null }) {
  const locale = toEmailLocale(input.locale);
  const labels = {
    tr: { title: "Sipariş güncellemesi", received: "{ref} siparişiniz alındı.", status: "{ref} siparişinizin durumu güncellendi: {status}." },
    fr: { title: "Suivi de commande", received: "Votre commande {ref} a été reçue.", status: "La commande {ref} est maintenant : {status}." },
    en: { title: "Order update", received: "Your order {ref} has been received.", status: "Order {ref} is now: {status}." },
    uk: { title: "Оновлення замовлення", received: "Замовлення {ref} отримано.", status: "Статус замовлення {ref}: {status}." },
    ar: { title: "تحديث الطلب", received: "تم استلام طلبك {ref}.", status: "حالة طلبك {ref}: {status}." },
    ru: { title: "Статус заказа", received: "Ваш заказ {ref} получен.", status: "Статус заказа {ref}: {status}." },
  };
  const words = labels[locale];
  const body = input.status
    ? words.status.replace("{ref}", input.reference).replace("{status}", orderStatusLabel(locale, input.status))
    : words.received.replace("{ref}", input.reference);
  return { title: words.title, body, data: { kind: input.status ? "order_status" : "order_received", reference: input.reference } };
}

export function quotationReadyPushContent(input: { productCode: string; quoteId: string; locale?: string | null }) {
  const locale = toEmailLocale(input.locale);
  const copy = {
    tr: { title: "Teklifiniz hazır", body: "{product} için fiyat teklifiniz hesabınızda hazır." },
    fr: { title: "Votre devis est prêt", body: "Votre offre pour {product} est disponible dans votre espace client." },
    en: { title: "Your quotation is ready", body: "Your offer for {product} is ready in your client account." },
    ar: { title: "عرض السعر جاهز", body: "عرض السعر للمنتج {product} متاح في حسابك." },
    ru: { title: "Предложение готово", body: "Предложение для {product} доступно в личном кабинете." },
    uk: { title: "Пропозиція готова", body: "Пропозиція для {product} доступна у вашому кабінеті." },
  }[locale];
  return {
    title: copy.title,
    body: copy.body.replace("{product}", input.productCode),
    data: { kind: "quotation_ready", quoteId: input.quoteId },
  };
}

export function orderPhotoPushContent(input: { reference: string; title: string; locale?: string | null }) {
  const locale = toEmailLocale(input.locale);
  const labels = {
    tr: { title: "Siparişinize fotoğraf eklendi", body: "{ref} siparişinde yeni bir gönderi fotoğrafı var: {photo}" },
    fr: { title: "Photo ajoutée à votre commande", body: "Une nouvelle photo d’expédition est disponible pour {ref} : {photo}" },
    en: { title: "A photo was added to your order", body: "A new shipment photo is available for {ref}: {photo}" },
    ar: { title: "أُضيفت صورة إلى طلبك", body: "تتوفر صورة شحن جديدة للطلب {ref}: {photo}" },
    ru: { title: "К заказу добавлено фото", body: "Для заказа {ref} доступно новое фото отправления: {photo}" },
    uk: { title: "До замовлення додано фото", body: "Для замовлення {ref} доступне нове фото відправлення: {photo}" },
  }[locale];
  return {
    title: labels.title,
    body: labels.body.replace("{ref}", input.reference).replace("{photo}", input.title),
    data: { kind: "order_photo", reference: input.reference },
  };
}
