import { useState } from "react";
import { trpc } from "@/_core/trpc";
import type { Locale } from "@/i18n/dictionary";
import { cn } from "@/lib/utils";

const copy = {
  fr: {
    title: "Déploiement et maintenance",
    maintenance: "Mode maintenance",
    maintenanceOn: "Activer la maintenance",
    maintenanceOff: "Désactiver la maintenance",
    message: "Message affiché aux visiteurs",
    until: "Fin automatique (optionnel)",
    active: "Maintenance active",
    inactive: "Site en service",
    candidates: "Version publiée",
    deploy: "Déployer cette version",
    rollback: "Revenir à cette version",
    confirm: "Saisissez le numéro de version pour confirmer",
    confirmLabel: "Confirmation",
    ineligible: "Cette version n'est pas déployable",
    reasonNoCommit: "Le tag ne pointe vers aucun commit vérifié.",
    reasonNotOnMain: "Le commit du tag n'est pas sur main.",
    reasonSame: "Cette révision est déjà déployée.",
    history: "Décisions récentes",
    none: "Aucune décision enregistrée.",
    inProgress: "Une opération est déjà en cours.",
    readOnly: "Seul le super administrateur peut agir.",
    error: "L'opération a échoué.",
    done: "Demande enregistrée.",
  },
  en: {
    title: "Deployment and maintenance",
    maintenance: "Maintenance mode",
    maintenanceOn: "Turn maintenance on",
    maintenanceOff: "Turn maintenance off",
    message: "Message shown to visitors",
    until: "Automatic end (optional)",
    active: "Maintenance active",
    inactive: "Site in service",
    candidates: "Published release",
    deploy: "Deploy this release",
    rollback: "Roll back to this release",
    confirm: "Type the version number to confirm",
    confirmLabel: "Confirmation",
    ineligible: "This release cannot be deployed",
    reasonNoCommit: "The tag does not resolve to a verified commit.",
    reasonNotOnMain: "The tag commit is not on main.",
    reasonSame: "This revision is already deployed.",
    history: "Recent decisions",
    none: "No decision recorded.",
    inProgress: "An operation is already in progress.",
    readOnly: "Only the super administrator can act.",
    error: "The operation failed.",
    done: "Request recorded.",
  },
  uk: {
    title: "Розгортання та обслуговування",
    maintenance: "Режим обслуговування",
    maintenanceOn: "Увімкнути обслуговування",
    maintenanceOff: "Вимкнути обслуговування",
    message: "Повідомлення для відвідувачів",
    until: "Автоматичне завершення (необов'язково)",
    active: "Обслуговування активне",
    inactive: "Сайт працює",
    candidates: "Опублікована версія",
    deploy: "Розгорнути цю версію",
    rollback: "Повернутися до цієї версії",
    confirm: "Введіть номер версії для підтвердження",
    confirmLabel: "Підтвердження",
    ineligible: "Цю версію неможливо розгорнути",
    reasonNoCommit: "Тег не вказує на перевірений коміт.",
    reasonNotOnMain: "Коміт тега не знаходиться в main.",
    reasonSame: "Цю ревізію вже розгорнуто.",
    history: "Останні рішення",
    none: "Рішень не зафіксовано.",
    inProgress: "Операція вже виконується.",
    readOnly: "Діяти може лише суперадміністратор.",
    error: "Операція не вдалася.",
    done: "Запит зафіксовано.",
  },
} as const;

type Copy = (typeof copy)["fr"];

function labels(locale: Locale): Copy {
  return (copy as unknown as Record<string, Copy>)[locale] ?? copy.en;
}

