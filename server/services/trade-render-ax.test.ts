// Recette lot AX · Relire les PDF export · #200 · P1
//
// Relecture du rendu réel de TROIS documents d'export — proforma, facture
// commerciale, liste de colisage — dans QUATRE langues (TR, EN, FR, AR), sur
// une commande FICTIVE de 27 lignes, avec DEUX vendeurs fictifs (V1 et V2)
// et deux signataires distincts (A émetteur, B responsable ADV).
//
// Données fictives uniquement : domaines `@exemple.invalid`, sociétés
// « FICTIVE », montants inventés, aplats JPEG générés localement. AUCUN cachet
// réel, aucun envoi, aucun accès base ou production.
//
// Ce fichier ne modifie aucun service : il constate ce que le moteur existant
// imprime réellement (blocs `buildInvoicePages` ET texte relu du PDF par
// `pdf-parse`) et écrit des aperçus fictifs sous D:\Codex-Semel\output\AX
// (jamais dans Git : dossier hors dépôt). Les constats et anomalies sont
// consignés dans docs/recette-AX.md, page par page.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import jpeg from "jpeg-js";
import { PDFParse } from "pdf-parse";
import { describe, expect, it } from "vitest";
import type { Signer, TradeProfile } from "@shared/documentCopy";
import {
  buildInvoicePdf,
  buildInvoicePages,
  invoiceFilename,
  type Block,
  type InvoiceData,
} from "./invoice-pdf";
import { buildPackingListPages, buildPackingListPdf, packingListFilename, type PackingListData } from "./packing-list";
import { markChoices, normalizeMarks, selectMarks } from "./trade-profile";
import { formatCents, lineTotalCents, offerTotals, priceCents } from "./commercial-flow";
import { validPdf } from "./vds-mail";

// ── Aperçus fictifs : hors dépôt, aucun PDF dans Git ─────────────────────────
const PREVIEW_DIR = "D:\\Codex-Semel\\output\\AX";
mkdirSync(PREVIEW_DIR, { recursive: true });
const preview = (name: string, pdf: Buffer) => {
  writeFileSync(join(PREVIEW_DIR, name), pdf);
  return join(PREVIEW_DIR, name);
};

// ── Marques fictives : aplats JPEG générés localement ────────────────────────
const markImage = (shade: number) =>
  "data:image/jpeg;base64," +
  jpeg.encode({ width: 16, height: 8, data: Buffer.alloc(16 * 8 * 4, shade) }).data.toString("base64");
const markA = markImage(180);
const markB = markImage(90);

// ── Signataires fictifs ──────────────────────────────────────────────────────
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

