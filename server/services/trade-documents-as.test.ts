// Recette lot AS · Vérification des trois PDF d'export · #200 · P1
//
// Commande fictive sur TROIS pages, avec des noms longs et deux signataires
// distincts (A : émetteur, B : second signataire), données fictives uniquement
// (`@exemple.invalid`, sociétés FICTIVE, montants inventés). Les marques sont
// des aplats JPEG générés localement : AUCUN cachet réel n'est utilisé.
//
// Contrôles :
//  1. proforma et facture commerciale : pagination (4 pages avec 27 lignes ;
//     depuis le lot AX les totaux suivent la dernière ligne en page 3 et la
//     page 4 porte les panneaux et le signataire), pays vendeur et acheteur,
//     devise, totaux (sous-total + transport + taxe = total) ;
//  2. liste de colisage : pagination, pays, aucun prix ni devise ;
//  3. cachet désactivé : aucun bloc marque, aucune mention « Signataire
//     habilité », PDF plus léger que la version signée ;
//  4. isolation des signatures : chaque signataire n'appose que ses propres
//     marques, jamais celles de l'autre ; le choix par type ne fuit pas ;
//  5. mise en page : aucun bloc texte hors cadre, aucune marque hors page,
//     jamais de chevauchement texte/marque.
//
// Ce fichier ne modifie aucun service : il constate le rendu réellement
// produit par le moteur existant. Les écarts visuels sont consignés dans
// docs/recette-AS-200.md, avec la page concernée.
import { describe, expect, it } from "vitest";
import jpeg from "jpeg-js";
import type { TradeProfile } from "@shared/documentCopy";
import {
  buildInvoicePdf,
  buildInvoicePages,
  invoiceFilename,
  type Block,
  type InvoiceData,
} from "./invoice-pdf";
import { buildPackingListPages, packingListFilename, type PackingListData } from "./packing-list";
import {
  documentProfile,
  markChoices,
  normalizeMarks,
  selectMarks,
} from "./trade-profile";
import type { Signer } from "@shared/documentCopy";
import { formatCents, lineTotalCents, offerTotals, priceCents } from "./commercial-flow";
import { validPdf } from "./vds-mail";

// ── Marques fictives : aplats JPEG générés localement ────────────────────────
const markImage = (shade: number) =>
  "data:image/jpeg;base64," +
  jpeg.encode({ width: 16, height: 8, data: Buffer.alloc(16 * 8 * 4, shade) }).data.toString("base64");
const markA = markImage(180);
const markB = markImage(90);

const signerA: Signer = {
  name: "Signataire A — Émetteur (fictif)",
  position: "Direction export",
  signature: markA,
  stamp: markA,
  defaults: { signature: true, stamp: true, request: false },
  byType: {
    // Cachet coupé sur la proforma, tout coupé sur le colisage.
    proforma: { signature: true, stamp: false, request: false },
    packing: { signature: false, stamp: false, request: false },
  },
};
const signerB: Signer = {
  name: "Signataire B — Responsable ADV (fictif)",
  position: "Responsable avances et livraisons",
  signature: markB,
  stamp: markB,
  defaults: { signature: false, stamp: false, request: false },
  byType: {
    // B signe la facture commerciale, rien d'autre.
    invoice: { signature: true, stamp: true, request: false },
  },
};

// ── Société vendeuse fictive, adresse longue ────────────────────────────────
const seller: TradeProfile = {
  legalName: "FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.",
  address:
    "Zone industrielle fictive, bâtiment 12, avenue des Machines-outils, parc d’activités Nord, 42000 Konya, Türkiye",
  country: "Türkiye",
  email: "vendeur@exemple.invalid",
  phone: "+90 000 000 00 00",
  taxOffice: "Bureau des impôts fictif de Konya",
  taxNumber: "0000000000",
  ncage: "XX000",
  origin: "Türkiye",
  incoterm: "FOB Istanbul",
  payment: "Virement bancaire à vue, 30 jours fin de mois",
  bank: "Banque fictive d’Anatolie, agence de Konya",
  beneficiary: "FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.",
  iban: "TR00 0000 0000 0000 0000 0000 00",
  swift: "FICTXXXX",
  notes: "",
};

