import { useEffect, useMemo, useState } from "react";
import { Link, useSearch } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { useSupportCopy } from "./supportCopy";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { Spinner } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { addToBasket, clearBasket, getBasket, removeFromBasket, setQuantity, type BasketLine } from "@/lib/basket";
import { ProductVisual } from "@/components/ProductVisual";

export default function NewOrder() {
  const { t, locale } = useI18n();
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [term, setTerm] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [pickPage, setPickPage] = useState(1);
  const [note, setNote] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [created, setCreated] = useState<{ id: string; reference: string } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [assetIndex, setAssetIndex] = useState(0);

  const offerId = new URLSearchParams(useSearch()).get("offer");
  const { user } = useAuth();
  const l = useSupportCopy();
  const offers = trpc.quotes.mineByEmail.useQuery({email:user?.email ?? ""}, {enabled:!!offerId && !!user?.email});
  const offer = offers.data?.find(r=>r.id===offerId && r.quotationUnitPrice && !r.expired);
  useEffect(()=>{
    if(offer?.productCode){
      setTerm(offer.productCode);
      setSearchTerm(offer.productCode);
      setNote(offer.reference);
    }
  },[offer?.productCode,offer?.reference]);
  const products = trpc.products.paged.useQuery({ categorySlug: null, term: searchTerm || null, family: null, sort: searchTerm ? "pertinence" : "code", page: pickPage, pageSize: 24 });
  const selectedIds = [...new Set(lines.map((line) => line.productId))].filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)).slice(0, 100);
  const selectedProducts = trpc.products.byIds.useQuery({ ids: selectedIds }, { enabled: selectedIds.length > 0, staleTime: 60_000 });
  const publicMedia = trpc.cms.publicMedia.useQuery(undefined, { enabled: Boolean(detailId), staleTime: 10 * 60 * 1000 });
  const create = trpc.orders.create.useMutation();
  const utils = trpc.useUtils();

  useEffect(() => {
    setLines(getBasket());
    const sync = () => setLines(getBasket());
    window.addEventListener("semel:basket", sync);
    return () => window.removeEventListener("semel:basket", sync);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(term.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [term]);

  useEffect(() => setPickPage(1), [searchTerm]);
  useEffect(() => {
    if (!detailId) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setDetailId(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailId]);

  const byId = useMemo(() => new Map([...(selectedProducts.data ?? []), ...(products.data?.items ?? [])].map((p) => [p.id, p])), [products.data?.items, selectedProducts.data]);

  const available = products.data?.items ?? [];
  const detailProduct = available.find((product) => product.id === detailId) ?? null;
  const detailFolder = detailProduct ? `produit-${detailProduct.stockCode ?? detailProduct.code}` : "";
  const detailAssets = detailProduct ? [
    ...(detailProduct.imageKey ? [{ url: detailProduct.imageKey, contentType: "image/jpeg", filename: pickLocalized(detailProduct, "name", locale) }] : []),
    ...(publicMedia.data ?? []).filter((media) => media.folder === detailFolder && media.url !== detailProduct.imageKey),
  ] : [];
  const detailAsset = detailAssets[assetIndex] ?? detailAssets[0];
  const isVideoAsset = detailAsset?.contentType === "video/mp4";
  const productAction = ({
    tr: { details: "Ürün detayları", close: "Kapat" }, fr: { details: "Détails du produit", close: "Fermer" },
    en: { details: "Product details", close: "Close" }, ar: { details: "تفاصيل المنتج", close: "إغلاق" },
    ru: { details: "Сведения о товаре", close: "Закрыть" }, uk: { details: "Дані про товар", close: "Закрити" },
  } as const)[locale];
  const pageCount = Math.max(1, Math.ceil((products.data?.total ?? 0) / 24));

  const selected = lines.filter((l) => byId.has(l.productId));

  function add(productId: string) {
    const count = Number(offer?.quantity);
    const matches = products.data?.items.some(p=>p.id===productId && p.code===offer?.productCode);
    addToBasket(productId, matches && Number.isInteger(count) && count>0 && count<=9999 ? count : 1);
    setLines(getBasket());
  }

  function submit() {
    if (selected.length === 0) return;
    create.mutate(
      { items: selected.map((l) => ({ productId: l.productId, quantity: l.quantity })), customerNote: note.trim() || null },
      {
        onSuccess: (order) => {
          clearBasket();
          setLines([]);
          setCreated({ id: order.id, reference: order.reference });
          utils.orders.mine.invalidate();
        },
      },
    );
  }

  if (created) {
    return (
      <AccountShell>
        <div className="border border-brand/40 bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-brand text-brand">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m5 13 4 4L19 7" />
            </svg>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink">{t("acc.orderCreated")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{t("acc.orderCreatedBody")}</p>
          <p className="mx-auto mt-3 max-w-md border-s-2 border-brand bg-paper-2 px-3 py-2 text-start text-[0.6875rem] leading-relaxed text-ink">
            {t("acc.noPayment")}
          </p>
          <p className="mt-4 font-mono text-sm font-medium text-brand" dir="ltr">
            {created.reference}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/hesabim/siparisler/${created.id}`} className="btn btn--primary btn--sm">
              {t("acc.seeOrder")} <span className="arw">→</span>
            </Link>
            <Link href="/hesabim/siparisler" className="btn btn--ghost btn--sm text-ink">
              {t("acc.orders")}
            </Link>
          </div>
        </div>
      </AccountShell>
    );
  }

  return (
    <AccountShell>
      <div className="mb-6">
        <h2 className="font-display text-xl font-semibold text-ink">{t("acc.newOrderTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("acc.newOrderSub")}</p>
        {offer && <aside className="mt-4 border-s-2 border-brand bg-white p-4 text-sm text-ink">
          <strong>{offer.reference} · {offer.productCode} × {offer.quantity ?? "—"}</strong>
          <p>{l.offer} · {offer.quotationUnitPrice} {offer.quotationCurrency} · {l.until} {offer.quotationValidUntil}</p>
          {offer.quotationNote && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{offer.quotationNote}</p>}
        </aside>}
        <ol className="mt-5 grid max-w-xl grid-cols-2 border border-hairline bg-white text-xs" aria-label={t("acc.newOrderTitle")}>
          {[1, 2].map((n) => (
            <li key={n} aria-current={step === n ? "step" : undefined} className={`flex items-center gap-2 px-3 py-3 ${step === n ? "border-b-2 border-brand bg-brand/5 font-medium text-ink" : "text-muted-foreground"}`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[0.625rem] ${step === n ? "border-brand bg-brand text-white" : "border-hairline"}`}>{n}</span>
              {n === 1 ? t("acc.orderStep1") : t("acc.orderStep2")}
            </li>
          ))}
        </ol>
      </div>

      {step === 1 ? <div className="grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
        {/* picker */}
        <div className="border border-hairline bg-white">
          <div className="border-b border-hairline p-4">
            <label htmlFor="pick" className="mb-1.5 block font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
              {t("acc.pick")}
            </label>
            <input
              id="pick"
              type="search"
              aria-label={offer ? l.order+" · "+offer.reference : t("adm.search")}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={t("acc.searchPh")}
              className="input"
              autoComplete="off"
            />
          </div>

          {products.isLoading && <div className="p-4"><Spinner label={t("acc.loading")} /></div>}

          {products.isError && (
            <div className="m-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              <span>{t("adm.error")}</span>
              <button type="button" onClick={() => void products.refetch()} className="btn btn--ghost btn--sm text-ink">
                {t("adm.retry")}
              </button>
            </div>
          )}

          <ul className="min-h-28 max-h-[36rem] divide-y divide-hairline overflow-y-auto">
            {available.map((p) => {
              const inBasket = lines.some((l) => l.productId === p.id);
              return (
                <li key={p.id} className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-paper/70 sm:px-4">
                  <div className="h-14 w-16 shrink-0 overflow-hidden border border-hairline bg-paper-2">
                    <ProductVisual src={p.imageKey} alt={pickLocalized(p, "name", locale)} category={p.category} code={p.stockCode ?? p.code} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">{pickLocalized(p, "name", locale)}</p>
                    <p className="mt-1 truncate font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                      {p.stockCode ?? p.code} · NSN {p.nsn ?? "—"} · {p.platform}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                    <button type="button" onClick={() => { setAssetIndex(0); setDetailId(p.id); }} className="btn btn--ghost btn--sm text-ink">
                      {productAction.details}
                    </button>
                    <button
                      type="button"
                      onClick={() => add(p.id)}
                      disabled={!inBasket && lines.length >= 50}
                      aria-label={`${inBasket ? t("acc.added") : t("acc.add")} — ${pickLocalized(p, "name", locale)}`}
                      className={inBasket ? "btn btn--dark btn--sm" : "btn btn--primary btn--sm"}
                    >
                      {inBasket ? t("acc.added") : t("acc.add")}
                    </button>
                  </div>
                </li>
              );
            })}
            {products.isSuccess && available.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-muted-foreground">{t("cat.empty")}</li>
            )}
          </ul>
          {products.isSuccess && pageCount > 1 && (
            <nav className="flex items-center justify-between border-t border-hairline px-4 py-3" aria-label={t("cat.pagination")}>
              <button type="button" onClick={() => setPickPage((p) => Math.max(1, p - 1))} disabled={pickPage <= 1} className="font-mono text-[0.625rem] uppercase text-muted-foreground hover:text-ink disabled:opacity-40">← {t("cat.prev")}</button>
              <span className="font-mono text-[0.625rem] text-muted-foreground">{pickPage} / {pageCount}</span>
              <button type="button" onClick={() => setPickPage((p) => Math.min(pageCount, p + 1))} disabled={pickPage >= pageCount} className="font-mono text-[0.625rem] uppercase text-muted-foreground hover:text-ink disabled:opacity-40">{t("cat.next")} →</button>
            </nav>
          )}
          {lines.length >= 50 && <p className="border-t border-hairline bg-paper-2 px-4 py-2 text-xs text-muted-foreground">{t("acc.orderLimit")}</p>}
        </div>

        {/* basket */}
        <div className="space-y-4">
          <div className="border border-hairline bg-white">
            <h3 className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">
              <span>{t("acc.basket")}</span>
              {selected.length > 0 && (
                <span className="text-muted-foreground">
                  {selected.length} {t("adm.results")} ·{" "}
                  {selected.reduce((n, l) => n + l.quantity, 0)} {t("acc.qty")}
                </span>
              )}
            </h3>

            {selected.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-ink">{t("acc.basketEmpty")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("acc.basketEmptyHint")}</p>
              </div>
            ) : (
              <ul className="divide-y divide-hairline">
                {selected.map((l) => {
                  const p = byId.get(l.productId)!;
                  return (
                    <li key={l.productId} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{pickLocalized(p, "name", locale)}</p>
                          <p className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                            {p.code}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeFromBasket(l.productId);
                            setLines(getBasket());
                          }}
                          aria-label={t("acc.remove")}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          ×
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <label className="font-mono text-[0.625rem] uppercase text-muted-foreground" htmlFor={`q-${l.productId}`}>
                          {t("acc.qty")}
                        </label>
                        <input
                          id={`q-${l.productId}`}
                          type="number"
                          min={1}
                          max={9999}
                          value={l.quantity}
                          onChange={(e) => {
                            setQuantity(l.productId, Number(e.target.value));
                            setLines(getBasket());
                          }}
                          className="input w-20 py-1 text-sm"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border border-hairline bg-white p-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={selected.length === 0 || selected.length > 50}
              className="btn btn--primary mt-3 w-full"
            >
              {t("acc.continueReview")} <span className="arw">→</span>
            </button>
            {selected.length > 50 && <p className="mt-2 text-xs text-destructive" role="alert">{t("acc.orderLimit")}</p>}

            <p className="mt-3 border-s-2 border-brand bg-paper-2 px-3 py-2 text-[0.6875rem] leading-relaxed text-ink">
              {t("acc.noPayment")}
            </p>
          </div>
        </div>
      </div> : (
        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <section className="border border-hairline bg-white">
            <div className="border-b border-hairline p-4 sm:p-5">
              <h3 className="font-display text-lg font-semibold text-ink">{t("acc.reviewTitle")}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("acc.reviewHint")}</p>
            </div>
            {selected.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{t("acc.basketEmptyHint")}</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {selected.map((line) => {
                  const p = byId.get(line.productId)!;
                  return (
                    <li key={line.productId} className="flex items-center gap-3 p-4 sm:gap-4">
                      <div className="h-16 w-20 shrink-0 overflow-hidden border border-hairline bg-paper-2">
                        <ProductVisual src={p.imageKey} alt={pickLocalized(p, "name", locale)} category={p.category} code={p.stockCode ?? p.code} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-medium text-ink">{pickLocalized(p, "name", locale)}</p>
                        <p className="mt-1 font-mono text-[0.625rem] text-muted-foreground" dir="ltr">{p.stockCode ?? p.code} · NSN {p.nsn ?? "—"}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <label className="sr-only" htmlFor={`review-q-${line.productId}`}>{t("acc.qty")}</label>
                        <input id={`review-q-${line.productId}`} type="number" min={1} max={9999} value={line.quantity} onChange={(e) => { setQuantity(line.productId, Number(e.target.value)); setLines(getBasket()); }} className="input w-20 py-1 text-sm" />
                        <button type="button" onClick={() => { removeFromBasket(line.productId); setLines(getBasket()); }} aria-label={`${t("acc.remove")} — ${pickLocalized(p, "name", locale)}`} className="flex h-9 w-9 items-center justify-center border border-hairline text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive">×</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="border-t border-hairline p-4 sm:p-5">
              <label htmlFor="note" className="mb-1.5 block font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{t("acc.noteLabel")}</label>
              <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("acc.notePh")} className="textarea min-h-[6rem]" />
              {create.isError && <p className="mt-3 border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{create.error.message || t("acc.orderError")}</p>}
            </div>
          </section>

          <aside className="h-fit border border-hairline bg-white p-5 lg:sticky lg:top-24">
            <p className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("acc.basket")}</p>
            <div className="mt-4 divide-y divide-hairline border-y border-hairline py-1 text-sm">
              <div className="flex justify-between gap-3 py-3"><span className="text-muted-foreground">{t("adm.results")}</span><span className="font-medium text-ink">{selected.length}</span></div>
              <div className="flex justify-between gap-3 py-3"><span className="text-muted-foreground">{t("acc.qty")}</span><span className="font-medium text-ink">{selected.reduce((n, line) => n + line.quantity, 0)}</span></div>
            </div>
            <p className="mt-4 border-s-2 border-brand bg-paper-2 px-3 py-2 text-[0.6875rem] leading-relaxed text-ink">{t("acc.noPayment")}</p>
            <button type="button" onClick={submit} disabled={selected.length === 0 || create.isPending} className="btn btn--primary mt-4 w-full">
              {create.isPending ? t("acc.submitting") : t("acc.submitOrder")} <span className="arw">→</span>
            </button>
            <button type="button" onClick={() => setStep(1)} disabled={create.isPending} className="btn btn--ghost mt-2 w-full text-ink">← {t("acc.backToSelection")}</button>
          </aside>
        </div>
      )}
      {detailProduct && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/75 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailId(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="client-product-detail-title" className="max-h-[92vh] w-full max-w-4xl overflow-y-auto border border-hairline bg-paper shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-hairline bg-paper/95 p-4 backdrop-blur sm:p-6">
              <div className="min-w-0">
                <p className="eyebrow">{t("detail.identity")}</p>
                <h2 id="client-product-detail-title" className="mt-1 font-display text-xl font-semibold text-ink sm:text-2xl">{pickLocalized(detailProduct, "name", locale)}</h2>
                <p className="mt-1 font-mono text-xs text-muted-foreground" dir="ltr">{detailProduct.stockCode ?? detailProduct.code} · NSN {detailProduct.nsn ?? "—"}</p>
              </div>
              <button type="button" onClick={() => setDetailId(null)} className="btn btn--ghost btn--sm shrink-0 text-ink" autoFocus>{productAction.close}</button>
            </div>
            <div className="grid gap-5 p-4 sm:grid-cols-[1fr_1fr] sm:p-6">
              <div>
                <div className="aspect-[4/3] overflow-hidden border border-hairline bg-white">
                  {detailAsset && isVideoAsset ? <video key={detailAsset.url} src={detailAsset.url} controls playsInline preload="metadata" className="h-full w-full object-contain" />
                    : <ProductVisual src={detailAsset?.url ?? detailProduct.imageKey} alt={pickLocalized(detailProduct, "name", locale)} category={detailProduct.category} code={detailProduct.stockCode ?? detailProduct.code} />}
                </div>
                {detailAssets.length > 1 && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("detail.gallery")}>
                  {detailAssets.map((asset, index) => <button type="button" key={`${asset.url}-${index}`} onClick={() => setAssetIndex(index)} aria-pressed={assetIndex === index}
                    className={`h-14 w-16 overflow-hidden border bg-white p-1 ${assetIndex === index ? "border-brand" : "border-hairline"}`}>
                    {asset.contentType === "video/mp4" ? <span className="flex h-full items-center justify-center font-mono text-[0.5625rem] text-ink">▶ MP4</span> : <img src={asset.url} alt="" className="h-full w-full object-contain" />}
                  </button>)}
                </div>}
              </div>
              <div>
                {pickLocalized(detailProduct, "spec", locale) && <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{pickLocalized(detailProduct, "spec", locale)}</p>}
                <dl className="divide-y divide-hairline border-y border-hairline">
                  {[
                    { label: "NSN", value: detailProduct.nsn },
                    { label: "P/N", value: detailProduct.partNumber },
                    { label: t("detail.stockCode"), value: detailProduct.stockCode ?? detailProduct.code },
                    { label: t("feat.platform"), value: detailProduct.platform },
                    { label: t("detail.family"), value: t(`cat.cat.${detailProduct.category}` as "cat.cat.mecanique") },
                    { label: t("adm.material"), value: detailProduct.material },
                  ].filter((row) => row.value).map((row) => <div key={row.label} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm"><dt className="text-muted-foreground">{row.label}</dt><dd className="font-medium text-ink" dir="auto">{row.value}</dd></div>)}
                </dl>
                {!!detailProduct.attributes?.length && <div className="mt-5"><h3 className="eyebrow mb-2">{t("detail.attributes")}</h3><dl className="space-y-2">{detailProduct.attributes.map((attribute, index) => <div key={`${attribute.label}-${index}`} className="flex flex-wrap justify-between gap-2 border-b border-hairline py-2 text-sm"><dt className="text-muted-foreground">{attribute.label}</dt><dd className="text-ink" dir="auto">{attribute.value}</dd></div>)}</dl></div>}
                {!!detailProduct.alternates?.length && <div className="mt-5"><h3 className="eyebrow mb-2">{t("detail.alternates")}</h3><div className="flex flex-wrap gap-2">{detailProduct.alternates.map((reference) => <span key={reference} className="border border-hairline bg-white px-2 py-1 font-mono text-xs text-ink" dir="ltr">{reference}</span>)}</div></div>}
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-hairline p-4 sm:flex-row sm:justify-end sm:p-6">
              <button type="button" onClick={() => setDetailId(null)} className="btn btn--ghost text-ink">{productAction.close}</button>
              <button type="button" onClick={() => { add(detailProduct.id); setDetailId(null); }} disabled={!lines.some((line) => line.productId === detailProduct.id) && lines.length >= 50} className="btn btn--primary">
                {lines.some((line) => line.productId === detailProduct.id) ? t("acc.added") : t("acc.add")}
              </button>
            </div>
          </section>
        </div>
      )}
    </AccountShell>
  );
}
