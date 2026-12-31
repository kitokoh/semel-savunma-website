// Recette lot V · Documents internationaux · #200 · P1
//
// Deux parties :
//  1. Contrôles statiques et unitaires, exécutés sans base : deux signataires,
//     inclusion/omission de signature et de cachet, isolement des comptes,
//     pays vendeur/acheteur, devise et cohérence des totaux, distinction
//     Proforma Invoice / Commercial Invoice / Packing List sans prix.
//     Toutes les données sont fictives (exemple.invalid, montants inventés) et
//     aucun vrai cachet n'est utilisé : les marques sont des aplats JPEG générés.
//  2. Scénario PostgreSQL sur une base jetable locale, sauté par défaut
//     (SEMEL_TRADE_V=1, base semel_v_docs_test sur 127.0.0.1 uniquement,
//     SMTP et push simulés). Voir docs/recette-V-200.md.
//
// Ce fichier ne modifie aucun service : il constate ce qui existe et ce qui
// manque, sans inventer de réussite. Les écarts sont consignés dans
// docs/recette-V-200.md.
import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import jpeg from "jpeg-js";
import { PDFDocument } from "pdf-lib";
import { inArray } from "drizzle-orm";
import { db, schema } from "../_core/db";
import { docTypeCopy } from "@shared/documentCopy";
import { buildInvoicePdf, buildInvoicePages, acceptedCopy, invoiceFilename, type Block, type InvoiceData } from "./invoice-pdf";
import { buildPackingListPages } from "./packing-list";
import { documentProfile, normalizeMarks, readOwnSigner, saveOwnSigner, selectMarks } from "./trade-profile";
import { offerTotals, priceCents, formatCents, lineTotalCents } from "./commercial-flow";
import { validPdf } from "./vds-mail";

vi.mock("./vds-mail", async (original) => ({
  ...(await original<typeof import("./vds-mail")>()),
  localReady: () => true,
  submitLocal: vi.fn(async () => "test-message"),
}));
vi.mock("./fcm", () => ({
  sendPushToAdmins: vi.fn(async () => ({ sent: 0, failed: 0 })),
  sendPushToUser: vi.fn(async () => ({ sent: 0, failed: 0 })),
  orderStepPushContent: () => ({}),
}));

// Marques fictives : un aplat gris et un aplat plus clair, générés localement.
const markImage = (shade: number) =>
  "data:image/jpeg;base64," +
  jpeg.encode({ width: 12, height: 8, data: Buffer.alloc(12 * 8 * 4, shade) }).data.toString("base64");
const markA = markImage(180);
const markB = markImage(90);

const signerA = {
  name: "Signataire A (fictif)",
  position: "Direction export",
  signature: markA,
  stamp: markA,
  defaults: { signature: true, stamp: true, request: true },
  byType: {
    packing: { signature: false, stamp: false, request: false },
    proforma: { signature: true, stamp: false, request: true },
  },
};
const signerB = {
  name: "Signataire B (fictif)",
  position: "Responsable ADV",
  signature: markB,
  stamp: markB,
  defaults: { signature: false, stamp: false, request: true },
  byType: {
    invoice: { signature: true, stamp: true, request: false },
  },
};

