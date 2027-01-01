import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { useSupportCopy } from "../client/supportCopy";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";
import { ProductQuickView } from "@/components/ProductQuickView";
import { currentTariff, missingQuotePrices, quoteAmount, quoteSummary } from "@/lib/quoteLines";
import OperationsHelp from "./OperationsHelp";

const FILTERS = ["all", "new", "read", "quoted", "closed"] as const;

/**
 * « À traiter » = demandes jamais lues. C'est le seul filtre qui appelle une
 * action immédiate ; les autres servent au suivi.
 */

export default function AdminQuotes() {
  const { t, locale } = useI18n();
  const mail = {
    fr:["Équipe","Client","Accusé en attente","Accusé envoyé · suivi prévu","Tarifs envoyés","Accusé envoyé · attente de tous les tarifs","Traité manuellement","Échec d’envoi","À chiffrer","Créer l’offre multi-lignes dans Commandes clients."],
    en:["Team","Customer","Receipt pending","Receipt sent · follow-up due","Prices sent","Receipt sent · waiting for all prices","Handled manually","Delivery failed","Needs pricing","Create the multi-line offer in Customer orders."],
    tr:["Ekip","Müşteri","Onay bekliyor","Onay gönderildi · takip zamanı","Fiyatlar gönderildi","Alındı bildirildi · tüm fiyatlar bekleniyor","Elle işlendi","Gönderilemedi","Fiyat gerekli","Çok satırlı teklifi Müşteri siparişlerinde oluşturun."],
    ru:["Отдел","Клиент","Ожидает отправки","Подтверждено · ответ в","Цены отправлены","Подтверждение отправлено · ожидаются все цены","Обработано вручную","Ошибка отправки","Нужно указать цену","Создайте предложение с несколькими позициями в разделе заказов."],
    uk:["Відділ","Клієнт","Очікує надсилання","Підтверджено · відповідь о","Ціни надіслано","Підтвердження надіслано · очікуються всі ціни","Опрацьовано вручну","Помилка надсилання","Потрібно вказати ціну","Створіть пропозицію з кількома позиціями в розділі замовлень."],
    ar:["الفريق","العميل","التأكيد قيد الانتظار","تم التأكيد · المتابعة في","تم إرسال الأسعار","تم إرسال التأكيد · بانتظار جميع الأسعار","تمت المعالجة يدويًا","تعذر الإرسال","يتطلب التسعير","أنشئ عرضًا متعدد البنود في قسم طلبات العملاء."],
  }[locale];
  const l = useSupportCopy();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [productCode, setProductCode] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [currency, setCurrency] = useState<"EUR" | "TRY" | "USD" | "GBP">("EUR");
  const [validUntil, setValidUntil] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [quotationNote, setQuotationNote] = useState("");
  const [quotationFeedback, setQuotationFeedback] = useState<string | null>(null);

  const quotes = trpc.quotes.adminList.useQuery({ status: filter === "all" ? undefined : filter, term: search || undefined }, {
    refetchInterval: query => query.state.data?.some(row => row.followUp && !row.followUp.completedAt) ? 30000 : false,
  });
  const priceHistory = trpc.commercialPrices.list.useQuery({});
  const utils = trpc.useUtils();
  const setStatus = trpc.quotes.setStatus.useMutation({
    onSuccess: () => {
      void quotes.refetch();
      // Le tableau de bord compte les demandes non lues : il doit suivre.
      void utils.admin.stats.invalidate();
    },
  });
  const reply = trpc.quotes.reply.useMutation();
  const sendBatch = trpc.quotes.sendQuotationBatch.useMutation({
    onSuccess: (result) => {
      const errors = result.results.filter((r) => !r.sent).map((r) => r.detail).filter(Boolean).join(" · ");
      const published = result.results.filter(r => r.published).length;
      setQuotationFeedback(`${l.published} · ${published} / ${result.results.length} — ${result.sent} ${t("adm.quoteBatchDone")} ${result.failed}${errors ? ` — ${errors}` : ""}`);
      if (!result.failed) { setBatchOpen(false); setSelected([]); }
      void quotes.refetch();
    },
    onError: (error) => setQuotationFeedback(error.message),
  });

  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
  const rows = (quotes.data ?? []).map(row => {
    const summary = quoteSummary(row);
    const requestedLines = summary.lines.length ? summary.lines : row.productCode
      ? [{ productCode: row.productCode, quantity: Number(row.quantity) || 1 }]
      : [];
    return { ...row, summary, missingPrices: missingQuotePrices(requestedLines, priceHistory.data ?? [], today) };
  });
  const open = rows.find((r) => r.id === openId) ?? null;
  const selectedRows = rows.filter((r) => selected.includes(r.id));
  const priceFor = (code: string | null) => currentTariff(priceHistory.data ?? [], code, today);
  const amountFor = (row: typeof rows[number]) => quoteAmount(amounts, row.id, currency, priceFor(row.productCode));
  function startQuote(row: typeof rows[number]) {
    setQuotationFeedback(null);
    setQuotationNote("");
    setCurrency((priceFor(row.productCode)?.currency ?? "EUR") as typeof currency);
    setOpenId(row.id);
  }
  function prepareBatch() {
    if (selectedRows.some((row) => row.summary.lines.length > 1)) {
      setQuotationFeedback(mail[9]);
      return;
    }
    setQuotationFeedback(null);
    setQuotationNote("");
    const firstPrice = selectedRows.map(row => priceFor(row.productCode)).find(Boolean);
    setCurrency((firstPrice?.currency ?? "EUR") as typeof currency);
    setBatchOpen(true);
  }
  function sendSelected() {
    setQuotationFeedback(null);
    if (selectedRows.some((row) => row.summary.lines.length > 1)) {
      setQuotationFeedback(mail[9]);
      return;
    }
    if (selectedRows.some((row) => !/^\d{1,12}(?:\.\d{1,2})?$/.test(amountFor(row)) || Number(amountFor(row)) <= 0)) {
      setQuotationFeedback(t("adm.priceMissing"));
      return;
    }
    sendBatch.mutate({ items: selectedRows.map((row) => ({ id: row.id, amount: amountFor(row), currency, validUntil, note: quotationNote || undefined })) });
  }

  return (
    <AdminShell>
      <OperationsHelp id="quotes" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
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

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-xs text-paper/55">{selected.length} {t("adm.selectedCount")}</span>
        <button type="button" disabled={!selected.length || sendBatch.isPending || selectedRows.some((row) => row.summary.lines.length > 1)} onClick={prepareBatch} className="btn btn--primary btn--sm">
          {t("adm.sendSelected")}
        </button>
        {selectedRows.some((row) => row.summary.lines.length > 1) && <span className="text-xs text-amber-200">{mail[9]}</span>}
        {quotationFeedback && <span role="status" className="text-xs text-brand-soft">{quotationFeedback}</span>}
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
                <th><span className="sr-only">{t("adm.selectQuotes")}</span></th>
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
                  <td><input type="checkbox" disabled={!r.productCode} aria-label={`${t("adm.selectQuotes")} ${r.fullName}`} checked={selected.includes(r.id)} onChange={(e) => setSelected((v) => e.target.checked ? [...v, r.id] : v.filter((id) => id !== r.id))} /></td>
                  <td>
                    <p className="text-sm font-medium text-paper">{r.fullName}</p>
                    <p className="font-mono text-[0.625rem] text-paper/45" dir="ltr">
                      {r.email}
                    </p>
                    {r.company && <p className="text-[0.6875rem] text-paper/40">{r.company}</p>}
                  </td>
                  <td className="max-w-[16rem]">
                    {r.summary.body && <p className="truncate text-sm text-paper/80">{r.summary.body}</p>}
                    {r.productCode && (
                      <button type="button" onClick={() => setProductCode(r.productCode)} className="font-mono text-start text-[0.625rem] text-brand hover:underline" dir="ltr" aria-label={`${t("detail.open")} ${r.productCode}`}>
                        {r.productCode}{r.quantity ? ` × ${r.quantity}` : ""}
                      </button>
                    )}
                    {!r.productCode && r.summary.lines.length > 0 && (
                      <ul className="mt-1 space-y-0.5">
                        {r.summary.lines.slice(0, 3).map((line) => (
                          <li key={line.productCode}>
                            <button type="button" onClick={() => setProductCode(line.productCode)} className="font-mono text-start text-[0.625rem] text-brand hover:underline" dir="ltr" aria-label={`${t("detail.open")} ${line.productCode}`}>
                              {line.productCode} × {line.quantity}
                            </button>
                          </li>
                        ))}
                        {r.summary.lines.length > 3 && (
                          <li className="font-mono text-[0.625rem] text-paper/40">
                            +{r.summary.lines.length - 3}
                          </li>
                        )}
                      </ul>
                    )}
                  </td>
                  <td>
                    <span
                      className={cn(
                        "font-mono text-[0.625rem] uppercase",
                        r.emailSent ? "text-emerald-300" : "text-brand-soft",
                      )}
                    >
                      {mail[0]} · {r.emailSent ? t("adm.mailSent") : t("adm.mailFailed")}
                    </span>
                    {r.followUp && <div>
                      <p className={cn("mt-1 text-xs", r.followUp.result==="failed" ? "text-red-200" :
                        r.followUp.result==="waiting" ? "text-amber-200" : "text-paper/80")}>
                        {mail[1]} · {r.followUp.result === "received" ? t("adm.mailSent")
                          : r.followUp.result === "priced" ? mail[4] : r.followUp.result === "waiting" ? mail[5]
                          : r.followUp.result === "handled" ? mail[6] : r.followUp.result === "failed" ? mail[7]
                          : !r.followUp.receiptAt ? mail[2] : mail[3]+" "+r.followUp.dueAt.toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"})}
                      </p>
                      {r.followUp.result === "waiting" && r.missingPrices.length > 0 && (
                        <span className="mt-1 block font-mono text-[0.625rem] text-paper/60" dir="ltr">
                          {mail[8]}: {r.missingPrices.join(", ")}
                        </span>
                      )}
                    </div>}
                  </td>
                  <td>
                    <StatusPill status={r.status} />
                  </td>
                  <td className="text-end">
                    <button
                      type="button"
                      onClick={() => startQuote(r)}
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

            {open.summary.body && (
              <div className="mt-4 border-t border-paper/15 pt-4">
                <p className="mb-1.5 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">{t("adm.message")}</p>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-paper/85">{open.summary.body}</p>
              </div>
            )}

            {open.summary.lines.length > 0 && (
              <div className="mt-4 border-t border-paper/15 pt-4">
                <p className="mb-1.5 text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">
                  {t("adm.quoteLines")} · {open.summary.lines.length}
                </p>
                <ul className="divide-y divide-paper/10 border border-paper/15">
                  {open.summary.lines.map((line) => (
                    <li key={line.productCode} className="flex items-center justify-between gap-3 px-3 py-2">
                      <button type="button" onClick={() => setProductCode(line.productCode)}
                        className="min-w-0 flex-1 break-words text-start text-sm text-paper hover:text-brand-soft"
                        aria-label={`${t("detail.open")} ${line.productCode}`}>
                        {line.name && <span className="block" dir="auto">{line.name}</span>}
                        <span className="font-mono text-xs text-brand-soft underline underline-offset-4" dir="ltr">{line.productCode}</span>
                      </button>
                      <span className="font-mono text-[0.6875rem] text-paper/60">× {line.quantity}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <form key={open.id} className="mt-4 grid gap-3 border-t border-paper/15 pt-4" onSubmit={event=>{
              event.preventDefault();
              const form=event.currentTarget;
              const data=new FormData(form);
              const file=data.get("pdf");
              const id=open.id;
              const send=(pdf?:string)=>reply.mutate({id,message:String(data.get("message")),pdf},
                {onSuccess:r=>{if(r.sent)form.reset()}});
              if(file instanceof File && file.size){
                const reader=new FileReader();
                reader.onload=()=>send(String(reader.result).split(",")[1]);
                reader.onerror=()=>window.alert("PDF inaccessible");
                reader.readAsDataURL(file);
              }else send();
            }}>
              <label>{open.email}<textarea name="message" required maxLength={4000} className="input w-full bg-ink" /></label>
              <label>Pro forma · PDF (≤ 2 MB) <input type="file" name="pdf" accept="application/pdf" onChange={e=>{
                const f=e.target.files?.[0];e.target.setCustomValidity(f && (!f.size || f.size>2000000)?"PDF ≤ 2 MB":"");
              }}/></label>
              <button className="btn btn--primary btn--sm" disabled={reply.isPending}>Répondre / Yanıtla → {open.email}</button>
              {reply.variables?.id===open.id && <p role="status">{reply.error?.message ?? (reply.data?.sent?"VDS ✓":reply.data?.detail)}</p>}
            </form>
            <form className="mt-5 grid gap-3 border-t border-paper/15 pt-4 sm:grid-cols-2" onSubmit={(event) => {
              event.preventDefault();
              sendBatch.mutate({ items: [{ id: open.id, amount: amountFor(open), currency, validUntil, note: quotationNote || undefined }] });
            }}>
              <label className="text-xs text-paper/55">{t("adm.quotePrice")}<input required type="number" min="0.01" step="0.01" value={amountFor(open)} onChange={(e) => setAmounts((v) => ({ ...v, [open.id + ":" + currency]: e.target.value }))} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
              <label className="text-xs text-paper/55">{t("adm.currency")}<select value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)} className="input mt-1 w-full border-paper/20 bg-ink text-paper">{["EUR", "TRY", "USD", "GBP"].map((v) => <option key={v}>{v}</option>)}</select></label>
              <label className="text-xs text-paper/55">{t("adm.quoteValidity")}<input required type="date" min={today} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
              <label className="text-xs text-paper/55">{t("adm.quoteNote")}<input maxLength={1500} value={quotationNote} onChange={(e) => setQuotationNote(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>
              <div className="sm:col-span-2"><button type="submit" disabled={sendBatch.isPending || !open.productCode || open.summary.lines.length > 1} className="btn btn--primary btn--sm">{sendBatch.isPending ? t("adm.saving") : t("adm.sendQuotation")}</button>{!open.productCode && <p className="mt-2 text-xs text-brand-soft">{t("adm.priceMissing")}</p>}{open.summary.lines.length > 1 && <p className="mt-2 text-xs text-amber-200">{mail[9]}</p>}</div>
            </form>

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

      {batchOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="batch-quote-title"><div className="absolute inset-0 bg-ink/80" onClick={() => setBatchOpen(false)} aria-hidden="true" /><div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-paper/20 bg-steel p-5 text-paper"><div className="mb-4 flex justify-between gap-4"><div><p className="eyebrow">{t("adm.selectedCount")}: {selectedRows.length}</p><h3 id="batch-quote-title" className="font-display text-xl">{t("adm.sendSelected")}</h3></div><button type="button" onClick={() => setBatchOpen(false)} aria-label={t("adm.close")} className="text-2xl">×</button></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs text-paper/55">{t("adm.currency")}<select value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)} className="input mt-1 w-full border-paper/20 bg-ink text-paper">{["EUR", "TRY", "USD", "GBP"].map((v) => <option key={v}>{v}</option>)}</select></label><label className="text-xs text-paper/55">{t("adm.quoteValidity")}<input type="date" min={today} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label></div><div className="my-4 divide-y divide-paper/10">{selectedRows.map((row) => <label key={row.id} className="grid items-center gap-2 py-3 sm:grid-cols-[1fr_10rem]"><span className="text-sm">{row.productCode || t("adm.priceMissing")}<span className="block text-xs text-paper/45">{row.fullName} · {row.quantity || "—"}</span></span><input required type="number" min="0.01" step="0.01" value={amountFor(row)} onChange={(e) => setAmounts((v) => ({ ...v, [row.id + ":" + currency]: e.target.value }))} aria-label={`${t("adm.quotePrice")} ${row.productCode ?? ""}`} className="input w-full border-paper/20 bg-ink text-paper" /></label>)}</div><label className="text-xs text-paper/55">{t("adm.quoteNote")}<input maxLength={1500} value={quotationNote} onChange={(e) => setQuotationNote(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>{quotationFeedback && <p role="status" className="mt-3 text-sm text-brand-soft">{quotationFeedback}</p>}<div className="mt-5 flex justify-end"><button type="button" disabled={sendBatch.isPending} onClick={sendSelected} className="btn btn--primary">{sendBatch.isPending ? t("adm.saving") : t("adm.sendSelected")}</button></div></div></div>}
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AdminShell>
  );
}
