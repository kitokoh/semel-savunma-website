// #200 · Pays et destination dans les PDF exportés · P1
//
// Contrôle le texte réellement imprimé dans le PDF (relu avec `pdf-parse`) :
//  - le pays de la société figure une seule fois, jamais en doublon de l'adresse ;
//  - pays du vendeur, origine réelle des marchandises et destination de
//    l'acheteur sont trois champs distincts, jamais devinés ;
//  - un champ inconnu est rendu par un tiret explicite, pas par un pays inventé ;
//  - proforma, facture commerciale et liste de colisage dans les six langues,
//    avec adresse longue et cachet ;
//  - le colisage ne porte aucun prix.
//
// Données fictives uniquement (domaines .invalid, sociétés FICTIVE) ; les
// cachets sont des aplats JPEG générés localement. Aucun service n'est modifié
// par ce fichier : il constate le comportement du moteur existant.
import jpeg from "jpeg-js";
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import { docTypeCopy, type TradeProfile } from "@shared/documentCopy";
import { buildInvoicePdf, buildInvoicePages, type Block, type InvoiceData } from "./invoice-pdf";
import { buildPackingListPages, type PackingListData } from "./packing-list";

const LOCALES = ["fr", "en", "tr", "uk", "ru", "ar"] as const;
type Locale = (typeof LOCALES)[number];

/** Aplat JPEG généré localement : aucun vrai cachet n'est utilisé. */
const mark = (shade: number) =>
  "data:image/jpeg;base64," +
  jpeg.encode({ width: 12, height: 8, data: Buffer.alloc(12 * 8 * 4, shade) }).data.toString("base64");
const stampImage = mark(200);

const signatory = {
  name: "Signataire Fictif (export)",
  position: "Direction export",
  signature: stampImage,
  stamp: stampImage,
};

const seller: TradeProfile = {
  legalName: "FICTIVE TRADING A.Ş.",
  address: "Rue Fictive 1, Konya, Türkiye",
  country: "Türkiye",
  email: "vendeur@exemple.invalid",
  phone: "+90 000 000 00 00",
  taxOffice: "Bureau fictif",
  taxNumber: "0000000000",
  ncage: "XX000",
  origin: "Türkiye",
  incoterm: "FOB Istanbul",
  payment: "Virement à vue",
  bank: "Banque fictive",
  beneficiary: "FICTIVE TRADING A.Ş.",
  iban: "TR00 0000 0000 0000 0000 0000 00",
  swift: "FICTXXXX",
  notes: "",
};

const lines = [
  { productCode: "FICT-001", productName: "Pompe fictive", quantity: 4, unitPrice: "122.71", lineTotal: "490.84" },
  { productCode: "FICT-002", productName: "Filtre fictif", quantity: 2, unitPrice: "50.00", lineTotal: "100.00" },
] satisfies InvoiceData["lines"];

const customer = {
  customerName: "Acheteur Fictif SARL",
  customerEmail: "acheteur@exemple.invalid",
  customerCompany: "ACHETEUR FICTIF SARL",
  customerAddress: "Rue de l’Acheteur 9, Alger",
  customerCountry: "Algérie",
};

const base: InvoiceData = {
  company: seller,
  reference: "PF-2026-0001",
  date: "2026-12-29",
  ...customer,
  locale: "fr",
  lines,
  currency: "EUR",
  subtotal: "590.84",
  shippingAmount: "25.00",
  taxAmount: "0.00",
  totalAmount: "615.84",
  status: "PROFORMA",
  signatory,
};

const commercial: InvoiceData = { ...base, reference: "FAC-2026-0001", status: "INVOICE" };

const packing: PackingListData = {
  company: seller,
  signatory,
  number: "PL-2026-0001",
  date: "2026-12-30",
  orderReference: "CMD-2026-0001",
  ...customer,
  locale: "fr",
  currency: "EUR",
  lines: lines.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity })),
  partnerType: "carrier",
  partnerName: "Transporteur Fictif",
  partnerContact: "Agent fictif",
  partnerAddress: "Quai fictif 3, Alger",
  trackingNumber: "TR-0000",
  packages: 2,
  incoterm: "FOB Istanbul",
  grossWeightKg: "18.500",
  netWeightKg: "16.000",
  dimensions: "40 × 30 × 20 cm",
};

/** Normalise les formes de présentation arabes (اﻟ) vers les lettres de base. */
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

