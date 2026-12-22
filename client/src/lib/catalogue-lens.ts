// Coordinates are in CSS pixels after any zoom and pan, including object-contain margins.
export function lensAt(
  w: number, h: number, naturalWidth: number, naturalHeight: number, x: number, y: number,
) {
  if (Math.min(w, h, naturalWidth, naturalHeight) <= 0) return null;
  const scale = Math.min(w / naturalWidth, h / naturalHeight);
  const width = naturalWidth * scale, height = naturalHeight * scale;
  const left = (w - width) / 2, top = (h - height) / 2;
  const px = clamp(x - left, 0, width), py = clamp(y - top, 0, height);
  const thumbnail = Math.min(w, h) < 100;
  const size = thumbnail ? 112 : Math.min(168, Math.min(w, h) * 0.76);
  const zoom = 2.6;
  return {
    size, thumbnail,
    left: clamp(px + left - size / 2, 0, w - size),
    top: clamp(py + top - size / 2, 0, h - size),
    width: width * zoom, height: height * zoom,
    imageX: size / 2 - px * zoom, imageY: size / 2 - py * zoom,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

// Keep the lens inside the visible stage when zoomed. On small gallery buttons
// put it alongside the thumbnail so the selection and neighbouring buttons remain usable.
export function placeLens(p: NonNullable<ReturnType<typeof lensAt>>, image: Box, stage: Box) {
  const beside = image.right + 8 + p.size <= stage.right ? image.right + 8 : image.left - 8 - p.size;
  return {
    x: clamp(p.thumbnail ? beside : image.left + p.left, stage.left, stage.right - p.size),
    y: clamp(p.thumbnail ? (image.top + image.bottom - p.size) / 2 : image.top + p.top, stage.top, stage.bottom - p.size),
  };
}
