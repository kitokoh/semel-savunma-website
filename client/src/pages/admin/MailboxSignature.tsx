import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { trpc } from "@/_core/trpc";
import {
  MAILBOX_SIGNATURE_LIMIT, normalizeMailboxSignature,
  type MailboxSignatureAccount, type MailboxSignatureRecord,
} from "@shared/mailboxSignatures";
import { signatureKey } from "./mailbox-compose";
import { mailCopy } from "./mailCopy";

export const signatureCopy = {
  fr: ["Signatures", "Signature en texte brut", "Brouillon indépendant : enregistrer ici ne modifie pas un message déjà ouvert.", "Conserver sur cet appareil", "Synchroniser avec mon compte", "Charger la copie de ce navigateur", "Charger la version du compte", "Aperçu de la signature", "Aucune signature", "Signature du compte", "Signature du navigateur", "Vérification de la signature…", "Synchronisation indisponible.", "Réessayer", "Signature enregistrée.", "Impossible d’enregistrer sur ce navigateur.", "Impossible de synchroniser la signature.", "Une autre version a été enregistrée. Vérifiez la version du compte avant de réessayer.", "Le texte contient des caractères non pris en charge ou est trop long.", "Inclure la signature pour ce message", "Utiliser la dernière signature enregistrée", "Aperçu du texte qui sera envoyé", "Signature non incluse", "Signature incluse"],
  en: ["Signatures", "Plain-text signature", "Drafts are separate: saving here does not change an open message.", "Keep on this device", "Sync to my account", "Load this browser’s copy", "Load the account version", "Signature preview", "No signature", "Account signature", "Browser signature", "Checking signature…", "Signature sync is unavailable.", "Retry", "Signature saved.", "Could not save in this browser.", "Could not sync the signature.", "Another version was saved. Review the account version before retrying.", "Text contains unsupported characters or is too long.", "Include signature for this message", "Use the latest saved signature", "Preview the text that will be sent", "Signature not included", "Signature included"],
  tr: ["İmzalar", "Düz metin imzası", "Burada kaydetmek açık taslağı değiştirmez.", "Bu cihazda tut", "Hesabımla eşitle", "Bu tarayıcının kopyasını yükle", "Hesaptaki sürümü yükle", "İmza önizlemesi", "İmza yok", "Hesap imzası", "Tarayıcı imzası", "İmza denetleniyor…", "İmza eşitlemesi kullanılamıyor.", "Yeniden dene", "İmza kaydedildi.", "Bu tarayıcıya kaydedilemedi.", "İmza eşitlenemedi.", "Başka bir sürüm kaydedildi. Yeniden denemeden önce hesap sürümünü inceleyin.", "Metin desteklenmeyen karakterler içeriyor veya çok uzun.", "Bu iletiye imzayı ekle", "Son kaydedilen imzayı kullan", "Gönderilecek metni önizle", "İmza eklenmedi", "İmza eklendi"],
  ar: ["التوقيعات", "توقيع بنص عادي", "المسودات مستقلة: الحفظ هنا لا يغيّر رسالة مفتوحة.", "الاحتفاظ على هذا الجهاز", "المزامنة مع حسابي", "تحميل نسخة هذا المتصفح", "تحميل نسخة الحساب", "معاينة التوقيع", "لا يوجد توقيع", "توقيع الحساب", "توقيع المتصفح", "جارٍ التحقق من التوقيع…", "مزامنة التوقيع غير متاحة.", "إعادة المحاولة", "تم حفظ التوقيع.", "تعذّر الحفظ في هذا المتصفح.", "تعذّرت مزامنة التوقيع.", "تم حفظ نسخة أخرى. راجع نسخة الحساب قبل إعادة المحاولة.", "النص طويل جدًا أو يحتوي على محارف غير مدعومة.", "إضافة التوقيع إلى هذه الرسالة", "استخدام آخر توقيع محفوظ", "معاينة النص الذي سيُرسل", "التوقيع غير مضاف", "التوقيع مضاف"],
  ru: ["Подписи", "Подпись обычным текстом", "Открытые черновики не меняются при сохранении здесь.", "Сохранить на этом устройстве", "Синхронизировать с аккаунтом", "Загрузить копию браузера", "Загрузить версию из аккаунта", "Предпросмотр подписи", "Без подписи", "Подпись аккаунта", "Подпись браузера", "Проверка подписи…", "Синхронизация недоступна.", "Повторить", "Подпись сохранена.", "Не удалось сохранить в браузере.", "Не удалось синхронизировать подпись.", "Сохранена другая версия. Проверьте версию аккаунта перед повтором.", "Текст слишком длинный или содержит недопустимые символы.", "Включить подпись в это письмо", "Использовать последнюю сохранённую подпись", "Предпросмотр отправляемого текста", "Подпись не добавлена", "Подпись добавлена"],
  uk: ["Підписи", "Підпис звичайним текстом", "Відкриті чернетки не змінюються після збереження тут.", "Зберегти на цьому пристрої", "Синхронізувати з обліковим записом", "Завантажити копію браузера", "Завантажити версію з облікового запису", "Перегляд підпису", "Без підпису", "Підпис облікового запису", "Підпис браузера", "Перевірка підпису…", "Синхронізація недоступна.", "Повторити", "Підпис збережено.", "Не вдалося зберегти у браузері.", "Не вдалося синхронізувати підпис.", "Збережено іншу версію. Перевірте версію облікового запису перед повтором.", "Текст надто довгий або містить неприпустимі символи.", "Додати підпис до цього листа", "Використати останній збережений підпис", "Перегляд тексту перед надсиланням", "Підпис не додано", "Підпис додано"],
} as const;

