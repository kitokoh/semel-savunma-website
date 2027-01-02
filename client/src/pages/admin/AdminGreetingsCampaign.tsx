import { useMemo, useState, type FormEvent } from "react";
import { Mail, Send, Eye, ShieldCheck } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import GreetingsDispatch from "./GreetingsDispatch";
import {
  defaultGreetingsCampaign,
  greetingsConfirmationMatches,
  greetingsConfirmationPhrase,
  greetingsLocales,
  greetingsMode,
  renderGreetingsPreview,
  type GreetingsLocale,
  type GreetingsMessages,
  type GreetingsSender,
} from "@shared/greetings-campaign";

/**
 * Campagne de vœux réutilisable, dans Communication.
 *
 * L'envoi est séparé du brouillon et nécessite la revue de la sélection
 * par le super-administrateur. Aucun envoi au chargement ou à la sauvegarde.
 */

const CAMPAIGN_ID = "voeux-2027";

const labels = {
  fr: {
    title: "Campagne de vœux", intro: "Préparez les vœux dans les six langues. Le brouillon ne déclenche aucun envoi.",
    sender: "Expéditeur", senderName: "Nom de l’expéditeur", senderAddress: "Adresse d’envoi",
    lang: "Langue", subject: "Objet", body: "Contenu",
    recipients: "Destinataires", eligible: "Éligibles", excluded: "Exclus", deduplicated: "Après dédoublonnage", duplicates: "Doublons écartés",
    reasons: { invalidAddress: "Adresse invalide", mailboxCorrespondent: "Correspondant de la boîte", noConsent: "Sans accord explicite", unsubscribed: "Désinscrit", refused: "Refus", duplicate: "Doublon" },
    preview: "Aperçu", mode: "Mode", modes: { draft: "Brouillon", testCapture: "Test vers la capture locale", send: "Envoi" },
    capture: "Boîte de capture locale", test: "Envoyer le test vers la capture locale",
    confirmTitle: "Confirmation nominative", confirmHint: "Recopiez la phrase ci-dessous pour confirmer la campagne et son volume.",
    confirmOk: "Confirmation concordante. Aucun envoi de masse n’est déclenché depuis cet écran.",
    confirmNo: "La phrase ne correspond pas à la campagne et au volume attendus.",
    draftSaved: "Brouillon enregistré. Aucun message n’a été envoyé.",
    draftLoaded: "Brouillon relu : votre enregistrement est restauré.",
    draftPrivate: "Votre brouillon est privé : seul votre compte le relit.",
    draftError: "Le brouillon n’a pas pu être enregistré.",
    draftOnly: "Mode brouillon : aucun envoi.", role: "Le test de capture est réservé au super-administrateur.",
    sendReserved: "L’envoi de masse est réservé au responsable de projet (PM).",
    loadError: "Les destinataires n’ont pas pu être lus.",
  },
  en: {
    title: "Greetings campaign", intro: "Prepare the greetings in six languages. The draft never triggers a send.",
    sender: "Sender", senderName: "Sender name", senderAddress: "Sending address",
    lang: "Language", subject: "Subject", body: "Content",
    recipients: "Recipients", eligible: "Eligible", excluded: "Excluded", deduplicated: "After deduplication", duplicates: "Duplicates dropped",
    reasons: { invalidAddress: "Invalid address", mailboxCorrespondent: "Mailbox correspondent", noConsent: "No explicit consent", unsubscribed: "Unsubscribed", refused: "Refused", duplicate: "Duplicate" },
    preview: "Preview", mode: "Mode", modes: { draft: "Draft", testCapture: "Local capture test", send: "Send" },
    capture: "Local capture mailbox", test: "Send the test to the local capture",
    confirmTitle: "Named confirmation", confirmHint: "Type the sentence below to confirm the campaign and its volume.",
    confirmOk: "Confirmation matches. No bulk send is triggered from this screen.",
    confirmNo: "The sentence does not match the expected campaign and volume.",
    draftSaved: "Draft saved. No message was sent.",
    draftLoaded: "Draft reloaded: your saved version is restored.",
    draftPrivate: "Your draft is private: only your account reloads it.",
    draftError: "The draft could not be saved.",
    draftOnly: "Draft mode: nothing is sent.", role: "The capture test is reserved to the super administrator.",
    sendReserved: "Bulk sending is reserved to the project manager (PM).",
    loadError: "Recipients could not be read.",
  },
  tr: {
    title: "Yeni yıl kampanyası", intro: "Yeni yıl mesajlarını altı dilde hazırlayın. Taslak hiçbir gönderim başlatmaz.",
    sender: "Gönderen", senderName: "Gönderen adı", senderAddress: "Gönderim adresi",
    lang: "Dil", subject: "Konu", body: "İçerik",
    recipients: "Alıcılar", eligible: "Uygun", excluded: "Hariç", deduplicated: "Tekilleştirme sonrası", duplicates: "Elene yinelenen",
    reasons: { invalidAddress: "Geçersiz adres", mailboxCorrespondent: "Posta kutusu muhatabı", noConsent: "Açık onay yok", unsubscribed: "Abonelikten çıktı", refused: "Ret", duplicate: "Yinelenen" },
    preview: "Önizleme", mode: "Kip", modes: { draft: "Taslak", testCapture: "Yerel yakalama testi", send: "Gönderim" },
    capture: "Yerel yakalama kutusu", test: "Testi yerel yakalamaya gönder",
    confirmTitle: "Adlı onay", confirmHint: "Kampanyayı ve hacmini onaylamak için aşağıdaki cümleyi yazın.",
    confirmOk: "Onay eşleşti. Bu ekrandan toplu gönderim başlatılmaz.",
    confirmNo: "Cümle beklenen kampanya ve hacimle eşleşmiyor.",
    draftSaved: "Taslak kaydedildi. Hiçbir ileti gönderilmedi.",
    draftLoaded: "Taslak yeniden okundu: kaydınız geri yüklendi.",
    draftPrivate: "Taslağınız gizlidir: yalnızca sizin hesabınız okur.",
    draftError: "Taslak kaydedilemedi.",
    draftOnly: "Taslak kipi: hiçbir gönderim yapılmaz.", role: "Yakalama testi süper yöneticiye ayrılmıştır.",
    sendReserved: "Toplu gönderim proje yöneticisine (PM) ayrılmıştır.",
    loadError: "Alıcılar okunamadı.",
  },
  ar: {
    title: "حملة التهاني", intro: "حضّر التهاني بست لغات. المسودة لا تطلق أي إرسال.",
    sender: "المرسل", senderName: "اسم المرسل", senderAddress: "عنوان الإرسال",
    lang: "اللغة", subject: "الموضوع", body: "المحتوى",
    recipients: "المستلمون", eligible: "مؤهل", excluded: "مستبعد", deduplicated: "بعد إزالة التكرار", duplicates: "مكرر مستبعد",
    reasons: { invalidAddress: "عنوان غير صالح", mailboxCorrespondent: "مراسل صندوق البريد", noConsent: "بدون موافقة صريحة", unsubscribed: "ألغى الاشتراك", refused: "رفض", duplicate: "مكرر" },
    preview: "معاينة", mode: "الوضع", modes: { draft: "مسودة", testCapture: "اختبار إلى الالتقاط المحلي", send: "إرسال" },
    capture: "صندوق الالتقاط المحلي", test: "أرسل الاختبار إلى الالتقاط المحلي",
    confirmTitle: "تأكيد بالاسم", confirmHint: "اكتب الجملة التالية لتأكيد الحملة وحجمها.",
    confirmOk: "التأكيد مطابق. لا يُطلق أي إرسال جماعي من هذه الشاشة.",
    confirmNo: "الجملة لا تطابق الحملة والحجم المتوقعين.",
    draftSaved: "حُفظت المسودة. لم تُرسل أي رسالة.",
    draftLoaded: "أُعيدت قراءة المسودة: استُرجعت نسختك المحفوظة.",
    draftPrivate: "مسودتك خاصة: لا يقرأها إلا حسابك.",
    draftError: "تعذر حفظ المسودة.",
    draftOnly: "وضع المسودة: لا إرسال.", role: "اختبار الالتقاط مخصص للمدير الأعلى.",
    sendReserved: "الإرسال الجماعي مخصص لمدير المشروع (PM).",
    loadError: "تعذرت قراءة المستلمين.",
  },
  ru: {
    title: "Кампания поздравлений", intro: "Подготовьте поздравления на шести языках. Черновик не запускает отправку.",
    sender: "Отправитель", senderName: "Имя отправителя", senderAddress: "Адрес отправки",
    lang: "Язык", subject: "Тема", body: "Текст",
    recipients: "Получатели", eligible: "Допущены", excluded: "Исключены", deduplicated: "После удаления дублей", duplicates: "Дубли отброшены",
    reasons: { invalidAddress: "Неверный адрес", mailboxCorrespondent: "Корреспондент почтового ящика", noConsent: "Нет явного согласия", unsubscribed: "Отписан", refused: "Отказ", duplicate: "Дубль" },
    preview: "Предпросмотр", mode: "Режим", modes: { draft: "Черновик", testCapture: "Тест в локальный перехват", send: "Отправка" },
    capture: "Локальный почтовый ящик перехвата", test: "Отправить тест в локальный перехват",
    confirmTitle: "Именное подтверждение", confirmHint: "Введите фразу ниже, чтобы подтвердить кампанию и её объём.",
    confirmOk: "Подтверждение совпало. Массовая отправка с этого экрана не запускается.",
    confirmNo: "Фраза не совпадает с ожидаемой кампанией и объёмом.",
    draftSaved: "Черновик сохранён. Письма не отправлялись.",
    draftLoaded: "Черновик перечитан: ваша запись восстановлена.",
    draftPrivate: "Ваш черновик приватен: его читает только ваш аккаунт.",
    draftError: "Не удалось сохранить черновик.",
    draftOnly: "Режим черновика: отправки нет.", role: "Тест перехвата доступен только суперадминистратору.",
    sendReserved: "Массовая отправка закреплена за руководителем проекта (PM).",
    loadError: "Не удалось прочитать получателей.",
  },
  uk: {
    title: "Кампанія вітань", intro: "Підготуйте вітання шістьма мовами. Чернетка не запускає надсилання.",
    sender: "Відправник", senderName: "Ім’я відправника", senderAddress: "Адреса надсилання",
    lang: "Мова", subject: "Тема", body: "Текст",
    recipients: "Отримувачі", eligible: "Допущені", excluded: "Виключені", deduplicated: "Після усунення дублів", duplicates: "Дублі відкинуто",
    reasons: { invalidAddress: "Неправильна адреса", mailboxCorrespondent: "Кореспондент поштової скриньки", noConsent: "Немає явної згоди", unsubscribed: "Відписаний", refused: "Відмова", duplicate: "Дубль" },
    preview: "Попередній перегляд", mode: "Режим", modes: { draft: "Чернетка", testCapture: "Тест у локальний перехват", send: "Надсилання" },
    capture: "Локальна скринька перехвату", test: "Надіслати тест у локальний перехват",
    confirmTitle: "Іменне підтвердження", confirmHint: "Введіть фразу нижче, щоб підтвердити кампанію та її обсяг.",
    confirmOk: "Підтвердження збіглося. Масове надсилання з цього екрана не запускається.",
    confirmNo: "Фраза не відповідає очікуваній кампанії та обсягу.",
    draftSaved: "Чернетку збережено. Листи не надсилалися.",
    draftLoaded: "Чернетку перечитано: ваш запис відновлено.",
    draftPrivate: "Ваша чернетка приватна: її читає лише ваш обліковий запис.",
    draftError: "Не вдалося зберегти чернетку.",
    draftOnly: "Режим чернетки: надсилання немає.", role: "Тест перехвату доступний лише суперадміністратору.",
    sendReserved: "Масове надсилання закріплено за керівником проєкту (PM).",
    loadError: "Не вдалося прочитати отримувачів.",
  },
} as const satisfies Record<Locale, Record<string, unknown>>;

