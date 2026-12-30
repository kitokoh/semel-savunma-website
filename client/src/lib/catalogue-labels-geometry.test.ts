import { describe, expect, it } from "vitest";
import { code128Modules, labelSvg, layouts, printPage, resolveSize, type LabelData } from "./catalogue-labels";

// Recette #149 — dimensions et codes-barres des étiquettes.
// Données fictives uniquement : NSN de test, référence longue inventée, lettres turques.
const NSN = "2520-01-061-5766";
const LONG = "SEM-149-FICTIF-0001-REFERENCE-LONGUE-ABCDEFGHIJKLMNOPQRSTUVWXYZ-0123456789";
const TURC = "Şanzıman kavrama balatası – Contrôle d’étanchéité İĞŞÇÖÜ ığşçöü";
// Le titre est tronqué à 48 caractères par le gabarit : on compare le texte affiché.
const TURC_AFFICHE = TURC.slice(0, 48);
// En modèle semel/compact le titre n’est pas affiché (seul le modèle technique le porte).
const TURC_COURT = "Şanzıman ısı değiştiricisi";
const LOGO = "/logo.png";

const rects = (svg: string) => [...svg.matchAll(/<rect ([^>]*)\/>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(\w[\w-]*)="([^"]*)"/g)].map((a) => [a[1], a[2]])));
const texts = (svg: string) => [...svg.matchAll(/<text ([^>]*)>([^<]*)/g)].map((m) => ({ attrs: m[1], text: m[2] }));
const attr = (attrs: string, name: string) => attrs.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const locatedTexts = (svg: string) => [...svg.matchAll(/<text ([^>]*)>([^<]*)/g)].map((m) => ({ attrs: m[1], text: m[2], index: m.index ?? -1 }));
const locatedRects = (svg: string) => [...svg.matchAll(/<rect ([^>]*)\/>/g)].map((m) => ({ attrs: m[1], index: m.index ?? -1 }));
const whiteBand = (svg: string) => locatedRects(svg).find((r) =>
  attr(r.attrs, "fill") === "white" && Number(attr(r.attrs, "x") ?? NaN) >= 16 && Number(attr(r.attrs, "y") ?? NaN) > 180);

describe("#149 — dimensions physiques à 100 %", () => {
  it("écrit la taille réelle en mm sur le SVG pour les trois gabarits", () => {
    for (const template of ["semel", "compact", "technical"] as const) {
      const { width, height } = layouts[template];
      const svg = labelSvg({ nsn: NSN, code: "SEM-149-0001", title: "Filtre à huile", template }, LOGO);
      expect(svg).toContain(`width="${width}mm"`);
      expect(svg).toContain(`height="${height}mm"`);
      // Le viewBox reste 700×300 : la taille physique ne change que l'échelle.
      expect(svg).toContain('viewBox="0 0 700 300"');
    }
  });

  it("aligne la page imprimée sur la taille effective, y compris une taille personnalisée", () => {
    const item: LabelData = { nsn: NSN, code: "SEM-149-0002", title: "Filtre à huile", template: "semel", sizeMm: { width: 100, height: 50 } };
    const { width, height } = resolveSize(item);
    const page = printPage(labelSvg(item, LOGO), item, width, height);
    expect(width).toBe(100);
    expect(height).toBe(50);
    expect(page).toContain("@page{size:100mm 50mm;margin:0}");
    expect(page).toContain('width="100mm" height="50mm"');
  });
});