type DeviceSignature = { text: string; useBrowser: boolean };
type LocalSnapshot = { scope: string; legacy?: string; device?: DeviceSignature };
type Source = "browser" | "account" | "empty";
type ResolveInputs = { record?: MailboxSignatureRecord; device?: DeviceSignature; legacy?: string };
export function resolveSignatureForDraft({ record, device, legacy }: ResolveInputs): { text: string; source: Source } {
  if (device?.useBrowser) return { text: device.text, source: "browser" };
  if (!record) return { text: "", source: "empty" }; // No stale fallback while syncing or disconnected.
  if (record.revision !== null) return { text: record.text, source: "account" };
  return legacy !== undefined ? { text: legacy, source: "browser" } : { text: "", source: "empty" };
}

export function readBrowserSignature(storage: Pick<Storage, "getItem">, scope: string): LocalSnapshot {
  try {
    const raw = storage.getItem(scope);
    const legacy = raw !== null && raw.length <= MAILBOX_SIGNATURE_LIMIT * 2 ? normalizeMailboxSignature(raw) : undefined;
    const json = storage.getItem(scope + ":device");
    let device;
    if (json && json.length < 8_000) {
      try {
        const saved = JSON.parse(json);
        const text = typeof saved?.text === "string" ? normalizeMailboxSignature(saved.text) : undefined;
        if (text !== undefined && typeof saved.useBrowser === "boolean") device = { text, useBrowser: saved.useBrowser };
      } catch { /* Ignore malformed preferences, never auto-copy them. */ }
    }
    return { scope, legacy: legacy || undefined, device };
  } catch {
    return { scope };
  }
}

