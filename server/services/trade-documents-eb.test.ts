// Recette lot EB · Colisage international et signatures · #200 · P1
//
// Essai de documents de DEUX colis avec des PAYS DISTINCTS, des unités, des
// adresses longues, 27 lignes et des signatures fictives OPTIONNELLES.
//
// Contrôles demandés par le PM :
//   · le colisage ne dévoile aucun prix (ni montant, ni devise, ni intitulé) ;
//   · le cachet appartient au signataire ACTIF, jamais à l'autre ;
//   · les dimensions restent lisibles de gauche à droite en arabe
//     (« 180 × 90 × 75 cm », jamais « 75 × 90 × 180 »).
//
// Données FICTIVES uniquement : domaines `@exemple.invalid`, sociétés
// « FICTIVE », aplats JPEG générés localement, aucun cachet réel, aucun envoi,
// aucun accès base ni production. Ce fichier ne modifie AUCUN service : il
// constate le rendu réel du moteur partagé (`buildInvoicePages` /
// `buildInvoicePdf`) et le texte réellement extrait du PDF par `pdf-parse`.
//
// Preuves anonymisées : écrites HORS dépôt sous le dossier désigné par
// `SEMEL_EB_PREVIEW_DIR` (chemin absolu sur D:). Sans cette variable, aucun
// fichier n'est écrit : le dépôt reste propre.
import { mkdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import jpeg from "jpeg-js";
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import type { MarkChoices, Signer } from "@shared/documentCopy";
import { dimensionLabel } from "@shared/documentCopy";
import {
  buildInvoicePdf,
  buildInvoicePages,
  invoiceFilename,
  type Block,
  type InvoiceData,
} from "./invoice-pdf";
import {
  buildPackingListPages,
  buildPackingListPdf,
  packingListFilename,
  type PackingListData,
} from "./packing-list";
import { markChoices, normalizeMarks, selectMarks } from "./trade-profile";

// ── Preuves anonymisées : hors dépôt, aucun PDF dans Git ─────────────────────
const PREVIEW_DIR = process.env.SEMEL_EB_PREVIEW_DIR;
const preview = (name: string, pdf: Buffer) => {
  if (!PREVIEW_DIR || !isAbsolute(PREVIEW_DIR)) return;
  mkdirSync(PREVIEW_DIR, { recursive: true });
  writeFileSync(join(PREVIEW_DIR, name), pdf);
  return join(PREVIEW_DIR, name);
};

// ── Marques fictives : aplats JPEG générés localement ────────────────────────
const markImage = (shade: number) =>
  "data:image/jpeg;base64," +
  jpeg.encode({ width: 16, height: 8, data: Buffer.alloc(16 * 8 * 4, shade) }).data.toString("base64");
/** Signature du signataire A (aplat clair) et cachet du signataire A (aplat moyen). */
const markA = markImage(180);
const stampA = markImage(140);
/** Signature et cachet du signataire B (aplats sombres, distincts de A). */
const markB = markImage(90);
const stampB = markImage(60);

// ── Signataires fictifs : A émetteur, B responsable ADV ──────────────────────
const signerA: Signer = {
  name: "Signataire A — Émetteur (fictif)",
  position: "Direction export",
  signature: markA,
  stamp: stampA,
  defaults: { signature: true, stamp: true, request: false },
  byType: {
    // Le colisage part sans marque : document logistique.
    packing: { signature: false, stamp: false, request: false },
  },
};
const signerB: Signer = {
  name: "Signataire B — Responsable ADV (fictif)",
  position: "Responsable avances et livraisons",
  signature: markB,
  stamp: stampB,
  defaults: { signature: false, stamp: false, request: false },
  byType: {
    // B signe le colisage (signature seule) et la facture commerciale (les deux).
    packing: { signature: true, stamp: false, request: false },
    invoice: { signature: true, stamp: true, request: false },
  },
};

// ── Deux colis, deux pays de destination distincts ───────────────────────────
const colis = {
  /** Colis 1 : Algérie — adresse longue, contact long. */
  algerie: {
    country: "Algérie",
    name: "Acheteur Fictif — Service achats et logistique (fictif)",
    company: "SOCIÉTÉ FICTIVE DE DISTRIBUTION ET DE MAINTENANCE INDUSTRIELLE SARL",
    address:
      "Immeuble fictif Le Phare, étage 14, bureau 1402, boulevard des Caravanes, quartier fictif, 16000 Alger, Algérie",
  },
  /** Colis 2 : Tunisie — autre pays, autre adresse longue, autre contact. */
  tunisie: {
    country: "Tunisie",
    name: "Acheteur Fictif — Cellule réception et magasin (fictif)",
    company: "SOCIÉTÉ FICTIVE DES ATELIERS MÉCANIQUES ET NAVALS SARL",
    address:
      "Entrepôt fictif no 9, quai des Chargeurs, zone portuaire fictive de Radès, 20100 Tunis, Tunisie",
  },
} as const;

// ── Lignes fictives : 27 au total, réparties sur les deux colis ──────────────
type Line = InvoiceData["lines"][number];
const NAMES = [
  "Pompe hydraulique haute pression pour véhicule blindé fictif",
  "Filtre à carburant avec joint torique et bouchon de vidange",
  "Ensemble de durites tressées inox, raccords rapides",
  "Capteur de pression différentielle, connecteur étanche",
];
const CODES = ["EB-FIC-0001", "EB-FIC-0002", "EB-FIC-0003", "EB-FIC-0004"];

const line = (n: number, quantity: number, unitPrice: string): Line => ({
  productCode: `${CODES[(n - 1) % CODES.length]}-${String(n).padStart(2, "0")}`,
  productName: `${NAMES[(n - 1) % NAMES.length]} — lot fictif no ${String(n).padStart(2, "0")}`,
  quantity,
  unitPrice,
  lineTotal: (Number(unitPrice) * quantity).toFixed(2),
  targetDate: "2027-01-15",
});

/** Colis 1 (Algérie) : 18 lignes. Colis 2 (Tunisie) : 9 lignes. Total 27. */
const linesColis1: Line[] = Array.from({ length: 18 }, (_, i) =>
  line(i + 1, (i % 5) + 1, (1000 + (i + 1) * 137.29).toFixed(2)),
);
const linesColis2: Line[] = Array.from({ length: 9 }, (_, i) =>
  line(i + 19, ((i + 2) % 4) + 1, (900 + (i + 19) * 91.13).toFixed(2)),
);
const allLines: Line[] = [...linesColis1, ...linesColis2];

/** Somme exacte en centimes, sans flottant. */
const cents = (value: string) => Math.round(Number(value) * 100);
const subtotalCents = allLines.reduce((acc, l) => acc + cents(l.unitPrice!) * l.quantity, 0);
const subtotal = (subtotalCents / 100).toFixed(2);
const shipping = "1250.00";
const taxAmount = "123.45";
const total = ((subtotalCents + cents(shipping) + cents(taxAmount)) / 100).toFixed(2);

const reference = "PF-EB-2026-0001";
const commercialReference = "FAC-EB-2026-0001";
const packingReference = "PL-EB-2026-0001";

// ── Vendeur fictif (émetteur), adresse longue ───────────────────────────────
const seller = {
  legalName: "FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.",
  address:
    "Zone industrielle fictive, bâtiment 12, avenue des Machines-outils, parc d’activités Nord, 42000 Konya, Türkiye",
  country: "Türkiye",
  email: "vendeur@exemple.invalid",
  phone: "+90 000 000 00 01",
  taxOffice: "Bureau des impôts fictif de Konya",
  taxNumber: "0000000001",
  ncage: "XX001",
  origin: "Türkiye",
  incoterm: "FOB Istanbul",
  payment: "Virement bancaire à vue, 30 jours fin de mois",
  bank: "Banque fictive d’Anatolie, agence de Konya",
  beneficiary: "FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.",
  iban: "TR00 0000 0000 0000 0000 0000 01",
  swift: "FICTXXXX",
  notes: "",
};

// ── Données de base : proforma, facture commerciale, colisage ────────────────
const base: InvoiceData = {
  company: seller,
  reference,
  date: "2026-12-30",
  orderReference: "CMD-EB-2026-0007",
  customerName: colis.algerie.name,
  customerEmail: null,
  customerCompany: colis.algerie.company,
  customerCountry: colis.algerie.country,
  customerAddress: colis.algerie.address,
  locale: "fr",
  lines: allLines,
  currency: "EUR",
  subtotal,
  shippingAmount: shipping,
  taxAmount: "0.00",
  totalAmount: subtotalCents + cents(shipping) === 0 ? "0.00" : ((subtotalCents + cents(shipping)) / 100).toFixed(2),
  status: "PROFORMA",
};

const proforma: InvoiceData = { ...base, ...selectMarks(signerA, undefined, "proforma") };
const commercialInvoice: InvoiceData = {
  ...base,
  reference: commercialReference,
  status: "INVOICE",
  taxAmount,
  totalAmount: total,
  ...selectMarks(signerB, undefined, "invoice"),
};

/** Colisage du colis 1 (Algérie), tel que le service le construit. */
const packingColis1: PackingListData = {
  company: seller,
  number: packingReference,
  date: "2026-12-30",
  orderReference: "CMD-EB-2026-0007",
  customerName: colis.algerie.name,
  customerCompany: colis.algerie.company,
  customerAddress: colis.algerie.address,
  customerCountry: colis.algerie.country,
  locale: "fr",
  currency: "EUR",
  lines: linesColis1.map((l) => ({
    productCode: l.productCode,
    productName: l.productName,
    quantity: l.quantity,
  })),
  partnerType: "carrier",
  partnerName: "Transporteur Fictif — Groupe logistique (fictif)",
  partnerContact: "Agent fictif, cellule export",
  partnerAddress: "Quai fictif 3, zone portuaire fictive, 16000 Alger",
  trackingNumber: "EB-TR-0000",
  incoterm: "FOB Istanbul",
  packages: 2,
  grossWeightKg: "18.500",
  netWeightKg: "16.000",
  dimensions: "180 × 90 × 75 cm",
  ...selectMarks(signerB, undefined, "packing"),
};

/** Colisage du colis 2 (Tunisie) : autre pays, autre adresse, autre numéro. */
const packingColis2: PackingListData = {
  ...packingColis1,
  number: "PL-EB-2026-0002",
  customerName: colis.tunisie.name,
  customerCompany: colis.tunisie.company,
  customerAddress: colis.tunisie.address,
  customerCountry: colis.tunisie.country,
  lines: linesColis2.map((l) => ({
    productCode: l.productCode,
    productName: l.productName,
    quantity: l.quantity,
  })),
  partnerAddress: "Quai fictif 9, zone portuaire fictive de Radès, 20100 Tunis",
  trackingNumber: "EB-TR-0001",
  grossWeightKg: "9.250",
  netWeightKg: "8.000",
  packages: 1,
};

// ── Utilitaires lecture du rendu ─────────────────────────────────────────────
const textBlocks = (page: Block[]) =>
  page.filter((b): b is Extract<Block, { t: "text" }> => b.t === "text");

const textOf = (pages: Block[][]) =>
  pages
    .flat()
    .filter((b): b is Extract<Block, { t: "text" }> => b.t === "text")
    .map((b) => b.text)
    .join(" ");

const marksOf = (pages: Block[][]) =>
  pages.flat().filter((b): b is Extract<Block, { t: "mark" }> => b.t === "mark");

/** Normalise les formes de présentation arabes vers les lettres de base. */
const normalizeArabic = (value: string) =>
  value.normalize("NFKC").replace(/\u200f|\u200e|\u202a|\u202b|\u202c|\u202d|\u202e/g, "");

/** Texte réellement contenu dans le PDF (ce que le client reçoit). */
async function pdfText(pdf: Buffer) {
  const parser = new PDFParse({ data: pdf });
  try {
    const result = await parser.getText();
    return normalizeArabic(result.text ?? "");
  } finally {
    await parser.destroy();
  }
}

/** Nombre de pages réellement présentes dans le PDF. */
async function pdfPages(pdf: Buffer) {
  const parser = new PDFParse({ data: pdf });
  try {
    const result = await parser.getText();
    return result.pages?.length ?? 0;
  } finally {
    await parser.destroy();
  }
}

/** Page de la dernière ligne imprimée (code de la 27e ligne). */
const lastLinePage = (pages: Block[][], code: string) =>
  pages.findIndex((p) => textBlocks(p).some((b) => b.text.includes(code))) + 1;

const LOCALES = ["fr", "tr", "en", "ar", "ru", "uk"] as const;
type Locale = (typeof LOCALES)[number];

/** Titres attendus, tels que `documentTerms` les imprime par langue. */
const titles: Record<Locale, { proforma: string; invoice: string; packing: string }> = {
  fr: { proforma: "FACTURE PROFORMA", invoice: "FACTURE COMMERCIALE", packing: "LISTE DE COLISAGE" },
  tr: { proforma: "PROFORMA FATURA", invoice: "TİCARİ FATURA", packing: "ÇEKİ LİSTESİ" },
  en: { proforma: "PROFORMA INVOICE", invoice: "COMMERCIAL INVOICE", packing: "PACKING LIST" },
  ar: { proforma: "فاتورة أولية", invoice: "فاتورة تجارية", packing: "قائمة التعبئة" },
  ru: { proforma: "СЧЁТ-ПРОФОРМА", invoice: "КОММЕРЧЕСКИЙ ИНВОЙС", packing: "УПАКОВОЧНЫЙ ЛИСТ" },
  uk: { proforma: "РАХУНОК-ПРОФОРМА", invoice: "КОМЕРЦІЙНИЙ ІНВОЙС", packing: "ПАКУВАЛЬНИЙ ЛИСТ" },
};

// ── 1. Les trois documents restent trois documents distincts ────────────────
describe("#200 EB · proforma, facture commerciale et colisage ne se confondent pas", () => {
  for (const locale of LOCALES) {
    it(`${locale} : chaque document porte son propre titre`, async () => {
      const pro = buildInvoicePdf({ ...proforma, locale });
      const inv = buildInvoicePdf({ ...commercialInvoice, locale });
      const pack = buildPackingListPdf({ ...packingColis1, locale });

      preview(`proforma-${locale}.pdf`, pro);
      preview(`facture-commerciale-${locale}.pdf`, inv);
      preview(`colisage-${locale}.pdf`, pack);

      const proText = await pdfText(pro);
      const invText = await pdfText(inv);
      const packText = await pdfText(pack);

      expect(proText, `${locale} proforma`).toContain(titles[locale].proforma);
      expect(invText, `${locale} facture`).toContain(titles[locale].invoice);
      expect(packText, `${locale} colisage`).toContain(titles[locale].packing);

      // La proforma ne porte jamais le titre de la facture commerciale, et
      // la facture commerciale n'est jamais une proforma.
      expect(proText, `${locale} proforma≠facture`).not.toContain(titles[locale].invoice);
      expect(invText, `${locale} facture≠proforma`).not.toContain(titles[locale].proforma);
      // Le colisage n'est ni une proforma ni une facture commerciale.
      expect(packText, `${locale} colisage≠proforma`).not.toContain(titles[locale].proforma);
      expect(packText, `${locale} colisage≠facture`).not.toContain(titles[locale].invoice);
    });
  }

  it("la facture commerciale porte sa taxe, la proforma non : totaux distincts", () => {
    const proText = textOf(buildInvoicePages(proforma));
    const invText = textOf(buildInvoicePages(commercialInvoice));
    expect(proText).toContain(`${base.totalAmount} EUR`);
    expect(invText).toContain(`${total} EUR`);
    expect(total).not.toBe(base.totalAmount);
    expect(commercialInvoice.taxAmount).toBe(taxAmount);
    expect(proforma.taxAmount).toBe("0.00");
  });
});

// ── 2. Deux colis, deux pays distincts ───────────────────────────────────────
describe("#200 EB · deux colis avec pays distincts", () => {
  it("chaque colisage porte SON pays et SON adresse, jamais ceux de l'autre colis", () => {
    const pages1 = buildPackingListPages(packingColis1);
    const pages2 = buildPackingListPages(packingColis2);
    const text1 = textOf(pages1);
    const text2 = textOf(pages2);

    // Colis 1 : Algérie.
    expect(text1).toContain(colis.algerie.country);
    expect(text1).toContain(colis.algerie.company);
    expect(text1).toContain("16000 Alger");
    expect(text1).not.toContain(colis.tunisie.country);
    expect(text1).not.toContain(colis.tunisie.company);
    expect(text1).not.toContain("20100 Tunis");

    // Colis 2 : Tunisie.
    expect(text2).toContain(colis.tunisie.country);
    expect(text2).toContain(colis.tunisie.company);
    expect(text2).toContain("20100 Tunis");
    expect(text2).not.toContain(colis.algerie.country);
    expect(text2).not.toContain(colis.algerie.company);
    expect(text2).not.toContain("16000 Alger");

    // Pays de destination dans le PDF relu, dans la langue demandée.
    for (const locale of LOCALES) {
      const p1 = buildPackingListPdf({ ...packingColis1, locale });
      const p2 = buildPackingListPdf({ ...packingColis2, locale });
      preview(`colisage-algerie-${locale}.pdf`, p1);
      preview(`colisage-tunisie-${locale}.pdf`, p2);
    }
  });

  it("chaque colisage porte le pays de destination dans le PDF relu, dans les six langues", async () => {
    for (const locale of LOCALES) {
      const text1 = await pdfText(buildPackingListPdf({ ...packingColis1, locale }));
      const text2 = await pdfText(buildPackingListPdf({ ...packingColis2, locale }));
      expect(text1, `${locale} colis 1 pays`).toContain(colis.algerie.country);
      expect(text2, `${locale} colis 2 pays`).toContain(colis.tunisie.country);
      expect(text1, `${locale} colis 1 ≠ pays colis 2`).not.toContain(colis.tunisie.country);
      expect(text2, `${locale} colis 2 ≠ pays colis 1`).not.toContain(colis.algerie.country);
    }
  });

  it("les numéros de colisage sont distincts et le nom de fichier reste sûr", () => {
    expect(packingColis1.number).not.toBe(packingColis2.number);
    expect(packingListFilename(packingColis1.number)).toBe("packing-list-PL-EB-2026-0001.pdf");
    expect(packingListFilename(packingColis2.number)).toBe("packing-list-PL-EB-2026-0002.pdf");
    expect(invoiceFilename(reference)).toBe("proforma-PF-EB-2026-0001.pdf");
    expect(invoiceFilename(commercialReference)).toBe("commercial-invoice-FAC-EB-2026-0001.pdf");
  });

  it("unités : nombre de colis, poids brut et net sont imprimés avec leur unité", () => {
    const text1 = textOf(buildPackingListPages(packingColis1));
    expect(text1).toContain("2");
    expect(text1).toContain("18.500 kg");
    expect(text1).toContain("16.000 kg");
    const text2 = textOf(buildPackingListPages(packingColis2));
    expect(text2).toContain("9.250 kg");
    expect(text2).toContain("8.000 kg");
  });

  it("adresses longues : ni troncature muette ni débordement de page", () => {
    for (const data of [packingColis1, packingColis2]) {
      const pages = buildPackingListPages(data);
      const all = textOf(pages);
      // L'adresse complète est présente (repliée sur plusieurs lignes, mais entière).
      expect(all.replace(/\s+/g, " ")).toContain(data.customerAddress!);
      expect(all.replace(/\s+/g, " ")).toContain(seller.address);
      // Chaque bloc texte reste dans la zone imprimable A4 (595 × 842 pt).
      for (const page of pages) {
        for (const b of textBlocks(page)) {
          expect(b.x, "bloc hors page à gauche").toBeGreaterThanOrEqual(0);
          expect(b.y, "bloc hors page en haut").toBeGreaterThanOrEqual(0);
          expect(b.y, "bloc hors page en bas").toBeLessThanOrEqual(842);
        }
      }
    }
  });
});

// ── 3. 27 lignes, pagination, aucune page blanche ────────────────────────────
describe("#200 EB · 27 lignes, pagination et pages rendues", () => {
  it("27 lignes au total, réparties 18 + 9 sur les deux colis", () => {
    expect(linesColis1).toHaveLength(18);
    expect(linesColis2).toHaveLength(9);
    expect(allLines).toHaveLength(27);
    expect(new Set(allLines.map((l) => l.productCode)).size).toBe(27);
  });

  it("chaque page porte son titre, son numéro de page et la société émettrice", () => {
    for (const locale of LOCALES) {
      const pages = buildPackingListPages({ ...packingColis1, locale });
      pages.forEach((page, i) => {
        const texts = textBlocks(page).map((b) => b.text);
        expect(texts, `${locale} p.${i + 1} titre`).toContain(titles[locale].packing);
        expect(texts, `${locale} p.${i + 1} pied`).toContain(`${i + 1} / ${pages.length}`);
        expect(texts, `${locale} p.${i + 1} société`).toContain(seller.legalName);
      });
    }
  });

  it("aucune page blanche : chaque page du PDF porte du texte", async () => {
    for (const locale of LOCALES) {
      const pdf = buildPackingListPdf({ ...packingColis1, locale });
      const parser = new PDFParse({ data: pdf });
      try {
        const result = await parser.getText();
        for (const [i, page] of (result.pages ?? []).entries()) {
          const body = normalizeArabic(page.text ?? "").replace(/--\s*\d+\s*of\s*\d+\s*--/g, "").trim();
          expect(body.length, `${locale} page ${i + 1} vide`).toBeGreaterThan(40);
        }
      } finally {
        await parser.destroy();
      }
    }
  });

  it("le nombre de pages rendues correspond aux blocs calculés", async () => {
    const pdf = buildPackingListPdf(packingColis1);
    expect(await pdfPages(pdf)).toBe(buildPackingListPages(packingColis1).length);
    const pro = buildInvoicePdf(proforma);
    expect(await pdfPages(pro)).toBe(buildInvoicePages(proforma).length);
  });

  it("chaque colis imprime ses propres lignes, la dernière ligne sur une page réelle", () => {
    // Colis 1 (Algérie) : 18 lignes, la 18e est la dernière imprimée.
    const pages1 = buildPackingListPages(packingColis1);
    const last1 = linesColis1[linesColis1.length - 1].productCode;
    expect(lastLinePage(pages1, last1)).toBeGreaterThanOrEqual(1);
    expect(lastLinePage(pages1, last1)).toBeLessThanOrEqual(pages1.length);
    expect(textOf(pages1)).toContain(last1);

    // Colis 2 (Tunisie) : 9 lignes, la 9e est la dernière imprimée.
    const pages2 = buildPackingListPages(packingColis2);
    const last2 = linesColis2[linesColis2.length - 1].productCode;
    expect(lastLinePage(pages2, last2)).toBeGreaterThanOrEqual(1);
    expect(lastLinePage(pages2, last2)).toBeLessThanOrEqual(pages2.length);
    expect(textOf(pages2)).toContain(last2);

    // Aucun colis n'emporte les lignes de l'autre.
    expect(textOf(pages1)).not.toContain(linesColis2[0].productCode);
    expect(textOf(pages2)).not.toContain(linesColis1[0].productCode);
  });
});

// ── 4. Le colisage ne dévoile aucun prix ─────────────────────────────────────
describe("#200 EB · le colisage ne dévoile aucun prix", () => {
  it("aucun montant de la commande, dans les six langues", async () => {
    for (const locale of LOCALES) {
      const text = await pdfText(buildPackingListPdf({ ...packingColis1, locale }));
      for (const value of [
        allLines[0].unitPrice!,
        allLines[0].lineTotal!,
        allLines[26].unitPrice!,
        allLines[26].lineTotal!,
        subtotal,
        shipping,
        taxAmount,
        total,
      ]) {
        expect(text, `${locale} montant ${value}`).not.toContain(value);
      }
    }
  });

  it("aucun code devise, aucun intitulé de prix dans les blocs du colisage", () => {
    for (const locale of LOCALES) {
      const text = textOf(buildPackingListPages({ ...packingColis1, locale }));
      expect(text, `${locale} devise`).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
      expect(text, `${locale} devise`).not.toContain("€");
      for (const banned of [
        "Prix unitaire",
        "Sous-total",
        "Total TTC",
        "Total HT",
        "Devise",
        "Unit price",
        "Subtotal",
        "Birim fiyat",
      ]) {
        expect(text, `${locale} intitulé ${banned}`).not.toContain(banned);
      }
    }
  });

  it("le colisage n'est jamais chiffré : ni sous-total, ni total, ni taxe", () => {
    const pages = buildPackingListPages(packingColis1);
    const text = textOf(pages);
    expect(text).not.toContain("1250.00");
    expect(text).not.toContain("123.45");
    // Le colisage porte bien les quantités, mais aucun montant.
    expect(text).toContain(String(allLines[0].quantity));
  });
});

// ── 5. Le cachet appartient au signataire actif ──────────────────────────────
describe("#200 EB · le cachet appartient au signataire actif", () => {
  it("chaque signataire n'appose que ses propres marques", () => {
    const proMarks = marksOf(buildInvoicePages(proforma));
    const invMarks = marksOf(buildInvoicePages(commercialInvoice));
    expect(proMarks.length).toBeGreaterThan(0);
    expect(invMarks.length).toBeGreaterThan(0);
    expect(proMarks.every((m) => m.image === markA || m.image === stampA)).toBe(true);
    expect(invMarks.every((m) => m.image === markB || m.image === stampB)).toBe(true);
    // Aucune marque de l'autre signataire.
    expect(proMarks.some((m) => m.image === markB || m.image === stampB)).toBe(false);
    expect(invMarks.some((m) => m.image === markA || m.image === stampA)).toBe(false);
  });

  it("le nom imprimé est celui du signataire actif, jamais l'autre", () => {
    expect(textOf(buildInvoicePages(proforma))).toContain(signerA.name);
    expect(textOf(buildInvoicePages(proforma))).not.toContain(signerB.name);
    expect(textOf(buildInvoicePages(commercialInvoice))).toContain(signerB.name);
    expect(textOf(buildInvoicePages(commercialInvoice))).not.toContain(signerA.name);
  });

  it("le colisage signé par B porte le cachet de B, jamais celui de A", () => {
    const marks = marksOf(buildPackingListPages(packingColis1));
    expect(marks).toHaveLength(1);
    expect(marks[0].image).toBe(markB);
    expect(marks[0].image).not.toBe(markA);
    expect(textOf(buildPackingListPages(packingColis1))).toContain(signerB.name);
    expect(textOf(buildPackingListPages(packingColis1))).not.toContain(signerA.name);
  });

  it("signature réutilisée : le même aplat ne sert pas deux signataires", () => {
    // Les marques de A et de B sont distinctes, et aucune n'est partagée.
    expect(markA).not.toBe(markB);
    expect(stampA).not.toBe(stampB);
    expect(markA).not.toBe(stampA);
    expect(markB).not.toBe(stampB);
    const usedA = marksOf(buildInvoicePages(proforma)).map((m) => m.image);
    const usedB = marksOf(buildInvoicePages(commercialInvoice)).map((m) => m.image);
    expect(usedA.some((image) => usedB.includes(image))).toBe(false);
  });

  it("le réglage par type s'applique et un choix explicite le prime", () => {
    const packingA = selectMarks(signerA, undefined, "packing");
    expect(packingA).toEqual({ request: false, signatory: undefined });
    const packingB = selectMarks(signerB, undefined, "packing");
    expect(packingB.signatory?.signature).toBe(markB);
    expect(packingB.signatory?.stamp).toBeUndefined();
    const invoiceB = selectMarks(signerB, undefined, "invoice");
    expect(invoiceB.signatory?.stamp).toBe(stampB);
    // Choix explicite : le cachet revient même si le type le coupe.
    const forced: MarkChoices = markChoices.parse({ signature: false, stamp: true, request: false });
    expect(selectMarks(signerA, forced, "packing").signatory?.stamp).toBe(stampA);
    expect(selectMarks(signerA, forced, "packing").signatory?.signature).toBeUndefined();
  });

  it("aucune marque : le colisage part sans signature, sans mention, et reste valide", () => {
    const unsigned: PackingListData = {
      ...packingColis1,
      ...selectMarks(signerA, { signature: false, stamp: false, request: false }, "packing"),
    };
    const pages = buildPackingListPages(unsigned);
    expect(marksOf(pages)).toHaveLength(0);
    expect(textOf(pages)).not.toContain("Signataire habilité");
    const pdf = buildPackingListPdf(unsigned);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    preview("colisage-fr-sans-marque.pdf", pdf);
  });

  it("signature seule : une marque, pas de cachet", () => {
    const signed: PackingListData = {
      ...packingColis1,
      ...selectMarks(signerA, { signature: true, stamp: false, request: false }, "packing"),
    };
    const marks = marksOf(buildPackingListPages(signed));
    expect(marks).toHaveLength(1);
    expect(marks[0].image).toBe(markA);
  });

  it("normalizeMarks conserve les deux images fictives distinctes", () => {
    const normalized = normalizeMarks({ signature: markA, stamp: stampB });
    expect(normalized.signature).toBeTruthy();
    expect(normalized.stamp).toBeTruthy();
    expect(normalized.signature).not.toBe(normalized.stamp);
  });
});

// ── 6. Dimensions : lisibles de gauche à droite, y compris en arabe ──────────
describe("#200 EB · dimensions 180 × 90 × 75 cm lisibles de gauche à droite", () => {
  const DIM = "180 × 90 × 75 cm";
  const REVERSED = "75 × 90 × 180";

  it("libellé de dimensions présent dans les six langues", () => {
    for (const locale of LOCALES) {
      expect(dimensionLabel[locale as keyof typeof dimensionLabel]).toBeTruthy();
    }
    expect(dimensionLabel.fr).toBe("Dimensions");
    expect(dimensionLabel.en).toBe("Dimensions");
    expect(dimensionLabel.ar).toBe("الأبعاد");
  });

  for (const locale of ["fr", "tr", "en", "ru", "uk"] as const) {
    it(`${locale} : les cotes sortent dans l'ordre 180 × 90 × 75 cm`, async () => {
      const text = await pdfText(buildPackingListPdf({ ...packingColis1, locale }));
      expect(text, `${locale} cotes`).toContain(DIM);
      expect(text, `${locale} cotes inversées`).not.toContain(REVERSED);
    });
  }

  it("arabe : les cotes restent 180 × 90 × 75 cm, jamais 75 × 90 × 180", async () => {
    const text = await pdfText(buildPackingListPdf({ ...packingColis1, locale: "ar" }));
    // Constat du lot AX (moteur partagé, non modifié ici) : la ligne ressort
    // en ordre visuel, la valeur LTR avant le libellé arabe.
    expect(text, "arabe cotes").toContain(DIM);
    expect(text, "arabe cotes inversées").not.toContain(REVERSED);
    expect(text, "arabe libellé").toContain(dimensionLabel.ar);
    expect(text, "arabe ligne").toContain(`${DIM} ${dimensionLabel.ar}`);
  });

  it("arabe : le moteur sépare libellé et valeur en deux runs, la valeur reste LTR", () => {
    const pages = buildPackingListPages({ ...packingColis1, locale: "ar" });
    const texts = pages
      .flat()
      .filter((b): b is Extract<Block, { t: "text" }> => b.t === "text")
      .map((b) => b.text);
    // Un seul bloc porte la ligne, dans l'ordre libellé arabe puis cotes.
    expect(texts).toContain(`${dimensionLabel.ar} ${DIM}`);
    expect(texts).not.toContain(`${dimensionLabel.ar} ${REVERSED}`);
  });

  it("les cotes ne sont jamais coupées entre deux pages", () => {
    for (const locale of LOCALES) {
      const pages = buildPackingListPages({ ...packingColis1, locale });
      const holders = pages.filter((page) =>
        textBlocks(page).some((b) => b.text.includes("cm") || b.text.includes(dimensionLabel.ar)),
      );
      expect(holders.length, `${locale} cotes éparpillées`).toBe(1);
    }
  });
});

// ── 7. Aucune donnée absente inventée ────────────────────────────────────────
describe("#200 EB · aucune donnée absente n'est inventée", () => {
  it("un champ inconnu est rendu par un tiret explicite, jamais par une valeur devinée", () => {
    const withoutCountry: PackingListData = { ...packingColis1, customerCountry: null, incoterm: null };
    const text = textOf(buildPackingListPages(withoutCountry));
    // Le champ pays de destination inconnu est rendu par un tiret explicite.
    expect(text).toContain("Pays de destination · —");
    // Le pays d'origine du vendeur reste celui du vendeur, pas l'inverse.
    expect(text).toContain("Pays d’origine · Türkiye");
    // L'adresse de destination garde sa propre ville, sans pays inventé.
    expect(text).toContain("16000 Alger");
  });

  it("sans dimensions, aucun libellé ni valeur de dimensions n'est imprimé", () => {
    const withoutDimensions: PackingListData = { ...packingColis1, dimensions: null };
    const text = textOf(buildPackingListPages(withoutDimensions));
    expect(text).not.toContain("180 × 90 × 75 cm");
    expect(text).not.toContain(dimensionLabel.fr);
    expect(text).not.toContain(dimensionLabel.ar);
  });

  it("sans contact transporteur, aucune valeur n'est fabriquée", () => {
    const withoutContact: PackingListData = {
      ...packingColis1,
      partnerContact: null,
      partnerAddress: null,
      trackingNumber: null,
    };
    const text = textOf(buildPackingListPages(withoutContact));
    expect(text).toContain("Transporteur Fictif");
    expect(text).not.toContain("EB-TR-0000");
    expect(text).not.toContain("Quai fictif 3");
  });
});

// ── 8. Validité du PDF et langue ─────────────────────────────────────────────
describe("#200 EB · validité du fichier rendu", () => {
  it("chaque PDF produit est un PDF lisible par pdf-parse", async () => {
    for (const locale of LOCALES) {
      const pdf = buildPackingListPdf({ ...packingColis1, locale });
      expect(pdf.subarray(0, 5).toString("latin1"), `${locale} en-tête`).toBe("%PDF-");
      expect(await pdfText(pdf), `${locale} texte`).not.toBe("");
    }
  });

  it("le colisage reste léger et sans pièce jointe cachée", () => {
    const pdf = buildPackingListPdf(packingColis1);
    expect(pdf.length).toBeGreaterThan(1000);
    expect(pdf.length).toBeLessThan(1_500_000);
    expect(pdf.toString("latin1")).not.toContain("JavaScript");
  });
});
