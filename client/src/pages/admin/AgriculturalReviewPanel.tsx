import { useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import {
  AGRICULTURAL_CSV_MAX_BYTES, DEMO_FIRMS, DEMO_LIMITS,
  createAgriculturalDemoDraft, isSameAgriculturalDemoDraft, previewAgriculturalCsv,
  type DemoDraft, type DemoId, type DemoInput, type QuarantineResult,
} from "./agricultural-review";

const LABELS = {
  fr: ["Revue agricole locale", "Fichier CSV en quarantaine", "UTF-8, 25 lignes maximum, 24 Kio. Aucune ligne n’est vérifiée, stockée ou utilisable dans un brouillon.", "Effacer l’aperçu", "Lignes en quarantaine", "Fichier rejeté", "Société", "Adresse indiquée", "Justificatif indiqué", "Simulation de brouillon signé", "Tous les destinataires sont fictifs. Cette simulation ne peut envoyer aucun message.", "Texte commun", "Version par société", "Objet", "Texte", "Signature", "Contexte personnalisé", "Destinataire exact", "Valider cet aperçu de simulation", "Aperçu exact validé localement", "Complétez l’objet, le texte et la signature.", "Brouillon de démonstration", "Cet exemple fictif concerne les pièces de machines agricoles civiles.", "Cordialement,\nÉquipe de démonstration"],
  en: ["Local agricultural review", "Quarantined CSV", "UTF-8, up to 25 rows, 24 KiB. No row is verified, saved, or available for drafting.", "Clear preview", "Rows in quarantine", "File rejected", "Company", "Supplied address", "Supplied evidence", "Signed draft simulation", "All recipients are fictitious. This simulation cannot send messages.", "Common text", "Per-company version", "Subject", "Text", "Signature", "Personalized context", "Exact recipient", "Approve this simulated preview", "Exact preview approved locally", "Complete the subject, text and signature.", "Demonstration draft", "This fictional example concerns civilian agricultural machinery parts.", "Regards,\nDemonstration team"],
  tr: ["Yerel tarım incelemesi", "Karantinadaki CSV", "UTF-8, en çok 25 satır, 24 KiB. Hiçbir satır doğrulanmaz, kaydedilmez veya taslaklarda kullanılmaz.", "Önizlemeyi temizle", "Karantinadaki satırlar", "Dosya reddedildi", "Şirket", "Verilen adres", "Verilen kaynak", "İmzalı taslak simülasyonu", "Tüm alıcılar kurgusaldır. Bu simülasyon mesaj gönderemez.", "Ortak metin", "Şirkete özel metin", "Konu", "Metin", "İmza", "Kişiselleştirilmiş bağlam", "Tam alıcı", "Bu simülasyon önizlemesini onayla", "Tam önizleme yerelde onaylandı", "Konuyu, metni ve imzayı tamamlayın.", "Örnek taslak", "Bu kurgusal örnek sivil tarım makinesi parçalarıyla ilgilidir.", "Saygılarımızla,\nDemo ekibi"],
  ar: ["مراجعة زراعية محلية", "ملف CSV معزول", "UTF-8، حتى 25 سطرًا، و24 كيلوبايت. لا يُتحقق من الصفوف ولا تُحفظ ولا تُستخدم في المسودات.", "مسح المعاينة", "صفوف معزولة", "رُفض الملف", "الشركة", "العنوان المدخل", "الدليل المدخل", "محاكاة مسودة موقعة", "جميع المستلمين وهميون. لا تُرسل هذه المحاكاة أي رسائل.", "نص مشترك", "نسخة لكل شركة", "الموضوع", "النص", "التوقيع", "سياق مخصص", "المستلم الدقيق", "اعتماد هذه المعاينة التجريبية", "اعتُمدت المعاينة المطابقة محليًا", "أكمل الموضوع والنص والتوقيع.", "مسودة تجريبية", "هذا مثال وهمي عن قطع الآلات الزراعية المدنية.", "مع التحية،\nفريق العرض التجريبي"],
  ru: ["Локальная проверка аграрных данных", "CSV в карантине", "UTF-8, до 25 строк, 24 КиБ. Строки не проверяются, не сохраняются и не используются в черновиках.", "Очистить просмотр", "Строки в карантине", "Файл отклонён", "Компания", "Указанный адрес", "Указанный источник", "Имитация подписанного черновика", "Все получатели вымышлены. Отправка сообщений недоступна.", "Общий текст", "Версия для компании", "Тема", "Текст", "Подпись", "Особый контекст", "Точный получатель", "Одобрить этот пробный просмотр", "Точный просмотр одобрен локально", "Заполните тему, текст и подпись.", "Демонстрационный черновик", "Этот вымышленный пример касается деталей гражданской сельхозтехники.", "С уважением,\nДемонстрационная команда"],
  uk: ["Локальна перевірка аграрних даних", "CSV у карантині", "UTF-8, до 25 рядків, 24 КіБ. Рядки не перевіряються, не зберігаються й не використовуються в чернетках.", "Очистити перегляд", "Рядки в карантині", "Файл відхилено", "Компанія", "Указана адреса", "Указане джерело", "Імітація підписаної чернетки", "Усі одержувачі вигадані. Надсилання повідомлень недоступне.", "Спільний текст", "Версія для компанії", "Тема", "Текст", "Підпис", "Особливий контекст", "Точний одержувач", "Схвалити цей пробний перегляд", "Точний перегляд схвалено локально", "Заповніть тему, текст і підпис.", "Демонстраційна чернетка", "Цей вигаданий приклад стосується деталей цивільної сільгосптехніки.", "З повагою,\nДемонстраційна команда"],
} as const satisfies Record<Locale, readonly string[]>;

const DEMO_BANNER = {
  fr: "Démonstration locale · aucun envoi",
  en: "Local demo · no sending",
  tr: "Yerel demo · gönderim yok",
  ar: "عرض محلي تجريبي · لا إرسال",
  ru: "Локальная демонстрация · без отправки",
  uk: "Локальна демонстрація · без надсилання",
} satisfies Record<Locale, string>;

const control = "min-h-10 rounded-lg border border-paper/30 bg-steel px-3 py-2 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";
const panel = "space-y-3 rounded-xl border border-paper/20 bg-steel p-4";

function ReviewContent({ locale }: { locale: Locale }) {
  const [title, csvTitle, csvHelp, clear, quarantine, rejected, company, address, evidence, draftTitle, demoHelp,
    common, personalized, subject, text, signature, context, recipient, approve, approvedLabel, invalid,
    defaultSubject, defaultText, defaultSignature] = LABELS[locale];
  const [inspection, setInspection] = useState<QuarantineResult | null>(null);
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const [input, setInput] = useState<DemoInput>({
    mode: "common", subject: defaultSubject, message: defaultText, signature: defaultSignature, comments: {},
  });
  const [approvals, setApprovals] = useState<Partial<Record<DemoId, DemoDraft>>>({});

  function edit(patch: Partial<DemoInput>) {
    setInput((prior) => ({ ...prior, ...patch }));
    setApprovals({}); // Revoked on each edit, even if the previous content is later restored.
  }

  async function readFile(file?: File) {
    const ticket = ++generation.current;
    setInspection(null);
    setReading(!!file);
    if (!file) return;
    try {
      const result: QuarantineResult = file.size > AGRICULTURAL_CSV_MAX_BYTES
        ? { state: "rejected", reason: "size" }
        : previewAgriculturalCsv(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
      if (ticket === generation.current) setInspection(result);
    } catch {
      if (ticket === generation.current) setInspection({ state: "rejected", reason: "format" });
    } finally {
      if (ticket === generation.current) setReading(false);
    }
  }

  return <section aria-labelledby="agricultural-review-title" className="space-y-4">
    <h3 id="agricultural-review-title" className="text-xl font-semibold text-paper">{title}</h3>
    <p className="rounded-lg border border-brand-soft/50 px-3 py-2 text-sm font-semibold text-paper">{DEMO_BANNER[locale]}</p>
    <section aria-labelledby="agricultural-quarantine-title" className={panel}>
      <h4 id="agricultural-quarantine-title" className="font-semibold text-paper">{csvTitle}</h4>
      <p className="text-sm text-paper/85">{csvHelp}</p>
      <code dir="ltr" className="block break-words text-xs text-paper/85">organization,email,evidence_url</code>
      <label className="flex flex-col gap-2 text-sm text-paper">
        {csvTitle}
        <input ref={fileInput} className={control} type="file" accept=".csv,text/csv"
          onChange={(event) => { void readFile(event.currentTarget.files?.[0]); }} />
      </label>
      {(inspection || reading) && <button className={control} type="button" onClick={() => {
        if (fileInput.current) fileInput.current.value = "";
        void readFile();
      }}>{clear}</button>}
      {inspection?.state === "rejected" && <p role="alert" className="text-sm text-paper">
        {rejected} ({inspection.reason}{inspection.row ? " · #" + inspection.row : ""})
      </p>}
      {inspection?.state === "quarantined" && <>
        <p role="status" className="text-sm text-paper">{quarantine} : {inspection.rows.length}</p>
        <ul aria-label={quarantine} className="space-y-2">
          {inspection.rows.map((row, i) => <li key={i} className="break-all border-s-2 border-paper/30 ps-3 text-sm text-paper">
            <dl>
              <dt className="font-semibold">{company}</dt><dd><bdi>{row.organization}</bdi></dd>
              <dt className="font-semibold">{address}</dt><dd><bdi>{row.email}</bdi></dd>
              <dt className="font-semibold">{evidence}</dt><dd><bdi>{row.evidenceUrl}</bdi></dd>
            </dl>
          </li>)}
        </ul>
      </>}
    </section>
    <section aria-labelledby="agricultural-draft-demo-title" className={panel}>
      <h4 id="agricultural-draft-demo-title" className="font-semibold text-paper">{draftTitle}</h4>
      <p className="text-sm text-paper/85">{demoHelp}</p>
      <label className="flex flex-col gap-1 text-sm text-paper">{draftTitle}
        <select className={control} value={input.mode} onChange={(event) => {
          const mode = event.currentTarget.value;
          if (mode === "common" || mode === "personalized") edit({ mode });
        }}>
          <option value="common">{common}</option>
          <option value="personalized">{personalized}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm text-paper">{subject}
        <input className={control} type="text" maxLength={DEMO_LIMITS.subject} value={input.subject} onChange={(event) => edit({ subject: event.currentTarget.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-paper">{text}
        <textarea className={control} rows={4} maxLength={DEMO_LIMITS.message} value={input.message} onChange={(event) => edit({ message: event.currentTarget.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-paper">{signature}
        <textarea className={control} rows={2} maxLength={DEMO_LIMITS.signature} value={input.signature} onChange={(event) => edit({ signature: event.currentTarget.value })} />
      </label>
      <ul className="grid gap-3 sm:grid-cols-2">
        {DEMO_FIRMS.map((firm) => {
          const draft = createAgriculturalDemoDraft(input, firm.id);
          const approved = isSameAgriculturalDemoDraft(approvals[firm.id], draft);
          return <li key={firm.id} className="min-w-0 space-y-2 rounded-lg border border-paper/20 p-3 text-sm text-paper">
            <h5 className="font-semibold"><bdi>{firm.name}</bdi></h5>
            {input.mode === "personalized" && <label className="flex flex-col gap-1">{context}
              <textarea aria-label={context + " : " + firm.name} className={control} rows={3} maxLength={DEMO_LIMITS.comment}
                value={input.comments[firm.id] ?? ""} onChange={(event) => edit({
                  comments: { ...input.comments, [firm.id]: event.currentTarget.value },
                })} />
            </label>}
            {draft ? <>
              <p><strong>{recipient} :</strong> <bdi>{draft.to}</bdi></p>
              <p className="break-words"><strong>{subject} :</strong> {draft.subject}</p>
              <p className="whitespace-pre-wrap break-words rounded bg-paper/5 p-2">{draft.body}</p>
              <button type="button" className={control} disabled={approved} aria-label={approve + " : " + draft.to}
                onClick={() => setApprovals((old) => ({ ...old, [draft.id]: draft }))}>{approve}</button>
              {approved && <p role="status">{approvedLabel}</p>}
            </> : <p role="status">{invalid}</p>}
          </li>;
        })}
      </ul>
    </section>
  </section>;
}

export default function AgriculturalReviewPanel() {
  const { locale } = useI18n();
  // Locale change restarts this ephemeral demo with the translated template.
  return <ReviewContent key={locale} locale={locale} />;
}