type SaveResult = "saved" | "storage" | "conflict" | "unavailable";
export function useMailboxSignature(owner: string | undefined, account: MailboxSignatureAccount) {
  const scope = owner ? signatureKey(owner, account) : "";
  const input = { owner: owner ?? "", account };
  const [local, setLocal] = useState<LocalSnapshot>({ scope: "" });
  const utils = trpc.useUtils();
  const result = trpc.mailbox.signatureGet.useQuery(input, { enabled: !!owner, retry: false, gcTime: 0 });
  const save = trpc.mailbox.signatureSave.useMutation({ retry: false, gcTime: 0 });
  const browser: LocalSnapshot = local.scope === scope ? local : { scope };
  const remote = result.isSuccess && !result.isError ? result.data : undefined;
  const current = resolveSignatureForDraft({ record: remote, device: browser.device, legacy: browser.legacy });

  useEffect(() => {
    if (!scope) { setLocal({ scope }); return; }
    function refreshBrowser() {
      try { setLocal(readBrowserSignature(window.localStorage, scope)); }
      catch { setLocal({ scope }); }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === scope || event.key === scope + ":device") refreshBrowser();
    }
    refreshBrowser();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [scope]);

  function setBrowser(device: DeviceSignature): SaveResult {
    if (!scope) return "storage";
    try {
      window.localStorage.setItem(scope + ":device", JSON.stringify(device));
      setLocal({ ...browser, device });
      return "saved";
    } catch { return "storage"; }
  }

  return {
    current, remote, browserText: browser.device?.text ?? browser.legacy,
    loading: !!owner && result.isPending, unavailable: result.isError, saving: save.isPending,
    refresh: () => result.refetch(),
    storeBrowser(text: string): SaveResult { return setBrowser({ text, useBrowser: true }); },
    async storeAccount(text: string, expectedRevision: string | null): Promise<SaveResult> {
      if (!owner || !remote) return "unavailable";
      try {
        const saved = await save.mutateAsync({ ...input, text, expectedRevision });
        utils.mailbox.signatureGet.setData(input, saved);
        if (browser.device?.useBrowser) {
          // Change the chosen source only; keep the device copy and legacy text.
          if (setBrowser({ ...browser.device, useBrowser: false }) !== "saved")
            setLocal({ ...browser, device: { ...browser.device, useBrowser: false } });
        }
        return "saved";
      } catch (error) {
        const code = (error as {data?: {code?: string}}).data?.code;
        if (code === "CONFLICT") { void result.refetch(); return "conflict"; }
        return "unavailable";
      }
    },
  };
}

type SignatureController = ReturnType<typeof useMailboxSignature>;
const button = "btn btn--ghost btn--sm text-paper disabled:opacity-40";
const textPanel = "whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-ink/60 px-3 py-2 text-sm text-paper/80";

