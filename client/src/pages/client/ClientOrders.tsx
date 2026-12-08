import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";

export default function ClientOrders() {
  const { t } = useI18n();
  const orders = trpc.orders.mine.useQuery();
  const rows = orders.data ?? [];

  return (
    <AccountShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-ink">{t("acc.orders")}</h2>
        <Link href="/hesabim/yeni-siparis" className="btn btn--primary btn--sm">
          {t("acc.newOrder")} <span className="arw">→</span>
        </Link>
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
                    {new Date(o.createdAt).toLocaleDateString()}
                  </td>
                  <td className="text-muted-foreground">
                    {o.items.length} · {o.items.reduce((n, i) => n + i.quantity, 0)} {t("acc.qty")}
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
    </AccountShell>
  );
}
