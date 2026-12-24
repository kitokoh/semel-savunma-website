import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
    photoPending?: string;
  };
  className?: string;
};

/** Même loupe que les cartes. Le clic ou le clavier ouvre la visionneuse. */
export function ProductZoom({ src, alt, category, code, labels, className = "" }: Props) {
  const [zoom, setZoom] = useState(false);
  const frame = useRef<HTMLButtonElement>(null);

  useEffect(() => { setZoom(false); }, [src]);

  if (!src) {
    return <div className={className}>
      <div className="aspect-square overflow-hidden rounded-xl border border-hairline bg-paper-2">
        <ProductVisual alt={alt} category={category} code={code} photoPendingLabel={labels.photoPending} />
      </div>
    </div>;
  }

  function close() {
    setZoom(false);
    frame.current?.focus({ preventScroll: true });
  }

  return (
    <div className={className}>
      <button
        ref={frame}
        type="button"
        onClick={() => setZoom(true)}
        aria-label={labels.title}
        aria-haspopup="dialog"
        className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-xl border border-hairline bg-paper-2 text-start"
      >
        <ProductVisual key={src} src={src} alt={alt} category={category} code={code} photoPendingLabel={labels.photoPending} />
        <span className="product-zoom-cue pointer-events-none absolute bottom-3 start-3 z-10 inline-flex items-center gap-2 border border-ink/10 bg-white/95 px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-ink shadow-sm">
          {labels.zoomHint}
        </span>
      </button>
      {zoom && createPortal(
        <ImageLightbox src={src} alt={alt} labels={labels} onClose={close} />,
        document.body,
      )}
    </div>
  );
}