export function ReleaseControlPanel({ locale }: { locale: Locale }) {
  const c = labels(locale);
  const utils = trpc.useUtils();
  const status = trpc.admin.releaseControl.useQuery(undefined, { retry: false });
  const [message, setMessage] = useState("");
  const [until, setUntil] = useState("");
  const [confirmTag, setConfirmTag] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const refresh = () => utils.admin.releaseControl.invalidate();
  const onError = (error: { message?: string }) => setFeedback(error.message || c.error);

  const maintenance = trpc.admin.setMaintenance.useMutation({
    onSuccess: () => { setFeedback(c.done); refresh(); },
    onError,
  });
  const action = trpc.admin.requestReleaseAction.useMutation({
    onSuccess: () => { setFeedback(c.done); setConfirmTag(""); refresh(); },
    onError,
  });

  if (status.isLoading) return null;
  if (status.isError || !status.data) return null;
  const data = status.data;
  const candidate = data.candidates[0] ?? null;
  const canManage = data.canManage;
  const busy = Boolean(data.active);

  const reasonText = (reason: string) =>
    reason === "no_commit" ? c.reasonNoCommit
      : reason === "not_on_main" ? c.reasonNotOnMain
        : reason === "same_as_deployed" ? c.reasonSame
          : "";

  return (
    <section className="mt-6 overflow-hidden rounded-xl border border-paper/15 bg-steel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper/15 px-4 py-3">
        <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{c.title}</h2>
        <span className={cn("rounded-full px-2 py-0.5 font-mono text-[0.625rem] uppercase",
          data.maintenance.active ? "bg-amber-400/15 text-amber-200" : "bg-emerald-400/15 text-emerald-200")}>
          {data.maintenance.active ? c.active : c.inactive}
        </span>
      </div>

      <div className="grid gap-5 p-4 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-paper">{c.maintenance}</h3>
          {data.maintenance.active && data.maintenance.message && (
            <p className="mt-1 text-xs text-amber-200">{data.maintenance.message}</p>
          )}
          <label className="mt-3 block text-xs text-paper/60">
            {c.message}
            <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300}
              className="mt-1 w-full rounded-lg border border-paper/15 bg-paper/5 px-2 py-1.5 text-sm text-paper" />
          </label>
          <label className="mt-2 block text-xs text-paper/60">
            {c.until}
            <input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)}
              className="mt-1 w-full rounded-lg border border-paper/15 bg-paper/5 px-2 py-1.5 text-sm text-paper" />
          </label>
          <button type="button" disabled={!canManage || maintenance.isPending}
            onClick={() => maintenance.mutate({
              active: !data.maintenance.active,
              message: message || undefined,
              until: until ? new Date(until).toISOString() : undefined,
            })}
            className="mt-3 rounded-lg border border-paper/20 px-3 py-1.5 text-xs font-semibold text-paper hover:border-paper/40 disabled:opacity-40">
            {data.maintenance.active ? c.maintenanceOff : c.maintenanceOn}
          </button>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-paper">{c.candidates}</h3>
          {candidate ? (
            <>
              <p className="mt-1 font-mono text-xs text-paper/70" dir="ltr">{candidate.tag}</p>
              <p className="mt-1 font-mono text-[0.625rem] text-paper/40" dir="ltr">{candidate.commit ?? "—"}</p>
              {!candidate.eligible && (
                <p className="mt-1 text-xs text-amber-200">{c.ineligible} {reasonText(candidate.reason)}</p>
              )}
              <label className="mt-3 block text-xs text-paper/60">
                {c.confirmLabel} — {c.confirm}
                <input value={confirmTag} onChange={(e) => setConfirmTag(e.target.value)}
                  placeholder={candidate.tag}
                  className="mt-1 w-full rounded-lg border border-paper/15 bg-paper/5 px-2 py-1.5 font-mono text-sm text-paper" />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button"
                  disabled={!canManage || busy || !candidate.eligible || confirmTag !== candidate.tag || action.isPending}
                  onClick={() => action.mutate({ action: "deploy", tag: candidate.tag, confirmTag })}
                  className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 disabled:opacity-40">
                  {c.deploy}
                </button>
                <button type="button"
                  disabled={!canManage || busy || confirmTag !== candidate.tag || action.isPending}
                  onClick={() => action.mutate({ action: "rollback", tag: candidate.tag, confirmTag })}
                  className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200 disabled:opacity-40">
                  {c.rollback}
                </button>
              </div>
            </>
          ) : <p className="mt-1 text-xs text-paper/50">{c.none}</p>}
          {busy && <p className="mt-2 text-xs text-amber-200">{c.inProgress}</p>}
          {!canManage && <p className="mt-2 text-xs text-paper/50">{c.readOnly}</p>}
        </div>
      </div>

      {feedback && <p className="px-4 pb-2 text-xs text-paper/70">{feedback}</p>}

      <div className="border-t border-paper/15 px-4 py-3">
        <h3 className="text-xs font-semibold text-paper/70">{c.history}</h3>
        {data.decisions.length === 0 ? (
          <p className="mt-1 text-xs text-paper/40">{c.none}</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {data.decisions.slice(0, 8).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 font-mono text-[0.625rem] text-paper/60" dir="ltr">
                <span>{new Date(d.createdAt).toISOString().slice(0, 16).replace("T", " ")}</span>
                <span className="text-paper/80">{d.action}</span>
                {d.tag && <span>{d.tag}</span>}
                <span className="text-paper/40">{d.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
