import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { useSupportCopy } from "./supportCopy";
import { Link } from "wouter";
import { ProductQuickView } from "@/components/ProductQuickView";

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

  // `quotes.adminList` est réservée aux administrateurs : un client ne peut pas
  // l'appeler. On interroge donc la route publique de suivi par e-mail, qui
  // renvoie uniquement les demandes de cette adresse.
  const mine = trpc.quotes.mineByEmail.useQuery(
    { email: user?.email ?? "" },
    { enabled: Boolean(user?.email), refetchInterval: 30000 },
  );

  const rows = mine.data ?? [];

  return (
    <AccountShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-ink">{t("cli.requestsTitle")}</h2>
        <Link href="/iletisim" className="btn btn--primary btn--sm">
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

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-hairline bg-white">
          <table className="dtable">
            <thead>
              <tr>
                <th>{t("cli.ref")}</th>
                <th>{t("cli.received")}</th>
                <th>{t("cli.product")}</th>
                <th>{t("cli.qty")}</th>
                <th>{t("cli.status")}</th>
                <th>{l.offer}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-[0.75rem] font-medium text-ink" dir="ltr">
                    {r.reference}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                  </td>
                  <td className="font-mono text-[0.6875rem] text-ink" dir="ltr">
                    {r.productCode ? <button type="button" onClick={() => setProductCode(r.productCode)} className="hover:text-brand hover:underline" aria-label={`${t("detail.open")} ${r.productCode}`}>{r.productCode}</button> : "—"}
                  </td>
                  <td className="text-muted-foreground">{r.quantity ?? "—"}</td>
                  <td>
                    <StatusPill status={r.status} />
                  </td>
                  <td className="min-w-56 whitespace-normal">
                    {r.quotationUnitPrice == null ? "—" : <>
                      <strong dir="ltr">{r.quotationUnitPrice} {r.quotationCurrency}</strong>
                      <p>{l.until} {r.quotationValidUntil}</p>
                      {r.quotationNote && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{r.quotationNote}</p>}
                      {r.expired ? <span>{l.expired}</span> : r.productCode && <Link className="btn btn--primary btn--sm mt-2" href={"/hesabim/yeni-siparis?offer="+r.id}>{l.order}</Link>}
                    </>}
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
