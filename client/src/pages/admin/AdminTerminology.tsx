import { useId, useRef, useState } from "react";
import { BookOpen, ChevronDown, Languages, PencilLine, Search } from "lucide-react";
import { DICTIONARIES, LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import AdminInterfaceLabelsEditor, { TERMINOLOGY_EDITOR_ID } from "./AdminInterfaceLabelsEditor";
import { labelEditorCopy } from "./admin-interface-label-editor-copy";
import { interfaceCoverage, searchInterfaceLabels, type TerminologyFilter } from "./admin-terminology-coverage";
import { explorationCopy } from "./admin-terminology-labels";

const copy = {
  fr: {
    heading: "Terminologie de l’interface et couverture des langues",
    roles: "Tous les administrateurs peuvent consulter. Seul le super-administrateur peut modifier les cinq libellés autorisés.",
    purpose: "À quoi sert le lexique ?",
    description: "Le lexique harmonise les termes entre les langues à partir de traductions validées. Un terme inconnu reste dans sa langue d’origine. Il ne s’agit pas d’un contrôle qualité des produits.",
    languages: "Langues de l’interface",
    scope: "Ce contrôle en lecture seule porte sur les textes par défaut de l’interface. Il ne mesure pas les traductions des fiches ni les textes personnalisés enregistrés.",
    present: "textes présents", missing: "Clés manquantes", all: "Aucune clé manquante",
  },
  en: {
    heading: "Interface terminology and language coverage",
    roles: "All administrators can read this page. Only the super-admin can change the five allowed labels.",
    purpose: "What is the glossary for?",
    description: "The glossary keeps wording consistent across languages using approved translations. Unknown terms stay in their original language. This is not a product quality inspection.",
    languages: "Interface languages",
    scope: "This read-only check covers the default interface text, not product translations or saved custom text.",
    present: "available strings", missing: "Missing keys", all: "No missing keys",
  },
  tr: {
    heading: "Arayüz terminolojisi ve dil kapsamı",
    roles: "Tüm yöneticiler sayfayı görüntüleyebilir. İzin verilen beş etiketi yalnızca süper yönetici değiştirebilir.",
    purpose: "Terim sözlüğü ne işe yarar?",
    description: "Terim sözlüğü, onaylı çevirilerle diller arasında tutarlılık sağlar. Bilinmeyen terimler özgün dilinde kalır. Bu, ürün kalite denetimi değildir.",
    languages: "Arayüz dilleri",
    scope: "Bu salt okunur kontrol varsayılan arayüz metinlerini kapsar; ürün çevirilerini veya kaydedilmiş özel metinleri ölçmez.",
    present: "mevcut metin", missing: "Eksik anahtarlar", all: "Eksik anahtar yok",
  },
  ar: {
    heading: "مصطلحات الواجهة وتغطية اللغات",
    roles: "يستطيع جميع المشرفين الاطلاع على هذه الصفحة. لا يعدّل التسميات الخمس المسموح بها إلا المشرف الأعلى.",
    purpose: "ما وظيفة المسرد؟",
    description: "يوحّد المسرد المصطلحات بين اللغات باستخدام ترجمات معتمدة. تبقى المصطلحات غير المعروفة بلغتها الأصلية. هذا ليس فحصًا لجودة المنتجات.",
    languages: "لغات الواجهة",
    scope: "يتحقق هذا الفحص للقراءة فقط من نصوص الواجهة الافتراضية، لا من ترجمات المنتجات أو النصوص المخصّصة المحفوظة.",
    present: "نص متاح", missing: "المفاتيح المفقودة", all: "لا مفاتيح مفقودة",
  },
  ru: {
    heading: "Терминология интерфейса и языковой охват",
    roles: "Страница доступна для чтения всем администраторам. Менять пять разрешённых подписей может только суперадминистратор.",
    purpose: "Для чего нужен глоссарий?",
    description: "Глоссарий согласует термины на разных языках на основе утверждённых переводов. Незнакомые термины остаются на исходном языке. Это не проверка качества продукции.",
    languages: "Языки интерфейса",
    scope: "Проверяются только стандартные тексты интерфейса, а не переводы карточек или сохранённые пользовательские тексты. Режим только для чтения.",
    present: "доступных строк", missing: "Отсутствующие ключи", all: "Все ключи на месте",
  },
  uk: {
    heading: "Термінологія інтерфейсу та мовне покриття",
    roles: "Сторінка доступна для читання всім адміністраторам. Змінювати п’ять дозволених підписів може лише суперадміністратор.",
    purpose: "Для чого потрібен глосарій?",
    description: "Глосарій узгоджує терміни різними мовами за затвердженими перекладами. Невідомі терміни залишаються мовою оригіналу. Це не перевірка якості продукції.",
    languages: "Мови інтерфейсу",
    scope: "Перевіряються лише стандартні тексти інтерфейсу, а не переклади карток чи збережені власні тексти. Режим лише для читання.",
    present: "наявних рядків", missing: "Відсутні ключі", all: "Усі ключі на місці",
  },
} as const;

const coverage = Object.fromEntries(LOCALES.map(locale =>
  [locale, interfaceCoverage(DICTIONARIES.tr, DICTIONARIES[locale])],
));
const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300";
const pageSize = 12;
const glossaryId = "admin-terminology-glossary";

export function LanguageDetails({ language, interfaceLocale }: { language: Locale; interfaceLocale: Locale }) {
  const labels = explorationCopy[interfaceLocale];
  const selected = LOCALE_META[language];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TerminologyFilter>("all");
  const [page, setPage] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const rows = searchInterfaceLabels(DICTIONARIES.tr, DICTIONARIES[language], query, filter);
  const count = rows.length;
  const start = page * pageSize;
  const end = Math.min(start + pageSize, count);
  const number = (n: number) => n.toLocaleString(interfaceLocale);
  return <div className="rounded-xl border border-sky-400/25 bg-ink p-3 sm:p-5">
    <div className="mb-4">
      <h3 id={headingId} className="flex items-start gap-2 text-base font-semibold sm:text-lg">
        <Search size={18} className="mt-0.5 shrink-0 text-sky-200" aria-hidden="true" />
        <span>{labels.title} · <bdi lang={selected.htmlLang}>{selected.label}</bdi></span>
      </h3>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-paper/75">{labels.scope}</p>
    </div>
    <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,14rem)]">
      <label className="block min-w-0 text-sm font-medium">
        {labels.search}
        <input ref={input} type="search" maxLength={160} dir="auto" value={query}
          onChange={event => { setQuery(event.target.value); setPage(0); }}
          className={`mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-paper/25 bg-steel px-3 text-paper ${focus}`} />
      </label>
      <label className="block min-w-0 text-sm font-medium">
        {labels.filter}
        <select value={filter} onChange={event => { setFilter(event.target.value as TerminologyFilter); setPage(0); }}
          className={`mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-paper/25 bg-steel px-3 text-paper ${focus}`}>
          <option value="all">{labels.all}</option>
          <option value="present">{labels.present}</option>
          <option value="missing">{labels.missing}</option>
        </select>
      </label>
    </div>
    <div className="my-3 flex min-h-10 flex-wrap items-center justify-between gap-2 text-sm">
      <p role="status" className="text-paper/80"><bdi>{number(count)}</bdi> {labels.results}{count > pageSize && <> · <bdi>{number(start + 1)}–{number(end)}</bdi></>}</p>
      {query && <button type="button" onClick={() => { setQuery(""); setPage(0); input.current?.focus(); }}
        className={`min-h-10 rounded-lg px-2 text-sky-200 underline underline-offset-4 ${focus}`}>{labels.clear}</button>}
    </div>
    {count === 0
      ? <p className="rounded-lg border border-paper/15 px-3 py-4 text-sm text-paper/75">{labels.empty}</p>
      : <ul aria-labelledby={headingId} className="divide-y divide-paper/15 rounded-lg border border-paper/15">
        {rows.slice(start, end).map(row => <li key={row.key} className="px-3 py-3 sm:px-4">
          <dl className="grid min-w-0 gap-x-4 gap-y-2 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-paper/70">{labels.key}</dt>
              <dd className="mt-0.5"><code dir="ltr" className="inline-block max-w-full break-all text-xs text-sky-200">{row.key}</code></dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-paper/70">{labels.source}</dt>
              <dd lang="tr" dir="ltr" className="mt-0.5 whitespace-pre-wrap break-words text-start text-sm">{row.source}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold text-paper/70">{labels.target}</dt>
              {row.translation
                ? <dd lang={selected.htmlLang} dir={selected.dir} className="mt-0.5 whitespace-pre-wrap break-words text-start text-sm">{row.translation}</dd>
                : <dd className="mt-0.5 text-sm font-medium text-amber-200">{labels.unavailable}</dd>}
            </div>
          </dl>
        </li>)}
      </ul>}
    {count > pageSize && <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" aria-disabled={page === 0} onClick={() => { if (page > 0) setPage(page - 1); }}
        className={`min-h-10 rounded-lg border border-paper/20 px-3 text-sm aria-disabled:text-paper/50 ${focus}`}>{labels.previous}</button>
      <button type="button" aria-disabled={end === count} onClick={() => { if (end < count) setPage(page + 1); }}
        className={`min-h-10 rounded-lg border border-paper/20 px-3 text-sm aria-disabled:text-paper/50 ${focus}`}>{labels.next}</button>
    </div>}
    {coverage[language].missing.length > 0 && <details className="mt-4 text-sm">
      <summary className={`cursor-pointer rounded px-1 py-2 text-amber-200 ${focus}`}>
        {labels.missingKeys} (<bdi>{number(coverage[language].missing.length)}</bdi>)
      </summary>
      <ul dir="ltr" aria-label={labels.missingKeys} tabIndex={0}
        className={`mt-1 max-h-40 list-inside list-disc overflow-y-auto rounded-lg border border-paper/15 p-3 text-xs text-paper/80 ${focus}`}>
        {coverage[language].missing.map(key => <li key={key} className="break-all"><code>{key}</code></li>)}
      </ul>
    </details>}
  </div>;
}

