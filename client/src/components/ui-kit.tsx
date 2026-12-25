import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/I18nProvider";
import type { TranslationKey } from "@/i18n/dictionary";

/** Fades a block in when it scrolls into view (respects reduced motion). */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            el.classList.add("is-in");
            io.unobserve(el);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    // Un bloc déjà dans la fenêtre au montage n'a rien à révéler : il
    // apparaît sans animation. Sans cela, une liste de résultats se
    // reconstruit en bas de l'écran après chaque filtre et reste invisible
    // (opacité 0) jusqu'au défilement — le visiteur voit une page vide.
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) {
      el.classList.add("is-in");
      return;
    }
    io.observe(el);
    // Safety net: never leave content invisible if the observer never fires
    // (print, full-page capture, a browser that skips IO callbacks).
    const fallback = window.setTimeout(() => el.classList.add("is-in"), 1200);
    return () => {
      io.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn("reveal", className)}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/** Section heading: eyebrow + display title on the left, lead copy on the right. */
export function SectionHead({
  eyebrow,
  title,
  lead,
  action,
  light = false,
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  light?: boolean;
}) {
  return (
    <div className="mb-10 grid gap-6 md:mb-14 md:grid-cols-[1.05fr_1fr] md:items-end md:gap-12">
      <div>
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h2 className={cn("display", light ? "text-paper" : "text-ink")}>{title}</h2>
      </div>
      {(lead || action) && (
        <div className={cn("md:pb-1", light && "text-paper/70")}>
          {lead && <div className={cn("lead", light && "text-paper/70")}>{lead}</div>}
          {action && <div className="mt-5">{action}</div>}
        </div>
      )}
    </div>
  );
}

const STATUS_CLASS: Record<string, string> = {
  submitted: "pill--submitted",
  review: "pill--review",
  production: "pill--production",
  shipped: "pill--shipped",
  delivered: "pill--delivered",
  cancelled: "pill--cancelled",
  new: "pill--new",
  read: "pill--read",
  quoted: "pill--quoted",
  closed: "pill--closed",
};

export function StatusPill({ status }: { status: string }) {
  const { t } = useI18n();
  const key = `st.${status}` as TranslationKey;
  return <span className={cn("pill", STATUS_CLASS[status] ?? "pill--read")}>{t(key)}</span>;
}

/** Designed empty state — every list in the app uses this. */
export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-hairline bg-white/60 px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center border border-hairline text-muted-foreground">
        {icon ?? (
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h10" />
          </svg>
        )}
      </div>
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {hint && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{hint}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 py-8 text-sm text-muted-foreground">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-hairline border-t-brand" />
      {label}
    </div>
  );
}

export function ErrorNote({
  message,
  onRetry,
  retryLabel,
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-mono text-[0.6875rem] uppercase tracking-widest underline"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

/** Page hero used by the inner pages (catalogue, contact, company…). */
export function PageHero({
  crumb,
  title,
  sub,
  image,
}: {
  crumb: string;
  title: ReactNode;
  sub?: string;
  image?: string;
}) {
  return (
    <section className="relative isolate overflow-hidden border-b border-ink/15 bg-ink text-paper">
      {image && (
        <>
          <img
            src={image}
            alt=""
            aria-hidden="true"
            width={1376}
            height={768}
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/50" />
        </>
      )}
      <div className="wrap relative flex min-h-[17rem] flex-col justify-center py-12 md:min-h-[21rem] md:py-16">
        <nav className="mb-5 flex items-center gap-3 border-s-2 border-brand ps-3 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/60">
          <span>{crumb}</span>
        </nav>
        <h1 className="display-xl max-w-4xl text-balance text-paper">{title}</h1>
        {sub && (
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-paper/70 md:text-[1.0625rem]">
            {sub}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * Sommaire d'une page longue (`/kurumsal`, `/kabiliyetler`).
 *
 * Les ancres sont des liens : elles fonctionnent sans JavaScript, se copient et
 * s'indexent. `scroll-mt` compense l'en-tête collant, sans quoi le titre visé
 * arrive sous la barre.
 */
export function PageNav({
  items,
  label,
  sticky = false,
}: {
  items: { href: string; label: string }[];
  label?: string;
  sticky?: boolean;
}) {
  return (
    <nav aria-label={label} className={sticky ? "md:sticky md:top-24" : undefined}>
      <ol className="flex flex-wrap gap-x-5 gap-y-2 border-y border-hairline py-3">
        {items.map((it, i) => (
          <li key={it.href}>
            <a
              href={it.href}
              className="group inline-flex items-baseline gap-2 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-ink"
            >
              <span className="text-brand/70">{String(i + 1).padStart(2, "0")}</span>
              <span className="group-hover:underline">{it.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
