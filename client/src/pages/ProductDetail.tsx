import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { useMemo, useState } from "react";
import { addToBasket, isInBasket } from "@/lib/basket";
import { Link, useRoute } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, pickLocalized, useCompany, localeTagOf } from "@/i18n/I18nProvider";
import { INC_TRANSLATIONS, translateTrDate } from "@/content/inc-translations";
import { PageHero, Reveal, Spinner } from "@/components/ui-kit";
import { ProductZoom } from "@/components/ProductZoom";
import { SelectionButton } from "@/components/SelectionButton";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { COMPANY } from "@/content/legal";
import { ProductVisual } from "@/components/ProductVisual";

/**
 * Fiche d'une référence du catalogue — `/urun/:code`.
 *
 * Le site d'origine publie une page par référence (`/urun/<slug>`) : NSN, P/N,
 * code stock, plateforme et demande de devis. On reprend la même structure
 * d'information, avec le code stock (ou le NSN) comme identifiant d'URL.
 */
// Index INC construit une fois pour toutes (393 entrées).
const INC_INDEX = new Map(INC_TRANSLATIONS.map((row) => [row.raw.trim(), row]));

export default function ProductDetail() {

  // Coordonnées saisies dans Admin → Réglages, repli sur les constantes.
  const { read } = useCompany();
  const email = read("contact.email", COMPANY.email);  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [, params] = useRoute("/urun/:code");
  const code = decodeURIComponent(params?.code ?? "");

  const detail = trpc.products.detail.useQuery({ code }, { enabled: code.length > 0 });
  const categories = trpc.products.categories.useQuery();
  const favIds = trpc.products.favoriteIds.useQuery(undefined, { enabled: Boolean(user) });
  // Photos ajoutées depuis l'admin pour cette référence : la médiathèque les
  // range dans `produit-<code>`, en plus de l'image principale de la fiche.
  const media = trpc.cms.publicMedia.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const [photo, setPhoto] = useState<string | null>(null);
  const toggleFav = trpc.products.toggleFavorite.useMutation({ onSuccess: () => favIds.refetch() });

  /**
   * Nom de plateforme localisé. Le catalogue porte `platform` en turc (libellé
   * historique du site d'origine) ; les rameaux portent le nom dans les quatre
   * langues, on le rapproche pour l'afficher dans la langue du visiteur.
   * Déclaré avec les autres hooks : un `useMemo` après les retours anticipés
   * ci-dessous changeait l'ordre des hooks et cassait la fiche.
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
  const platformLabel = (value: string | null | undefined) => (value ? platformLabels.get(value) ?? value : "");

  /**
   * Libellé d'attribut technique traduit. Les attributs viennent du catalogue
   * d'origine et portent leur libellé en turc (« Tedarik Grubu (FSG) »…) : sur
   * une fiche française ou arabe, ils restaient turcs. On les rapproche par
   * leur préfixe normalisé ; un libellé inconnu s'affiche tel quel plutôt que
   * d'être masqué.
   */
  const attributeLabel = (raw: string): string => {
    const key = raw
      .toLowerCase()
      .replace(/[ıİ]/g, "i")
      .replace(/ş/g, "s")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .trim();
    if (key.startsWith("tedarik grubu") || key.includes("(fsg)")) return t("detail.attrFsg");
    if (key.startsWith("nsn atamas") || key.startsWith("nsn atama")) return t("detail.attrNsnAssigned");
    if (key.startsWith("niin")) return t("detail.attrNiin");
    if (key.startsWith("urun adi kodu") || key.startsWith("öğe adi kodu") || key.startsWith("oge adi kodu")) return t("detail.attrInc");
    if (key.startsWith("kafes kodu") || key.startsWith("cage")) return t("detail.attrCage");
    if (key.startsWith("uretici")) return t("detail.attrManufacturer");
    if (key.startsWith("parca numarasi")) return t("detail.attrPartNumber");
    return raw;
  };

  // Les valeurs INC arrivent de la base en turc : "22602 ( GÖRME, SONSUZLUK )".
  // On ne traduit que la désignation, le code reste identique.
  const attributeValue = (raw: string): string => {
    if (!raw) return raw;
    if (locale === "tr") return raw;
    const hit = INC_INDEX.get(raw.trim());
    if (!hit) return raw;
    return locale === "ru" ? hit.ru : hit.en;
  };

  // Les dates d'attribution NSN sont aussi stockées en turc ("15 NISAN 1974").
  const attributeValueI18n = (label: string, value: string): string => {
    if (locale === "tr") return value;
    const l = label.toLowerCase();
    if (l.startsWith("nsn atama") || l.includes("nsn assignment")) return translateTrDate(value, locale);
    return attributeValue(value);
  };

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
  const isFav = Boolean(product && favIds.data?.includes(product.id));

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

  const folder = `produit-${product.stockCode ?? product.code}`;
  const gallery = [
    ...(product.imageKey ? [{ url: product.imageKey, label: pickLocalized(product, "name", locale) }] : []),
    ...((media.data ?? [])
      .filter((m) => m.folder === folder && m.url !== product.imageKey)
      .map((m) => ({ url: m.url, label: pickLocalized(m.alt, "alt", locale) || m.filename }))),
  ];
  for (const url of product.otherPhotos ?? []) {
    if (!gallery.some(item => item.url === url)) gallery.push({url, label:pickLocalized(product, "name", locale)});
  }
  const shown = photo ?? gallery[0]?.url ?? null;
  const shareTitle = pickLocalized(product, "name", locale);
  const shareLabel = t("blog.shareWhatsapp");
  const sharePath = `/${locale}/urun/${encodeURIComponent(product.stockCode || product.code)}`;
  const shareUrl = new URL(sharePath, typeof window === "undefined" ? "https://semelsavunma.com" : window.location.origin);
  // A stable URL per cover lets a new photo refresh old previews. The
  // canonical URL remains independent of this sharing-only query string.
  const version = (product.imageKey || "catalogue").split("/").pop()?.split(/[?#]/)[0];
  shareUrl.searchParams.set("photo", version || "catalogue");
  const shareText = [shareTitle, product.nsn ? "NSN " + product.nsn : product.code, shareUrl.href].join("\n");

  const video = (url: string|null) => media.data?.some(m=>m.url===url && m.contentType==="video/mp4");
  const publicPrice = product.publicPrice ?? null;
  const minOrder = Math.max(1, product.minOrderQty ?? 1);
  const rows: { k: string; v: string }[] = [
    ...(product.nsn ? [{ k: "NSN", v: product.nsn }] : []),
    ...(product.partNumber ? [{ k: "P/N", v: product.partNumber }] : []),
    { k: t("detail.stockCode"), v: product.stockCode ?? product.code },
    { k: t("feat.platform"), v: platformLabel(product.platform) },
    { k: t("detail.family"), v: t(`cat.cat.${product.category}` as "cat.cat.hydraulique") },
    { k: t("detail.minOrder"), v: minOrder === 1 ? `1 — ${t("detail.sampleLabel")}` : String(minOrder) },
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
            <figure className="mb-4 border border-hairline bg-white p-4">
              {shown && video(shown) ? (
                <video key={shown} src={shown} controls playsInline preload="metadata" className="aspect-square w-full rounded-xl bg-ink object-contain" />
              ) : (
                <ProductZoom
                  src={shown}
                  alt={pickLocalized(product, "name", locale)}
                  category={product.category}
                  code={product.stockCode ?? product.code}
                  labels={{
                    title: t("detail.lightbox"),
                    close: t("detail.zoomClose"),
                    zoomIn: t("detail.zoomIn"),
                    zoomOut: t("detail.zoomOut"),
                    reset: t("detail.lightboxReset"),
                    hint: t("detail.lightboxHint"),
                    zoomHint: t("detail.zoomHint"),
                    photoPending: t("cat.photoPending"),
                  }}
                />
              )}
            </figure>

            {gallery.length > 1 && (
              <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label={t("detail.gallery")}>
                {gallery.map((g, i) => (
                  <button
                    key={`${g.url}-${i}`}
                    type="button"
                    onClick={() => setPhoto(g.url)}
                    aria-pressed={shown === g.url}
                    aria-label={g.label}
                    className={cn(
                      "h-16 w-16 border bg-white p-1 transition duration-200 hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0",
                      shown === g.url ? "border-brand" : "border-hairline hover:border-ink/40",
                    )}
                  >
                    {video(g.url) ? <span>▶ MP4</span> : <MagnifiedPhoto src={g.url} alt="" className="h-full w-full object-contain" loading="lazy" />}
                  </button>
                ))}
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="eyebrow">{t("detail.identity")}</p>
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank"
                rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-emerald-700/30 px-3 py-2 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2">
                <MessageCircle aria-hidden="true" size={17}/>{shareLabel}
              </a>
            </div>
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

            {(product.alternates ?? []).length > 0 && (
              <>
                <p className="eyebrow mt-10 mb-3">{t("detail.alternates")}</p>
                <ul className="flex flex-wrap gap-2">
                  {product.alternates.map((ref) => (
                    <li
                      key={ref}
                      className="border border-hairline bg-white px-2.5 py-1 font-mono text-[0.6875rem] text-ink"
                      dir="ltr"
                    >
                      {ref}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {product.attributes && product.attributes.length > 0 && (
              <>
                <p className="eyebrow mt-10 mb-3">{t("detail.attributes")}</p>
                <dl className="divide-y divide-hairline border-y border-hairline">
                  {product.attributes.map((attribute, i) => (
                    <div key={`${attribute.label}-${i}`} className="flex flex-wrap items-baseline justify-between gap-3 py-2.5">
                      <dt className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {attributeLabel(attribute.label)}
                      </dt>
                      <dd className="font-mono text-sm text-ink" dir="ltr">
                        {attributeValueI18n(attribute.label, attribute.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </>
            )}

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
            {publicPrice && (
              <div className="mt-5 border border-hairline bg-paper-2 p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs text-muted-foreground">{t("detail.price")}</span>
                  <span className="font-mono text-lg font-semibold text-ink" dir="ltr">{publicPrice.amount} {publicPrice.currency}</span>
                </div>
                {minOrder > 1 && (
                  <div className="mt-2 border-t border-hairline pt-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">{t("detail.sampleLabel")}</span>
                      {publicPrice.sampleAmount ? (
                        <span className="font-mono text-sm font-semibold text-ink" dir="ltr">{publicPrice.sampleAmount} {publicPrice.currency}</span>
                      ) : (
                        <span className="text-xs text-ink">{t("detail.sampleOnRequest")}</span>
                      )}
                    </div>
                    <p className="mt-2 text-[0.6875rem] leading-relaxed text-muted-foreground">{t("detail.sampleSingleNote")}</p>
                    {!publicPrice.sampleAmount && (
                      <Link href="/hesabim/yeni-siparis?quote=1" onClick={() => { if (!isInBasket(product.id)) addToBasket(product.id, 1); }} className="mt-2 inline-block text-sm font-medium text-brand underline underline-offset-4">
                        {t("detail.sampleRequestCta")} <span className="arw">→</span>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="mt-6 flex flex-col gap-2">
              <Link href="/hesabim/yeni-siparis?quote=1" className="btn btn--primary w-full"
                onClick={() => { if (!isInBasket(product.id)) addToBasket(product.id, 1); }}>
                {t("detail.requestQuote")} <span className="arw">→</span>
              </Link>
              <SelectionButton productId={product.id} className="w-full" />
              {user && (
                <button
                  type="button"
                  onClick={() => toggleFav.mutate({ productId: product.id, on: !isFav })}
                  disabled={toggleFav.isPending}
                  aria-pressed={isFav}
                  className={cn("btn w-full", isFav ? "btn--dark" : "btn--ghost")}
                >
                  {isFav ? t("fav.remove") : t("fav.add")}
                </button>
              )}
              {toggleFav.isError && (
                <p className="text-[0.6875rem] text-destructive" role="status">
                  {toggleFav.error.message || t("adm.error")}
                </p>
              )}
              <a href={`mailto:${email}?subject=${encodeURIComponent(`RFQ ${product.nsn ?? product.code}`)}`} className="btn btn--ghost w-full" dir="ltr">
                {email}
              </a>
            </div>
          </aside>
        </div>
      </section>

      <ProductReviews productId={product.id} />

      {related.length > 0 && (
        <section className="border-t border-hairline bg-paper-2 py-14 md:py-20">
          <div className="wrap">
            <p className="eyebrow mb-2">{t("detail.relatedEyebrow")}</p>
            <h2 className="display text-ink">{t("detail.relatedTitle")}</h2>
            <div className="mt-8 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p, i) => (
                <Reveal key={p.id} delay={i * 40}>
                  <Link href={`/urun/${encodeURIComponent(p.stockCode ?? p.code)}`} className="group flex h-full flex-col bg-white transition-colors hover:bg-paper">
                    <div className="aspect-[16/10] overflow-hidden border-b border-hairline bg-paper-2">
                      <ProductVisual src={p.imageKey} alt={pickLocalized(p, "name", locale)} category={p.category} code={p.stockCode ?? p.code} photoPendingLabel={t("cat.photoPending")} />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                    <span className="font-mono text-[0.625rem] tracking-[0.08em] text-brand" dir="ltr">
                      NSN {p.nsn ?? "—"}
                    </span>
                    <h3 className="mt-2 flex-1 font-display text-base font-semibold leading-tight text-ink">
                      {pickLocalized(p, "name", locale)}
                    </h3>
                    <span className="mt-3 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground group-hover:text-ink">
                      {t("detail.open")} →
                    </span>
                    </div>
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

/**
 * Onglet « Avis » de la fiche, repris du site d'origine (« Yorumlar »).
 * Les avis sont publiés immédiatement ; l'administration peut les masquer.
 */
function ProductReviews({ productId }: { productId: string }) {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const reviews = trpc.products.reviews.useQuery({ productId });
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [sent, setSent] = useState(false);

  const addReview = trpc.products.addReview.useMutation({
    onSuccess: () => {
      setSent(true);
      setBody("");
      setRating(5);
      void utils.products.reviews.invalidate({ productId });
    },
  });

  const rows = reviews.data ?? [];
  const average = rows.length > 0 ? (rows.reduce((n, r) => n + r.rating, 0) / rows.length).toFixed(1) : null;

  return (
    <section className="border-t border-hairline bg-paper-2 py-14 md:py-20">
      <div className="wrap grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div>
          <p className="eyebrow mb-2">{t("rev.eyebrow")}</p>
          <h2 className="display-sm text-ink">{t("rev.title")}</h2>
          {average && (
            <p className="mt-2 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground" dir="ltr">
              {"★".repeat(Math.round(Number(average)))} {average} / 5 · {rows.length}
            </p>
          )}

          {reviews.isLoading && <p className="mt-6 text-sm text-muted-foreground">…</p>}

          {reviews.isSuccess && rows.length === 0 && (
            <p className="mt-6 text-sm text-muted-foreground">{t("rev.empty")}</p>
          )}

          {rows.length > 0 && (
            <ul className="mt-6 divide-y divide-hairline border-y border-hairline">
              {rows.map((r) => (
                <li key={r.id} className="py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{r.authorName}</p>
                    <p className="font-mono text-[0.625rem] text-muted-foreground">
                      {new Date(r.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                    </p>
                  </div>
                  <p className="mt-1 text-[0.75rem] text-brand" aria-label={`${r.rating} / 5`}>
                    {"★".repeat(r.rating)}
                    <span className="text-hairline">{"★".repeat(5 - r.rating)}</span>
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="border border-hairline bg-white p-6">
          <h3 className="font-display text-lg font-semibold text-ink">{t("rev.formTitle")}</h3>
          {!user ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {t("rev.login")}{" "}
              <Link href="/giris" className="underline decoration-brand underline-offset-4 hover:text-ink">
                {t("nav.login")}
              </Link>
            </p>
          ) : (
            <form
              className="mt-4 flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                addReview.mutate({ productId, rating, body });
              }}
            >
              <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {t("rev.rating")}
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="input mt-1"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {"★".repeat(n)} ({n}/5)
                    </option>
                  ))}
                </select>
              </label>
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t("rev.bodyPh")}
                aria-label={t("rev.formTitle")}
                className="input"
              />
              <button type="submit" className="btn btn--primary" disabled={addReview.isPending}>
                {t("rev.submit")}
              </button>
              <p className="text-[0.6875rem] leading-snug text-muted-foreground" role="status">
                {sent ? t("rev.thanks") : t("rev.formHint")}
              </p>
              {addReview.isError && (
                <p className="text-[0.6875rem] text-red-600">{addReview.error.message}</p>
              )}
            </form>
          )}
        </aside>
      </div>
    </section>
  );
}
