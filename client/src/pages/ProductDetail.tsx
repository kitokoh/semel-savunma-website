import { Link, useRoute } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { PageHero, Reveal, Spinner } from "@/components/ui-kit";
import { addToBasket } from "@/lib/basket";
import { COMPANY } from "@/content/legal";

/**
 * Fiche d'une référence du catalogue — `/urun/:code`.
 *
 * Le site d'origine publie une page par référence (`/urun/<slug>`) : NSN, P/N,
 * code stock, plateforme et demande de devis. On reprend la même structure
 * d'information, avec le code stock (ou le NSN) comme identifiant d'URL.
 */
export default function ProductDetail() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [, params] = useRoute("/urun/:code");
  const code = decodeURIComponent(params?.code ?? "");

  const detail = trpc.products.detail.useQuery({ code }, { enabled: code.length > 0 });
  const categories = trpc.products.categories.useQuery();

  if (detail.isLoading) {
    return (
      <main>
        <div className="wrap py-24">
          <Spinner label={t("cat.loading")} />
        </div>
      </main>
    );
  }

  const product = detail.data?.product ?? null;

  if (!product) {
    return (
      <main>
        <PageHero crumb={t("cat.crumb")} title={t("detail.notFound")} sub={t("detail.notFoundHint")} image="/images/components.jpg" />
        <div className="wrap py-16">
          <Link href="/urunler" className="btn btn--dark">
            {t("detail.backCatalogue")} <span className="arw">→</span>
          </Link>
        </div>
      </main>
    );
  }

  const related = detail.data?.related ?? [];
  const categoryNames = (product.categorySlugs ?? [])
    .map((slug) => categories.data?.find((c) => c.slug === slug))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const rows: { k: string; v: string }[] = [
    { k: "NSN", v: product.nsn ?? "—" },
    { k: "P/N", v: product.partNumber ?? "—" },
    { k: t("detail.stockCode"), v: product.stockCode ?? product.code },
    { k: t("feat.platform"), v: product.platform },
    { k: t("detail.family"), v: t(`cat.cat.${product.category}` as "cat.cat.hydraulique") },
  ];

  return (
    <main>
      <PageHero
        crumb={`${t("cat.crumb")} / ${product.stockCode ?? product.code}`}
        title={pickLocalized(product, "name", locale)}
        sub={pickLocalized(product, "spec", locale) || undefined}
        image="/images/components.jpg"
      />

      <section className="py-12 md:py-16">
        <div className="wrap grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          <div>
            <p className="eyebrow mb-4">{t("detail.identity")}</p>
            <dl className="divide-y divide-hairline border-y border-hairline">
              {rows.map((r) => (
                <div key={r.k} className="flex flex-wrap items-baseline justify-between gap-3 py-3">
                  <dt className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{r.k}</dt>
                  <dd className="font-mono text-sm text-ink" dir="ltr">
                    {r.v}
                  </dd>
                </div>
              ))}
            </dl>

            {categoryNames.length > 0 && (
              <>
                <p className="eyebrow mt-10 mb-3">{t("detail.categories")}</p>
                <div className="flex flex-wrap gap-2">
                  {categoryNames.map((c) => (
                    <Link
                      key={c.slug}
                      href={`/urunler?kategori=${c.slug}`}
                      className="border border-hairline bg-white px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:border-ink hover:text-ink"
                    >
                      {pickLocalized(c, "name", locale)}
                    </Link>
                  ))}
                </div>
              </>
            )}

            <div className="mt-10 border border-hairline bg-paper-2 p-6">
              <p className="eyebrow mb-2">{t("detail.noteTitle")}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{t("detail.noteBody")}</p>
            </div>
          </div>

          <aside className="border border-hairline bg-white p-6 lg:sticky lg:top-24">
            <p className="eyebrow mb-2">{t("detail.quoteEyebrow")}</p>
            <h2 className="display-sm text-ink">{t("detail.quoteTitle")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("detail.quoteBody")}</p>
            <div className="mt-6 flex flex-col gap-2">
              <Link href={`/iletisim?ref=${encodeURIComponent(product.code)}`} className="btn btn--primary w-full">
                {t("detail.requestQuote")} <span className="arw">→</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    window.location.href = "/giris";
                    return;
                  }
                  addToBasket(product.id, 1);
                  window.location.href = "/hesabim/yeni-siparis";
                }}
                className="btn btn--ghost w-full"
              >
                {t("cat.order")}
              </button>
              <a href={`mailto:${COMPANY.email}?subject=${encodeURIComponent(`RFQ ${product.nsn ?? product.code}`)}`} className="btn btn--ghost w-full" dir="ltr">
                {COMPANY.email}
              </a>
            </div>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="border-t border-hairline bg-paper-2 py-14 md:py-20">
          <div className="wrap">
            <p className="eyebrow mb-2">{t("detail.relatedEyebrow")}</p>
            <h2 className="display text-ink">{t("detail.relatedTitle")}</h2>
            <div className="mt-8 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p, i) => (
                <Reveal key={p.id} delay={i * 40}>
                  <Link href={`/urun/${encodeURIComponent(p.stockCode ?? p.code)}`} className="group flex h-full flex-col bg-white p-5 transition-colors hover:bg-paper">
                    <span className="font-mono text-[0.625rem] tracking-[0.08em] text-brass" dir="ltr">
                      NSN {p.nsn ?? "—"}
                    </span>
                    <h3 className="mt-2 flex-1 font-display text-base font-semibold leading-tight text-ink">
                      {pickLocalized(p, "name", locale)}
                    </h3>
                    <span className="mt-3 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground group-hover:text-ink">
                      {t("detail.open")} →
                    </span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-hairline py-10">
        <div className="wrap">
          <Link href="/urunler" className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground hover:text-ink">
            ← {t("detail.backCatalogue")}
          </Link>
        </div>
      </section>
    </main>
  );
}
