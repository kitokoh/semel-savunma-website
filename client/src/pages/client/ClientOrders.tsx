import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, localeTagOf, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ProductVisual } from "@/components/ProductVisual";

const STATUSES = ["all", "submitted", "review", "production", "shipped", "delivered", "cancelled"] as const;

export default function ClientOrders() {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<(typeof STATUSES)[number]>("all");
  const [search, setSearch] = useState("");
  const [productCode, setProductCode] = useState<string | null>(null);
  const orders = trpc.orders.minePaged.useQuery({ status: filter, term: search || undefined, pageSize: 20 });
  const rows = orders.data?.items ?? [];
  const productIds = [...new Set(rows.flatMap((order) => order.items.map((item) => item.productId).filter((id): id is string => Boolean(id))))].slice(0, 100);
  const products = trpc.products.byIds.useQuery({ ids: productIds }, { enabled: productIds.length > 0, staleTime: 5 * 60_000 });
  const productsById = new Map((products.data ?? []).map((product) => [product.id, product]));

  return (
    <AccountShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-ink">{t("acc.orders")}</h2>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.search")}
            className="input max-w-xs"
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as (typeof STATUSES)[number])}
            className="select"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? t("adm.filterAll") : t(`st.${s}` as "st.submitted")}
              </option>
            ))}
          </select>
          <Link href="/hesabim/yeni-siparis?quote=1" className="btn btn--primary btn--sm">
            {t("detail.requestQuote")} <span className="arw">→</span>
          </Link>
        </div>
      </div>

      {orders.isLoading && <Spinner label={t("acc.loading")} />}

      {orders.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t("acc.noOrders")}
          hint={t("acc.noOrdersHint")}
          action={
            <Link href="/urunler" className="btn btn--primary btn--sm">
              {t("acc.browse")} <span className="arw">→</span>
            </Link>
          }
        />
      )}

      {rows.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((order) => (
            <article key={order.id} className="overflow-hidden rounded-xl border border-hairline bg-white shadow-sm">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper-2 px-4 py-4 sm:px-5">
                <div>
                  <p className="eyebrow">{t("acc.reference")}</p>
                  <h3 className="mt-1 font-mono text-sm font-semibold text-ink" dir="ltr">{order.reference}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                    {" · "}<bdi>{t("acc.items")} <strong>{order.items.length.toLocaleString(localeTagOf(locale))}</strong></bdi>
                    {" · "}<bdi>{t("acc.qty")} <strong>{order.items.reduce((n, item) => n + item.quantity, 0).toLocaleString(localeTagOf(locale))}</strong></bdi>
                  </p>
                </div>
                <StatusPill status={order.status} />
              </header>
              <ul className="divide-y divide-hairline">
                {order.items.map((item) => {
                  const product = item.productId ? productsById.get(item.productId) : undefined;
                  const name = product ? pickLocalized(product, "name", locale) : item.productName;
                  return (
                    <li key={item.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2">
                        <ProductVisual src={product?.imageKey} alt={name} category={product?.category ?? "mecanique"} code={item.productCode} photoPendingLabel={t("cat.photoPending")} />
                      </div>
                      <button type="button" onClick={() => setProductCode(item.productCode)} className="min-w-0 flex-1 text-start group">
                        <span className="block line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-brand">{name}</span>
                        <span className="mt-1 block truncate font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                          {item.productCode}{product?.nsn ? ` · NSN ${product.nsn}` : ""}
                        </span>
                      </button>
                      <span className="shrink-0 rounded-md bg-paper-2 px-2.5 py-1 font-mono text-xs font-semibold text-ink">× {item.quantity}</span>
                    </li>
                  );
                })}
              </ul>
              <footer className="flex justify-end border-t border-hairline px-4 py-3 sm:px-5">
                <Link href={`/hesabim/siparisler/${order.id}`} className="btn btn--primary btn--sm">
                  {t("acc.detail")} <span className="arw">→</span>
                </Link>
              </footer>
            </article>
          ))}
        </div>
      )}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AccountShell>
  );
}
