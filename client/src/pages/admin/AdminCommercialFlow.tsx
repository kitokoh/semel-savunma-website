import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";

type Line = { productCode: string; productName: string; quantity: number; unitPrice: string; fulfillmentPath: "stock" | "production" | "procurement"; promisedQuantity?: number | null; targetDate?: string | null };
type DossierLine = { productCode: string; productName: string; quantity: number; fulfillmentPath: "stock" | "production" | "procurement" };

const PATHS = ["stock", "production", "procurement"] as const;
const LINE_STATUSES = ["pending", "allocated", "in_production", "qc", "ready", "shipped", "delivered", "backorder"] as const;

function downloadBase64(base64: string, name: string) {
  if (typeof document === "undefined") return;
  const raw = base64.includes(",") ? base64.split(",")[1] ?? "" : base64;
  if (!raw) return;
  const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export default function AdminCommercialFlow() {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState({
    customerName: "", customerEmail: "", customerCompany: "", locale: "fr" as "fr" | "en" | "ar" | "tr" | "ru" | "uk", currency: "EUR" as "EUR" | "TRY" | "USD" | "GBP",
    customerMessage: "", internalNote: "",
  });
  const [dossierLines, setDossierLines] = useState<DossierLine[]>([{ productCode: "", productName: "", quantity: 1, fulfillmentPath: "stock" }]);
  const [offerLines, setOfferLines] = useState<Line[]>([]);
  const [offerMeta, setOfferMeta] = useState({ validUntil: "", shippingAmount: "", taxAmount: "", customerMessage: "", internalNote: "" });
  const [dateEdit, setDateEdit] = useState<{ lineId: string; newDate: string; reasonInternal: string; customerMessage: string } | null>(null);
  const [shipment, setShipment] = useState({ carrier: "", trackingNumber: "", proofReference: "" });
  const [afterSales, setAfterSales] = useState({ lineId: "", kind: "return", message: "" });
  const [preview, setPreview] = useState<{ subtotal: string; total: string; lines: Array<{ productCode: string; lineTotal: string }> } | null>(null);
  const utils = trpc.useUtils();

  const list = trpc.commercialFlow.list.useQuery({});
  const detail = trpc.commercialFlow.get.useQuery({ id: openId ?? "" }, { enabled: Boolean(openId) });
  const dossier = detail.data;

  const create = trpc.commercialFlow.create.useMutation({
    onSuccess: (row) => {
      setCreating(false); setFeedback({ ok: true, text: t("cf.saved") });
      setOpenId(row.id); void list.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const saveDraft = trpc.commercialFlow.saveOfferDraft.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error });
      if (r.ok) void detail.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const validateOffer = trpc.commercialFlow.validateOffer.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const issueProforma = trpc.commercialFlow.issueProforma.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const publish = trpc.commercialFlow.publishOffer.useMutation({
    onSuccess: (r) => {
      setFeedback({ ok: r.ok, text: r.ok ? t("cf.published") : `${t("cf.error")} — ${r.detail ?? ""}` });
      void detail.refetch(); void list.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const updateLine = trpc.commercialFlow.updateLine.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const allocateStock = trpc.commercialFlow.allocateStock.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const createShipment = trpc.commercialFlow.createShipment.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const markDelivered = trpc.commercialFlow.markShipmentDelivered.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const afterSalesList = trpc.commercialFlow.afterSalesList.useQuery(
    { orderId: dossier?.order?.id ?? "" },
    { enabled: Boolean(dossier?.order?.id) },
  );
  const createAfterSales = trpc.commercialFlow.afterSalesCreate.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void afterSalesList.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const updateAfterSales = trpc.commercialFlow.afterSalesUpdate.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); void afterSalesList.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });
  const changeDate = trpc.commercialFlow.changeTargetDate.useMutation({
    onSuccess: (r) => { setFeedback({ ok: r.ok, text: r.ok ? t("cf.saved") : r.error }); setDateEdit(null); void detail.refetch(); },
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });

  const latestOffer = dossier?.offers?.[0];

  function startOfferFromDossier() {
    if (!dossier) return;
    setOfferLines(dossier.lines.map((line) => ({
      productCode: line.productCode, productName: line.productName, quantity: line.quantity,
      unitPrice: "", fulfillmentPath: line.fulfillmentPath,
      promisedQuantity: line.promisedQuantity ?? null, targetDate: line.targetDate ?? null,
    })));
    setOfferMeta({ validUntil: "", shippingAmount: "", taxAmount: "", customerMessage: "", internalNote: "" });
    setPreview(null);
  }

  async function runPreview() {
    if (!dossier) return;
    const lines = offerLines.filter((l) => l.productCode.trim() && l.productName.trim() && l.unitPrice.trim());
    if (!lines.length) return;
    try {
      const model = await utils.commercialFlow.previewOffer.fetch({
        reference: dossier.reference, customerName: dossier.customerName, customerEmail: dossier.customerEmail,
        customerCompany: dossier.customerCompany ?? null, customerAddress: dossier.customerAddress ?? null,
        locale: dossier.locale as "fr" | "en" | "ar" | "tr" | "ru" | "uk", currency: dossier.currency as "EUR" | "TRY" | "USD" | "GBP",
        lines, shippingAmount: offerMeta.shippingAmount || null, taxAmount: offerMeta.taxAmount || null,
        validUntil: offerMeta.validUntil || null, customerMessage: offerMeta.customerMessage || null,
      });
      setPreview({ subtotal: model.subtotal, total: model.total, lines: model.lines.map((l) => ({ productCode: l.productCode, lineTotal: l.lineTotal })) });
    } catch (e) {
      setFeedback({ ok: false, text: e instanceof Error ? e.message : t("cf.error") });
    }
  }

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t("adm.commercialFlow")}</p>
          <h2 className="font-display text-xl font-semibold text-ink">{t("cf.title")}</h2>
        </div>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => setCreating((v) => !v)}>
          {t("cf.newDossier")}
        </button>
      </div>

      {feedback && (
        <div className={`mb-4 border px-4 py-2 text-sm ${feedback.ok ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>
          {feedback.text}
        </div>
      )}

      {creating && (
        <section className="mb-6 rounded-xl border border-hairline bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input className="input" placeholder={t("cf.customer")} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            <input className="input" placeholder={t("cf.email")} value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} />
            <input className="input" placeholder={t("cf.company")} value={form.customerCompany} onChange={(e) => setForm({ ...form, customerCompany: e.target.value })} />
            <select className="input" value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value as typeof form.locale })}>
              {["fr", "en", "tr", "ar", "ru", "uk"].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <select className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as typeof form.currency })}>
              {["EUR", "TRY", "USD", "GBP"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input className="input" placeholder={t("cf.internalNote")} value={form.internalNote} onChange={(e) => setForm({ ...form, internalNote: e.target.value })} />
          </div>
          <textarea className="input mt-3 w-full" rows={2} placeholder={t("cf.message")} value={form.customerMessage} onChange={(e) => setForm({ ...form, customerMessage: e.target.value })} />
          <div className="mt-3 space-y-2">
            {dossierLines.map((line, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-5">
                <input className="input" placeholder={t("cf.code")} value={line.productCode} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, productCode: e.target.value } : l))} />
                <input className="input sm:col-span-2" placeholder={t("cf.name")} value={line.productName} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, productName: e.target.value } : l))} />
                <input className="input" type="number" min={1} placeholder={t("cf.qty")} value={line.quantity} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, quantity: Number(e.target.value) || 1 } : l))} />
                <select className="input" value={line.fulfillmentPath} onChange={(e) => setDossierLines(dossierLines.map((l, i) => i === index ? { ...l, fulfillmentPath: e.target.value as DossierLine["fulfillmentPath"] } : l))}>
                  {PATHS.map((p) => <option key={p} value={p}>{t(p === "stock" ? "cf.pathStock" : p === "production" ? "cf.pathProduction" : "cf.pathProcurement")}</option>)}
                </select>
              </div>
            ))}
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setDossierLines([...dossierLines, { productCode: "", productName: "", quantity: 1, fulfillmentPath: "stock" }])}>
              {t("cf.addLine")}
            </button>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn btn--primary btn--sm" disabled={create.isPending}
              onClick={() => create.mutate({ ...form, lines: dossierLines.filter((l) => l.productCode.trim() && l.productName.trim()) })}>
              {t("cf.create")}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCreating(false)}>{t("cf.close")}</button>
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="rounded-xl border border-hairline bg-white">
          <header className="border-b border-hairline px-4 py-3 text-sm font-semibold text-ink">{t("cf.dossiers")}</header>
          {list.isLoading && <div className="p-4"><Spinner label={t("cf.loading")} /></div>}
          {!list.isLoading && (list.data ?? []).length === 0 && (
            <div className="p-4"><EmptyState title={t("cf.noDossiers")} /></div>
          )}
          <ul className="divide-y divide-hairline">
            {(list.data ?? []).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-ink" dir="ltr">{row.reference}</p>
                  <p className="truncate text-sm text-ink">{row.customerName}</p>
                  <p className="truncate text-xs text-muted-foreground">{row.customerEmail}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusPill status={row.status} />
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setOpenId(row.id); setOfferLines([]); }}>{t("cf.open")}</button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-hairline bg-white">
          {!openId && <div className="p-6 text-sm text-muted-foreground">{t("cf.open")}</div>}
          {openId && detail.isLoading && <div className="p-4"><Spinner label={t("cf.loading")} /></div>}
          {dossier && (
            <div className="p-4">
              <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-semibold text-ink" dir="ltr">{dossier.reference}</p>
                  <p className="text-sm text-ink">{dossier.customerName} · {dossier.customerEmail}</p>
                  <p className="text-xs text-muted-foreground">{dossier.currency} · {dossier.locale}</p>
                </div>
                <StatusPill status={dossier.status} />
              </header>

              <h3 className="mb-2 text-sm font-semibold text-ink">{t("cf.lines")}</h3>
              <ul className="mb-4 divide-y divide-hairline rounded-lg border border-hairline">
                {dossier.lines.map((line) => (
                  <li key={line.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate"><b className="font-mono text-xs" dir="ltr">{line.productCode}</b> · {line.productName}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">× {line.quantity} · {t(line.fulfillmentPath === "stock" ? "cf.pathStock" : line.fulfillmentPath === "production" ? "cf.pathProduction" : "cf.pathProcurement")}</span>
                  </li>
                ))}
              </ul>

              <h3 className="mb-2 text-sm font-semibold text-ink">{t("cf.offers")}</h3>
              {dossier.offers.length === 0 && <p className="mb-3 text-sm text-muted-foreground">{t("cf.noOffers")}</p>}
              <ul className="mb-3 space-y-2">
                {dossier.offers.map((offer) => (
                  <li key={offer.id} className="rounded-lg border border-hairline p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold" dir="ltr">{offer.number}</span>
                      <span className="flex items-center gap-2">
                        <StatusPill status={offer.status} />
                        {offer.pdfBase64 && (
                          <button type="button" className="btn btn--ghost btn--sm" onClick={() => downloadBase64(offer.pdfBase64!, `${offer.number}.pdf`)}>
                            {t("cf.downloadPdf")}
                          </button>
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("cf.revision")} {offer.revision} · {offer.total} {offer.currency}
                      {offer.validUntil ? ` · ${t("cf.validUntil")} ${offer.validUntil}` : ""}
                    </p>
                    <ul className="mt-2 space-y-1 text-xs">
                      {offer.lines.map((line) => (
                        <li key={line.id} className="flex justify-between gap-2">
                          <span className="truncate">
                            {line.productCode} × {line.quantity}
                            {line.decision && line.decision !== "pending" ? ` · ${line.decision === "accepted" ? t("cf.offerAccepted") : t("cf.offerDeclined")}` : ""}
                          </span>
                          <span className="shrink-0 font-mono">{line.unitPrice} → {line.lineTotal}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>

              {!["accepted", "ordered", "closed"].includes(dossier.status) && (
                <div className="mb-4 rounded-lg border border-hairline p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-ink">{t("cf.saveDraft")}</h4>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={startOfferFromDossier}>{t("cf.addLine")}</button>
                  </div>
                  {offerLines.length === 0 && <p className="text-xs text-muted-foreground">{t("cf.noOffers")}</p>}
                  <div className="space-y-2">
                    {offerLines.map((line, index) => (
                      <div key={index} className="grid gap-2 sm:grid-cols-4">
                        <input className="input" placeholder={t("cf.code")} value={line.productCode} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, productCode: e.target.value } : l))} />
                        <input className="input" placeholder={t("cf.name")} value={line.productName} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, productName: e.target.value } : l))} />
                        <input className="input" type="number" min={1} placeholder={t("cf.qty")} value={line.quantity} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, quantity: Number(e.target.value) || 1 } : l))} />
                        <input className="input" placeholder={t("cf.unitPrice")} value={line.unitPrice} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, unitPrice: e.target.value } : l))} />
                        <select className="input" value={line.fulfillmentPath} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, fulfillmentPath: e.target.value as Line["fulfillmentPath"] } : l))}>
                          {PATHS.map((p) => <option key={p} value={p}>{t(p === "stock" ? "cf.pathStock" : p === "production" ? "cf.pathProduction" : "cf.pathProcurement")}</option>)}
                        </select>
                        <input className="input" type="number" min={0} placeholder={t("cf.promisedQty")} value={line.promisedQuantity ?? ""} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, promisedQuantity: e.target.value === "" ? null : Number(e.target.value) } : l))} />
                        <input className="input" type="date" value={line.targetDate ?? ""} onChange={(e) => setOfferLines(offerLines.map((l, i) => i === index ? { ...l, targetDate: e.target.value || null } : l))} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <input className="input" type="date" value={offerMeta.validUntil} onChange={(e) => setOfferMeta({ ...offerMeta, validUntil: e.target.value })} />
                    <input className="input" placeholder={t("cf.shipping")} value={offerMeta.shippingAmount} onChange={(e) => setOfferMeta({ ...offerMeta, shippingAmount: e.target.value })} />
                    <input className="input" placeholder={t("cf.tax")} value={offerMeta.taxAmount} onChange={(e) => setOfferMeta({ ...offerMeta, taxAmount: e.target.value })} />
                  </div>
                  <textarea className="input mt-2 w-full" rows={2} placeholder={t("cf.message")} value={offerMeta.customerMessage} onChange={(e) => setOfferMeta({ ...offerMeta, customerMessage: e.target.value })} />
                  <input className="input mt-2 w-full" placeholder={t("cf.internalNote")} value={offerMeta.internalNote} onChange={(e) => setOfferMeta({ ...offerMeta, internalNote: e.target.value })} />
                  {preview && (
                    <div className="mt-2 rounded-md border border-hairline bg-paper-2 p-2 text-xs">
                      <p className="font-semibold text-ink">{t("cf.preview")} · {t("cf.total")} {preview.total} {dossier.currency}</p>
                      <ul className="mt-1 space-y-0.5">
                        {preview.lines.map((l, i) => (
                          <li key={i} className="flex justify-between gap-2"><span className="font-mono">{l.productCode}</span><span className="font-mono">{l.lineTotal}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn btn--ghost btn--sm" disabled={offerLines.length === 0} onClick={() => void runPreview()}>
                      {t("cf.preview")}
                    </button>
                    <button type="button" className="btn btn--ghost btn--sm" disabled={saveDraft.isPending || offerLines.length === 0}
                      onClick={() => saveDraft.mutate({
                        dossierId: dossier.id,
                        lines: offerLines.filter((l) => l.productCode.trim() && l.productName.trim() && l.unitPrice.trim()),
                        validUntil: offerMeta.validUntil || null,
                        shippingAmount: offerMeta.shippingAmount || null,
                        taxAmount: offerMeta.taxAmount || null,
                        customerMessage: offerMeta.customerMessage || null,
                        internalNote: offerMeta.internalNote || null,
                      })}>
                      {t("cf.saveDraft")}
                    </button>
                    {latestOffer?.status === "draft" && !latestOffer.validatedAt && (
                      <button type="button" className="btn btn--ghost btn--sm" disabled={validateOffer.isPending}
                        onClick={() => validateOffer.mutate({ offerId: latestOffer.id })}>
                        {t("cf.validate")}
                      </button>
                    )}
                    {latestOffer?.status === "draft" && latestOffer.validatedAt && (
                      <button type="button" className="btn btn--primary btn--sm" disabled={publish.isPending}
                        onClick={() => publish.mutate({ offerId: latestOffer.id, validUntil: offerMeta.validUntil || null })}>
                        {t("cf.publish")}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {dossier.order && (
                <div className="rounded-lg border border-hairline p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{t("cf.order")} <span className="font-mono text-xs" dir="ltr">{dossier.order.reference}</span></h3>
                    <StatusPill status={dossier.order.status} />
                  </div>
                  <ul className="space-y-2">
                    {dossier.order.lines.map((line) => (
                      <li key={line.id} className="rounded-md border border-hairline p-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 truncate"><b className="font-mono" dir="ltr">{line.productCode}</b> · {line.productName} × {line.quantity}</span>
                          <span className="flex items-center gap-1">
                            <select className="input input--sm" value={line.status}
                              onChange={(e) => updateLine.mutate({ lineId: line.id, status: e.target.value as typeof LINE_STATUSES[number] })}>
                              {LINE_STATUSES.map((s) => <option key={s} value={s}>{t(`cf.line${s.charAt(0).toUpperCase()}${s.slice(1)}` as never)}</option>)}
                            </select>
                            {line.fulfillmentPath === "stock" && line.shippedQuantity < line.quantity && (
                              <button type="button" className="btn btn--ghost btn--sm"
                                onClick={() => allocateStock.mutate({ lineId: line.id, quantity: line.quantity - line.shippedQuantity })}>
                                {t("cf.allocateStock")}
                              </button>
                            )}
                            <button type="button" className="btn btn--ghost btn--sm"
                              onClick={() => setDateEdit({ lineId: line.id, newDate: line.targetDate ?? "", reasonInternal: "", customerMessage: "" })}>
                              {t("cf.changeDate")}
                            </button>
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {t("cf.shipped")} {line.shippedQuantity}/{line.quantity} · {t("cf.delivered")} {line.deliveredQuantity}
                          {line.targetDate ? ` · ${t("cf.targetDate")} ${line.targetDate}` : ""}
                        </p>
                        {dateEdit?.lineId === line.id && (
                          <div className="mt-2 grid gap-2 sm:grid-cols-3">
                            <input className="input" type="date" value={dateEdit.newDate} onChange={(e) => setDateEdit({ ...dateEdit, newDate: e.target.value })} />
                            <input className="input" placeholder={t("cf.reason")} value={dateEdit.reasonInternal} onChange={(e) => setDateEdit({ ...dateEdit, reasonInternal: e.target.value })} />
                            <input className="input" placeholder={t("cf.message")} value={dateEdit.customerMessage} onChange={(e) => setDateEdit({ ...dateEdit, customerMessage: e.target.value })} />
                            <button type="button" className="btn btn--primary btn--sm" disabled={!dateEdit.newDate || changeDate.isPending}
                              onClick={() => changeDate.mutate({ lineId: line.id, newDate: dateEdit.newDate, reasonInternal: dateEdit.reasonInternal || null, customerMessage: dateEdit.customerMessage || null })}>
                              {t("cf.save")}
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <h4 className="mb-2 text-sm font-semibold text-ink">{t("cf.proforma")}</h4>
                    <button type="button" className="btn btn--ghost btn--sm" disabled={issueProforma.isPending}
                      onClick={() => issueProforma.mutate({ orderId: dossier.order!.id })}>
                      {t("cf.issueProforma")}
                    </button>
                  </div>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <h4 className="mb-2 text-sm font-semibold text-ink">{t("cf.afterSales")}</h4>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select className="input" value={afterSales.lineId} onChange={(e) => setAfterSales({ ...afterSales, lineId: e.target.value })}>
                        <option value="">—</option>
                        {dossier.order.lines.map((line) => (
                          <option key={line.id} value={line.id}>{line.productCode}</option>
                        ))}
                      </select>
                      <select className="input" value={afterSales.kind} onChange={(e) => setAfterSales({ ...afterSales, kind: e.target.value })}>
                        {["return", "repair", "warranty", "complaint"].map((k) => <option key={k} value={k}>{k}</option>)}
                      </select>
                      <input className="input" placeholder={t("cf.message")} value={afterSales.message} onChange={(e) => setAfterSales({ ...afterSales, message: e.target.value })} />
                    </div>
                    <button type="button" className="btn btn--ghost btn--sm mt-2" disabled={createAfterSales.isPending}
                      onClick={() => createAfterSales.mutate({
                        orderId: dossier.order!.id,
                        lineId: afterSales.lineId || null,
                        kind: afterSales.kind as "return" | "repair" | "warranty" | "complaint",
                        message: afterSales.message || null,
                      })}>
                      {t("cf.addAfterSales")}
                    </button>
                    <ul className="mt-2 space-y-1 text-xs">
                      {(afterSalesList.data ?? []).map((row) => (
                        <li key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>{row.kind} · {row.status} · {row.message ?? "—"}</span>
                          {row.status !== "closed" && (
                            <button type="button" className="btn btn--ghost btn--sm"
                              onClick={() => updateAfterSales.mutate({ id: row.id, status: "closed" })}>
                              {t("cf.close")}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3 border-t border-hairline pt-3">
                    <h4 className="mb-2 text-sm font-semibold text-ink">{t("cf.shipment")}</h4>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input className="input" placeholder={t("cf.carrier")} value={shipment.carrier} onChange={(e) => setShipment({ ...shipment, carrier: e.target.value })} />
                      <input className="input" placeholder={t("cf.tracking")} value={shipment.trackingNumber} onChange={(e) => setShipment({ ...shipment, trackingNumber: e.target.value })} />
                      <input className="input" placeholder={t("cf.reason")} value={shipment.proofReference} onChange={(e) => setShipment({ ...shipment, proofReference: e.target.value })} />
                    </div>
                    <button type="button" className="btn btn--ghost btn--sm mt-2" disabled={createShipment.isPending}
                      onClick={() => createShipment.mutate({ orderId: dossier.order!.id, carrier: shipment.carrier || null, trackingNumber: shipment.trackingNumber || null, proofReference: shipment.proofReference || null })}>
                      {t("cf.createShipment")}
                    </button>
                    <ul className="mt-2 space-y-1 text-xs">
                      {dossier.order.shipments.map((s) => (
                        <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>{s.carrier ?? "—"} · {s.trackingNumber ?? "—"} · <StatusPill status={s.status} /></span>
                          {s.status !== "delivered" && (
                            <button type="button" className="btn btn--ghost btn--sm"
                              onClick={() => markDelivered.mutate({ shipmentId: s.id, proofReference: shipment.proofReference || null })}>
                              {t("cf.markDelivered")}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
