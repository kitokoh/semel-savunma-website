import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, ErrorNote, PageHero, Reveal, Spinner } from "@/components/ui-kit";
import { addToBasket } from "@/lib/basket";
import { cn } from "@/lib/utils";

const CATEGORIES = ["mecanique", "hydraulique", "electromecanique", "electronique", "structure"] as const;

export default function Products() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [cat, setCat] = useState<string>("all");
  const [term, setTerm] = useState("");
  const [added, setAdded] = useState<string | null>(null);

  const products = trpc.products.list.useQuery();

  const filtered = useMemo(() => {
    const rows = products.data ?? [];
    const q = term.trim().toLowerCase();
    return rows.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (!q) return true;
      return [p.code, p.nsn, p.platform, p.nameFr, p.nameTr, p.nameAr, p.material]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [products.data, cat, term]);

  const counts = useMemo(() => {
    const rows = products.data ?? [];
    const out: Record<string, number> = { all: rows.length };
    for (const c of CATEGORIES) out[c] = rows.filter((p) => p.category === c).length;
    return out;
  }, [products.data]);

  function onOrder(productId: string) {
    if (!user) {
      navigate("/giris");
      return;
    }
    addToBasket(productId, 1);
    setAdded(productId);
    window.setTimeout(() => setAdded(null), 1800);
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
                  {filtered.length} {t("cat.count")}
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
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder={t("cat.search")}
                  aria-label={t("cat.search")}
                  className="input ps-9"
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label={t("cat.filterEyebrow")}>
            <button
              type="button"
              onClick={() => setCat("all")}
              aria-pressed={cat === "all"}
              className={cn(
                "border px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                cat === "all" ? "border-ink bg-ink text-paper" : "border-hairline bg-white text-muted-foreground hover:border-ink/40",
              )}
            >
              {t("cat.all")} <span className="opacity-60">{counts.all}</span>
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={cn(
                  "border px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                  cat === c ? "border-ink bg-ink text-paper" : "border-hairline bg-white text-muted-foreground hover:border-ink/40",
                )}
              >
                {t(`cat.cat.${c}` as "cat.cat.hydraulique")} <span className="opacity-60">{counts[c] ?? 0}</span>
              </button>
            ))}
          </div>

          {products.isLoading && <Spinner label={t("cat.loading")} />}

          {products.isError && (
            <ErrorNote message={t("cat.error")} onRetry={() => products.refetch()} retryLabel={t("cat.retry")} />
          )}

          {products.isSuccess && filtered.length === 0 && (
            <EmptyState
              title={t("cat.empty")}
              hint={t("cat.emptyHint")}
              action={
                <button
                  type="button"
                  onClick={() => {
                    setCat("all");
                    setTerm("");
                  }}
                  className="btn btn--dark btn--sm"
                >
                  {t("cat.reset")}
                </button>
              }
            />
          )}

          {filtered.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p, i) => (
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
                      <p className="font-mono text-[0.625rem] tracking-[0.08em] text-brass" dir="ltr">
                        NSN {p.nsn ?? "—"}
                      </p>
                      <h3 className="mt-2 font-display text-lg font-semibold leading-tight text-ink">
                        {pickLocalized(p, "name", locale)}
                      </h3>
                      <dl className="mt-3 flex-1 space-y-1 text-xs text-muted-foreground">
                        <div className="flex gap-1.5">
                          <dt>{t("feat.platform")}</dt>
                          <dd className="font-medium text-ink">{p.platform}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt>{t("feat.material")}</dt>
                          <dd className="font-medium text-ink">{p.material ?? "—"}</dd>
                        </div>
                        {pickLocalized(p, "spec", locale) && (
                          <div className="flex gap-1.5">
                            <dt>·</dt>
                            <dd>{pickLocalized(p, "spec", locale)}</dd>
                          </div>
                        )}
                      </dl>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3">
                        <span className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                          {p.code}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/iletisim?ref=${encodeURIComponent(p.code)}`}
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
        <img src="/images/components.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-20" />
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
