import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { AdminShell } from "./AdminDashboard";
import AgriculturalReviewPanel from "./AgriculturalReviewPanel";
import {
  AGRICULTURAL_REVIEW_STATES, AGRICULTURAL_SOURCES,
  readAgriculturalProgress, setAgriculturalProgress,
  type AgriculturalProgress, type AgriculturalReviewState,
} from "./agricultural-prospecting";

const COPY = {
  fr: {
    tenders: "Appels d’offres agricoles", tenderHelp: "Ouvrez la recherche officielle et appliquez les termes ou codes ci-dessous. Les portails ne sont pas préfiltrés. Vérifiez que chaque résultat concerne du matériel agricole civil. Ce module ne lit ni n’enregistre les résultats.",
    intro: "Sources publiques pour la recherche de débouchés en machinisme agricole civil. Consultez chaque annuaire et vérifiez l’usage civil avant de donner suite. Une inscription dans un annuaire n’est pas un prospect qualifié.",
    local: "Le suivi concerne les annuaires, pas leurs membres. Il reste dans ce navigateur, pour ce compte. Aucun contact n’est importé et aucun message n’est envoyé.",
    association: "Annuaire d’une association professionnelle", tradeFair: "Liste publique des exposants",
    open: "Ouvrir la source", filter: "État du suivi", all: "Toutes les sources", status: "Suivi",
    pending: "À consulter", reviewed: "Consultée", followUp: "À revoir", closed: "Classée sans suite",
    empty: "Aucune source dans cet état.", storageError: "Le suivi local est indisponible. La modification n’a pas été enregistrée.",
  },
  en: {
    tenders: "Agricultural tenders", tenderHelp: "Open the official search and apply the terms or codes below. The portals are not prefiltered. Verify that every result concerns civilian agricultural machinery. This module does not read or save results.",
    intro: "Public sources for researching civilian agricultural machinery opportunities. Check each directory and verify civilian use before proceeding. A listing is not a qualified prospect.",
    local: "Tracking applies to directories, not their members. It stays in this browser for this account. No contacts are imported and no messages are sent.",
    association: "Industry association directory", tradeFair: "Public exhibitor list",
    open: "Open source", filter: "Review status", all: "All sources", status: "Tracking",
    pending: "To review", reviewed: "Reviewed", followUp: "Revisit", closed: "Closed without follow-up",
    empty: "No sources in this state.", storageError: "Local tracking is unavailable. The change was not saved.",
  },
  tr: {
    tenders: "Tarım ihaleleri", tenderHelp: "Resmî aramayı açın ve aşağıdaki terimleri veya kodları kullanın. Portallar önceden filtrelenmemiştir. Her sonucun sivil tarım makineleriyle ilgili olduğunu doğrulayın. Bu modül sonuçları okumaz veya kaydetmez.",
    intro: "Sivil tarım makineleri alanındaki fırsatları araştırmak için açık kaynaklar. Her dizini inceleyin ve ilerlemeden önce sivil kullanımı doğrulayın. Bir dizin kaydı, doğrulanmış bir potansiyel müşteri değildir.",
    local: "Takip, üyelere değil dizinlere aittir. Bu hesap için yalnızca bu tarayıcıda tutulur. Kişi bilgileri aktarılmaz ve mesaj gönderilmez.",
    association: "Meslek birliği üye dizini", tradeFair: "Herkese açık katılımcı listesi",
    open: "Kaynağı aç", filter: "İnceleme durumu", all: "Tüm kaynaklar", status: "Takip",
    pending: "İncelenecek", reviewed: "İncelendi", followUp: "Tekrar incelenecek", closed: "Takip kapatıldı",
    empty: "Bu durumda kaynak yok.", storageError: "Yerel takip kullanılamıyor. Değişiklik kaydedilmedi.",
  },
  ar: {
    tenders: "المناقصات الزراعية", tenderHelp: "افتح البحث الرسمي واستخدم الكلمات أو الرموز أدناه. البوابات غير مفلترة مسبقًا. تحقق من أن كل نتيجة تخص معدات زراعية مدنية. لا تعرض هذه الوحدة النتائج ولا تحفظها.",
    intro: "مصادر عامة للبحث عن فرص في مجال الآلات الزراعية المدنية. راجع كل دليل وتحقق من الاستخدام المدني قبل المتابعة. الإدراج في الدليل لا يعني أن الجهة مؤهلة.",
    local: "تتم متابعة الأدلة لا أعضائها. تبقى البيانات في هذا المتصفح لهذا الحساب. لا تُستورد جهات اتصال ولا تُرسل رسائل.",
    association: "دليل جمعية مهنية", tradeFair: "قائمة عارضين عامة",
    open: "فتح المصدر", filter: "حالة المراجعة", all: "جميع المصادر", status: "المتابعة",
    pending: "بانتظار المراجعة", reviewed: "تمت المراجعة", followUp: "إعادة المراجعة", closed: "مغلق دون متابعة",
    empty: "لا توجد مصادر بهذه الحالة.", storageError: "المتابعة المحلية غير متاحة. لم يُحفظ التغيير.",
  },
  ru: {
    tenders: "Сельскохозяйственные тендеры", tenderHelp: "Откройте официальный поиск и используйте термины или коды ниже. Предварительных фильтров нет. Убедитесь, что результаты относятся к гражданской сельхозтехнике. Этот модуль не читает и не сохраняет результаты.",
    intro: "Открытые источники для поиска возможностей в сфере гражданской сельхозтехники. Проверяйте каждый справочник и подтверждайте гражданское применение. Запись в списке не означает, что потенциальный клиент проверен.",
    local: "Отслеживаются справочники, а не их участники. Данные хранятся в этом браузере для этой учётной записи. Контакты не импортируются, сообщения не отправляются.",
    association: "Справочник отраслевой ассоциации", tradeFair: "Открытый список участников выставки",
    open: "Открыть источник", filter: "Статус проверки", all: "Все источники", status: "Отслеживание",
    pending: "К проверке", reviewed: "Проверено", followUp: "Проверить повторно", closed: "Закрыто без дальнейших действий",
    empty: "Нет источников с таким статусом.", storageError: "Локальное отслеживание недоступно. Изменение не сохранено.",
  },
  uk: {
    tenders: "Сільськогосподарські тендери", tenderHelp: "Відкрийте офіційний пошук і використайте наведені терміни або коди. Попередніх фільтрів немає. Переконайтеся, що результати стосуються цивільної сільгосптехніки. Цей модуль не читає і не зберігає результати.",
    intro: "Відкриті джерела для пошуку можливостей у сфері цивільної сільгосптехніки. Перевіряйте кожен довідник і підтверджуйте цивільне застосування. Запис у списку не означає, що потенційного клієнта перевірено.",
    local: "Відстежуються довідники, а не їхні учасники. Дані залишаються в цьому браузері для цього облікового запису. Контакти не імпортуються, повідомлення не надсилаються.",
    association: "Довідник галузевої асоціації", tradeFair: "Відкритий список учасників виставки",
    open: "Відкрити джерело", filter: "Стан перевірки", all: "Усі джерела", status: "Відстеження",
    pending: "Очікує перевірки", reviewed: "Перевірено", followUp: "Перевірити ще раз", closed: "Закрито без подальших дій",
    empty: "Немає джерел із таким станом.", storageError: "Локальне відстеження недоступне. Зміну не збережено.",
  },
} satisfies Record<Locale, Record<string, string>>;

