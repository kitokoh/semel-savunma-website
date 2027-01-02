// Recette lot FM · Livraison · colisage international · #200
//
// Un seul fichier, aucun service modifié : il constate le rendu réel de la
// liste de colisage (`buildPackingListPages` / `buildPackingListPdf`) et le
// texte réellement relu dans le PDF, sur des données FICTIVES :
//   · deux colis de tailles différentes (1 colis / 6 colis) et deux clients
//     distincts, pour vérifier la confidentialité entre clients ;
//   · colis partiel (reliquat annoncé), quantités et unités (colis, kg, cm) ;
//   · dimensions en arabe, lues de gauche à droite (« 180 × 90 × 75 cm ») ;
//   · pays d'origine (vendeur) et pays de destination (client), dans les six
//     langues : fr, tr, en, ar, ru, uk ;
//   · références : numéro de colisage, référence de commande, codes produit,
//     n° de suivi et nom de fichier.
//
// Données fictives uniquement : domaines `@exemple.invalid`, sociétés
// « FICTIVE », aucun identifiant réel, aucun envoi, aucun accès base ou
// production. Aucun fichier n'est écrit sur disque.
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import { dimensionLabel, documentCopy, type TradeProfile } from "@shared/documentCopy";
import { documentTerms, type Block } from "./invoice-pdf";
import {
  buildPackingListPages,
  buildPackingListPdf,
  packingListFilename,
  type PackingListData,
} from "./packing-list";

// ── Langues ──────────────────────────────────────────────────────────────────
const LOCALES = ["fr", "tr", "en", "ar", "ru", "uk"] as const;

// ── Vendeur fictif (émetteur) : pays d'origine ──────────────────────────────
const seller: TradeProfile = {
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
  payment: "Virement bancaire fictif à vue",
  bank: "Banque fictive d’Anatolie, agence de Konya",
  beneficiary: "FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.",
  iban: "TR00 0000 0000 0000 0000 0000 01",
  swift: "FICTXXXX",
  notes: "",
};

// ── Deux clients fictifs, deux pays de destination distincts ─────────────────
const clientA = {
  name: "Client Fictif A — Service réception (fictif)",
  company: "SOCIETE FICTIVE A DE DISTRIBUTION SARL",
  address: "Rue Fictive 1, bâtiment A, 16000 Alger, Algérie",
  country: "Algérie",
} as const;
const clientB = {
  name: "Client Fictif B — Magasin central (fictif)",
  company: "SOCIETE FICTIVE B DES ATELIERS MECANIQUES SARL",
  address: "Entrepôt fictif no 9, quai des Chargeurs, 20100 Tunis, Tunisie",
  country: "Tunisie",
} as const;

// ── Colis 1 : petit colis partiel (1 colis, 2 lignes, 3 articles) ────────────
const small: PackingListData = {
  company: seller,
  number: "PL-FM-2026-0001",
  date: "2026-12-30",
  orderReference: "CMD-FM-2026-0001",
  customerName: clientA.name,
  customerCompany: clientA.company,
  customerAddress: clientA.address,
  customerCountry: clientA.country,
  currency: "EUR",
  locale: "fr",
  lines: [
    { productCode: "FM-FIC-0001", productName: "Pompe hydraulique fictive, premier lot", quantity: 1 },
    { productCode: "FM-FIC-0002", productName: "Filtre à carburant fictif, premier lot", quantity: 2 },
  ],
  partnerType: "carrier",
  partnerName: "Transporteur Fictif — Groupe logistique (fictif)",
  partnerContact: "Agent fictif, cellule export",
  partnerAddress: "Quai fictif 3, zone portuaire fictive, 16000 Alger",
  trackingNumber: "FM-TR-0000",
  incoterm: "FOB Istanbul",
  packages: 1,
  grossWeightKg: "8.250",
  netWeightKg: "7.000",
  dimensions: "60 × 40 × 30 cm",
  notes: "Colis partiel 1/2 : reliquat annoncé séparément",
};

// ── Colis 2 : gros colis (6 colis, 24 lignes, 48 articles), autre client ─────
const big: PackingListData = {
  ...small,
  number: "PL-FM-2026-0002",
  orderReference: "CMD-FM-2026-0002",
  customerName: clientB.name,
  customerCompany: clientB.company,
  customerAddress: clientB.address,
  customerCountry: clientB.country,
  lines: Array.from({ length: 24 }, (_, i) => ({
    productCode: `FM-FIC-${String(100 + i).padStart(4, "0")}`,
    productName: `Composant mécanique fictif de référence longue pour essai ${100 + i}`,
    quantity: (i % 3) + 1,
  })),
  partnerAddress: "Quai fictif 9, zone portuaire fictive de Radès, 20100 Tunis",
  trackingNumber: "FM-TR-0001",
  packages: 6,
  grossWeightKg: "412.500",
  netWeightKg: "388.000",
  dimensions: "180 × 90 × 75 cm",
  notes: "Palette complète 2/2",
};

