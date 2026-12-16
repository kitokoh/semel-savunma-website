import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, Spinner } from "@/components/ui-kit";
import { play } from "@/lib/sound";
import { cn } from "@/lib/utils";

/**
 * Blog d'entreprise : liste éditoriale.
 *
 * Le contenu vient de la base (Admin → Blog) ; cette page ne fait que la mise
 * en forme. Trois choix de lecture :
 *   • l'URL porte les filtres (`?rubrique=…&q=…`), donc un lien partagé ou un
 *     retour arrière retrouve la même vue ;
 *   • l'article à la une occupe une carte large, les autres une grille de trois
 *     — le regard sait où commencer ;
 *   • la recherche filtre côté serveur, jamais sur la seule page affichée.
 */
export default function Blog() {
  const { t, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const category = params.get("rubrique") ?? "";
  const tag = params.get("etiquette") ?? "";
  const term = params.get("q") ?? "";
  const [draft, setDraft] = useState(term);

  useEffect(() => setDraft(term), [term]);

  const query = trpc.blog.list.useQuery({ locale, category: category || undefined, tag: tag || undefined, search: term || undefined });

  const posts = query.data?.posts ?? [];
  const categories = query.data?.categories ?? [];
  const featured = useMemo(() => posts.find((p) => p.featured) ?? posts[0] ?? null, [posts]);
  const rest = useMemo(() => posts.filter((p) => p.id !== featured?.id), [posts, featured]);

  const setParam = (key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  };

  // Recherche différée : on ne filtre pas à chaque frappe.
  useEffect(() => {
    if (draft.trim() === term) return;
    const id = window.setTimeout(() => setParam("q", draft.trim()), 350);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, term]);

  const dateOf = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(locale === "ar" ? "ar" : `${locale}-${locale.toUpperCase()}`, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "";

  return (
    <>
      <PageHero
        crumb={t("nav.home")}
        title={t("blog.title")}
        sub={t("blog.sub")}
        image="/images/warehouse.jpg"
      />

      <section className="wrap py-10 md:py-14">
        {/* Filtres : rubriques + recherche. */}
        <div className="mb-8 flex flex-col gap-4 border-b border-hairline pb-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("blog.category")}>
            <button
              type="button"
              onClick={() => {
                setParam("rubrique", "");
                play("toggle");
              }}
              aria-pressed={!category}
              className={cn("btn btn--sm", !category ? "btn--dark" : "btn--ghost")}
            >
              {t("blog.allCategories")}
            </button>
            {categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => {
                  setParam("rubrique", category === c.slug ? "" : c.slug);
                  play("toggle");
                }}
                aria-pressed={category === c.slug}
                className={cn("btn btn--sm", category === c.slug ? "btn--dark" : "btn--ghost")}
              >
                {c.name}
                <span className="ms-1.5 font-mono text-[0.625rem] opacity-60">{c.count}</span>
              </button>
            ))}
            {tag && (
              <button type="button" onClick={() => setParam("etiquette", "")} className="btn btn--sm btn--ghost">
                #{tag} ×
              </button>
            )}
          </div>

          <label className="relative block w-full md:w-72">
            <span className="sr-only">{t("blog.search")}</span>
            <input
              type="search"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("blog.searchPh")}
              className="h-10 w-full rounded-sm border border-hairline bg-white ps-9 pe-3 text-sm text-ink outline-none transition focus:border-brand"
            />
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </label>
        </div>

        {query.isLoading && <Spinner label={t("blog.list")} />}

        {!query.isLoading && posts.length === 0 && (
          <div className="border border-dashed border-hairline bg-paper-2/40 px-6 py-16 text-center">
            <p className="display-sm text-ink">{term || category ? t("blog.searchEmpty") : t("blog.empty")}</p>
            <p className="mt-2 text-sm text-muted-foreground">{t("blog.emptyHint")}</p>
            {(term || category || tag) && (
              <button type="button" onClick={() => setParams(new URLSearchParams())} className="btn btn--ghost btn--sm mt-6">
                {t("blog.allCategories")}
              </button>
            )}
          </div>
        )}

        {featured && (
          <Reveal className="mb-10">
            <Link
              href={`/blog/${featured.slug}`}
              className="group grid overflow-hidden border border-hairline bg-white shadow-[0_1px_0_rgba(13,17,23,0.04)] md:grid-cols-[1.15fr_1fr]"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-ink md:aspect-auto">
                {featured.coverUrl ? (
                  <img
                    src={featured.coverUrl}
                    alt=""
                    loading="eager"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="grid h-full place-items-center bg-ink">
                    <img src="/images/logo-semel-mark.png" alt="" className="h-16 w-16 opacity-70" />
                  </div>
                )}
                <span className="absolute start-4 top-4 border border-brand/40 bg-ink/85 px-2 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-brand-soft backdrop-blur">
                  {t("blog.featured")}
                </span>
              </div>
              <div className="flex flex-col justify-center gap-4 p-6 md:p-9">
                <div className="flex flex-wrap items-center gap-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                  {featured.category && <span className="text-brand">{featured.category.name}</span>}
                  <time dateTime={featured.publishedAt ?? undefined}>{dateOf(featured.publishedAt)}</time>
                  <span aria-hidden="true">·</span>
                  <span>
                    {featured.readingMinutes} {t("blog.readMin")}
                  </span>
                </div>
                <h2 className="display text-ink transition-colors group-hover:text-brand-navy">{featured.title}</h2>
                <p className="lead line-clamp-3">{featured.excerpt}</p>
                <span className="mt-1 inline-flex items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-brand">
                  {t("blog.readMore")} <span aria-hidden="true">→</span>
                </span>
              </div>
            </Link>
          </Reveal>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((post, index) => (
            <Reveal key={post.id} delay={Math.min(index, 6) * 60}>
              <article className="group flex h-full flex-col border border-hairline bg-white transition-colors hover:border-ink/25">
                <Link href={`/blog/${post.slug}`} className="flex h-full flex-col">
                  <div className="relative aspect-[16/9] overflow-hidden bg-paper-2">
                    {post.coverUrl ? (
                      <img
                        src={post.coverUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="grid h-full place-items-center bg-ink">
                        <img src="/images/logo-semel-mark.png" alt="" className="h-10 w-10 opacity-70" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {post.category && <span className="text-brand">{post.category.name}</span>}
                      <time dateTime={post.publishedAt ?? undefined}>{dateOf(post.publishedAt)}</time>
                    </div>
                    <h3 className="display-sm text-ink transition-colors group-hover:text-brand-navy">{post.title}</h3>
                    <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                    <div className="mt-auto flex items-center justify-between pt-2 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
                      <span>
                        {post.readingMinutes} {t("blog.readMin")}
                      </span>
                      <span className="text-brand opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
