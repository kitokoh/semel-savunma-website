import { useId, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import {
  communicationChannels, communicationModels, getCommunicationTemplate, previewInput, processDraftTimings as when,
  type CommunicationChannel, type CommunicationLocale, type CommunicationModel, type ProcessDraft,
} from "@shared/admin-communication";

type Timing = (typeof when)[number];
type Selection = { model: CommunicationModel; channel: CommunicationChannel; timing: Timing };
export const defaultProcessSelection: Readonly<Selection> = {
  model: "internalCheck", channel: "adminNotice", timing: "manualReview",
};
export function selectionFromDraft(draft: ProcessDraft | null | undefined): Readonly<Selection> {
  return draft ? { model: draft.model, channel: draft.channel, timing: draft.timing } : defaultProcessSelection;
}

const copy = {
  fr: {
    title: "Aperçu d’un processus", note: "Simulation locale uniquement : aucune règle active, aucun envoi ni notification réelle. L’aperçu ne sauvegarde rien.",
    event: "Événement fictif", timing: "Moment envisagé", channel: "Canal simulé", preview: "Afficher l’aperçu sans envoi",
    accountAccess: "Contrôle d’accès demandé", serviceStatus: "État du service à vérifier", internalCheck: "Exercice interne",
    manualReview: "Après validation manuelle", eventExample: "Au moment de l’événement fictif",
    email: "E-mail", adminNotice: "Notification dans l’administration",
  },
  en: {
    title: "Process preview", note: "Local simulation only: no active rule, email or real notification. The preview does not save anything.",
    event: "Fictitious event", timing: "Proposed timing", channel: "Simulated channel", preview: "Show preview without sending",
    accountAccess: "Access check requested", serviceStatus: "Service status to review", internalCheck: "Internal exercise",
    manualReview: "After manual review", eventExample: "When the fictitious event occurs",
    email: "Email", adminNotice: "Admin notification",
  },
  tr: {
    title: "Süreç önizlemesi", note: "Yalnızca yerel simülasyon: etkin kural, e-posta veya gerçek bildirim yoktur. Önizleme hiçbir şeyi kaydetmez.",
    event: "Örnek olay", timing: "Önerilen zaman", channel: "Simüle edilen kanal", preview: "Göndermeden önizle",
    accountAccess: "Erişim kontrolü istendi", serviceStatus: "Hizmet durumu kontrol edilecek", internalCheck: "Dahili alıştırma",
    manualReview: "Manuel onaydan sonra", eventExample: "Örnek olay gerçekleştiğinde",
    email: "E-posta", adminNotice: "Yönetim bildirimi",
  },
  ar: {
    title: "معاينة الإجراء", note: "محاكاة محلية فقط: لا توجد قاعدة مفعّلة، ولا يتم إرسال بريد أو إشعار فعلي. لا تحفظ المعاينة أي شيء.",
    event: "حدث افتراضي", timing: "التوقيت المقترح", channel: "القناة التجريبية", preview: "عرض المعاينة دون إرسال",
    accountAccess: "طلب التحقق من الوصول", serviceStatus: "حالة الخدمة قيد الفحص", internalCheck: "تمرين داخلي",
    manualReview: "بعد المراجعة اليدوية", eventExample: "عند وقوع الحدث الافتراضي",
    email: "بريد إلكتروني", adminNotice: "إشعار داخل لوحة الإدارة",
  },
  ru: {
    title: "Предпросмотр процесса", note: "Только локальная имитация: нет активного правила, отправки писем или уведомлений. Предпросмотр ничего не сохраняет.",
    event: "Условное событие", timing: "Предполагаемое время", channel: "Пробный канал", preview: "Показать без отправки",
    accountAccess: "Запрошена проверка доступа", serviceStatus: "Нужно проверить состояние службы", internalCheck: "Внутреннее упражнение",
    manualReview: "После ручной проверки", eventExample: "В момент условного события",
    email: "Электронная почта", adminNotice: "Уведомление в панели",
  },
  uk: {
    title: "Попередній перегляд процесу", note: "Лише локальна імітація: немає активного правила, надсилання листа чи сповіщення. Перегляд нічого не зберігає.",
    event: "Умовна подія", timing: "Запропонований час", channel: "Пробний канал", preview: "Показати без надсилання",
    accountAccess: "Запитано перевірку доступу", serviceStatus: "Потрібно перевірити стан служби", internalCheck: "Внутрішня вправа",
    manualReview: "Після ручної перевірки", eventExample: "У момент умовної події",
    email: "Електронна пошта", adminNotice: "Сповіщення в панелі",
  },
} as const;

const draftCopy = {
  fr: ["Enregistrer comme brouillon inactif", "Effacer le brouillon", "Brouillon inactif enregistré pour votre compte.", "Brouillon indisponible ou modifié. Rechargez-le avant de réessayer.", "Recharger le brouillon", "Chargement du brouillon…"],
  en: ["Save as inactive draft", "Clear draft", "Inactive draft saved for your account.", "Draft unavailable or changed. Reload it before retrying.", "Reload draft", "Loading draft…"],
  tr: ["Etkin olmayan taslak olarak kaydet", "Taslağı temizle", "Etkin olmayan taslak hesabınıza kaydedildi.", "Taslak kullanılamıyor veya değişti. Yeniden yükleyin.", "Taslağı yeniden yükle", "Taslak yükleniyor…"],
  ar: ["حفظ كمسودة غير مفعّلة", "مسح المسودة", "حُفظت مسودة غير مفعّلة لحسابك.", "المسودة غير متاحة أو تغيّرت. أعد تحميلها قبل المحاولة.", "إعادة تحميل المسودة", "جارٍ تحميل المسودة…"],
  ru: ["Сохранить как неактивный черновик", "Очистить черновик", "Неактивный черновик сохранён в вашей учётной записи.", "Черновик недоступен или изменился. Загрузите его заново.", "Загрузить черновик заново", "Загрузка черновика…"],
  uk: ["Зберегти як неактивну чернетку", "Очистити чернетку", "Неактивну чернетку збережено у вашому обліковому записі.", "Чернетка недоступна або змінилася. Завантажте її ще раз.", "Завантажити чернетку знову", "Завантаження чернетки…"],
} as const;

// Desktop and mobile web only. A preview is never a send rule or a payload for any RPC.
export function processPreview(locale: unknown, selection: unknown) {
  if (!selection || typeof selection !== "object" || Array.isArray(selection)) return null;
  const { timing, ...fields } = selection as Record<string, unknown>;
  if (!when.some(t => t === timing)) return null;
  const input = previewInput.safeParse({ ...fields, locale });
  if (!input.success) return null;
  const { model, channel, locale: lang } = input.data;
  const c = copy[lang];
  return {
    summary: [c[model], c[timing as Timing], c[channel]],
    ...getCommunicationTemplate(lang, model),
  };
}

export function CommunicationProcessPreviewView({ locale, selection, shown, change, show, busy }: {
  locale: CommunicationLocale; selection: Readonly<Selection>; shown: boolean;
  change: (value: Selection) => void; show: () => void; busy?: boolean;
}) {
  const c = copy[locale];
  const id = useId();
  const result = shown ? processPreview(locale, selection) : null;
  return <section aria-labelledby={id} className="mt-5 space-y-3 rounded-md border border-paper/15 p-4">
    <h3 id={id} className="font-display text-lg">{c.title}</h3>
    <p className="text-sm text-paper/80">{c.note}</p>
    <fieldset className="grid gap-3 sm:grid-cols-3" disabled={busy}>
      <label className="min-w-0 text-sm">{c.event}
        <select className="input mt-1 w-full" value={selection.model} onChange={e => {
          const model = communicationModels.find(x => x === e.target.value);
          if (model) change({ ...selection, model });
        }}>{communicationModels.map(x => <option key={x} value={x}>{c[x]}</option>)}</select>
      </label>
      <label className="min-w-0 text-sm">{c.timing}
        <select className="input mt-1 w-full" value={selection.timing} onChange={e => {
          const timing = when.find(x => x === e.target.value);
          if (timing) change({ ...selection, timing });
        }}>{when.map(x => <option key={x} value={x}>{c[x]}</option>)}</select>
      </label>
      <label className="min-w-0 text-sm">{c.channel}
        <select className="input mt-1 w-full" value={selection.channel} onChange={e => {
          const channel = communicationChannels.find(x => x === e.target.value);
          if (channel) change({ ...selection, channel });
        }}>{communicationChannels.map(x => <option key={x} value={x}>{c[x]}</option>)}</select>
      </label>
    </fieldset>
    <button type="button" className="btn btn--ghost btn--sm" onClick={show} aria-controls={id + "-result"}>{c.preview}</button>
    <div id={id + "-result"} role="status" aria-live="polite">
      {result && <div className="rounded-md border border-paper/15 p-3" dir="auto">
        <p className="mb-2 text-sm text-paper/80">{result.summary.join(" · ")}</p>
        <p className="font-semibold">{result.subject}</p>
        <p className="text-sm">{result.body}</p>
      </div>}
    </div>
  </section>;
}

export default function CommunicationProcessPreview({ locale }: { locale: CommunicationLocale }) {
  const { user } = useAuth();
  return user ? <AccountProcessPreview key={user.id} account={user.id} locale={locale} /> : null;
}

function AccountProcessPreview({ locale, account }: { locale: CommunicationLocale; account: string }) {
  const [edit, setEdit] = useState<{ selection: Selection; revision: string | null }>();
  const [shown, setShown] = useState(false);
  const utils = trpc.useUtils();
  const query = trpc.communication.processDraft.useQuery({ account }, { gcTime: 0, refetchOnWindowFocus: false });
  const save = trpc.communication.saveProcessDraft.useMutation({
    onSuccess: result => {
      utils.communication.processDraft.setData({ account }, result);
      setEdit(undefined);
      setShown(false);
    },
  });
  const selection = edit?.selection ?? selectionFromDraft(query.data?.draft);
  const [saveLabel, clear, saved, failed, reload, loading] = draftCopy[locale];
  const ready = !!query.data && !query.isError && !query.isFetching && !save.isPending && !save.isError;
  const currentRevision = query.data?.revision ?? null;
  const editStale = edit !== undefined && edit.revision !== currentRevision;
  const showError = query.isError || save.isError || editStale;
  return <>
    <CommunicationProcessPreviewView locale={locale} selection={selection} shown={shown}
      change={next => { setEdit({ selection: next, revision: edit ? edit.revision : currentRevision }); setShown(false); }}
      show={() => setShown(true)} busy={save.isPending || query.isLoading} />
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn--primary btn--sm" disabled={!ready || editStale}
        onClick={() => save.mutate({ account, revision: edit ? edit.revision : currentRevision,
          draft: { model: selection.model, channel: selection.channel, timing: selection.timing, status: "draft" } })}>{saveLabel}</button>
      <button type="button" className="btn btn--ghost btn--sm" disabled={!ready || editStale || !query.data?.draft}
        onClick={() => save.mutate({ account, revision: currentRevision, draft: null })}>{clear}</button>
      {query.isLoading && <span role="status" className="text-sm">{loading}</span>}
      {query.data?.draft && !showError && <span role="status" className="text-sm">{saved}</span>}
      {showError && <>
        <span role="alert" className="text-sm text-amber-200">{failed}</span>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => {
          setEdit(undefined); setShown(false); save.reset(); void query.refetch();
        }}>{reload}</button>
      </>}
    </div>
  </>;
}
