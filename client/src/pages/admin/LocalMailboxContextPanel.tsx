import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import {
  MAIL_CONTEXT_LIMIT, MAIL_DIRECTION_LIMIT, mailContextAvailability, suggestFromLocalMail,
  type MailContextMode, type MailContextResult,
} from "./localMailboxContext";

const copy = {
  fr: ["Assistant de lecture local", "Utilise uniquement l’extrait ci-dessous sur cet appareil. Pour résumer un échange, colle les extraits pertinents des autres messages. Rien n’est envoyé à une API ni enregistré.", "Utiliser un extrait de ce message", "Extraits à analyser", "Consigne facultative", "Proposer une réponse", "Résumer les extraits", "Suggérer une qualification", "Analyser sur cet appareil", "Analyse en cours…", "Annuler", "Modèle local indisponible ou analyse impossible. La messagerie reste utilisable sans IA.", "Une suggestion n’est ni une vérification ni un enregistrement. Relis-la.", "Insérer dans un brouillon", "Pas de suggestion pour ces extraits."],
  en: ["Local reading assistant", "Only the excerpt below is processed on this device. To summarize a conversation, paste relevant excerpts from other messages. Nothing is sent to an API or saved.", "Use an excerpt of this message", "Excerpts to review", "Optional directions", "Suggest a reply", "Summarize excerpts", "Suggest contact category", "Analyze on this device", "Analyzing…", "Cancel", "Local model unavailable or unable to process this. Mailbox works without AI.", "A suggestion is not verification or a saved change. Review it.", "Insert in a draft", "No suggestion for these excerpts."],
  tr: ["Yerel okuma asistanı", "Yalnızca aşağıdaki alıntı bu cihazda işlenir. Bir yazışmayı özetlemek için ilgili diğer alıntıları yapıştırın. API’ye veri gönderilmez veya kaydedilmez.", "Bu iletiden bir alıntı kullan", "İncelenecek alıntılar", "İsteğe bağlı yönerge", "Yanıt öner", "Alıntıları özetle", "Kişi kategorisi öner", "Bu cihazda incele", "İnceleniyor…", "İptal", "Yerel model yok veya inceleme yapılamadı. Posta kutusu yapay zekâ olmadan çalışır.", "Öneri doğrulama ya da kayıt değildir. Kontrol edin.", "Taslağa ekle", "Bu alıntılar için öneri yok."],
  ar: ["مساعد القراءة المحلي", "تُعالَج المقتطفات أدناه على هذا الجهاز فقط. لتلخيص محادثة، الصق المقتطفات ذات الصلة من الرسائل الأخرى. لا يُرسل شيء إلى أي واجهة API ولا يُحفظ.", "استخدام مقتطف من هذه الرسالة", "المقتطفات للمراجعة", "تعليمات اختيارية", "اقتراح رد", "تلخيص المقتطفات", "اقتراح فئة لجهة الاتصال", "التحليل على هذا الجهاز", "جارٍ التحليل…", "إلغاء", "النموذج المحلي غير متاح أو تعذّر التحليل. يظل البريد متاحًا دون ذكاء اصطناعي.", "الاقتراح ليس تحققًا أو تغييرًا محفوظًا. راجعه.", "إدراج في مسودة", "لا يوجد اقتراح لهذه المقتطفات."],
  ru: ["Локальный помощник чтения", "Только фрагменты ниже обрабатываются на этом устройстве. Для сводки переписки вставьте нужные отрывки из других сообщений. Ничего не отправляется в API и не сохраняется.", "Взять фрагмент этого письма", "Фрагменты для анализа", "Необязательные указания", "Предложить ответ", "Кратко изложить фрагменты", "Предложить категорию контакта", "Анализировать на этом устройстве", "Анализ…", "Отмена", "Локальная модель недоступна или анализ не удался. Почта работает без ИИ.", "Предложение не является проверкой и не сохраняется. Проверьте его.", "Вставить в черновик", "Для этих фрагментов нет предложения."],
  uk: ["Локальний помічник читання", "Лише уривки нижче обробляються на цьому пристрої. Для підсумку листування вставте відповідні уривки з інших повідомлень. Нічого не надсилається до API і не зберігається.", "Взяти уривок із цього листа", "Уривки для аналізу", "Необов’язкові вказівки", "Запропонувати відповідь", "Підсумувати уривки", "Запропонувати категорію контакту", "Аналізувати на цьому пристрої", "Аналіз…", "Скасувати", "Локальна модель недоступна або аналіз не вдався. Пошта працює без ШІ.", "Пропозиція не є перевіркою і не зберігається. Перевірте її.", "Вставити в чернетку", "Для цих уривків немає пропозиції."],
} as const;
const categories = {
  fr: { general: "Général", administrative: "Administratif", team: "Équipe", other: "Autre" },
  en: { general: "General", administrative: "Administrative", team: "Team", other: "Other" },
  tr: { general: "Genel", administrative: "İdari", team: "Ekip", other: "Diğer" },
  ar: { general: "عام", administrative: "إداري", team: "فريق", other: "أخرى" },
  ru: { general: "Общее", administrative: "Административное", team: "Команда", other: "Другое" },
  uk: { general: "Загальне", administrative: "Адміністративне", team: "Команда", other: "Інше" },
} as const;
const field = "input w-full border-paper/20 bg-ink text-paper";
export default function LocalMailboxContextPanel({ body, onReply }: { body: string; onReply?: (body: string) => void }) {
  const { locale } = useI18n();
  const [title, help, useMessage, excerptLabel, directionLabel, replyLabel, summaryLabel, categoryLabel, runLabel, loading, cancel, failure, review, insert, refused] = copy[locale];
  const language = locale === "fr" ? "fr" : "en";
  const [mode, setMode] = useState<MailContextMode>(onReply ? "reply" : "summary");
  const [excerpt, setExcerpt] = useState("");
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState<string>();
  const [reply, setReply] = useState<MailContextResult>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    let current = true;
    void mailContextAvailability(language).then(value => { if (current) setStatus(value); });
    return () => { current = false; active.current?.abort(); active.current = null; };
  }, [language]);

  async function run() {
    if (active.current || !excerpt.trim() || !status || status === "unavailable") return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true); setReply(undefined); setError(false);
    const timeout = window.setTimeout(() => controller.abort(), 120_000);
    try {
      const value = await suggestFromLocalMail({ mode, excerpt, direction, language, signal: controller.signal });
      if (active.current === controller && !controller.signal.aborted) setReply(value);
    } catch {
      if (active.current === controller) setError(true);
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) { active.current = null; setBusy(false); }
    }
  }
  return <details className="rounded-lg border border-paper/15 p-3 text-sm">
    <summary className="cursor-pointer text-brand-soft"><Sparkles size={15} className="me-2 inline"/>{title}</summary>
    <div className="mt-3 space-y-3">
      <p className="text-paper/75">{help}</p>
      {status === "unavailable" ? <p role="status" className="text-paper/70">{failure}</p> : <>
        <select aria-label={title} className={field} value={mode} disabled={busy} onChange={event=>{ setMode(event.target.value as MailContextMode); setReply(undefined); setError(false); }}>
          {onReply && <option value="reply">{replyLabel}</option>}
          <option value="summary">{summaryLabel}</option>
          <option value="qualification">{categoryLabel}</option>
        </select>
        <button type="button" className="btn btn--sm btn--ghost" disabled={busy || !body.trim()}
          onClick={()=>{ setExcerpt(body.trim().slice(0, MAIL_CONTEXT_LIMIT)); setReply(undefined); }}>{useMessage}</button>
        <label className="block">{excerptLabel} <span className="text-paper/65">{excerpt.length}/{MAIL_CONTEXT_LIMIT}</span>
          <textarea className={field} rows={5} dir="auto" disabled={busy} value={excerpt} maxLength={MAIL_CONTEXT_LIMIT}
            onChange={event=>{ setExcerpt(event.target.value); setReply(undefined); }}/></label>
        <label className="block">{directionLabel}<textarea className={field} rows={2} dir="auto" disabled={busy} value={direction} maxLength={MAIL_DIRECTION_LIMIT}
          onChange={event=>{ setDirection(event.target.value); setReply(undefined); }}/></label>
        <button type="button" className="btn btn--sm btn--primary disabled:opacity-40" disabled={!status || busy || !excerpt.trim()} onClick={()=>void run()}>
          {busy ? loading : runLabel}</button>
        {busy && <button type="button" className="btn btn--sm btn--ghost ms-2" onClick={()=>{ active.current?.abort(); active.current = null; setBusy(false); }}>{cancel}</button>}
        {error && <p role="alert">{failure}</p>}
        {reply && <section className="space-y-2" aria-live="polite">
          {reply.disposition === "not_applicable" ? <p>{refused}</p> : <>
            <p className="text-xs text-paper/70">{review}</p>
            {reply.category && <p className="font-semibold">{categories[locale][reply.category]}</p>}
            <p className="whitespace-pre-wrap" dir="auto">{reply.text}</p>
            {mode === "reply" && onReply && <button type="button" className="btn btn--sm btn--ghost" onClick={()=>onReply(reply.text)}>{insert}</button>}
          </>}
        </section>}
      </>}
    </div>
  </details>;
}
