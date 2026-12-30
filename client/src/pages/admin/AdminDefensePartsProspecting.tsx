import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { AdminShell } from "./AdminDashboard";
import {
  DEFENSE_PARTS_HINTS, DEFENSE_PARTS_REVIEW_STATES, DEFENSE_PARTS_SOURCES,
  checkDefenseNsn, defensePartsAccountKey, defensePartsDateLabel, defensePartsDecisionLabel,
  defensePartsSourceLabel, defensePartsStateLabel,
  readDefensePartsProgress, setDefensePartsProgress,
  readDefenseDecisions, appendDefenseDecision,
  type DefensePartsProgress, type DefensePartsReviewState, type DefenseDecisionEntry,
} from "./defense-parts-prospecting";

const COPY = {
  fr: {
    title: "Prospection · pièces détachées de défense",
    intro: "Sources publiques officielles pour la recherche de débouchés en pièces détachées de défense, repérées par leur NSN (Stock Number). Consultez chaque source et vérifiez la qualification avant de donner suite. Une inscription dans un annuaire n’est pas un prospect qualifié.",
    local: "Le suivi concerne les sources, pas leurs membres. Il reste dans ce navigateur, pour ce compte. Aucun contact n’est importé et aucun message n’est envoyé.",
    officialDatabase: "Base de données officielle", officialAgency: "Agence officielle",
    open: "Ouvrir la source", filter: "État du suivi", all: "Toutes les sources", status: "Suivi",
    empty: "Aucune source dans cet état.", storageError: "Le suivi local est indisponible. La modification n’a pas été enregistrée.",
    nsnTitle: "Qualification NSN", nsnHelp: "Saisissez un NSN pour vérifier son format. Aucun NSN n’est enregistré, aucun contact n’est collecté.",
    nsnLabel: "Numéro de stock (NSN)", nsnCheck: "Vérifier", nsnValid: "Format NSN valide", nsnInvalid: "Format NSN invalide (attendu : NNNN-NN-NNN-NNNN).",
    hints: "Repères de recherche",
    dashboard: "Tableau de bord",
    dashSources: "sources suivies", dashReviewed: "sources consultées", dashPending: "à consulter", dashDecisions: "décisions humaines",
    decisionTitle: "Décision humaine sur une référence",
    decisionHelp: "Choisissez une source et saisissez un NSN, puis validez, rejetez ou mettez en attente. La décision reste dans ce navigateur et ne modifie ni le catalogue ni les fiches produits.",
    decisionSource: "Source", decisionValidate: "Valider", decisionReject: "Rejeter", decisionHold: "Mettre en attente",
    decisionSaved: "Décision enregistrée.", decisionInvalid: "Saisissez un NSN valide avant de décider.",
    decisionHistory: "Historique des décisions", decisionEmpty: "Aucune décision enregistrée pour le moment.",
    decisionNote: "Une validation humaine ne publie rien automatiquement : toute publication produit reste confirmée par un humain.",
  },
  en: {
    title: "Prospecting · defense spare parts",
    intro: "Official public sources for researching defense spare-parts opportunities, identified by their NSN (Stock Number). Check each source and verify qualification before proceeding. A listing is not a qualified prospect.",
    local: "Tracking applies to sources, not their members. It stays in this browser for this account. No contacts are imported and no messages are sent.",
    officialDatabase: "Official database", officialAgency: "Official agency",
    open: "Open source", filter: "Review status", all: "All sources", status: "Tracking",
    empty: "No sources in this state.", storageError: "Local tracking is unavailable. The change was not saved.",
    nsnTitle: "NSN qualification", nsnHelp: "Enter an NSN to check its format. No NSN is stored and no contact is collected.",
    nsnLabel: "Stock number (NSN)", nsnCheck: "Check", nsnValid: "Valid NSN format", nsnInvalid: "Invalid NSN format (expected NNNN-NN-NNN-NNNN).",
    hints: "Search hints",
    dashboard: "Dashboard",
    dashSources: "sources tracked", dashReviewed: "sources reviewed", dashPending: "to review", dashDecisions: "human decisions",
    decisionTitle: "Human decision on a reference",
    decisionHelp: "Pick a source and enter an NSN, then validate, reject or put it on hold. The decision stays in this browser and changes neither the catalogue nor product records.",
    decisionSource: "Source", decisionValidate: "Validate", decisionReject: "Reject", decisionHold: "Put on hold",
    decisionSaved: "Decision saved.", decisionInvalid: "Enter a valid NSN before deciding.",
    decisionHistory: "Decision history", decisionEmpty: "No decision recorded yet.",
    decisionNote: "A human validation publishes nothing automatically: any product publication is still confirmed by a human.",
  },
  tr: {
    title: "Fırsat araştırması · savunma yedek parçaları",
    intro: "NSN (Stok Numarası) ile belirlenen savunma yedek parçası fırsatları için resmî açık kaynaklar. Her kaynağı inceleyin ve ilerlemeden önce uygunluğu doğrulayın. Bir dizin kaydı, doğrulanmış bir potansiyel müşteri değildir.",
    local: "Takip, üyelere değil kaynaklara aittir. Bu hesap için yalnızca bu tarayıcıda tutulur. Kişi bilgileri aktarılmaz ve mesaj gönderilmez.",
    officialDatabase: "Resmî veri tabanı", officialAgency: "Resmî kurum",
    open: "Kaynağı aç", filter: "İnceleme durumu", all: "Tüm kaynaklar", status: "Takip",
    empty: "Bu durumda kaynak yok.", storageError: "Yerel takip kullanılamıyor. Değişiklik kaydedilmedi.",
    nsnTitle: "NSN doğrulaması", nsnHelp: "Biçimini denetlemek için bir NSN girin. Hiçbir NSN kaydedilmez, kişi bilgisi toplanmaz.",
    nsnLabel: "Stok numarası (NSN)", nsnCheck: "Denetle", nsnValid: "Geçerli NSN biçimi", nsnInvalid: "Geçersiz NSN biçimi (beklenen: NNNN-NN-NNN-NNNN).",
    hints: "Arama ipuçları",
    dashboard: "Gösterge paneli",
    dashSources: "izlenen kaynak", dashReviewed: "incelenen kaynak", dashPending: "incelenecek", dashDecisions: "insan kararı",
    decisionTitle: "Bir referans için insan kararı",
    decisionHelp: "Bir kaynak seçin ve NSN girin, ardından onaylayın, reddedin veya beklemeye alın. Karar bu tarayıcıda kalır; kataloğu ve ürün kayıtlarını değiştirmez.",
    decisionSource: "Kaynak", decisionValidate: "Onayla", decisionReject: "Reddet", decisionHold: "Beklemeye al",
    decisionSaved: "Karar kaydedildi.", decisionInvalid: "Karar vermeden önce geçerli bir NSN girin.",
    decisionHistory: "Karar geçmişi", decisionEmpty: "Henüz kayıtlı karar yok.",
    decisionNote: "İnsan onayı hiçbir şeyi otomatik yayımlamaz: her ürün yayını yine bir insan tarafından onaylanır.",
  },
  ar: {
    title: "البحث عن الفرص · قطع غيار الدفاع",
    intro: "مصادر عامة رسمية للبحث عن فرص قطع غيار الدفاع المحددة برقم NSN. راجع كل مصدر وتأكد من الأهلية قبل المتابعة. الإدراج في الدليل لا يعني أن الجهة مؤهلة.",
    local: "تتم متابعة المصادر لا أعضائها. تبقى البيانات في هذا المتصفح لهذا الحساب. لا تُستورد جهات اتصال ولا تُرسل رسائل.",
    officialDatabase: "قاعدة بيانات رسمية", officialAgency: "جهة رسمية",
    open: "فتح المصدر", filter: "حالة المراجعة", all: "جميع المصادر", status: "المتابعة",
    empty: "لا توجد مصادر بهذه الحالة.", storageError: "المتابعة المحلية غير متاحة. لم يُحفظ التغيير.",
    nsnTitle: "التحقق من NSN", nsnHelp: "أدخل رقم NSN للتحقق من صيغته. لا يُحفظ أي NSN ولا تُجمع أي جهة اتصال.",
    nsnLabel: "رقم المخزون (NSN)", nsnCheck: "تحقق", nsnValid: "صيغة NSN صحيحة", nsnInvalid: "صيغة NSN غير صحيحة (المتوقع: NNNN-NN-NNN-NNNN).",
    hints: "إرشادات البحث",
    dashboard: "لوحة المعلومات",
    dashSources: "مصادر متابَعة", dashReviewed: "مصادر تمت مراجعتها", dashPending: "بانتظار المراجعة", dashDecisions: "قرارات بشرية",
    decisionTitle: "قرار بشري على مرجع",
    decisionHelp: "اختر مصدرًا وأدخل رقم NSN ثم وافق أو ارفض أو ضع في الانتظار. يبقى القرار في هذا المتصفح ولا يغيّر الكتالوج أو بطاقات المنتجات.",
    decisionSource: "المصدر", decisionValidate: "موافقة", decisionReject: "رفض", decisionHold: "وضع في الانتظار",
    decisionSaved: "تم حفظ القرار.", decisionInvalid: "أدخل رقم NSN صالحًا قبل اتخاذ القرار.",
    decisionHistory: "سجل القرارات", decisionEmpty: "لا توجد قرارات مسجلة بعد.",
    decisionNote: "الموافقة البشرية لا تنشر شيئًا تلقائيًا: كل نشر لمنتج يبقى مؤكدًا من إنسان.",
  },
  ru: {
    title: "Поиск возможностей · запчасти для обороны",
    intro: "Официальные открытые источники для поиска возможностей по запасным частям для обороны, определяемым по NSN. Проверяйте каждый источник и подтверждайте квалификацию. Запись в списке не означает, что потенциальный клиент проверен.",
    local: "Отслеживаются источники, а не их участники. Данные хранятся в этом браузере для этой учётной записи. Контакты не импортируются, сообщения не отправляются.",
    officialDatabase: "Официальная база данных", officialAgency: "Официальное агентство",
    open: "Открыть источник", filter: "Статус проверки", all: "Все источники", status: "Отслеживание",
    empty: "Нет источников с таким статусом.", storageError: "Локальное отслеживание недоступно. Изменение не сохранено.",
    nsnTitle: "Проверка NSN", nsnHelp: "Введите NSN для проверки формата. Номер не сохраняется, контакты не собираются.",
    nsnLabel: "Складской номер (NSN)", nsnCheck: "Проверить", nsnValid: "Формат NSN верный", nsnInvalid: "Неверный формат NSN (ожидается NNNN-NN-NNN-NNNN).",
    hints: "Подсказки для поиска",
    dashboard: "Панель",
    dashSources: "отслеживаемых источников", dashReviewed: "проверенных источников", dashPending: "к проверке", dashDecisions: "решений человека",
    decisionTitle: "Решение человека по позиции",
    decisionHelp: "Выберите источник и введите NSN, затем утвердите, отклоните или отложите. Решение остаётся в этом браузере и не меняет каталог или карточки товаров.",
    decisionSource: "Источник", decisionValidate: "Утвердить", decisionReject: "Отклонить", decisionHold: "Отложить",
    decisionSaved: "Решение сохранено.", decisionInvalid: "Введите корректный NSN перед решением.",
    decisionHistory: "История решений", decisionEmpty: "Решений пока нет.",
    decisionNote: "Решение человека ничего не публикует автоматически: любая публикация товара подтверждается человеком.",
  },
  uk: {
    title: "Пошук можливостей · запчастини для оборони",
    intro: "Офіційні відкриті джерела для пошуку можливостей із запасних частин для оборони, визначених за NSN. Перевіряйте кожне джерело й підтверджуйте кваліфікацію. Запис у списку не означає, що потенційного клієнта перевірено.",
    local: "Відстежуються джерела, а не їхні учасники. Дані залишаються в цьому браузері для цього облікового запису. Контакти не імпортуються, повідомлення не надсилаються.",
    officialDatabase: "Офіційна база даних", officialAgency: "Офіційна агенція",
    open: "Відкрити джерело", filter: "Стан перевірки", all: "Усі джерела", status: "Відстеження",
    empty: "Немає джерел із таким станом.", storageError: "Локальне відстеження недоступне. Зміну не збережено.",
    nsnTitle: "Перевірка NSN", nsnHelp: "Введіть NSN для перевірки формату. Номер не зберігається, контакти не збираються.",
    nsnLabel: "Складський номер (NSN)", nsnCheck: "Перевірити", nsnValid: "Формат NSN правильний", nsnInvalid: "Неправильний формат NSN (очікується NNNN-NN-NNN-NNNN).",
    hints: "Підказки для пошуку",
    dashboard: "Панель",
    dashSources: "відстежуваних джерел", dashReviewed: "перевірених джерел", dashPending: "до перевірки", dashDecisions: "рішень людини",
    decisionTitle: "Рішення людини щодо позиції",
    decisionHelp: "Виберіть джерело та введіть NSN, потім затвердіть, відхиліть або відкладіть. Рішення залишається в цьому браузері й не змінює каталог чи картки товарів.",
    decisionSource: "Джерело", decisionValidate: "Затвердити", decisionReject: "Відхилити", decisionHold: "Відкласти",
    decisionSaved: "Рішення збережено.", decisionInvalid: "Введіть коректний NSN перед рішенням.",
    decisionHistory: "Історія рішень", decisionEmpty: "Рішень ще немає.",
    decisionNote: "Рішення людини нічого не публікує автоматично: будь-яка публікація товару підтверджується людиною.",
  },
} satisfies Record<Locale, Record<string, string>>;

