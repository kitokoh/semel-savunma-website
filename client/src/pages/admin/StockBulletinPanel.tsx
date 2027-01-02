import { useEffect, useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";

const copy = {
  fr: {
    subject: "Objet personnalisé (facultatif)",
    introText: "Introduction pour cet envoi uniquement",
    manual: "Les champs vides suivent la langue de chaque destinataire. Le bulletin programmé utilise toujours le texte automatique.",
    title: "Bulletin de stock opt-in",
    intro: "Préparez, prévisualisez et envoyez ou programmez le bulletin de disponibilité. Aucun prix n'est inclus.",
    scope: "Périmètre",
    categories: "Catégories (séparées par des virgules)",
    references: "Références / NSN (séparées par des virgules)",
    showQuantities: "Afficher les quantités",
    preview: "Prévisualiser",
    exportXlsx: "Télécharger le XLSX",
    sendTest: "Envoyer un test",
    send: "Envoyer aux consentants",
    schedule: "Programmer",
    frequency: "Fréquence",
    weekly: "Hebdomadaire",
    monthly: "Mensuelle",
    weekday: "Jour (0 = lundi … 6 = dimanche)",
    dayOfMonth: "Jour du mois (1-28)",
    hourUtc: "Heure UTC",
    enabled: "Activer la programmation",
    recipients: "destinataires consentants",
    noRecipients: "Aucun destinataire consentant.",
    optIn: "Ajouter un consentement",
    email: "E-mail",
    locale: "Langue",
    consentSource: "Source du consentement",
    saveOptIn: "Enregistrer le consentement",
    unsubscribe: "Désabonner",
    history: "Historique",
    noHistory: "Aucun envoi.",
    generatedAt: "Instantané du",
    rows: "lignes",
    sent: "envoyés",
    failed: "échecs",
    cancel: "Annuler",
    readOnly: "Seul le super-administrateur peut envoyer ou programmer.",
    error: "Cette action n'a pas abouti.",
    noRecipientsError: "Aucun destinataire consentant : envoi refusé.",
    testTo: "Adresse de test",
    statusActive: "actif",
    statusExcluded: "exclu",
    statusUnsubscribed: "désabonné",
  },
  en: {
    subject: "Custom subject (optional)",
    introText: "Introduction for this send only",
    manual: "Leave fields empty for each recipient’s language. Scheduled bulletins always use the automatic text.",
    title: "Opt-in stock bulletin",
    intro: "Prepare, preview and send or schedule the availability bulletin. No prices are included.",
    scope: "Scope",
    categories: "Categories (comma separated)",
    references: "References / NSN (comma separated)",
    showQuantities: "Show quantities",
    preview: "Preview",
    exportXlsx: "Download XLSX",
    sendTest: "Send a test",
    send: "Send to opted-in contacts",
    schedule: "Schedule",
    frequency: "Frequency",
    weekly: "Weekly",
    monthly: "Monthly",
    weekday: "Day (0 = Monday … 6 = Sunday)",
    dayOfMonth: "Day of month (1-28)",
    hourUtc: "Hour UTC",
    enabled: "Enable schedule",
    recipients: "opted-in recipients",
    noRecipients: "No opted-in recipient.",
    optIn: "Add a consent",
    email: "Email",
    locale: "Language",
    consentSource: "Consent source",
    saveOptIn: "Save consent",
    unsubscribe: "Unsubscribe",
    history: "History",
    noHistory: "No send yet.",
    generatedAt: "Snapshot of",
    rows: "rows",
    sent: "sent",
    failed: "failed",
    cancel: "Cancel",
    readOnly: "Only the super administrator can send or schedule.",
    error: "This action did not complete.",
    noRecipientsError: "No opted-in recipient: send refused.",
    testTo: "Test address",
    statusActive: "active",
    statusExcluded: "excluded",
    statusUnsubscribed: "unsubscribed",
  },
  uk: {
    subject: "Власна тема листа (необов’язково)",
    introText: "Вступ лише для цієї розсилки",
    manual: "Залиште поля порожніми, щоб використати мову кожного одержувача. Для запланованих розсилок текст завжди формується автоматично.",
    title: "Бюлетень наявності (opt-in)",
    intro: "Підготуйте, перегляньте та надішліть або заплануйте бюлетень наявності. Ціни не включаються.",
    scope: "Обсяг",
    categories: "Категорії (через кому)",
    references: "Референси / NSN (через кому)",
    showQuantities: "Показувати кількість",
    preview: "Попередній перегляд",
    exportXlsx: "Завантажити XLSX",
    sendTest: "Надіслати тест",
    send: "Надіслати підписникам",
    schedule: "Запланувати",
    frequency: "Частота",
    weekly: "Щотижня",
    monthly: "Щомісяця",
    weekday: "День (0 = понеділок … 6 = неділя)",
    dayOfMonth: "День місяця (1-28)",
    hourUtc: "Година (UTC)",
    enabled: "Увімкнути розклад",
    recipients: "підписників із згодою",
    noRecipients: "Немає підписників із згодою.",
    optIn: "Додати згоду",
    email: "Ел. пошта",
    locale: "Мова",
    consentSource: "Джерело згоди",
    saveOptIn: "Зберегти згоду",
    unsubscribe: "Відписати",
    history: "Історія",
    noHistory: "Відправлень ще немає.",
    generatedAt: "Знімок від",
    rows: "рядків",
    sent: "надіслано",
    failed: "помилок",
    cancel: "Скасувати",
    readOnly: "Надсилати або планувати може лише суперадміністратор.",
    error: "Дію не виконано.",
    noRecipientsError: "Немає підписників із згодою: відправлення відхилено.",
    testTo: "Тестова адреса",
    statusActive: "активний",
    statusExcluded: "виключений",
    statusUnsubscribed: "відписаний",
  },
} as const satisfies Record<"fr" | "en" | "uk", Record<string, string>>;

const panel = "rounded-lg border border-paper/15 bg-steel p-4 text-paper sm:p-6";
const inputClass = "input mt-1 w-full";
const button = "btn btn--primary btn--sm disabled:opacity-50";
const quiet = "btn btn--ghost btn--sm disabled:opacity-50";

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

export default function StockBulletinPanel() {
  const { locale } = useI18n();
  const c = copy[locale === "uk" ? "uk" : locale === "en" ? "en" : "fr"];
  const utils = trpc.useUtils();
  const overview = trpc.stockBulletin.overview.useQuery(undefined, {
    refetchInterval: query => query.state.data?.runs.some(run => run.status === "sending") ? 3000 : false,
  });
  const canManage = overview.data?.canManage === true;
  const groups = trpc.prospection.listCampaigns.useQuery(undefined,{retry:false,refetchOnWindowFocus:false});
  const linked = new URLSearchParams(window.location.search).get("list");
  const [campaignId,setCampaignId]=useState(linked ?? "");
  const groupValid = campaignId === "" || groups.data?.some(g=>g.id===campaignId) === true;
  const groupText = {
    fr:["Groupe de prospection","Tous les abonnés au stock","Liste indisponible","Seuls les abonnés à ce bulletin sont retenus. Sans stock, aucun envoi."],
    en:["Prospecting list","All stock subscribers","List unavailable","Only stock subscribers are included. No stock means no email."],
    tr:["Müşteri adayı listesi","Tüm stok aboneleri","Liste kullanılamıyor","Yalnızca stok bülteni abonelerine gönderilir. Stok yoksa e-posta gönderilmez."],
    ar:["قائمة جهات الاتصال","جميع المشتركين في نشرة المخزون","القائمة غير متاحة","للمشتركين فقط. لا تُرسل رسالة إذا لم يتوفر مخزون."],
    ru:["Список контактов","Все подписчики на наличие","Список недоступен","Только для подписчиков. Нет товаров в наличии — нет письма."],
    uk:["Список контактів","Усі підписники на наявність","Список недоступний","Лише для підписників. Без товарів у наявності лист не надсилається."],
  }[locale];

  const [categories, setCategories] = useState("");
  const [references, setReferences] = useState("");
  const [showQuantities, setShowQuantities] = useState(true);
  const [frequency, setFrequency] = useState<"weekly" | "daily" | "monthly">("weekly");
  const [weekday, setWeekday] = useState(0);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [hourUtc, setHourUtc] = useState(8);
  const [enabled, setEnabled] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [email, setEmail] = useState("");
  const [optInLocale, setOptInLocale] = useState<Locale>("fr");
  const [consentSource, setConsentSource] = useState("admin");
  const [feedback, setFeedback] = useState("");
  const [subject, setSubject] = useState("");
  const [intro, setIntro] = useState("");
  const edits = { subject: subject.trim() || undefined, body: intro.trim() || undefined };
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || !overview.data) return;
    initialized.current = true;
    const saved = overview.data.schedule;
    if (!saved) return;
    setCategories(saved.scope.categories.join(", "));
    setReferences(saved.scope.references.join(", "));
    setShowQuantities(saved.scope.showQuantities);
    if(linked === null) setCampaignId(saved.scope.campaignId ?? "");
    setEnabled(saved.enabled && (linked === null || linked === saved.scope.campaignId));
    setFrequency(saved.schedule.frequency);
    setWeekday(saved.schedule.weekday ?? 0);
    setDayOfMonth(saved.schedule.dayOfMonth ?? 1);
    setHourUtc(saved.schedule.hourUtc);
  }, [overview.data,linked]);

  const scope = { categories: splitList(categories), references: splitList(references), showQuantities, campaignId:campaignId || undefined };
  const preview = trpc.stockBulletin.preview.useQuery({ scope, locale }, {
    enabled: !!overview.data && groupValid, refetchOnWindowFocus: false, retry: false,
  });
  const exportXlsx = trpc.stockBulletin.exportXlsx.useMutation();
  const send = trpc.stockBulletin.send.useMutation();
  useEffect(() => {
    if (!send.isPending || send.variables?.testTo) return;
    const timer = window.setInterval(() => void utils.stockBulletin.overview.invalidate(), 2500);
    return () => window.clearInterval(timer);
  }, [send.isPending, send.variables?.testTo, utils]);
  const saveSchedule = trpc.stockBulletin.saveSchedule.useMutation();
  const saveOptIn = trpc.stockBulletin.saveOptIn.useMutation();
  const unsubscribe = trpc.stockBulletin.unsubscribe.useMutation();
  const cancelRun = trpc.stockBulletin.cancelRun.useMutation();
  const refresh = () => {
    void utils.stockBulletin.overview.invalidate();
    void utils.stockBulletin.preview.invalidate();
  };

  function downloadXlsx() {
    exportXlsx.mutate({ scope, locale }, {
      onSuccess: (data) => {
        const binary = atob(data.base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = data.filename;
        link.click();
        URL.revokeObjectURL(url);
      },
      onError: () => setFeedback(c.error),
    });
  }

  return <section className={panel}>
    <h2 className="text-lg font-semibold">{c.title}</h2>
    <p className="mb-4 text-sm text-paper/70">{c.intro}</p>
    {preview.data && <p className="mb-3 text-sm text-paper/75">
      <strong>{preview.data.recipients}</strong> {c.recipients}
      {preview.data.recipients === 0 && <> · {c.noRecipients}</>}
    </p>}
    {!canManage && <p className="mb-3 text-sm text-paper/70">{c.readOnly}</p>}

    <fieldset className="mb-4 space-y-3" disabled={!overview.data || send.isPending}>
      <legend className="text-sm font-semibold">{c.scope}</legend>
      <label className="block text-sm">{groupText[0]}
        <select className={inputClass} value={campaignId} onChange={e=>{setCampaignId(e.currentTarget.value);setEnabled(false);setFeedback("")}}>
          <option value="">{groupText[1]}</option>
          {!groupValid && <option disabled value={campaignId}>{groupText[2]}</option>}
          {groups.data?.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      <p className="text-sm text-paper/80">{groupText[3]}</p>
      <label className="block text-sm">{c.categories}
        <input className={inputClass} value={categories} onChange={(e) => setCategories(e.target.value)} /></label>
      <label className="block text-sm">{c.references}
        <input className={inputClass} value={references} onChange={(e) => setReferences(e.target.value)} /></label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={showQuantities} onChange={(e) => setShowQuantities(e.target.checked)} />{c.showQuantities}
      </label>
    </fieldset>

    <div className="mb-4 flex flex-wrap gap-2">
      <button type="button" className={quiet} disabled={preview.isFetching || !overview.data || send.isPending} onClick={() => void preview.refetch()}>{c.preview}</button>
      <button type="button" className={quiet} disabled={exportXlsx.isPending} onClick={downloadXlsx}>{c.exportXlsx}</button>
    </div>

    {canManage && <fieldset disabled={send.isPending} className="mb-4 space-y-2">
      <label className="block text-sm">{c.subject}
        <input className={inputClass} maxLength={300} value={subject} dir="auto" placeholder={preview.data?.draft.subject} onChange={e => setSubject(e.target.value)} />
      </label>
      <label className="block text-sm">{c.introText}
        <textarea className={inputClass} rows={3} maxLength={3000} value={intro} dir="auto" onChange={e => setIntro(e.target.value)} />
      </label>
      <p className="text-xs text-paper/75">{c.manual}</p>
    </fieldset>}
    {(preview.isError || overview.isError) && <p role="alert">{c.error}</p>}
    {preview.data && <div className="mb-4 rounded-md border border-paper/15 p-4" dir="auto">
      <p className="text-xs text-paper/65">{c.generatedAt} {preview.data.snapshot.generatedAt} · {preview.data.snapshot.rows.length} {c.rows}</p>
      <p className="mt-2 text-sm"><strong>{edits.subject || preview.data.draft.subject}</strong></p>
      {edits.body && <p className="mt-2 whitespace-pre-wrap text-sm" dir="auto">{edits.body}</p>}
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-xs text-paper/80">{preview.data.draft.body}</pre>
    </div>}

    <div className="mb-4 flex flex-wrap items-end gap-2">
      <label className="block text-sm">{c.testTo}
        <input type="email" className={inputClass} value={testTo} onChange={(e) => setTestTo(e.target.value)} /></label>
      <button type="button" className={quiet} disabled={!canManage || !testTo || !preview.data?.snapshot.rows.length || send.isPending}
        onClick={() => send.mutate({ scope, locale, testTo, ...edits }, {
          onSuccess: () => setFeedback(c.sent + " 1"),
          onError: () => setFeedback(c.error),
        })}>{c.sendTest}</button>
      <button type="button" className={button} disabled={!canManage || !groupValid || !preview.data?.recipients || send.isPending || !preview.data?.snapshot.rows.length || preview.isFetching || preview.isError}
        onClick={() => send.mutate({ scope, locale, ...edits, sendId: preview.data?.sendId }, {
          onSuccess: (data) => { setFeedback(`${data.sent} ${c.sent} · ${data.failed} ${c.failed}`); refresh(); void preview.refetch(); },
          onError: (error) => setFeedback(error.message === "BULLETIN_NO_RECIPIENTS" ? c.noRecipientsError : c.error),
        })}>{c.send}</button>
    </div>

    <fieldset className="mb-4 space-y-3 rounded-md border border-paper/15 p-4">
      <legend className="text-sm font-semibold">{c.schedule}</legend>
      <label className="block text-sm">{c.frequency}
        <select className={inputClass} value={frequency} onChange={(e) => setFrequency(e.target.value as typeof frequency)}>
          <option value="weekly">{c.weekly}</option>
          <option value="daily">{{fr:"Chaque jour",en:"Daily",tr:"Her gün",ar:"كل يوم",ru:"Ежедневно",uk:"Щодня"}[locale]}</option>
          <option value="monthly">{c.monthly}</option>
        </select></label>
      {frequency === "weekly"
        ? <label className="block text-sm">{c.weekday}
            <input type="number" min={0} max={6} className={inputClass} value={weekday} onChange={(e) => setWeekday(Number(e.target.value))} /></label>
        : frequency === "monthly" && <label className="block text-sm">{c.dayOfMonth}
            <input type="number" min={1} max={28} className={inputClass} value={dayOfMonth} onChange={(e) => setDayOfMonth(Number(e.target.value))} /></label>}
      <label className="block text-sm">{c.hourUtc}
        <input type="number" min={0} max={23} className={inputClass} value={hourUtc} onChange={(e) => setHourUtc(Number(e.target.value))} /></label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />{c.enabled}
      </label>
      <button type="button" className={button} disabled={!canManage || saveSchedule.isPending || (enabled && !groupValid)}
        onClick={() => saveSchedule.mutate({
          schedule: frequency === "weekly" ? { frequency, weekday, hourUtc } :
            frequency === "daily" ? { frequency, hourUtc } : { frequency, dayOfMonth, hourUtc },
          scope, enabled,
        }, { onSuccess: () => { setFeedback(c.schedule); refresh(); }, onError: () => setFeedback(c.error) })}>{c.schedule}</button>
      {overview.data?.schedule?.nextRunAt && <p className="text-xs text-paper/70">{overview.data.schedule.nextRunAt}</p>}
    </fieldset>

    <fieldset className="mb-4 space-y-3 rounded-md border border-paper/15 p-4">
      <legend className="text-sm font-semibold">{c.optIn}</legend>
      <label className="block text-sm">{c.email}
        <input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="block text-sm">{c.locale}
        <select className={inputClass} value={optInLocale} onChange={(e) => setOptInLocale(e.target.value as Locale)}>
          {(["fr", "en", "tr", "ar", "ru", "uk"] as const).map((value) => <option key={value} value={value}>{value}</option>)}
        </select></label>
      <label className="block text-sm">{c.consentSource}
        <input className={inputClass} value={consentSource} onChange={(e) => setConsentSource(e.target.value)} /></label>
      <button type="button" className={quiet} disabled={!email || saveOptIn.isPending}
        onClick={() => saveOptIn.mutate({ email, locale: optInLocale, consentSource, excluded: false }, {
          onSuccess: () => { setEmail(""); setFeedback(c.saveOptIn); refresh(); },
          onError: () => setFeedback(c.error),
        })}>{c.saveOptIn}</button>
      <ul className="space-y-1 text-sm">
        {overview.data?.optIns.map((row) => <li key={row.email} className="flex flex-wrap items-center justify-between gap-2">
          <span>{row.email} · {row.locale} · {row.unsubscribedAt ? c.statusUnsubscribed : row.excluded ? c.statusExcluded : c.statusActive}</span>
          {!row.unsubscribedAt && <button type="button" className={quiet} disabled={unsubscribe.isPending}
            onClick={() => unsubscribe.mutate({ email: row.email }, { onSuccess: refresh, onError: () => setFeedback(c.error) })}>{c.unsubscribe}</button>}
        </li>)}
      </ul>
    </fieldset>

    {feedback && <p role="status" className="mb-3 text-sm text-emerald-300">{feedback}</p>}

    <h3 className="mb-2 text-sm font-semibold">{c.history}</h3>
    <ul className="space-y-2 text-sm">
      {overview.data?.runs.map((run) => <li key={run.id} className="rounded-md border border-paper/15 p-3">
        <p><strong>{run.subject}</strong> · {run.status} · {run.sent} {c.sent} · {run.failed} {c.failed}</p>
        <p className="text-xs text-paper/65">{run.generatedAt} · {run.trigger}</p>
        <details className="mt-2"><summary className="cursor-pointer">{c.preview} · {run.audience} {c.recipients}</summary>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap text-xs" dir="auto">{run.body}</pre>
        </details>
        {run.status === "sending" && canManage && <button type="button" className={quiet} disabled={cancelRun.isPending}
          onClick={() => cancelRun.mutate({ id: run.id }, { onSuccess: refresh, onError: () => setFeedback(c.error) })}>{c.cancel}</button>}
      </li>)}
      {overview.data?.runs.length === 0 && <li className="text-paper/70">{c.noHistory}</li>}
    </ul>
  </section>;
}
