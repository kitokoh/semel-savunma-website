import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minus, Plus, RotateCcw, X } from "lucide-react";

type Props = {
  /** URL de l'image à examiner. */
  src: string;
  alt: string;
  /** Libellés déjà traduits par l'appelant. */
  labels: {
    title: string;
    close: string;
    zoomIn: string;
    zoomOut: string;
    reset: string;
    hint: string;
  };
  onClose: () => void;
};

const MIN = 1;
const MAX = 5;

/**
 * Visionneuse d'image en plein écran, façon « loupe produit ».
 *
 * Ce qu'elle apporte par rapport à un simple agrandissement :
 *   - molette de la souris pour zoomer sous le curseur, ou boutons + / − ;
 *   - glisser pour déplacer l'image quand elle est zoomée ;
 *   - double-clic pour alterner entre vue entière et zoom ×2 ;
 *   - touches + / − / 0 / Échap au clavier ;
 *   - bornes de déplacement calculées pour ne jamais perdre l'image.
 *
 * L'image reste celle du catalogue (format carré commun) : le cadre et le
 * filigrane font partie de la photo, ils restent nets en zoomant.
 */
export function ImageLightbox({ src, alt, labels, onClose }: Props) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragging = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const clamp = useCallback((value: number, limit: number) => Math.max(-limit, Math.min(limit, value)), []);

  /** Bornes de déplacement : la moitié du débordement de l'image zoomée. */
  const limits = useCallback(() => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    const extrait = (scale - 1) / 2;
    return { x: (box.width * extrait) / scale, y: (box.height * extrait) / scale };
  }, [scale]);

  const appliquer = useCallback(
    (nextScale: number) => {
      const borne = Math.max(MIN, Math.min(MAX, Number(nextScale.toFixed(2))));
      setScale(borne);
      if (borne === 1) setOffset({ x: 0, y: 0 });
      else {
        const lim = limits();
        setOffset((o) => ({ x: clamp(o.x, lim.x), y: clamp(o.y, lim.y) }));
      }
    },
    [clamp, limits],
  );

  // Échap ferme, + / − zooment, 0 remet à zéro : les mêmes gestes que dans une
  // visionneuse de photo classique.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "+" || event.key === "=") appliquer(scale + 0.5);
      else if (event.key === "-") appliquer(scale - 0.5);
      else if (event.key === "0") appliquer(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [appliquer, onClose, scale]);

  // Le fond ne défile plus pendant l'examen, et le focus revient au bouton
  // d'ouverture à la fermeture (le parent le fait déjà, on ne le double pas).
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const onWheel = (event: React.WheelEvent) => {
    event.preventDefault();
    appliquer(scale + (event.deltaY < 0 ? 0.25 : -0.25));
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (scale === 1) return;
    dragging.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const start = dragging.current;
    if (!start) return;
    const lim = limits();
    setOffset({
      x: clamp(start.ox + (event.clientX - start.x), lim.x),
      y: clamp(start.oy + (event.clientY - start.y), lim.y),
    });
  };

  const onPointerUp = () => {
    dragging.current = null;
  };

  return (
    <div
      className="product-lightbox fixed inset-0 z-[100] flex flex-col bg-ink/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 text-paper"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="min-w-0 truncate font-mono text-xs text-paper/75" dir="auto">{alt}</p>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label={labels.close}
          className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/20 text-paper transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      <div
        ref={stage}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
        onClick={(event) => event.stopPropagation()}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => appliquer(scale > 1 ? 1 : 2)}
        style={{ cursor: scale > 1 ? "grab" : "zoom-in" }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="product-lightbox__image max-h-full max-w-full select-none object-contain transition-transform duration-150 ease-out"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        />
      </div>

      <div
        className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 px-4 py-3 text-paper"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" onClick={() => appliquer(scale - 0.5)} disabled={scale <= MIN} aria-label={labels.zoomOut} className="flex h-10 w-10 items-center justify-center border border-white/20 transition-colors hover:bg-white/10 disabled:opacity-40">
          <Minus aria-hidden="true" className="h-5 w-5" />
        </button>
        <span className="min-w-14 text-center font-mono text-xs text-paper/75" aria-live="polite">
          {Math.round(scale * 100)} %
        </span>
        <button type="button" onClick={() => appliquer(scale + 0.5)} disabled={scale >= MAX} aria-label={labels.zoomIn} className="flex h-10 w-10 items-center justify-center border border-white/20 transition-colors hover:bg-white/10 disabled:opacity-40">
          <Plus aria-hidden="true" className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => appliquer(1)} disabled={scale === 1} aria-label={labels.reset} className="flex h-10 w-10 items-center justify-center border border-white/20 transition-colors hover:bg-white/10 disabled:opacity-40">
          <RotateCcw aria-hidden="true" className="h-5 w-5" />
        </button>
        <p className="w-full text-center font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/45">{labels.hint}</p>
      </div>
    </div>
  );
}

/** Petit bouton réutilisable pour ouvrir la visionneuse sur une vignette. */
export function ZoomButton({ label, onClick, className = "" }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex h-9 w-9 items-center justify-center border border-hairline bg-white/95 text-ink shadow-sm transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-brand ${className}`}
    >
      <Maximize2 aria-hidden="true" className="h-4 w-4" />
    </button>
  );
}