// Manual links only. These broad search portals are never accepted by the status tracker.
const CIVIL_TENDER_SEARCHES = [
  { label: "EKAP", href: "https://ekapv2.kik.gov.tr/ekap/search", hints: "tarım makinesi yedek parça · traktör yedek parça" },
  { label: "TED", href: "https://ted.europa.eu/fr/advanced-search", hints: "CPV 16810000 · CPV 16000000" },
] as const;

function AgriculturalSourceBoard({ accountId }: { accountId: string }) {
  const { locale, t } = useI18n();
  const copy = COPY[locale];
  const [progress, setProgress] = useState<AgriculturalProgress>({});
  const [filter, setFilter] = useState<AgriculturalReviewState | "all">("all");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try { setProgress(readAgriculturalProgress(window.localStorage, accountId)); }
    catch { setFailed(true); }
  }, [accountId]);

  function update(source: string, state: string) {
    try {
      const next = setAgriculturalProgress(window.localStorage, accountId, source, state);
      if (next) { setProgress(next); setFailed(false); }
    } catch { setFailed(true); }
  }

  const shown = AGRICULTURAL_SOURCES.filter(({ id }) => filter === "all" || filter === (progress[id] ?? "pending"));
  const control = "min-h-10 max-w-full rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

  return (
    <section aria-labelledby="agricultural-research-title" className="mx-auto max-w-4xl space-y-5">
      <h2 id="agricultural-research-title" className="text-2xl font-semibold text-paper">{t("adm.agriculturalProspecting")}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-paper/85">{copy.intro}</p>
      <p className="text-sm text-paper/75">{copy.local}</p>
      <label className="flex flex-wrap items-center gap-2 text-sm text-paper">{copy.filter}
        <select className={control} value={filter} onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "all" || AGRICULTURAL_REVIEW_STATES.some((state) => state === value))
            setFilter(value as AgriculturalReviewState | "all");
        }}>
          <option value="all">{copy.all}</option>
          {AGRICULTURAL_REVIEW_STATES.map((state) => <option key={state} value={state}>{copy[state]}</option>)}
        </select>
      </label>
      {failed && <p role="alert" className="text-sm text-paper">{copy.storageError}</p>}
      {!shown.length ? <p role="status" className="text-sm text-paper">{copy.empty}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((source) => (
            <li key={source.id} className="min-w-0 space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
              <div>
                <h3 className="font-semibold text-paper">{source.label}</h3>
                <p className="text-sm text-paper/75">{copy[source.kind]}</p>
              </div>
              <a href={source.href} target="_blank" rel="noopener noreferrer" aria-label={copy.open + " : " + source.label}
                className="inline-flex min-h-10 items-center gap-2 text-sm text-brand-soft underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
                {copy.open}<ExternalLink aria-hidden="true" className="size-4" />
              </a>
              <label className="flex flex-wrap items-center gap-2 text-sm text-paper">
                {copy.status}<select className={control} aria-label={copy.status + " : " + source.label}
                  value={progress[source.id] ?? "pending"} onChange={(event) => update(source.id, event.currentTarget.value)}>
                  {AGRICULTURAL_REVIEW_STATES.map((state) => <option key={state} value={state}>{copy[state]}</option>)}
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="agricultural-tenders-title" className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
        <h3 id="agricultural-tenders-title" className="font-semibold text-paper">{copy.tenders}</h3>
        <p className="text-sm leading-relaxed text-paper/85">{copy.tenderHelp}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CIVIL_TENDER_SEARCHES.map(({ label, href, hints }) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 text-sm text-brand-soft underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
                {label}<ExternalLink aria-hidden="true" className="size-4" />
              </a>
              <p className="text-sm text-paper/75" dir="auto">{hints}</p>
            </li>
          ))}
        </ul>
      </section>
      <AgriculturalReviewPanel />
    </section>
  );
}

export default function AdminAgriculturalProspecting() {
  const { user } = useAuth();
  if (!user || user.role !== "admin") return null;
  return <AdminShell><AgriculturalSourceBoard key={user.id} accountId={user.id} /></AdminShell>;
}
