import { useState } from "react";
import { Link, useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { OrderSupport } from "./OrderSupport";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { ErrorNote, Spinner, StatusPill } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { cn } from "@/lib/utils";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ShipmentPhotos } from "@/components/ShipmentPhotos";
import { ProductVisual } from "@/components/ProductVisual";

const FLOW = ["submitted", "review", "production", "shipped", "delivered"] as const;

export default function OrderTracking() {
  const { t, locale } = useI18n();
  const params = useParams<{ id: string }>();
  const [productCode, setProductCode] = useState<string | null>(null);
  const order = trpc.orders.byId.useQuery({ id: params.id ?? "" }, { enabled: Boolean(params.id) });
  const productIds = [...new Set((order.data?.items ?? []).map((item) => item.productId).filter((id): id is string => Boolean(id)))].slice(0, 100);
  const products = trpc.products.byIds.useQuery({ ids: productIds }, { enabled: productIds.length > 0, staleTime: 5 * 60_000 });
  const productsById = new Map((products.data ?? []).map((product) => [product.id, product]));

  return (
    <AccountShell>
      <Link href="/hesabim/siparisler" className="mb-4 inline-flex items-center gap-1.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground hover:text-ink">
        <span className="arw">←</span> {t("acc.back")}
      </Link>

      {order.isLoading && <Spinner label={t("acc.loading")} />}

      {order.isError && (
        <ErrorNote message={t("acc.notFound")} onRetry={() => order.refetch()} retryLabel={t("cat.retry")} />
      )}

      {order.data && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border border-hairline bg-white p-5">
            <div>
              <p className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                {t("acc.reference")}
              </p>
              <h2 className="font-display text-2xl font-semibold text-ink" dir="ltr">
                {order.data.reference}
              </h2>
              <p className="mt-1 font-mono text-[0.6875rem] text-muted-foreground">
                {new Date(order.data.createdAt).toLocaleString(localeTagOf(locale), { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill status={order.data.status} />
              <button type="button" onClick={() => window.print()} className="btn btn--ghost btn--sm print:hidden">
                {t("acc.print")}
              </button>
            </div>
          </div>

          <p className="border-s-2 border-brand bg-paper-2 px-4 py-3 text-sm leading-relaxed text-ink">
            {t("cli.ordersNotice")}
          </p>

          {/* ── progress rail ── */}
          {order.data.status !== "cancelled" && (
            <div className="border border-hairline bg-white p-5">
              <h3 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-brand">{t("acc.tracking")}</h3>
              <ol className="grid gap-3 sm:grid-cols-5">
                {FLOW.map((s, i) => {
                  const currentIdx = FLOW.indexOf(order.data!.status as (typeof FLOW)[number]);
                  const done = currentIdx >= i;
                  return (
                    <li key={s} className="flex items-center gap-2 sm:flex-col sm:items-start">
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[0.625rem]",
                          done ? "border-brand bg-brand text-white" : "border-hairline text-muted-foreground",
                        )}
                      >
                        {done ? "✓" : i + 1}
                      </span>
                      <span className={cn("text-xs", done ? "font-medium text-ink" : "text-muted-foreground")}>
                        {t(`st.${s}` as "st.submitted")}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* ── lines ── */}
          <div className="border border-hairline bg-white">
            <ul className="divide-y divide-hairline md:hidden" aria-label={t("nav.products")}>
              {order.data.items.map((item) => {
                const product = item.productId ? productsById.get(item.productId) : undefined;
                return (
                  <li key={item.id} className="flex items-center gap-3 p-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2">
                      <ProductVisual src={product?.imageKey} alt={item.productName} category={product?.category ?? "mecanique"} code={item.productCode} photoPendingLabel={t("cat.photoPending")} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <button type="button" onClick={() => setProductCode(item.productCode)} className="block w-full text-start text-sm font-medium text-ink hover:text-brand">
                        <span className="line-clamp-2">{item.productName}</span>
                      </button>
                      <bdi dir="ltr" className="mt-1 block font-mono text-[0.625rem] text-muted-foreground">{item.productCode}</bdi>
                    </div>
                    <span className="shrink-0 rounded-md bg-paper-2 px-2.5 py-1 font-mono text-xs font-semibold text-ink">× {item.quantity}</span>
                  </li>
                );
              })}
            </ul>
            <table className="dtable hidden md:table">
              <thead>
                <tr>
                  <th>{t("adm.code")}</th>
                  <th>{t("nav.products")}</th>
                  <th className="text-end">{t("acc.qty")}</th>
                </tr>
              </thead>
              <tbody>
                {order.data.items.map((it) => (
                  <tr key={it.id}>
                    <td className="whitespace-nowrap font-mono text-[0.75rem] text-brand" dir="ltr">
                      <button type="button" onClick={() => setProductCode(it.productCode)} className="hover:underline">{it.productCode}</button>
                    </td>
                    <td className="text-ink">
                      <button type="button" onClick={() => setProductCode(it.productCode)} className="flex items-center gap-3 text-start hover:text-brand hover:underline">
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-hairline bg-paper-2">
                          <ProductVisual src={it.productId ? productsById.get(it.productId)?.imageKey : undefined} alt={it.productName} category={it.productId ? productsById.get(it.productId)?.category ?? "mecanique" : "mecanique"} code={it.productCode} photoPendingLabel={t("cat.photoPending")} />
                        </span>
                        <span>{it.productName}</span>
                      </button>
                    </td>
                    <td className="text-end font-mono text-[0.75rem] text-ink">{it.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ShipmentPhotos key={order.data.id} documents={order.data.documents} />
          <OrderSupport key={order.data.id} order={order.data} />

          {order.data.customerNote && (
            <div className="border border-hairline bg-white p-4">
              <h4 className="mb-1.5 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                {t("acc.note")}
              </h4>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{order.data.customerNote}</p>
            </div>
          )}

          {/* ── timeline ── */}
          <div className="border border-hairline bg-white p-5">
            <h3 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-brand">{t("acc.timeline")}</h3>
            {order.data.events.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("acc.timelineEmpty")}</p>
            )}
            <ol className="space-y-0">
              {order.data.events.map((e, i) => (
                <li key={e.id} className="relative flex gap-4 pb-4 last:pb-0">
                  <div className="flex flex-col items-center">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />
                    {i < order.data!.events.length - 1 && <span className="mt-1 w-px flex-1 bg-hairline" />}
                  </div>
                  <div className="pb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={e.status} />
                      <span className="font-mono text-[0.625rem] text-muted-foreground">
                        {new Date(e.createdAt).toLocaleString(localeTagOf(locale), { dateStyle: "medium", timeStyle: "short" })}
                      </span>
                    </div>
                    {e.note && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{e.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AccountShell>
  );
}
