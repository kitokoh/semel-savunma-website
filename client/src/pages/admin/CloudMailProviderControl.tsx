import { useRef, useState, type FormEvent } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { cloudProviders, optionalDraftProviderCopy, type CloudProvider } from "./cloud-mail-draft-copy";

const COPY = {
  fr: {
    key: "Clé API dédiée", keyHint: "Jamais affichée. Laisse vide uniquement pour réactiver la clé déjà enregistrée.",
    free: "Ce compte est exclusivement gratuit, sans facturation activée.",
    privacy: "La conservation des données est désactivée chez le fournisseur (ZDR uniquement).",
    enable: "Activer avec ces réglages", replace: "Activer ou remplacer la clé", disable: "Désactiver", remove: "Supprimer la clé enregistrée",
    confirm: "Supprimer la clé enregistrée et désactiver ce fournisseur ?", saved: "Réglage enregistré.", error: "Réglage non enregistré. Vérifie la clé et les conditions.",
    fromEnv: "Source : configuration serveur", fromAdmin: "Source : panneau SEMEL", paused: "Désactivé · clé conservée",
  },
  tr: {
    key: "Özel API anahtarı", keyHint: "Anahtar gösterilmez. Yalnızca kayıtlı anahtarı yeniden etkinleştirmek için boş bırakın.",
    free: "Hesap yalnızca ücretsiz planda; faturalandırma kapalı.",
    privacy: "Sağlayıcıda veri saklama kapalı (yalnızca ZDR).",
    enable: "Bu ayarlarla etkinleştir", replace: "Etkinleştir veya anahtarı değiştir", disable: "Devre dışı bırak", remove: "Kayıtlı anahtarı sil",
    confirm: "Kayıtlı anahtar silinsin ve sağlayıcı devre dışı bırakılsın mı?", saved: "Ayar kaydedildi.", error: "Ayar kaydedilmedi. Anahtarı ve koşulları kontrol edin.",
    fromEnv: "Kaynak: sunucu yapılandırması", fromAdmin: "Kaynak: SEMEL paneli", paused: "Devre dışı · anahtar saklanıyor",
  },
  en: {
    key: "Dedicated API key", keyHint: "Never displayed. Leave empty only to re-enable the stored key.",
    free: "This account is free-only, with billing disabled.",
    privacy: "Provider data retention is disabled (ZDR only).",
    enable: "Enable with these settings", replace: "Enable or replace key", disable: "Disable", remove: "Remove stored key",
    confirm: "Remove the stored key and disable this provider?", saved: "Setting saved.", error: "Setting not saved. Check the key and requirements.",
    fromEnv: "Source: server configuration", fromAdmin: "Source: SEMEL admin", paused: "Disabled · key retained",
  },
  ar: {
    key: "مفتاح API مخصص", keyHint: "لا يُعرض المفتاح. اترك الحقل فارغًا فقط لإعادة تفعيل المفتاح المحفوظ.",
    free: "هذا الحساب مجاني فقط والفوترة معطّلة.",
    privacy: "الاحتفاظ بالبيانات معطّل لدى المزوّد (ZDR فقط).",
    enable: "التفعيل بهذه الإعدادات", replace: "تفعيل المفتاح أو استبداله", disable: "تعطيل", remove: "إزالة المفتاح المحفوظ",
    confirm: "هل تريد إزالة المفتاح المحفوظ وتعطيل هذا المزوّد؟", saved: "حُفظ الإعداد.", error: "لم يُحفظ الإعداد. تحقّق من المفتاح والشروط.",
    fromEnv: "المصدر: إعدادات الخادم", fromAdmin: "المصدر: لوحة SEMEL", paused: "معطّل · المفتاح محفوظ",
  },
  ru: {
    key: "Отдельный ключ API", keyHint: "Ключ не отображается. Оставьте поле пустым только для повторного включения сохранённого ключа.",
    free: "Аккаунт работает только на бесплатном тарифе, оплата отключена.",
    privacy: "Хранение данных поставщиком отключено (только ZDR).",
    enable: "Включить с этими настройками", replace: "Включить или заменить ключ", disable: "Отключить", remove: "Удалить сохранённый ключ",
    confirm: "Удалить сохранённый ключ и отключить поставщика?", saved: "Настройка сохранена.", error: "Настройка не сохранена. Проверьте ключ и условия.",
    fromEnv: "Источник: настройки сервера", fromAdmin: "Источник: панель SEMEL", paused: "Отключено · ключ сохранён",
  },
  uk: {
    key: "Окремий ключ API", keyHint: "Ключ не відображається. Залиште поле порожнім лише для повторного ввімкнення збереженого ключа.",
    free: "Обліковий запис працює лише на безплатному тарифі, оплату вимкнено.",
    privacy: "Зберігання даних у постачальника вимкнено (лише ZDR).",
    enable: "Увімкнути з цими налаштуваннями", replace: "Увімкнути або замінити ключ", disable: "Вимкнути", remove: "Видалити збережений ключ",
    confirm: "Видалити збережений ключ і вимкнути постачальника?", saved: "Налаштування збережено.", error: "Налаштування не збережено. Перевірте ключ і вимоги.",
    fromEnv: "Джерело: налаштування сервера", fromAdmin: "Джерело: панель SEMEL", paused: "Вимкнено · ключ збережено",
  },
} as const;