// ── Utilitaires de lecture ───────────────────────────────────────────────────
type TextBlock = Extract<Block, { t: "text" }>;
const textBlocks = (page: Block[]) => page.filter((b): b is TextBlock => b.t === "text");
const textOf = (pages: Block[][]) => pages.flatMap(textBlocks).map((b) => b.text).join(" ");
const normalize = (value: string) =>
  value.normalize("NFKC").replace(/[\u200e\u200f\u202a-\u202e]/g, "");

/** Texte réellement contenu dans le PDF envoyé au client. */
async function pdfText(pdf: Buffer) {
  const parser = new PDFParse({ data: pdf });
  try {
    const result = await parser.getText();
    return normalize(result.text ?? "");
  } finally {
    await parser.destroy();
  }
}

/** Découpe le texte d'une page PDF en fragments pour y retrouver un libellé. */
const flat = (text: string) => text.replace(/\s+/g, " ");

// ── 1. Colis partiel et deux colis de tailles différentes ───────────────────
describe("#200 FM · colis partiel et deux colis de tailles différentes", () => {
  it("le petit colis porte ses 2 lignes, sa quantité partielle et un seul colis", () => {
    const pages = buildPackingListPages(small);
    const text = textOf(pages);
    expect(pages).toHaveLength(1);
    expect(text).toContain("Colis");
    expect(text).toContain("FM-FIC-0001");
    expect(text).toContain("FM-FIC-0002");
    expect(text).toContain("Total des articles   3");
    expect(text).toContain(small.notes!);
    // Le colis partiel n'annonce que son propre contenu.
    expect(text).not.toContain("FM-FIC-0100");
    expect(text).not.toContain("48");
  });

  it("le gros colis se pagine en 2 pages, garde ses 24 lignes et ses 48 articles", () => {
    const pages = buildPackingListPages(big);
    const text = textOf(pages);
    expect(pages).toHaveLength(2);
    expect(text).toContain("Total des articles   48");
    for (const line of big.lines) expect(text, line.productCode).toContain(line.productCode);
    expect(text).toContain("Colis");
    expect(text).toContain("6");
    // Le numéro de page suit la pagination réelle.
    expect(textBlocks(pages[0]).map((b) => b.text)).toContain("1 / 2");
    expect(textBlocks(pages[1]).map((b) => b.text)).toContain("2 / 2");
  });

  it("les deux colis diffèrent par la taille, le numéro, la commande et les poids", () => {
    const a = textOf(buildPackingListPages(small));
    const b = textOf(buildPackingListPages(big));
    expect(small.packages).toBeLessThan(big.packages);
    expect(small.lines.length).toBeLessThan(big.lines.length);
    expect(a).not.toBe(b);
    expect(a).toContain(small.number);
    expect(b).toContain(big.number);
    expect(a).not.toContain(big.number);
    expect(b).not.toContain(small.number);
    expect(a).toContain(small.orderReference);
    expect(b).not.toContain(small.orderReference);
  });

  it("le texte relu du PDF confirme le colis partiel et la pagination du gros colis", async () => {
    const smallPdf = flat(await pdfText(buildPackingListPdf(small)));
    expect(smallPdf).toContain("FM-FIC-0001");
    expect(smallPdf).toContain("Total des articles 3");
    expect(smallPdf).toContain("Colis partiel 1/2");
    const bigPdf = flat(await pdfText(buildPackingListPdf(big)));
    expect(bigPdf).toContain("Total des articles 48");
    expect(bigPdf).toContain("FM-FIC-0123");
    expect(bigPdf).toContain("1 / 2");
    expect(bigPdf).toContain("2 / 2");
  });
});

// ── 2. Dimensions, dont l'arabe ──────────────────────────────────────────────
describe("#200 FM · dimensions dans les six langues, dont l'arabe", () => {
  it("chaque langue imprime son libellé de dimensions devant la valeur", () => {
    for (const locale of LOCALES) {
      const text = textOf(buildPackingListPages({ ...small, locale }));
      expect(text, locale).toContain(dimensionLabel[locale]);
      expect(text, locale).toContain(small.dimensions!);
    }
  });

  it("en arabe, les dimensions restent de gauche à droite : 60 × 40 × 30 cm", async () => {
    const text = textOf(buildPackingListPages({ ...small, locale: "ar" }));
    expect(text).toContain(`${dimensionLabel.ar} 60 × 40 × 30 cm`);
    expect(text).not.toContain("30 × 40 × 60");
    const pdf = flat(await pdfText(buildPackingListPdf({ ...small, locale: "ar" })));
    expect(pdf).toContain("60 × 40 × 30 cm");
    expect(pdf).not.toContain("30 × 40 × 60");
    // L'ordre du libellé arabe n'est pas renversé dans le texte relu.
    expect(pdf).toContain(normalize(dimensionLabel.ar));
  });

  it("le gros colis arabe garde ses dimensions 180 × 90 × 75 cm dans le bon ordre", async () => {
    const pdf = flat(await pdfText(buildPackingListPdf({ ...big, locale: "ar" })));
    expect(pdf).toContain("180 × 90 × 75 cm");
    expect(pdf).not.toContain("75 × 90 × 180");
  });

  it("une dimension absente n'invente ni libellé ni valeur", () => {
    const text = textOf(buildPackingListPages({ ...small, dimensions: null }));
    expect(text).not.toContain(dimensionLabel.fr);
    expect(text).not.toContain("60 × 40 × 30");
  });
});