export default function AdminTerminology() {
  const { locale } = useI18n();
  const [active, setActive] = useState<Locale | null>(null);
  const labels = copy[locale];
  const exploration = explorationCopy[locale];
  return <AdminShell>
    <div className="space-y-4">
      <section aria-labelledby="terminology-title" className="rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5">
        <h2 id="terminology-title" className="text-lg font-semibold">{DICTIONARIES[locale]["adm.qualityTitle"]}</h2>
        <p className="mt-1 max-w-3xl text-sm text-paper/75">{DICTIONARIES[locale]["adm.qualitySub"]}</p>
        <p className="mt-2 max-w-3xl text-sm font-medium text-sky-200">{labels.roles}</p>
        <h3 id="terminology-purpose" className="mt-4 flex items-center gap-2 text-base font-semibold">
          <BookOpen size={18} aria-hidden="true" />{labels.purpose}
        </h3>
        <p className="mt-2 max-w-3xl text-sm text-paper/75">{labels.description}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          <li><a href={`#${TERMINOLOGY_EDITOR_ID}`}
            className={`flex min-h-11 items-center gap-2 rounded-lg border border-sky-300/40 px-3 text-sm font-semibold text-sky-200 hover:bg-sky-400/10 ${focus}`}>
            <PencilLine className="size-4 shrink-0" aria-hidden="true" />{labelEditorCopy[locale].title}
          </a></li>
          <li><a href={`#${glossaryId}`}
            className={`flex min-h-11 items-center gap-2 rounded-lg border border-paper/25 px-3 text-sm text-paper hover:bg-white/5 ${focus}`}>
            <Languages className="size-4 shrink-0" aria-hidden="true" />{labels.languages}
          </a></li>
        </ul>
      </section>
      <AdminInterfaceLabelsEditor />
      <section id={glossaryId} tabIndex={-1} aria-labelledby="terminology-languages"
        className={`scroll-mt-24 rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5 ${focus}`}>
        <h2 id="terminology-languages" className="flex items-center gap-2 text-lg font-semibold">
          <Languages size={18} aria-hidden="true" />{labels.languages}
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-paper/75">{labels.scope}</p>
        <p className="mb-3 mt-2 text-sm font-medium text-sky-200">{exploration.choose}</p>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {LOCALES.map(language => {
            const meta = LOCALE_META[language];
            const status = coverage[language];
            const expanded = active === language;
            const baseId = "terminology-language-" + language;
            return <div key={language} className="contents">
              <h3 className="min-w-0">
                <button type="button" id={baseId + "-toggle"} aria-expanded={expanded}
                  aria-controls={baseId + "-details"} onClick={() => setActive(expanded ? null : language)}
                  className={`flex h-full min-h-20 w-full min-w-0 items-start justify-between gap-2 rounded-lg border p-3 text-start hover:border-sky-300/60 ${focus} ${expanded ? "border-sky-300/60 bg-sky-400/10" : "border-paper/20 bg-ink"}`}>
                  <span className="min-w-0">
                    <bdi lang={meta.htmlLang} className="block font-semibold">{meta.label}</bdi>
                    <span className="mt-1 block text-xs font-normal leading-normal text-paper/80">
                      <bdi>{status.present.toLocaleString(locale)} / {status.total.toLocaleString(locale)}</bdi> {labels.present}
                    </span>
                    <span className={`mt-1 block text-xs font-normal ${status.missing.length > 0 ? "text-amber-200" : "text-paper/70"}`}>
                      {status.missing.length > 0
                        ? <>{labels.missing} (<bdi>{status.missing.length.toLocaleString(locale)}</bdi>)</>
                        : labels.all}
                    </span>
                  </span>
                  <ChevronDown size={17} aria-hidden="true" className={`mt-0.5 shrink-0 text-sky-200 ${expanded ? "rotate-180" : ""}`} />
                </button>
              </h3>
              <div hidden={!expanded} role="region" id={baseId + "-details"} aria-labelledby={baseId + "-toggle"}
                className="min-w-0 sm:col-span-2 xl:col-span-3">
                {expanded && <LanguageDetails language={language} interfaceLocale={locale} />}
              </div>
            </div>;
          })}
        </div>
      </section>
    </div>
  </AdminShell>;
}