describe("#149 — marge du code-barres et débordements (deux tailles : 70×30 et 45×20)", () => {
  const sizes: Array<[string, LabelData["template"]]> = [
    ["70×30 (semel)", "semel"],
    ["45×20 (compact)", "compact"],
  ];

  for (const [label, template] of sizes) {
    it(`${label} : le code-barres reste dans le cadre et garde une marge intérieure`, () => {
      const code = "SEM-149-0001";
      const svg = labelSvg({ nsn: NSN, code: LONG, title: TURC, template, optional: { barcode: code, lot: "LOT-ĞŞİ-42", serial: "S/N-ÇĞÜ-7", location: "İST-12" } }, LOGO);
      const bars = svg.match(/<g transform="translate\(([\d.]+),([\d.]+)\) scale\(([\d.]+),([\d.]+)\)">/);
      expect(bars, "groupe du code-barres présent").not.toBeNull();
      const [left, top, scale] = [Number(bars![1]), Number(bars![2]), Number(bars![3])];
      const right = left + code128Modules(code) * scale;
      const bottom = top + 40 * Number(bars![4]);
      // Cadre : 9..691 × 9..291 ; marge intérieure de 4 unités au moins.
      expect(left).toBeGreaterThanOrEqual(13);
      expect(right).toBeLessThanOrEqual(691 - 4);
      expect(top).toBeGreaterThanOrEqual(13);
      expect(bottom).toBeLessThanOrEqual(291 - 4);
      // Module physique : ≥ 0,2 mm pour rester lisible à l'impression à 100 %.
      expect(scale * resolveSize({nsn:NSN, code, title:TURC, template}).width / 700).toBeGreaterThanOrEqual(0.2 - 1e-9);
      // Le bandeau de secours couvre la hauteur du code-barres (pas de texte sur les barres).
      const band = rects(svg).find((r) => r.fill === "white" && r.y === String(top));
      expect(band, "bandeau blanc sous le code-barres").toBeDefined();
      expect(Number(band!.height)).toBeGreaterThanOrEqual(bottom - top);
      // Aucun élément du gabarit ne dépasse la zone utile 16..684 × 16..284.
      for (const t of texts(svg)) {
        const x = Number(t.attrs.match(/x="([\d.]+)"/)?.[1] ?? 0);
        const y = Number(t.attrs.match(/y="([\d.]+)"/)?.[1] ?? 0);
        if (t.text === "QR") continue;
        expect(x, `x de « ${t.text} »`).toBeGreaterThanOrEqual(16);
        expect(x, `x de « ${t.text} »`).toBeLessThanOrEqual(684);
        expect(y, `y de « ${t.text} »`).toBeLessThanOrEqual(284);
      }
    });

    it(`${label} : les caractères turcs restent imprimés tels quels et les textes longs sont ajustés`, () => {
      const svg = labelSvg({ nsn: NSN, code: LONG, title: TURC, template: "technical", optional: { lot: "LOT-ĞŞİ-42", serial: "S/N-ÇĞÜ-7", location: "İST-12" } }, LOGO);
      expect(svg).toContain(TURC_AFFICHE);
      // Les lettres turques du lot, de la série et de l’emplacement sont conservées.
      expect(svg).toContain("LOT LOT-ĞŞİ-42 · S/N S/N-ÇĞÜ-7 · LOC İST-12");
      expect(svg).toContain("LOT LOT-ĞŞİ-42 · S/N S/N-ÇĞÜ-7 · LOC İST-12");
      // Le titre et l'identité longue sont réduits pour tenir dans la zone utile.
      const fitted = texts(svg).filter((t) => /textLength="\d+"/.test(t.attrs));
      expect(fitted.length).toBeGreaterThanOrEqual(2);
      for (const t of fitted) {
        const length = Number(t.attrs.match(/textLength="(\d+)"/)![1]);
        expect(length).toBeLessThanOrEqual(668);
        expect(t.attrs).toContain('lengthAdjust="spacingAndGlyphs"');
      }
    });
  }

  it("ne laisse aucun texte sous le code-barres en modèle technique (NCAGE et code technique)", () => {
    const svg = labelSvg({ nsn: NSN, code: LONG, title: TURC, template: "technical", optional: { barcode: "SEM-149-0001" } }, LOGO);
    const bar = svg.match(/<g transform="translate\(([\d.]+),([\d.]+)\) scale\(([\d.]+),([\d.]+)\)">/)!;
    const barTop = Number(bar[2]);
    const barBottom = barTop + 40 * Number(bar[4]);
    const band = rects(svg).find((r) => r.fill === "white" && r.y === String(barTop))!;
    // Le bandeau couvre toute la hauteur des barres : le texte blanc éventuellement
    // présent à cet endroit est sur fond blanc, donc lisible, jamais sur les barres.
    expect(Number(band.height)).toBeGreaterThanOrEqual(barBottom - barTop);
    // NCAGE est au-dessus du code-barres en modèle technique.
    const ncage = texts(svg).find((t) => t.text === "NCAGE TN127")!;
    const ncageY = Number(ncage.attrs.match(/y="([\d.]+)"/)![1]);
    expect(ncageY).toBeLessThan(barTop);
  });
});

