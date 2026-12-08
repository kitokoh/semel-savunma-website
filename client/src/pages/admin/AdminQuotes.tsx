import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";

const FILTERS = ["all", "new", "read", "quoted", "closed"] as const;

/**
 * « À traiter » = demandes jamais lues. C'est le seul filtre qui appelle une
 * action immédiate ; les autres servent au suivi.
 */

export default function AdminQuotes() {
  const { t } = useI18n();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const quotes = trpc.quotes.adminList.useQuery({ status: filter === "all" ? undefined : filter, term: search || undefined });
  const utils = trpc.useUtils();
  const setStatus = trpc.quotes.setStatus.useMutation({
    onSuccess: () => {
      void quotes.refetch();
      // Le tableau de bord compte les demandes non lues : il doit suivre.
      void utils.admin.stats.invalidate();
    },
  });

  const rows = quotes.data ?? [];
  const open = rows.find((r) => r.id === openId) ?? null;

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-paper">{t("adm.quotes")}</h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("adm.search")}
          className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
        />
        <div className="flex flex-wrap items-center gap-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                filter === f ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {f === "all" ? t("adm.filterAll") : t(`st.${f}` as "st.new")}
            </button>
          ))}
          {quotes.isSuccess && (
            <span className="ms-2 font-mono text-[0.625rem] text-paper/40">
              {rows.length} {t("adm.results")}
            </span>
          )}
        </div>
      </div>

      <p className="mb-4 text-xs leading-relaxed text-paper/40">{t("adm.quoteVsOrder")}</p>

      {quotes.isLoading && <Spinner label={t("adm.loading")} />}

      {quotes.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void quotes.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {quotes.isSuccess && rows.length === 0 && (
        <EmptyState
          title={filter === "all" ? t("adm.noQuotes") : t("adm.none")}
          hint={filter === "all" ? t("adm.noQuotesHint") : undefined}
        />
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("adm.received")}</th>
                <th>{t("adm.contact")}</th>
                <th>{t("adm.request")}</th>
                <th>{t("adm.mail")}</th>
                <th>{t("acc.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                  <td>
                    <p className="text-sm font-medium text-paper">{r.fullName}</p>
                    <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                      {r.email}
                    </p>
                    {r.company && <p className="text-[0.6875rem] text-paper/40">{r.company}</p>}
                  </td>
                  <td className="max-w-[16rem]">
                    <p className="truncate text-sm text-paper/80">{r.message}</p>
                    {r.productCode && (
                      <p className="font-mono text-[0.625rem] text-brand" dir="ltr">
                        {r.productCode}
                        {r.quantity ? ` × ${r.quantity}` : ""}
                      </p>
                    )}
                  </td>
                  <td>
                    <span
                      className={cn(
                        "font-mono text-[0.625rem] uppercase",
                        r.emailSent ? "text-emerald-300" : "text-brand-soft",
                      )}
                    >
                      {r.emailSent ? t("adm.mailSent") : t("adm.mailFailed")}
                    </span>
                  </td>
                  <td>
                    <StatusPill status={r.status} />
                  </td>
                  <td className="text-end">
                    <button
                      type="button"
                      onClick={() => setOpenId(r.id)}
                      className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                    >
                      {t("acc.detail")} →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* detail drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/70" onClick={() => setOpenId(null)} aria-hidden="true" />
          <div className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto border border-paper/20 bg-steel p-6 text-paper">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow mb-1">{t("adm.quoteDetail")}</p>
                <h3 className="font-display text-xl font-semibold text-paper">{open.fullName}</h3>
                <p className="font-mono text-[0.6875rem] text-paper/50" dir="ltr">
                  {open.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenId(null)}
                aria-label={t("adm.close")}
                className="text-2xl leading-none text-paper/50 hover:text-paper"
              >
                ×
              </button>
            </div>

            <dl className="grid gap-3 border-t border-paper/15 pt-4 sm:grid-cols-2">
              {[
                [t("con.company"), open.company],
                [t("con.phone"), open.phone],
                [t("con.country"), open.country],
                [t("con.productCode"), open.productCode],
                [t("con.quantity"), open.quantity],
                [t("lang.label"), open.locale.toUpperCase()],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={String(k)}>
                    <dt className="text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">{k}</dt>
                    <dd className="text-sm text-paper/85" dir="auto">
                      {v}
                    </dd>
                  </div>
                ))}
            </dl>

            <div className="mt-4 border-t border-paper/15 pt-4">
              <p className="mb-1.5 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">{t("adm.message")}</p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-paper/85">{open.message}</p>
            </div>

            {!open.emailSent && open.emailError && (
              <p className="mt-4 border border-brand/40 bg-brand/10 px-3 py-2 text-xs leading-relaxed text-brand-soft">
                {open.emailError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2 border-t border-paper/15 pt-4">
              {open.status !== "read" && (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: open.id, status: "read" })}
                  className="btn btn--ghost btn--sm text-paper"
                >
                  {t("adm.markRead")}
                </button>
              )}
              {open.status !== "quoted" && (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: open.id, status: "quoted" })}
                  className="btn btn--primary btn--sm"
                >
                  {t("adm.markQuoted")}
                </button>
              )}
              {open.status !== "closed" ? (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: open.id, status: "closed" })}
                  className="btn btn--ghost btn--sm text-paper"
                >
                  {t("adm.markClosed")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStatus.mutate({ id: open.id, status: "new" })}
                  className="btn btn--ghost btn--sm text-paper"
                >
                  {t("adm.reopen")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
