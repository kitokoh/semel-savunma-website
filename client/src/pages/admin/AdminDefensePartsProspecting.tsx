import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { AdminShell } from "./AdminDashboard";
import {
  DEFENSE_PARTS_HINTS, DEFENSE_PARTS_REVIEW_STATES, DEFENSE_PARTS_SOURCES,
  checkDefenseNsn, readDefensePartsProgress, setDefensePartsProgress,
  type DefensePartsProgress, type DefensePartsReviewState,
} from "./defense-parts-prospecting";

const COPY = {
  fr: {
    title: "Prospection · pièces détachées de défense",
    intro: "Sources publiques officielles pour la recherche de débouchés en pièces détachées de défense, repérées par leur NSN (Stock Number). Consultez chaque source et vérifiez la qualification avant de donner suite. Une inscription dans un annuaire n’est pas un prospect qualifié.",
    local: "Le suivi concerne les sources, pas leurs membres. Il reste dans ce navigateur, pour ce compte. Aucun contact n’est importé et aucun message n’est envoyé.",
    officialDatabase: "Base de données officielle", officialAgency: "Agence officielle",
    open: "Ouvrir la source", filter: "État du suivi", all: "Toutes les sources", status: "Suivi",
    pending: "À consulter", reviewed: "Consultée", followUp: "À revoir", closed: "Classée sans suite",
    empty: "Aucune source dans cet état.", storageError: "Le suivi local est indisponible. La modification n’a pas été enregistrée.",
    nsnTitle: "Qualification NSN", nsnHelp: "Saisissez un NSN pour vérifier son format. Aucun NSN n’est enregistré, aucun contact n’est collecté.",
    nsnLabel: "Numéro de stock (NSN)", nsnCheck: "Vérifier", nsnValid: "Format NSN valide", nsnInvalid: "Format NSN invalide (attendu : NNNN-NN-NNN-NNNN).",
    hints: "Repères de recherche",
  },
  en: {
    title: "Prospecting · defense spare parts",
    intro: "Official public sources for researching defense spare-parts opportunities, identified by their NSN (Stock Number). Check each source and verify qualification before proceeding. A listing is not a qualified prospect.",
    local: "Tracking applies to sources, not their members. It stays in this browser for this account. No contacts are imported and no messages are sent.",
    officialDatabase: "Official database", officialAgency: "Official agency",
    open: "Open source", filter: "Review status", all: "All sources", status: "Tracking",
    pending: "To review", reviewed: "Reviewed", followUp: "Revisit", closed: "Closed without follow-up",
    empty: "No sources in this state.", storageError: "Local tracking is unavailable. The change was not saved.",
    nsnTitle: "NSN qualification", nsnHelp: "Enter an NSN to check its format. No NSN is stored and no contact is collected.",
    nsnLabel: "Stock number (NSN)", nsnCheck: "Check", nsnValid: "Valid NSN format", nsnInvalid: "Invalid NSN format (expected NNNN-NN-NNN-NNNN).",
    hints: "Search hints",
  },
  tr: {
    title: "Fırsat araştırması · savunma yedek parçaları",
    intro: "NSN (Stok Numarası) ile belirlenen savunma yedek parçası fırsatları için resmî açık kaynaklar. Her kaynağı inceleyin ve ilerlemeden önce uygunluğu doğrulayın. Bir dizin kaydı, doğrulanmış bir potansiyel müşteri değildir.",
    local: "Takip, üyelere değil kaynaklara aittir. Bu hesap için yalnızca bu tarayıcıda tutulur. Kişi bilgileri aktarılmaz ve mesaj gönderilmez.",
    officialDatabase: "Resmî veri tabanı", officialAgency: "Resmî kurum",
    open: "Kaynağı aç", filter: "İnceleme durumu", all: "Tüm kaynaklar", status: "Takip",
    pending: "İncelenecek", reviewed: "İncelendi", followUp: "Tekrar incelenecek", closed: "Takip kapatıldı",
    empty: "Bu durumda kaynak yok.", storageError: "Yerel takip kullanılamıyor. Değişiklik kaydedilmedi.",
    nsnTitle: "NSN doğrulaması", nsnHelp: "Biçimini denetlemek için bir NSN girin. Hiçbir NSN kaydedilmez, kişi bilgisi toplanmaz.",
    nsnLabel: "Stok numarası (NSN)", nsnCheck: "Denetle", nsnValid: "Geçerli NSN biçimi", nsnInvalid: "Geçersiz NSN biçimi (beklenen: NNNN-NN-NNN-NNNN).",
    hints: "Arama ipuçları",
  },
  ar: {
    title: "البحث عن الفرص · قطع غيار الدفاع",
    intro: "مصادر عامة رسمية للبحث عن فرص قطع غيار الدفاع المحددة برقم NSN. راجع كل مصدر وتأكد من الأهلية قبل المتابعة. الإدراج في الدليل لا يعني أن الجهة مؤهلة.",
    local: "تتم متابعة المصادر لا أعضائها. تبقى البيانات في هذا المتصفح لهذا الحساب. لا تُستورد جهات اتصال ولا تُرسل رسائل.",
    officialDatabase: "قاعدة بيانات رسمية", officialAgency: "جهة رسمية",
    open: "فتح المصدر", filter: "حالة المراجعة", all: "جميع المصادر", status: "المتابعة",
    pending: "بانتظار المراجعة", reviewed: "تمت المراجعة", followUp: "إعادة المراجعة", closed: "مغلق دون متابعة",
    empty: "لا توجد مصادر بهذه الحالة.", storageError: "المتابعة المحلية غير متاحة. لم يُحفظ التغيير.",
    nsnTitle: "التحقق من NSN", nsnHelp: "أدخل رقم NSN للتحقق من صيغته. لا يُحفظ أي NSN ولا تُجمع أي جهة اتصال.",
    nsnLabel: "رقم المخزون (NSN)", nsnCheck: "تحقق", nsnValid: "صيغة NSN صحيحة", nsnInvalid: "صيغة NSN غير صحيحة (المتوقع: NNNN-NN-NNN-NNNN).",
    hints: "إرشادات البحث",
  },
  ru: {
    title: "Поиск возможностей · запчасти для обороны",
    intro: "Официальные открытые источники для поиска возможностей по запасным частям для обороны, определяемым по NSN. Проверяйте каждый источник и подтверждайте квалификацию. Запись в списке не означает, что потенциальный клиент проверен.",
    local: "Отслеживаются источники, а не их участники. Данные хранятся в этом браузере для этой учётной записи. Контакты не импортируются, сообщения не отправляются.",
    officialDatabase: "Официальная база данных", officialAgency: "Официальное агентство",
    open: "Открыть источник", filter: "Статус проверки", all: "Все источники", status: "Отслеживание",
    pending: "К проверке", reviewed: "Проверено", followUp: "Проверить повторно", closed: "Закрыто без дальнейших действий",
    empty: "Нет источников с таким статусом.", storageError: "Локальное отслеживание недоступно. Изменение не сохранено.",
    nsnTitle: "Проверка NSN", nsnHelp: "Введите NSN для проверки формата. Номер не сохраняется, контакты не собираются.",
    nsnLabel: "Складской номер (NSN)", nsnCheck: "Проверить", nsnValid: "Формат NSN верный", nsnInvalid: "Неверный формат NSN (ожидается NNNN-NN-NNN-NNNN).",
    hints: "Подсказки для поиска",
  },
  uk: {
    title: "Пошук можливостей · запчастини для оборони",
    intro: "Офіційні відкриті джерела для пошуку можливостей із запасних частин для оборони, визначених за NSN. Перевіряйте кожне джерело й підтверджуйте кваліфікацію. Запис у списку не означає, що потенційного клієнта перевірено.",
    local: "Відстежуються джерела, а не їхні учасники. Дані залишаються в цьому браузері для цього облікового запису. Контакти не імпортуються, повідомлення не надсилаються.",
    officialDatabase: "Офіційна база даних", officialAgency: "Офіційна агенція",
    open: "Відкрити джерело", filter: "Стан перевірки", all: "Усі джерела", status: "Відстеження",
    pending: "Очікує перевірки", reviewed: "Перевірено", followUp: "Перевірити ще раз", closed: "Закрито без подальших дій",
    empty: "Немає джерел із таким станом.", storageError: "Локальне відстеження недоступне. Зміну не збережено.",
    nsnTitle: "Перевірка NSN", nsnHelp: "Введіть NSN для перевірки формату. Номер не зберігається, контакти не збираються.",
    nsnLabel: "Складський номер (NSN)", nsnCheck: "Перевірити", nsnValid: "Формат NSN правильний", nsnInvalid: "Неправильний формат NSN (очікується NNNN-NN-NNN-NNNN).",
    hints: "Підказки для пошуку",
  },
} satisfies Record<Locale, Record<string, string>>;