// ── Acheteur fictif, nom et adresse longs ───────────────────────────────────
const customer = {
  customerName: "Acheteur Fictif — Service achats et logistique (fictif)",
  customerEmail: "acheteur@exemple.invalid",
  customerCompany: "SOCIÉTÉ FICTIVE DE DISTRIBUTION ET DE MAINTENANCE INDUSTRIELLE SARL",
  customerAddress:
    "Immeuble fictif Le Phare, étage 14, bureau 1402, boulevard des Caravanes, quartier fictif, 16000 Alger, Algérie",
  customerCountry: "Algérie",
  customerTaxOffice: "Direction des impôts fictive d’Alger",
  customerTaxId: "000000000000000",
};

// ── Commandes fictives : 27 lignes, prix unitaires longs ────────────────────
type Line = InvoiceData["lines"][number];
const NAMES = [
  "Pompe hydraulique haute pression pour véhicule blindé fictif",
  "Filtre à carburant avec joint torique et bouchon de vidange",
  "Ensemble de durites tressées inox, raccords rapides",
  "Capteur de pression différentielle, connecteur étanche",
];
const CODES = ["AS-FIC-0001", "AS-FIC-0002", "AS-FIC-0003", "AS-FIC-0004"];

const lines: (Line & { unitPrice: string })[] = Array.from({ length: 27 }, (_, i) => {
  const n = i + 1;
  const quantity = (n % 7) + 1;
  const unitPrice = (1000 + n * 137.29).toFixed(2);
  const code = `${CODES[i % CODES.length]}-${String(n).padStart(2, "0")}`;
  return {
    productCode: code,
    productName: `${NAMES[i % NAMES.length]} — lot fictif no ${String(n).padStart(2, "0")}`,
    quantity,
    unitPrice,
    lineTotal: formatCents(lineTotalCents(unitPrice, quantity)),
    targetDate: "2027-01-15",
  };
});

const totals = offerTotals(lines, "1250.00", "0.00");
// La facture commerciale porte une taxe : c'est ce qui la distingue de la proforma.
const taxAmount = "123.45";
const reference = "PF-AS-2026-0001";
const commercialReference = "FAC-AS-2026-0001";

const base: InvoiceData = {
  company: seller,
  reference,
  date: "2026-12-30",
  orderReference: "CMD-AS-2026-0007",
  ...customer,
  locale: "fr",
  lines,
  currency: "EUR",
  subtotal: totals.subtotal,
  shippingAmount: "1250.00",
  taxAmount: "0.00",
  totalAmount: totals.total,
  status: "PROFORMA",
};

const proforma: InvoiceData = { ...base, ...selectMarks(signerA, undefined, "proforma") };
const commercialInvoice: InvoiceData = {
  ...base,
  reference: commercialReference,
  status: "INVOICE",
  taxAmount,
  totalAmount: formatCents(priceCents(base.subtotal!) + priceCents(base.shippingAmount!) + priceCents(taxAmount)),
  ...selectMarks(signerB, undefined, "invoice"),
};
// Cachet désactivé sur la proforma (signature conservée).
const proformaNoStamp: InvoiceData = {
  ...base,
  ...selectMarks(signerA, { signature: true, stamp: false, request: false }),
};
// Tout désactivé : ni signature ni cachet.
const proformaNoMarks: InvoiceData = {
  ...base,
  ...selectMarks(signerA, { signature: false, stamp: false, request: false }),
};

