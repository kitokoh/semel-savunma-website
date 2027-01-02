// ── Aide d’écran des opérations ──────────────────────────────────────────────
// Sous l’onglet de chacun des quatre écrans : une aide courte, repliable par
// onglet. La ligne « À faire d’abord » reste toujours visible, l’aide est
// ouverte par défaut et se replie d’un bouton (ou d’un clic sur son en-tête).
// Dépliée, elle dit en une phrase ce que l’écran montre, l’origine de la
// donnée, puis le parcours en cinq étapes — demande, offre, acceptation,
// production, expédition — et le lien vers l’écran recommandé.
// Le choix est propre au compte connecté : après repli et rechargement, l’aide
// reste repliée mais le bouton « Afficher l’aide » demeure, donc on la retrouve
// toujours. Rien ici ne touche aux statuts ni au calcul des sommes.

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
import { OPERATIONS_STEPS, OPERATIONS_STEP_LABELS, operationsFocus } from "./operations-focus";

export default function OperationsHelp({ id, initialOpen = true }: { id: OperationsScreenId; initialOpen?: boolean }) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const accountId = user?.id ?? null;
  const screen = operationsScreen(id);
  const copy = screen.copy[locale] ?? screen.copy.fr;
  const focus = operationsFocus(id, locale);
  const stepLabels = OPERATIONS_STEP_LABELS[locale] ?? OPERATIONS_STEP_LABELS.fr;
  // Premier rendu sans lecture du stockage : `initialOpen` dit l’état déjà connu
  // de l’appelant (repli par défaut sur les onglets de commandes). Ensuite, la
  // préférence du compte connecté est relue à chaque compte : aucune valeur du
  // compte précédent ne reste à l’écran.
  // Premier rendu sans lecture du stockage : `initialOpen` dit l’état déjà connu
  // de l’appelant (repli par défaut sur les onglets de commandes). La préférence
  // du compte connecté n’est lue qu’à partir du montage, jamais avant : elle ne
  // peut donc pas écraser le repli demandé.
  const [hidden, setHidden] = useState(!initialOpen);
  const [mounted, setMounted] = useState(false);
  const [touched, setTouched] = useState(false);
  const panelId = useId();
  const noticeId = useId();
  const firstId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || touched) return;
    setHidden(readOperationsHelpHidden(browserOperationsStorage(), accountId, id));
  }, [mounted, accountId, id, touched]);

  function toggle() {
    const next = !hidden;
    setTouched(true);
    setHidden(next);
    writeOperationsHelpHidden(browserOperationsStorage(), accountId, id, next);
  }

  return (
    <section
      aria-labelledby={firstId}
      className="mb-3 min-w-0 rounded-xl border border-paper/15 bg-steel/70 px-3 py-2 text-paper sm:px-4"
    >
      {/* Action prioritaire : lue sans déplier l’aide, à 360 comme à 1440 px. */}
      <p
        id={firstId}
        className="flex min-w-0 items-start gap-2 break-words text-xs leading-snug text-brand-soft sm:text-sm"
      >
        <CircleHelp className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{screen.first[locale] ?? screen.first.fr}</span>
      </p>

      <div className="mt-1.5 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="min-w-0 break-words text-sm font-semibold leading-snug text-paper">{copy.helpTitle}</p>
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

      <div id={panelId} hidden={hidden} className="mt-2 min-w-0 space-y-1.5">
        <p className="break-words text-sm leading-relaxed text-paper/80">{focus.what}</p>
        <p className="break-words text-xs leading-relaxed text-paper/55">{focus.where}</p>

        <ol className="grid min-w-0 gap-1.5 border-t border-paper/10 pt-1.5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-2">
          {OPERATIONS_STEPS.map((step) => (
            <li key={step} className="min-w-0 break-words text-xs leading-relaxed text-paper/70">
              <span className="me-1.5 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand-soft">
                {stepLabels[step]}
              </span>
              {focus.steps[step]}
            </li>
          ))}
        </ol>

        <Link
          href={screen.href}
          aria-label={`${copy.helpTitle} — ${copy.entryHint}`}
          className="inline-flex min-h-8 max-w-full items-center gap-1.5 break-words text-xs font-medium text-brand-soft underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft"
        >
          <span className="break-words">{copy.entryHint}</span>
          <ArrowRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>

      <p id={noticeId} hidden={!hidden} role="status" className="mt-1.5 break-words text-xs leading-relaxed text-paper/55">
        {copy.hiddenNotice}
      </p>
    </section>
  );
}
