import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { SupportInbox } from "./SupportInbox";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ShipmentPhotos } from "@/components/ShipmentPhotos";
import OperationsHelp from "./OperationsHelp";

const STATUSES = ["submitted", "review", "production", "shipped", "delivered", "cancelled"] as const;
const NEXT_STATUSES: Record<string, readonly string[]> = {
  submitted: ["review", "cancelled"],
  review: ["production", "cancelled"],
  production: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default function AdminOrders() {
  const { t } = useI18n();
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [productCode, setProductCode] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const orders = trpc.admin.orders.useQuery({ status: filter === "all" ? undefined : (filter as (typeof STATUSES)[number]), term: search || undefined });
  const detail = trpc.admin.orderById.useQuery({ id: openId ?? "" }, { enabled: Boolean(openId) });
  const utils = trpc.useUtils();
  const setStatus = trpc.admin.setOrderStatus.useMutation({
    onSuccess: (res) => {
      setFeedback({
        ok: true,
        text: res.email.sent ? t("adm.emailSent") : res.email.detail ? `${t("adm.emailNotSent")} — ${res.email.detail}` : t("adm.updated"),
      });
      setNote("");
      void orders.refetch();
      void detail.refetch();
      // Les compteurs du tableau de bord suivent le changement de statut.
      void utils.admin.stats.invalidate();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });

  const rows = orders.data?.items ?? [];

  return (
    <AdminShell>
      <SupportInbox openOrder={setOpenId} />
      <OperationsHelp id="internalOrders" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("adm.search")}
          className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
        />
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
            className={cn(
              "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em]",
              filter === "all" ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
            )}
          >
            {t("adm.filterAll")}
          </button>
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              aria-pressed={filter === s}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em]",
                filter === s ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {t(`st.${s}` as "st.submitted")}
            </button>
          ))}
          {orders.isSuccess && (
            <span className="ms-2 self-center font-mono text-[0.625rem] text-paper/40">
              {rows.length} {t("adm.results")}
            </span>
          )}
        </div>
      </div>

      {orders.isLoading && <Spinner label={t("adm.loading")} />}

      {orders.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void orders.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {orders.isSuccess && rows.length === 0 && (
        <EmptyState
          title={filter === "all" ? t("adm.noOrders") : t("adm.none")}
          hint={filter === "all" ? t("adm.noOrdersHint") : undefined}
        />
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("acc.reference")}</th>
                <th>{t("adm.customer")}</th>
                <th>{t("acc.date")}</th>
                <th>{t("acc.items")}</th>
                <th>{t("acc.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-[0.75rem] font-medium text-paper" dir="ltr">
                    {r.reference}
                  </td>
                  <td>
                    <p className="text-sm text-paper/85">{r.customerName ?? "—"}</p>
                    <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                      {r.customerEmail ?? "—"}
                    </p>
                  </td>
                  <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                  <td className="text-paper/70">{r.items.length}</td>
                  <td>
                    <StatusPill status={r.status} />
                  </td>
                  <td className="text-end">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenId(r.id);
                        setFeedback(null);
                        setNote("");
                      }}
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

      {/* detail + status change */}
      {openId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/70" onClick={() => setOpenId(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-paper/20 bg-steel p-6 text-paper">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow mb-1">{t("adm.orderDetail")}</p>
                <h3 className="font-display text-xl font-semibold text-paper" dir="ltr">
                  {detail.data?.reference ?? "…"}
                </h3>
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

            {detail.isLoading && <Spinner label={t("adm.loading")} />}

            {detail.data && (
              <>
                <div className="mb-4 flex items-center gap-3">
                  <StatusPill status={detail.data.status} />
                  <span className="font-mono text-[0.625rem] text-paper/45">
                    {new Date(detail.data.createdAt).toLocaleString()}
                  </span>
                </div>

                <table className="dtable text-paper">
                  <thead>
                    <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                      <th>{t("adm.code")}</th>
                      <th>{t("nav.products")}</th>
                      <th className="text-end">{t("acc.qty")}</th>
                    </tr>
                  </thead>
                  <tbody className="[&>tr]:border-paper/10">
                    {detail.data.items.map((it) => (
                      <tr key={it.id}>
                        <td className="font-mono text-[0.75rem] text-brand" dir="ltr">
                          <button type="button" onClick={() => setProductCode(it.productCode)} className="hover:underline focus-visible:outline-2 focus-visible:outline-brand">{it.productCode}</button>
                        </td>
                        <td className="text-paper/85"><button type="button" onClick={() => setProductCode(it.productCode)} className="text-start hover:text-brand hover:underline">{it.productName}</button></td>
                        <td className="text-end font-mono text-paper/85">{it.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ShipmentPhotos key={detail.data.id} documents={detail.data.documents} />
                {detail.data.customerNote && (
                  <div className="mt-4 border-s-2 border-brand bg-ink/40 p-3">
                    <p className="mb-1 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">{t("adm.customerNote")}</p>
                    <p className="whitespace-pre-wrap text-sm text-paper/85">{detail.data.customerNote}</p>
                  </div>
                )}

                <div className="mt-5 border-t border-paper/15 pt-4">
                  <p className="mb-2 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">{t("adm.changeStatus")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {STATUSES.filter((s) => NEXT_STATUSES[detail.data!.status]?.includes(s)).map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={setStatus.isPending}
                        onClick={() => setStatus.mutate({ orderId: openId, status: s, note: note.trim() || null, notify })}
                        className={cn(
                          "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors disabled:opacity-40",
                          "border-paper/25 text-paper/70 hover:border-paper/60 hover:text-paper",
                        )}
                      >
                        {t(`st.${s}` as "st.submitted")}
                      </button>
                    ))}
                  </div>

                  <label htmlFor="statusNote" className="mt-3 block text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">
                    {t("adm.statusNote")}
                  </label>
                  <textarea
                    id="statusNote"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t("adm.statusNotePh")}
                    className="textarea mt-1 min-h-[4.5rem] border-paper/25 bg-ink/50 text-paper placeholder:text-paper/30"
                  />

                  <label className="mt-2 flex items-center gap-2 text-xs text-paper/60">
                    <input
                      type="checkbox"
                      checked={notify}
                      onChange={(e) => setNotify(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#b8873c]"
                    />
                    {t("adm.notify")}
                  </label>

                  {feedback && (
                    <p
                      className={cn(
                        "mt-3 border px-3 py-2 text-xs leading-relaxed",
                        feedback.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-destructive/40 bg-destructive/10 text-red-200",
                      )}
                    >
                      {feedback.text}
                    </p>
                  )}
                </div>

                <div className="mt-5 border-t border-paper/15 pt-4">
                  <p className="mb-2 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">{t("adm.timeline")}</p>
                  <ol className="space-y-2">
                    {detail.data.events.map((e) => (
                      <li key={e.id} className="flex flex-wrap items-center gap-2 text-xs">
                        <StatusPill status={e.status} />
                        <span className="font-mono text-[0.625rem] text-paper/40">
                          {new Date(e.createdAt).toLocaleString()}
                        </span>
                        {e.note && <span className="text-paper/60">— {e.note}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AdminShell>
  );
}