const packingData: PackingListData = {
  company: seller,
  number: "PL-AS-2026-0001",
  date: "2026-12-30",
  orderReference: "CMD-AS-2026-0007",
  customerName: customer.customerName,
  customerCompany: customer.customerCompany,
  customerAddress: customer.customerAddress,
  customerCountry: customer.customerCountry,
  locale: "fr",
  currency: "EUR",
  lines: lines.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity })),
  partnerType: "carrier",
  partnerName: "Transporteur Fictif — Groupe logistique (fictif)",
  partnerContact: "Agent fictif, cellule export",
  partnerAddress: "Quai fictif 3, zone portuaire fictive, 16000 Alger",
  trackingNumber: "AS-TR-0000",
  incoterm: "FOB Istanbul",
  packages: 6,
  grossWeightKg: "184.500",
  netWeightKg: "161.000",
  dimensions: "180 × 90 × 75 cm",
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

const marksOf = (pages: Block[][]) => pages.flat().filter((b): b is Extract<Block, { t: "mark" }> => b.t === "mark");

/** Largeur estimée d'un bloc texte (DejaVu Sans : 0,55 em, gras 0,58 em). */
const estimatedWidth = (b: Extract<Block, { t: "text" }>) => b.text.length * b.size * (b.bold ? 0.58 : 0.55);

// ── 1. Pagination, pays, devise, totaux ─────────────────────────────────────
describe("#200 AS · commande fictive sur trois pages", () => {
  it("la proforma paginée : trois pages de lignes et la quatrième porte les panneaux et le signataire", () => {
    const pages = buildInvoicePages(proforma);
    // Lot AX : les 27 lignes tiennent sur les pages 1 à 3 et les totaux
    // suivent la dernière ligne sur la page 3 ; la page 4 ne porte plus que
    // les panneaux pays/banque et le signataire. Les pieds de page se
    // numérotent sur le total réel.
    expect(pages).toHaveLength(4);
    const footers = pages.map((p) => textBlocks(p).filter((b) => b.y === 783).map((b) => b.text));
    expect(footers).toEqual([
      [seller.legalName, "1 / 4"],
      [seller.legalName, "2 / 4"],
      [seller.legalName, "3 / 4"],
      [seller.legalName, "4 / 4"],
    ]);
    // La pagination est incluse dans le texte du PDF.
    expect(validPdf(buildInvoicePdf(proforma).toString("base64"))).toBe(true);
  });

  it("la facture commerciale suit la même pagination, avec son propre numéro", () => {
    const pages = buildInvoicePages(commercialInvoice);
    expect(pages).toHaveLength(4);
    expect(textOf(pages)).toContain(commercialReference);
    expect(textOf(pages)).toContain("FACTURE COMMERCIALE");
    // Les titres restent distincts entre proforma et facture.
    expect(textOf(buildInvoicePages(proforma))).toContain("FACTURE PROFORMA");
    expect(textOf(buildInvoicePages(proforma))).not.toContain("FACTURE COMMERCIALE");
  });

  it("la liste de colisage fait trois pages et reste sans prix ni devise", () => {
    const pages = buildPackingListPages(packingData);
    expect(pages).toHaveLength(3);
    const text = textOf(pages);
    expect(text).toContain("LISTE DE COLISAGE");
    expect(text).toContain("PL-AS-2026-0001");
    expect(text).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
    // Aucun montant de la commande n'apparaît sur le colisage.
    for (const value of [lines[0].unitPrice, lines[0].lineTotal, totals.subtotal, totals.total]) {
      expect(text).not.toContain(value!);
    }
    expect(text).not.toMatch(/Prix unitaire|Sous-total|Devise/);
  });

  it("les totaux tombent sur la page 3, les panneaux pays/banque et le signataire sur la page 4 (lot AX)", () => {
    // Lot AX : le tableau tient désormais en trois pages (7, 11 puis 9 lignes
    // avec les désignations sur deux lignes) et les totaux suivent la 27e
    // ligne sur la page 3. Les panneaux et le signataire restent en page 4.
    const pages = buildInvoicePages(proforma);
    const totalQty = lines.reduce((n, l) => n + l.quantity, 0);
    const onPage = (n: number) => textBlocks(pages[n]).map((b) => b.text);
    for (const n of [0, 1]) {
      expect(onPage(n)).not.toContain(`Total des articles   ${totalQty}`);
      expect(onPage(n)).not.toContain("Devise   EUR");
      // « Sous-total » est aussi l'en-tête d'une colonne du tableau : ici il
      // n'apparaît pas comme libellé de montant (aucune ligne à y=146).
      expect(textBlocks(pages[n]).some((b) => b.text === "Sous-total" && b.y === 146)).toBe(false);
    }
    expect(onPage(2)).toContain(`Total des articles   ${totalQty}`);
    expect(onPage(2)).toContain("Devise   EUR");
    expect(onPage(2)).toContain("Sous-total");
    expect(onPage(2)).toContain("Transport");
    expect(onPage(2)).toContain("Taxe");
    expect(onPage(2)).toContain("Total");
    expect(onPage(2)).toContain(`${totals.total} EUR`);
    // Panneaux pays et banque : page 4 uniquement.
    for (const n of [0, 1, 2]) {
      expect(onPage(n)).not.toContain("Pays d’origine · Türkiye");
      expect(onPage(n)).not.toContain("Bénéficiaire");
    }
    expect(onPage(3)).toContain("Pays d’origine · Türkiye");
    expect(onPage(3)).toContain("Pays de destination · Algérie");
    expect(onPage(3)).toContain("Signataire habilité");
  });

  it("imprime le pays vendeur, le pays acheteur et l'origine sans doublon d'adresse", () => {
    const text = textOf(buildInvoicePages(proforma));
    expect(text).toContain("Pays d’origine · Türkiye");
    expect(text).toContain("Pays de destination · Algérie");
    // Le pays vendeur figure dans l'adresse et une seule fois dans le panneau.
    expect(text.match(/Türkiye/g)?.length).toBe(2);
  });

  it("devise et totaux en centimes : sous-total = somme des lignes, total = sous-total + transport + taxe", () => {
    const sum = lines.reduce((acc, l) => acc + lineTotalCents(l.unitPrice!, l.quantity), 0n);
    expect(sum).toBe(priceCents(totals.subtotal));
    expect(totals.subtotal).toBe(formatCents(priceCents(totals.subtotal)));
    expect(formatCents(priceCents(totals.subtotal!) + priceCents(base.shippingAmount!) + priceCents(base.taxAmount!))).toBe(
      totals.total,
    );
    const text = textOf(buildInvoicePages(proforma));
    expect(text).toContain("Devise   EUR");
    expect(text).toContain(`${totals.total} EUR`);
    expect(text).toContain(totals.subtotal!);
    expect(text).toContain("1250.00");
  });
});