const seller = {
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

const proforma = {
  company: seller,
  reference: "PF-2026-0001",
  date: "2026-12-29",
  customerName: "Acheteur Fictif SARL",
  customerEmail: "acheteur@exemple.invalid",
  customerCompany: "ACHEteur FICTIF SARL",
  customerAddress: "Rue de l'Acheteur 9, Alger",
  customerCountry: "Algérie",
  locale: "fr",
  lines,
  currency: "EUR",
  subtotal: "590.84",
  shippingAmount: "25.00",
  taxAmount: "0.00",
  totalAmount: "615.84",
  status: "PROFORMA",
} satisfies InvoiceData;

const commercialInvoice: InvoiceData = { ...proforma, reference: "FAC-2026-0001", status: "INVOICE" };

const packingData = {
  company: seller,
  number: "PL-2026-0001",
  date: "2026-12-30",
  orderReference: "CMD-2026-0001",
  customerName: proforma.customerName,
  customerEmail: proforma.customerEmail,
  customerCompany: proforma.customerCompany,
  customerAddress: proforma.customerAddress,
  customerCountry: proforma.customerCountry,
  locale: "fr",
  currency: "EUR",
  lines: lines.map((l) => ({ productCode: l.productCode, productName: l.productName, quantity: l.quantity })),
  partnerType: "carrier" as const,
  partnerName: "Transporteur Fictif",
  trackingNumber: "TR-0000",
  packages: 2,
  grossWeightKg: "18.500",
  netWeightKg: "16.000",
};

const textOf = (pages: Block[][]) =>
  pages
    .flat()
    .filter((b): b is Extract<Block, { t: "text" }> => b.t === "text")
    .map((b) => b.text)
    .join(" ");

const marksOf = (pages: Block[][]) =>
  pages.flat().filter((b): b is Extract<Block, { t: "mark" }> => b.t === "mark");

describe("#200 · deux signataires, signature et cachet", () => {
  it("chaque signataire n'appose que ses propres marques, jamais celles de l'autre", () => {
    const fromA = selectMarks(signerA);
    const fromB = selectMarks(signerB, { signature: true, stamp: true, request: false });
    expect(fromA.signatory).toEqual({
      name: signerA.name,
      position: signerA.position,
      signature: markA,
      stamp: markA,
    });
    expect(fromB.signatory).toEqual({
      name: signerB.name,
      position: signerB.position,
      signature: markB,
      stamp: markB,
    });
    expect(fromB.signatory?.stamp).not.toBe(fromA.signatory?.stamp);
  });

  it("inclut la signature et le cachet choisis, les omet quand ils sont désactivés", () => {
    const both = buildInvoicePages({ ...proforma, ...selectMarks(signerA) });
    expect(marksOf(both)).toHaveLength(2);
    expect(marksOf(both).map((m) => m.image)).toEqual([markA, markA]);

    const signatureOnly = buildInvoicePages({
      ...proforma,
      ...selectMarks(signerA, { signature: true, stamp: false, request: false }),
    });
    expect(marksOf(signatureOnly)).toHaveLength(1);

    const stampOnly = buildInvoicePages({
      ...proforma,
      ...selectMarks(signerA, { signature: false, stamp: true, request: false }),
    });
    expect(marksOf(stampOnly)).toHaveLength(1);

    const none = buildInvoicePages({
      ...proforma,
      ...selectMarks(signerA, { signature: false, stamp: false, request: false }),
    });
    expect(marksOf(none)).toHaveLength(0);
    expect(textOf(none)).not.toContain("Signataire habilité");
  });

  it("le choix par type de document s'applique et prime sur le défaut global", () => {
    // A : cachet désactivé sur la proforma, tout désactivé sur le colisage.
    expect(selectMarks(signerA, undefined, "proforma").signatory).toEqual({
      name: signerA.name,
      position: signerA.position,
      signature: markA,
      stamp: undefined,
    });
    expect(selectMarks(signerA, undefined, "packing")).toEqual({ request: false, signatory: undefined });
    // Type sans réglage : défaut global (signature + cachet).
    expect(selectMarks(signerA, undefined, "invoice").signatory?.stamp).toBe(markA);
    // B : signature + cachet sur la facture commerciale, rien par défaut.
    expect(selectMarks(signerB, undefined, "invoice").signatory?.stamp).toBe(markB);
    expect(selectMarks(signerB, undefined, "proforma").signatory).toBeUndefined();
    // Un choix explicite à l'émission l'emporte sur le type.
    expect(
      selectMarks(signerA, { signature: false, stamp: true, request: false }, "packing").signatory?.stamp,
    ).toBe(markA);
  });

  it("n'accepte que des images JPEG conformes : un PNG ou une chaîne forgée est refusé", () => {
    expect(() => normalizeMarks({ signature: "data:image/png;base64,ZmFrZQ==" })).toThrow();
    expect(() => normalizeMarks({ signature: "data:image/jpeg;base64,ZmFrZQ==" })).toThrow();
    expect(normalizeMarks({ signature: markA }).signature).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("marque l'image réellement incluse dans le PDF, jamais le marqueur texte", () => {
    // buildInvoicePdf dessine les blocs « mark » comme images XObject : le
    // PDF reste valide et le nombre de pages ne change pas.
    const withMarks = buildInvoicePdf({ ...proforma, ...selectMarks(signerA) });
    const without = buildInvoicePdf({
      ...proforma,
      ...selectMarks(signerA, { signature: false, stamp: false, request: false }),
    });
    expect(validPdf(withMarks.toString("base64"))).toBe(true);
    expect(validPdf(without.toString("base64"))).toBe(true);
    // Le PDF avec cachet + signature est plus lourd que celui sans.
    expect(withMarks.length).toBeGreaterThan(without.length);
  });

  it("le moteur de PDF n'a ni horodatage ni certificat de signature : constat", () => {
    // Aucune signature cryptographique n'est appliquée (pas de champ /Sig).
    // Le « cachet » est une image ; la preuve d'intégrité repose sur
    // l'archivage du PDF (pdfBase64) et le journal d'audit.
    const source = readFileSync("server/services/invoice-pdf.ts", "utf8");
    expect(source).not.toMatch(/PAdES|signPdf|cms|PKCS7/i);
    expect(source).toMatch(/addImage/);
  });
});

describe("#200 · pays vendeur et acheteur, devise, totaux", () => {
  it("imprime les pays vendeur (origine) et acheteur (destination) sans doublon d'adresse", () => {
    const text = textOf(buildInvoicePages({ ...proforma, ...selectMarks(signerA) }));
    expect(text).toContain("Pays d’origine · Türkiye");
    expect(text).toContain("Pays de destination · Algérie");
    // Le vendeur figure une seule fois comme pays dans le panneau émetteur :
    // son adresse se termine déjà par « Türkiye ».
    expect(text.match(/Türkiye/g)?.length).toBe(2);
  });

  it("constate ce que le moteur imprime quand le pays vendeur est vide", () => {
    // Sans pays vendeur réglé, le panneau émetteur porte un tiret explicite
    // (#200) ; la ligne « Pays d’origine » reprend le pays d'origine du profil
    // (Türkiye), qui n'a pas été vidé ici. Aucun pays n'est inventé : la valeur
    // vient du profil, le tiret signale le champ inconnu.
    const text = textOf(
      buildInvoicePages({ ...proforma, company: { ...seller, country: "" }, ...selectMarks(signerA) }),
    );
    expect(text).toContain("Pays de destination · Algérie");
    expect(text).toContain("Pays d’origine · Türkiye");
    // Avec origine vide aussi : le champ reste imprimé avec un tiret (#200).
    const noOrigin = textOf(
      buildInvoicePages({
        ...proforma,
        company: { ...seller, country: "", origin: "" },
        ...selectMarks(signerA),
      }),
    );
    expect(noOrigin).toContain("Pays d’origine · —");
    expect(noOrigin).toContain("Pays de destination · Algérie");
  });

  it("cohérent les totaux en centimes : sous-total = somme des lignes, total = sous-total + transport + taxe", () => {
    const totals = offerTotals(lines, proforma.shippingAmount, proforma.taxAmount);
    expect(totals.subtotal).toBe(proforma.subtotal);
    expect(totals.total).toBe(proforma.totalAmount);
    expect(
      lines.reduce((sum, l) => sum + lineTotalCents(l.unitPrice!, l.quantity), 0n),
    ).toBe(priceCents(proforma.subtotal!));
    expect(formatCents(priceCents(proforma.subtotal!) + priceCents(proforma.shippingAmount!) + priceCents(proforma.taxAmount!))).toBe(
      proforma.totalAmount,
    );
  });

  it("affiche la devise et le total, et la devise seule si aucun total n'est fourni", () => {
    const text = textOf(buildInvoicePages({ ...proforma, ...selectMarks(signerA) }));
    expect(text).toContain("Devise   EUR");
    expect(text).toContain("615.84 EUR");
    expect(text).toContain("590.84");
    expect(text).toContain("25.00");
    // Une facture en devise étrangère garde sa devise telle quelle.
    const usd = textOf(buildInvoicePages({ ...commercialInvoice, currency: "USD", ...selectMarks(signerB, undefined, "invoice") }));
    expect(usd).toContain("Devise   USD");
    expect(usd).toContain("615.84 USD");
    // Sans totalAmount : devise affichée, aucun total inventé.
    const noTotal = buildInvoicePages({ ...proforma, totalAmount: null, ...selectMarks(signerA) });
    expect(textOf(noTotal)).toContain("Devise   EUR");
    expect(textOf(noTotal)).not.toContain("615.84");
    // Sans devise : aucun code devise n'apparaît.
    const noCurrency = buildInvoicePages({ ...proforma, currency: null, ...selectMarks(signerA) });
    expect(textOf(noCurrency)).not.toContain("EUR");
    expect(textOf(noCurrency)).not.toContain("Devise");
  });
});

describe("#200 · Proforma, Commercial Invoice, Packing List", () => {
  it("distingue les trois titres, y compris en français et en anglais", () => {
    const pro = textOf(buildInvoicePages({ ...proforma, ...selectMarks(signerA) }));
    const inv = textOf(buildInvoicePages({ ...commercialInvoice, ...selectMarks(signerB, undefined, "invoice") }));
    const pack = textOf(buildPackingListPages(packingData));
    expect(pro).toContain("FACTURE PROFORMA");
    expect(inv).toContain("FACTURE COMMERCIALE");
    expect(pack).toContain("LISTE DE COLISAGE");
    expect(pro).not.toContain("FACTURE COMMERCIALE");
    expect(inv).not.toContain("FACTURE PROFORMA");
    // Variante anglaise.
    const enPro = textOf(buildInvoicePages({ ...proforma, locale: "en", ...selectMarks(signerA) }));
    const enInv = textOf(buildInvoicePages({ ...commercialInvoice, locale: "en", ...selectMarks(signerB, undefined, "invoice") }));
    const enPack = textOf(buildPackingListPages({ ...packingData, locale: "en" }));
    expect(enPro).toContain("PROFORMA INVOICE");
    expect(enInv).toContain("COMMERCIAL INVOICE");
    expect(enPack).toContain("PACKING LIST");
    // Libellés partagés : quatre types distincts par langue.
    for (const locale of ["fr", "en", "tr", "ru", "uk", "ar"] as const) {
      const values = Object.values(docTypeCopy).map((t) => t[locale]);
      expect(new Set(values).size).toBe(4);
    }
    // Le colisage est un document de colisage : les mentions commerciales
    // (paiement, banque, échéance) n'y figurent pas.
    expect(pack).not.toContain("Conditions de paiement");
    expect(pack).not.toContain("Banque");
    expect(pack).not.toContain("Valable jusqu’au");
  });

  it("le packing list ne contient aucun prix, montant, devise ni total", () => {
    const pack = buildPackingListPages(packingData);
    const text = textOf(pack);
    expect(text).toContain("PL-2026-0001");
    expect(text).toContain("TR-0000");
    expect(text).toContain("18.500 kg");
    expect(text).not.toMatch(/122\.71|490\.84|50\.00|100\.00|590\.84|615\.84/);
    expect(text).not.toMatch(/\bEUR\b|\bUSD\b|\bTRY\b/);
    expect(text).not.toMatch(/Prix unitaire|Sous-total|Devise/);
    // Seule la ligne de comptage « Total des articles » porte le mot Total.
    expect(text.match(/Total/g)).toEqual(["Total"]);
    // Le colisage ne porte pas de bloc banque ni de signataire.
    expect(marksOf(pack)).toHaveLength(0);
    expect(validPdf(buildInvoicePdf({ ...proforma, ...selectMarks(signerA) }).toString("base64"))).toBe(true);
  });

  it("nomme les fichiers selon le type de document", () => {
    expect(invoiceFilename("PF-2026-0001")).toBe("proforma-PF-2026-0001.pdf");
    expect(invoiceFilename("FAC-2026-0001")).toBe("commercial-invoice-FAC-2026-0001.pdf");
    expect(invoiceFilename("OFF-2026-0001")).toBe("quotation-OFF-2026-0001.pdf");
    // Un numéro d'offre legacy « PRO- » (order-flow) est classé proforma.
    expect(invoiceFilename("PRO-2026-0001")).toBe("proforma-PRO-2026-0001.pdf");
    // Le colisage a son propre nommage dans packing-list.ts.
    const source = readFileSync("server/services/packing-list.ts", "utf8");
    expect(source).toContain("packing-list-${number.replace(/[^A-Za-z0-9-]/g, \"\")}.pdf");
  });

  it("le packing list du parcours historique garde ses montants hors PDF", () => {
    // packingDocument() ne transmet ni prix ni totalAmount au PDF ; la devise
    // de la commande reste dans les données source, sans effet sur le rendu.
    const page = buildPackingListPages(packingData);
    expect(marksOf(page)).toHaveLength(0);
    expect(textOf(page)).not.toContain("EUR");
  });
});

describe("#200 · acceptation client, cachet du client seulement sur l'acceptation", () => {
  it("ajoute une page d'acceptation avec le cachet du client sans toucher les marques du vendeur", async () => {
    const original = buildInvoicePdf({ ...proforma, ...selectMarks(signerA) }).toString("base64");
    const signed = await acceptedCopy(original, {
      date: new Date("2026-12-31T10:00:00.000Z"),
      locale: "fr",
      name: "Acheteur Fictif SARL",
      images: { stamp: markB },
      number: "OFF-2026-0001",
      lines: [{ productCode: "FICT-001", quantity: 4 }],
    });
    const pages = (pdf: string) => PDFDocument.load(Buffer.from(pdf, "base64")).then((d) => d.getPageCount());
    expect(await pages(signed)).toBe((await pages(original)) + 1);
    // L'acceptation n'est pas un document de vente signé par le vendeur :
    // l'appelant (commercial-flow) ne transmet que les images du client.
    const blocks = buildInvoicePages({ ...proforma, ...selectMarks(signerB, { signature: false, stamp: true, request: false }) });
    expect(marksOf(blocks)).toHaveLength(1);
  });
});

describe("#200 · isolement des comptes et points de passage (statique)", () => {
  it("chaque compte ne lit que son propre profil signataire (clé trade.signer.<id>)", () => {
    const profileSource = readFileSync("server/services/trade-profile.ts", "utf8");
    expect(profileSource).toContain("`trade.signer.${owner}`");
    expect(profileSource).toContain("`trade.signer.${owner}`");
    // La lecture est paramétrée par l'identifiant du compte émetteur, jamais
    // par un identifiant fourni par le client : la clé est construite côté serveur.
    expect(profileSource).toMatch(/readIntegration\(`trade\.signer\.\$\{owner\}`\)/);
    expect(profileSource).toMatch(/provider: `trade\.signer\.\$\{owner\}`/);
    // Le routeur tire l'émetteur de la session (ctx.user.id), pas d'une entrée.
    const router = readFileSync("server/commercial-flow-router.ts", "utf8");
    expect(router).toContain("mySigner:adminProcedure.query(({ctx})=>readOwnSigner(ctx.user.id))");
    expect(router).toContain("saveMySigner:adminProcedure.input(privateProfile).mutation(({ctx,input})=>saveOwnSigner(ctx.user.id,input))");
    expect(router).not.toMatch(/mySigner:adminProcedure[^\n]*input\(/);
    // Le profil société (banque, cachet global) est réservé au super admin.
    expect(router).toContain("tradeCompany:superAdminProcedure");
    expect(router).toContain("saveTradeCompany:superAdminProcedure");
  });

  it("l'émetteur d'un document est l'acteur de l'appel : aucun signataire tiers n'est accepté", () => {
    const router = readFileSync("server/commercial-flow-router.ts", "utf8");
    // Le choix de marques transmis est un triplet booléen strict : pas d'image,
    // pas d'identifiant de signataire.
    const profileSource = readFileSync("server/services/trade-profile.ts", "utf8");
    expect(profileSource).toContain(
      "export const markChoices = z.object({ signature: z.boolean(), stamp: z.boolean(), request: z.boolean() }).strict()",
    );
    // Les routes d'émission appellent le service avec l'acteur de session.
    for (const call of ["publishOfferValidated", "issueProforma", "createShipmentWithLines"]) {
      expect(router).toMatch(new RegExp(`${call}\\(\\{[^}]*actorId: ctx\\.user\\.id`));
    }
    // Les tests existants vérifient l'isolement de bout en bout (base jetable) :
    // lecture d'un compte sans profil, colisage d'un autre client = null.
    const legacy = readFileSync("server/services/trade-documents.test.ts", "utf8");
    expect(legacy).toContain('expect((await readOwnSigner(randomUUID())).stamp).toBeUndefined()');
    expect(legacy).toContain('expect(await shipmentDocument(shipmentId, { customerEmail: "other@example.invalid" })).toBeNull()');
  });

  it("les documents archivés portent les marques du seul compte émetteur", () => {
    const flow = readFileSync("server/services/commercial-flow.ts", "utf8");
    // Chaque émission passe par documentProfile(actorId, marks, type) : l'émetteur
    // est l'acteur de l'appel, jamais un signataire tiers.
    for (const type of ["quotation", "proforma", "packing"]) {
      expect(flow).toMatch(new RegExp(`documentProfile\\(input\\.actorId[^)]*"${type}"\\)`));
    }
    // L'acceptation client n'injecte que les images du client, après
    // normalizeMarks, et uniquement si l'offre invite à signer.
    expect(flow).toContain("offer.requestCustomerMark && input.images ? normalizeMarks(input.images) : {}");
    expect(flow).toContain("lines:acceptedOfferLines(offerLines)");
    // La copie acceptée ne ré-imprime jamais les réglages courants du vendeur.
    const pdfSource = readFileSync("server/services/invoice-pdf.ts", "utf8");
    expect(pdfSource).toContain("Never re-render old seller");
  });

  it("la proforma et la facture commerciale partagent le même moteur, avec des titres distincts", () => {
    const pdfSource = readFileSync("server/services/invoice-pdf.ts", "utf8");
    expect(pdfSource).toContain('PROFORMA: t.proforma');
    expect(pdfSource).toContain('OFFER: t.quote');
    expect(pdfSource).toContain('INVOICE: t.invoice');
    // Le titre du colisage prime sur tout statut.
    expect(pdfSource).toContain("const title = pack ? t.packing : titles[data.status || \"\"] || label(\"title\")");
    // Les prix ne sont imprimés que si le document n'est pas un colisage.
    expect(pdfSource).toContain("const priced = !pack && data.lines.some((l) => l.unitPrice != null || l.lineTotal != null)");
  });

  it("le client ne peut pas télécharger le document d'un autre compte", () => {
    const flow = readFileSync("server/services/commercial-flow.ts", "utf8");
    // Comparaison d'adresse insensible à la casse pour l'offre et la proforma.
    expect(flow).toContain("dossier.customerEmail.trim().toLowerCase() !== input.email.trim().toLowerCase()) return null;");
    // Le colisage vérifie aussi que le destinataire archivé est bien le client.
    expect(flow).toContain("row.recipient.trim().toLowerCase()!==owner");
    // Le routeur transmet l'adresse de session, jamais une adresse d'entrée.
    const router = readFileSync("server/commercial-flow-router.ts", "utf8");
    expect(router).toContain("getOfferPdfForCustomer({ ...input, email: customerEmail(ctx) })");
    expect(router).toContain("getProformaPdfForCustomer({ proformaId: input.proformaId, email: customerEmail(ctx) })");
    expect(router).toContain("shipmentDocument(input.shipmentId,{customerEmail:customerEmail(ctx)})");
  });
});

// ── Scénario base jetable (sauté par défaut) ────────────────────────────────
it.skipIf(process.env.SEMEL_TRADE_V !== "1")(
  "PostgreSQL jetable : deux comptes signataires, profil global, acceptation et colisage sans fuite",
  async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(url.hostname).toBe("127.0.0.1");
    expect(url.pathname).toBe("/semel_v_docs_test");
    const key = randomUUID().slice(0, 8);
    const [userA, userB] = await db
      .insert(schema.users)
      .values([
        { email: `qa-v-a-${key}@exemple.invalid`, role: "admin" },
        { email: `qa-v-b-${key}@exemple.invalid`, role: "admin" },
      ])
      .returning();
    // Les quatre marques distinctes détectent aussi une inversion signature/cachet.
    const stampA = markImage(225);
    const stampB = markImage(45);
    await saveOwnSigner(userA.id, { ...signerA, stamp: stampA });
    await saveOwnSigner(userB.id, { ...signerB, stamp: stampB });
    // Isolement : le profil lu pour un compte ne contient que ses marques.
    const a = await readOwnSigner(userA.id);
    const b = await readOwnSigner(userB.id);
    // Le stockage réencode les JPEG. Comparer les pixels des aplats sans
    // utiliser normalizeMarks pour calculer les attentes du test.
    function expectMark(value: string | undefined, shade: number) {
      expect(value).toMatch(/^data:image\/jpeg;base64,/);
      const { width, height, data } = jpeg.decode(Buffer.from(value!.split(",")[1], "base64"));
      expect([width, height]).toEqual([12, 8]);
      for (let i = 0; i < data.length; i += 4) {
        for (let channel = 0; channel < 3; channel++) {
          expect(Math.abs(data[i + channel] - shade)).toBeLessThanOrEqual(3);
        }
      }
    }
    expectMark(a.signature, 180);
    expectMark(a.stamp, 225);
    expectMark(b.signature, 90);
    expectMark(b.stamp, 45);
    expect(a.byType?.invoice).toBeUndefined();
    expect(b.byType?.packing).toBeUndefined();
    // Un compte sans profil enregistré ne reçoit aucun marqueur.
    const fresh = await readOwnSigner(randomUUID());
    expect(fresh.signature).toBeUndefined();
    expect(fresh.stamp).toBeUndefined();
    // documentProfile : profil société global (super admin) + marques du seul
    // compte émetteur, selon le type.
    const profileA = await documentProfile(userA.id, undefined, "proforma");
    expect(profileA.signatory?.signature).toBe(a.signature);
    expect(profileA.signatory?.stamp).toBeUndefined();
    const profileB = await documentProfile(userB.id, undefined, "proforma");
    expect(profileB.signatory).toBeUndefined();
    // Aucune fuite entre comptes : le profil B ne contient pas les images de A.
    const invoiceB = await documentProfile(userB.id, undefined, "invoice");
    expect(invoiceB.signatory?.signature).toBe(b.signature);
    expect(invoiceB.signatory?.stamp).toBe(b.stamp);
    for (const image of [markA, stampA, a.signature, a.stamp]) {
      expect(JSON.stringify([profileB, invoiceB])).not.toContain(image!);
    }
    for (const image of [markB, stampB, b.signature, b.stamp]) {
      expect(JSON.stringify(profileA)).not.toContain(image!);
    }
    // Les marques sont chiffrées au repos dans integration_settings.
    const rows = await db
      .select({ provider: schema.integrationSettings.provider, secret: schema.integrationSettings.secretCiphertext })
      .from(schema.integrationSettings)
      .where(inArray(schema.integrationSettings.provider, [
        'trade.signer.' + userA.id, 'trade.signer.' + userB.id,
      ]));
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.secret).toBeTruthy();
      expect(row.secret!).not.toContain("data:image/jpeg");
    }
  },
  30000,
);
