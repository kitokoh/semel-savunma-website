import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { DISPLAY_KEY, HERO_SLOTS_KEY } from "@shared/vehicle-display";
import AdminHero from "./AdminHero";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, DICTIONARIES, type Locale } from "@/i18n/dictionary";
import { CONTENT_MANIFEST } from "@/i18n/content-manifest";
import { AdminShell } from "../AdminDashboard";
import { Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

type Draft = Record<string, string>; // `${key}::${locale}` → valeur

const PAGE_LABELS: Record<string, string> = {
  home: "Accueil",
  corporate: "Entreprise",
  capabilities: "Capacités",
  products: "Produits",
  contact: "Contact",
  global: "En-tête & pied de page",
  admin: "Espace client & admin",
};

const SECTION_LABELS: Record<string, string> = {
  hero: "Bannière",
  pos: "Positionnement",
  cap: "Capacités",
  proc: "Processus",
  val: "Valeurs",
  tl: "Historique",
  plat: "Plateformes",
  cta: "Appel à l'action",
  trust: "Références",
  stat: "Chiffres",
  nav: "Navigation",
  footer: "Pied de page",
  topbar: "Barre supérieure",
  common: "Libellés communs",
  brand: "Marque",
  con: "Formulaire de contact",
  corp: "Entreprise",
  corpx: "Entreprise",
  capx: "Capacités",
  prod: "Produits",
  cat: "Catégories",
  adm: "Administration",
  cms: "Gestion du contenu",
  auth: "Connexion",
  acc: "Compte client",
  cli: "Espace client",
  home: "Accueil",
};

/**
 * Deux onglets dans « Contenu du site » : les textes (comportement historique)
 * et le hero de l'accueil, où se règle désormais le véhicule interactif.
 */
export type ContentTab = "textes" | "hero";
export const CONTENT_TABS: readonly ContentTab[] = ["textes", "hero"];

export function resolveContentTab(search: string): ContentTab {
  const tab = new URLSearchParams(search).get("tab");
  return tab === "hero" ? "hero" : "textes";
}

const contentTabCopy = {
  fr: { label: "Sections du contenu", textes: "Textes du site", hero: "Hero" },
  en: { label: "Content sections", textes: "Site texts", hero: "Hero" },
  tr: { label: "İçerik bölümleri", textes: "Site metinleri", hero: "Hero" },
  ar: { label: "أقسام المحتوى", textes: "نصوص الموقع", hero: "Hero" },
  ru: { label: "Разделы контента", textes: "Тексты сайта", hero: "Hero" },
  uk: { label: "Розділи контенту", textes: "Тексти сайту", hero: "Hero" },
} as const;

export default function AdminContent() {
  const { t, locale: interfaceLocale } = useI18n();
  const utils = trpc.useUtils();
  const [, navigate] = useLocation();
  const tab = resolveContentTab(useSearch());
  const tabCopy = contentTabCopy[interfaceLocale] ?? contentTabCopy.en;

  const [page, setPage] = useState<string>("home");
  const [section, setSection] = useState<string>("all");
  const [locale, setLocale] = useState<Locale>("fr");
  // Vue « toutes les langues » : chaque texte affiche ses cinq versions côte à
  // côte, pour saisir une traduction sans changer d'onglet à chaque champ.
  const [allLocales, setAllLocales] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Draft>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const rows = trpc.cms.adminContent.useQuery({ pageSlug: page });
  // L'onglet Hero lit la présentation enregistrée du véhicule ; il ne s'affiche
  // que là, mais la requête est mise en cache par tRPC d'un onglet à l'autre.
  const heroSettings = trpc.cms.adminSettings.useQuery(undefined, { enabled: tab === "hero" });
  const heroDisplay = heroSettings.data?.find((row) => row.key === DISPLAY_KEY)?.value;
  const heroSlots = heroSettings.data?.find((row) => row.key === HERO_SLOTS_KEY)?.value;
  const save = trpc.cms.saveContent.useMutation({
    onSuccess: (r) => {
      setMsg({ ok: true, text: `${t("cms.saved")} (${r.changed})` });
      setDraft({});
      utils.cms.adminContent.invalidate();
      utils.cms.publicContent.invalidate();
      utils.cms.revisions.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });

  // Clés de la page sélectionnée, dans l'ordre du manifeste.
  const pageKeys = useMemo(() => {
    return Object.keys(CONTENT_MANIFEST).filter((k) => CONTENT_MANIFEST[k].page === page);
  }, [page]);

  const sections = useMemo(() => {
    const set = new Set(pageKeys.map((k) => CONTENT_MANIFEST[k].section));
    return [...set].sort();
  }, [pageKeys]);

  const visibleKeys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pageKeys.filter((k) => {
      if (section !== "all" && CONTENT_MANIFEST[k].section !== section) return false;
      if (!q) return true;
      const current = draft[`${k}::${locale}`] ?? valueOf(k, locale);
      return k.toLowerCase().includes(q) || current.toLowerCase().includes(q);
    });
  }, [pageKeys, section, search, locale, draft, rows.data]);

  function valueOf(key: string, loc: Locale): string {
    const fromDb = rows.data?.find((r) => r.key === key && r.locale === loc)?.value;
    if (fromDb !== undefined) return fromDb;
    return (DICTIONARIES[loc] as Record<string, string>)[key] ?? "";
  }

  function isOverridden(key: string, loc: Locale): boolean {
    return rows.data?.some((r) => r.key === key && r.locale === loc) ?? false;
  }

  function setValue(key: string, loc: Locale, value: string) {
    setDraft((d) => ({ ...d, [`${key}::${loc}`]: value }));
  }

  const dirtyCount = Object.keys(draft).length;

  function onSave() {
    const items = Object.entries(draft).map(([compound, value]) => {
      const [key, loc] = compound.split("::");
      return {
        key,
        locale: loc as Locale,
        value,
        pageSlug: page,
        section: CONTENT_MANIFEST[key]?.section ?? "general",
        label: CONTENT_MANIFEST[key]?.label ?? null,
        kind: value.includes("\n") ? ("textarea" as const) : ("text" as const),
      };
    });
    if (items.length === 0) return;
    save.mutate({ items });
  }

  // Avertit avant de quitter la page avec des modifications en attente.
  useEffect(() => {
    if (dirtyCount === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyCount]);

  return (
    <AdminShell>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("cms.title")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/50">{t("cms.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === "textes" && (
            <>
              <button
                type="button"
                onClick={() => setAllLocales((v) => !v)}
                aria-pressed={allLocales}
                className={cn(
                  "border px-2.5 py-1.5 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                  allLocales ? "border-brand bg-brand text-white" : "border-paper/25 text-paper/70 hover:text-paper",
                )}
              >
                {allLocales ? t("cms.singleLocale") : t("cms.allLocales")}
              </button>
              <a href="/" target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm text-paper">
                {t("cms.preview")}
              </a>
              <button
                type="button"
                onClick={onSave}
                disabled={dirtyCount === 0 || save.isPending}
                className="btn btn--primary btn--sm disabled:opacity-40"
              >
                {save.isPending ? t("cms.saving") : t("cms.save")}
                {dirtyCount > 0 && <span className="ms-2 font-mono text-[0.625rem]">({dirtyCount})</span>}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Onglets du contenu : textes du site, puis hero de l'accueil. */}
      <nav aria-label={tabCopy.label} className="mb-4 border-b border-paper/15">
        <ul className="flex flex-wrap gap-1">
          {CONTENT_TABS.map((id) => {
            const active = id === tab;
            return (
              <li key={id}>
                <Link
                  href={id === "hero" ? "/admin/contenu?tab=hero" : "/admin/contenu"}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => { e.preventDefault(); navigate(id === "hero" ? "/admin/contenu?tab=hero" : "/admin/contenu"); }}
                  className={cn(
                    "-mb-px inline-flex min-h-10 items-center rounded-t border-b-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
                    active
                      ? "border-brand text-paper"
                      : "border-transparent text-paper/60 hover:text-paper",
                  )}
                >
                  {tabCopy[id]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {tab === "hero" && (
        <div role="tabpanel" id="content-panel-hero" aria-labelledby="content-tab-hero">
          {heroSettings.isLoading && <Spinner label={t("adm.loading")} />}
          {heroSettings.isError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
              <span>{t("cms.loadError")}</span>
              <button type="button" onClick={() => void heroSettings.refetch()} className="btn btn--ghost btn--sm text-paper">
                {t("adm.retry")}
              </button>
            </div>
          )}
          {heroSettings.isSuccess && <AdminHero displayRaw={heroDisplay} slotsRaw={heroSlots} />}
        </div>
      )}

      {tab === "textes" && (
      <>

      {msg && (
        <p
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            msg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {msg.text}
        </p>
      )}

      {/* Filtres */}
      <div className="mb-4 grid gap-3 border border-paper/15 bg-steel p-3 md:grid-cols-[1fr_1fr_auto]">
        <label className="block">
          <span className="mb-1 block font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">
            {t("cms.choosePage")}
          </span>
          <select
            value={page}
            onChange={(e) => {
              setPage(e.target.value);
              setSection("all");
              setDraft({});
              setMsg(null);
            }}
            className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
          >
            {Object.entries(PAGE_LABELS).map(([slug, label]) => (
              <option key={slug} value={slug}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">
            {t("cms.chooseSection")}
          </span>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
          >
            <option value="all">{t("cms.allSections")}</option>
            {sections.map((s) => (
              <option key={s} value={s}>
                {SECTION_LABELS[s] ?? s}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">
            {t("cms.search")}
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="…"
            className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
          />
        </label>
      </div>

      {/* Onglets de langue (mode une langue) */}
      <div className={cn("mb-4 flex flex-wrap gap-1 border-b border-paper/15", allLocales && "hidden")}>
        {LOCALES.map((l) => {
          const meta = LOCALE_META[l];
          const missing = pageKeys.filter((k) => !isOverridden(k, l)).length;
          return (
            <button
              key={l}
              type="button"
              onClick={() => setLocale(l)}
              aria-selected={l === locale}
              className={cn(
                "-mb-px flex items-center gap-2 border-b-2 px-3 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                l === locale ? "border-brand text-paper" : "border-transparent text-paper/50 hover:text-paper",
              )}
            >
              <span>{meta.flag}</span>
              {meta.short}
              <span className="text-[0.5625rem] text-paper/35">{pageKeys.length - missing}</span>
            </button>
          );
        })}
      </div>

      {rows.isLoading && <Spinner label={t("adm.loading")} />}

      {rows.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("cms.loadError")}</span>
          <button type="button" onClick={() => void rows.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {rows.isSuccess && visibleKeys.length === 0 && (
        <p className="border border-paper/15 bg-steel px-4 py-8 text-center text-sm text-paper/50">
          {t("cms.empty")}
        </p>
      )}

      <div className="space-y-3">
        {visibleKeys.map((key) => {
          const meta = CONTENT_MANIFEST[key];
          const draftKey = `${key}::${locale}`;
          const isDirty = draftKey in draft;
          const dirtyHere = LOCALES.some((l) => `${key}::${l}` in draft);

          // Mode « toutes les langues » : les cinq champs du même texte, empilés.
          if (allLocales) {
            const anyValue = LOCALES.map((l) => draft[`${key}::${l}`] ?? valueOf(key, l));
            const multiline = anyValue.some((v) => v.includes("\n") || v.length > 90);
            return (
              <div key={key} className={cn("border bg-steel p-3", dirtyHere ? "border-brand/60" : "border-paper/12")}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[0.625rem] text-paper/40" dir="ltr">
                    {key}
                  </span>
                  <span className="flex items-center gap-2">
                    {LOCALES.map((l) => (
                      <span
                        key={l}
                        title={`${LOCALE_META[l].short} · ${isOverridden(key, l) ? t("cms.localeDone") : t("cms.localeFallback")}`}
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isOverridden(key, l) ? "bg-emerald-400" : "bg-paper/20",
                        )}
                        aria-hidden="true"
                      />
                    ))}
                    <span className="font-mono text-[0.5625rem] text-paper/25">
                      {SECTION_LABELS[meta?.section ?? ""] ?? meta?.section}
                    </span>
                  </span>
                </div>
                <div className="grid gap-2 lg:grid-cols-2">
                  {LOCALES.map((l) => {
                    const lc = `${key}::${l}`;
                    const value = draft[lc] ?? valueOf(key, l);
                    const changed = lc in draft;
                    return (
                      <label key={l} className="block">
                        <span className="mb-1 flex items-center justify-between font-mono text-[0.5625rem] uppercase tracking-[0.08em] text-paper/35">
                          <span>
                            {LOCALE_META[l].short} · {LOCALE_META[l].label}
                          </span>
                          <span className={cn(isOverridden(key, l) ? "text-emerald-400/70" : "text-paper/25")}>
                            {isOverridden(key, l) ? t("cms.localeDone") : t("cms.localeFallback")}
                          </span>
                        </span>
                        {multiline ? (
                          <textarea
                            value={value}
                            onChange={(e) => setValue(key, l, e.target.value)}
                            rows={Math.min(6, Math.max(2, Math.ceil(value.length / 60)))}
                            dir={LOCALE_META[l].dir}
                            className={cn(
                              "w-full resize-y border bg-ink px-2.5 py-2 text-sm leading-relaxed text-paper",
                              changed ? "border-brand/60" : "border-paper/20",
                            )}
                          />
                        ) : (
                          <input
                            value={value}
                            onChange={(e) => setValue(key, l, e.target.value)}
                            dir={LOCALE_META[l].dir}
                            className={cn(
                              "w-full border bg-ink px-2.5 py-2 text-sm text-paper",
                              changed ? "border-brand/60" : "border-paper/20",
                            )}
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          }

          const value = draft[draftKey] ?? valueOf(key, locale);
          const overridden = isOverridden(key, locale);
          const multiline = value.includes("\n") || value.length > 90;
          return (
            <div
              key={key}
              className={cn(
                "border bg-steel p-3",
                isDirty ? "border-brand/60" : "border-paper/12",
              )}
            >
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[0.625rem] text-paper/40" dir="ltr">
                  {key}
                </span>
                <span className="flex items-center gap-2">
                  {overridden && (
                    <span className="font-mono text-[0.5625rem] uppercase text-brand/70">modifié</span>
                  )}
                  <span className="font-mono text-[0.5625rem] text-paper/25">
                    {SECTION_LABELS[meta?.section ?? ""] ?? meta?.section}
                  </span>
                </span>
              </div>
              {multiline ? (
                <textarea
                  value={value}
                  onChange={(e) => setValue(key, locale, e.target.value)}
                  rows={Math.min(8, Math.max(3, Math.ceil(value.length / 90)))}
                  dir={LOCALE_META[locale].dir}
                  className="w-full resize-y border border-paper/20 bg-ink px-2.5 py-2 text-sm leading-relaxed text-paper"
                />
              ) : (
                <input
                  value={value}
                  onChange={(e) => setValue(key, locale, e.target.value)}
                  dir={LOCALE_META[locale].dir}
                  className="w-full border border-paper/20 bg-ink px-2.5 py-2 text-sm text-paper"
                />
              )}
            </div>
          );
        })}
      </div>

      {dirtyCount > 0 && (
        <div className="sticky bottom-0 mt-4 flex items-center justify-between gap-3 border border-brand/40 bg-ink/95 px-4 py-3 backdrop-blur">
          <span className="text-sm text-paper/70">
            {t("cms.unsaved")} · {dirtyCount}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={() => setDraft({})} className="btn btn--ghost btn--sm text-paper">
              {t("cms.reset")}
            </button>
            <button type="button" onClick={onSave} disabled={save.isPending} className="btn btn--primary btn--sm">
              {save.isPending ? t("cms.saving") : t("cms.save")}
            </button>
          </div>
        </div>
      )}
      </>
      )}
    </AdminShell>
  );
}
