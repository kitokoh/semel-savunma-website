import { ExternalLink, Plus, Clock, Search, Download, Ban } from "lucide-react";
import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";

export const VEILLE_CATEGORY_IDS = ["trade", "tenders", "fairs", "defense", "buyers", "tools"] as const;
export type VeilleCategoryId = (typeof VEILLE_CATEGORY_IDS)[number];

const COPY = {
  fr: {
    intro: "Liens de veille pour prospecter à l'international. Chaque lien s'ouvre directement et la visite est enregistrée.",
    trade: "Commerce international et statistiques",
    tenders: "Appels d'offres et marchés publics",
    fairs: "Salons et foires",
    defense: "Veille défense et industrie",
    buyers: "Organismes publiant des appels d'offres",
    tools: "Autres outils utiles",
    visits: "visites", lastVisit: "Dernière visite", never: "Aucune visite",
    history: "Historique des visites", who: "Qui", when: "Quand", count: "Nombre",
    addTitle: "Ajouter un lien", label: "Libellé", url: "Adresse (https)", description: "Description",
    category: "Catégorie", add: "Ajouter", invalid: "L'adresse doit être une URL https valide.",
    saved: "Lien ajouté.", loadError: "Impossible de charger les liens de veille.",
    noHistory: "Aucune visite enregistrée pour le moment.", custom: "Ajouté",
    countLabel: "Total des visites",
    allCategories: "Toutes les catégories", search: "Rechercher un lien…",
    noResults: "Aucun lien ne correspond à votre recherche.",
    disable: "Désactiver", disabled: "Lien désactivé.", disableError: "Impossible de désactiver ce lien.",
    exportCsv: "Exporter l'historique (CSV)", exportError: "Impossible d'exporter l'historique.",
    link: "Lien",
  },
  en: {
    intro: "Monitoring links for international prospecting. Each link opens directly and the visit is recorded.",
    trade: "International trade and statistics",
    tenders: "Tenders and public procurement",
    fairs: "Trade fairs and exhibitions",
    defense: "Defense and industry watch",
    buyers: "Organisations publishing tenders",
    tools: "Other useful tools",
    visits: "visits", lastVisit: "Last visit", never: "No visit yet",
    history: "Visit history", who: "Who", when: "When", count: "Count",
    addTitle: "Add a link", label: "Label", url: "Address (https)", description: "Description",
    category: "Category", add: "Add", invalid: "The address must be a valid https URL.",
    saved: "Link added.", loadError: "Could not load monitoring links.",
    noHistory: "No visit recorded yet.", custom: "Added",
    countLabel: "Total visits",
    allCategories: "All categories", search: "Search a link…",
    noResults: "No link matches your search.",
    disable: "Disable", disabled: "Link disabled.", disableError: "Could not disable this link.",
    exportCsv: "Export history (CSV)", exportError: "Could not export the history.",
    link: "Link",
  },
  tr: {
    intro: "Uluslararası fırsat araştırması için takip bağlantıları. Her bağlantı doğrudan açılır ve ziyaret kaydedilir.",
    trade: "Uluslararası ticaret ve istatistikler",
    tenders: "İhaleler ve kamu alımları",
    fairs: "Fuarlar ve sergiler",
    defense: "Savunma ve sanayi takibi",
    buyers: "İhale yayınlayan kurumlar",
    tools: "Diğer faydalı araçlar",
    visits: "ziyaret", lastVisit: "Son ziyaret", never: "Henüz ziyaret yok",
    history: "Ziyaret geçmişi", who: "Kim", when: "Ne zaman", count: "Adet",
    addTitle: "Bağlantı ekle", label: "Başlık", url: "Adres (https)", description: "Açıklama",
    category: "Kategori", add: "Ekle", invalid: "Adres geçerli bir https URL olmalıdır.",
    saved: "Bağlantı eklendi.", loadError: "Takip bağlantıları yüklenemedi.",
    noHistory: "Henüz kayıtlı ziyaret yok.", custom: "Eklendi",
    countLabel: "Toplam ziyaret",
    allCategories: "Tüm kategoriler", search: "Bağlantı ara…",
    noResults: "Aramanızla eşleşen bağlantı yok.",
    disable: "Devre dışı bırak", disabled: "Bağlantı devre dışı bırakıldı.", disableError: "Bağlantı devre dışı bırakılamadı.",
    exportCsv: "Geçmişi dışa aktar (CSV)", exportError: "Geçmiş dışa aktarılamadı.",
    link: "Bağlantı",
  },
  ar: {
    intro: "روابط للمتابعة والبحث عن فرص دولية. يُفتح كل رابط مباشرة ويُسجَّل الزيارة.",
    trade: "التجارة الدولية والإحصاءات",
    tenders: "المناقصات والمشتريات العامة",
    fairs: "المعارض والملتقيات",
    defense: "متابعة الدفاع والصناعة",
    buyers: "الجهات التي تنشر المناقصات",
    tools: "أدوات مفيدة أخرى",
    visits: "زيارات", lastVisit: "آخر زيارة", never: "لا زيارات بعد",
    history: "سجل الزيارات", who: "من", when: "متى", count: "العدد",
    addTitle: "إضافة رابط", label: "العنوان", url: "الرابط (https)", description: "الوصف",
    category: "الفئة", add: "إضافة", invalid: "يجب أن يكون الرابط صالحًا ويبدأ بـ https.",
    saved: "تمت إضافة الرابط.", loadError: "تعذّر تحميل روابط المتابعة.",
    noHistory: "لا زيارات مسجلة بعد.", custom: "مضاف",
    countLabel: "إجمالي الزيارات",
    allCategories: "كل الفئات", search: "ابحث عن رابط…",
    noResults: "لا يوجد رابط يطابق البحث.",
    disable: "تعطيل", disabled: "تم تعطيل الرابط.", disableError: "تعذّر تعطيل هذا الرابط.",
    exportCsv: "تصدير السجل (CSV)", exportError: "تعذّر تصدير السجل.",
    link: "الرابط",
  },
  ru: {
    intro: "Ссылки для мониторинга международных возможностей. Каждая ссылка открывается напрямую, визит фиксируется.",
    trade: "Международная торговля и статистика",
    tenders: "Тендеры и государственные закупки",
    fairs: "Выставки и ярмарки",
    defense: "Мониторинг обороны и промышленности",
    buyers: "Организации, публикующие тендеры",
    tools: "Другие полезные инструменты",
    visits: "визитов", lastVisit: "Последний визит", never: "Визитов нет",
    history: "История визитов", who: "Кто", when: "Когда", count: "Количество",
    addTitle: "Добавить ссылку", label: "Название", url: "Адрес (https)", description: "Описание",
    category: "Категория", add: "Добавить", invalid: "Адрес должен быть корректным https URL.",
    saved: "Ссылка добавлена.", loadError: "Не удалось загрузить ссылки.",
    noHistory: "Визитов пока нет.", custom: "Добавлено",
    countLabel: "Всего визитов",
    allCategories: "Все категории", search: "Поиск ссылки…",
    noResults: "Нет ссылок по вашему запросу.",
    disable: "Отключить", disabled: "Ссылка отключена.", disableError: "Не удалось отключить ссылку.",
    exportCsv: "Экспорт истории (CSV)", exportError: "Не удалось экспортировать историю.",
    link: "Ссылка",
  },
  uk: {
    intro: "Посилання для моніторингу міжнародних можливостей. Кожне посилання відкривається напряму, візит фіксується.",
    trade: "Міжнародна торгівля та статистика",
    tenders: "Тендери та державні закупівлі",
    fairs: "Виставки та ярмарки",
    defense: "Моніторинг оборони та промисловості",
    buyers: "Організації, що публікують тендери",
    tools: "Інші корисні інструменти",
    visits: "візитів", lastVisit: "Останній візит", never: "Візитів немає",
    history: "Історія візитів", who: "Хто", when: "Коли", count: "Кількість",
    addTitle: "Додати посилання", label: "Назва", url: "Адреса (https)", description: "Опис",
    category: "Категорія", add: "Додати", invalid: "Адреса має бути коректним https URL.",
    saved: "Посилання додано.", loadError: "Не вдалося завантажити посилання.",
    noHistory: "Візитів поки немає.", custom: "Додано",
    countLabel: "Усього візитів",
    allCategories: "Усі категорії", search: "Пошук посилання…",
    noResults: "Немає посилань за вашим запитом.",
    disable: "Вимкнути", disabled: "Посилання вимкнено.", disableError: "Не вдалося вимкнути посилання.",
    exportCsv: "Експорт історії (CSV)", exportError: "Не вдалося експортувати історію.",
    link: "Посилання",
  },
} satisfies Record<Locale, Record<string, string>>;