/** Texte du panneau émetteur (entre son en-tête et la première ligne suivante). */
function sellerPanel(text: string) {
  const start = text.indexOf("SEMEL SAVUNMA");
  const rest = start < 0 ? "" : text.slice(start + "SEMEL SAVUNMA".length);
  return rest.split("Référence")[0] ?? "";
}

const textOf = (pages: Block[][]) =>
  pages
    .flat()
    .filter((b): b is Extract<Block, { t: "text" }> => b.t === "text")
    .map((b) => b.text)
    .join(" ");

const marksOf = (pages: Block[][]) =>
  pages.flat().filter((b): b is Extract<Block, { t: "mark" }> => b.t === "mark");

/** Titres attendus par langue (le moteur partage `documentTerms`). */
const titles: Record<Locale, { proforma: string; invoice: string; packing: string }> = {
  fr: { proforma: "FACTURE PROFORMA", invoice: "FACTURE COMMERCIALE", packing: "LISTE DE COLISAGE" },
  en: { proforma: "PROFORMA INVOICE", invoice: "COMMERCIAL INVOICE", packing: "PACKING LIST" },
  tr: { proforma: "PROFORMA FATURA", invoice: "TİCARİ FATURA", packing: "ÇEKİ LİSTESİ" },
  uk: { proforma: "РАХУНОК-ПРОФОРМА", invoice: "КОМЕРЦІЙНИЙ ІНВОЙС", packing: "ПАКУВАЛЬНИЙ ЛИСТ" },
  ru: { proforma: "СЧЁТ-ПРОФОРМА", invoice: "КОММЕРЧЕСКИЙ ИНВОЙС", packing: "УПАКОВОЧНЫЙ ЛИСТ" },
  ar: { proforma: "فاتورة أولية", invoice: "فاتورة تجارية", packing: "قائمة التعبئة" },
};

/** Libellés des deux champs distincts (origine / destination) par langue. */
const fieldLabels: Record<Locale, { origin: string; destination: string }> = {
  fr: { origin: "Pays d’origine", destination: "Pays de destination" },
  en: { origin: "Country of origin", destination: "Country of destination" },
  tr: { origin: "Menşe ülke", destination: "Varış ülkesi" },
  uk: { origin: "Країна походження", destination: "Країна призначення" },
  ru: { origin: "Страна происхождения", destination: "Страна назначения" },
  ar: { origin: "بلد المنشأ", destination: "بلد الوجهة" },
};

/** Adresse longue (plusieurs lignes) et cachet : cas limites du lot. */
const longAddress =
  "Zone industrielle fictive, bâtiment 12, avenue des Machines-outils, " +
  "parc d’activités Nord, 01000 Ville Fictive, Département Fictif, Algérie";
const longSeller: TradeProfile = { ...seller, address: longAddress };

const longCustomer = {
  ...customer,
  customerAddress:
    "Immeuble fictif Le Phare, étage 14, bureau 1402, boulevard des " +
    "Caravanes, quartier fictif, 16000 Alger, Algérie",
};

