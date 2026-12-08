import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";

export default function AdminAnalytics() {
  const { t } = useI18n();
  const data = trpc.admin.analytics.useQuery();
  if (data.isLoading) return <AdminShell><Spinner label={t("adm.loading")} /></AdminShell>;
  const c = (data.data?.counts ?? {}) as Record<string, number>;
  const top = data.data?.topReferences ?? [];
  const trend = data.data?.orderTrend ?? [];

  return (
    <AdminShell>
      <h2 className="mb-4 font-display text-xl font-semibold text-paper">{t("adm.analytics")}</h2>
      <div className="grid gap-px border border-paper/15 bg-paper/15 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { n: c.products ?? 0, l: t("adm.totalProducts") },
          { n: c.activeProducts ?? 0, l: t("adm.activeProducts") },
          { n: c.orders ?? 0, l: t("adm.totalOrders") },
          { n: c.pendingOrders ?? 0, l: t("adm.pendingOrders") },
          { n: c.quotes ?? 0, l: t("adm.totalQuotes") },
          { n: c.newQuotes ?? 0, l: t("adm.newQuotes") },
          { n: c.users ?? 0, l: t("adm.users") },
          { n: c.subscribers ?? 0, l: t("adm.subscribers") },
        ].map((s, i) => (
          <div key={i} className="bg-ink px-5 py-5">
            <b className="block font-display text-3xl font-semibold text-paper">{s.n}</b>
            <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{s.l}</span>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="border border-paper/15 bg-steel p-4">
          <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.topRefs")}</h3>
          {top.length === 0 ? (
            <EmptyState title={t("adm.none")} />
          ) : (
            <ul className="space-y-2">
              {top.map((r) => (
                <li key={r.code} className="flex items-center justify-between border-b border-paper/10 pb-2 text-sm">
                  <span className="font-mono text-paper">{r.code}</span>
                  <span className="font-mono text-paper/60">{r.qty}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border border-paper/15 bg-steel p-4">
          <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.trend30")}</h3>
          {trend.length === 0 ? (
            <EmptyState title={t("adm.none")} />
          ) : (
            <ul className="space-y-1">
              {trend.map((r) => (
                <li key={r.day} className="flex items-center justify-between text-xs">
                  <span className="font-mono text-paper/60">{r.day}</span>
                  <span className="font-mono text-paper">{r.n}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
