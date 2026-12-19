import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { ProductQuickView } from "@/components/ProductQuickView";

const today = new Date().toISOString().slice(0, 10);

export default function AdminPrices() {
  const { t } = useI18n();
  const [term, setTerm] = useState("");
  const [productCode, setProductCode] = useState<string | null>(null);
  // `currency` typée comme l'entrée du routeur : un état `string` obligerait à
  // caster à chaque envoi.
  const [draft, setDraft] = useState<{ productCode: string; amount: string; currency: "EUR" | "TRY" | "USD" | "GBP"; validFrom: string; validUntil: string; note: string }>(
    { productCode: "", amount: "", currency: "EUR", validFrom: today, validUntil: "", note: "" },
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const prices = trpc.commercialPrices.list.useQuery({ term: term || undefined });
  const utils = trpc.useUtils();
  const create = trpc.commercialPrices.create.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.priceSaved") });
      setDraft((v) => ({ ...v, productCode: "", amount: "", note: "" }));
      void utils.commercialPrices.list.invalidate();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const activeCount = useMemo(() => (prices.data ?? []).filter((p) => p.validFrom <= today && (!p.validUntil || p.validUntil >= today)).length, [prices.data]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    create.mutate({ ...draft, validUntil: draft.validUntil || null, note: draft.note || null });
  }

  return <AdminShell>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow mb-1">{t("adm.navCatalog")}</p><h2 className="font-display text-2xl font-semibold text-paper">{t("adm.prices")}</h2>
        <p className="mt-2 max-w-2xl text-sm text-paper/55">{t("adm.pricePrivateHint")}</p></div>
      <div className="border border-paper/15 bg-steel px-4 py-3"><span className="font-mono text-2xl text-paper">{activeCount}</span><span className="ms-2 text-xs text-paper/45">{t("adm.currentPrices")}</span></div>
    </div>

    <form onSubmit={submit} className="mb-8 grid gap-3 border border-paper/15 bg-steel p-4 sm:grid-cols-2 lg:grid-cols-6">
      <label className="text-xs text-paper/60 lg:col-span-2">{t("adm.reference")}<input required value={draft.productCode} onChange={(e) => setDraft({ ...draft, productCode: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" placeholder="NSN / P-N / code" /></label>
      <label className="text-xs text-paper/60">{t("adm.unitPrice")}<input required type="number" min="0.01" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60">{t("adm.currency")}<select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as typeof draft.currency })} className="input mt-1 w-full border-paper/20 bg-ink text-paper">{["EUR", "TRY", "USD", "GBP"].map((v) => <option key={v}>{v}</option>)}</select></label>
      <label className="text-xs text-paper/60">{t("adm.validFrom")}<input required type="date" value={draft.validFrom} onChange={(e) => setDraft({ ...draft, validFrom: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60">{t("adm.validUntil")}<input type="date" min={draft.validFrom} value={draft.validUntil} onChange={(e) => setDraft({ ...draft, validUntil: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60 sm:col-span-2 lg:col-span-4">{t("adm.internalNote")}<input maxLength={1000} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <div className="flex items-end"><button disabled={create.isPending} className="btn btn--primary w-full">{create.isPending ? t("adm.saving") : t("adm.savePrice")}</button></div>
      {feedback && <p role="status" className={`sm:col-span-2 lg:col-span-6 text-sm ${feedback.ok ? "text-emerald-300" : "text-red-300"}`}>{feedback.text}</p>}
    </form>

    <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-lg text-paper">{t("adm.priceHistory")}</h3><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t("adm.search")} className="input max-w-xs border-paper/20 bg-ink text-paper" /></div>
    {prices.isLoading ? <p className="py-8 text-sm text-paper/50">{t("adm.loading")}</p> : prices.isError ? <p role="alert" className="py-8 text-sm text-red-300">{prices.error.message}</p> : (
      <div className="overflow-x-auto border border-paper/15 bg-steel"><table className="dtable text-paper"><thead><tr className="[&>th]:border-paper/15 [&>th]:text-paper/45"><th>{t("adm.reference")}</th><th>{t("adm.unitPrice")}</th><th>{t("adm.validFrom")}</th><th>{t("adm.validUntil")}</th><th>{t("adm.internalNote")}</th></tr></thead><tbody className="[&>tr]:border-paper/10">{(prices.data ?? []).map((p) => <tr key={p.id}><td><button type="button" onClick={() => setProductCode(p.code)} className="font-mono text-brand-soft hover:underline" aria-label={`${t("detail.open")} ${p.code}`}>{p.code}</button><p className="text-xs text-paper/45">{p.name}</p></td><td className="font-mono">{p.amount} {p.currency}</td><td className="font-mono text-xs">{p.validFrom}</td><td className="font-mono text-xs">{p.validUntil ?? "—"}</td><td className="max-w-xs text-xs text-paper/60">{p.note || "—"}</td></tr>)}</tbody></table>{prices.data?.length === 0 && <p className="p-6 text-sm text-paper/45">{t("adm.noPrices")}</p>}</div>
    )}
    <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
  </AdminShell>;
}
