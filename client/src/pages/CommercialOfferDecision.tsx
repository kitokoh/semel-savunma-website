import { invalidLink, isInvalidDocument, recovery } from "./publicDocumentRecovery";
import { useRef, useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { Brand } from "@/components/SiteHeader";
import {documentCopy,type SigningImages as Images} from "@shared/documentCopy";
import {SigningImages} from "@/components/SigningImages";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Décision client sur une offre versionnée (#158/#159) : accepter la version
 * exacte, la refuser ou demander une révision. Aucun prix interne n'est exposé.
 */
export default function CommercialOfferDecision() {
  const { token = "" } = useParams<{ token: string }>();
  return <OfferLink key={token} token={token} />;
}

function useOfferLink(token: string) {
  return trpc.commercialFlow.byToken.useQuery({ token }, {
    enabled: /^[a-f0-9]{64}$/.test(token), retry: false, gcTime: 0, refetchOnMount: "always",
  });
}

function OfferLink({ token }: { token: string }) {
  const { locale } = useI18n();
  const info = useOfferLink(token);
  const [network, retry] = recovery[locale] ?? recovery.en;
  if (info.isLoading) return <main className="mx-auto max-w-2xl p-8"><Brand /><p role="status" className="mt-6">…</p></main>;
  if (info.isError || !info.data || info.isPlaceholderData) {
    const canRetry = info.isError && !isInvalidDocument(info.error?.data?.code);
    return <main className="mx-auto max-w-2xl p-8 text-paper">
      <Brand />
      <p className="my-6" role="alert">{canRetry ? network : invalidLink[locale] ?? invalidLink.en}</p>
      {canRetry && <button className="btn btn--primary" disabled={info.isFetching} onClick={() => void info.refetch()}>{retry}</button>}
    </main>;
  }
  // The token identifies the document on the server. Never reuse a form or
  // an in-flight decision after switching links or revisions.
  return <OfferForm key={info.data.offer.id} token={token} info={info} data={info.data} />;
}

type OfferQuery = ReturnType<typeof useOfferLink>;
type Outcome = "accepted" | "declined" | "revision";

function OfferForm({ token, info, data: d }: {
  token: string;
  info: OfferQuery;
  data: NonNullable<OfferQuery["data"]>;
}) {
  const { t, locale } = useI18n();
  const [, , changed] = recovery[locale] ?? recovery.en;
  const [marks,setMarks]=useState<{id:string;images:Images}>();
  const [reading,setReading]=useState(false);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [revisionMessage, setRevisionMessage] = useState("");
  const [mode, setMode] = useState<"accept" | "decline" | "revision">("accept");
  const [done, setDone] = useState<Outcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  const accept = trpc.commercialFlow.accept.useMutation({ retry: false });
  const decline = trpc.commercialFlow.decline.useMutation({ retry: false });
  const requestRevision = trpc.commercialFlow.requestRevision.useMutation({ retry: false });
  const decideLine = trpc.commercialFlow.decideLine.useMutation({ retry: false });

  const busy = saving || reading || info.isFetching;
  const canAccept = !busy && name.trim().length >= 2 && d.lines.some(line => line.decision !== "declined");
  const decided = done ?? (d.offer.status === "accepted" ? "accepted"
    : d.offer.status === "declined" ? "declined"
    : d.dossier.status === "revision_requested" ? "revision" : null);
  const alreadyDecided = decided !== null || d.offer.status !== "published";

  async function submit(action: () => Promise<{ ok: boolean }>, outcome?: Outcome) {
    if (busy || lock.current || alreadyDecided) return;
    lock.current = true;
    setSaving(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok && outcome) setDone(outcome);
      else {
        if (!result.ok) setError(changed);
        await info.refetch();
      }
    } catch {
      // A reply may have been lost after the server committed the decision.
      // Read the resulting state without submitting a second request.
      setError(changed);
      await info.refetch();
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="mx-auto max-w-2xl break-words p-4 text-paper sm:p-8">
      <Brand />
      <h1 className="mt-6 font-display text-2xl">{t("cf.offersTab")}</h1>
      <p className="mt-2 text-sm text-paper/70">{t("cf.revision")} {d.offer.revision} · {d.offer.number}</p>
      <p className="mt-1 font-mono text-xs text-paper/50" dir="ltr">{d.dossier.reference}</p>

      <div className="mt-4 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label={t("cf.offersTab")}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-start text-xs text-paper/50">
            <th className="p-2 text-start">{t("cf.code")}</th>
            <th className="p-2 text-start">{t("cf.qty")}</th>
            <th className="p-2 text-start">{t("cf.unitPrice")}</th>
            <th className="p-2 text-start">{t("cf.total")}</th>
            <th className="p-2 text-start">{t("cf.lineDecision")}</th>
          </tr>
        </thead>
        <tbody>
          {d.lines.map((line, index) => (
            <tr key={line.id ?? index} className="border-t border-paper/10">
              <td className="p-2"><span className="font-mono text-xs" dir="ltr">{line.productCode}</span> · {line.productName}</td>
              <td className="p-2">{line.quantity}</td>
              <td className="p-2">{line.unitPrice} {d.offer.currency}</td>
              <td className={line.decision === "declined" ? "p-2 line-through" : "p-2"}>{line.lineTotal} {d.offer.currency}</td>
              <td className="p-2">
                {!done && !alreadyDecided && line.id ? (
                  <span className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void submit(() => decideLine.mutateAsync({ token, lineId: line.id!, decision: "accepted" }))}
                      className={`btn btn--sm ${line.decision === "accepted" ? "btn--primary" : "btn--ghost"}`}
                    >
                      {t("cf.accept")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void submit(() => decideLine.mutateAsync({ token, lineId: line.id!, decision: "declined" }))}
                      className={`btn btn--sm ${line.decision === "declined" ? "btn--primary" : "btn--ghost"}`}
                    >
                      {t("cf.decline")}
                    </button>
                  </span>
                ) : (
                  <span className="text-xs text-paper/60">
                    {line.decision === "accepted" ? t("cf.offerAccepted") : line.decision === "declined" ? t("cf.offerDeclined") : t("cf.linePending")}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="mt-3 text-end text-lg font-semibold">{t("cf.total")} : {d.offer.total} {d.offer.currency}</p>
      {d.offer.validUntil && <p className="text-end text-xs text-paper/50">{t("cf.validUntil")} {d.offer.validUntil}</p>}
      {d.offer.customerMessage && <p className="mt-3 whitespace-pre-wrap text-sm text-paper/80">{d.offer.customerMessage}</p>}

      {decided ? (
        <p role="status" className="mt-6 border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
          {decided === "accepted" ? t("cf.accepted") : decided === "declined" ? t("cf.declined") : t("cf.revisionRequested")}
        </p>
      ) : alreadyDecided ? (
        <p className="mt-6 border border-paper/20 px-4 py-3 text-sm text-paper/70">{t("cf.offerSuperseded")}</p>
      ) : (
        <div className="mt-6 grid gap-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`btn btn--sm ${mode === "accept" ? "btn--primary" : "btn--ghost"}`} disabled={busy} onClick={() => setMode("accept")}>{t("cf.accept")}</button>
            <button type="button" className={`btn btn--sm ${mode === "decline" ? "btn--primary" : "btn--ghost"}`} disabled={busy} onClick={() => setMode("decline")}>{t("cf.decline")}</button>
            <button type="button" className={`btn btn--sm ${mode === "revision" ? "btn--primary" : "btn--ghost"}`} disabled={busy} onClick={() => setMode("revision")}>{t("cf.requestRevision")}</button>
          </div>

          {mode === "accept" && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (canAccept) void submit(() => accept.mutateAsync({ token, name: name.trim(), ...(d.offer.requestCustomerMark && marks?.id === d.offer.id ? { images: marks.images } : {}) }), "accepted"); }}>
              <label className="text-xs text-paper/60">{t("cf.yourName")}
                <input required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              {d.offer.requestCustomerMark&&<>
                <p className="text-sm">{documentCopy(locale).optional}</p>
                <SigningImages value={marks?.id===d.offer.id?marks.images:{}} onChange={images=>setMarks({id:d.offer.id,images})} onBusy={setReading}/>
              </>}
              <button type="submit" disabled={!canAccept} className="btn btn--primary">{t("cf.accept")}</button>
            </form>
          )}
          {mode === "decline" && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void submit(() => decline.mutateAsync({ token, reason: reason.trim() || null }), "declined"); }}>
              <label className="text-xs text-paper/60">{t("cf.message")}
                <textarea rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              <button type="submit" disabled={busy} className="btn btn--primary">{t("cf.decline")}</button>
            </form>
          )}
          {mode === "revision" && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (revisionMessage.trim().length >= 2) void submit(() => requestRevision.mutateAsync({ token, message: revisionMessage.trim() }), "revision"); }}>
              <label className="text-xs text-paper/60">{t("cf.message")}
                <textarea required minLength={2} rows={3} maxLength={2000} value={revisionMessage} onChange={(e) => setRevisionMessage(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              <button type="submit" disabled={busy} className="btn btn--primary">{t("cf.requestRevision")}</button>
            </form>
          )}
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </div>
      )}
    </main>
  );
}