export function MailboxSignatureEditor({ controller, id, open, address, disabled, close }: {
  controller: SignatureController; id: string; open: boolean; address: string; disabled: boolean; close: () => void;
}) {
  const { locale } = useI18n();
  const [title, field, scopeHelp, saveLocal, saveAccount, useDevice, useAccount, preview, empty, sourceAccount, sourceDevice,
    loading, unavailable, retry, saved, storageError, remoteError, conflictError, invalid] = signatureCopy[locale];
  const [edited, setEdited] = useState<{ text: string; revision: string | null | undefined }>();
  const [feedback, setFeedback] = useState<SaveResult>();
  const [waiting, setWaiting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { current, remote, browserText } = controller;
  const value = edited?.text ?? current.text;
  const normalized = normalizeMailboxSignature(value);
  const base = edited ? edited.revision : remote?.revision;
  const conflict = !!remote && base !== remote.revision;
  const blocked = disabled || waiting || controller.saving;
  useEffect(() => { if (open) heading.current?.focus(); }, [open]);

  function stage(text: string) {
    setFeedback(undefined);
    setEdited({ text, revision: remote?.revision });
  }

  async function sync() {
    if (blocked || normalized === undefined || !remote || base === undefined || conflict) return;
    setWaiting(true);
    try {
      const result = await controller.storeAccount(normalized, base);
      if (result === "saved") setEdited(undefined);
      setFeedback(result);
    } finally {
      setWaiting(false);
    }
  }

  return <section id={id} hidden={!open} aria-labelledby={id + "-title"}
    className="mb-4 min-w-0 max-w-full rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5"
    onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); close(); } }}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 ref={heading} id={id + "-title"} tabIndex={-1} className="text-lg font-semibold">{title}</h2>
        <p dir="ltr" className="break-all text-start text-xs text-paper/70">{address}</p>
      </div>
      <button type="button" className={button} onClick={close}>{mailCopy[locale].close}</button>
    </div>
    <p className="my-2 text-sm text-paper/75">{scopeHelp}</p>
    <p role="status" className="mb-2 text-xs text-paper/75">{controller.loading ? loading : current.source === "account" ? sourceAccount : current.source === "browser" ? sourceDevice : empty}</p>
    <label className="block text-sm" htmlFor={id + "-text"}>{field}</label>
    <textarea id={id + "-text"} dir="auto" maxLength={MAILBOX_SIGNATURE_LIMIT} value={value} disabled={blocked}
      aria-describedby={id + "-count"} aria-invalid={normalized === undefined}
      className="input mt-1 min-h-24 w-full border-paper/20 bg-ink text-paper"
      onChange={event => { setFeedback(undefined); setEdited({ text: event.currentTarget.value, revision: edited ? edited.revision : remote?.revision }); }} />
    <p id={id + "-count"} className="mt-1 text-xs text-paper/65">{normalized?.length ?? value.length} / {MAILBOX_SIGNATURE_LIMIT}</p>
    {normalized === undefined && <p role="alert" className="my-2 text-sm text-amber-200">{invalid}</p>}
    <details className="my-2">
      <summary className="cursor-pointer text-sm text-brand-soft">{preview}</summary>
      <div dir="auto" className={textPanel}>{normalized || empty}</div>
    </details>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} disabled={blocked || normalized === undefined}
        onClick={() => {
          if (normalized === undefined) return;
          const result = controller.storeBrowser(normalized);
          if (result === "saved") setEdited(undefined);
          setFeedback(result);
        }}>{saveLocal}</button>
      <button type="button" className="btn btn--primary btn--sm" disabled={blocked || !remote || conflict || normalized === undefined}
        onClick={() => void sync()}>{saveAccount}</button>
      {browserText !== undefined && browserText !== value && <button type="button" className={button}
        disabled={blocked} onClick={() => stage(browserText)}>{useDevice}</button>}
      {remote && (conflict || remote.text !== value) && <button type="button" className={button}
        disabled={blocked} onClick={() => stage(remote.text)}>{useAccount}</button>}
    </div>
    {controller.unavailable && <p role="status" className="mt-2 text-xs text-amber-200">{unavailable}{" "}
      <button type="button" className="underline" onClick={() => void controller.refresh()}>{retry}</button></p>}
    {(feedback || conflict) && <p role={feedback === "saved" && !conflict ? "status" : "alert"}
      className="mt-2 text-sm text-paper/75">{feedback === "conflict" || conflict ? conflictError : feedback === "saved" ? saved :
        feedback === "storage" ? storageError : remoteError}</p>}
  </section>;
}

export function MailboxSignatureForDraft({ selected, snapshot, current, bodyToSend, toggle, useLatest, manage }: {
  selected: boolean; snapshot: string; current: string; bodyToSend: string; toggle: (on: boolean) => void;
  useLatest: () => void; manage: (opener: HTMLButtonElement) => void;
}) {
  const { locale } = useI18n();
  const copy = signatureCopy[locale];
  const [title] = copy;
  const [include, latest, preview, off, on] = copy.slice(19);
  return <section className="min-w-0 max-w-full rounded-lg border border-paper/15 px-3 py-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={selected} disabled={!snapshot && !current} onChange={event => toggle(event.currentTarget.checked)} />
        {include}
      </label>
      <button type="button" className={button} onClick={event => manage(event.currentTarget)}>{title}</button>
    </div>
    <p className="my-1 text-xs text-paper/70">{selected && snapshot ? on : off}</p>
    {current && current !== snapshot && <button type="button" className={button} onClick={useLatest}>{latest}</button>}
    {selected && snapshot && <div dir="auto" className={textPanel}>{snapshot}</div>}
    <details className="mt-2">
      <summary className="cursor-pointer text-sm text-brand-soft">{preview}</summary>
      <div dir="auto" className={textPanel+" mt-2 max-h-72 overflow-y-auto overflow-x-hidden"}>{bodyToSend || "—"}</div>
    </details>
  </section>;
}