// ── Deux vendeurs fictifs, adresses longues ──────────────────────────────────
const sellerV1: TradeProfile = {
  legalName: "FICTIVE TRADING ET DISTRIBUTION INDUSTRIELLE A.Ş.",
  address:
    "Zone industrielle fictive, bâtiment 12, avenue des Machines-outils, parc d’activités Nord, 42000 Konya, Türkiye",
  country: "Türkiye",
  email: "vendeur1@exemple.invalid",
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

const sellerV2: TradeProfile = {
  legalName: "FICTIVE MACHINES ET COMPOSANTS MARITIMES LTD. ŞTİ.",
  address:
    "Quai fictif no 7, zone franche maritime, boulevard des Chantiers, 35000 Izmir, Türkiye",
  country: "Türkiye",
  email: "vendeur2@exemple.invalid",
  phone: "+90 000 000 00 02",
  taxOffice: "Bureau des impôts fictif d’Izmir",
  taxNumber: "0000000002",
  ncage: "XX002",
  origin: "Türkiye",
  incoterm: "CIF Alger",
  payment: "Crédit documentaire irrévocable à vue, banque fictive",
  bank: "Banque fictive de la mer Égée, agence d’Izmir",
  beneficiary: "FICTIVE MACHINES ET COMPOSANTS MARITIMES LTD. ŞTİ.",
  iban: "TR00 0000 0000 0000 0000 0000 02",
  swift: "FICTYYYY",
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

// ── Commandes fictives : 27 lignes ──────────────────────────────────────────
type Line = InvoiceData["lines"][number];
const NAMES = [
  "Pompe hydraulique haute pression pour véhicule blindé fictif",
  "Filtre à carburant avec joint torique et bouchon de vidange",
  "Ensemble de durites tressées inox, raccords rapides",
  "Capteur de pression différentielle, connecteur étanche",
];
const CODES = ["AX-FIC-0001", "AX-FIC-0002", "AX-FIC-0003", "AX-FIC-0004"];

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
const taxAmount = "123.45";
const reference = "PF-AX-2026-0001";
const commercialReference = "FAC-AX-2026-0001";
const packingReference = "PL-AX-2026-0001";

const base: InvoiceData = {
  company: sellerV1,
  reference,
  date: "2026-12-30",
  orderReference: "CMD-AX-2026-0007",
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
  totalAmount: formatCents(
    priceCents(base.subtotal!) + priceCents(base.shippingAmount!) + priceCents(taxAmount),
  ),
  ...selectMarks(signerB, undefined, "invoice"),
};
const proformaNoStamp: InvoiceData = {
  ...base,
  ...selectMarks(signerA, { signature: true, stamp: false, request: false }),
};
const proformaNoMarks: InvoiceData = {
  ...base,
  ...selectMarks(signerA, { signature: false, stamp: false, request: false }),
};

const packingData: PackingListData = {
  company: sellerV1,
  number: packingReference,
  date: "2026-12-30",
  orderReference: "CMD-AX-2026-0007",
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
  trackingNumber: "AX-TR-0000",
  incoterm: "FOB Istanbul",
  packages: 6,
  grossWeightKg: "184.500",
  netWeightKg: "161.000",
  dimensions: "180 × 90 × 75 cm",
};

// ── Quatre langues de relecture ──────────────────────────────────────────────
const LOCALES = ["tr", "en", "fr", "ar"] as const;
type Locale = (typeof LOCALES)[number];

/** Titres attendus, tels que `documentTerms` les imprime par langue. */
const titles: Record<Locale, { proforma: string; invoice: string; packing: string }> = {
  tr: { proforma: "PROFORMA FATURA", invoice: "TİCARİ FATURA", packing: "ÇEKİ LİSTESİ" },
  en: { proforma: "PROFORMA INVOICE", invoice: "COMMERCIAL INVOICE", packing: "PACKING LIST" },
  fr: { proforma: "FACTURE PROFORMA", invoice: "FACTURE COMMERCIALE", packing: "LISTE DE COLISAGE" },
  ar: { proforma: "فاتورة أولية", invoice: "فاتورة تجارية", packing: "قائمة التعبئة" },
};
/** Libellés des deux champs distincts (origine / destination) par langue. */
const fieldLabels: Record<Locale, { origin: string; destination: string }> = {
  tr: { origin: "Menşe ülke", destination: "Varış ülkesi" },
  en: { origin: "Country of origin", destination: "Country of destination" },
  fr: { origin: "Pays d’origine", destination: "Pays de destination" },
  ar: { origin: "بلد المنشأ", destination: "بلد الوجهة" },
};
/** Intitulé du bloc signataire par langue. */
const authorized: Record<Locale, string> = {
  tr: "Yetkili imza",
  en: "Authorized signatory",
  fr: "Signataire habilité",
  ar: "المفوض بالتوقيع",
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

/** Largeur estimée d'un bloc texte (DejaVu Sans : 0,55 em, gras 0,58 em). */
const estimatedWidth = (b: Extract<Block, { t: "text" }>) => b.text.length * b.size * (b.bold ? 0.58 : 0.55);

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

/** Page de la dernière ligne imprimée (code de la 27e ligne). */
const lastLinePage = (pages: Block[][]) => {
  const code = lines[26].productCode;
  const i = pages.findIndex((p) => textBlocks(p).some((b) => b.text.includes(code)));
  return i + 1;
};

// ── 1. Proforma, facture, colisage dans les quatre langues ──────────────────
describe("#200 AX · proforma, facture commerciale et colisage en TR, EN, FR, AR", () => {
  for (const locale of LOCALES) {
    it(`${locale} : les trois documents portent leur titre, leurs champs pays et restent valides`, async () => {
      const pro = buildInvoicePdf({ ...proforma, locale });
      const inv = buildInvoicePdf({ ...commercialInvoice, locale });
      const pack = buildPackingListPdf({ ...packingData, locale });

      // Aperçus fictifs hors dépôt (aucun PDF dans Git).
      preview(`proforma-${locale}.pdf`, pro);
      preview(`commercial-invoice-${locale}.pdf`, inv);
      preview(`packing-list-${locale}.pdf`, pack);
      for (const pdf of [pro, inv, pack]) expect(validPdf(pdf.toString("base64"))).toBe(true);

      const proText = await pdfText(pro);
      const invText = await pdfText(inv);
      const packText = await pdfText(pack);

      expect(proText).toContain(titles[locale].proforma);
      expect(invText).toContain(titles[locale].invoice);
      expect(packText).toContain(titles[locale].packing);
      // Titres distincts : la proforma ne porte jamais le titre de la facture.
      expect(proText).not.toContain(titles[locale].invoice);
      expect(invText).not.toContain(titles[locale].proforma);

      // Pays : origine des marchandises et destination de l'acheteur, dans la
      // langue demandée. En arabe, l'extraction rend la ligne en ordre visuel.
      const line = (label: string, value: string) =>
        locale === "ar" ? `${value} · ${label}` : `${label} · ${value}`;
      for (const text of [proText, invText, packText]) {
        expect(text).toContain(fieldLabels[locale].origin);
        expect(text).toContain(fieldLabels[locale].destination);
        expect(text).toContain(line(fieldLabels[locale].origin, "Türkiye"));
        expect(text).toContain(line(fieldLabels[locale].destination, "Algérie"));
      }
    });

    it(`${locale} : en-tête répété sur chaque page, dernière ligne (27) imprimée`, async () => {
      const pro = buildInvoicePages({ ...proforma, locale });
      const inv = buildInvoicePages({ ...commercialInvoice, locale });
      const pack = buildPackingListPages({ ...packingData, locale });

      for (const [name, pages, title] of [
        ["proforma", pro, titles[locale].proforma],
        ["facture", inv, titles[locale].invoice],
        ["colisage", pack, titles[locale].packing],
      ] as const) {
        // En-tête (bandeau + titre + numéro) réimprimé sur chaque page.
        pages.forEach((page, i) => {
          const texts = textBlocks(page).map((b) => b.text);
          expect(texts, `${name} ${locale} p.${i + 1} titre`).toContain(title);
          expect(texts, `${name} ${locale} p.${i + 1} pied`).toContain(`${i + 1} / ${pages.length}`);
          expect(texts, `${name} ${locale} p.${i + 1} société`).toContain(sellerV1.legalName);
        });
        // Dernière ligne (27) présente, avec son code.
        expect(textOf(pages)).toContain(lines[26].productCode);
        expect(lastLinePage(pages)).toBeGreaterThanOrEqual(1);
        expect(lastLinePage(pages)).toBeLessThanOrEqual(pages.length);
      }
    });
  }

  it("constat arabe : libellés traduits mais direction, dates et « · » restent en lecture gauche-droite", async () => {
    // Le moteur imprime en arabe les libellés (titre, en-têtes de colonnes,
    // champs pays) mais sans façonnement ni direction RTL : la ligne de date
    // et les séparateurs « · » sont rendus à l'envers dans l'extraction.
    // On le constate tel quel (aucune correction ici).
    const text = await pdfText(buildInvoicePdf({ ...proforma, locale: "ar" }));
    expect(text).toContain("فاتورة أولية");
    // Date rendue en ordre visuel inversé : « 30-12-2026 » au lieu de 2026-12-30.
    expect(text).toContain("30-12-2026");
    expect(text).not.toContain("2026-12-30");
    // Ligne pays : le « · » se place devant le libellé (« Türkiye · بلد المنشأ »).
    expect(text).toContain("Türkiye · بلد المنشأ");
    // La ligne française « Pays d'origine · Türkiye » n'existe pas en arabe.
    expect(text).not.toContain("Pays d’origine · Türkiye");
  });

  it("pagination après correction : totaux et signataire sur la page 3, page 4 sans aucune ligne", () => {
    // 27 lignes, désignations sur deux lignes : 7 puis 11 puis 9 lignes.
    const pro = buildInvoicePages(proforma);
    const inv = buildInvoicePages(commercialInvoice);
    expect(pro).toHaveLength(4);
    expect(inv).toHaveLength(4);
    const codesOn = (pages: Block[][], i: number) =>
      textBlocks(pages[i]).filter((b) => b.text.startsWith("AX-FIC-")).map((b) => b.text);
    for (const pages of [pro, inv]) {
      expect(codesOn(pages, 0)).toHaveLength(7);
      expect(codesOn(pages, 1)).toHaveLength(11);
      expect(codesOn(pages, 2)).toHaveLength(9);
      expect([...codesOn(pages, 0), ...codesOn(pages, 1), ...codesOn(pages, 2)]).toEqual(
        lines.map((l) => l.productCode),
      );
      // La 27e ligne et les totaux sont sur la page 3.
      expect(codesOn(pages, 2).at(-1)).toBe(lines[26].productCode);
      const p3 = textBlocks(pages[2]).map((b) => b.text);
      expect(p3).toContain("Total des articles   111");
      expect(p3).toContain("Devise   EUR");
      expect(p3).toContain("Sous-total");
      expect(p3).toContain("Total");
      expect(p3).toContain(`${pages === pro ? totals.total : commercialInvoice.totalAmount} EUR`);
      // Aucune ligne, aucun total sur la page 4 : panneaux + signataire seuls.
      expect(codesOn(pages, 3)).toHaveLength(0);
      const p4 = textBlocks(pages[3]).map((b) => b.text);
      expect(p4).not.toContain("Total des articles   111");
      expect(p4).not.toContain("Devise   EUR");
    }
    // Le colisage : 27 lignes en deux pages (12 puis 15), page 3 sans ligne.
    const packPages = buildPackingListPages(packingData);
    expect(packPages).toHaveLength(3);
    expect(codesOn(packPages, 0)).toHaveLength(12);
    expect(codesOn(packPages, 1)).toHaveLength(15);
    expect([...codesOn(packPages, 0), ...codesOn(packPages, 1)]).toEqual(lines.map((l) => l.productCode));
    expect(codesOn(packPages, 1).at(-1)).toBe(lines[26].productCode);
    expect(codesOn(packPages, 2)).toEqual([]);
    const body = textBlocks(packPages[2]).filter((b) => b.y < 760);
    expect(Math.max(...body.map((b) => b.y))).toBeLessThan(400);
  });

  it("page de continuation : en-tête réduit (bandeau, titre, numéro), sans ligne de dates", () => {
    const pages = buildInvoicePages(proforma);
    for (const i of [1, 2, 3]) {
      const texts = textBlocks(pages[i]).map((b) => b.text);
      expect(texts).toContain("SEMEL");
      expect(texts).toContain("FACTURE PROFORMA");
      expect(texts).toContain(reference);
      // La ligne de dates n'est imprimée que sur la première page.
      expect(texts.some((t) => t.startsWith("Date   "))).toBe(false);
      expect(texts.some((t) => t.startsWith("Commande   "))).toBe(false);
    }
    const first = textBlocks(pages[0]).map((b) => b.text);
    expect(first.some((t) => t.startsWith("Date   "))).toBe(true);
    expect(first.some((t) => t.startsWith("Commande   "))).toBe(true);
  });

  it("la facture commerciale porte sa taxe, la proforma non : totaux recalculés en centimes", () => {
    const proText = textOf(buildInvoicePages(proforma));
    const invText = textOf(buildInvoicePages(commercialInvoice));
    expect(proText).toContain(`${totals.total} EUR`);
    expect(invText).toContain(`${commercialInvoice.totalAmount} EUR`);
    expect(commercialInvoice.totalAmount).not.toBe(totals.total);
    expect(formatCents(priceCents(commercialInvoice.subtotal!) + priceCents(commercialInvoice.shippingAmount!) + priceCents(commercialInvoice.taxAmount!))).toBe(
      commercialInvoice.totalAmount,
    );
    const sum = lines.reduce((acc, l) => acc + lineTotalCents(l.unitPrice!, l.quantity), 0n);
    expect(sum).toBe(priceCents(totals.subtotal));
    expect(textOf(buildInvoicePages(proforma))).toContain("1250.00");
  });

  it("aucun prix, montant ni devise sur la liste de colisage, dans les quatre langues", async () => {
    for (const locale of LOCALES) {
      const pack = buildPackingListPdf({ ...packingData, locale });
      const text = await pdfText(pack);
      // Aucun montant de la commande n'apparaît, quelle que soit la langue.
      for (const value of [
        lines[0].unitPrice,
        lines[0].lineTotal,
        lines[26].unitPrice,
        lines[26].lineTotal,
        totals.subtotal,
        totals.total,
        commercialInvoice.totalAmount!,
      ]) {
        expect(text, `${locale} montant ${value}`).not.toContain(value!);
      }
      // Ni code devise, ni intitulé de prix. Le libellé de devise n'est pas
      // imprimé sur le colisage (`!pack && data.currency`).
      expect(text, `${locale} devise`).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
      const packPages = buildPackingListPages({ ...packingData, locale });
      const blocks = textOf(packPages);
      expect(blocks).not.toContain("Devise");
      expect(blocks).not.toContain("Prix unitaire");
      expect(blocks).not.toContain("Sous-total");
    }
  });
});

// ── 2. Deux vendeurs fictifs : les sociétés ne se mélangent pas ──────────────
describe("#200 AX · deux vendeurs fictifs", () => {
  const proV1 = proforma;
  const proV2: InvoiceData = { ...proforma, company: sellerV2, reference: "PF-AX-2026-0002" };
  const invV2: InvoiceData = { ...commercialInvoice, company: sellerV2, reference: "FAC-AX-2026-0002" };
  const packV2: PackingListData = { ...packingData, company: sellerV2, number: "PL-AX-2026-0002" };

  it("chaque document porte la société de son vendeur, jamais celle de l'autre", () => {
    // Rendu en blocs (rapide) : le texte du PDF est déjà couvert par les
    // contrôles par langue. Ici on compare les sociétés, banque et IBAN.
    for (const locale of LOCALES) {
      preview(`proforma-vendeur2-${locale}.pdf`, buildInvoicePdf({ ...proV2, locale }));
      preview(`commercial-invoice-vendeur2-${locale}.pdf`, buildInvoicePdf({ ...invV2, locale }));
      preview(`packing-list-vendeur2-${locale}.pdf`, buildPackingListPdf({ ...packV2, locale }));

      const texts = {
        proV1: textOf(buildInvoicePages({ ...proV1, locale })),
        proV2: textOf(buildInvoicePages({ ...proV2, locale })),
        invV2: textOf(buildInvoicePages({ ...invV2, locale })),
        packV2: textOf(buildPackingListPages({ ...packV2, locale })),
      };
      expect(texts.proV1).toContain(sellerV1.legalName);
      expect(texts.proV1).not.toContain(sellerV2.legalName);
      for (const text of [texts.proV2, texts.invV2, texts.packV2]) {
        expect(text).toContain(sellerV2.legalName);
        expect(text).not.toContain(sellerV1.legalName);
      }
      // Banque, IBAN et SWIFT du vendeur 2, jamais ceux du vendeur 1.
      expect(texts.proV2).toContain(sellerV2.iban!);
      expect(texts.proV2).toContain(sellerV2.swift!);
      expect(texts.proV2).not.toContain(sellerV1.iban!);
      expect(texts.proV2).not.toContain(sellerV1.swift!);
      // Le cachet apposé sur la facture du vendeur 2 est celui de B, pas de A.
      const marks2 = marksOf(buildInvoicePages({ ...invV2, locale }));
      expect(marks2.every((m) => m.image === markB)).toBe(true);
    }
  });

  it("le pays vendeur n'est jamais dupliqué avec l'adresse, pour les deux vendeurs", () => {
    for (const company of [sellerV1, sellerV2]) {
      const pages = buildInvoicePages({ ...proforma, company });
      const text = textOf(pages);
      expect(text).toContain("Pays d’origine · Türkiye");
      expect(text).toContain("Pays de destination · Algérie");
      // Le pays figure dans l'adresse (une fois) et dans le panneau d'origine.
      expect(text.split("Türkiye").length - 1).toBe(2);
    }
  });

  it("le pied de page et les mentions fiscales suivent la société émettrice", () => {
    const text2 = textOf(buildInvoicePages(proV2));
    expect(text2).toContain(sellerV2.legalName);
    expect(text2).toContain(sellerV2.taxNumber!);
    expect(text2).toContain(sellerV2.email!);
    expect(text2).not.toContain(sellerV1.taxNumber!);
    expect(text2).not.toContain(sellerV1.email!);
    const pack2 = textOf(buildPackingListPages(packV2));
    expect(pack2).toContain(sellerV2.legalName);
    expect(pack2).toContain(sellerV2.address);
    expect(pack2).not.toContain(sellerV1.address);
  });
});

// ── 3. Cachet désactivé ──────────────────────────────────────────────────────
describe("#200 AX · cachet désactivé", () => {
  it("cachet coupé : la signature reste, le nom du signataire aussi", () => {
    const pages = buildInvoicePages(proformaNoStamp);
    expect(pages).toHaveLength(4);
    const marks = marksOf(pages);
    expect(marks).toHaveLength(1);
    expect(marks[0].image).toBe(markA);
    expect(textOf(pages)).toContain("Signataire habilité");
    expect(textOf(pages)).toContain(signerA.name);
  });

  it("tout coupé : aucun bloc marque, la mention disparaît, le PDF reste valide et plus léger", () => {
    const pages = buildInvoicePages(proformaNoMarks);
    expect(marksOf(pages)).toHaveLength(0);
    expect(textOf(pages)).not.toContain("Signataire habilité");
    const signed = buildInvoicePdf({ ...proforma, ...selectMarks(signerA, { signature: true, stamp: true, request: false }) });
    const unsigned = buildInvoicePdf(proformaNoMarks);
    expect(validPdf(signed.toString("base64"))).toBe(true);
    expect(validPdf(unsigned.toString("base64"))).toBe(true);
    expect(signed.length).toBeGreaterThan(unsigned.length);
    preview("proforma-fr-sans-cachet.pdf", signed);
    preview("proforma-fr-sans-marque.pdf", unsigned);
  });

  it("le réglage par type s'applique : A sans cachet sur la proforma, A sans marque sur le colisage, B sur la facture", () => {
    expect(selectMarks(signerA, undefined, "proforma")).toEqual({
      request: false,
      signatory: { name: signerA.name, position: signerA.position, signature: markA, stamp: undefined },
    });
    expect(selectMarks(signerA, undefined, "packing")).toEqual({ request: false, signatory: undefined });
    expect(selectMarks(signerB, undefined, "invoice").signatory?.stamp).toBe(markB);
    expect(selectMarks(signerB, undefined, "proforma").signatory).toBeUndefined();
    // Un choix explicite prime sur le type.
    expect(selectMarks(signerA, { signature: false, stamp: true, request: false }, "packing").signatory?.stamp).toBe(markA);
  });
});

// ── 4. Isolation des cachets et des signatures ──────────────────────────────
describe("#200 AX · isolation des cachets", () => {
  it("chaque signataire n'appose que ses propres marques dans son document", () => {
    const fromA = marksOf(buildInvoicePages(proforma));
    const fromB = marksOf(buildInvoicePages(commercialInvoice));
    expect(fromA.length).toBeGreaterThan(0);
    expect(fromB.length).toBeGreaterThan(0);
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

  it("chaque signataire ne lit que son propre profil (aucun héritage)", () => {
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
    expect(JSON.stringify(a)).not.toContain(markB);
    expect(JSON.stringify(b)).not.toContain(markA);
    expect(readSigner("compte-c").signature).toBeUndefined();
    // Le choix transmis est un triplet booléen strict : ni image ni identifiant.
    expect(() => markChoices.parse({ signature: true, stamp: true, request: true })).not.toThrow();
    expect(() => markChoices.parse({ signature: markA })).toThrow();
    expect(() => markChoices.parse({ stamp: true })).toThrow();
    // normalizeMarks n'accepte qu'un JPEG conforme.
    expect(() => normalizeMarks({ signature: "data:image/png;base64,ZmFrZQ==" })).toThrow();
    expect(() => normalizeMarks({ signature: "data:image/jpeg;base64,ZmFrZQ==" })).toThrow();
    expect(normalizeMarks({ signature: markA }).signature).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("un document sans marque ne laisse fuiter ni nom ni image de signataire", () => {
    const text = textOf(buildInvoicePages(proformaNoMarks));
    expect(text).not.toContain(signerA.name);
    expect(text).not.toContain(signerB.name);
    expect(text).not.toContain("data:image");
  });

  it("le colisage sans cachet ne porte aucune marque (réglage packing de A)", () => {
    const withSigner = { ...packingData, ...selectMarks(signerA, undefined, "packing") };
    expect(marksOf(buildPackingListPages(withSigner))).toHaveLength(0);
    expect(textOf(buildPackingListPages(withSigner))).not.toContain(signerA.name);
  });

  it("nomme les fichiers selon le type", () => {
    expect(invoiceFilename(reference)).toBe(`proforma-${reference}.pdf`);
    expect(invoiceFilename(commercialReference)).toBe(`commercial-invoice-${commercialReference}.pdf`);
    expect(packingListFilename(packingData.number)).toBe(`packing-list-${packingData.number}.pdf`);
  });
});

// ── 5. Mise en page : rien hors cadre, rien qui se chevauche ────────────────
describe("#200 AX · défauts visuels (page concernée)", () => {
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

  it("aucun bloc texte, cadre ou marque ne sort de la page, dans les quatre langues", () => {
    const report: string[] = [];
    for (const locale of LOCALES) {
      report.push(
        ...outOfBounds(buildInvoicePages({ ...proforma, locale })).map((r) => `proforma ${locale} ${r}`),
        ...outOfBounds(buildInvoicePages({ ...commercialInvoice, locale })).map((r) => `facture ${locale} ${r}`),
        ...outOfBounds(buildPackingListPages({ ...packingData, locale })).map((r) => `colisage ${locale} ${r}`),
      );
    }
    expect(report).toEqual([]);
  });

  it("la marque ne recouvre aucun texte de la page", () => {
    const report: string[] = [];
    for (const locale of LOCALES) {
      for (const [name, pages] of [
        ["proforma", buildInvoicePages({ ...proforma, locale })],
        ["facture", buildInvoicePages({ ...commercialInvoice, locale })],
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
              if (overlaps) report.push(`${name} ${locale} p.${i + 1} : « ${t.text.slice(0, 40)} » sous la marque`);
            }
          }
        });
      }
    }
    expect(report).toEqual([]);
  });

  it("le bloc signataire n'est imprimé qu'une fois, sur la dernière page", () => {
    for (const locale of LOCALES) {
      const pages = buildInvoicePages({ ...proforma, locale });
      const pagesWithBlock = pages
        .map((p, i) => ({ i: i + 1, has: textBlocks(p).some((b) => b.text === authorized[locale]) }))
        .filter((x) => x.has);
      expect(pagesWithBlock, `${locale} signataire`).toEqual([{ i: pages.length, has: true }]);
    }
  });
});
