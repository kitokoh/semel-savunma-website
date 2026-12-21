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
/** Diamètre du hublot de la loupe, en pixels CSS. */
const LENS_SIZE = 220;
/** Grossissement de la loupe au survol. */
const LENS = 2.4;

/**
 * Visionneuse d'image en plein écran, façon « loupe produit ».
 *
 * Ce qu'elle apporte par rapport à un simple agrandissement :
 *   - **loupe au survol** (souris) : la zone sous le curseur est montrée
 *     agrandie ×2,4 dans un hublot rond, comme le zoom de la fiche produit de
 *     référence ; le moindre déplacement suit le pointeur ;
 *   - molette de la souris pour zoomer sous le curseur, ou boutons + / − ;
 *   - glisser pour déplacer l'image quand elle est zoomée ;
 *   - pincer à deux doigts sur écran tactile ;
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
  const [lens, setLens] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
  const dragging = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const stage = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const clamp = useCallback((value: number, limit: number) => Math.max(-limit, Math.min(limit, value)), []);

  /** Bornes de déplacement : la moitié du débordement de l'image zoomée. */
  const limits = useCallback((next = scale) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    const image = stage.current?.querySelector("img");
    if (!image) return { x: 0, y: 0 };
    return { x: Math.max(0, (image.clientWidth * next - box.width) / 2),
      y: Math.max(0, (image.clientHeight * next - box.height) / 2) };
  }, [scale]);

  const appliquer = useCallback(
    (nextScale: number, pointer?: { clientX: number; clientY: number }) => {
      const borne = Math.max(MIN, Math.min(MAX, Number(nextScale.toFixed(2))));
      setScale(borne);
      if (borne === 1) setOffset({ x: 0, y: 0 });
      else {
        const lim = limits(borne);
        const box = stage.current?.getBoundingClientRect();
        const x = pointer && box ? pointer.clientX - box.left - box.width / 2 : 0;
        const y = pointer && box ? pointer.clientY - box.top - box.height / 2 : 0;
        const ratio = borne / scale;
        setOffset((o) => ({ x: clamp(x + (o.x - x) * ratio, lim.x), y: clamp(y + (o.y - y) * ratio, lim.y) }));
      }
    }, [clamp, limits, scale],
  );

  // Échap ferme, + / − zooment, 0 remet à zéro : les mêmes gestes que dans une
  // visionneuse de photo classique.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopPropagation(); onClose(); }
      else if (event.key === "+" || event.key === "=") appliquer(scale + 0.5);
      else if (event.key === "-") appliquer(scale - 0.5);
      else if (event.key === "0") appliquer(1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [appliquer, onClose, scale]);

  // Le fond ne défile plus pendant l'examen, et le focus revient au bouton
  // d'ouverture à la fermeture (le parent le fait déjà, on ne le double pas).
  useEffect(() => {
    const previous = document.body.style.overflow;
    const opener = document.activeElement;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      appliquer(scale + (event.deltaY < 0 ? 0.25 : -0.25), event);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [appliquer, scale]);

  /**
   * La loupe ne vit que sur les appareils à souris : sur téléphone, le pincer
   * et le double-tap font déjà le travail. Elle ne s'affiche qu'en vue
   * entière (×1), quand l'image n'est pas déjà déplacée.
   */
  const showLens = lens && scale === 1;

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === "touch") setLens(false);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: scale };
      dragging.current = null;
      setLens(false);
      return;
    }
    if (scale === 1) return;
    dragging.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    // Pincer à deux doigts : l'écartement règle le facteur de zoom.
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0 && pinch.current.d > 0) {
        appliquer(pinch.current.s * (d / pinch.current.d));
      }
      return;
    }
    const start = dragging.current;
    if (!start) return;
    const lim = limits();
    setOffset({
      x: clamp(start.ox + (event.clientX - start.x), lim.x),
      y: clamp(start.oy + (event.clientY - start.y), lim.y),
    });
  };

  const onPointerUp = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    dragging.current = null;
  };

  const onLensMove = (event: React.MouseEvent) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    setLensPos({ x, y });
    if (!("ontouchstart" in window)) setLens(true);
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onMouseMove={onLensMove}
        onMouseLeave={() => setLens(false)}
        onDoubleClick={event => appliquer(scale > 1 ? 1 : 2, event)}
        style={{ cursor: scale > 1 ? "grab" : "zoom-in", touchAction: scale > 1 ? "none" : "manipulation" }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="product-lightbox__image max-h-full max-w-full select-none object-contain transition-transform duration-150 ease-out"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        />

        {/* Loupe : la même image, agrandie, calée sur le pointeur. Le masque
            rond et le filet clair la détachent du fond sombre. */}
        {showLens && (
          <div
            aria-hidden="true"
            className="product-lens pointer-events-none absolute z-10 overflow-hidden rounded-full border border-white/70 shadow-[0_10px_40px_rgba(0,0,0,0.55)]"
            style={{
              width: LENS_SIZE,
              height: LENS_SIZE,
              left: lensPos.x - LENS_SIZE / 2,
              top: lensPos.y - LENS_SIZE / 2,
              backgroundImage: `url("${src}")`,
              backgroundRepeat: "no-repeat",
              // La photo est dessinée en « cover » dans le hublot, puis
              // agrandie ×2,4 autour du point visé : le pointeur reste au
              // centre du hublot.
              backgroundSize: "cover",
              backgroundPosition: `${lensPos.x}px ${lensPos.y}px`,
              transform: `scale(${LENS})`,
              transformOrigin: "center",
            }}
          />
        )}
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
        <p className="hidden w-full text-center font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/70 [@media(min-height:520px)]:block">{labels.hint}</p>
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
