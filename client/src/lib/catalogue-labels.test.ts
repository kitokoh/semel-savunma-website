import { describe, expect, it } from "vitest";
import { code128Bars, labelSvg, layouts, printPage } from "./catalogue-labels";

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

describe("printPage", () => {
  const svg = labelSvg(base, "/logo.png");

  it("imprime une seule étiquette à la taille exacte du modèle, sans marge", () => {
    const page = printPage(svg, base, layouts.semel.width, layouts.semel.height);
    expect(page).toContain("@page{size:70mm 30mm;margin:0}");
    expect(page).toContain("print-color-adjust:exact");
    expect(page).toContain(svg);
    expect(page.match(/<svg/g)).toHaveLength(1);
  });

  it("donne un titre de document retrouvable dans la file d'impression", () => {
    expect(printPage(svg, base, 70, 30)).toContain("<title>SEMEL 2520-01-061-5766 · semel</title>");
    const compact = { ...base, nsn: "", code: "SEM-001", template: "compact" as const };
    expect(printPage(svg, compact, 45, 20)).toContain("<title>SEMEL SEM-001 · compact</title>");
    expect(printPage(svg, compact, 45, 20)).toContain("@page{size:45mm 20mm;margin:0}");
  });

  it("n'ajoute aucun en-tête ni pied de page au document imprimé", () => {
    const page = printPage(svg, base, 70, 30);
    expect(page).not.toContain("<header");
    expect(page).not.toContain("<footer");
    expect(page).not.toContain("SEMEL · 70");
  });
});
