import { familyVisualKey, isFamilyVisual } from "../../../shared/catalogue-visuals";
import { useState } from "react";
import { MagnifiedPhoto } from "./MagnifiedPhoto";
import { Box, Cog, Code2, Cpu, Droplet, SlidersHorizontal } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  src?: string | null;
  alt: string;
  category: string;
  code?: string | null;
  className?: string;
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
export function ProductVisual({ src, alt, category, code, className = "" }: Props) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const fallback = familyVisualKey(category);
  if (isFamilyVisual(src)) src = null;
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
        <MagnifiedPhoto
          key={src}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="pv__photo absolute inset-0 z-[2] h-full w-full cursor-zoom-in object-contain"
        />
      ) : (
        <div role="img" aria-label={`${alt} — ${t("cat.photoPending")}`} className="relative z-[2] flex flex-col items-center justify-center gap-2 px-4 text-center">
          {fallback && !fallbackFailed ? (
            <img alt="" loading="lazy" className="h-28 w-28 rounded-xl object-contain" src={fallback} onError={() => setFallbackFailed(true)} />
          ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-full border border-brand/15 bg-white/75 text-brand shadow-[0_12px_32px_-18px_rgba(21,54,94,0.5)]">
            <Icon aria-hidden="true" className="h-9 w-9" strokeWidth={1.25} />
          </span>
          )}
          <span className="rounded-full border border-brand/15 bg-white/80 px-2.5 py-1 text-[0.625rem] font-medium text-brand/75 shadow-sm">
            {t("cat.photoPending")}
          </span>
          {code && <span className="font-mono text-[0.625rem] tracking-[0.14em] text-brand/80" dir="ltr">{code}</span>}
        </div>
      )}
    </div>
  );
}