describe("#200 · pays du vendeur, origine des marchandises, destination de l’acheteur", () => {
  it("imprime le pays de la société une seule fois, sans doublon avec l’adresse", () => {
    // Adresse qui se termine déjà par le pays : le pays n'est pas ajouté en
    // doublon dans le panneau émetteur.
    const text = textOf(buildInvoicePages({ ...base }));
    const emits = sellerPanel(text);
    expect(emits).toContain("Rue Fictive 1, Konya, Türkiye");
    expect(emits.split("Türkiye").length - 1).toBe(1);
    // Le pays reste imprimé comme origine des marchandises : deux champs
    // distincts, deux valeurs, pas deux fois le même pays dans l'adresse.
    expect(text).toContain("Pays d’origine · Türkiye");
  });

  it("ajoute le pays séparément si l’adresse ne le porte pas, sans doublon", () => {
    const text = textOf(
      buildInvoicePages({ ...base, company: { ...seller, address: "Rue Fictive 1, Konya" } }),
    );
    const emits = sellerPanel(text);
    expect(emits).toContain("Rue Fictive 1, Konya");
    expect(emits).toContain("Türkiye");
    expect(emits.split("Türkiye").length - 1).toBe(1);
  });

  it("ne duplique pas le pays quand il est au milieu de l’adresse", () => {
    const text = textOf(
      buildInvoicePages({ ...base, company: { ...seller, address: "Rue Fictive 1, Türkiye, Konya" } }),
    );
    const emits = sellerPanel(text);
    expect(emits.split("Türkiye").length - 1).toBe(1);
  });

  it("distingue les trois champs : vendeur, origine réelle, destination acheteur", () => {
    const text = textOf(buildInvoicePages({ ...base }));
    // Trois valeurs différentes : le vendeur (Türkiye), l'origine des
    // marchandises (République Fictive) et la destination (Algérie).
    const distinct = textOf(
      buildInvoicePages({
        ...base,
        company: { ...seller, origin: "République Fictive" },
      }),
    );
    expect(distinct).toContain("Pays d’origine · République Fictive");
    expect(distinct).toContain("Pays de destination · Algérie");
    expect(text).toContain("Pays d’origine · Türkiye");
    expect(text).toContain("Pays de destination · Algérie");
    // Le pays du vendeur (Türkiye) n'est jamais confondu avec l'origine.
    expect(text).not.toContain("Pays d’origine · Algérie");
    expect(text).not.toContain("Pays de destination · Türkiye");
  });

  it("rend un tiret explicite quand le pays ou l’origine est inconnu, jamais un pays inventé", () => {
    const noOrigin = textOf(
      buildInvoicePages({ ...base, company: { ...seller, origin: "", country: "" } }),
    );
    expect(noOrigin).toContain("Pays d’origine · —");
    expect(noOrigin).toContain("Pays de destination · Algérie");
    // Pays vendeur inconnu : tiret dans le panneau émetteur, pas de pays deviné.
    expect(noOrigin).toContain(" — ");
    expect(noOrigin).not.toContain("Türkiye ·");
  });

  it("rend un tiret pour la destination inconnue sans effacer les autres champs", () => {
    const text = textOf(buildInvoicePages({ ...base, customerCountry: null }));
    expect(text).toContain("Pays de destination · —");
    expect(text).toContain("Pays d’origine · Türkiye");
  });

  it("conserve un pays fourni tel quel, sans normalisation ni invention", () => {
    const text = textOf(
      buildInvoicePages({
        ...base,
        company: { ...seller, country: "Côte d’Ivoire (fictive)", origin: "Côte d’Ivoire (fictive)" },
        customerCountry: "Nouvelle-Zélande (fictive)",
      }),
    );
    expect(text).toContain("Pays d’origine · Côte d’Ivoire (fictive)");
    expect(text).toContain("Pays de destination · Nouvelle-Zélande (fictive)");
  });
});

