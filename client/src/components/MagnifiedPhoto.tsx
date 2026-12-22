import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { lensAt, placeLens } from "@/lib/catalogue-lens";

type Props = Pick<ComponentPropsWithoutRef<"img">,
  "className" | "decoding" | "draggable" | "loading" | "onError" | "style"
> & { src: string; alt: string };

/** One floating glass for the hovered photo, even in a clipped gallery or a scrolled dialog. */
export function MagnifiedPhoto({ src, alt, className, style, onError, ...props }: Props) {
  const photo = useRef<HTMLImageElement>(null);
  const glass = useRef<HTMLSpanElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [active, setActive] = useState(false);

  function hide() {
    pointer.current = null;
    setActive(false);
  }

  function paint() {
    const img = photo.current, node = glass.current, mouse = pointer.current;
    if (!img || !node || !mouse) return;
    const box = img.getBoundingClientRect();
    const x = mouse.x - box.left, y = mouse.y - box.top;
    if (x < 0 || y < 0 || x > box.width || y > box.height) return hide();
    const p = lensAt(box.width, box.height, img.naturalWidth, img.naturalHeight, x, y);
    if (!p) { node.hidden = true; return; }
    const viewport = img.closest("[data-lens-stage]")?.getBoundingClientRect() ??
      { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const { x: left, y: top } = placeLens(p, box, viewport);
    node.style.width = node.style.height = p.size + "px";
    node.style.transform = `translate3d(${left}px,${top}px,0)`;
    node.style.backgroundSize = `${p.width}px ${p.height}px`;
    node.style.backgroundPosition = `${p.imageX}px ${p.imageY}px`;
    node.hidden = false;
  }

  function inspect(event: PointerEvent<HTMLImageElement>) {
    if (event.pointerType !== "mouse" || event.buttons !== 0 || !event.currentTarget.currentSrc) return hide();
    pointer.current = { x: event.clientX, y: event.clientY };
    if (active) paint();
    else setActive(true);
  }

  // Recompute under a stationary mouse when the wheel or keyboard changes the scale.
  useLayoutEffect(() => { if (active) paint(); }, [active, src, style?.transform]);
  useLayoutEffect(() => {
    if (!active) return;
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("blur", hide);
    };
  }, [active]);

  return <>
    <img {...props} ref={photo} src={src} alt={alt} style={style} data-magnifiable=""
      className={className} onLoad={paint} onError={e => { hide(); onError?.(e); }}
      onPointerEnter={inspect} onPointerMove={inspect} onPointerLeave={hide}
      onPointerDown={hide} onPointerCancel={hide} />
    {active && createPortal(
      <span ref={glass} aria-hidden="true" data-catalogue-lens=""
        className="product-lens pointer-events-none fixed left-0 top-0 z-[200] rounded-full bg-white bg-no-repeat shadow-[inset_0_0_0_2px_white,inset_0_0_0_3px_#1e487e80,0_4px_16px_#10244755]"
        style={{ backgroundImage: `url(${JSON.stringify(src)})` }} />,
      document.body,
    )}
  </>;
}
