import { useState } from "react";
import { Box, Cog, Cpu, Droplet, SlidersHorizontal } from "lucide-react";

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
} as const;

/** Visuel produit éditorial : photo détourée si disponible, plan technique de marque sinon. */
export function ProductVisual({ src, alt, category, code, className = "" }: Props) {
  const [failed, setFailed] = useState(false);
  const Icon = ICONS[category as keyof typeof ICONS] ?? Box;

  return (
    <div className={`relative isolate flex h-full w-full items-center justify-center overflow-hidden bg-[linear-gradient(145deg,#f8fbff_0%,#edf4fb_54%,#e5eef8_100%)] ${className}`}>
      <div aria-hidden="true" className="absolute inset-0 opacity-[0.55] [background-image:linear-gradient(rgba(37,87,139,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(37,87,139,0.07)_1px,transparent_1px)] [background-size:24px_24px]" />
      <div aria-hidden="true" className="absolute -end-10 -top-14 h-48 w-48 rounded-full border border-brand/10 shadow-[0_0_0_22px_rgba(37,87,139,0.025),0_0_0_44px_rgba(37,87,139,0.02)]" />
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="relative z-[1] h-full w-full object-contain p-5 transition-transform duration-500 group-hover:scale-[1.04]"
        />
      ) : (
        <div role="img" aria-label={alt} className="relative z-[1] flex flex-col items-center justify-center gap-3 px-4 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full border border-brand/15 bg-white/75 text-brand shadow-[0_12px_32px_-18px_rgba(21,54,94,0.5)]">
            <Icon aria-hidden="true" className="h-9 w-9" strokeWidth={1.25} />
          </span>
          {code && <span className="font-mono text-[0.625rem] tracking-[0.14em] text-brand/80" dir="ltr">{code}</span>}
        </div>
      )}
      <span aria-hidden="true" className="absolute bottom-3 start-3 h-2 w-2 border-s border-b border-brand/35" />
      <span aria-hidden="true" className="absolute bottom-3 end-3 h-2 w-2 border-e border-b border-brand/35" />
    </div>
  );
}