describe("#200 · proforma, facture commerciale et colisage dans les six langues", () => {
  for (const locale of LOCALES) {
    it(`${locale} : les trois documents portent leur titre, leurs champs pays et leur cachet`, async () => {
      const pro = buildInvoicePdf({ ...base, locale });
      const inv = buildInvoicePdf({ ...commercial, locale });
      const pack = buildInvoicePdf({
        ...base,
        locale,
        packing: {
          partnerName: packing.partnerName,
          partnerType: "carrier",
          partnerAddress: packing.partnerAddress,
          trackingNumber: packing.trackingNumber,
          packages: packing.packages,
          incoterm: packing.incoterm,
          grossWeightKg: packing.grossWeightKg,
          netWeightKg: packing.netWeightKg,
        },
        lines: packing.lines as InvoiceData["lines"],
        currency: null,
        subtotal: null,
        shippingAmount: null,
        taxAmount: null,
        totalAmount: null,
      });

      const proText = await pdfText(pro);
      const invText = await pdfText(inv);
      const packText = await pdfText(pack);

      expect(proText).toContain(titles[locale].proforma);
      expect(invText).toContain(titles[locale].invoice);
      expect(packText).toContain(titles[locale].packing);
      // Titres distincts entre documents (jamais deux fois le même).
      expect(proText).not.toContain(titles[locale].invoice);
      expect(invText).not.toContain(titles[locale].proforma);

      // Origine et destination imprimées dans la langue demandée. En arabe,
      // l'extraction rend la ligne en ordre visuel (valeur puis libellé).
      const line = (label: string, value: string) =>
        locale === "ar" ? `${value} · ${label}` : `${label} · ${value}`;
      for (const text of [proText, invText, packText]) {
        expect(text).toContain(fieldLabels[locale].origin);
        expect(text).toContain(fieldLabels[locale].destination);
      }
      expect(proText).toContain(line(fieldLabels[locale].origin, "Türkiye"));
      expect(proText).toContain(line(fieldLabels[locale].destination, "Algérie"));
      expect(packText).toContain(line(fieldLabels[locale].origin, "Türkiye"));
      expect(packText).toContain(line(fieldLabels[locale].destination, "Algérie"));

      // Le cachet (aplat JPEG) est bien un bloc image dans le PDF, pas du texte.
      const blocks = buildInvoicePages({ ...base, locale });
      expect(marksOf(blocks).length).toBeGreaterThanOrEqual(2);
      expect(pro.length).toBeGreaterThan(2000);
      expect(inv.length).toBeGreaterThan(2000);
      expect(pack.length).toBeGreaterThan(2000);

      // Le colisage ne porte aucun prix, montant ni devise.
      expect(packText).not.toMatch(/122\.71|490\.84|50\.00|100\.00|590\.84|615\.84/);
      expect(packText).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
    });
  }

  it("rend les deux champs en tiret dans les six langues quand origine et destination sont inconnues", async () => {
    for (const locale of LOCALES) {
      const text = await pdfText(
        buildInvoicePdf({
          ...base,
          locale,
          company: { ...seller, origin: "" },
          customerCountry: null,
        }),
      );
      const { origin, destination } = fieldLabels[locale];
      // Arabe : extraction en ordre visuel (tiret puis libellé).
      expect(text).toContain(locale === "ar" ? `— · ${origin}` : `${origin} · —`);
      expect(text).toContain(locale === "ar" ? `— · ${destination}` : `${destination} · —`);
      // Aucun pays n'est inventé pour combler le champ vide : la ligne porte
      // le tiret, jamais une valeur.
      expect(text).toMatch(locale === "ar" ? /— · بلد المنشأ/ : /· —/);
    }
  });

  it("les six langues gardent les libellés de type de document distincts", () => {
    for (const locale of LOCALES) {
      const values = Object.values(docTypeCopy).map((t) => t[locale]);
      expect(new Set(values).size).toBe(4);
    }
  });
});

describe("#200 · adresses longues, cachets et absence de prix sur le colisage", () => {
  it("imprime une adresse longue du vendeur et de l’acheteur sans perdre les champs pays", () => {
    const pages = buildInvoicePages({
      ...base,
      company: longSeller,
      ...longCustomer,
    });
    const text = textOf(pages);
    // L'adresse longue est repliée sur plusieurs lignes : chaque morceau doit
    // être présent dans le flux imprimé, et les champs pays restent visibles.
    expect(text).toContain("Zone industrielle fictive");
    expect(text).toContain("Immeuble fictif Le Phare");
    expect(text).toContain("Pays d’origine · Türkiye");
    expect(text).toContain("Pays de destination · Algérie");
    // Le cachet et la signature sont des blocs image, jamais du texte.
    expect(marksOf(pages).length).toBeGreaterThanOrEqual(2);
    // Le pays vendeur n'est pas dupliqué dans le panneau émetteur.
    const emits = sellerPanel(text);
    expect(emits.split("Türkiye").length - 1).toBe(1);
  });

  it("tient l’adresse longue et le cachet dans un PDF valide et lisible", async () => {
    const pdf = buildInvoicePdf({ ...base, company: longSeller, ...longCustomer });
    const text = await pdfText(pdf);
    expect(text).toContain("Zone industrielle fictive");
    expect(text).toContain("Immeuble fictif Le Phare");
    expect(text).toContain("Pays d’origine · Türkiye");
    expect(text).toContain("Pays de destination · Algérie");
    // Le cachet reste une image : le texte ne contient pas d'image encodée.
    expect(text).not.toContain("data:image");
  });

  it("le colisage long, avec cachet, reste sans aucun prix ni devise", () => {
    const pages = buildPackingListPages({
      ...packing,
      company: longSeller,
      ...longCustomer,
    });
    const text = textOf(pages);
    expect(text).toContain("LISTE DE COLISAGE");
    expect(text).toContain("Pays d’origine · Türkiye");
    expect(text).toContain("Pays de destination · Algérie");
    expect(marksOf(pages).length).toBeGreaterThanOrEqual(2);
    expect(text).not.toMatch(/122\.71|490\.84|50\.00|100\.00|590\.84|615\.84/);
    expect(text).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
    expect(text).not.toMatch(/Prix unitaire|Sous-total|Devise|Total 490/);
  });
});
