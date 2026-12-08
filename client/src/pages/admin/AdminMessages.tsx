import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";

const TABS = ["reviews", "transfers", "newsletter"] as const;

/**
 * `/admin/messages` — les trois canaux repris du site d'origine : avis produits
 * (« Yorumlar »), notifications de virement (« Havale Bildirim ») et abonnés à
 * la lettre d'information (« Kampanyalardan Haberdar Olun »).
 */
export default function AdminMessages() {
  const { t } = useI18n();
  const [tab, setTab] = useState<(typeof TABS)[number]>("reviews");

  const reviews = trpc.admin.reviews.useQuery();
  const transfers = trpc.admin.transfers.useQuery();
  const subscribers = trpc.admin.newsletter.useQuery();

  const setReview = trpc.admin.setReviewStatus.useMutation({ onSuccess: () => reviews.refetch() });
  const setTransfer = trpc.admin.setTransferStatus.useMutation({ onSuccess: () => transfers.refetch() });

  const labels: Record<(typeof TABS)[number], string> = {
    reviews: t("adm.reviews"),
    transfers: t("adm.transfers"),
    newsletter: t("adm.newsletter"),
  };

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-paper">{t("adm.messages")}</h2>
        <div className="flex flex-wrap gap-1">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                tab === key ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {labels[key]}
            </button>
          ))}
        </div>
      </div>

      {tab === "reviews" && (
        <>
          {reviews.isLoading && <Spinner label={t("adm.loading")} />}
          {reviews.isSuccess && (reviews.data ?? []).length === 0 && (
            <EmptyState title={t("adm.noReviews")} hint={t("rev.formHint")} />
          )}
          {(reviews.data ?? []).length > 0 && (
            <div className="overflow-x-auto border border-paper/15 bg-steel">
              <table className="dtable text-paper">
                <thead>
                  <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                    <th>{t("adm.received")}</th>
                    <th>{t("adm.products")}</th>
                    <th>{t("adm.contact")}</th>
                    <th>{t("acc.status")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                  {(reviews.data ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="max-w-[16rem]">
                        <p className="font-mono text-[0.625rem] text-brand" dir="ltr">
                          {r.productCode ?? "—"}
                        </p>
                        <p className="text-sm text-paper/80">{r.productName ?? ""}</p>
                        <p className="mt-1 text-[0.75rem] text-paper/55">
                          {"★".repeat(r.rating)} {r.body}
                        </p>
                      </td>
                      <td>
                        <p className="text-sm text-paper">{r.authorName}</p>
                        {r.email && (
                          <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                            {r.email}
                          </p>
                        )}
                      </td>
                      <td>
                        <StatusPill status={r.status === "published" ? "delivered" : "cancelled"} />
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          onClick={() =>
                            setReview.mutate({ id: r.id, status: r.status === "published" ? "hidden" : "published" })
                          }
                          className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                        >
                          {r.status === "published" ? t("adm.hide") : t("adm.publish")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === "transfers" && (
        <>
          {transfers.isLoading && <Spinner label={t("adm.loading")} />}
          {transfers.isSuccess && (transfers.data ?? []).length === 0 && (
            <EmptyState title={t("adm.noTransfers")} hint={t("trf.lead")} />
          )}
          {(transfers.data ?? []).length > 0 && (
            <div className="overflow-x-auto border border-paper/15 bg-steel">
              <table className="dtable text-paper">
                <thead>
                  <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                    <th>{t("adm.received")}</th>
                    <th>{t("trf.order")}</th>
                    <th>{t("trf.payer")}</th>
                    <th>{t("trf.amount")}</th>
                    <th>{t("acc.status")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                  {(transfers.data ?? []).map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="font-mono text-[0.75rem] text-paper" dir="ltr">
                        {r.orderReference}
                      </td>
                      <td>
                        <p className="text-sm text-paper">{r.payerName}</p>
                        <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                          {r.email ?? ""}
                        </p>
                        {r.bank && <p className="text-[0.6875rem] text-paper/40">{r.bank}</p>}
                      </td>
                      <td className="whitespace-nowrap font-mono text-sm text-paper" dir="ltr">
                        {r.amount}
                        {r.transferDate && (
                          <span className="block text-[0.625rem] text-paper/40">{r.transferDate}</span>
                        )}
                      </td>
                      <td>
                        <StatusPill status={r.status === "confirmed" ? "delivered" : r.status === "read" ? "review" : "new"} />
                      </td>
                      <td className="text-end">
                        <div className="flex justify-end gap-3">
                          {r.status === "new" && (
                            <button
                              type="button"
                              onClick={() => setTransfer.mutate({ id: r.id, status: "read" })}
                              className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/60 hover:text-paper"
                            >
                              {t("adm.markRead")}
                            </button>
                          )}
                          {r.status !== "confirmed" && (
                            <button
                              type="button"
                              onClick={() => setTransfer.mutate({ id: r.id, status: "confirmed" })}
                              className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                            >
                              {t("adm.confirmTransfer")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === "newsletter" && (
        <>
          {subscribers.isLoading && <Spinner label={t("adm.loading")} />}
          {subscribers.isSuccess && (subscribers.data ?? []).length === 0 && (
            <EmptyState title={t("adm.noSubscribers")} hint={t("home.newsBody")} />
          )}
          {(subscribers.data ?? []).length > 0 && (
            <div className="overflow-x-auto border border-paper/15 bg-steel">
              <table className="dtable text-paper">
                <thead>
                  <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                    <th>{t("adm.received")}</th>
                    <th>E-mail</th>
                    <th>{t("lang.label")}</th>
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                  {(subscribers.data ?? []).map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </td>
                      <td className="font-mono text-[0.75rem] text-paper" dir="ltr">
                        {s.email}
                      </td>
                      <td className="font-mono text-[0.625rem] uppercase text-paper/50">{s.locale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
