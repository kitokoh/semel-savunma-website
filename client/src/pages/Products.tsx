import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, ErrorNote, PageHero, Reveal, Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";
import { ProductVisual } from "@/components/ProductVisual";
import { SelectionButton } from "@/components/SelectionButton";

const DEFAULT_PAGE_SIZE = 24;
const ALL_PAGE_SIZE = 6000;
const PAGE_SIZES = [24, 48, 96, 192] as const;

/** Familles techniques (`products.category`), dans l'ordre du catalogue. */
const FAMILIES = [
  "hydraulique",
  "mecanique",
  "electromecanique",
  "transmission",
  "structure",
  "logiciel",
] as const;
type Family = (typeof FAMILIES)[number];

const SORTS = ["pertinence", "code", "recent"] as const;
type Sort = (typeof SORTS)[number];

export default function Products() {
  const { t, locale } = useI18n();

  // L'URL est la source de vérité de la vue : `/urunler?kategori=…&q=…&sayfa=…`.
  // Un lien partagé, un retour arrière ou un rechargement retrouvent la même
  // page filtrée, et le serveur peut canonicaliser ou désindexer ces vues.
  const [params, setParams] = useSearchParams();
  const slug = params.get("kategori");
  const familyParam = params.get("aile");
  const family = (FAMILIES as readonly string[]).includes(familyParam ?? "")
    ? (familyParam as Family)
    : null;
  const sortParam = params.get("sirala");
  const sort = (SORTS as readonly string[]).includes(sortParam ?? "") ? (sortParam as Sort) : null;
  const term = (params.get("q") ?? "").trim();
  const pageSizeParam = params.get("adet") ?? String(DEFAULT_PAGE_SIZE);
  const showAll = pageSizeParam === "all";
  const pageSize = showAll
    ? ALL_PAGE_SIZE
    : PAGE_SIZES.includes(Number(pageSizeParam) as (typeof PAGE_SIZES)[number])
      ? Number(pageSizeParam)
      : DEFAULT_PAGE_SIZE;
  const page = showAll ? 1 : Math.min(500, Math.max(1, Number(params.get("sayfa")) || 1));

  const [draft, setDraft] = useState(term);
  const [mobileFilters, setMobileFilters] = useState(false);

  // `setParams` est gardé dans une ref : l'effet de debounce ne doit pas être
  // relancé par un simple changement d'identité de fonction entre deux rendus.
  const setParamsRef = useRef(setParams);
  setParamsRef.current = setParams;

  // Reflète l'URL dans le champ quand elle change sans passer par la saisie
  // (retour arrière, lien partagé, réinitialisation).
  useEffect(() => setDraft(term), [term]);

  // Le champ reste local le temps de la frappe, puis l'URL est mise à jour —
  // en `replace`, pour ne pas empiler une entrée d'historique par lettre.
  useEffect(() => {
    if (draft.trim() === term) return;
    const id = window.setTimeout(() => {
      const value = draft.trim();
      setParamsRef.current(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set("q", value);
          else next.delete("q");
          next.delete("sayfa");
          return next;
        },
        { replace: true },
      );
    }, 350);
    return () => window.clearTimeout(id);
  }, [draft, term]);

  /** Met à jour un paramètre d'URL sans perdre les autres. */
  function setQuery(patch: Record<string, string | null>) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      return next;
    });
  }

  const categories = trpc.products.categories.useQuery();
  /**
   * Nom de plateforme localisé. Le catalogue porte `platform` en turc (libellé
   * historique du site d'origine) : on le rapproche du rameau de même nom pour
   * lire le nom dans la langue du visiteur, sinon on garde la valeur d'origine.
   */
  const platformLabels = useMemo(() => {
    const byName = new Map<string, string>();
    for (const c of categories.data ?? []) {
      const label = pickLocalized(c, "name", locale);
      for (const raw of [c.nameTr, c.nameFr, c.nameEn, c.nameAr, c.nameRu, c.nameUk]) {
        if (raw && !byName.has(raw)) byName.set(raw, label);
      }
    }
    return byName;
  }, [categories.data, locale]);
  const platformLabel = (value: string | null | undefined) =>
    value ? (platformLabels.get(value) ?? value) : "";
  // Poids des facettes : mêmes compteurs que le catalogue, ils ne bougent
  // qu'à une modification de fiche.
  const facets = trpc.products.facets.useQuery(undefined, { staleTime: 15 * 60 * 1000 });
  const result = trpc.products.paged.useQuery({
    categorySlug: slug,
    term: term || null,
    family,
    sort,
    page,
    pageSize,
  });

  const items = result.data?.items ?? [];
  const total = result.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const activeCategory = useMemo(
    () => categories.data?.find((c) => c.slug === slug) ?? null,
    [categories.data, slug],
  );

  // Le tri par pertinence n'a de sens qu'avec un terme ; sans recherche, la
  // liste reprend l'ordre éditorial du catalogue.
  const effectiveSort: Sort = sort ?? (term ? "pertinence" : "code");

  const activeFilters = [slug, family, term].filter(Boolean).length;

  const localeTag =
    locale === "tr"
      ? "tr-TR"
      : locale === "ar"
        ? "ar"
        : locale === "ru"
          ? "ru-RU"
          : locale === "en"
            ? "en-GB"
            : "fr-FR";

  function reset() {
    setDraft("");
    setQuery({ q: null, kategori: null, aile: null, sirala: null, sayfa: null });
  }

  const facetCount = (key: string) => facets.data?.byCategory?.[key];

  return (
    <main id="main-content" tabIndex={-1}>
      <PageHero
        crumb={t("cat.crumb")}
        title={
          <>
            {t("cat.title1")}
            <br />
            {t("cat.title2")}
          </>
        }
        sub={t("cat.sub")}
        image="/images/components.jpg"
      />

      <section className="py-10 md:py-14">
        <div className="wrap">
          {/* ── recherche ─────────────────────────────────────────────── */}
          <div className="border border-hairline bg-white p-4 md:p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="relative flex-1">
                <svg
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="search"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t("cat.search")}
                  aria-label={t("cat.search")}
                  className="input ps-9"
                  autoComplete="off"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="sort" className="sr-only">
                  {t("cat.sort")}
                </label>
                <select
                  id="sort"
                  value={effectiveSort}
                  onChange={(e) =>
                    setQuery({
                      sirala: e.target.value === "code" ? null : e.target.value,
                      sayfa: null,
                    })
                  }
                  className="input w-auto"
                >
                  {SORTS.filter((s) => s !== "pertinence" || term).map((s) => (
                    <option key={s} value={s}>
                      {t(`cat.sort${s.charAt(0).toUpperCase()}${s.slice(1)}` as "cat.sortCode")}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setMobileFilters((v) => !v)}
                  aria-expanded={mobileFilters}
                  className="btn btn--ghost btn--sm text-ink lg:hidden"
                >
                  {t("cat.facets")}
                  {activeFilters > 0 && (
                    <span className="ms-1 bg-ink px-1.5 text-[0.5625rem] text-paper">
                      {activeFilters}
                    </span>
                  )}
                </button>
              </div>
            </div>
            <p className="mt-2 text-[0.6875rem] leading-relaxed text-muted-foreground">
              {t("cat.searchScope")}
            </p>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[15rem_1fr] lg:items-start">
            {/* ── facettes ──────────────────────────────────────────────── */}
            <aside
              className={cn(
                "border border-hairline bg-white lg:sticky lg:top-24",
                mobileFilters ? "block" : "hidden lg:block",
              )}
              aria-label={t("cat.facets")}
            >
              <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
                <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">
                  {t("cat.facets")}
                </h2>
                {activeFilters > 0 && (
                  <button
                    type="button"
                    onClick={reset}
                    className="font-mono text-[0.625rem] uppercase tracking-[0.06em] text-muted-foreground underline-offset-4 hover:text-ink hover:underline"
                  >
                    {t("cat.clearFilters")}
                  </button>
                )}
              </div>

              {/* familles techniques */}
              <div className="border-b border-hairline px-4 py-4">
                <p className="mb-2 font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-muted-foreground">
                  {t("cat.family")}
                </p>
                <ul className="space-y-1">
                  <li>
                    <button
                      type="button"
                      onClick={() => setQuery({ aile: null, sayfa: null })}
                      aria-pressed={family === null}
                      className={cn(
                        "flex w-full items-baseline justify-between gap-2 text-start text-[0.8125rem] transition-colors",
                        family === null
                          ? "font-medium text-brand"
                          : "text-muted-foreground hover:text-ink",
                      )}
                    >
                      <span>{t("cat.familyAll")}</span>
                    </button>
                  </li>
                  {FAMILIES.map((f) => {
                    const n = facets.data?.byFamily?.[f];
                    return (
                      <li key={f}>
                        <button
                          type="button"
                          onClick={() => setQuery({ aile: f, sayfa: null })}
                          aria-pressed={family === f}
                          className={cn(
                            "flex w-full items-baseline justify-between gap-2 text-start text-[0.8125rem] transition-colors",
                            family === f
                              ? "font-medium text-brand"
                              : "text-muted-foreground hover:text-ink",
                          )}
                        >
                          <span>{t(`cat.cat.${f}` as "cat.cat.hydraulique")}</span>
                          {n !== undefined && (
                            <span className="font-mono text-[0.625rem] text-muted-foreground">
                              {n}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* rameaux de plateforme */}
              <div className="px-4 py-4">
                <p className="mb-2 font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-muted-foreground">
                  {t("cat.platformGroup")}
                </p>
                <ul className="max-h-72 space-y-1 overflow-y-auto pe-1">
                  <li>
                    <button
                      type="button"
                      onClick={() => setQuery({ kategori: null, sayfa: null })}
                      aria-pressed={slug === null}
                      className={cn(
                        "flex w-full items-baseline justify-between gap-2 text-start text-[0.8125rem] transition-colors",
                        slug === null
                          ? "font-medium text-brand"
                          : "text-muted-foreground hover:text-ink",
                      )}
                    >
                      <span>{t("cat.platformAll")}</span>
                    </button>
                  </li>
                  {(categories.data ?? []).map((c) => {
                    const n = facetCount(c.slug);
                    return (
                      <li key={c.slug}>
                        <button
                          type="button"
                          onClick={() => {
                            const platformName = pickLocalized(c, "name", locale);
                            window.dispatchEvent(
                              new CustomEvent("semel:platform-transition", {
                                detail: { platform: platformName },
                              }),
                            );
                            setQuery({ kategori: c.slug, sayfa: null });
                          }}
                          aria-pressed={slug === c.slug}
                          className={cn(
                            "flex w-full items-baseline justify-between gap-2 text-start text-[0.8125rem] transition-colors",
                            slug === c.slug
                              ? "font-medium text-brand"
                              : "text-muted-foreground hover:text-ink",
                          )}
                        >
                          <span className="truncate">{pickLocalized(c, "name", locale)}</span>
                          {n !== undefined && n > 0 && (
                            <span className="shrink-0 font-mono text-[0.625rem] text-muted-foreground">
                              {n}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </aside>

            {/* ── résultats ─────────────────────────────────────────────── */}
            <div>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {result.isSuccess ? (
                    <>
                      <b className="font-medium text-ink">{total.toLocaleString(localeTag)}</b>{" "}
                      {total === 1 ? t("cat.foundOne") : t("cat.foundMany")}
                    </>
                  ) : (
                    <span className="font-mono text-[0.6875rem]">{t("cat.loading")}</span>
                  )}
                </p>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{t("cat.pageSize")}</span>
                  <select
                    aria-label={t("cat.pageSize")}
                    value={showAll ? "all" : String(pageSize)}
                    onChange={(event) =>
                      setQuery({
                        adet: event.target.value === "24" ? null : event.target.value,
                        sayfa: null,
                      })
                    }
                    className="select min-h-9 border-hairline bg-white px-2 text-ink"
                  >
                    {PAGE_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                    <option value="all">{t("cat.all")}</option>
                  </select>
                </label>
                {activeFilters > 0 && (
                  <p className="font-mono text-[0.625rem] uppercase tracking-[0.06em] text-muted-foreground">
                    {activeFilters} {t("cat.filtersActive")}
                  </p>
                )}
              </div>

              {/* rappel du contexte quand il y a une recherche ou un rameau */}
              {(activeCategory || family || term) && (
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  {activeCategory && (
                    <span className="inline-flex items-center gap-1.5 border border-hairline bg-white px-2.5 py-1 text-xs text-ink">
                      {pickLocalized(activeCategory, "name", locale)}
                      <button
                        type="button"
                        onClick={() => setQuery({ kategori: null, sayfa: null })}
                        aria-label={t("cat.clearFilters")}
                        className="text-muted-foreground hover:text-ink"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {family && (
                    <span className="inline-flex items-center gap-1.5 border border-hairline bg-white px-2.5 py-1 text-xs text-ink">
                      {t(`cat.cat.${family}` as "cat.cat.hydraulique")}
                      <button
                        type="button"
                        onClick={() => setQuery({ aile: null, sayfa: null })}
                        aria-label={t("cat.clearFilters")}
                        className="text-muted-foreground hover:text-ink"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {term && (
                    <span
                      className="inline-flex items-center gap-1.5 border border-hairline bg-white px-2.5 py-1 text-xs text-ink"
                      dir="auto"
                    >
                      « {term} »
                      <button
                        type="button"
                        onClick={() => {
                          setDraft("");
                          setQuery({ q: null, sayfa: null });
                        }}
                        aria-label={t("cat.clearFilters")}
                        className="text-muted-foreground hover:text-ink"
                      >
                        ×
                      </button>
                    </span>
                  )}
                </div>
              )}

              {result.isLoading && <Spinner label={t("cat.loading")} />}

              {result.isError && (
                <ErrorNote
                  message={t("cat.error")}
                  onRetry={() => result.refetch()}
                  retryLabel={t("cat.retry")}
                />
              )}

              {result.isSuccess && items.length === 0 && (
                <EmptyState
                  title={t("cat.empty")}
                  hint={t("cat.emptyHint")}
                  action={
                    <button type="button" onClick={reset} className="btn btn--dark btn--sm">
                      {t("cat.resetAll")}
                    </button>
                  }
                />
              )}

              {items.length > 0 && (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((p, i) => (
                    <Reveal key={p.id} delay={Math.min(i, 6) * 40} className="h-full">
                      <article className="group flex h-full flex-col border border-hairline bg-white transition-shadow hover:shadow-[0_1px_0_0_var(--brand),0_12px_28px_-18px_rgba(15,23,42,0.35)]">
                        <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
                          <span className="pointer-events-none absolute start-3 top-3 z-10 bg-ink/85 px-2 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper">
                            {t(`cat.cat.${p.category}` as "cat.cat.hydraulique")}
                          </span>
                          <ProductVisual
                            key={p.imageKey}
                            src={p.imageKey}
                            alt={pickLocalized(p, "name", locale)}
                            category={p.category}
                            code={p.stockCode ?? p.code}
                            photoPendingLabel={t("cat.photoPending")}
                          />
                        </div>

                        <div className="flex flex-1 flex-col p-5">
                          <p
                            className="font-mono text-[0.625rem] tracking-[0.08em] text-brand"
                            dir="ltr"
                          >
                            {p.nsn ? `NSN ${p.nsn}` : p.code}
                          </p>
                          <h3 className="mt-2 font-display text-lg font-semibold leading-tight text-ink">
                            <Link
                              href={`/urun/${encodeURIComponent(p.stockCode ?? p.code)}`}
                              className="transition-colors hover:text-brand"
                            >
                              {pickLocalized(p, "name", locale)}
                            </Link>
                          </h3>
                          <dl className="mt-3 flex-1 space-y-1 text-xs text-muted-foreground">
                            <div className="flex gap-1.5">
                              <dt>{t("feat.platform")}</dt>
                              <dd className="font-medium text-ink">{platformLabel(p.platform)}</dd>
                            </div>
                            {p.partNumber && (
                              <div className="flex gap-1.5">
                                <dt>P/N</dt>
                                <dd className="font-medium text-ink" dir="ltr">
                                  {p.partNumber}
                                </dd>
                              </div>
                            )}
                            {p.material && (
                              <div className="flex gap-1.5">
                                <dt>{t("feat.material")}</dt>
                                <dd className="font-medium text-ink">{p.material}</dd>
                              </div>
                            )}
                            {pickLocalized(p, "spec", locale) && (
                              <div className="flex gap-1.5">
                                <dt>·</dt>
                                <dd className="line-clamp-2">{pickLocalized(p, "spec", locale)}</dd>
                              </div>
                            )}
                          </dl>

                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3">
                            <span
                              className="font-mono text-[0.625rem] text-muted-foreground"
                              dir="ltr"
                            >
                              {p.stockCode ?? p.code}
                            </span>
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/urun/${encodeURIComponent(p.stockCode ?? p.code)}`}
                                className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground hover:text-ink"
                              >
                                {t("cat.askSheet")}
                              </Link>
                              <SelectionButton productId={p.id} />
                            </div>
                          </div>
                        </div>
                      </article>
                    </Reveal>
                  ))}
                </div>
              )}

              {/* Pagination serveur : le catalogue dépasse 3 400 références. */}
              {pageCount > 1 && (
                <nav
                  className="mt-8 flex flex-wrap items-center justify-center gap-2"
                  aria-label={t("cat.pagination")}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setQuery({ sayfa: page > 2 ? String(page - 1) : null });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    disabled={page <= 1}
                    className="btn btn--ghost btn--sm disabled:opacity-40"
                  >
                    ← {t("cat.prev")}
                  </button>
                  <span className="px-3 font-mono text-xs text-muted-foreground">
                    {page} / {pageCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery({ sayfa: String(Math.min(pageCount, page + 1)) });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    disabled={page >= pageCount}
                    className="btn btn--ghost btn--sm disabled:opacity-40"
                  >
                    {t("cat.next")} →
                  </button>
                </nav>
              )}
            </div>
          </div>

          <div className="mt-12 grid grid-cols-2 gap-px border border-hairline bg-hairline md:grid-cols-4">
            {[
              { b: "2014", s: "cat.band1" as const },
              { b: "3", s: "cat.band2" as const },
              { b: "20", s: "cat.band3" as const },
              { b: "ISO", s: "cat.band4" as const },
            ].map((c) => (
              <div key={c.s} className="bg-white px-4 py-5">
                <b className="block font-display text-xl font-semibold text-ink">{c.b}</b>
                <span className="mt-1 block text-[0.6875rem] leading-snug text-muted-foreground">
                  {t(c.s)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-ink text-paper">
        <img
          src="/images/components.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/50" />
        <div className="wrap relative grid gap-8 py-14 md:grid-cols-[1.3fr_1fr] md:items-center">
          <div>
            <p className="eyebrow mb-3">{t("cat.ctaEyebrow")}</p>
            <h2 className="display text-paper">
              {t("cat.ctaTitle1")}
              <br />
              {t("cat.ctaTitle2")}
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-paper/65">
              {t("cat.ctaBody")}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/iletisim" className="btn btn--primary">
              {t("cat.ctaSend")} <span className="arw">→</span>
            </Link>
            <Link href="/kabiliyetler" className="btn btn--ghost text-paper">
              {t("cat.ctaCaps")} <span className="arw">→</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
