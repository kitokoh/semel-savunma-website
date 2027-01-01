import type { HeroMedia } from "@shared/vehicle-display";
import type { Ref } from "react";
import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

/**
 * Les prises de vue du Hero classique. La première sert de repli : elle est
 * peinte dès le premier rendu, avant que le navigateur n'ait la moindre image.
 * Les suivantes ne font que relayer la scène quand le mouvement est permis.
 */
const FRAMES = ["/images/slider.jpg", "/images/hero-m113.jpg", "/images/hero-vehicle.jpg"] as const;
/** Repli ultime : un aplat, si même la première photo ne se charge pas. */
const FALLBACK = "/images/hero-vehicle.jpg";

const STATS = [
  { v: "2014", l: "hero.stat1" },
  { v: "12+", l: "hero.stat2" },
  { v: "20", l: "hero.stat3" },
  { v: "ISO", l: "hero.stat4" },
];

export function HomeHero({
  media,
  paused,
  onTogglePaused,
  onOpenDiagram,
  diagramLabel,
  diagramRef,
}: {
  media?: HeroMedia | null;
  paused: boolean;
  onTogglePaused: () => void;
  /** Présent uniquement en mode « both » : le visiteur peut ouvrir l'illustration. */
  onOpenDiagram?: () => void;
  diagramLabel?: string;
  diagramRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useI18n();

  return (
    <section
      data-hero="classic"
      className={cn(
        "hero-stage relative isolate flex min-h-[100svh] flex-col overflow-hidden border-b border-ink/10 bg-ink text-paper",
        paused && "hero-stage--paused",
      )}
    >
      {/* ── scène : le véhicule est derrière la typographie ── */}
      <div className="absolute inset-0" aria-hidden="true">
        {media?.kind === "video" ? (
          <video key={media.url} ref={node => {
            if (!node) return;
            if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) node.pause();
            else void node.play().catch(() => {});
          }} src={media.url} muted loop playsInline poster={media.poster || FALLBACK} className="absolute inset-0 h-full w-full object-cover" />
        ) : <img
          src={media?.url || FRAMES[0]}
          alt=""
          fetchPriority="high"
          decoding="async"
          className={media ? "absolute inset-0 h-full w-full object-cover" : "hero-stage__frame hero-stage__frame--primary"}
          onError={(event) => {
            const img = event.currentTarget;
            if (img.dataset.fallback) return;
            img.dataset.fallback = "1";
            img.src = FALLBACK;
          }}
        />}
        {!media && <><img src={FRAMES[1]} alt="" decoding="async" className="hero-stage__frame hero-stage__frame--secondary" />
        <img src={FRAMES[2]} alt="" decoding="async" className="hero-stage__frame hero-stage__frame--tertiary" /></>}
        {/* Voile de contraste : lisible à gauche (et à droite en RTL), la
            photographie reste ouverte côté véhicule. */}
        <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/60 to-ink/5 rtl:bg-gradient-to-l" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-ink/20" />
        <div className="hero-stage__grid absolute inset-0 opacity-[0.13]" />
      </div>

      <div className="wrap relative z-10 flex flex-1 flex-col justify-center py-16 pb-24 md:py-20 md:pb-28">
        <div className="hero-stage__copy max-w-4xl">
          <p className="hero-rise hero-rise--one eyebrow mb-6 inline-flex items-center gap-3 text-paper/90">
            <span className="relative flex h-2.5 w-2.5 items-center justify-center rounded-full bg-brand-soft">
              <span className="absolute h-full w-full animate-ping rounded-full bg-brand-soft/60" />
              <span className="relative h-1.5 w-1.5 rounded-full bg-white" />
            </span>
            {t("hero.kicker")}
          </p>
          <h1 className="hero-rise hero-rise--two display max-w-[16ch] text-balance text-paper text-[clamp(2.9rem,13vw,6.75rem)] leading-[0.9] md:text-[clamp(4rem,8.5vw,7.5rem)] md:leading-[0.88]">
            {t("hero.title1")}
            <br />
            {t("hero.title2")} <em className="not-italic text-brand-soft">{t("hero.titleEm")}</em>
          </h1>
          <p className="hero-rise hero-rise--three mt-6 max-w-xl text-base leading-relaxed text-paper/85 md:mt-7 md:text-[1.0625rem]">
            {t("hero.sub")}
          </p>
          <div className="hero-rise hero-rise--four mt-8 flex flex-col flex-wrap gap-3 sm:flex-row md:mt-10">
            {onOpenDiagram && (
              <button type="button" data-open-hero ref={diagramRef} onClick={onOpenDiagram} className="btn btn--primary">
                {diagramLabel}
              </button>
            )}
            <Link href="/urunler" className="btn btn--primary">
              {t("hero.cta1")} <span className="arw">→</span>
            </Link>
            <Link href="/kabiliyetler" className="btn btn--ghost text-paper">
              {t("hero.cta2")} <span className="arw">→</span>
            </Link>
          </div>
          <div className="hero-rise hero-rise--four mt-8 flex items-center gap-3 border-s-2 border-brand-red ps-3 text-sm text-paper/80 md:mt-10">
            <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/70">NCAGE</span>
            <span className="font-semibold text-paper">TN127</span>
            <span className="h-1 w-1 rounded-full bg-brand-red" aria-hidden="true" />
            <span>{t("topbar.location")}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onTogglePaused}
        aria-pressed={paused}
        aria-label={t(paused ? "hero.motionPlay" : "hero.motionPause")}
        className="absolute end-6 top-6 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/40 bg-ink/45 text-white backdrop-blur transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:end-10 md:top-8"
      >
        {paused ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
          </svg>
        )}
      </button>

      <div className="relative z-10 mt-auto border-t border-white/20 bg-ink/70 backdrop-blur-md">
        <div className="wrap grid grid-cols-2 divide-x divide-y divide-white/15 md:grid-cols-4 md:divide-y-0">
          {STATS.map((s) => (
            <div key={s.l} className="px-4 py-5 first:ps-0 even:pe-0 md:px-6 md:py-6 md:first:ps-6">
              <b className="block font-display text-3xl font-semibold tracking-tight text-paper md:text-4xl">{s.v}</b>
              <span className="mt-1.5 block max-w-[12rem] text-[0.625rem] leading-snug uppercase tracking-[0.1em] text-paper/70 md:text-[0.6875rem]">
                {t(s.l)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
