import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";

export type PlatformTag =
  | "plat.tracked"
  | "plat.mbt"
  | "plat.recovery"
  | "plat.light"
  | "plat.tactical"
  | "plat.engineer";

export type PlatformCard = {
  /** Clé du catalogue, telle que l'URL `/urunler?kategori=…` l'attend. */
  slug: string;
  name: string;
  tag: PlatformTag;
  sub: string;
  img: string;
  media?: import("@shared/vehicle-display").HeroMedia | null;
};

/**
 * Les six plateformes mises en avant. Chaque carte est un lien direct vers
 * la catégorie correspondante du catalogue : un seul geste, sur téléphone
 * comme au clavier, sans passage par un filtre intermédiaire.
 */
export const PLATFORM_CARDS: readonly PlatformCard[] = [
  { slug: "m113-a1-a2-a3-m577-a2-m901", name: "M113", tag: "plat.tracked", sub: "M113 A1 / A2 / A3 · M577 · M901", img: "/images/hero-m113.jpg" },
  { slug: "m48a5-m60-molf", name: "M60 / M48", tag: "plat.mbt", sub: "M60 · M48A5 · MOLF", img: "/images/tank.jpg" },
  { slug: "m88a1-a2", name: "M88", tag: "plat.recovery", sub: "M88A1 / M88A2", img: "/images/recovery-m88.jpg" },
  { slug: "hmmve", name: "HMMWV", tag: "plat.light", sub: "HMMWV / HUMVEE · M1117", img: "/images/hmmwv.jpg" },
  { slug: "5-ton", name: "M939 / 5-TON", tag: "plat.tactical", sub: "M939 · M923 · M925 · M911", img: "/images/truck-m939.jpg" },
  { slug: "m109-a1-a2-m110-a1-a2", name: "M109 / M110", tag: "plat.engineer", sub: "M109 A1/A2 · M110 A1/A2 · M198", img: "/images/apc.jpg" },
];

export function platformCategoryHref(slug: string) {
  return `/urunler?kategori=${encodeURIComponent(slug)}`;
}

/** Annonce la plateforme à la transition de page (écouteur global, App.tsx). */
export function announcePlatform(name: string, image: string) {
  window.dispatchEvent(new CustomEvent("semel:platform-transition", { detail: { platform: name, image } }));
}

/**
 * Carte de plateforme. Tout l'état visuel vient du survol, du focus clavier
 * et de l'appui (`group-hover:` / `group-focus-visible:` / `group-active:`),
 * ce qui la rend lisible à la souris, au clavier et au toucher sans script.
 * La réduction de mouvement est respectée par les variantes `motion-reduce`.
 */
export function PlatformCardLink({ card, onSelect }: { card: PlatformCard; onSelect?: (card: PlatformCard) => void }) {
  const { t } = useI18n();
  return (
    <Link
      href={platformCategoryHref(card.slug)}
      onClick={() => onSelect?.(card)}
      className="group relative flex h-full min-h-[13rem] w-full flex-col justify-end overflow-hidden bg-ink p-6 text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cyan-300"
    >
      {card.media?.kind === "video" ? <video muted loop playsInline preload="none" poster={card.img} src={card.media.url}
        ref={node => { if (node && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void node.play().catch(() => {}); }}
        aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-40" /> : <img
        src={card.img}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover opacity-30 transition-all duration-700 ease-out group-hover:scale-105 group-hover:opacity-50 group-focus-visible:scale-105 group-focus-visible:opacity-50 group-active:scale-[1.03] group-active:opacity-50 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100"
      />}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/20" />
      <div className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100">
        <div className="absolute inset-0 bg-gradient-to-t from-brand/35 via-transparent to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-brand" />
      </div>
      <div className="relative">
        <span className="font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-brand">{t(card.tag)}</span>
        <h3 className="mt-2 font-display text-3xl font-semibold text-paper">{card.name}</h3>
        <p className="mt-1 text-xs text-paper/60">{card.sub}</p>
      </div>
      <span
        aria-hidden="true"
        className="absolute end-5 top-5 text-lg text-paper/30 transition-colors group-hover:text-brand-soft group-focus-visible:text-brand-soft group-active:text-brand-soft"
      >
        ↗
      </span>
    </Link>
  );
}

export function PlatformGrid({
  cards,
  onSelect,
}: {
  cards: readonly PlatformCard[];
  onSelect?: (card: PlatformCard) => void;
}) {
  return (
    <div className="grid gap-px bg-paper/12 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => (
        <PlatformCardLink key={card.slug} card={card} onSelect={onSelect} />
      ))}
    </div>
  );
}
