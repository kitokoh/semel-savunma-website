import { useRef, useState, type PointerEvent } from "react";
import { lensAt } from "@/lib/catalogue-lens";
import { Box, Cog, Code2, Cpu, Droplet, SlidersHorizontal } from "lucide-react";

type Props = {
  src?: string | null;
  alt: string;
  category: string;
  code?: string | null;
  className?: string;
  magnify?: boolean;
};

const ICONS = {
  hydraulique: Droplet,
  mecanique: Cog,
  electromecanique: Cpu,
  transmission: SlidersHorizontal,
  structure: Box,
  logiciel: Code2,
} as const;

/**
 * Visuel produit éditorial.
 *
 * Les photos du catalogue viennent du site d'origine : formats et fonds très
 * différents (500×500, 600×450, 354×600, pièces sur établi, pièces sur fond
 * blanc, scans de notice). Le cadre est donc identique pour toutes les fiches —
 * même rapport, même fond, même filet — et chaque photo est **contenue** dedans
 * (`object-contain`) plutôt que rognée : une pièce n'est jamais coupée, et
 * l'ensemble paraît aligné.
 *
 * La marque Semel est posée en filigrane discret sur le cadre, pas sur la
 * photo : elle ne masque aucune pièce et reste la même d'une fiche à l'autre.
 */
export function ProductVisual({ src, alt, category, code, className = "", magnify = false }: Props) {
  const [failed, setFailed] = useState(false);
  const lens = useRef<HTMLSpanElement>(null);
  const hideLens = () => { if (lens.current) lens.current.hidden = true; };
  function inspect(event: PointerEvent<HTMLImageElement>) {
    const glass=lens.current, image=event.currentTarget;
    if (!glass || event.pointerType !== "mouse" || !image.complete) return hideLens();
    const box=image.getBoundingClientRect();
    const p=lensAt(box.width, box.height, image.naturalWidth, image.naturalHeight,
      event.clientX-box.left, event.clientY-box.top);
    if (!p) return hideLens();
    glass.style.width=glass.style.height=p.size+"px";
    glass.style.transform=`translate3d(${p.left}px,${p.top}px,0)`;
    if (glass.hidden) glass.style.backgroundImage=`url("${image.currentSrc}")`;
    glass.style.backgroundSize=`${p.width}px ${p.height}px`;
    glass.style.backgroundPosition=`${p.imageX}px ${p.imageY}px`;
    glass.hidden=false;
  }
  const Icon = ICONS[category as keyof typeof ICONS] ?? Box;

  return (
    <div
      className={`pv relative isolate flex h-full w-full items-center justify-center overflow-hidden ${className}`}
    >
      {/* fond commun : papier clair, trame technique, marque en filigrane */}
      <div aria-hidden="true" className="pv__bg absolute inset-0" />
      <div aria-hidden="true" className="pv__grid absolute inset-0" />
      {/* Filigrane du cadre de secours : les photos du catalogue le portent
          déjà dans leur fichier (scripts/python/visuels_produit.py). */}
      {(!src || failed) && (
        <img
          src="/images/logo-semel-mark.png"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="pv__mark absolute end-2 bottom-2 z-[1] w-[16%] max-w-[4.5rem] min-w-[2rem]"
        />
      )}

      {src && !failed ? (
        // La photo garde sa propre mise en page : elle est posée sur le fond
        // commun, sans le repeindre. Sa forme (carrée, panoramique, haute)
        // diffère d'une fiche à l'autre, mais le cadre, lui, ne bouge pas.
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          onPointerEnter={magnify ? inspect : undefined}
          onPointerMove={magnify ? inspect : undefined}
          onPointerLeave={magnify ? hideLens : undefined}
          onPointerCancel={magnify ? hideLens : undefined}
          className={`pv__photo absolute inset-0 z-[2] h-full w-full object-contain ${magnify ? "cursor-zoom-in" : "transition-transform duration-500 group-hover:scale-[1.03]"}`}
        />
      ) : (
        <div role="img" aria-label={alt} className="relative z-[2] flex flex-col items-center justify-center gap-3 px-4 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full border border-brand/15 bg-white/75 text-brand shadow-[0_12px_32px_-18px_rgba(21,54,94,0.5)]">
            <Icon aria-hidden="true" className="h-9 w-9" strokeWidth={1.25} />
          </span>
          {code && <span className="font-mono text-[0.625rem] tracking-[0.14em] text-brand/80" dir="ltr">{code}</span>}
        </div>
      )}

      {magnify && src && !failed && (
        <span ref={lens} hidden aria-hidden="true" data-catalogue-lens=""
          className="pointer-events-none absolute left-0 top-0 z-20 rounded-full bg-white bg-no-repeat shadow-[inset_0_0_0_2px_white,inset_0_0_0_3px_#1e487e80,0_4px_16px_#10244755]" />
      )}
    </div>
  );
}