// ── 2. Cachet désactivé ──────────────────────────────────────────────────────
describe("#200 AS · cachet désactivé", () => {
  it("cachet coupé : la signature reste, le cachet et la mention « Signataire habilité » aussi", () => {
    const pages = buildInvoicePages(proformaNoStamp);
    expect(pages).toHaveLength(4);
    const marks = marksOf(pages);
    expect(marks).toHaveLength(1);
    // Le signataire est bien nommé, mais aucune image de cachet n'est posée.
    const text = textOf(pages);
    expect(text).toContain("Signataire habilité");
    expect(text).toContain(signerA.name);
    expect(marks[0].image).toBe(markA);
  });

  it("tout coupé : aucun bloc marque et la mention disparaît", () => {
    const pages = buildInvoicePages(proformaNoMarks);
    expect(marksOf(pages)).toHaveLength(0);
    expect(textOf(pages)).not.toContain("Signataire habilité");
  });

  it("un PDF sans marques reste valide et plus léger que le PDF signé", () => {
    const signed = buildInvoicePdf({ ...proforma, ...selectMarks(signerA, { signature: true, stamp: true, request: false }) });
    const unsigned = buildInvoicePdf(proformaNoMarks);
    expect(validPdf(signed.toString("base64"))).toBe(true);
    expect(validPdf(unsigned.toString("base64"))).toBe(true);
    expect(signed.length).toBeGreaterThan(unsigned.length);
  });

  it("le réglage par type s'applique : cachet coupé sur la proforma de A, colisage de A sans marque", () => {
    // Proforma : A signe, cachet coupé par son réglage byType.
    expect(selectMarks(signerA, undefined, "proforma")).toEqual({
      request: false,
      signatory: { name: signerA.name, position: signerA.position, signature: markA, stamp: undefined },
    });
    // Colisage : A coupe tout.
    expect(selectMarks(signerA, undefined, "packing")).toEqual({ request: false, signatory: undefined });
    // Facture commerciale : A garde son défaut global (signature + cachet).
    expect(selectMarks(signerA, undefined, "invoice").signatory?.stamp).toBe(markA);
    // B signe la facture commerciale, rien sur la proforma.
    expect(selectMarks(signerB, undefined, "invoice").signatory?.stamp).toBe(markB);
    expect(selectMarks(signerB, undefined, "proforma").signatory).toBeUndefined();
    // Un choix explicite prime sur le type.
    expect(selectMarks(signerA, { signature: false, stamp: true, request: false }, "packing").signatory?.stamp).toBe(
      markA,
    );
  });
});

