import { expect, it } from "vitest";
import { lensAt, placeLens } from "./catalogue-lens";

it("keeps the lens on the actual pixel of a portrait photo inside a wide card", () => {
  const p=lensAt(320,200,600,800,122.5,150)!;
  expect(p.width/p.height).toBeCloseTo(0.75);
  expect((p.size/2-p.imageX)/p.width).toBeCloseTo(0.25);
  expect((p.size/2-p.imageY)/p.height).toBeCloseTo(0.75);
});

it("keeps edges in reach without showing a magnified empty gutter", () => {
  const a=lensAt(320,200,200,200,0,0)!;
  const b=lensAt(320,200,200,200,320,200)!;
  expect(a.imageX).toBe(a.size/2);
  expect(b.imageX+b.width).toBeCloseTo(b.size/2);
  expect(a.left).toBeGreaterThanOrEqual(0);
  expect(b.top+b.size).toBeLessThanOrEqual(200);
  expect(b.left+b.size).toBeLessThanOrEqual(320);
  expect(lensAt(320,200,0,0,50,50)).toBeNull();
});

it("samples the same detail after zoom and pan while staying inside the visible stage", () => {
  const image = { left: -140, top: -110, right: 1060, bottom: 690 };
  const stage = { left: 0, top: 60, right: 800, bottom: 620 };
  const p = lensAt(1200, 800, 1800, 1200, 910, 720)!;
  const at = placeLens(p, image, stage);
  expect(at.x + p.size).toBe(stage.right);
  expect(at.y + p.size).toBe(stage.bottom);
  expect((p.size / 2 - p.imageX) / p.width).toBeCloseTo(910 / 1200);
  expect((p.size / 2 - p.imageY) / p.height).toBeCloseTo(720 / 800);
});

it("puts the glass alongside a tiny thumbnail even at the right edge", () => {
  const p = lensAt(54, 54, 800, 600, 31, 23)!;
  const image = { left: 738, top: 2, right: 792, bottom: 56 };
  const pos = placeLens(p, image, { left: 0, top: 0, right: 800, bottom: 600 });
  expect(p.size).toBeGreaterThan(54);
  expect(pos.x + p.size).toBeLessThan(image.left);
  expect(pos.y).toBe(0);
});
