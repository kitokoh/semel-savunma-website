import { describe, expect, it } from "vitest";
import { code128Bars, labelSvg, layouts } from "./catalogue-labels";

const base = { nsn: "2520-01-061-5766", code: "SEM-001", title: "Filtre à huile", template: "semel" as const };

describe("labelSvg", () => {
  it("utilise les dimensions du modèle et le NSN vérifié", () => {
    const svg = labelSvg(base, "/logo.png");
    expect(svg).toContain(`width="${layouts.semel.width}mm"`);
    expect(svg).toContain(`height="${layouts.semel.height}mm"`);
    expect(svg).toContain("NSN 2520-01-061-5766");
  });

  it("refuse un NSN mal formé", () => {
    expect(() => labelSvg({ ...base, nsn: "123" }, "/logo.png")).toThrow("NSN");
  });

  it("n'affiche aucun champ optionnel s'ils sont absents", () => {
    const svg = labelSvg(base, "/logo.png");
    expect(svg).not.toContain("LOT ");
    expect(svg).not.toContain("S/N ");
    expect(svg).not.toContain("LOC ");
    expect(svg).not.toContain("<rect x=\"0\" y=\"0\" width=\"2\"");
  });

  it("affiche lot, série, emplacement, code-barres et QR seulement s'ils sont fournis", () => {
    const svg = labelSvg({ ...base, optional: { lot: "L-42", serial: "SN-7", location: "A-12", barcode: "SEM-001", qr: "SEM-001" } }, "/logo.png");
    expect(svg).toContain("LOT L-42");
    expect(svg).toContain("S/N SN-7");
    expect(svg).toContain("LOC A-12");
    expect(svg).toContain("QR");
    expect(svg).toContain("<rect x=\"0\" y=\"0\" width=\"2\"");
  });

  it("applique une marge bornée", () => {
    const svg = labelSvg({ ...base, marginMm: 100 }, "/logo.png");
    expect(svg).toContain('x="31.5"');
  });

  it("échappe les caractères spéciaux", () => {
    const svg = labelSvg({ ...base, template: "technical", title: "A & B <x>" }, "/logo.png");
    expect(svg).toContain("A &amp; B &lt;x&gt;");
  });
});

describe("code128Bars", () => {
  it("produit des barres pour un code ASCII", () => {
    expect(code128Bars("SEM-001")).toContain("<rect");
  });
  it("retourne vide pour un code vide", () => {
    expect(code128Bars("")).toBe("");
  });
});
