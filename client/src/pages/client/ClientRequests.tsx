import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { InitialQuotePdf } from "@/components/InitialQuotePdf";
import { AccountShell } from "./ClientDashboard";
import { useSupportCopy } from "./supportCopy";
import { Link } from "wouter";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ProductVisual } from "@/components/ProductVisual";

/**
 * Mes demandes de devis.
 *
 * Les demandes de devis ne sont pas des commandes : elles sont envoyées depuis
 * la page contact, sans compte obligatoire, et rattachées ici par l'adresse
 * e-mail du client connecté. La page le dit explicitement pour qu'aucune
 * demande ne soit prise pour une confirmation d'achat.
 */
export default function ClientRequests() {
  const { t, locale } = useI18n();
  const l = useSupportCopy();
  const { user } = useAuth();
  const [productCode, setProductCode] = useState<string | null>(null);

  // The server checks the authenticated account and returns only its own lines.
  const mine = trpc.quotes.mineByEmail.useQuery(
    { email: user?.email ?? "" },
    { enabled: Boolean(user?.email), refetchInterval: 30000 },
  );

  // A cached single-item response can still come from the preceding release.
  const rows = (mine.data ?? []).map(row => ({
    ...row,
    items: row.items ?? (row.productCode
      ? [{productCode: row.productCode, name: null, quantity: row.quantity}] : []),
  }));

  // Image et famille des pièces demandées, pour une ligne lisible.
  const codes = [...new Set(rows.flatMap(row => row.items.map(item => item.productCode)).filter(Boolean))].slice(0, 60);
  const products = trpc.products.byCodes.useQuery({ codes }, { enabled: codes.length > 0, staleTime: 5 * 60_000 });
  const productsByCode = new Map<string, { imageKey?: string | null; category?: string | null }>();
  for (const product of products.data ?? []) {
    for (const key of [product.code, product.stockCode, product.nsn]) {
      if (key) productsByCode.set(key.toLowerCase(), product);
    }
  }

  return (
    <AccountShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-ink">{t("cli.requestsTitle")}</h2>
        <Link href="/hesabim/yeni-siparis?quote=1" className="btn btn--primary btn--sm">
          {t("nav.quote")} <span className="arw">→</span>
        </Link>
      </div>

      <p className="mb-5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("cli.quoteNotice")}</p>

      {mine.isLoading && <Spinner label={t("acc.loading")} />}

      {mine.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void mine.refetch()} className="btn btn--ghost btn--sm text-ink">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {mine.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t("cli.noRequests")}
          hint={t("cli.noRequestsHint")}
          action={
            <Link href="/urunler" className="btn btn--primary btn--sm">
              {t("acc.browse")} <span className="arw">→</span>
            </Link>
          }
        />
      )}

      <div className="space-y-4">
        {rows.map(r => (
          <article key={r.id} aria-label={r.reference} className="overflow-hidden rounded-xl border border-hairline bg-white text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-paper-2 px-4 py-3">
              <div className="min-w-0">
                <h3 dir="ltr" className="font-mono text-sm font-semibold text-ink">{r.reference}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("cli.received")} · {new Date(r.createdAt).toLocaleDateString(localeTagOf(locale), {dateStyle:"medium"})}
                </p>
              </div>
              {r.initialProforma && <InitialQuotePdf quoteId={r.id} />}
              <StatusPill status={r.status} />
            </div>

            {r.items.length > 0 && (
              <ul className="divide-y divide-hairline" aria-label={t("cli.product")}>
                {r.items.map(item => {
                  const product = productsByCode.get(item.productCode.toLowerCase());
                  return (
                  <li key={item.productCode}>
                    <button type="button" onClick={() => setProductCode(item.productCode)}
                      aria-label={[`${t("detail.open")} ${item.productCode}`, item.name,
                        item.quantity != null && `${t("cli.qty")} ${item.quantity}`].filter(Boolean).join(" · ")}
                      className="group flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 text-start transition-colors hover:bg-brand/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
                      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2">
                        <ProductVisual src={product?.imageKey} alt={item.name ?? item.productCode} category={product?.category ?? "mecanique"} code={item.productCode} photoPendingLabel={t("cat.photoPending")} />
                      </span>
                      <span className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">
                        <bdi dir="ltr" className="font-mono text-xs font-bold text-brand">{item.productCode}</bdi>
                        {item.name && <span dir="auto" className="mt-1 block font-medium text-ink">{item.name}</span>}
                      </span>
                      {item.quantity != null && (
                        <span className="max-w-full rounded-md bg-brand/10 px-3 py-1 font-semibold tabular-nums text-brand [overflow-wrap:anywhere]">
                          <span className="sr-only">{t("cli.qty")} </span>× <bdi>{item.quantity}</bdi>
                        </span>
                      )}
                      <span className="flex items-center gap-2 text-xs font-semibold text-brand group-hover:underline">
                        {t("detail.open")} <span aria-hidden="true" className="rtl:rotate-180">→</span>
                      </span>
                    </button>
                  </li>
                  );
                })}
              </ul>
            )}

            {r.quotationUnitPrice != null && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline px-4 py-3">
                <div className="min-w-0">
                  <strong>{l.offer} · <bdi dir="ltr">{r.quotationUnitPrice} {r.quotationCurrency}</bdi></strong>
                  {r.quotationValidUntil && <p>{l.until} {r.quotationValidUntil}</p>}
                  {r.quotationNote && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{r.quotationNote}</p>}
                </div>
                {r.expired ? <span>{l.expired}</span> : r.productCode && (
                  <Link className="btn btn--primary btn--sm" href={"/hesabim/yeni-siparis?offer="+r.id}>{l.order}</Link>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AccountShell>
  );
}