type State = { source: "admin" | "environment" | "none"; configured: boolean; enabled: boolean };

export function CloudMailProviderControl({ provider, state, canManage }: {
  provider: CloudProvider; state: State; canManage: boolean;
}) {
  const { locale } = useI18n();
  const copy = COPY[locale];
  const options = optionalDraftProviderCopy[locale];
  const utils = trpc.useUtils();
  const secret = useRef<HTMLInputElement>(null);
  const account = useRef<HTMLInputElement>(null);
  const project = useRef<HTMLInputElement>(null);
  const instance = useRef<HTMLInputElement>(null);
  const [freeOnly, setFreeOnly] = useState(false);
  const [zeroRetention, setZeroRetention] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<"success" | "error">();
  const stored = state.source === "admin" && state.configured;

  function clearSecret() {
    for (const { current } of [secret, account, project, instance]) if (current) current.value = "";
  }
  async function update(action: "enable" | "disable" | "remove") {
    if (pending || !canManage || (action === "enable" && (!freeOnly || !zeroRetention))) return;
    if (action === "remove" && !window.confirm(copy.confirm)) return;
    const key = action === "enable" ? secret.current?.value.trim() : undefined;
    const routing = action !== "enable" ? {} : provider === "cloudflare"
      ? { accountId: account.current?.value.trim() }
      : provider === "ibm" ? { projectId: project.current?.value.trim(), instanceCrn: instance.current?.value.trim() } : {};
    clearSecret();
    setResult(undefined);
    setPending(true);
    try {
      // Direct typed request: no React Query mutation cache/variables for the
      // password. The server returns status booleans only and never tests data.
      await utils.client.integrations.updateCloudMailProvider.mutate(action === "enable"
        ? { provider, action, key: key || undefined, ...routing, freeOnly: true, zeroRetention: true }
        : { provider, action });
      setResult("success");
      void utils.integrations.cloudMailProviderSettings.invalidate();
      void utils.integrations.cloudMailDraftStatus.invalidate();
    } catch {
      setResult("error");
    } finally {
      clearSecret();
      setFreeOnly(false);
      setZeroRetention(false);
      setPending(false);
    }
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void update("enable"); };
  return <div className="mt-2 space-y-2 text-sm">
    {state.source !== "none" && (
      <p className="text-xs text-paper/65">
        {state.source === "environment" ? copy.fromEnv : copy.fromAdmin}
        {stored && !state.enabled ? ` · ${copy.paused}` : ""}
      </p>
    )}
    {(provider === "cloudflare" || provider === "ibm") && (
      <p className="text-xs text-paper/65">{provider === "cloudflare" ? options.cfHint : options.ibmHint}</p>
    )}
    {canManage && (
      <>
        <form onSubmit={onSubmit} autoComplete="off" className="mt-2">
          <fieldset disabled={pending} className="space-y-2">
            <legend className="sr-only">{cloudProviders[provider].label}</legend>
            <label className="block">
              {copy.key}
              <input ref={secret} type="password" autoComplete="new-password" spellCheck={false} autoCapitalize="none"
                maxLength={256} required={!stored} className="input mt-1 w-full" aria-describedby={`${provider}-private-key-help`} />
            </label>
            <p id={`${provider}-private-key-help`} className="text-xs text-paper/65">{copy.keyHint}</p>
            {provider === "cloudflare" && <label className="block">
              {options.account}
              <input ref={account} required autoComplete="off" autoCapitalize="none" spellCheck={false}
                minLength={32} maxLength={32} className="input mt-1 w-full" />
            </label>}
            {provider === "ibm" && <>
              <label className="block">{options.project}
                <input ref={project} required autoComplete="off" autoCapitalize="none" spellCheck={false}
                  minLength={36} maxLength={36} className="input mt-1 w-full"/>
              </label>
              <label className="block">{options.instance}
                <input ref={instance} required autoComplete="off" autoCapitalize="none" spellCheck={false}
                  maxLength={128} className="input mt-1 w-full"/>
              </label>
            </>}
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" required checked={freeOnly}
                onChange={e=>setFreeOnly(e.currentTarget.checked)}/>{provider === "cloudflare" ? options.cfFree : provider === "ibm" ? options.ibmFree : copy.free}
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" required checked={zeroRetention}
                onChange={e=>setZeroRetention(e.currentTarget.checked)}/>{provider === "cloudflare" ? options.cfPrivacy : provider === "ibm" ? options.ibmPrivacy : copy.privacy}
            </label>
            <button type="submit" className="btn btn--primary btn--sm" disabled={!freeOnly || !zeroRetention}>
              {state.enabled ? copy.replace : copy.enable}
            </button>
          </fieldset>
        </form>
        <div className="flex flex-wrap gap-2">
          {(state.enabled || state.source === "admin") && <button type="button" className="btn btn--ghost btn--sm" disabled={pending}
            onClick={()=>void update("disable")}>{copy.disable}</button>}
          {state.source === "admin" && <button type="button" className="btn btn--ghost btn--sm" disabled={pending}
            onClick={()=>void update("remove")}>{copy.remove}</button>}
        </div>
        {result && <p role={result === "error" ? "alert" : "status"} className={result === "error" ? "text-amber-200" : "text-emerald-300"}>
          {result === "error" ? copy.error : copy.saved}
        </p>}
      </>
    )}
  </div>;
}
