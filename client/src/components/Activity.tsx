import { useEffect, useId, useRef, useState } from "react";
import { Activity as ActivityIcon, X } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ACTIVITY_HISTORY_COPY,
  activityDestination,
  activityKindOf,
  activityTime,
  dedupeActivity,
} from "./activityHistory";

/**
 * Historique des actions du compte — à ne pas confondre avec la cloche des
 * notifications non lues (`ClientNotificationBell`, `AdminMailboxAlerts`).
 *
 * Le panneau reste fermé par défaut : aucune requête n'est émise avant son
 * ouverture (`enabled: open`), et il ne charge que l'historique borné du
 * compte connecté (`activity`, 20 lignes côté serveur).
 */
export function Activity({ toolbar = false }: { toolbar?: boolean } = {}) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const copy = ACTIVITY_HISTORY_COPY[locale] ?? ACTIVITY_HISTORY_COPY.en;
  const popover = useRef<HTMLDetailsElement>(null);
  const heading = useId();
  const panelId = useId();
  // Le `details` reste la source de vérité ; ce drapeau ne sert qu'à
  // déclencher la requête à la première ouverture.
  const [open, setOpen] = useState(false);

  const history = trpc.activity.useQuery(undefined, {
    enabled: open,
    refetchInterval: open ? 60_000 : false,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const rows = dedupeActivity(history.data ?? []);
  const count = history.isError ? "!" : history.isLoading ? "…" : rows.length;

  useEffect(() => {
    if (!toolbar) return;
    function onOutside(event: PointerEvent) {
      const details = popover.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, [toolbar]);

  const list = (
    <ol className="max-h-64 divide-y divide-slate-100 overflow-auto overscroll-contain">
      {rows.map((row) => {
        const kind = activityKindOf(row);
        const when = activityTime(row.at);
        const href = activityDestination(row, user);
        const place = kind ? copy.places[kind] : null;
        return (
          <li
            key={`${row.kind}|${row.ref ?? ""}|${row.at}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 py-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]"
          >
            <span className="min-w-0 text-slate-800">{kind ? copy.actions[kind] : row.kind}</span>
            {href ? (
              <Link
                href={href}
                className="min-w-0 text-start text-brand underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                {row.ref ? <span dir="ltr">{row.ref}</span> : place}
              </Link>
            ) : (
              <span className="min-w-0 text-slate-600">{row.ref ? <span dir="ltr">{row.ref}</span> : place}</span>
            )}
            {when && (
              <time
                dateTime={when.toISOString()}
                className="col-span-2 font-mono text-[0.6875rem] text-slate-500 sm:col-span-1"
                dir="ltr"
              >
                {when.toLocaleString(locale)}
              </time>
            )}
          </li>
        );
      })}
    </ol>
  );

  const body = history.isError ? (
    <div role="alert" className="space-y-1 text-sm">
      <p className="text-slate-600">{copy.error}</p>
      <button type="button" className="text-brand underline" onClick={() => void history.refetch()}>
        {copy.retry}
      </button>
    </div>
  ) : history.isLoading ? (
    <p role="status" className="text-sm text-slate-600">{copy.loading}</p>
  ) : rows.length === 0 ? (
    <p className="text-sm text-slate-600">{copy.empty}</p>
  ) : (
    list
  );

  if (!toolbar) {
    return (
      <details
        className="mb-4 border-b border-current/15 pb-3 text-sm"
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary className="cursor-pointer">{copy.title} · {count}</summary>
        <section aria-labelledby={heading} className="mt-2 space-y-1">
          <h2 id={heading} className="sr-only">{copy.title}</h2>
          {body}
        </section>
      </details>
    );
  }

  return (
    <details
      ref={popover}
      name="semel-admin-header-popover"
      className="relative"
      onToggle={(event) => setOpen(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !popover.current?.open) return;
        event.preventDefault();
        event.stopPropagation();
        popover.current.open = false;
        popover.current.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-label={copy.open}
        aria-haspopup="true"
        aria-controls={panelId}
        title={copy.open}
        className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden"
      >
        <ActivityIcon className="h-4 w-4" aria-hidden="true" />
      </summary>
      <section
        id={panelId}
        aria-labelledby={heading}
        className="absolute end-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-1.5rem))] space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id={heading} className="font-semibold">{copy.title} · {count}</h2>
          <button
            type="button"
            aria-label={copy.close}
            onClick={() => {
              if (!popover.current) return;
              popover.current.open = false;
              popover.current.querySelector("summary")?.focus();
            }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {body}
      </section>
    </details>
  );
}
