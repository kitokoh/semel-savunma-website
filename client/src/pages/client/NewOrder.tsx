import { useStorefrontActivity } from "@/components/storefrontActivity";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { useSupportCopy } from "./supportCopy";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { Spinner } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { addToBasket, clearBasket, getBasket, removeFromBasket, setQuantity, type BasketLine } from "@/lib/basket";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ProductVisual } from "@/components/ProductVisual";
import {
  basketTotal,
  clampQuantity,
  createSubmitGuard,
  quoteDecisionCopy,
  summarizeBasket,
  summaryLines,
} from "./quoteSummary";

/**
 * Cadre de la page pour un visiteur sans compte : la même mise en page que
 * l'espace client, sans en-tête de connexion ni déconnexion (il n'y a rien à
 * déconnecter), avec le retour au catalogue.
 */
function GuestShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="min-h-[60vh] bg-paper-2 py-10 md:py-14">
      <div className="wrap">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <Link href="/" className="font-display text-lg font-semibold text-ink">
            Semel Savunma
          </Link>
          <Link href="/urunler" className="btn btn--ghost btn--sm text-ink">
            {t("acc.browse")}
          </Link>
        </div>
        <div className="mb-6">
          <p className="eyebrow mb-1.5">{t("acc.pickCount")}</p>
          <h1 className="display text-ink">{t("detail.requestQuote")}</h1>
        </div>
        {children}
      </div>
    </main>
  );
}


