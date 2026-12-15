import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { ProductQuickView } from "@/components/ProductQuickView";

const STATUSES = ["all", "submitted", "review", "production", "shipped", "delivered", "cancelled"] as const;

export default function ClientOrders() {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<(typeof STATUSES)[number]>("all");
  const [search, setSearch] = useState("");
  const [productCode, setProductCode] = useState<string | null>(null);
  const orders = trpc.orders.minePaged.useQuery({ status: filter, term: search || undefined, pageSize: 20 });
  const rows = orders.data?.items ?? [];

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
          <Link href="/hesabim/yeni-siparis" className="btn btn--primary btn--sm">
            {t("acc.newOrder")} <span className="arw">→</span>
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
        <div className="overflow-x-auto border border-hairline bg-white">
          <table className="dtable">
            <thead>
              <tr>
                <th>{t("acc.reference")}</th>
                <th>{t("acc.date")}</th>
                <th>{t("acc.items")}</th>
                <th>{t("acc.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className="font-mono text-[0.75rem] font-medium text-ink" dir="ltr">
                    {o.reference}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {new Date(o.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                  </td>
                  <td className="text-muted-foreground">
                    <p>{o.items.length} · {o.items.reduce((n, i) => n + i.quantity, 0)} {t("acc.qty")}</p>
                    {o.items.slice(0, 3).map((item) => (
                      <button key={item.id} type="button" onClick={() => setProductCode(item.productCode)} className="mt-1 block max-w-[18rem] truncate text-start text-xs text-brand hover:underline" title={`${item.productName} · ${item.productCode}`}>
                        {item.productName} <span className="font-mono" dir="ltr">({item.productCode})</span>
                      </button>
                    ))}
                    {o.items.length > 3 && <p className="mt-1 text-xs">+{o.items.length - 3}</p>}
                  </td>
                  <td>
                    <StatusPill status={o.status} />
                  </td>
                  <td className="text-end">
                    <Link
                      href={`/hesabim/siparisler/${o.id}`}
                      className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                    >
                      {t("acc.detail")} →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AccountShell>
  );
}
