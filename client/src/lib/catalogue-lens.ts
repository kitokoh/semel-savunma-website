// Coordinates relative to the rendered object-contain image, including margins.
// Clamp the lens at the frame edges, while keeping the inspected point inside it.
export function lensAt(w:number, h:number, naturalWidth:number, naturalHeight:number, x:number, y:number) {
  if (Math.min(w,h,naturalWidth,naturalHeight) <= 0) return null;
  const scale = Math.min(w / naturalWidth, h / naturalHeight);
  const width = naturalWidth * scale, height = naturalHeight * scale;
  const left = (w - width) / 2, top = (h - height) / 2;
  const clamp = (value:number,max:number) => Math.min(max,Math.max(0,value));
  const px = clamp(x - left,width), py = clamp(y - top,height);
  const size = Math.min(168, Math.min(w,h) * 0.76);
  const zoom = 2.6;
  return {
    size, left:clamp(px + left - size/2,w-size), top:clamp(py + top - size/2,h-size),
    width:width * zoom, height:height * zoom,
    imageX: size/2 - px * zoom, imageY: size/2 - py * zoom,
  };
}
