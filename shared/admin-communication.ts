import { z } from "zod";

export const communicationLocales = ["fr", "en", "tr", "ar", "ru", "uk"] as const;
export const communicationModels = ["accountAccess", "serviceStatus", "internalCheck"] as const;
export const communicationChannels = ["email", "adminNotice"] as const;
export const communicationLocale = z.enum(communicationLocales);
export const communicationModel = z.enum(communicationModels);
export const communicationChannel = z.enum(communicationChannels);
export type CommunicationLocale = z.infer<typeof communicationLocale>;
export type CommunicationModel = z.infer<typeof communicationModel>;
export type CommunicationChannel = z.infer<typeof communicationChannel>;
export const previewInput = z.strictObject({ model: communicationModel, channel: communicationChannel, locale: communicationLocale });
export const planInput = previewInput.extend({ dueAt: z.iso.datetime() });
export const planState = z.enum(["pending", "done", "cancelled", "running", "probeComplete", "probeInterrupted"]);
export const planMode = z.enum(["manual", "transport"]);
export const scheduleProbeInput = z.strictObject({ dueAt: z.iso.datetime(), confirmNoSend: z.literal(true) });
export const schedulerSwitchInput = z.strictObject({ enabled: z.boolean(), confirmNoSend: z.literal(true) });
export const processDraftTimings = ["manualReview", "eventExample"] as const;
export const processDraftRecord = z.strictObject({
  status: z.literal("draft"), model: communicationModel, channel: communicationChannel,
  timing: z.enum(processDraftTimings),
});
export const processDraftScope = z.strictObject({ account: z.uuid() });
export const processDraftChange = processDraftScope.extend({ revision: z.uuid().nullable(), draft: processDraftRecord.nullable() });
export const storedProcessDraft = z.strictObject({ revision: z.uuid(), draft: processDraftRecord.nullable() });
export type ProcessDraft = z.infer<typeof processDraftRecord>;
export type ProcessDraftState = Readonly<{ revision: string | null; draft: ProcessDraft | null }>;
export const planStatusInput = z.strictObject({ id: z.uuid(), status: z.enum(["done", "cancelled"]) });
export type PlannedCommunication = z.infer<typeof planInput> & { id: string; status: z.infer<typeof planState>; mode?: z.infer<typeof planMode> };

type Text = readonly [subject: string, body: string];
const MODELS = {
  fr: {
    accountAccess: ["Vérification de l’accès", "Vérifiez que votre accès à l’espace administration fonctionne. Ne transmettez jamais votre mot de passe."],
    serviceStatus: ["Point sur le service", "Consultez le tableau de bord interne pour vérifier l’état du service avant de poursuivre."],
    internalCheck: ["Test interne fictif", "Ceci est un exemple de test administratif. Aucune action ni réponse n’est requise."],
  },
  en: {
    accountAccess: ["Access check", "Check that you can access the admin area. Never share your password."],
    serviceStatus: ["Service status check", "Check the internal dashboard for service status before proceeding."],
    internalCheck: ["Fictitious internal test", "This is a sample administrative test. No action or reply is required."],
  },
  tr: {
    accountAccess: ["Erişim kontrolü", "Yönetim alanına erişebildiğinizi kontrol edin. Parolanızı asla paylaşmayın."],
    serviceStatus: ["Hizmet durumu kontrolü", "Devam etmeden önce dahili kontrol panelinden hizmet durumunu kontrol edin."],
    internalCheck: ["Örnek dahili test", "Bu, örnek bir yönetim testidir. İşlem veya yanıt gerekmez."],
  },
  ar: {
    accountAccess: ["التحقق من الوصول", "تحقق من إمكانية الوصول إلى لوحة الإدارة. لا تشارك كلمة مرورك أبداً."],
    serviceStatus: ["التحقق من حالة الخدمة", "راجع لوحة المعلومات الداخلية للتحقق من حالة الخدمة قبل المتابعة."],
    internalCheck: ["اختبار داخلي افتراضي", "هذا مثال لاختبار إداري. لا يلزم اتخاذ إجراء أو إرسال رد."],
  },
  ru: {
    accountAccess: ["Проверка доступа", "Проверьте доступ к панели администратора. Никому не сообщайте пароль."],
    serviceStatus: ["Проверка службы", "Перед продолжением проверьте состояние службы на внутренней панели."],
    internalCheck: ["Условный внутренний тест", "Это пример административного теста. Действий и ответа не требуется."],
  },
  uk: {
    accountAccess: ["Перевірка доступу", "Перевірте доступ до панелі адміністратора. Нікому не повідомляйте пароль."],
    serviceStatus: ["Перевірка стану служби", "Перш ніж продовжити, перевірте стан служби на внутрішній панелі."],
    internalCheck: ["Умовний внутрішній тест", "Це приклад адміністративного тесту. Дії або відповідь не потрібні."],
  },
} as const satisfies Record<CommunicationLocale, Record<CommunicationModel, Text>>;

export function getCommunicationTemplate(locale: CommunicationLocale, model: CommunicationModel) {
  const [subject, body] = MODELS[locale][model];
  return { subject, body };
}

export const probeStatus = z.enum(["ready", "unavailable", "notConfigured"]);
export const communicationProbeResults = z.strictObject({
  mailBridge: probeStatus, smtp: probeStatus, imaps: probeStatus, notification: probeStatus,
});
export type ProbeResults = z.infer<typeof communicationProbeResults>;
export const communicationAudit = z.discriminatedUnion("kind", [
  previewInput.extend({ kind: z.literal("simulation") }),
  planInput.extend({ kind: z.literal("planned") }),
  planStatusInput.extend({ kind: z.literal("planUpdated") }),
  z.strictObject({ kind: z.literal("transportChecked"), results: communicationProbeResults }),
  z.strictObject({ kind: z.literal("schedulerSwitch"), enabled: z.boolean() }),
  z.strictObject({ kind: z.literal("probePlanned"), dueAt: z.iso.datetime() }),
  z.strictObject({ kind: z.literal("probeClaimed") }),
  z.strictObject({ kind: z.literal("probeFinished"), results: communicationProbeResults.optional() }),
]);
export type CommunicationAudit = z.infer<typeof communicationAudit>;
