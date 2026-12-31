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
              // firebase_messaging 17 enregistre un Firebase Installation ID
              // (FID) via register()/onRegistered ; l'API v1 le cible par `fid`
              // (le champ `token` est déprécié et n'accepte le FID que pendant
              // la période de transition).
              fid: device.token,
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
    // Existing delivery helper: customer events belong only to Client.
    // The explicit admin integration diagnostic is narrowed separately below.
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

/** Admin integration diagnostic only. Do not fan out to several registered
 * devices or claim that a record proves physical possession. */
export async function testPushForUser(userId: string, locale?: string | null) {
  const copy = {
    tr: { title: "Semel Savunma", body: "Bildirim testi. Telefonunuzda görüntülendiğini kontrol edin." },
    fr: { title: "Semel Savunma", body: "Notification de test. Vérifiez son affichage sur le téléphone." },
    en: { title: "Semel Savunma", body: "Test notification. Check its display on your phone." },
    ar: { title: "Semel Savunma", body: "إشعار اختباري. تحقق من ظهوره على هاتفك." },
    ru: { title: "Semel Savunma", body: "Тестовое уведомление. Проверьте его отображение на телефоне." },
    uk: { title: "Semel Savunma", body: "Тестове сповіщення. Перевірте його відображення на телефоні." },
  }[toEmailLocale(locale)];
  try {
    const devices = await q.listPushDevicesForUser(userId, "stock");
    if (devices.length > 1) {
      return { configured: null, sent: 0, failed: 0, detail: null,
        blocked: "multiple_devices" as const };
    }
    const result = await sendTokens(devices, { ...copy, data: { kind: "test" } });
    return { ...result, blocked: null };
  } catch {
    return { configured: false, sent: 0, failed: 0,
      detail: "Envoi de la notification impossible pour le moment.", blocked: null };
  }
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

type CommercialTarget =
  | {dossierId:string; customerOrderId?:never; orderId?:never}
  | {customerOrderId:string; dossierId?:never; orderId?:never}
  | {orderId?:string; dossierId?:never; customerOrderId?:never};
function commercialTarget(input:CommercialTarget):Record<string,string> {
  if(input.dossierId) return {dossierId:input.dossierId};
  if(input.customerOrderId) return {customerOrderId:input.customerOrderId};
  return input.orderId ? {orderId:input.orderId} : {};
}

/** Notification d'étape du parcours de commande (offre, proforma, acceptation…). */
export function orderStepPushContent(input: {
  reference: string; step: "offer" | "accepted" | "proforma" | "proforma_signed";
  locale?: string | null; customerName?: string | null;
} & CommercialTarget) {
  const locale = toEmailLocale(input.locale);
  const copy = {
    fr: {
      offer: { title: "Votre offre est prête", body: "L'offre pour la commande {ref} est disponible : consultez-la et acceptez-la en ligne." },
      accepted: { title: "Offre acceptée", body: "{customer} a accepté l'offre de la commande {ref}. Vous pouvez envoyer la proforma." },
      proforma: { title: "Votre proforma est prête", body: "La proforma de la commande {ref} est disponible : signez-la en ligne." },
      proforma_signed: { title: "Proforma signée", body: "{customer} a signé la proforma de la commande {ref}. Vous pouvez émettre la facture e-Fatura." },
    },
    en: {
      offer: { title: "Your offer is ready", body: "The offer for order {ref} is available: review and accept it online." },
      accepted: { title: "Offer accepted", body: "{customer} accepted the offer for order {ref}. You can now send the proforma." },
      proforma: { title: "Your proforma is ready", body: "The proforma for order {ref} is available: sign it online." },
      proforma_signed: { title: "Proforma signed", body: "{customer} signed the proforma for order {ref}. You can now issue the e-Fatura invoice." },
    },
    tr: {
      offer: { title: "Teklifiniz hazır", body: "{ref} siparişinin teklifi hazır: inceleyip çevrimiçi kabul edin." },
      accepted: { title: "Teklif kabul edildi", body: "{customer}, {ref} siparişinin teklifini kabul etti. Proformayı gönderebilirsiniz." },
      proforma: { title: "Proformanız hazır", body: "{ref} siparişinin proforması hazır: çevrimiçi imzalayın." },
      proforma_signed: { title: "Proforma imzalandı", body: "{customer}, {ref} siparişinin proformasını imzaladı. e-Fatura düzenleyebilirsiniz." },
    },
    ar: {
      offer: { title: "عرضك جاهز", body: "عرض الطلب {ref} متاح: راجعه واقبله عبر الإنترنت." },
      accepted: { title: "تم قبول العرض", body: "قبل {customer} عرض الطلب {ref}. يمكنك إرسال الفاتورة المبدئية." },
      proforma: { title: "فاتورتك المبدئية جاهزة", body: "الفاتورة المبدئية للطلب {ref} متاحة: وقّعها عبر الإنترنت." },
      proforma_signed: { title: "تم توقيع الفاتورة المبدئية", body: "وقّع {customer} الفاتورة المبدئية للطلب {ref}. يمكنك إصدار فاتورة e-Fatura." },
    },
    ru: {
      offer: { title: "Ваше предложение готово", body: "Предложение по заказу {ref} доступно: ознакомьтесь и примите онлайн." },
      accepted: { title: "Предложение принято", body: "{customer} принял предложение по заказу {ref}. Можно отправить проформу." },
      proforma: { title: "Ваша проформа готова", body: "Проформа по заказу {ref} доступна: подпишите её онлайн." },
      proforma_signed: { title: "Проформа подписана", body: "{customer} подписал проформу по заказу {ref}. Можно выставить счёт e-Fatura." },
    },
    uk: {
      offer: { title: "Ваша пропозиція готова", body: "Пропозиція за замовленням {ref} доступна: перегляньте та прийміть онлайн." },
      accepted: { title: "Пропозицію прийнято", body: "{customer} прийняв пропозицію за замовленням {ref}. Можна надіслати проформу." },
      proforma: { title: "Ваша проформа готова", body: "Проформа за замовленням {ref} доступна: підпишіть її онлайн." },
      proforma_signed: { title: "Проформу підписано", body: "{customer} підписав проформу за замовленням {ref}. Можна виставити рахунок e-Fatura." },
    },
  }[locale];
  const entry = copy[input.step];
  const body = entry.body
    .replace("{ref}", input.reference)
    .replace("{customer}", input.customerName || "Le client");
  const data: Record<string, string> = { kind: "order_step", step: input.step, reference: input.reference };
  Object.assign(data,commercialTarget(input));
  return { title: entry.title, body, data };
}

/** Notification de facture : message complet (numéro, montant, ETTN, date). */
export function orderInvoicePushContent(input: {
  reference: string; number: string; amount: string; currency: string;
  uuid: string; issueDate: string; locale?: string | null;
} & CommercialTarget) {
  const locale = toEmailLocale(input.locale);
  const copy = {
    fr: { title: "Votre facture électronique est prête", body: "Facture {number} · {amount} {currency} · émise le {date} via e-Fatura (GİB). ETTN : {uuid}. Commande {ref}." },
    en: { title: "Your e-invoice is ready", body: "Invoice {number} · {amount} {currency} · issued on {date} via e-Fatura (GİB). ETTN: {uuid}. Order {ref}." },
    tr: { title: "e-Faturanız hazır", body: "Fatura {number} · {amount} {currency} · {date} tarihinde e-Fatura (GİB) ile düzenlendi. ETTN: {uuid}. Sipariş {ref}." },
    ar: { title: "فاتورتك الإلكترونية جاهزة", body: "الفاتورة {number} · {amount} {currency} · صدرت في {date} عبر e-Fatura (GİB). ETTN: {uuid}. الطلب {ref}." },
    ru: { title: "Ваш электронный счёт готов", body: "Счёт {number} · {amount} {currency} · выставлен {date} через e-Fatura (GİB). ETTN: {uuid}. Заказ {ref}." },
    uk: { title: "Ваш електронний рахунок готовий", body: "Рахунок {number} · {amount} {currency} · виставлено {date} через e-Fatura (GİB). ETTN: {uuid}. Замовлення {ref}." },
  }[locale];
  const body = copy.body
    .replace("{number}", input.number)
    .replace("{amount}", input.amount)
    .replace("{currency}", input.currency)
    .replace("{date}", input.issueDate)
    .replace("{uuid}", input.uuid)
    .replace("{ref}", input.reference);
  return {
    title: copy.title,
    body,
    data: Object.assign(commercialTarget(input), { kind: "order_invoice", reference: input.reference, number: input.number, uuid: input.uuid }),
  };
}

/** Notification de packing list envoyé. */
export function orderPackingListPushContent(input: {
  reference: string; number: string; partnerName: string; locale?: string | null;
} & CommercialTarget) {
  const locale = toEmailLocale(input.locale);
  const copy = {
    fr: { title: "Packing list envoyé", body: "Le packing list {number} de la commande {ref} a été envoyé à {partner}." },
    en: { title: "Packing list sent", body: "Packing list {number} for order {ref} was sent to {partner}." },
    tr: { title: "Çeki listesi gönderildi", body: "{ref} siparişinin {number} çeki listesi {partner} adresine gönderildi." },
    ar: { title: "تم إرسال قائمة التعبئة", body: "أُرسلت قائمة التعبئة {number} للطلب {ref} إلى {partner}." },
    ru: { title: "Упаковочный лист отправлен", body: "Упаковочный лист {number} по заказу {ref} отправлен: {partner}." },
    uk: { title: "Пакувальний лист надіслано", body: "Пакувальний лист {number} за замовленням {ref} надіслано: {partner}." },
  }[locale];
  return {
    title: copy.title,
    body: copy.body.replace("{number}", input.number).replace("{ref}", input.reference).replace("{partner}", input.partnerName),
    data: Object.assign(commercialTarget(input), { kind: "order_packing_list", reference: input.reference, number: input.number }),
  };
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
