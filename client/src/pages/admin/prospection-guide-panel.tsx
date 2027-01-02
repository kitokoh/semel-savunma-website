import { ChevronDown, ChevronUp, Eye, Play, ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/dictionary";
import { prospectionGuide, PROSPECTION_GUIDE_KEYS } from "./prospection-guide";
import { DEMO_CSV, DEMO_MAPPING, DEMO_SHEET, demoDailyLimit, previewDemoImport } from "./prospection-demo";
import { validateRows } from "./prospection-import";

const cardClass = "rounded-xl border border-paper/20 bg-steel p-4";
const controlClass = "min-h-10 rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";
const actionClass = "inline-flex min-h-10 items-center gap-2 rounded-lg border border-brand-soft/50 bg-brand-soft/15 px-4 text-sm font-medium text-paper transition-colors hover:bg-brand-soft/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

/**
 * Guide masquable de la prospection : les sept notions expliquées une par
 * une, puis le parcours découverte sur des données fictives. Tout est local :
 * aucun appel réseau, aucun import, aucune écriture serveur.
 */
export function ProspectionGuide({
  locale, open, onToggle, demoOpen, onDemoToggle, demoLimit, onDemoLimit, demoDailyCap = 50, onDemoDailyCap,
}: {
  locale: Locale;
  open: boolean;
  onToggle: () => void;
  demoOpen: boolean;
  onDemoToggle: () => void;
  demoLimit: number;
  onDemoLimit: (value: number) => void;
  demoDailyCap?: number;
  onDemoDailyCap?: (value: number) => void;
}) {
  const guide = prospectionGuide(locale);
  const preview = previewDemoImport();
  const limit = demoDailyLimit(demoLimit, demoDailyCap, preview.kept);
  const dropped = validateRows(DEMO_SHEET.rows, DEMO_MAPPING).issues;

  return (
    <section aria-labelledby="prospection-guide-title" className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id="prospection-guide-title" className="text-sm font-semibold text-paper">{open ? guide.title : guide.toggleShow}</h3>
        <button type="button" className={actionClass} aria-expanded={open} aria-controls={open ? "prospection-guide-body" : undefined} onClick={onToggle}>
          {open ? <ChevronUp aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
          {open ? guide.toggleHide : guide.toggleShow}
        </button>
      </div>
      {open && (
        <div id="prospection-guide-body" className="mt-4 space-y-4">
          <ol className="grid gap-3 sm:grid-cols-2">
            {PROSPECTION_GUIDE_KEYS.map((key, index) => (
              <li key={key} className="min-w-0 rounded-lg border border-paper/15 bg-black/10 p-3">
                <p className="text-sm font-medium text-paper">{index + 1}. {guide.steps[key].title}</p>
                <p className="mt-1 break-words text-xs leading-relaxed text-paper/75">{guide.steps[key].body}</p>
              </li>
            ))}
          </ol>
          <div className="space-y-3 rounded-lg border border-brand-soft/30 bg-brand-soft/5 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-paper">
                <Eye aria-hidden="true" className="size-4 text-brand-soft" />{guide.demoTitle}
              </h4>
              <button type="button" className={actionClass} aria-expanded={demoOpen} onClick={onDemoToggle}>
                <Play aria-hidden="true" className="size-4" />{demoOpen ? guide.demoStop : guide.demoStart}
              </button>
            </div>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-paper/70">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-soft" />
              <span className="min-w-0 break-words">{guide.demoNote}</span>
            </p>
            {demoOpen && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-paper/80">{guide.demoExample}</p>
                <pre className="max-w-full overflow-auto rounded-lg border border-paper/15 bg-black/20 p-2 text-xs text-paper/80" dir="ltr">
                  <code>{DEMO_CSV.trimEnd()}</code>
                </pre>
                <div className="grid gap-2 sm:grid-cols-2">
                  <p className="rounded-lg border border-emerald-400/30 bg-emerald-500/5 p-2 text-xs text-paper/85">
                    <span className="block font-medium text-emerald-200">{guide.demoKept}</span>
                    <bdi dir="ltr" className="break-all">{preview.emails[0]}</bdi>
                  </p>
                  <p className="rounded-lg border border-amber-400/30 bg-amber-500/5 p-2 text-xs text-paper/85">
                    <span className="block font-medium text-amber-200">{guide.demoDuplicate}</span>
                    <bdi dir="ltr" className="break-all">{dropped[0]?.email ?? "—"}</bdi>
                  </p>
                </div>
                <p role="status" className="text-xs text-paper/80">
                  {preview.rows} · {guide.demoKept} {preview.kept} · {guide.demoDuplicate} {preview.duplicates} · {guide.demoLimitResult} {limit.sendable}
                </p>
                {onDemoDailyCap && <label className="flex flex-wrap items-center gap-2 text-xs text-paper/80">
                  <span>{guide.steps.limit.title}</span>
                  <input type="number" min={1} max={5000} className={controlClass + " w-24"} aria-label={guide.steps.limit.title}
                    value={demoDailyCap} onChange={(e) => onDemoDailyCap(Math.max(1, Math.min(5000, Number(e.currentTarget.value) || 1)))} />
                </label>}
                <label className="flex flex-wrap items-center gap-2 text-xs text-paper/80">
                  <span>{guide.demoLimitInput}</span>
                  <input type="number" min={0} max={5000} className={controlClass + " w-24"} aria-label={guide.demoLimitInput}
                    value={demoLimit} onChange={(e) => onDemoLimit(Math.max(0, Math.min(5000, Number(e.currentTarget.value) || 0)))} />
                  <span className="tabular-nums">{limit.sendable} / {limit.dailyLimit}</span>
                </label>
                {limit.reached
                  ? <p role="status" className="text-xs text-amber-200">{guide.demoNothing}</p>
                  : limit.deferred > 0 && <p role="status" className="text-xs text-paper/70">{limit.deferred}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default ProspectionGuide;
