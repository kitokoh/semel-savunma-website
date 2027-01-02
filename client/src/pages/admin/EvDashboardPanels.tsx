import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { cn } from "@/lib/utils";
import type { Locale } from "@/i18n/dictionary";
import {
  EV_REVIEW_QUOTES_HREF,
  EV_REVIEW_ORDERS_HREF,
  evDashboardCopy,
  evMailStatus,
  evReviewCount,
  type EvCount,
} from "./ev-dashboard-copy";

/**
 * Composants de tableau du tableau de bord EV (lot/ev-tableau).
 *
 * Chacun ne charge que ce que son indicateur annonce : la recherche globale
 * n'est montée qu'une fois, les compteurs viennent de `admin.stats` déjà lu
 * par l'écran, et l'état du courrier n'est demandé qu'à l'ouverture du
 * panneau (aucune requête réseau tant que l'administrateur ne le déplie pas).
 */

/** Zone de recherche, en tête du tableau de bord. */
export function EvDashboardSearch({ locale }: { locale: Locale }) {
  const copy = evDashboardCopy(locale);
  return (
    <div className="mb-4">
      <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/40">{copy.searchTitle}</p>
      <p className="mt-0.5 text-xs text-paper/55">{copy.searchHint}</p>
    </div>
  );
}

/** Valeur lisible d'un compteur : un état, jamais un zéro trompeur. */
function CountValue({ count, locale }: { count: EvCount; locale: Locale }) {
  const copy = evDashboardCopy(locale);
  if (count.state === "error") {
    return <span className="text-[0.6875rem] font-normal text-paper/40">{copy.reviewError}</span>;
  }
  if (count.state === "loading") {
    return <span className="inline-block h-4 w-8 animate-pulse rounded bg-paper/15" aria-hidden="true" />;
  }
  return <>{new Intl.NumberFormat(locale).format(count.value)}</>;
}

export type EvIndicator = {
  /** Clé stable de la ligne (le libellé, déjà traduit). */
  key: string;
  label: string;
  count: EvCount;
  href: string;
  accent: boolean;
};

/**
 * Quatre indicateurs compacts : une ligne de chiffres qui ouvre la page qui
 * les détaille. Le lien porte le compteur et son état (chargement ou échec).
 */
export function EvIndicatorStrip({ locale, items }: { locale: Locale; items: readonly EvIndicator[] }) {
  const copy = evDashboardCopy(locale);
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label={copy.indicatorsLabel}>
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          className={cn(
            "group relative flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/[0.09] bg-white/[0.035] px-3 py-2 transition duration-200 hover:border-white/20 hover:bg-white/[0.07]",
            item.accent && "border-brand/30 bg-brand/10",
          )}
        >
          {item.accent && <span className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-brand" aria-hidden="true" />}
          <span className="min-w-0 flex-1 text-[0.625rem] uppercase tracking-[0.08em] text-paper/45 [overflow-wrap:anywhere]">
            {item.label}
          </span>
          <b className="shrink-0 font-display text-base font-semibold text-paper" dir="ltr">
            <CountValue count={item.count} locale={locale} />
          </b>
        </Link>
      ))}
    </div>
  );
}

/**
 * Cinquième action « Examiner » : demandes jamais lues et commandes pas encore
 * revues. Elle mène aux commandes dès qu'il y en a une, sinon aux demandes ;
 * quand il n'y a rien, elle le dit et ne mène nulle part.
 */
export function EvReviewAction({
  locale,
  statsLoading,
  statsError,
  newQuotes,
  submittedOrders,
}: {
  locale: Locale;
  statsLoading: boolean;
  statsError: boolean;
  newQuotes: number;
  submittedOrders: number;
}) {
  const copy = evDashboardCopy(locale);
  const count = evReviewCount({ statsLoading, statsError, newQuotes, submittedOrders });
  const href = submittedOrders > 0 ? EV_REVIEW_ORDERS_HREF : EV_REVIEW_QUOTES_HREF;
  const action = (
    <>
      <span className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/40">{copy.review}</span>
      <span className="inline-flex items-center gap-2 text-sm text-paper">
        {count.state === "ready" && count.value === 0 ? copy.reviewEmpty : null}
        {count.state === "error" ? copy.reviewError : null}
        {count.state === "loading" ? copy.reviewPending : null}
        {count.state === "ready" && count.value > 0 ? (
          <b className="font-display text-base font-semibold" dir="ltr">
            {new Intl.NumberFormat(locale).format(count.value)}
          </b>
        ) : null}
      </span>
    </>
  );
  const shell = "flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-paper/15 bg-steel px-3 py-2";
  if (count.state === "ready" && count.value > 0) {
    return (
      <Link href={href} className={cn(shell, "btn--ghost transition-colors hover:border-paper/30 hover:bg-white/[0.04]")}>
        {action}
        <span className="arw text-paper/60" aria-hidden="true">→</span>
      </Link>
    );
  }
  return (
    <div className={cn(shell, count.state === "error" && "border-red-400/30")} aria-busy={count.state === "loading"}>
      {action}
    </div>
  );
}

/**
 * État du courrier, replié par défaut. Le déplier (clavier ou pointeur) monte
 * la lecture du statut d'acheminement : rien n'est demandé avant.
 */
export function EvMailStatusPanel({ locale }: { locale: Locale }) {
  const copy = evDashboardCopy(locale);
  const id = useId();
  return (
    <details className="group mt-4 rounded-lg border border-paper/15 bg-steel/60 px-3 py-2 text-sm text-paper/70">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-paper/60 [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        <span>{copy.mailToggle}</span>
      </summary>
      <EvMailStatusBody locale={locale} id={id} />
    </details>
  );
}

/** Corps du panneau, monté à l'ouverture seulement (export pour les tests). */
export function EvMailStatusBody({ locale, id }: { locale: Locale; id: string }) {
  const copy = evDashboardCopy(locale);
  // Monté au dépliage seulement : la requête part à ce moment-là.
  const delivery = trpc.quotes.deliveryStatus.useQuery(undefined, { retry: false, staleTime: 60_000 });
  const status = evMailStatus({
    loading: delivery.isLoading,
    error: delivery.isError,
    configured: delivery.data?.configured,
  });
  const recipient = delivery.data?.recipient;
  return (
    <div id={id} className="mt-2 space-y-1 text-xs leading-relaxed">
      {status === "loading" && <p>{copy.mailLoading}</p>}
      {status === "error" && (
        <p className="text-red-300">
          {copy.mailError}{" "}
          <button type="button" className="underline" onClick={() => void delivery.refetch()}>
            {copy.mailRetry}
          </button>
        </p>
      )}
      {status === "notConfigured" && (
        <p className="text-amber-200">
          {copy.mailNotConfigured}{" "}
          <Link href="/admin/integrations" className="underline">
            {copy.mailCheck}
          </Link>
        </p>
      )}
      {status === "configured" && (
        <>
          <p>
            {copy.mailConfigured}{" "}
            {recipient ? (
              <bdi dir="ltr" className="break-all text-paper/80">
                {recipient}
              </bdi>
            ) : (
              <span className="text-paper/50">{copy.mailUnknown}</span>
            )}
          </p>
          <p>{delivery.data?.enabled ? copy.mailAlertsOn : copy.mailAlertsOff}</p>
        </>
      )}
      <p className="text-paper/40">{copy.mailNote}</p>
    </div>
  );
}
