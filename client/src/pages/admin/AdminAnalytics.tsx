import { useMemo } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";

/**
 * `/admin/analiz` — chiffres du catalogue et des commandes.
 *
 * Les volumes (références, commandes, demandes, comptes) restent en haut ; les
 * deux séries — meilleures références et commandes des 30 derniers jours —
 * deviennent des barres proportionnelles, lisibles sans graphique externe.
 */
export default function AdminAnalytics() {
  const { t } = useI18n();
  const data = trpc.admin.analytics.useQuery();

  const c = (data.data?.counts ?? {}) as Record<string, number>;
  const top = data.data?.topReferences ?? [];
  const trend = data.data?.orderTrend ?? [];

  const maxTop = useMemo(() => Math.max(1, ...top.map((r) => r.qty)), [top]);
  const maxTrend = useMemo(() => Math.max(1, ...trend.map((r) => r.n)), [trend]);
  const trendTotal = useMemo(() => trend.reduce((s, r) => s + r.n, 0), [trend]);

  const stats = [
    { n: c.products ?? 0, l: "adm.totalProducts" as const },
    { n: c.activeProducts ?? 0, l: "adm.activeProducts" as const },
    { n: c.orders ?? 0, l: "adm.totalOrders" as const },
    { n: c.pendingOrders ?? 0, l: "adm.pendingOrders" as const, accent: true },
    { n: c.quotes ?? 0, l: "adm.totalQuotes" as const },
    { n: c.newQuotes ?? 0, l: "adm.newQuotes" as const, accent: true },
    { n: c.users ?? 0, l: "adm.users" as const },
    { n: c.subscribers ?? 0, l: "adm.subscribers" as const },
  ];

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-paper">{t("adm.analytics")}</h2>
        {data.isSuccess && (
          <span className="font-mono text-[0.6875rem] text-paper/40">
            {t("adm.trend30")} · {trendTotal} {t("adm.ordersShort")}
          </span>
        )}
      </div>

      {data.isLoading && <Spinner label={t("adm.loading")} />}

      {data.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.statsError")}</span>
          <button type="button" onClick={() => void data.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {!data.isError && (
        <div className="grid gap-px border border-paper/15 bg-paper/15 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <div
              key={s.l}
              className={cn("relative bg-ink px-5 py-5", s.accent && s.n > 0 && "bg-brand/10")}
            >
              {s.accent && s.n > 0 && <span className="absolute inset-y-0 start-0 w-0.5 bg-brand" aria-hidden="true" />}
              <b className="block font-display text-3xl font-semibold text-paper">
                {data.isLoading ? (
                  <span className="inline-block h-6 w-10 animate-pulse bg-paper/15" aria-hidden="true" />
                ) : (
                  s.n
                )}
              </b>
              <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{t(s.l)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* meilleures références */}
        <div className="border border-paper/15 bg-steel p-4">
          <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.topRefs")}</h3>
          {data.isLoading && <p className="py-6 text-center text-sm text-paper/40">{t("adm.loading")}</p>}
          {data.isSuccess && top.length === 0 && <p className="py-6 text-center text-sm text-paper/40">{t("adm.topRefsEmpty")}</p>}
          <ul className="space-y-2.5">
            {top.map((r) => (
              <li key={r.code}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-mono text-[0.75rem] text-paper" dir="ltr">
                    {r.code}
                  </span>
                  <span className="shrink-0 font-mono text-[0.6875rem] text-paper/60">{r.qty}</span>
                </div>
                <div className="mt-1 h-1 w-full bg-paper/10" aria-hidden="true">
                  <div className="h-full bg-brand" style={{ width: `${Math.round((r.qty / maxTop) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* commandes des 30 derniers jours */}
        <div className="border border-paper/15 bg-steel p-4">
          <h3 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.trend30")}</h3>
          {data.isLoading && <p className="py-6 text-center text-sm text-paper/40">{t("adm.loading")}</p>}
          {data.isSuccess && trend.length === 0 && <p className="py-6 text-center text-sm text-paper/40">{t("adm.trendEmpty")}</p>}
          {trend.length > 0 && (
            <ul className="space-y-1.5">
              {trend.map((r) => (
                <li key={r.day} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 font-mono text-[0.625rem] text-paper/50" dir="ltr">
                    {r.day.slice(5)}
                  </span>
                  <span className="h-2 flex-1 bg-paper/10" aria-hidden="true">
                    <span className="block h-full bg-brand-soft" style={{ width: `${Math.round((r.n / maxTrend) * 100)}%` }} />
                  </span>
                  <span className="w-6 shrink-0 text-end font-mono text-[0.625rem] text-paper">{r.n}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {data.isSuccess && top.length === 0 && trend.length === 0 && (
        <div className="mt-6">
          <EmptyState title={t("adm.none")} hint={t("adm.noOrdersHint")} />
        </div>
      )}
    </AdminShell>
  );
}