// ── 3. Pays d'origine et de destination ──────────────────────────────────────
describe("#200 FM · pays d'origine et de destination", () => {
  it("chaque langue nomme l'origine (vendeur) et la destination (client)", () => {
    for (const locale of LOCALES) {
      const copy = documentCopy(locale);
      for (const [name, data] of [
        ["petit", small],
        ["gros", big],
      ] as const) {
        const text = textOf(buildPackingListPages({ ...data, locale }));
        expect(text, `${locale}/${name} origine`).toContain(`${copy.origin} · ${seller.origin}`);
        expect(text, `${locale}/${name} destination`).toContain(`${copy.destination} · ${data.customerCountry}`);
      }
    }
  });

  it("le pays de destination du petit colis n'est jamais celui du gros colis", () => {
    const a = textOf(buildPackingListPages(small));
    const b = textOf(buildPackingListPages(big));
    expect(a).toContain(clientA.country);
    expect(a).not.toContain(clientB.country);
    expect(b).toContain(clientB.country);
    expect(b).not.toContain(clientA.country);
  });

  it("le pays de destination est relu dans le PDF arabe, distinct de l'origine", async () => {
    const copy = documentCopy("ar");
    const a = flat(await pdfText(buildPackingListPdf({ ...small, locale: "ar" })));
    const b = flat(await pdfText(buildPackingListPdf({ ...big, locale: "ar" })));
    expect(a).toContain(normalize(copy.destination));
    expect(a).toContain(clientA.country);
    expect(b).toContain(clientB.country);
    expect(a).not.toContain(clientB.country);
    expect(b).not.toContain(clientA.country);
    // L'origine (vendeur) est présente sur les deux colis.
    expect(a).toContain(seller.origin!);
    expect(b).toContain(seller.origin!);
  });

  it("un pays de destination inconnu est rendu par un tiret explicite, jamais deviné", () => {
    const copy = documentCopy("fr");
    // Adresse fictive sans pays : seule la ligne de destination est testée.
    const text = textOf(
      buildPackingListPages({ ...small, customerAddress: "Rue Fictive 1, 16000 Alger", customerCountry: "   " }),
    );
    expect(text).toContain(`${copy.destination} · —`);
    expect(text).toContain(`${copy.origin} · ${seller.origin}`);
    expect(text).not.toContain(clientA.country);
  });
});

// ── 4. Unités ────────────────────────────────────────────────────────────────
describe("#200 FM · unités de colisage", () => {
  it("nombre de colis, poids brut et net portent leur unité, par langue", () => {
    for (const locale of LOCALES) {
      const terms = documentTerms(locale);
      const text = textOf(buildPackingListPages({ ...small, locale }));
      expect(text, locale).toContain(terms.packages);
      expect(text, locale).toContain(terms.gross);
      expect(text, locale).toContain("8.250 kg");
      expect(text, locale).toContain("7.000 kg");
      const bigText = textOf(buildPackingListPages({ ...big, locale }));
      expect(bigText, locale).toContain("412.500 kg");
      expect(bigText, locale).toContain("388.000 kg");
    }
  });

  it("les poids du petit colis ne débordent pas sur le gros colis et réciproquement", () => {
    const a = textOf(buildPackingListPages(small));
    const b = textOf(buildPackingListPages(big));
    expect(a).not.toContain("412.500 kg");
    expect(b).not.toContain("8.250 kg");
    expect(a).not.toContain("388.000 kg");
    expect(b).not.toContain("7.000 kg");
  });

  it("poids inconnu : tiret explicite, sans unité accrochée", () => {
    const text = textOf(buildPackingListPages({ ...small, grossWeightKg: null, netWeightKg: null }));
    expect(text).toContain("Poids brut");
    expect(text).toContain("Poids net");
    expect(text).not.toContain("null kg");
    expect(text).not.toContain("undefined");
  });
});

