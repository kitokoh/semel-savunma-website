import { useCallback, useEffect, useRef, useState } from "react";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ProductVisual } from "@/components/ProductVisual";

type Props = {
  /** URL de la photo affichée (la principale de la fiche). */
  src: string | null;
  /** Nom du produit, repris comme texte alternatif et comme titre du zoom. */
  alt: string;
  category: string;
  code?: string | null;
  /** Libellés déjà traduits par l'appelant. */
  labels: {
    title: string;
    close: string;
    zoomIn: string;
    zoomOut: string;
    reset: string;
    hint: string;
    /** « Cliquez pour agrandir » */
    zoomHint: string;
  };
  className?: string;
};

/** Grossissement de la loupe au survol. */
const LENS = 2.2;

/**
 * Visuel de fiche produit avec **zoom au survol**, comme la boutique de
 * référence (WooCommerce « product gallery zoom ») : la souris entre dans
 * l'image, la zone survolée est agrandie dans le cadre, et suit le pointeur.
 * Un clic ouvre la visionneuse plein écran (molette, pincer, glisser) pour
 * examiner la photo au calme.
 *
 * Le geste tactile n'utilise pas la loupe (pas de survol) : un tap ouvre la
 * visionneuse, où le pincer et le double-tap remplacent la souris.
 */
export function ProductZoom({ src, alt, category, code, labels, className = "" }: Props) {
  const [zoom, setZoom] = useState(false);
  const [hover, setHover] = useState(false);
  const [point, setPoint] = useState({ x: 0.5, y: 0.5 });
  const frame = useRef<HTMLButtonElement>(null);

  // Une nouvelle photo (vignette) repart de la vue entière.
  useEffect(() => {
    setZoom(false);
    setHover(false);
  }, [src]);

  const onMove = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return;
    const x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
    const y = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
    setPoint({ x, y });
    if (!("ontouchstart" in window)) setHover(true);
  }, []);

  const open = useCallback(() => {
    setHover(false);
    setZoom(true);
  }, []);

  const close = useCallback(() => {
    setZoom(false);
    frame.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={className}>
      <div className="relative">
        <button
          ref={frame}
          type="button"
          onClick={open}
          onMouseEnter={() => { if (!("ontouchstart" in window)) setHover(true); }}
          onMouseLeave={() => setHover(false)}
          onMouseMove={onMove}
          aria-label={labels.title}
          className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-xl border border-hairline bg-paper-2 text-start"
        >
          {src ? (
            <>
              <ProductVisual
                key={src}
                src={src}
                alt={alt}
                category={category}
                code={code}
                className={hover ? "opacity-0" : ""}
              />
              {/* La loupe : la photo entière dessinée à la taille du cadre × 2,2,
                  puis calée pour que le point visé soit sous le pointeur. */}
              {hover && (
                <span
                  aria-hidden="true"
                  className="product-lens pointer-events-none absolute inset-0 block"
                  style={{
                    backgroundImage: `url("${src}")`,
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${LENS * 100}% ${LENS * 100}%`,
                    backgroundPosition: `${(50 - point.x * 100) * LENS + 50}% ${(50 - point.y * 100) * LENS + 50}%`,
                  }}
                />
              )}
              <span className="product-zoom-cue pointer-events-none absolute bottom-3 start-3 z-10 inline-flex items-center gap-2 border border-ink/10 bg-white/95 px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-ink shadow-sm">
                {labels.zoomHint}
              </span>
            </>
          ) : (
            <ProductVisual alt={alt} category={category} code={code} />
          )}
        </button>
      </div>

      {zoom && src && (
        <ImageLightbox
          src={src}
          alt={alt}
          labels={{
            title: labels.title,
            close: labels.close,
            zoomIn: labels.zoomIn,
            zoomOut: labels.zoomOut,
            reset: labels.reset,
            hint: labels.hint,
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