export default function NewOrder() {
  const { t, locale } = useI18n();
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [term, setTerm] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [pickPage, setPickPage] = useState(1);
  const [pickPageSize, setPickPageSize] = useState(24);
  const pickPageSizeQuery = pickPageSize === 0 ? 6000 : pickPageSize;
  const [note, setNote] = useState("");
  const search = new URLSearchParams(useSearch());
  const catalogue = search.get("quote") === "1";
  const [step, setStep] = useState<1 | 2>(catalogue ? 2 : 1);
  const [request, setRequest] = useState<{ reference: string; email: string } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestError, setGuestError] = useState<string | null>(null);
  // Garde anti-double-clic : un seul envoi en vol, relâchée au succès comme à
  // l'échec (le panier reste alors tel quel pour réessayer).
  const submitGuard = useRef(createSubmitGuard()).current;
  const decision = quoteDecisionCopy(locale);

  const offerId = search.get("offer");
  useStorefrontActivity("request_open", "open");
  const { user, isLoading } = useAuth();
  // Customer baskets always start as a quotation request. Acceptance of an
  // issued offer is the only path that creates an order.
  const quote = true;
  useEffect(() => {
    if (!catalogue || !user) return;
    setGuestName(user.name ?? "");
    setGuestEmail(user.email ?? "");
  }, [catalogue, user?.id]);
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
  const products = trpc.products.paged.useQuery({ categorySlug: null, term: searchTerm || null, family: null, sort: searchTerm ? "pertinence" : "code", page: pickPage, pageSize: pickPageSizeQuery });
  const selectedIds = [...new Set(lines.map((line) => line.productId))].filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)).slice(0, 100);
  const selectedProducts = trpc.products.byIds.useQuery({ ids: selectedIds }, { enabled: selectedIds.length > 0, staleTime: 60_000 });
  const requestPublic = trpc.commercialFlow.requestPublic.useMutation();
  const requestDossier = trpc.commercialFlow.request.useMutation();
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

  const byId = useMemo(() => new Map([...(selectedProducts.data ?? []), ...(products.data?.items ?? [])].map((p) => [p.id, p])), [products.data?.items, selectedProducts.data]);

  const available = products.data?.items ?? [];
  const detailProduct = detailId ? byId.get(detailId) : undefined;
  const productAction = ({
    tr: { details: "Ürün detayları", close: "Kapat" }, fr: { details: "Détails du produit", close: "Fermer" },
    en: { details: "Product details", close: "Close" }, ar: { details: "تفاصيل المنتج", close: "إغلاق" },
    ru: { details: "Сведения о товаре", close: "Закрыть" }, uk: { details: "Дані про товар", close: "Закрити" },
  } as const)[locale];
  const pageCount = Math.max(1, Math.ceil((products.data?.total ?? 0) / pickPageSizeQuery));

  const minOrderHint = (p: { minOrderQty?: number | null; publicPrice?: { sampleAmount: string | null; currency: string } | null }, quantity: number) => {
    const moq = Math.max(1, p.minOrderQty ?? 1);
    if (moq <= 1) return null;
    if (quantity >= moq) return `${t("detail.minOrder")} : ${moq}`;
    const samplePrice = p.publicPrice?.sampleAmount ? ` · ${p.publicPrice.sampleAmount} ${p.publicPrice.currency}` : ` · ${t("detail.sampleOnRequest")}`;
    return `${t("detail.sampleLabel")}${samplePrice}`;
  };

  const selected = lines.filter((l) => byId.has(l.productId));

  const missing = lines.filter(line => !byId.has(line.productId));
  // Récapitulatif : de 2 à 50 lignes, quantités bornées à [1, 9999].
  const summary = summarizeBasket({ lines, knownIds: byId.keys(), loading: isLoading });
  const incomplete = !summary.canDecide;
  // Lignes du récapitulatif : référence, nom traduit et quantité, jamais un prix.
  const recapLines = summaryLines(lines, byId, (product) => pickLocalized(product, "name", locale));
  const recapQuantity = basketTotal(selected);
  const summaryMessage = summary.messageKey === null
    ? null
    : summary.messageKey === "quote.summaryMinLines"
      ? decision.summaryMinLines
      : t(summary.messageKey);
  function add(productId: string) {
    const count = Number(offer?.quantity);
    const matches = products.data?.items.some(p=>p.id===productId && p.code===offer?.productCode);
    addToBasket(productId, matches && Number.isInteger(count) && count>0 && count<=9999 ? count : 1);
    setLines(getBasket());
  }

  function submitGuest() {
    if (incomplete || requestPublic.isPending || requestDossier.isPending) return;
    // Deux clics rapides ne produisent qu'un seul envoi.
    if (!submitGuard.acquire()) return;
    if (!user && guestName.trim().length < 2) { submitGuard.release(); setGuestError(t("con.required")); return; }
    if (!user && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestEmail.trim())) { submitGuard.release(); setGuestError(t("con.required")); return; }
    setGuestError(null);
    const complete = (reference: string, email: string) => {
      submitGuard.release();
      clearBasket();
      setLines([]);
      setRequest({ reference, email });
      if (user) void utils.commercialFlow.mine.invalidate();
    };
    // Refus du serveur : le panier et la note restent intacts, la garde est
    // relâchée pour permettre une nouvelle tentative.
    const refuse = (message?: string) => {
      submitGuard.release();
      setGuestError(message || t("con.errorGeneric"));
    };
    if (user) {
      requestDossier.mutate({
        locale,
        customerMessage: note.trim(),
        lines: selected.map((line) => ({ productId: line.productId, quantity: clampQuantity(line.quantity) })),
      }, {
        onSuccess: (data) => complete(data.reference, user.email ?? ""),
        onError: (error) => refuse(error.message),
      });
      return;
    }
    requestPublic.mutate(
      {
        fullName: guestName.trim(),
        email: guestEmail.trim(),
        customerMessage: note.trim(),
        lines: selected.map((line) => ({ productId: line.productId, quantity: clampQuantity(line.quantity) })),
        locale,
      },
      {
        onSuccess: (data) => complete(data.reference, guestEmail.trim()),
        onError: (error) => refuse(error.message),
      },
    );
  }

  if (request) {
    const ConfirmationShell = user ? AccountShell : GuestShell;
    return (
      <ConfirmationShell>
        <div className="border border-brand/40 bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-brand text-brand">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m5 13 4 4L19 7" />
            </svg>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink">{t("acc.guestDone")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{t("acc.guestDoneBody")}</p>
          <p className="mt-4 font-mono text-sm font-medium text-brand" dir="ltr">{request.reference}</p>
          <p className="mt-3 break-all text-sm font-medium text-ink" dir="ltr">{request.email}</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">{t("acc.guestKeep")}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/urunler" className="btn btn--primary btn--sm">
              {t("acc.browse")} <span className="arw">→</span>
            </Link>
            {user && <Link href="/hesabim/talepler" className="btn btn--ghost btn--sm text-ink">
              {t("acc.requests")}
            </Link>}
            {!user && <Link href="/giris" className="btn btn--ghost btn--sm text-ink">
              {t("nav.login")}
            </Link>}
          </div>
        </div>
      </ConfirmationShell>
    );
  }

  const PageShell = user ? AccountShell : GuestShell;
  return (
    <PageShell>
      <div className="mb-6">
        {user && <h2 className="font-display text-xl font-semibold text-ink">{quote ? decision.decisionQuote : t("acc.newOrderTitle")}</h2>}
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{quote ? decision.decisionHint : t("acc.newOrderSub")}</p>
        {offer && <aside className="mt-4 border-s-2 border-brand bg-white p-4 text-sm text-ink">
          <strong>{offer.reference} · {offer.productCode} × {offer.quantity ?? "—"}</strong>
          <p>{l.offer} · {offer.quotationUnitPrice} {offer.quotationCurrency} · {l.until} {offer.quotationValidUntil}</p>
          {offer.quotationNote && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{offer.quotationNote}</p>}
        </aside>}
        <ol className="mt-5 grid max-w-xl grid-cols-2 border border-hairline bg-white text-xs" aria-label={quote ? t("detail.requestQuote") : t("acc.newOrderTitle")}>
          {[1, 2].map((n) => (
            <li key={n} aria-current={step === n ? "step" : undefined} className={`flex items-center gap-2 px-3 py-3 ${step === n ? "border-b-2 border-brand bg-brand/5 font-medium text-ink" : "text-muted-foreground"}`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[0.625rem] ${step === n ? "border-brand bg-brand text-white" : "border-hairline"}`}>{n}</span>
              {(n === 1 ? t("acc.orderStep1") : t("acc.orderStep2")).replace(/^[\d١٢]\s*·\s*/u, "")}
            </li>
          ))}
        </ol>
      </div>

      {missing.length > 0 && <div role="status" className="mb-4 border border-hairline bg-white p-4 text-sm">
        {selectedProducts.isLoading ? <Spinner /> : selectedProducts.isError
          ? <button className="btn btn--ghost" onClick={() => void selectedProducts.refetch()}>{t("acc.pickView")}</button>
          : <>{summaryMessage} <button className="underline" onClick={() => missing.forEach(line => removeFromBasket(line.productId))}>{t("acc.remove")} ({missing.length})</button></>}
      </div>}
      {step === 1 ? <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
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
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-3 transition-colors hover:bg-paper/70 sm:flex-nowrap sm:px-4">
                  <div className="h-14 w-16 shrink-0 overflow-hidden border border-hairline bg-paper-2">
                    <ProductVisual src={p.imageKey} alt={pickLocalized(p, "name", locale)} category={p.category} code={p.stockCode ?? p.code} photoPendingLabel={t("cat.photoPending")} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">{pickLocalized(p, "name", locale)}</p>
                    <p className="mt-1 truncate font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                      {p.code}{p.stockCode && p.stockCode !== p.code ? " · " + p.stockCode : ""} · {p.platform}
                    </p>
                  </div>
                  <div className="grid w-full grid-cols-2 gap-1.5 max-sm:[&>button]:whitespace-normal max-sm:[&>button]:px-2 sm:flex sm:w-auto sm:shrink-0">
                    <button type="button" onClick={() => { setDetailId(p.id); }} className="btn btn--ghost btn--sm text-ink">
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
          {products.isSuccess && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-4 py-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{t("cat.pageSize")}</span>
                <select aria-label={t("cat.pageSize")} value={pickPageSize === 0 ? "all" : pickPageSize} onChange={(event) => { setPickPageSize(event.target.value === "all" ? 0 : Number(event.target.value)); setPickPage(1); }} className="select min-h-9 border-hairline bg-white px-2 text-ink">
                  {[24, 48, 96, 192].map((size) => <option key={size} value={size}>{size}</option>)}
                  <option value="all">{t("cat.all")}</option>
                </select>
              </label>
              {pageCount > 1 && <nav className="flex items-center gap-4" aria-label={t("cat.pagination")}>
              <button type="button" onClick={() => setPickPage((p) => Math.max(1, p - 1))} disabled={pickPage <= 1} className="font-mono text-[0.625rem] uppercase text-muted-foreground hover:text-ink disabled:opacity-40">← {t("cat.prev")}</button>
              <span className="font-mono text-[0.625rem] text-muted-foreground">{pickPage} / {pageCount}</span>
              <button type="button" onClick={() => setPickPage((p) => Math.min(pageCount, p + 1))} disabled={pickPage >= pageCount} className="font-mono text-[0.625rem] uppercase text-muted-foreground hover:text-ink disabled:opacity-40">{t("cat.next")} →</button>
              </nav>}
            </div>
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
                  {selected.length} {t("adm.categoryProducts")} ·{" "}
                  {selected.reduce((n, l) => n + l.quantity, 0)} {t("acc.qty")}
                </span>
              )}
            </h3>

            {selected.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-ink">{t("acc.basketEmpty")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("acc.basketEmptyHint")}</p>
                <Link href="/urunler" className="btn btn--ghost btn--sm mt-4 text-ink">
                  {t("acc.browse")} <span className="arw">→</span>
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-hairline">
                {selected.map((l) => {
                  const p = byId.get(l.productId)!;
                  return (
                    <li key={l.productId} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button type="button" onClick={() => setDetailId(p.id)} className="line-clamp-2 text-start text-sm font-medium text-brand underline-offset-4 hover:underline">{pickLocalized(p, "name", locale)}</button>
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
                      {minOrderHint(p, l.quantity) && (
                        <p className={`mt-1 text-[0.6875rem] ${l.quantity < Math.max(1, p.minOrderQty ?? 1) ? "text-brand" : "text-muted-foreground"}`}>
                          {minOrderHint(p, l.quantity)}
                        </p>
                      )}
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
              disabled={incomplete}
              className="btn btn--primary mt-3 w-full"
            >
              {t("acc.continueReview")} <span className="arw">→</span>
            </button>
            {summaryMessage && <p className="mt-2 text-xs text-destructive" role="alert">{summaryMessage}</p>}

            <p className="mt-3 border-s-2 border-brand bg-paper-2 px-3 py-2 text-[0.6875rem] leading-relaxed text-ink">
              {quote ? t("cli.quoteNotice") : t("acc.noPayment")}
            </p>
          </div>
        </div>
      </div> : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <section className="border border-hairline bg-white">
            <div className="border-b border-hairline p-4 sm:p-5">
              <h3 className="font-display text-lg font-semibold text-ink">{decision.summaryTitle}</h3>
              {!quote && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("acc.reviewHint")}</p>}
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{decision.privatePriceNotice}</p>
            </div>
            {recapLines.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground">{!missing.length && t("acc.basketEmpty")} <Link href="/urunler" className="text-brand underline">{t("acc.browse")}</Link></div>
            ) : (
              <ul className="divide-y divide-hairline">
                {recapLines.map((line) => {
                  const p = byId.get(line.productId)!;
                  return (
                    <li key={line.productId} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap sm:gap-4">
                      <div className="h-16 w-20 shrink-0 overflow-hidden border border-hairline bg-paper-2">
                        <ProductVisual src={p.imageKey} alt={pickLocalized(p, "name", locale)} category={p.category} code={p.stockCode ?? p.code} photoPendingLabel={t("cat.photoPending")} />
                      </div>
                      <div className="min-w-0 flex-1 basis-1/2 sm:basis-auto">
                        <button type="button" onClick={() => setDetailId(p.id)} className="line-clamp-2 text-start text-sm font-medium text-brand underline-offset-4 hover:underline">{line.name}</button>
                        <p className="mt-1 font-mono text-[0.625rem] text-muted-foreground" dir="ltr">{p.stockCode ?? p.code} · NSN {p.nsn ?? "—"}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <label className="sr-only" htmlFor={`review-q-${line.productId}`}>{t("acc.qty")}</label>
                        <input disabled={requestPublic.isPending || requestDossier.isPending} id={`review-q-${line.productId}`} type="number" min={1} max={9999} value={clampQuantity(line.quantity)} onChange={(e) => { setQuantity(line.productId, Number(e.target.value)); setLines(getBasket()); }} className="input w-20 py-1 text-sm" />
                        <button type="button" disabled={requestPublic.isPending || requestDossier.isPending} onClick={() => { removeFromBasket(line.productId); setLines(getBasket()); }} aria-label={`${t("acc.remove")} — ${line.name}`} className="flex h-9 w-9 items-center justify-center border border-hairline text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive">×</button>
                      </div>
                      {/* Récapitulatif : quantité minimale seulement, jamais un montant. */}
                      {(p.minOrderQty ?? 1) > 1 && (
                        <p className="mt-1 basis-full text-[0.6875rem] text-muted-foreground">
                          {`${t("detail.minOrder")} : ${Math.max(1, p.minOrderQty ?? 1)}`}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="border-t border-hairline p-4 sm:p-5">
              <label htmlFor="note" className="mb-1.5 block font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{t("acc.noteLabel")}</label>
              <textarea id="note" maxLength={4000} disabled={requestPublic.isPending || requestDossier.isPending} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("acc.notePh")} className="textarea min-h-[6rem]" />
              {requestDossier.isError && <p className="mt-3 border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{requestDossier.error.message || t("con.errorGeneric")}</p>}
            </div>
          </section>

          <aside className="h-fit border border-hairline bg-white p-5 lg:sticky lg:top-24">
            <p className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{decision.decisionTitle}</p>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={decision.decisionLabel}>
              <span className="btn btn--dark btn--sm" aria-pressed="true">{decision.decisionQuote}</span>
            </div>
            <div className="mt-4 divide-y divide-hairline border-y border-hairline py-1 text-sm">
              <div className="flex justify-between gap-3 py-3"><span className="text-muted-foreground">{t("adm.categoryProducts")}</span><span className="font-medium text-ink">{recapLines.length}</span></div>
              <div className="flex justify-between gap-3 py-3"><span className="text-muted-foreground">{t("acc.qty")}</span><span className="font-medium text-ink">{recapQuantity}</span></div>
            </div>
            <p className="mt-4 border-s-2 border-brand bg-paper-2 px-3 py-2 text-[0.6875rem] leading-relaxed text-ink">{quote ? decision.decisionHint : t("acc.noPayment")}</p>
            {summaryMessage && <p role="alert" className="mt-2 text-xs text-destructive">{summaryMessage}</p>}
            <form onSubmit={event => { event.preventDefault(); submitGuest(); }} className="mt-4 space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">{t("acc.guestHint")}</p>
                {!user && <label className="block text-sm font-medium" htmlFor="guest-name">{t("acc.guestName")}
                  <input id="guest-name" required minLength={2} maxLength={160} value={guestName} disabled={requestPublic.isPending} onChange={e => { setGuestName(e.target.value); setGuestError(null); }} autoComplete="name" className="input mt-1.5 w-full" />
                </label>}
                {!user && <label className="block text-sm font-medium" htmlFor="guest-email">{t("acc.guestEmail")}
                  <input id="guest-email" type="email" required maxLength={254} value={guestEmail} disabled={requestPublic.isPending} onChange={e => { setGuestEmail(e.target.value); setGuestError(null); }} autoComplete="email" dir="ltr" className="input mt-1.5 w-full" />
                </label>}
                {guestError && <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{guestError}</p>}
                {summaryMessage && !missing.length && <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive" role="status">{summaryMessage}</p>}
                <button type="submit" disabled={incomplete || requestPublic.isPending || requestDossier.isPending} className="btn btn--primary w-full">
                  {requestPublic.isPending || requestDossier.isPending ? t("acc.submitting") : decision.decisionConfirm} <span className="arw">→</span>
                </button>
                <button type="button" onClick={() => setStep(1)} disabled={requestPublic.isPending || requestDossier.isPending} className="btn btn--ghost w-full text-ink">← {t("acc.backToSelection")}</button>
                <Link href="/urunler" className="block text-center text-sm text-brand underline underline-offset-4">{t("acc.browse")}</Link>
            </form>
          </aside>
        </div>
      )}
      {detailProduct && <ProductQuickView code={detailProduct.code} onClose={() => setDetailId(null)}
        actions={<div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setDetailId(null)} className="btn btn--ghost text-ink">{productAction.close}</button>
          {!lines.some(line => line.productId === detailProduct.id) && (
            <button type="button" onClick={() => { add(detailProduct.id); setDetailId(null); }} disabled={lines.length >= 50} className="btn btn--primary">
              {t("acc.add")}
            </button>
          )}
        </div>} />}
    </PageShell>
  );
}
