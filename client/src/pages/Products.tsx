import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, ErrorNote, PageHero, Reveal, Spinner } from "@/components/ui-kit";
import { addToBasket } from "@/lib/basket";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 24;

export default function Products() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  // L'URL est la source de vérité de la vue : `/urunler?kategori=…&q=…&sayfa=…`.
  // Un lien partagé, un retour arrière ou un rechargement retrouvent la même
  // page filtrée, et le serveur peut canonicaliser ou désindexer ces vues.
  const [params, setParams] = useSearchParams();
  const slug = params.get("kategori");
  const term = (params.get("q") ?? "").trim();
  const page = Math.min(500, Math.max(1, Number(params.get("sayfa")) || 1));

  const [draft, setDraft] = useState(term);
  const [added, setAdded] = useState<string | null>(null);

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
  const result = trpc.products.paged.useQuery({
    categorySlug: slug,
    term: term || null,
    page,
    pageSize: PAGE_SIZE,
  });

  const items = result.data?.items ?? [];
  const total = result.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const activeCategory = useMemo(
    () => categories.data?.find((c) => c.slug === slug) ?? null,
    [categories.data, slug],
  );

  function onOrder(productId: string) {
    if (!user) {
      navigate("/giris");
      return;
    }
    addToBasket(productId, 1);
    setAdded(productId);
    window.setTimeout(() => setAdded(null), 1800);
  }

  function reset() {
    setDraft("");
    setQuery({ q: null, kategori: null, sayfa: null });
  }

  return (
    <main>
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

      <section className="py-12 md:py-16">
        <div className="wrap">
          <div className="mb-8 grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
            <div>
              <p className="eyebrow mb-2">{t("cat.filterEyebrow")}</p>
              <h2 className="display text-ink">
                {t("cat.filterTitle1")}
                <br />
                {t("cat.filterTitle2")}
              </h2>
            </div>
            <div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("cat.filterLead")}{" "}
                <b className="text-ink">
                  {total.toLocaleString(locale === "ar" ? "ar-EG" : locale === "tr" ? "tr-TR" : "fr-FR")}{" "}
                  {t("cat.count")}
                </b>
              </p>
              <div className="relative mt-3">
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
            </div>
          </div>

          {/* Filtres par rameau de plateforme — les 20 catégories du site d'origine.
              Sélecteur natif sur mobile (20 puces débordaient sur trois écrans),
              puces sur `sm` et au-delà. */}
          <div className="mb-4 sm:hidden">
            <label className="mb-1 block text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
              {t("cat.filterEyebrow")}
            </label>
            <select
              value={slug ?? ""}
              onChange={(e) => setQuery({ kategori: e.target.value || null, sayfa: null })}
              className="input"
            >
              <option value="">{t("cat.all")}</option>
              {(categories.data ?? []).map((c) => (
                <option key={c.slug} value={c.slug}>
                  {pickLocalized(c, "name", locale)}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-8 hidden flex-wrap gap-2 sm:flex" role="group" aria-label={t("cat.filterEyebrow")}>
            <button
              type="button"
              onClick={() => setQuery({ kategori: null, sayfa: null })}
              aria-pressed={slug === null}
              className={cn(
                "border px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                slug === null
                  ? "border-ink bg-ink text-paper"
                  : "border-hairline bg-white text-muted-foreground hover:border-ink/40",
              )}
            >
              {t("cat.all")}
            </button>
            {(categories.data ?? []).map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setQuery({ kategori: c.slug, sayfa: null })}
                aria-pressed={slug === c.slug}
                className={cn(
                  "border px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                  slug === c.slug
                    ? "border-ink bg-ink text-paper"
                    : "border-hairline bg-white text-muted-foreground hover:border-ink/40",
                )}
              >
                {pickLocalized(c, "name", locale)}
              </button>
            ))}
          </div>

          {activeCategory && (
            <p className="mb-6 border-s-2 border-brand ps-3 text-sm text-muted-foreground">
              <b className="text-ink">{pickLocalized(activeCategory, "name", locale)}</b> — {t("cat.scope")}
            </p>
          )}

          {result.isLoading && <Spinner label={t("cat.loading")} />}

          {result.isError && (
            <ErrorNote message={t("cat.error")} onRetry={() => result.refetch()} retryLabel={t("cat.retry")} />
          )}

          {result.isSuccess && items.length === 0 && (
            <EmptyState
              title={t("cat.empty")}
              hint={t("cat.emptyHint")}
              action={
                <button type="button" onClick={reset} className="btn btn--dark btn--sm">
                  {t("cat.reset")}
                </button>
              }
            />
          )}

          {items.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p, i) => (
                <Reveal key={p.id} delay={Math.min(i, 6) * 40} className="h-full">
                  <article className="group flex h-full flex-col border border-hairline bg-white">
                    <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
                      <span className="absolute start-3 top-3 z-10 bg-ink/85 px-2 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper">
                        {t(`cat.cat.${p.category}` as "cat.cat.hydraulique")}
                      </span>
                      {p.imageKey && (
                        <img
                          src={p.imageKey}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <p className="font-mono text-[0.625rem] tracking-[0.08em] text-brand" dir="ltr">
                        NSN {p.nsn ?? "—"}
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
                          <dd className="font-medium text-ink">{p.platform}</dd>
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
                            <dd>{pickLocalized(p, "spec", locale)}</dd>
                          </div>
                        )}
                      </dl>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3">
                        <span className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                          {p.stockCode ?? p.code}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/urun/${encodeURIComponent(p.stockCode ?? p.code)}`}
                            className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground hover:text-ink"
                          >
                            {t("cat.askSheet")}
                          </Link>
                          <button
                            type="button"
                            onClick={() => onOrder(p.id)}
                            className={cn("btn btn--sm", added === p.id ? "btn--dark" : "btn--primary")}
                          >
                            {added === p.id ? t("acc.added") : t("cat.order")}
                          </button>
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
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label={t("cat.pagination")}>
              <button
                type="button"
                onClick={() => setQuery({ sayfa: page > 2 ? String(page - 1) : null })}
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
                onClick={() => setQuery({ sayfa: String(Math.min(pageCount, page + 1)) })}
                disabled={page >= pageCount}
                className="btn btn--ghost btn--sm disabled:opacity-40"
              >
                {t("cat.next")} →
              </button>
            </nav>
          )}

          <div className="mt-12 grid grid-cols-2 gap-px border border-hairline bg-hairline md:grid-cols-4">
            {[
              { b: "2014", s: "cat.band1" as const },
              { b: "3", s: "cat.band2" as const },
              { b: "20", s: "cat.band3" as const },
              { b: "ISO", s: "cat.band4" as const },
            ].map((c) => (
              <div key={c.s} className="bg-white px-4 py-5">
                <b className="block font-display text-xl font-semibold text-ink">{c.b}</b>
                <span className="mt-1 block text-[0.6875rem] leading-snug text-muted-foreground">{t(c.s)}</span>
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
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-paper/65">{t("cat.ctaBody")}</p>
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