const panelClass = "rounded-lg border border-paper/15 bg-steel p-4 text-paper sm:p-6";
const inputClass = "input mt-1 w-full";
const buttonClass = "btn btn--primary btn--sm disabled:opacity-50";
const quietClass = "btn btn--ghost btn--sm disabled:opacity-50";

export type GreetingsOverviewData = {
  eligible: number;
  excluded: Array<{ email: string; reason: keyof typeof labels.fr.reasons; source: string }>;
  deduplicated: number;
  duplicates: number;
  canManage?: boolean;
  captureAllowed?: boolean;
  confirmationPhrase?: string;
};

/** Brouillon relu du serveur : seul l'expéditeur et les six messages. */
export type GreetingsDraftData = {
  campaignId: string;
  sender: GreetingsSender;
  messages: GreetingsMessages;
  updatedAt: string;
};

export function AdminGreetingsCampaign({
  campaignId = CAMPAIGN_ID,
  initial = defaultGreetingsCampaign(),
  overview,
  draft,
}: {
  campaignId?: string;
  initial?: { sender: GreetingsSender; messages: GreetingsMessages };
  overview?: { data?: GreetingsOverviewData; error?: unknown; isLoading?: boolean };
  draft?: { data?: GreetingsDraftData | null; error?: unknown; isLoading?: boolean };
}) {
  const savedDraftProp = draft?.data;
  const { locale } = useI18n();
  const copy = labels[locale];
  const sender = initial.sender;
  const [delivering,setDelivering] = useState(false);
  const [edited,setEdited] = useState(false);
  const [messages, setMessages] = useState<GreetingsMessages>(initial.messages);
  const [lang, setLang] = useState<GreetingsLocale>(locale as GreetingsLocale);
  const [mode, setMode] = useState<(typeof greetingsMode.options)[number]>("draft");
  const [captureTo, setCaptureTo] = useState("");
  const [typed, setTyped] = useState("");
  const [draftNotice, setDraftNotice] = useState<"saved" | "loaded" | "error" | null>(null);
  const [captureNotice, setCaptureNotice] = useState<"ok" | "error" | null>(null);
  const [restored, setRestored] = useState(false);

  const preview = useMemo(() => renderGreetingsPreview(messages), [messages]);
  const shown = preview.find((entry) => entry.locale === lang) ?? preview[0];

  const query = trpc.greetings.overview.useQuery({ campaignId }, { enabled: overview === undefined });
  const data = overview?.data ?? query.data;
  const canManage = overview?.data?.canManage ?? query.data?.canManage ?? false;
  const volume = data?.eligible ?? 0;
  const phrase = greetingsConfirmationPhrase(campaignId, volume);
  const confirmed = greetingsConfirmationMatches(typed, campaignId, volume);

  // Brouillon privé : relu une fois à l'ouverture du panneau, il restaure la
  // saisie précédente du compte connecté. Une seule lecture, jamais un écrasement
  // de ce que l'opérateur est en train de taper.
  const draftQuery = trpc.greetings.readDraft.useQuery(
    { campaignId },
    { enabled: savedDraftProp === undefined, staleTime: Infinity },
  );
  const savedDraft = savedDraftProp ?? draftQuery.data ?? null;
  if (!edited && !restored && savedDraft) {
    setMessages(savedDraft.messages);
    setDraftNotice("loaded");
    setRestored(true);
  }

  const capture = trpc.greetings.testCapture.useMutation({
    onSuccess: () => setCaptureNotice("ok"),
    onError: () => setCaptureNotice("error"),
  });

  const store = trpc.greetings.storeDraft.useMutation({
    onSuccess: () => setDraftNotice("saved"),
    onError: () => setDraftNotice("error"),
  });

  const saveDraft = (event: FormEvent) => {
    event.preventDefault();
    // Sauvegarde explicite : n'envoie rien, enregistre le brouillon du compte.
    setDraftNotice(null);
    store.mutate({ campaignId, sender, messages });
  };

  const testCapture = () => {
    setCaptureNotice(null);
    capture.mutate({ campaignId, sender, messages, captureTo, captureLocale: lang });
  };

  return (
    <section aria-labelledby="greetings-title" className={panelClass}>
      <h2 id="greetings-title" className="flex items-center gap-2 font-display text-xl text-paper">
        <Mail size={18} aria-hidden="true" />{copy.title}
      </h2>
      <p className="mt-1 text-sm text-paper/70">{copy.intro}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <form className="space-y-4" onSubmit={saveDraft}>
          <fieldset className="min-w-0 space-y-4" disabled={delivering}>
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-paper">{copy.sender}</legend>
            <label className="block text-sm text-paper/80">
              {copy.senderName}
              <input className={inputClass} value={sender.name} readOnly />
            </label>
            <label className="block text-sm text-paper/80">
              {copy.senderAddress}
              <input className={inputClass} type="email" dir="ltr" value={sender.address} readOnly />
            </label>
          </fieldset>

          <div role="tablist" aria-label={copy.lang} className="flex flex-wrap gap-1">
            {greetingsLocales.map((entry) => (
              <button key={entry} type="button" role="tab" aria-selected={lang === entry}
                className={lang === entry ? buttonClass : quietClass}
                onClick={() => setLang(entry)}>
                {entry.toUpperCase()}
              </button>
            ))}
          </div>

          <label className="block text-sm text-paper/80">
            {copy.subject} · {lang.toUpperCase()}
            <input className={inputClass} dir={lang === "ar" ? "rtl" : "ltr"} value={messages[lang].subject} maxLength={200}
              onChange={(event) => {setEdited(true);setDraftNotice(null);setMessages({ ...messages, [lang]: { ...messages[lang], subject: event.target.value } });}} />
          </label>
          <label className="block text-sm text-paper/80">
            {copy.body} · {lang.toUpperCase()}
            <textarea className={inputClass} rows={6} dir={lang === "ar" ? "rtl" : "ltr"} value={messages[lang].body} maxLength={8000}
              onChange={(event) => {setEdited(true);setDraftNotice(null);setMessages({ ...messages, [lang]: { ...messages[lang], body: event.target.value } });}} />
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-paper">{copy.mode}</legend>
            {greetingsMode.options.filter(entry=>entry!=="testCapture" || data?.captureAllowed!==false).map((entry) => (
              <label key={entry} className="flex items-center gap-2 text-sm text-paper/80">
                <input type="radio" name="greetings-mode" value={entry} checked={mode === entry} disabled={entry==="send"&&!canManage}
                  onChange={() => setMode(entry)} />
                {copy.modes[entry]}
              </label>
            ))}
          </fieldset>

          {mode === "draft" && <p className="text-sm text-paper/70">{copy.draftOnly}</p>}

          {mode!=="send" && data?.captureAllowed!==false && <div className="space-y-2">
            <label className="block text-sm text-paper/80">
              {copy.capture}
              <input className={inputClass} type="email" dir="ltr" value={captureTo} maxLength={254}
                onChange={(event) => setCaptureTo(event.target.value)} />
            </label>
            <button type="button" className={buttonClass} disabled={!canManage || captureTo.trim() === "" || capture.isPending}
              onClick={testCapture}>
              <Send size={16} aria-hidden="true" />{copy.test}
            </button>
            {!canManage && <p className="text-xs text-paper/60">{copy.role}</p>}
            <div role="status">
              {captureNotice === "ok" && <p className="text-sm text-emerald-300">{copy.modes.testCapture} · 1</p>}
              {captureNotice === "error" && <p className="text-sm text-amber-200">{copy.loadError}</p>}
            </div>
          </div>}

          <button type="submit" className={buttonClass} disabled={store.isPending}>
            <ShieldCheck size={16} aria-hidden="true" />{copy.modes.draft}
          </button>
          <p className="text-xs text-paper/60">{copy.draftPrivate}</p>
          <div role="status">
            {draftNotice === "saved" && <p className="text-sm text-emerald-300">{copy.draftSaved}</p>}
            {draftNotice === "loaded" && <p className="text-sm text-emerald-300">{copy.draftLoaded}</p>}
            {draftNotice === "error" && <p className="text-sm text-amber-200">{copy.draftError}</p>}
          </div>
          </fieldset>
        </form>

        <div className="space-y-6">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-paper">
              <Eye size={16} aria-hidden="true" />{copy.preview} · {shown.locale.toUpperCase()}
            </h3>
            <article dir={shown.direction} lang={shown.locale}
              className="mt-2 rounded-lg border border-paper/15 bg-paper/5 p-4 text-sm text-paper">
              <p className="font-semibold">{shown.subject}</p>
              <div className="mt-2 whitespace-pre-wrap">{shown.body}</div>
            </article>
          </div>

          {mode!=="send" && <div>
            <h3 className="text-sm font-semibold text-paper">{copy.recipients}</h3>
            {data ? (
              <dl className="mt-2 grid grid-cols-2 gap-3 text-sm text-paper/80 sm:grid-cols-4">
                <div><dt>{copy.eligible}</dt><dd className="text-lg font-semibold text-paper">{data.eligible}</dd></div>
                <div><dt>{copy.excluded}</dt><dd className="text-lg font-semibold text-paper">{data.excluded.length}</dd></div>
                <div><dt>{copy.deduplicated}</dt><dd className="text-lg font-semibold text-paper">{data.deduplicated}</dd></div>
                <div><dt>{copy.duplicates}</dt><dd className="text-lg font-semibold text-paper">{data.duplicates}</dd></div>
              </dl>
            ) : <p className="mt-2 text-sm text-paper/60">{copy.loadError}</p>}
            {data && data.excluded.length > 0 && <ul className="mt-3 space-y-1 text-sm text-paper/70">
              {data.excluded.map((row) => (
                <li key={`${row.email}-${row.reason}`} dir="ltr" className="flex flex-wrap items-center gap-2">
                  <span>{row.email}</span>
                  <span className="rounded-full border border-paper/20 px-2 py-0.5 text-xs">{copy.reasons[row.reason]}</span>
                </li>
              ))}
            </ul>}
          </div>}

          {mode==="send" && canManage && <GreetingsDispatch locale={locale} messages={messages} selected={lang} onBusy={setDelivering}/>}
          {mode!=="send" && <details>
            <summary className="cursor-pointer text-sm font-semibold text-paper">{copy.confirmTitle}</summary>
            <p className="mt-1 text-sm text-paper/70">{copy.confirmHint}</p>
            <p className="mt-2 rounded-md border border-paper/15 bg-paper/5 p-3 text-sm text-paper" dir="auto">{phrase}</p>
            <label className="mt-2 block text-sm text-paper/80">
              {copy.confirmTitle}
              <input className={inputClass} dir="auto" value={typed} maxLength={200}
                onChange={(event) => setTyped(event.target.value)} />
            </label>
            <div role="status">
              {typed !== "" && <p className={confirmed ? "mt-2 text-sm text-emerald-300" : "mt-2 text-sm text-amber-200"}>
                {confirmed ? copy.confirmOk : copy.confirmNo}
              </p>}
            </div>
          </details>}
        </div>
      </div>
    </section>
  );
}

export default AdminGreetingsCampaign;
