import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { downloadBase64File } from "@/lib/downloadXlsx";
import { AdminShell } from "./AdminDashboard";
import { ProductQuickView } from "@/components/ProductQuickView";

// Date commerciale en Türkiye, comme la sélection du prix public et du devis
// automatique (`Europe/Istanbul`) : entre 00h00 et 03h00 heure locale, l'UTC
// désigne encore la veille et une période commençant aujourd'hui n'était pas
// comptée comme active.
const businessDay = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());

const priceIssues = {
  fr: ["Plusieurs pièces correspondent. Choisissez la référence exacte.", "Un tarif dans cette devise couvre déjà tout ou partie de la période.", "Fiche inactive"],
  en: ["Several parts match. Select the exact reference.", "A price in this currency already covers some or all of the period.", "Inactive item"],
  tr: ["Birden fazla parça bulundu. Doğru referansı seçin.", "Bu para biriminde seçilen tarihlerle çakışan bir fiyat var.", "Pasif ürün"],
  ar: ["توجد عدة قطع مطابقة. اختر المرجع الدقيق.", "يوجد سعر بهذه العملة يتداخل مع الفترة المحددة.", "منتج غير نشط"],
  ru: ["Найдено несколько деталей. Выберите точный код.", "Уже есть цена в этой валюте на часть периода или весь период.", "Неактивная позиция"],
  uk: ["Знайдено кілька деталей. Виберіть точний код.", "Для цієї валюти вже є ціна на весь період або його частину.", "Неактивна позиція"],
} as const;

