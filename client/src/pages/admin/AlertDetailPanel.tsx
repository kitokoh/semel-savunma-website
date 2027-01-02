import { useEffect, useId, useState } from "react";
import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { alertDate, alertDetailText, type AlertDetailKey } from "./alert-detail";

/**
 * Bloc « détail utile » partagé par les deux cloches : origine, sujet
 * autorisé, date, statut, lien précis et aperçu avant ouverture.
 *
 * L'aperçu ne lit rien de plus que ce que la cloche a déjà reçu : il ne
 * déclenche aucune requête, aucun envoi et n'ouvre rien avant le clic.
 */
export type AlertDetailRow = {
  key: string;
  label: string;
  value: string;
  /** Absent quand le serveur n'a pas fourni l'information. */
  muted?: boolean;
};

export type AlertDetailLink = { href: string; label: string; external?: boolean };

export function AlertDetailPanel({ rows, links, preview, previewNote, lastSeen, tone = "brand" }: {
  rows: AlertDetailRow[];
  links: AlertDetailLink[];
  preview: string;
  previewNote?: string;
  lastSeen?: string | null;
  tone?: "brand" | "amber";
}) {
  const { locale } = useI18n();
  const id = useId();
  const [open, setOpen] = useState(false);
  const accent = tone === "amber" ? "text-amber-700" : "text-brand";
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
      <button type="button" aria-expanded={open} aria-controls={`${id}-body`}
        onClick={() => setOpen(value => !value)}
        className={`flex w-full items-center justify-between gap-2 text-start font-semibold ${accent} focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand`}>
        <span>{alertDetailText(locale, "detail")}</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div id={`${id}-body`} hidden={!open} className="mt-2 space-y-2">
        <dl className="grid gap-1 text-xs text-slate-700">
          {rows.map(row => (
            <div key={row.key} className="flex flex-wrap gap-x-2">
              <dt className="font-semibold text-slate-600">{row.label}</dt>
              <dd className={row.muted ? "text-slate-500" : ""}>{row.value}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-600">{alertDetailText(locale, "link")}</p>
          {links.length === 0
            ? <p className="text-xs text-slate-500">{alertDetailText(locale, "noLink")}</p>
            : <ul className="space-y-1">
              {links.map(link => (
                <li key={link.href}>
                  {link.external
                    ? <a href={link.href} target="_blank" rel="noopener noreferrer" className="break-all text-xs text-brand underline">{link.label}</a>
                    : <Link href={link.href} className="break-all text-xs text-brand underline">{link.label}</Link>}
                </li>
              ))}
            </ul>}
        </div>
        <div className="rounded-md bg-slate-50 px-2 py-1.5">
          <p className="text-xs font-semibold text-slate-600">{alertDetailText(locale, "preview")}</p>
          <p className="text-xs text-slate-700 [overflow-wrap:anywhere]">{preview}</p>
          <p className="mt-1 text-[0.7rem] text-slate-500">{previewNote ?? alertDetailText(locale, "previewHint")}</p>
        </div>
        {lastSeen ? <p className="text-[0.7rem] text-slate-500">{lastSeen}</p> : null}
      </div>
    </div>
  );
}

/** Horloge de relevé : purement locale, elle n'écrit ni ne lit rien. */
export function useAlertClock(): string | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now === null ? null : new Date(now).toISOString();
}

export function alertLastSeen(locale: Parameters<typeof alertDate>[1], stamp: string | null) {
  const formatted = alertDate(stamp, locale);
  if (!formatted) return null;
  return alertDetailText(locale, "lastSeen", { time: formatted });
}

export function alertKeyText(locale: Parameters<typeof alertDetailText>[0], key: AlertDetailKey, values?: Record<string, string>) {
  return alertDetailText(locale, key, values);
}