type VeilleRow = {
  key: string; category: string; label: string; url: string; description: string; custom?: boolean;
  visits: number; lastVisitAt: string | Date | null;
  byUser: { userId: string; label: string; count: number; lastVisitAt: string | Date }[];
};

const inputClass = "min-h-10 w-full rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-brand-soft/50 bg-brand-soft/15 px-4 text-sm font-medium text-paper transition-colors hover:bg-brand-soft/25 disabled:cursor-not-allowed disabled:opacity-50";

export function ProspectionVeilleContent({ locale, links, history, onVisit, onAdd, onDisable, onExportCsv, loadError, saved, disabled, disableError, exportError }: {
  locale: Locale;
  links: readonly VeilleRow[];
  history: readonly { id: string; linkKey: string; userLabel: string | null; visitedAt: string | Date }[];
  onVisit: (linkKey: string) => void;
  onAdd?: (input: { category: VeilleCategoryId; label: string; url: string; description: string }) => void;
  onDisable?: (linkKey: string) => void;
  onExportCsv?: () => void;
  loadError?: boolean;
  saved?: boolean;
  disabled?: boolean;
  disableError?: boolean;
  exportError?: boolean;
}) {
  const c = COPY[locale];
  const [category, setCategory] = useState<VeilleCategoryId>("trade");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<VeilleCategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const labelByKey = useMemo(() => new Map(links.map((l) => [l.key, l.label])), [links]);
  const fmt = (d: string | Date) => new Date(d).toLocaleString(locale === "tr" ? "tr-TR" : locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : locale === "uk" ? "uk-UA" : locale === "en" ? "en-GB" : "fr-FR");

  const normalizedQuery = query.trim().toLowerCase();
  const visibleLinks = useMemo(() => links.filter((link) => {
    if (filterCategory !== "all" && link.category !== filterCategory) return false;
    if (!normalizedQuery) return true;
    return (link.label + " " + link.description + " " + link.url).toLowerCase().includes(normalizedQuery);
  }), [links, filterCategory, normalizedQuery]);

  function submit() {
    if (!onAdd || label.trim().length < 2) return;
    if (!/^https:\/\/[^\s/]+\./i.test(url.trim())) { setError(c.invalid); return; }
    setError(null);
    onAdd({ category, label: label.trim(), url: url.trim(), description: description.trim() });
    setLabel(""); setUrl(""); setDescription("");
  }

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-paper/75">{c.intro}</p>
      {loadError && <p role="alert" className="text-sm text-amber-200">{c.loadError}</p>}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-paper/20 bg-steel p-4">
        <label className="min-w-40 flex-1 space-y-1 text-sm text-paper"><span>{c.category}</span>
          <select className={inputClass} value={filterCategory} onChange={(e) => setFilterCategory(e.currentTarget.value as VeilleCategoryId | "all")}>
            <option value="all">{c.allCategories}</option>
            {VEILLE_CATEGORY_IDS.map((id) => <option key={id} value={id}>{c[id]}</option>)}
          </select></label>
        <label className="min-w-48 flex-[2] space-y-1 text-sm text-paper"><span>{c.search}</span>
          <span className="relative block">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-paper/50" />
            <input className={inputClass + " ps-9"} value={query} onChange={(e) => setQuery(e.currentTarget.value)} placeholder={c.search} />
          </span></label>
      </div>

      {!visibleLinks.length && <p className="text-sm text-paper/75">{c.noResults}</p>}

      {VEILLE_CATEGORY_IDS.map((id) => {
        const rows = visibleLinks.filter((l) => l.category === id);
        if (!rows.length) return null;
        return (
          <section key={id} aria-labelledby={"veille-" + id} className="space-y-2 rounded-xl border border-paper/20 bg-steel p-4">
            <h3 id={"veille-" + id} className="font-semibold text-paper">{c[id]}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {rows.map((link) => (
                <li key={link.key} className="min-w-0 space-y-1 rounded-lg border border-paper/15 bg-black/10 p-3">
                  <a href={link.url} target="_blank" rel="noopener noreferrer" onClick={() => onVisit(link.key)}
                    className="inline-flex min-h-10 items-center gap-2 break-words text-sm font-medium text-brand-soft underline">
                    <bdi>{link.label}</bdi><ExternalLink aria-hidden="true" className="size-4 shrink-0" />
                  </a>
                  {link.custom && <span className="ms-2 rounded-full border border-paper/20 px-2 py-0.5 text-xs text-paper/60">{c.custom}</span>}
                  {link.custom && onDisable && (
                    <button type="button" onClick={() => onDisable(link.key)}
                      className="ms-2 inline-flex min-h-8 items-center gap-1 rounded-lg border border-paper/25 px-2 text-xs text-paper/80 hover:bg-white/5">
                      <Ban aria-hidden="true" className="size-3" />{c.disable}
                    </button>
                  )}
                  {link.description && <p className="text-xs text-paper/70">{link.description}</p>}
                  <p className="text-xs text-paper/60">
                    {c.visits} : <strong>{link.visits}</strong>
                    {" · "}{link.lastVisitAt ? c.lastVisit + " : " + fmt(link.lastVisitAt) : c.never}
                    {link.byUser.length > 0 && " · " + link.byUser.map((u) => u.label + " (" + u.count + ")").join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {disabled && <p role="status" className="text-sm text-paper/80">{c.disabled}</p>}
      {disableError && <p role="alert" className="text-sm text-amber-200">{c.disableError}</p>}

      {onAdd && (
        <section aria-labelledby="veille-add" className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
          <h3 id="veille-add" className="font-semibold text-paper">{c.addTitle}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm text-paper"><span>{c.label}</span>
              <input className={inputClass} value={label} onChange={(e) => setLabel(e.currentTarget.value)} /></label>
            <label className="space-y-1 text-sm text-paper"><span>{c.url}</span>
              <input className={inputClass} dir="ltr" value={url} placeholder="https://" onChange={(e) => setUrl(e.currentTarget.value)} /></label>
            <label className="space-y-1 text-sm text-paper"><span>{c.category}</span>
              <select className={inputClass} value={category} onChange={(e) => setCategory(e.currentTarget.value as VeilleCategoryId)}>
                {VEILLE_CATEGORY_IDS.map((id) => <option key={id} value={id}>{c[id]}</option>)}
              </select></label>
            <label className="space-y-1 text-sm text-paper"><span>{c.description}</span>
              <input className={inputClass} value={description} onChange={(e) => setDescription(e.currentTarget.value)} /></label>
          </div>
          {error && <p role="alert" className="text-sm text-amber-200">{error}</p>}
          {saved && <p role="status" className="text-sm text-paper/80">{c.saved}</p>}
          <button type="button" className={buttonClass} onClick={submit} disabled={label.trim().length < 2}>
            <Plus aria-hidden="true" className="size-4" />{c.add}
          </button>
        </section>
      )}

      <section aria-labelledby="veille-history" className="space-y-2 rounded-xl border border-paper/20 bg-steel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="veille-history" className="flex items-center gap-2 font-semibold text-paper"><Clock aria-hidden="true" className="size-4" />{c.history}</h3>
          {onExportCsv && (
            <button type="button" className={buttonClass} onClick={onExportCsv}>
              <Download aria-hidden="true" className="size-4" />{c.exportCsv}
            </button>
          )}
        </div>
        {exportError && <p role="alert" className="text-sm text-amber-200">{c.exportError}</p>}
        {!history.length ? <p className="text-sm text-paper/75">{c.noHistory}</p> : (
          <div className="max-h-72 overflow-auto rounded-lg border border-paper/15">
            <table className="w-full text-start text-xs">
              <thead className="bg-white/5 text-paper/70">
                <tr><th className="p-2 text-start">{c.who}</th><th className="p-2 text-start">{c.link}</th><th className="p-2 text-start">{c.when}</th></tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-t border-paper/10">
                    <td className="p-2">{row.userLabel ?? "—"}</td>
                    <td className="p-2">{labelByKey.get(row.linkKey) ?? row.linkKey}</td>
                    <td className="p-2">{fmt(row.visitedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProspectionVeilleTab() {
  const { locale } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.prospectionVeille.list.useQuery();
  const history = trpc.prospectionVeille.history.useQuery({ limit: 100 });
  const addLink = trpc.prospectionVeille.addLink.useMutation({
    onSuccess: () => { void utils.prospectionVeille.list.invalidate(); },
  });
  const disableLink = trpc.prospectionVeille.disableLink.useMutation({
    onSuccess: () => { void utils.prospectionVeille.list.invalidate(); },
  });
  const recordVisit = trpc.prospectionVeille.recordVisit.useMutation({
    onSettled: () => {
      void utils.prospectionVeille.list.invalidate();
      void utils.prospectionVeille.history.invalidate();
    },
  });
  const exportCsv = trpc.prospectionVeille.historyCsv.useQuery(undefined, { enabled: false, retry: false });
  function downloadCsv() {
    void exportCsv.refetch().then((result) => {
      if (!result.data) return;
      const blob = new Blob(["\uFEFF", result.data.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "semel-veille-historique.csv";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  const links: VeilleRow[] = (list.data ?? []) as VeilleRow[];
  return <ProspectionVeilleContent
    locale={locale}
    links={links}
    history={(history.data ?? []) as { id: string; linkKey: string; userLabel: string | null; visitedAt: string | Date }[]}
    onVisit={(linkKey) => recordVisit.mutate({ linkKey })}
    onAdd={(input) => addLink.mutate(input)}
    onDisable={(linkKey) => disableLink.mutate({ linkKey })}
    onExportCsv={downloadCsv}
    saved={addLink.isSuccess}
    disabled={disableLink.isSuccess}
    disableError={disableLink.isError}
    exportError={exportCsv.isError && !exportCsv.isFetching}
    loadError={list.isError}
  />;
}