export function DefensePartsSourceBoard({ accountId }: { accountId: string | null }) {
  const { locale } = useI18n();
  const copy = COPY[locale];
  const [progress, setProgress] = useState<DefensePartsProgress>({});
  const [filter, setFilter] = useState<DefensePartsReviewState | "all">("all");
  const [failed, setFailed] = useState(false);
  const [nsn, setNsn] = useState("");
  const [checked, setChecked] = useState<"valid" | "invalid" | null>(null);
  const [decisions, setDecisions] = useState<DefenseDecisionEntry[]>([]);
  const [decisionSource, setDecisionSource] = useState<string>(DEFENSE_PARTS_SOURCES[0].id);
  const [decisionNsn, setDecisionNsn] = useState("");
  const [decisionMessage, setDecisionMessage] = useState<"saved" | "invalid" | null>(null);
  const accountKey = defensePartsAccountKey(accountId);

  useEffect(() => {
    // Tout est relu pour le compte courant : aucune valeur du compte
    // précédent ne reste à l’écran après une déconnexion ou un changement.
    setFailed(false);
    setFilter("all");
    setNsn("");
    setChecked(null);
    setDecisionNsn("");
    setDecisionMessage(null);
    setDecisionSource(DEFENSE_PARTS_SOURCES[0].id);
    try {
      setProgress(readDefensePartsProgress(window.localStorage, accountKey));
      setDecisions(readDefenseDecisions(window.localStorage, accountKey));
    }
    catch {
      setProgress({});
      setDecisions([]);
      setFailed(true);
    }
  }, [accountId]);

  function decide(decision: string) {
    try {
      const next = appendDefenseDecision(window.localStorage, accountKey, { nsn: decisionNsn, sourceId: decisionSource, decision });
      if (!next) { setDecisionMessage("invalid"); return; }
      setDecisions(next);
      setDecisionMessage("saved");
      setFailed(false);
    } catch { setFailed(true); }
  }

  function update(source: string, state: string) {
    try {
      const next = setDefensePartsProgress(window.localStorage, accountKey, source, state);
      if (next) { setProgress(next); setFailed(false); }
    } catch { setFailed(true); }
  }

  // « Toutes » montre toujours les sources ; un état vide ne peut venir que
  // d’un filtre précis (ou d’une liste vide).
  const shown = DEFENSE_PARTS_SOURCES.filter(({ id }) => filter === "all" || filter === (progress[id] ?? "pending"));
  const reviewedCount = DEFENSE_PARTS_SOURCES.filter(({ id }) => Boolean(progress[id])).length;
  const pendingCount = DEFENSE_PARTS_SOURCES.length - reviewedCount;
  const control = "min-h-10 max-w-full rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

  return (
    <section aria-labelledby="defense-parts-research-title" className="mx-auto max-w-4xl space-y-5">
      <h2 id="defense-parts-research-title" className="min-w-0 break-words text-2xl font-semibold text-paper">{copy.title}</h2>
      <p className="max-w-3xl text-sm leading-relaxed text-paper/85">{copy.intro}</p>
      <p className="text-sm text-paper/75">{copy.local}</p>
      <section aria-labelledby="defense-parts-dashboard-title" className="space-y-2 rounded-xl border border-paper/20 bg-steel p-4">
        <h3 id="defense-parts-dashboard-title" className="font-semibold text-paper">{copy.dashboard}</h3>
        <dl className="grid grid-cols-2 gap-3 text-sm text-paper sm:grid-cols-4">
          <div><dt className="text-paper/70">{copy.dashSources}</dt><dd className="text-lg font-semibold">{DEFENSE_PARTS_SOURCES.length}</dd></div>
          <div><dt className="text-paper/70">{copy.dashReviewed}</dt><dd className="text-lg font-semibold">{reviewedCount}</dd></div>
          <div><dt className="text-paper/70">{copy.dashPending}</dt><dd className="text-lg font-semibold">{pendingCount}</dd></div>
          <div><dt className="text-paper/70">{copy.dashDecisions}</dt><dd className="text-lg font-semibold">{decisions.length}</dd></div>
        </dl>
      </section>
      <label className="flex flex-wrap items-center gap-2 text-sm text-paper">{copy.filter}
        <select className={control} value={filter} onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "all" || DEFENSE_PARTS_REVIEW_STATES.some((state) => state === value))
            setFilter(value as DefensePartsReviewState | "all");
        }}>
          <option value="all">{copy.all}</option>
          {DEFENSE_PARTS_REVIEW_STATES.map((state) => <option key={state} value={state}>{defensePartsStateLabel(state, locale)}</option>)}
        </select>
      </label>
      {failed && <p role="alert" className="text-sm text-paper">{copy.storageError}</p>}
      {shown.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((source) => (
            <li key={source.id} className="min-w-0 space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
              <div>
                <h3 className="min-w-0 break-words font-semibold text-paper">{defensePartsSourceLabel(source.id, locale)}</h3>
                <p className="text-sm text-paper/75">{copy[source.kind]}</p>
              </div>
              <a href={source.href} target="_blank" rel="noopener noreferrer" aria-label={copy.open + " : " + defensePartsSourceLabel(source.id, locale)}
                className="inline-flex min-h-10 max-w-full items-center gap-2 break-words text-sm text-brand-soft underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
                {copy.open}<ExternalLink aria-hidden="true" className="size-4" />
              </a>
              <label className="flex flex-wrap items-center gap-2 text-sm text-paper">
                {copy.status}<select className={control} aria-label={copy.status + " : " + defensePartsSourceLabel(source.id, locale)}
                  value={progress[source.id] ?? "pending"} onChange={(event) => update(source.id, event.currentTarget.value)}>
                  {DEFENSE_PARTS_REVIEW_STATES.map((state) => <option key={state} value={state}>{defensePartsStateLabel(state, locale)}</option>)}
                </select>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="text-sm text-paper">{copy.empty}</p>
      )}
      <section aria-labelledby="defense-parts-nsn-title" className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
        <h3 id="defense-parts-nsn-title" className="font-semibold text-paper">{copy.nsnTitle}</h3>
        <p className="text-sm leading-relaxed text-paper/85">{copy.nsnHelp}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-paper">{copy.nsnLabel}
            <input type="text" inputMode="numeric" dir="ltr" value={nsn}
              aria-invalid={checked === "invalid" || undefined}
              aria-describedby={checked ? "defense-parts-nsn-feedback" : undefined}
              onChange={(event) => { setNsn(event.currentTarget.value); setChecked(null); }}
              className="input mt-1 w-64 max-w-full border-paper/20 bg-ink text-paper" />
          </label>
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => setChecked(checkDefenseNsn(nsn).state)}>{copy.nsnCheck}</button>
        </div>
        {checked && (
          <p id="defense-parts-nsn-feedback" role="status" className="text-sm font-semibold text-paper">
            {checked === "valid" ? copy.nsnValid : copy.nsnInvalid}
          </p>
        )}
        <p className="break-words text-sm text-paper/75" dir="auto">{copy.hints} : <bdi dir="ltr">{DEFENSE_PARTS_HINTS}</bdi></p>
      </section>
      <section aria-labelledby="defense-parts-decision-title" className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
        <h3 id="defense-parts-decision-title" className="font-semibold text-paper">{copy.decisionTitle}</h3>
        <p className="text-sm leading-relaxed text-paper/85">{copy.decisionHelp}</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-paper">{copy.decisionSource}
            <select className={control} value={decisionSource} onChange={(event) => setDecisionSource(event.currentTarget.value)}>
              {DEFENSE_PARTS_SOURCES.map((source) => <option key={source.id} value={source.id}>{defensePartsSourceLabel(source.id, locale)}</option>)}
            </select>
          </label>
          <label className="text-sm text-paper">{copy.nsnLabel}
            <input type="text" inputMode="numeric" dir="ltr" value={decisionNsn}
              aria-invalid={decisionMessage === "invalid" || undefined}
              aria-describedby={decisionMessage === "invalid" ? "defense-parts-decision-feedback" : undefined}
              onChange={(event) => { setDecisionNsn(event.currentTarget.value); setDecisionMessage(null); }}
              className="input mt-1 w-64 max-w-full border-paper/20 bg-ink text-paper" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => decide("validated")}>{copy.decisionValidate}</button>
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => decide("rejected")}>{copy.decisionReject}</button>
          <button type="button" className="btn btn--ghost btn--sm text-paper" onClick={() => decide("on_hold")}>{copy.decisionHold}</button>
        </div>
        {decisionMessage === "saved" && <p role="status" className="text-sm font-semibold text-paper">{copy.decisionSaved}</p>}
        {decisionMessage === "invalid" && (
          <p id="defense-parts-decision-feedback" role="alert" className="text-sm font-semibold text-paper">{copy.decisionInvalid}</p>
        )}
        <p className="text-xs text-paper/70">{copy.decisionNote}</p>
        <h4 className="text-sm font-semibold text-paper">{copy.decisionHistory}</h4>
        {!decisions.length ? <p role="status" className="text-sm text-paper/75">{copy.decisionEmpty}</p> : (
          <ul className="space-y-1 text-sm text-paper/85">
            {decisions.slice(0, 20).map((entry, index) => (
              <li key={entry.at + "-" + index} className="flex flex-wrap gap-2 border-t border-paper/10 py-1">
                <span dir="ltr" className="font-medium">{entry.nsn}</span>
                <span className="text-paper/60">{defensePartsSourceLabel(entry.sourceId, locale)}</span>
                <span className="rounded-full border border-paper/20 px-2 py-0.5 text-xs">{defensePartsDecisionLabel(entry.decision, locale)}</span>
                <time className="text-xs text-paper/50" dateTime={entry.at}>{defensePartsDateLabel(entry.at, locale)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export default function AdminDefensePartsProspecting() {
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  return <AdminShell><DefensePartsSourceBoard key={accountId ?? "signed-out"} accountId={accountId} /></AdminShell>;
}
