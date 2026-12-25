import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { ProductZoom } from "@/components/ProductZoom";
import { ProductVisual } from "@/components/ProductVisual";
import { Spinner } from "@/components/ui-kit";

/** Fiche légère consultable depuis les commandes sans quitter le portail. */
type QuickViewProps = { code: string | null; onClose: () => void; actions?: ReactNode };
export function ProductQuickView({ code, onClose, actions }: QuickViewProps) {
  if (!code) return null;
  return <QuickViewDialog key={code} code={code} onClose={onClose} actions={actions} />;
}

function QuickViewDialog({ code, onClose, actions }: QuickViewProps & { code: string }) {
  const { t, locale } = useI18n();
  const [chosen, setChosen] = useState<string>();
  const close = useRef<HTMLButtonElement>(null);
  const detail = trpc.products.detail.useQuery({ code });
  const categories = trpc.products.categories.useQuery();
  const media = trpc.cms.publicMedia.useQuery(undefined, { staleTime: 600000 });
  useEffect(() => {
    const opener = document.activeElement;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previous;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  const product = detail.data?.product;
  const name = product ? pickLocalized(product, "name", locale) : code;
  const spec = product ? pickLocalized(product, "spec", locale) : null;
  const platform = product?.platform ? categories.data?.find(c =>
    [c.nameTr, c.nameEn, c.nameFr, c.nameAr, c.nameRu, c.nameUk].includes(product.platform)) : undefined;
  const folder = product && `produit-${product.stockCode ?? product.code}`;
  const gallery = [
    ...(product?.imageKey ? [{ url: product.imageKey, contentType: "image/jpeg" }] : []),
    ...(media.data ?? []).filter(m => m.folder === folder && m.url !== product?.imageKey &&
      (m.contentType === "video/mp4" || m.contentType?.startsWith("image/"))),
  ];
  for (const url of product?.otherPhotos ?? []) {
    if (!gallery.some(item => item.url === url)) gallery.push({url, contentType:"image/jpeg"});
  }
  const current = gallery.find(item => item.url === chosen) ?? gallery[0];

  return (
    <>
      <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={name}>
        <button type="button" className="absolute inset-0 bg-ink/70" onClick={onClose} aria-label={t("adm.close")} />
        <section className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-t-2xl border border-hairline bg-white p-4 text-ink shadow-2xl sm:rounded-2xl sm:p-6">
          <header className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow">{t("detail.identity")}</p>
              <h2 className="mt-1 break-words font-display text-xl font-semibold sm:text-2xl">{name}</h2>
              <p className="mt-1 font-mono text-xs text-brand" dir="ltr">{product?.code ?? code}</p>
            </div>
            <button ref={close} type="button" onClick={onClose} aria-label={t("adm.close")} className="flex h-10 w-10 shrink-0 items-center justify-center border border-hairline hover:border-brand hover:text-brand">
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </header>

          {detail.isLoading && <Spinner label={t("cat.loading")} />}
          {detail.isError && <div role="alert">{t("adm.error")} <button type="button" className="underline" onClick={() => void detail.refetch()}>{t("adm.retry")}</button></div>}
          {detail.isSuccess && !product && <p role="status">{t("detail.notFoundHint")}</p>}
          {product && (
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div>
                {current?.contentType === "video/mp4" ? (
                  <video key={current.url} src={current.url} controls playsInline preload="metadata" aria-label={name} className="aspect-square w-full rounded-xl bg-ink object-contain" />
                ) : current ? (
                  <>
                    <ProductZoom
                      src={current.url}
                      alt={name}
                      category={product.category}
                      code={product.code}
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
                    <p className="mt-2 text-xs text-muted-foreground">{t("detail.lightboxHint")}</p>
                  </>
                ) : <ProductVisual alt={name} category={product.category} code={product.code} photoPendingLabel={t("cat.photoPending")} className="aspect-square" />}
                {gallery.length > 1 && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("detail.gallery")}>
                  {gallery.map((item, index) => <button type="button" key={item.url} aria-pressed={item.url === current?.url}
                    onClick={() => setChosen(item.url)} aria-label={`${item.contentType === "video/mp4" ? "MP4" : t("detail.gallery")} ${index+1}`}
                    className="size-14 overflow-hidden rounded-lg border border-hairline bg-paper-2 text-xs aria-pressed:border-brand aria-pressed:ring-1 aria-pressed:ring-brand">
                    {item.contentType === "video/mp4" ? "▶ MP4" : <MagnifiedPhoto src={item.url} alt="" className="size-full object-contain" loading="lazy" />}
                  </button>)}
                </div>}
              </div>
              <div className="space-y-4">
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="border border-hairline p-3"><dt className="text-xs text-muted-foreground">{t("detail.stockCode")}</dt><dd className="mt-1 font-mono" dir="ltr">{product.stockCode || "—"}</dd></div>
                  <div className="border border-hairline p-3"><dt className="text-xs text-muted-foreground">NSN</dt><dd className="mt-1 font-mono" dir="ltr">{product.nsn || "—"}</dd></div>
                  <div className="col-span-2 border border-hairline p-3"><dt className="text-xs text-muted-foreground">{t("detail.family")}</dt><dd className="mt-1">{t(`cat.cat.${product.category}` as "cat.cat.mecanique")}</dd></div>
                  {product.platform && <div className="col-span-2 border border-hairline p-3"><dt className="text-xs text-muted-foreground">{t("feat.platform")}</dt><dd className="mt-1">{platform ? pickLocalized(platform, "name", locale) : product.platform}</dd></div>}
                  {product.partNumber && <div className="col-span-2 border border-hairline p-3"><dt className="text-xs text-muted-foreground">P/N</dt><dd dir="ltr">{product.partNumber}</dd></div>}
                  {product.material && <div className="col-span-2 border border-hairline p-3"><dt className="text-xs text-muted-foreground">{t("adm.material")}</dt><dd dir="auto">{product.material}</dd></div>}
                </dl>
                {product.publicPrice && (
                  <div className="border border-hairline bg-paper-2 p-3 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs text-muted-foreground">{t("detail.price")}</span>
                      <span className="font-mono font-semibold" dir="ltr">{product.publicPrice.amount} {product.publicPrice.currency}</span>
                    </div>
                    {(product.minOrderQty ?? 1) > 1 && (
                      <div className="mt-2 border-t border-hairline pt-2">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-xs text-muted-foreground">{t("detail.sampleLabel")}</span>
                          {product.publicPrice.sampleAmount ? (
                            <span className="font-mono font-semibold" dir="ltr">{product.publicPrice.sampleAmount} {product.publicPrice.currency}</span>
                          ) : (
                            <span className="text-xs">{t("detail.sampleOnRequest")}</span>
                          )}
                        </div>
                        <p className="mt-1 text-[0.6875rem] leading-relaxed text-muted-foreground">{t("detail.sampleSingleNote")}</p>
                      </div>
                    )}
                  </div>
                )}
                {spec && <p className="whitespace-pre-wrap border-s-2 border-brand bg-paper-2 p-3 text-sm leading-relaxed">{spec}</p>}
                {!!product.alternates?.length && <div><h3 className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("detail.alternates")}</h3><p className="font-mono text-xs" dir="ltr">{product.alternates.join(" · ")}</p></div>}
                {!!product.attributes?.length && <div><h3 className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("detail.attributes")}</h3><dl className="space-y-1.5">{product.attributes.map((item, index) => <div key={`${item.label}-${index}`} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] gap-3 border-b border-hairline py-1.5 text-xs"><dt className="text-muted-foreground">{item.label}</dt><dd dir="auto">{item.value}</dd></div>)}</dl></div>}
                {actions ?? (<Link href={`/urun/${encodeURIComponent(product.stockCode || product.code)}`} onClick={onClose} className="btn btn--ghost btn--sm">{t("detail.open")} <span className="arw">→</span></Link>)}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
