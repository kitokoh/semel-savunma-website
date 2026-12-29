import { useState } from "react";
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
  const params = useParams<{ token: string }>();
  const token = params.token ?? "";
  const { t,locale } = useI18n();
  const [marks,setMarks]=useState<{id:string;images:Images}>();
  const [reading,setReading]=useState(false);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [revisionMessage, setRevisionMessage] = useState("");
  const [mode, setMode] = useState<"accept" | "decline" | "revision">("accept");
  const [done, setDone] = useState<"accepted" | "declined" | "revision" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const info = trpc.commercialFlow.byToken.useQuery({ token }, { enabled: token.length >= 20 });
  const accept = trpc.commercialFlow.accept.useMutation({
    onSuccess: (r) => { if (r.ok) setDone("accepted"); else setError(r.error); },
    onError: (e) => setError(e.message),
  });
  const decline = trpc.commercialFlow.decline.useMutation({
    onSuccess: (r) => { if (r.ok) setDone("declined"); else setError(r.error); },
    onError: (e) => setError(e.message),
  });
  const requestRevision = trpc.commercialFlow.requestRevision.useMutation({
    onSuccess: (r) => { if (r.ok) setDone("revision"); else setError(r.error); },
    onError: (e) => setError(e.message),
  });
  const decideLine = trpc.commercialFlow.decideLine.useMutation({
    onSuccess: async (r) => { if (!r.ok) setError(r.error); await info.refetch(); },
    onError: (e) => setError(e.message),
  });

  if (info.isLoading) return <main className="mx-auto max-w-2xl p-8"><Brand /><p className="mt-6 text-sm">…</p></main>;
  if (info.isError || !info.data) {
    return <main className="mx-auto max-w-2xl p-8"><Brand /><p className="mt-6 text-sm text-red-300">{t("cf.error")}</p></main>;
  }

  const d = info.data;
  const busy = decideLine.isPending || accept.isPending || decline.isPending || requestRevision.isPending || info.isFetching;
  const canAccept = !busy && d.lines.some(line => line.decision !== "declined");
  const alreadyDecided = d.offer.status === "accepted" || d.offer.status === "declined" || d.offer.status === "superseded" || d.offer.status === "expired";
  const decided = done ?? (d.offer.status === "accepted" ? "accepted" : d.offer.status === "declined" ? "declined" : null);

  return (
    <main className="mx-auto max-w-2xl p-8 text-paper">
      <Brand />
      <h1 className="mt-6 font-display text-2xl">{t("cf.offersTab")}</h1>
      <p className="mt-2 text-sm text-paper/70">{t("cf.revision")} {d.offer.revision} · {d.offer.number}</p>
      <p className="mt-1 font-mono text-xs text-paper/50" dir="ltr">{d.dossier.reference}</p>

      <table className="mt-4 w-full border-collapse text-sm">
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
                      onClick={() => { setError(null); decideLine.mutate({ token, lineId: line.id!, decision: "accepted" }); }}
                      className={`btn btn--sm ${line.decision === "accepted" ? "btn--primary" : "btn--ghost"}`}
                    >
                      {t("cf.accept")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => { setError(null); decideLine.mutate({ token, lineId: line.id!, decision: "declined" }); }}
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
      <p className="mt-3 text-end text-lg font-semibold">{t("cf.total")} : {d.offer.total} {d.offer.currency}</p>
      {d.offer.validUntil && <p className="text-end text-xs text-paper/50">{t("cf.validUntil")} {d.offer.validUntil}</p>}
      {d.offer.customerMessage && <p className="mt-3 whitespace-pre-wrap text-sm text-paper/80">{d.offer.customerMessage}</p>}

      {decided ? (
        <p className="mt-6 border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
          {decided === "accepted" ? t("cf.accepted") : decided === "declined" ? t("cf.declined") : t("cf.revisionRequested")}
        </p>
      ) : alreadyDecided ? (
        <p className="mt-6 border border-paper/20 px-4 py-3 text-sm text-paper/70">{t("cf.offerSuperseded")}</p>
      ) : (
        <div className="mt-6 grid gap-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`btn btn--sm ${mode === "accept" ? "btn--primary" : "btn--ghost"}`} onClick={() => setMode("accept")}>{t("cf.accept")}</button>
            <button type="button" className={`btn btn--sm ${mode === "decline" ? "btn--primary" : "btn--ghost"}`} onClick={() => setMode("decline")}>{t("cf.decline")}</button>
            <button type="button" className={`btn btn--sm ${mode === "revision" ? "btn--primary" : "btn--ghost"}`} onClick={() => setMode("revision")}>{t("cf.requestRevision")}</button>
          </div>

          {mode === "accept" && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!canAccept||reading) return; setError(null); accept.mutate({ token, name,...(d.offer.requestCustomerMark&&marks?.id===d.offer.id?{images:marks.images}:{}) }); }}>
              <label className="text-xs text-paper/60">{t("cf.yourName")}
                <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              {d.offer.requestCustomerMark&&<>
                <p className="text-sm">{documentCopy(locale).optional}</p>
                <SigningImages value={marks?.id===d.offer.id?marks.images:{}} onChange={images=>setMarks({id:d.offer.id,images})} onBusy={setReading}/>
              </>}
              <button type="submit" disabled={!canAccept||reading} className="btn btn--primary">{t("cf.accept")}</button>
            </form>
          )}
          {mode === "decline" && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setError(null); decline.mutate({ token, reason: reason || null }); }}>
              <label className="text-xs text-paper/60">{t("cf.message")}
                <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
              </label>
              <button type="submit" disabled={busy} className="btn btn--primary">{t("cf.decline")}</button>
            </form>
          )}
          {mode === "revision" && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setError(null); requestRevision.mutate({ token, message: revisionMessage }); }}>
              <label className="text-xs text-paper/60">{t("cf.message")}
                <textarea required minLength={2} rows={3} value={revisionMessage} onChange={(e) => setRevisionMessage(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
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
