import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { downloadBase64File } from "@/lib/downloadXlsx";
import { AdminShell } from "./AdminDashboard";
import { ProductQuickView } from "@/components/ProductQuickView";
import { PriceEditor, businessDay } from "@/components/PriceEditor";
import { catalogueAdminCopy } from "@/components/catalogue-admin-copy";

/**
 * Page Prix : l'éditeur de tarif est partagé avec le détail produit du
 * catalogue (`PriceEditor`). La page garde l'historique, la recherche, la
 * publication explicite et l'export XLSX interne.
 */
export default function AdminPrices() {
  const { t, locale } = useI18n();
  const copy = catalogueAdminCopy(locale);
  const today = businessDay();
  const [showEditor, setShowEditor] = useState(false);
  const [productCode, setProductCode] = useState<string | null>(null);
  const [term, setTerm] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const prices = trpc.commercialPrices.list.useQuery({ term: term || undefined });
  const utils = trpc.useUtils();
  const update = trpc.commercialPrices.update.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.priceUpdated") });
      void utils.commercialPrices.list.invalidate();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const exportXlsx = trpc.commercialPrices.exportXlsx.useMutation({
    onSuccess: (result) => {
      downloadBase64File(result.filename, result.base64);
      setFeedback({ ok: true, text: t("adm.exported") });
    },
    onError: (e) => setFeedback({ ok: false, text: e.message || t("adm.exportError") }),
  });
  const activeCount = useMemo(
    () => (prices.data ?? []).filter((p) => p.validFrom <= today && (!p.validUntil || p.validUntil >= today)).length,
    [prices.data, today],
  );

  return (
    <AdminShell>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEditor((open) => !open)}
            aria-expanded={showEditor}
            aria-controls="price-editor-panel"
            className="btn btn--primary btn--sm"
          >
            {showEditor ? copy.hidePriceForm : t("adm.priceAdd")}
          </button>
          <span className="font-mono text-xs text-paper/55">
            <b className="text-paper">{activeCount}</b> {t("adm.currentPrices")}
          </span>
        </div>
        <details className="max-w-full text-paper/60">
          <summary className="cursor-pointer text-xs">{copy.info}</summary>
          <p className="mt-1 max-w-2xl text-xs text-paper/55">{t("adm.pricePrivateHint")}</p>
          <p className="mt-1 max-w-2xl text-xs text-paper/55">{t("adm.exportInternalHint")}</p>
        </details>
      </div>

      {showEditor && (
        <div id="price-editor-panel">
          <PriceEditor className="mb-4" onSaved={() => void utils.commercialPrices.list.invalidate()} />
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base text-paper sm:text-lg">{t("adm.priceHistory")}</h3>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-none">
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t("adm.search")}
            aria-label={t("adm.search")}
            dir="auto"
            autoComplete="off"
            className="input min-w-0 flex-1 border-paper/20 bg-ink text-paper sm:w-56 sm:flex-none"
          />
          <button
            type="button"
            onClick={() => exportXlsx.mutate({ term: term || undefined })}
            disabled={exportXlsx.isPending || prices.isLoading || prices.isError}
            className="btn btn--ghost btn--sm text-paper disabled:opacity-40"
          >
            {exportXlsx.isPending ? t("adm.loading") : t("adm.exportInternal")}
          </button>
        </div>
      </div>
      {feedback && (
        <p role="status" className={`mb-3 text-sm ${feedback.ok ? "text-emerald-300" : "text-red-300"}`}>
          {feedback.text}
        </p>
      )}
      {prices.isLoading ? (
        <p className="py-8 text-sm text-paper/50">{t("adm.loading")}</p>
      ) : prices.isError ? (
        <p role="alert" className="py-8 text-sm text-red-300">{prices.error.message}</p>
      ) : (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("adm.reference")}</th>
                <th>{t("adm.minOrder")}</th>
                <th>{t("adm.unitPrice")}</th>
                <th>{t("adm.samplePrice")}</th>
                <th>{t("adm.pricePublic")}</th>
                <th>{t("adm.validFrom")}</th>
                <th>{t("adm.validUntil")}</th>
                <th>{t("adm.internalNote")}</th>
                <th>{t("adm.priceActions")}</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10">
              {(prices.data ?? []).map((p) => (
                <tr key={p.id}>
                  <td>
                    <button
                      type="button"
                      onClick={() => setProductCode(p.code)}
                      className="font-mono text-brand-soft hover:underline"
                      aria-label={`${t("detail.open")} ${p.code}`}
                    >
                      {p.code}
                    </button>
                    <p className="text-xs text-paper/45" dir="auto">{p.name}</p>
                  </td>
                  <td className="font-mono text-xs text-paper/70">{p.minQty ?? p.minOrderQty ?? 1}</td>
                  <td className="font-mono">{p.amount} {p.currency}</td>
                  <td className="font-mono text-xs">{p.sampleAmount ? `${p.sampleAmount} ${p.currency}` : "—"}</td>
                  <td className="font-mono text-[0.6875rem] uppercase">{p.publicVisible ? t("adm.pricePublic") : "—"}</td>
                  <td className="font-mono text-xs">{p.validFrom}</td>
                  <td className="font-mono text-xs">{p.validUntil ?? "—"}</td>
                  <td className="max-w-xs text-xs text-paper/60">{p.note || "—"}</td>
                  <td>
                    <button
                      type="button"
                      disabled={update.isPending}
                      onClick={() => update.mutate({ id: p.id, publicVisible: !p.publicVisible })}
                      className="btn btn--ghost btn--sm text-paper disabled:opacity-40"
                      aria-label={`${p.publicVisible ? t("adm.unpublishPrice") : t("adm.publishPrice")} ${p.code}`}
                    >
                      {p.publicVisible ? t("adm.unpublishPrice") : t("adm.publishPrice")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {prices.data?.length === 0 && <p className="p-6 text-sm text-paper/45">{t("adm.noPrices")}</p>}
        </div>
      )}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AdminShell>
  );
}
