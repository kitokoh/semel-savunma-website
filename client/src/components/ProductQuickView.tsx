import { useState } from "react";
import { X, ZoomIn } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ProductVisual } from "@/components/ProductVisual";
import { Spinner } from "@/components/ui-kit";

/** Fiche légère consultable depuis les commandes sans quitter le portail. */
export function ProductQuickView({ code, onClose }: { code: string | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const [zoom, setZoom] = useState(false);
  const detail = trpc.products.detail.useQuery({ code: code ?? "" }, { enabled: Boolean(code) });
  if (!code) return null;

  const product = detail.data?.product;
  const name = product ? pickLocalized(product, "name", locale) : code;
  const spec = product ? pickLocalized(product, "spec", locale) : null;

  return (
    <>
      <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={name}>
        <button type="button" className="absolute inset-0 bg-ink/70" onClick={onClose} aria-label={t("adm.close")} />
        <section className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto border border-hairline bg-white p-4 text-ink shadow-2xl sm:p-6">
          <header className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow">{t("detail.identity")}</p>
              <h2 className="mt-1 truncate font-display text-xl font-semibold sm:text-2xl">{name}</h2>
              <p className="mt-1 font-mono text-xs text-brand" dir="ltr">{product?.code ?? code}</p>
            </div>
            <button type="button" onClick={onClose} aria-label={t("adm.close")} className="flex h-10 w-10 shrink-0 items-center justify-center border border-hairline hover:border-brand hover:text-brand">
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </header>

          {detail.isLoading && <Spinner label={t("cat.loading")} />}
          {detail.isError && <p role="alert" className="border border-destructive/30 bg-destructive/5 p-4 text-sm">{t("detail.notFoundHint")}</p>}
          {product && (
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div>
                <button type="button" className="group relative block aspect-square w-full overflow-hidden border border-hairline bg-paper-2 text-start" onClick={() => product.imageKey && setZoom(true)} aria-label={t("detail.zoom")}>
                  <ProductVisual src={product.imageKey} alt={name} category={product.category} code={product.code} />
                  {product.imageKey && <span className="absolute bottom-3 end-3 flex h-10 w-10 items-center justify-center border border-hairline bg-white/95 text-brand shadow-sm"><ZoomIn aria-hidden="true" className="h-5 w-5" /></span>}
                </button>
                {product.imageKey && <p className="mt-2 text-xs text-muted-foreground">{t("detail.lightboxHint")}</p>}
              </div>
              <div className="space-y-4">
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="border border-hairline p-3"><dt className="text-xs text-muted-foreground">{t("detail.stockCode")}</dt><dd className="mt-1 font-mono" dir="ltr">{product.stockCode || "—"}</dd></div>
                  <div className="border border-hairline p-3"><dt className="text-xs text-muted-foreground">NSN</dt><dd className="mt-1 font-mono" dir="ltr">{product.nsn || "—"}</dd></div>
                  <div className="col-span-2 border border-hairline p-3"><dt className="text-xs text-muted-foreground">{t("detail.family")}</dt><dd className="mt-1">{product.platform || product.category}</dd></div>
                </dl>
                {spec && <p className="whitespace-pre-wrap border-s-2 border-brand bg-paper-2 p-3 text-sm leading-relaxed">{spec}</p>}
                {!!product.alternates?.length && <div><h3 className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("detail.alternates")}</h3><p className="font-mono text-xs" dir="ltr">{product.alternates.join(" · ")}</p></div>}
                {!!product.attributes?.length && <div><h3 className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("detail.attributes")}</h3><dl className="space-y-1.5">{product.attributes.slice(0, 8).map((item, index) => <div key={`${item.label}-${index}`} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] gap-3 border-b border-hairline py-1.5 text-xs"><dt className="text-muted-foreground">{item.label}</dt><dd dir="auto">{item.value}</dd></div>)}</dl></div>}
                <Link href={`/urun/${encodeURIComponent(product.stockCode || product.code)}`} onClick={onClose} className="btn btn--ghost btn--sm">{t("detail.open")} <span className="arw">→</span></Link>
              </div>
            </div>
          )}
        </section>
      </div>
      {zoom && product?.imageKey && <ImageLightbox src={product.imageKey} alt={name} onClose={() => setZoom(false)} labels={{ title: t("detail.lightbox"), close: t("detail.zoomClose"), zoomIn: t("detail.zoomIn"), zoomOut: t("detail.zoomOut"), reset: t("detail.lightboxReset"), hint: t("detail.lightboxHint") }} />}
    </>
  );
}
