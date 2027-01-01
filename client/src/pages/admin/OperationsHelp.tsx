// ── Aide d’écran des opérations ──────────────────────────────────────────────
// Sous l’onglet de chacun des quatre écrans : une phrase qui dit ce que l’écran
// montre et ce qu’on y fait, l’origine de la donnée, et le bouton qui masque
// l’aide. Le choix est propre au compte connecté : après masquage et
// rechargement, l’aide reste masquée mais le bouton « Afficher l’aide » demeure,
// donc on la retrouve toujours.

import { useEffect, useId, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, CircleHelp, Eye, EyeOff } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { useAuth } from "@/_core/useAuth";
import {
  browserOperationsStorage,
  operationsScreen,
  readOperationsHelpHidden,
  writeOperationsHelpHidden,
  type OperationsScreenId,
} from "./operations-help";

export default function OperationsHelp({ id }: { id: OperationsScreenId }) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  const screen = operationsScreen(id);
  const copy = screen.copy[locale] ?? screen.copy.fr;
  const [hidden, setHidden] = useState(false);
  const panelId = useId();
  const noticeId = useId();

  // Relu à chaque compte : aucune valeur du compte précédent ne reste à l’écran.
  useEffect(() => {
    setHidden(readOperationsHelpHidden(browserOperationsStorage(), accountId, id));
  }, [accountId, id]);

  function toggle() {
    const next = !hidden;
    setHidden(next);
    writeOperationsHelpHidden(browserOperationsStorage(), accountId, id, next);
  }

  return (
    <div className="mb-4 min-w-0 rounded-xl border border-paper/15 bg-steel/70 px-3 py-2.5 text-paper sm:px-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <p className="flex min-w-0 items-start gap-2 text-sm font-semibold leading-snug text-paper">
          <CircleHelp className="mt-0.5 size-4 shrink-0 text-brand-soft" aria-hidden="true" />
          <span className="break-words">{copy.helpTitle}</span>
        </p>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!hidden}
          aria-controls={panelId}
          aria-describedby={hidden ? noticeId : undefined}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-paper/25 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/75 transition-colors hover:border-paper/60 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft"
        >
          {hidden ? <Eye className="size-3.5" aria-hidden="true" /> : <EyeOff className="size-3.5" aria-hidden="true" />}
          {hidden ? copy.show : copy.hide}
        </button>
      </div>

      <div id={panelId} hidden={hidden} className="mt-2 min-w-0 space-y-1">
        <p className="break-words text-sm leading-relaxed text-paper/80">{copy.helpAction}</p>
        <p className="break-words text-xs leading-relaxed text-paper/55">{copy.source}</p>
        <Link
          href={screen.href}
          aria-label={`${copy.helpTitle} — ${copy.entryHint}`}
          className="inline-flex min-h-8 max-w-full items-center gap-1.5 break-words text-xs font-medium text-brand-soft underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft"
        >
          <span className="break-words">{copy.entryHint}</span>
          <ArrowRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>

      <p id={noticeId} hidden={!hidden} role="status" className="mt-2 break-words text-xs leading-relaxed text-paper/55">
        {copy.hiddenNotice}
      </p>
    </div>
  );
}