// ── 5. Références ────────────────────────────────────────────────────────────
describe("#200 FM · références du colisage", () => {
  it("numéro de colisage, commande, codes produit et suivi figurent au document", () => {
    for (const locale of LOCALES) {
      const terms = documentTerms(locale);
      const text = textOf(buildPackingListPages({ ...small, locale }));
      expect(text, locale).toContain(small.number);
      expect(text, locale).toContain(small.orderReference);
      expect(text, locale).toContain(terms.order);
      expect(text, locale).toContain(terms.tracking);
      expect(text, locale).toContain(small.trackingNumber!);
      for (const line of small.lines) expect(text, `${locale} ${line.productCode}`).toContain(line.productCode);
    }
  });

  it("le numéro de colisage est distinct de la référence de commande", () => {
    expect(small.number).not.toBe(small.orderReference);
    expect(big.number).not.toBe(big.orderReference);
    expect(small.number).not.toBe(big.number);
  });

  it("le nom de fichier est sûr et propre à chaque colis", () => {
    expect(packingListFilename(small.number)).toBe("packing-list-PL-FM-2026-0001.pdf");
    expect(packingListFilename(big.number)).toBe("packing-list-PL-FM-2026-0002.pdf");
    // Caractères hors [A-Za-z0-9-] retirés : pas de traversée ni d'espace.
    const odd = packingListFilename("PL FM 2026 0001 / A");
    expect(odd).toBe("packing-list-PLFM20260001A.pdf");
    expect(odd).toMatch(/^packing-list-[A-Za-z0-9-]+\.pdf$/);
    expect(packingListFilename("../secret")).not.toContain("..");
  });

  it("le PDF relu porte la référence de commande et le numéro de colisage", async () => {
    const pdf = flat(await pdfText(buildPackingListPdf(big)));
    expect(pdf).toContain(big.number);
    expect(pdf).toContain(big.orderReference);
    expect(pdf).toContain(big.trackingNumber!);
  });
});

// ── 6. Confidentialité entre clients ─────────────────────────────────────────
describe("#200 FM · confidentialité entre clients", () => {
  it("chaque colisage ne porte que son client, son adresse, son transporteur et ses lignes", () => {
    const a = textOf(buildPackingListPages(small));
    const b = textOf(buildPackingListPages(big));
    // Client A uniquement sur le colis A.
    expect(a).toContain(clientA.company);
    expect(a).toContain(clientA.name);
    expect(a).toContain("16000 Alger");
    expect(a).not.toContain(clientB.company);
    expect(a).not.toContain(clientB.name);
    expect(a).not.toContain("20100 Tunis");
    // Client B uniquement sur le colis B.
    expect(b).toContain(clientB.company);
    expect(b).toContain(clientB.name);
    expect(b).toContain("20100 Tunis");
    expect(b).not.toContain(clientA.company);
    expect(b).not.toContain(clientA.name);
    expect(b).not.toContain("16000 Alger");
    // Lignes : aucun code de l'un ne fuit chez l'autre.
    for (const line of small.lines) expect(b).not.toContain(line.productCode);
    for (const line of big.lines) expect(a).not.toContain(line.productCode);
    // Suivi : chaque colis porte le sien.
    expect(a).toContain(small.trackingNumber!);
    expect(a).not.toContain(big.trackingNumber!);
    expect(b).toContain(big.trackingNumber!);
    expect(b).not.toContain(small.trackingNumber!);
  });

  it("le PDF relu de chaque client ne contient rien de l'autre, en arabe aussi", async () => {
    for (const locale of LOCALES) {
      const a = flat(await pdfText(buildPackingListPdf({ ...small, locale })));
      const b = flat(await pdfText(buildPackingListPdf({ ...big, locale })));
      expect(a, `${locale} A≠B`).not.toContain(clientB.company);
      expect(a, `${locale} A≠B`).not.toContain(clientB.country);
      expect(b, `${locale} B≠A`).not.toContain(clientA.company);
      expect(b, `${locale} B≠A`).not.toContain(clientA.country);
      expect(a, `${locale} A porte A`).toContain(clientA.company);
      expect(b, `${locale} B porte B`).toContain(clientB.company);
    }
  });

  it("le colisage ne divulgue aucun prix, montant ni devise", () => {
    for (const locale of LOCALES) {
      const terms = documentTerms(locale);
      for (const data of [small, big]) {
        const text = textOf(buildPackingListPages({ ...data, locale }));
        expect(text, `${locale} prix unitaire`).not.toContain(terms.subtotal);
        // Bloc bancaire réservé aux factures : aucun IBAN, aucune banque.
        expect(text, `${locale} IBAN`).not.toContain(seller.iban!);
        expect(text, `${locale} banque`).not.toContain(seller.bank!);
        expect(text, `${locale} EUR`).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
        expect(text, `${locale} montant`).not.toMatch(/\d+\.\d{2}\s?(EUR|USD|TRY)/);
      }
    }
  });
});
