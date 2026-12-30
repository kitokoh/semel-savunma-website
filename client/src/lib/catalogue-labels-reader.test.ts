import { describe, expect, it } from "vitest";
import { BitArray, Code128Reader, QRCodeReader, RGBLuminanceSource, HybridBinarizer, BinaryBitmap } from "@zxing/library";
import { labelCodesFit, labelSvg, outputLabel, type LabelData } from "./catalogue-labels";

// Reconstruct only the dark modules actually drawn in the SVG. The independent
// reader gets neither the source value nor the encoder's intermediate matrix.
function readQR(svg: string) {
  const qr = svg.match(/data-modules="(\d+)"[^>]*>.*?<path [^>]* d="([^"]+)"/)!;
  const side = Number(qr[1]) * 6;
  const pixels = new Uint8ClampedArray(side * side).fill(255);
  for (const [, col, row] of qr[2].matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let j = 0; j < 6; j++) {
      const n = (Number(row) * 6 + j) * side + Number(col) * 6;
      pixels.fill(0, n, n + 6);
    }
  }
  const src = new RGBLuminanceSource(pixels,side,side);
  return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(src))).getText();
}

function readBars(svg: string) {
  const bars = svg.match(/<g fill="#142447" transform="translate\(0,0\)">(.*?)<\/g>/)![1];
  const bits = new BitArray(5000);
  for (const [, pos, w] of bars.matchAll(/<rect x="(\d+)" y="0" width="(\d+)" height="40"/g)) {
    const x = (10 + Number(pos)) * 3;
    for (let i = x; i < x + 3 * Number(w); i++) bits.set(i);
  }
  return new Code128Reader().decodeRow(0, bits).getText();
}

const base: LabelData = { nsn: "9999-00-111-2222", code: "SEM-149-0001", title: "Deneme", template: "semel" };
describe("independent label readback", () => {
  it.each([[45,20], [70,30], [100,50]])("round-trips both symbols at %i × %i mm", (width, height) => {
    const item = {...base, sizeMm:{width,height}, optional:{barcode:base.code,qr:base.nsn,lot:"TEST"}};
    expect(labelCodesFit(item)).toBe(true);
    const svg = labelSvg(item,"/logo.png");
    expect(readQR(svg)).toBe(base.nsn);
    expect(readBars(svg)).toBe(base.code);
    const [,left,xScale] = svg.match(/translate\(([\d.]+),[\d.]+\) scale\(([\d.]+),1.4\)/)!;
    expect(Number(left) - 16).toBeGreaterThanOrEqual(10 * Number(xScale) - 0.001);
  });
  it("round-trips international text via QR", () => {
    const qr = "Lot-Ş-В";
    expect(readQR(labelSvg({...base, optional:{qr}}, "/logo.png"))).toBe(qr);
  });
  it.each([{barcode:"x".repeat(85)}, {barcode:"S-Ş-2"}, {qr:"x".repeat(300)}])(
    "rejects nonprintable symbols before download or printing", async optional => {
      const item = {...base, optional};
      expect(labelCodesFit(item)).toBe(false);
      await expect(outputLabel(item, false)).rejects.toThrow("LABEL_CODE_SIZE");
      await expect(outputLabel(item, true)).rejects.toThrow("LABEL_CODE_SIZE");
    });
});