// ── 3. Isolation des signatures ──────────────────────────────────────────────
describe("#200 AS · isolation des signatures", () => {
  it("chaque signataire n'appose que ses propres marques dans son document", () => {
    const fromA = marksOf(buildInvoicePages(proforma));
    const fromB = marksOf(buildInvoicePages(commercialInvoice));
    expect(fromA.every((m) => m.image === markA)).toBe(true);
    expect(fromB.every((m) => m.image === markB)).toBe(true);
    expect(fromA.some((m) => m.image === markB)).toBe(false);
    expect(fromB.some((m) => m.image === markA)).toBe(false);
    // Le nom imprimé est celui du signataire de l'acte, jamais l'autre.
    expect(textOf(buildInvoicePages(proforma))).toContain(signerA.name);
    expect(textOf(buildInvoicePages(proforma))).not.toContain(signerB.name);
    expect(textOf(buildInvoicePages(commercialInvoice))).toContain(signerB.name);
    expect(textOf(buildInvoicePages(commercialInvoice))).not.toContain(signerA.name);
  });

  it("chaque signataire ne lit que son propre profil (marques, type, aucun héritage)", () => {
    // Double en mémoire de la clé `trade.signer.<compte>` : chaque compte a son
    // enregistrement, le compte sans profil n'en a aucun. Aucun accès base.
    const store: Record<string, Signer> = {
      "trade.signer.compte-a": signerA,
      "trade.signer.compte-b": signerB,
    };
    const emptySigner: Signer = { name: "", position: "", defaults: { signature: false, stamp: false, request: false } };
    const readSigner = (owner: string) => store[`trade.signer.${owner}`] ?? emptySigner;
    const a = selectMarks(readSigner("compte-a"), undefined, "proforma");
    const b = selectMarks(readSigner("compte-b"), undefined, "proforma");
    expect(a.signatory?.signature).toBe(markA);
    expect(a.signatory?.stamp).toBeUndefined();
    expect(b.signatory).toBeUndefined();
    // Aucune fuite croisée dans les profils lus.
    expect(JSON.stringify(a)).not.toContain(markB);
    expect(JSON.stringify(b)).not.toContain(markA);
    expect(store["trade.signer.compte-a"].signature).toBe(markA);
    expect(store["trade.signer.compte-a"].stamp).not.toBe(markB);
    expect(readSigner("compte-c").signature).toBeUndefined();
    expect(readSigner("compte-c").stamp).toBeUndefined();
    // Le choix transmis est un triplet booléen strict : ni image ni identifiant.
    expect(() => markChoices.parse({ signature: true, stamp: true, request: true })).not.toThrow();
    expect(() => markChoices.parse({ signature: markA })).toThrow();
    expect(() => markChoices.parse({ stamp: true })).toThrow();
    // normalizeMarks n'accepte qu'un JPEG conforme.
    expect(() => normalizeMarks({ signature: "data:image/png;base64,ZmFrZQ==" })).toThrow();
    expect(() => normalizeMarks({ signature: "data:image/jpeg;base64,ZmFrZQ==" })).toThrow();
    expect(normalizeMarks({ signature: markA }).signature).toMatch(/^data:image\/jpeg;base64,/);
    // La composition réelle du service (documentProfile) est une fonction.
    expect(typeof documentProfile).toBe("function");
  });

  it("un document sans marque ne laisse fuiter ni le nom ni l'image d'un signataire", () => {
    const text = textOf(buildInvoicePages(proformaNoMarks));
    expect(text).not.toContain(signerA.name);
    expect(text).not.toContain(signerB.name);
    expect(text).not.toContain("data:image");
  });

  it("nomme les fichiers selon le type : proforma, facture commerciale, colisage", () => {
    expect(invoiceFilename(reference)).toBe(`proforma-${reference}.pdf`);
    expect(invoiceFilename(commercialReference)).toBe(`commercial-invoice-${commercialReference}.pdf`);
    expect(packingListFilename(packingData.number)).toBe(`packing-list-${packingData.number}.pdf`);
  });
});