function DefensePartsSourceBoard({ accountId }: { accountId: string }) {
  const { locale } = useI18n();
  const copy = COPY[locale];
  const [progress, setProgress] = useState<DefensePartsProgress>({});
  const [filter, setFilter] = useState<DefensePartsReviewState | "all">("all");
  const [failed, setFailed] = useState(false);
  const [nsn, setNsn] = useState("");
  const [checked, setChecked] = useState<"valid" | "invalid" | null>(null);

  useEffect(() => {
    try { setProgress(readDefensePartsProgress(window.localStorage, accountId)); }
    catch { setFailed(true); }
  }, [accountId]);

  function update(source: string, state: string) {
    try {
      const next = setDefensePartsProgress(window.localStorage, accountId, source, state);
      if (next) { setProgress(next); setFailed(false); }
    } catch { setFailed(true); }
  }

  const shown = DEFENSE_PARTS_SOURCES.filter(({ id }) => filter === "all" || filter === (progress[id] ?? "pending"));
  const control = "min-h-10 max-w-full rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

  return (
    <section aria-labelledby="defense-parts-research-title" className="mx-auto max-w-4xl space-y-5">
      <h2 id="defense-parts-research-title" className="text-2xl font-semibold text-paper">{copy.title}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-paper/85">{copy.intro}</p>
      <p className="text-sm text-paper/75">{copy.local}</p>
      <label className="flex flex-wrap items-center gap-2 text-sm text-paper">{copy.filter}
        <select className={control} value={filter} onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "all" || DEFENSE_PARTS_REVIEW_STATES.some((state) => state === value))
            setFilter(value as DefensePartsReviewState | "all");
        }}>
          <option value="all">{copy.all}</option>
          {DEFENSE_PARTS_REVIEW_STATES.map((state) => <option key={state} value={state}>{copy[state]}</option>)}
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
                  {DEFENSE_PARTS_REVIEW_STATES.map((state) => <option key={state} value={state}>{copy[state]}</option>)}
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="defense-parts-nsn-title" className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
        <h3 id="defense-parts-nsn-title" className="font-semibold text-paper">{copy.nsnTitle}</h3>
        <p className="text-sm leading-relaxed text-paper/85">{copy.nsnHelp}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-paper">{copy.nsnLabel}
            <input type="text" inputMode="numeric" dir="ltr" value={nsn} onChange={(event) => { setNsn(event.currentTarget.value); setChecked(null); }}
              className="input mt-1 w-64 max-w-full border-paper/20 bg-ink text-paper" />
          </label>
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => setChecked(checkDefenseNsn(nsn).state)}>{copy.nsnCheck}</button>
        </div>
        {checked && <p role="status" className="text-sm font-semibold text-paper">{checked === "valid" ? copy.nsnValid : copy.nsnInvalid}</p>}
        <p className="text-sm text-paper/75" dir="ltr">{copy.hints} : {DEFENSE_PARTS_HINTS}</p>
      </section>
    </section>
  );
}

export default function AdminDefensePartsProspecting() {
  const { user } = useAuth();
  return <AdminShell><DefensePartsSourceBoard accountId={user?.id ?? "anonymous"} /></AdminShell>;
}