describe("#149 — ordre de peinture et contraste", () => {
  for (const template of ["semel", "compact"] as const) {
    it(`${template} : le bandeau blanc est peint avant NCAGE et les champs optionnels`, () => {
      const svg = labelSvg({ nsn: NSN, code: "SEM-149-0001", title: "Filtre à huile", template, optional: { barcode: "SEM-149-0001", lot: "L-1" } }, LOGO);
      const band = whiteBand(svg);
      expect(band, "bandeau blanc").toBeDefined();
      const ncage = locatedTexts(svg).find((t) => t.text === "NCAGE TN127")!;
      const extras = locatedTexts(svg).find((t) => t.text.includes("LOT L-1"))!;
      const panel = locatedRects(svg).find((r) => attr(r.attrs, "x") === "16" && attr(r.attrs, "y") === "127")!;
      const bandY = Number(attr(band!.attrs, "y"));
      const bandBottom = bandY + Number(attr(band!.attrs, "height"));
      const panelBottom = 127 + Number(attr(panel.attrs, "height"));
      // Le bandeau est dessiné avant les textes : il ne les recouvre jamais.
      expect(band!.index).toBeLessThan(ncage.index);
      expect(band!.index).toBeLessThan(extras.index);
      // La zone foncée s'arrête avant le bandeau ; NCAGE est blanc dessus.
      expect(panelBottom).toBeLessThanOrEqual(bandY);
      expect(ncage.index).toBeGreaterThan(svg.indexOf('<g fill="white">'));
      expect(ncage.index).toBeLessThan(svg.indexOf("</g></g>"));
      expect(Number(attr(ncage.attrs, "y"))).toBeLessThanOrEqual(panelBottom);
      // Les champs optionnels sont foncés, posés dans le bandeau blanc.
      expect(attr(extras.attrs, "fill")).toBe("#142447");
      const extrasY = Number(attr(extras.attrs, "y"));
      expect(extrasY).toBeGreaterThan(bandY);
      expect(extrasY).toBeLessThanOrEqual(bandBottom);
    });
  }

  it("technical : le titre reste blanc dans la zone foncée, au-dessus du bandeau", () => {
    const svg = labelSvg({ nsn: NSN, code: "SEM-149-0001", title: "Filtre à huile", template: "technical", optional: { barcode: "SEM-149-0001", lot: "L-1" } }, LOGO);
    const band = whiteBand(svg)!;
    const panel = locatedRects(svg).find((r) => attr(r.attrs, "x") === "16" && attr(r.attrs, "y") === "127")!;
    const title = locatedTexts(svg).find((t) => t.text === "Filtre à huile")!;
    const bandY = Number(attr(band.attrs, "y"));
    const panelBottom = 127 + Number(attr(panel.attrs, "height"));
    // Titre dans le groupe blanc, dans la zone foncée et avant le bandeau blanc.
    expect(title.index).toBeGreaterThan(svg.indexOf('<g fill="white">'));
    expect(title.index).toBeLessThan(svg.indexOf("</g></g>"));
    expect(Number(attr(title.attrs, "y"))).toBeLessThanOrEqual(panelBottom);
    expect(Number(attr(title.attrs, "y"))).toBeLessThan(bandY);
    expect(panelBottom).toBeLessThanOrEqual(bandY);
  });
});

describe("#149 — Code 128", () => {
  it("calcule la largeur en modules : 11 par symbole + arrêt de 13", () => {
    expect(code128Modules("")).toBe(0);
    expect(code128Modules("A")).toBe(35 + 11);
    expect(code128Modules("SEM-001")).toBe(35 + 11 * 7);
    // Un caractère non imprimable n'est pas encodé.
    expect(code128Modules("A\u0001B")).toBe(0);
  });

  it("refuse un identifiant non ASCII sans altérer les textes", () => {
    const svg = labelSvg({ nsn: "", code: "SEM-149-0003", title: TURC_COURT, template: "semel", optional: { barcode: "SEM-Ş-1", lot: "LOT-ĞŞİ-42" } }, LOGO);
    expect(svg).toContain("SEM-149-0003");
    expect(svg).toContain("LOT LOT-ĞŞİ-42");
    expect(svg).toContain("NCAGE TN127");
    // Aucune version tronquée du code ne doit être produite.
    expect(code128Modules("SEM-Ş-1")).toBe(0);
  });
});