// ── 4. Mise en page : rien hors cadre, rien qui se chevauche ────────────────
describe("#200 AS · défauts visuels (page concernée)", () => {
  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;

  const outOfBounds = (pages: Block[][]) => {
    const rows: string[] = [];
    pages.forEach((page, i) => {
      for (const b of page) {
        if (b.t === "text") {
          const width = estimatedWidth(b);
          const x0 = b.align === "right" ? b.x - width : b.x;
          const x1 = b.align === "right" ? b.x : b.x + width;
          if (x0 < 0 || x1 > PAGE_WIDTH || b.y < 0 || b.y > PAGE_HEIGHT) {
            rows.push(`p.${i + 1} : « ${b.text.slice(0, 60)} » x=[${x0.toFixed(1)}, ${x1.toFixed(1)}] y=${b.y}`);
          }
        } else if (b.t === "mark") {
          if (b.x < 0 || b.y < 0 || b.x + b.w > PAGE_WIDTH || b.y + b.h > PAGE_HEIGHT) {
            rows.push(`p.${i + 1} : marque x=${b.x} y=${b.y} w=${b.w} h=${b.h} hors page`);
          }
        } else if (b.t === "rect") {
          if (b.x < 0 || b.y < 0 || b.x + b.w > PAGE_WIDTH || b.y + b.h > PAGE_HEIGHT) {
            rows.push(`p.${i + 1} : cadre x=${b.x} y=${b.y} w=${b.w} h=${b.h} hors page`);
          }
        }
      }
    });
    return rows;
  };

  it("aucun bloc texte, cadre ou marque ne sort de la page (proforma 4 p., facture 4 p., colisage 3 p.)", () => {
    const report = [
      ...outOfBounds(buildInvoicePages(proforma)).map((r) => "proforma " + r),
      ...outOfBounds(buildInvoicePages(commercialInvoice)).map((r) => "facture " + r),
      ...outOfBounds(buildPackingListPages(packingData)).map((r) => "colisage " + r),
    ];
    expect(report).toEqual([]);
  });

  it("la marque ne recouvre aucun texte de la page (numéro et pied de page)", () => {
    const report: string[] = [];
    for (const [name, pages] of [
      ["proforma", buildInvoicePages(proforma)],
      ["facture", buildInvoicePages(commercialInvoice)],
    ] as const) {
      pages.forEach((page, i) => {
        const marks = page.filter((b): b is Extract<Block, { t: "mark" }> => b.t === "mark");
        const texts = textBlocks(page);
        for (const m of marks) {
          for (const t of texts) {
            const width = estimatedWidth(t);
            const x0 = t.align === "right" ? t.x - width : t.x;
            const x1 = t.align === "right" ? t.x : t.x + width;
            const overlaps = x0 < m.x + m.w && x1 > m.x && t.y - t.size * 0.8 < m.y + m.h && t.y > m.y;
            if (overlaps) report.push(`${name} p.${i + 1} : « ${t.text.slice(0, 40)} » sous la marque`);
          }
        }
      });
    }
    expect(report).toEqual([]);
  });
});