export default function AdminPrices() {
  const { t, locale } = useI18n();
  const messages = priceIssues[locale];
  const [ambiguous, setAmbiguous] = useState("");
  const [chosen, setChosen] = useState("");
  const candidates = trpc.commercialPrices.candidates.useQuery({ term: ambiguous }, { enabled: !!ambiguous });
  const today = businessDay();
  const [term, setTerm] = useState("");
  const [productCode, setProductCode] = useState<string | null>(null);
  // `currency` typée comme l'entrée du routeur : un état `string` obligerait à
  // caster à chaque envoi.
  const [draft, setDraft] = useState<{ productCode: string; amount: string; currency: "EUR" | "TRY" | "USD" | "GBP"; validFrom: string; validUntil: string; note: string; publicVisible: boolean; sampleAmount: string; minQty: string }>(
    { productCode: "", amount: "", currency: "EUR", validFrom: today, validUntil: "", note: "", publicVisible: false, sampleAmount: "", minQty: "" },
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const prices = trpc.commercialPrices.list.useQuery({ term: term || undefined });
  const utils = trpc.useUtils();
  const create = trpc.commercialPrices.create.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.priceSaved") });
      setAmbiguous("");
      setChosen("");
      setDraft((v) => ({ ...v, productCode: "", amount: "", note: "", sampleAmount: "", publicVisible: false, minQty: "" }));
      void utils.commercialPrices.list.invalidate();
    },
    onError: (e, input) => {
      if (e.message === "PRICE_REFERENCE_AMBIGUOUS") {
        setAmbiguous(input.productCode.trim());
        setChosen("");
        setFeedback(null);
      } else {
        setFeedback({ ok: false, text: e.message === "PRICE_PERIOD_CONFLICT" ? messages[1] : e.message });
      }
    },
  });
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
  const activeCount = useMemo(() => (prices.data ?? []).filter((p) => p.validFrom <= today && (!p.validUntil || p.validUntil >= today)).length, [prices.data]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    // La fin de validité doit rester postérieure au début (même règle que le
    // routeur). L'attribut `min` du champ ne bloque pas une date saisie au
    // clavier ni une date de début modifiée après coup.
    if (draft.validUntil && draft.validUntil < draft.validFrom) {
      setFeedback({ ok: false, text: t("adm.pricePeriodInvalid") });
      return;
    }
    const minQty = draft.minQty.trim() ? Number(draft.minQty) : null;
    if (minQty !== null && (!Number.isInteger(minQty) || minQty < 1 || minQty > 1_000_000)) {
      setFeedback({ ok: false, text: t("adm.priceMinQty") + " · 1 – 1 000 000" });
      return;
    }
    create.mutate({
      ...draft,
      productId: ambiguous && chosen ? chosen : undefined,
      validUntil: draft.validUntil || null,
      note: draft.note || null,
      sampleAmount: draft.sampleAmount.trim() || null,
      minQty,
    });
  }

  return <AdminShell>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <p className="max-w-2xl text-sm text-paper/55">{t("adm.pricePrivateHint")}</p>
      <div className="border border-paper/15 bg-steel px-4 py-3"><span className="font-mono text-2xl text-paper">{activeCount}</span><span className="ms-2 text-xs text-paper/45">{t("adm.currentPrices")}</span></div>
    </div>

    <form onSubmit={submit} className="mb-8 grid gap-3 border border-paper/15 bg-steel p-4 sm:grid-cols-2 lg:grid-cols-6">
      <label className="text-xs text-paper/60 lg:col-span-2">{t("adm.reference")}<input required maxLength={80} disabled={create.isPending} value={draft.productCode} onChange={(e) => {
        setDraft({ ...draft, productCode: e.target.value });
        setChosen("");
        setAmbiguous("");
        setFeedback(null);
      }} className="input mt-1 w-full border-paper/20 bg-ink text-paper" placeholder="NSN / P-N / code" /></label>
      {ambiguous && <label className="col-span-full border-s-2 border-amber-300 bg-amber-300/10 p-3 text-sm text-amber-100">
        <span role="status">{messages[0]}</span>
        <select className="input mt-2 w-full border-paper/20 bg-ink text-paper" required value={chosen}
          disabled={create.isPending} onChange={event => setChosen(event.target.value)}>
          <option value="">{candidates.isLoading ? t("adm.loading") : "—"}</option>
          {candidates.data?.map(row => <option key={row.id} value={row.id}>
            {[row.code, row.partNumber, row.nsn, row.name, !row.active && messages[2]].filter(Boolean).join(" · ")}
          </option>)}
        </select>
        {candidates.isError && <span role="alert">{candidates.error.message}</span>}
      </label>}
      <label className="text-xs text-paper/60">{t("adm.unitPrice")}<input required type="number" min="0.01" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60">{t("adm.currency")}<select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as typeof draft.currency })} className="input mt-1 w-full border-paper/20 bg-ink text-paper">{["EUR", "TRY", "USD", "GBP"].map((v) => <option key={v}>{v}</option>)}</select></label>
      <label className="text-xs text-paper/60">{t("adm.validFrom")}<input required type="date" value={draft.validFrom} onChange={(e) => setDraft({ ...draft, validFrom: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60">{t("adm.validUntil")}<input type="date" min={draft.validFrom} value={draft.validUntil} onChange={(e) => setDraft({ ...draft, validUntil: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60">{t("adm.samplePrice")}<input type="number" min="0.01" step="0.01" value={draft.sampleAmount} onChange={(e) => setDraft({ ...draft, sampleAmount: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <label className="text-xs text-paper/60">{t("adm.priceMinQty")}<input type="number" min="1" max="1000000" step="1" value={draft.minQty} onChange={(e) => setDraft({ ...draft, minQty: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" placeholder="—" /></label>
      <label className="flex items-start gap-2 text-xs text-paper/60 lg:col-span-2"><input type="checkbox" checked={draft.publicVisible} onChange={(e) => setDraft({ ...draft, publicVisible: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#b8873c]" /><span><span className="text-paper">{t("adm.pricePublic")}</span><span className="block text-[0.6875rem] text-paper/45">{t("adm.pricePublicHint")}</span></span></label>
      <label className="text-xs text-paper/60 sm:col-span-2 lg:col-span-4">{t("adm.internalNote")}<input maxLength={1000} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
      <div className="flex items-end"><button disabled={create.isPending} className="btn btn--primary w-full">{create.isPending ? t("adm.saving") : t("adm.savePrice")}</button></div>
      {feedback && <p role="status" className={`sm:col-span-2 lg:col-span-6 text-sm ${feedback.ok ? "text-emerald-300" : "text-red-300"}`}>{feedback.text}</p>}
    </form>

    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="font-display text-lg text-paper">{t("adm.priceHistory")}</h3>
        <p className="mt-0.5 text-xs text-paper/45">{t("adm.exportInternalHint")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t("adm.search")} className="input max-w-xs border-paper/20 bg-ink text-paper" />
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
    {prices.isLoading ? <p className="py-8 text-sm text-paper/50">{t("adm.loading")}</p> : prices.isError ? <p role="alert" className="py-8 text-sm text-red-300">{prices.error.message}</p> : (
      <div className="overflow-x-auto border border-paper/15 bg-steel"><table className="dtable text-paper"><thead><tr className="[&>th]:border-paper/15 [&>th]:text-paper/45"><th>{t("adm.reference")}</th><th>{t("adm.minOrder")}</th><th>{t("adm.unitPrice")}</th><th>{t("adm.samplePrice")}</th><th>{t("adm.pricePublic")}</th><th>{t("adm.validFrom")}</th><th>{t("adm.validUntil")}</th><th>{t("adm.internalNote")}</th><th>{t("adm.priceActions")}</th></tr></thead><tbody className="[&>tr]:border-paper/10">{(prices.data ?? []).map((p) => <tr key={p.id}><td><button type="button" onClick={() => setProductCode(p.code)} className="font-mono text-brand-soft hover:underline" aria-label={`${t("detail.open")} ${p.code}`}>{p.code}</button><p className="text-xs text-paper/45">{p.name}</p></td><td className="font-mono text-xs text-paper/70">{p.minQty ?? p.minOrderQty ?? 1}</td><td className="font-mono">{p.amount} {p.currency}</td><td className="font-mono text-xs">{p.sampleAmount ? `${p.sampleAmount} ${p.currency}` : "—"}</td><td className="font-mono text-[0.6875rem] uppercase">{p.publicVisible ? t("adm.pricePublic") : "—"}</td><td className="font-mono text-xs">{p.validFrom}</td><td className="font-mono text-xs">{p.validUntil ?? "—"}</td><td className="max-w-xs text-xs text-paper/60">{p.note || "—"}</td><td><button type="button" disabled={update.isPending} onClick={() => update.mutate({ id: p.id, publicVisible: !p.publicVisible })} className="btn btn--ghost btn--sm text-paper disabled:opacity-40" aria-label={`${p.publicVisible ? t("adm.unpublishPrice") : t("adm.publishPrice")} ${p.code}`}>{p.publicVisible ? t("adm.unpublishPrice") : t("adm.publishPrice")}</button></td></tr>)}</tbody></table>{prices.data?.length === 0 && <p className="p-6 text-sm text-paper/45">{t("adm.noPrices")}</p>}</div>
    )}
    <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
  </AdminShell>;
}
