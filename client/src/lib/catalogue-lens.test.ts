import { expect, it } from "vitest";
import { lensAt } from "./catalogue-lens";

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
