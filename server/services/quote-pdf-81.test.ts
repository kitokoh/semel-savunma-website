import { beforeEach, describe, expect, it, vi } from "vitest";
import { PDFParse } from "pdf-parse";

/**
 * #81 — Lot O · Confidentialité des tarifs · frontières du PDF de devis.
 *
 * Complète `server/quote-confidentiality.test.ts` en générant le VRAI PDF
 * (`buildInvoicePdf` de `./invoice-pdf`, non simulé ici) et en extrayant son
 * texte avec `pdf-parse` : les contrôles portent donc sur ce que le client
 * reçoit réellement, pas sur un buffer JSON de remplacement.
 *
 * Deux clients fictifs (domaines `.test`, RFC 2606), SMTP simulé
 * (`submitLocal` remplacé par un espion), aucune donnée de production.
 * Aucun fichier applicatif n'est modifié par ce fichier de test.
 */

const mocks = vi.hoisted(() => {
  const state = {
    dossiers: [] as any[],
    offers: [] as any[],
    offerLines: [] as any[],
    orders: [] as any[],
    orderLines: [] as any[],
    notifications: [] as any[],
    audits: [] as any[],
    submissions: [] as any[],
  };
  return { state };
});

vi.mock("../_core/db", () => {
  const tableName = (table: any) => {
    const nameKey = Object.getOwnPropertySymbols(table ?? {}).find((key) => String(key).includes("Name"));
    return String((nameKey ? (table as any)[nameKey] : null) ?? table?.__name ?? table?.name ?? "");
  };
  const rowsFor = (table: string) => {
    if (table.includes("commercial_dossiers")) return mocks.state.dossiers;
    if (table.includes("commercial_offers")) return mocks.state.offers;
    if (table.includes("commercial_offer_lines")) return mocks.state.offerLines;
    if (table.includes("commercial_orders")) return mocks.state.orders;
    if (table.includes("commercial_order_lines")) return mocks.state.orderLines;
    if (table.includes("commercial_notifications")) return mocks.state.notifications;
    if (table.includes("audit")) return mocks.state.audits;
    return [] as any[];
  };
  const record = (table: string, values: any) => {
    const rows = Array.isArray(values) ? values : [values];
    for (const row of rows) {
      if (table.includes("commercial_dossiers")) mocks.state.dossiers.push(row);
      if (table.includes("commercial_offers")) mocks.state.offers.push(row);
      if (table.includes("commercial_offer_lines")) mocks.state.offerLines.push(row);
      if (table.includes("commercial_orders")) mocks.state.orders.push(row);
      if (table.includes("commercial_order_lines")) mocks.state.orderLines.push(row);
      if (table.includes("commercial_notifications")) mocks.state.notifications.push(row);
      if (table.includes("audit")) mocks.state.audits.push(row);
    }
  };
  const builder = (table: string, kind: "select" | "insert" | "update" | "delete") => {
    let values: any;
    let sets: any;
    const api: any = {
      from: () => api,
      where: () => api,
      orderBy: () => api,
      limit: () => api,
      for: () => api,
      onConflictDoNothing: () => api,
      returning: async () => {
        if (kind === "insert") {
          const rows = Array.isArray(values) ? values : [values];
          return rows.map((row) => ({ id: row?.id ?? `${table}-id`, ...row }));
        }
        if (kind === "update") {
          if (table.includes("commercial_offers")) {
            const target = mocks.state.offers.find((row) => row.status === "draft");
            if (target && sets?.status === "published") Object.assign(target, sets);
          }
          return [{ id: "updated-id", ...sets }];
        }
        return rowsFor(table);
      },
      then: (resolve: any, reject: any) => Promise.resolve(rowsFor(table)).then(resolve, reject),
    };
    if (kind === "insert") {
      api.values = (input: any) => {
        values = input;
        record(table, input);
        return api;
      };
    }
    if (kind === "update") {
      api.set = (input: any) => {
        sets = input;
        return api;
      };
    }
    return api;
  };
  const db = {
    select: () => ({ from: (table: any) => builder(tableName(table), "select") }),
    insert: (table: any) => builder(tableName(table), "insert"),
    update: (table: any) => builder(tableName(table), "update"),
    delete: (table: any) => builder(tableName(table), "delete"),
    execute: async () => ({ rows: [] }),
  };
  const atomic = async (build: any) => {
    const queries = build(db);
    const out: any[] = [];
    for (const query of queries) out.push(await query);
    return out;
  };
  return {
    db,
    atomic,
    isUniqueViolation: () => false,
  };
});

// SMTP simulé : aucun envoi réel, l'appel est capturé pour inspection.
vi.mock("./vds-mail", async (importOriginal) => {
  const actual = (await importOriginal()) as typeof import("./vds-mail");
  return {
    ...actual,
    localReady: () => true,
    submitLocal: vi.fn(async (message: any) => {
      mocks.state.submissions.push(message);
      return "message-id-81";
    }),
  };
});

vi.mock("./document-mail", () => ({
  dispatchDocument: vi.fn(async () => ({ sent: true, detail: null })),
}));

vi.mock("./packing-list", () => ({
  buildPackingListPdf: () => Buffer.from("%PDF-1.4 test", "utf8"),
  packingListFilename: () => "packing.pdf",
}));

vi.mock("../cms", () => ({
  readStoredSettings: async () => ({}),
}));

vi.mock("./fcm", () => ({
  sendPushToAdmins: async () => ({ sent: 1, failed: 0, detail: null }),
  sendPushToUser: async () => ({ sent: 1, failed: 0, detail: null }),
  orderStepPushContent: () => ({ title: "t", body: "b" }),
}));

// Profil commercial fictif : jamais les coordonnées réelles de l'entreprise.
vi.mock("./trade-profile", () => ({
  documentProfile: async () => ({
    company: {
      legalName: "SEMEL SAVUNMA (fictif)",
      address: "Adresse fictive, Ankara",
      country: "TR",
      email: "contact.fictif@example.test",
      phone: "+90 000 000 00 00",
      taxOffice: "",
      taxNumber: "",
      ncage: "",
      origin: "TR",
      incoterm: "",
      payment: "",
      bank: "",
      beneficiary: "",
      iban: "",
      swift: "",
      notes: "",
    },
    signatory: undefined,
  }),
  normalizeMarks: () => ({}),
}));

import { publishOffer, getOfferPdfForCustomer, acceptOfferForCustomer, saveOfferDraft } from "./commercial-flow";

// ── Clients fictifs (domaines .test, aucune donnée réelle) ───────────────────

const clientA = { name: "Client Alpha Fictif", email: "alpha.client@example.test", locale: "fr" };
const clientB = { name: "Client Bravo Fictif", email: "bravo.client@example.test", locale: "en" };

const internalNote = "NOTE INTERNE FICTIVE — marge 38%, ne jamais montrer au client";
const privateCost = "77.00";

const cart = [
  { code: "NSN-100", name: "Pompe hydraulique fictive", quantity: 2, unitPrice: "120.00", lineTotal: "240.00" },
  { code: "NSN-200", name: "Joint étanche fictif", quantity: 5, unitPrice: "45.00", lineTotal: "225.00" },
  { code: "NSN-300", name: "Capteur pression fictif", quantity: 1, unitPrice: "50.00", lineTotal: "50.00" },
];

const revisedCart = [
  { code: "NSN-100", name: "Pompe hydraulique fictive", quantity: 3, unitPrice: "110.00", lineTotal: "330.00" },
  { code: "NSN-200", name: "Joint étanche fictif", quantity: 5, unitPrice: "45.00", lineTotal: "225.00" },
  { code: "NSN-300", name: "Capteur pression fictif", quantity: 1, unitPrice: "50.00", lineTotal: "50.00" },
];

function dossierFor(client: { name: string; email: string; locale: string }, id: string, reference: string, status: string) {
  return {
    id, reference, status, currency: "EUR", locale: client.locale,
    customerName: client.name, customerEmail: client.email,
    customerCompany: null, customerAddress: null, customerPhone: null,
    customerCountry: "FR", customerTaxId: null, customerTaxOffice: null,
    customerMessage: null, internalNote,
    createdAt: new Date("2026-12-29"), updatedAt: new Date("2026-12-29"),
  };
}

function offerFor(dossierId: string, id: string, number: string, status: string, revision: number) {
  return {
    id, dossierId, revision, number, status, currency: "EUR",
    subtotal: "515.00", shippingAmount: null, taxAmount: null, total: "515.00",
    validUntil: "2027-01-28", customerMessage: "Merci pour votre demande fictive",
    internalNote, pdfBase64: null, requestCustomerMark: false, acceptedPdfBase64: null,
    tokenHash: null, tokenExpiresAt: null, sentAt: null, sentTo: null,
    deliveryStatus: "sending", deliveryDetail: null, messageId: null,
    validatedBy: "u-admin", validatedAt: new Date("2026-12-29"),
    validationNote: internalNote, acceptedAt: null, acceptedBy: null, acceptedIp: null,
    declinedAt: null, declinedReason: null, createdBy: "u-admin",
    createdAt: new Date("2026-12-29"), updatedAt: new Date("2026-12-29"),
  };
}

function linesFor(offerId: string, lines = cart) {
  return lines.map((line, index) => ({
    id: `ol-${offerId}-${index}`, offerId, position: index,
    productCode: line.code, productName: line.name, nsn: null, partNumber: null,
    quantity: line.quantity, unitPrice: line.unitPrice, lineTotal: line.lineTotal,
    fulfillmentPath: "stock", promisedQuantity: null, targetDate: null,
    decision: "pending", decidedAt: null, decisionReason: null,
  }));
}

/** Extrait le texte réel du PDF, page par page, avec `pdf-parse`. */
async function pdfText(base64: string) {
  const parser = new PDFParse({ data: Buffer.from(base64, "base64") });
  try {
    const result = await parser.getText();
    return { text: result.text ?? "", pages: result.pages ?? [] };
  } finally {
    await parser.destroy();
  }
}

function expectNoPrivateText(text: string) {
  expect(text).not.toContain(internalNote);
  expect(text.toLowerCase()).not.toContain("note interne");
  expect(text.toLowerCase()).not.toContain("internal note");
  expect(text).not.toContain(privateCost);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state.dossiers = [];
  mocks.state.offers = [];
  mocks.state.offerLines = [];
  mocks.state.orders = [];
  mocks.state.orderLines = [];
  mocks.state.notifications = [];
  mocks.state.audits = [];
  mocks.state.submissions = [];
});

describe("#81 — PDF réel : texte extrait, prix par ligne, total, révision", () => {
  it("génère un PDF valide pour chaque client fictif et n'y laisse aucune note privée", async () => {
    const dossiers = [
      { client: clientA, dossier: dossierFor(clientA, "d-a", "DOS-2026-AAAAAA", "offer_draft"), number: "OFF-2026-AAAAAA-R1" },
      { client: clientB, dossier: dossierFor(clientB, "d-b", "DOS-2026-BBBBBB", "offer_draft"), number: "OFF-2026-BBBBBB-R1" },
    ];
    mocks.state.dossiers.push(...dossiers.map((entry) => entry.dossier));

    for (const entry of dossiers) {
      // Le dépôt simulé ne filtre pas par dossier : on lui donne le dossier
      // courant comme cible de la sélection (aucune écriture réelle).
      mocks.state.dossiers = [entry.dossier];
      mocks.state.offers = [];
      mocks.state.offerLines = [];
      const draft = await saveOfferDraft({
        dossierId: entry.dossier.id, actorId: "u-admin",
        internalNote, customerMessage: "Merci pour votre demande fictive",
        lines: cart.map((line) => ({
          productCode: line.code, productName: line.name, quantity: line.quantity, unitPrice: line.unitPrice,
        })),
      });
      expect(draft.ok).toBe(true);
      if (!draft.ok) return;
      const offer = mocks.state.offers.find((row) => row.id === draft.offerId)!;
      expect(offer.number).toBe(entry.number);
      // Le brouillon simulé n'a pas de validation en base : on la pose pour
      // que `publishOffer` accepte la publication (aucune écriture réelle).
      Object.assign(offer, { validatedAt: new Date("2026-12-29"), validatedBy: "u-admin" });

      const result = await publishOffer({ offerId: offer.id, actorId: "u-admin" });
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const { text } = await pdfText(result.pdf!);
      expectNoPrivateText(text);
      // La note privée ne doit pas non plus apparaître en clair dans le binaire.
      expect(Buffer.from(result.pdf!, "base64").toString("latin1")).not.toContain(internalNote);
      expect(text).toContain(entry.number);
      expect(text).toContain("515.00");
    }
  });

  it("extrait les prix par ligne, le total et la devise du PDF réel", async () => {
    const dossier = dossierFor(clientA, "d-a2", "DOS-2026-AAAAAA", "offer_draft");
    const offer = offerFor(dossier.id, "o-a2", "OFF-2026-AAAAAA-R1", "draft", 1);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(offer);
    mocks.state.offerLines.push(...linesFor(offer.id));

    const result = await publishOffer({ offerId: offer.id, actorId: "u-admin" });
    expect(result.ok).toBe(true);
    const { text } = await pdfText(result.pdf!);

    // Trois lignes, trois prix unitaires, trois montants, un total.
    for (const value of ["120.00", "240.00", "45.00", "225.00", "50.00", "515.00"]) {
      expect(text).toContain(value);
    }
    expect(text).toContain("NSN-100");
    expect(text).toContain("NSN-200");
    expect(text).toContain("NSN-300");
    expect(text).toContain("EUR");
    expectNoPrivateText(text);
  });

  it("conserve la révision dans le PDF et ne fuit pas l'autre client", async () => {
    const dossier = dossierFor(clientA, "d-a3", "DOS-2026-AAAAAA", "offer_draft");
    const revision2 = offerFor(dossier.id, "o-a3", "OFF-2026-AAAAAA-R2", "draft", 2);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(revision2);
    mocks.state.offerLines.push(...linesFor(revision2.id, revisedCart));

    const result = await publishOffer({ offerId: revision2.id, actorId: "u-admin" });
    expect(result.ok).toBe(true);
    const { text } = await pdfText(result.pdf!);

    expect(text).toContain("OFF-2026-AAAAAA-R2");
    expect(text).not.toContain("R1");
    expect(text).toContain("330.00");
    // Le total est celui porté par l'offre publiée (en-tête recalculé au
    // brouillon), pas la somme des lignes de ce jeu de test.
    expect(text).toContain("515.00");
    expect(text).not.toContain("605.00");
    expect(text).toContain(clientA.email);
    expect(text).not.toContain(clientB.email);
    expectNoPrivateText(text);
  });
});

describe("#81 — PDF réel : refus d'accès croisé et SMTP simulé", () => {
  it("refuse le PDF d'une offre à un autre client, et l'accepte pour son titulaire", async () => {
    const dossier = dossierFor(clientA, "d-a4", "DOS-2026-AAAAAA", "offer_draft");
    const offer = offerFor(dossier.id, "o-a4", "OFF-2026-AAAAAA-R1", "draft", 1);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(offer);
    mocks.state.offerLines.push(...linesFor(offer.id));

    const result = await publishOffer({ offerId: offer.id, actorId: "u-admin" });
    expect(result.ok).toBe(true);

    // Accès croisé : le client Bravo ne peut pas lire le PDF du client Alpha.
    await expect(getOfferPdfForCustomer({ offerId: offer.id, email: clientB.email })).resolves.toBeNull();
    // Titulaire : le PDF est lisible et porte bien son référence.
    const own = await getOfferPdfForCustomer({ offerId: offer.id, email: clientA.email });
    expect(own?.pdf).toBe(result.pdf);
    const { text } = await pdfText(own!.pdf);
    expect(text).toContain("OFF-2026-AAAAAA-R1");
  });

  it("refuse l'acceptation croisée d'une offre et ne crée aucune commande pour l'autre client", async () => {
    const dossier = dossierFor(clientA, "d-a5", "DOS-2026-AAAAAA", "offer_draft");
    const offer = offerFor(dossier.id, "o-a5", "OFF-2026-AAAAAA-R1", "draft", 1);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(offer);
    mocks.state.offerLines.push(...linesFor(offer.id));

    const result = await publishOffer({ offerId: offer.id, actorId: "u-admin" });
    expect(result.ok).toBe(true);

    const refused = await acceptOfferForCustomer({
      offerId: offer.id, customerId: "u-bravo", email: clientB.email, name: clientB.name,
    });
    expect(refused.ok).toBe(false);
    expect(mocks.state.orders).toHaveLength(0);
    expect(mocks.state.offers[0].status).toBe("published");
  });

  it("n'appelle le SMTP simulé qu'une fois, avec le PDF réel du seul destinataire", async () => {
    const dossier = dossierFor(clientB, "d-b6", "DOS-2026-BBBBBB", "offer_draft");
    const offer = offerFor(dossier.id, "o-b6", "OFF-2026-BBBBBB-R1", "draft", 1);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(offer);
    mocks.state.offerLines.push(...linesFor(offer.id));

    const result = await publishOffer({ offerId: offer.id, actorId: "u-admin" });
    expect(result.ok).toBe(true);

    expect(mocks.state.submissions).toHaveLength(1);
    const sent = mocks.state.submissions[0];
    expect(sent.to).toEqual([clientB.email]);
    expect(sent.pdfFilename).toBe("quotation-OFF-2026-BBBBBB-R1.pdf");

    const { text } = await pdfText(sent.pdf);
    expect(text).toContain("OFF-2026-BBBBBB-R1");
    expect(text).toContain(clientB.email);
    expect(text).not.toContain(clientA.email);
    expectNoPrivateText(text);
  });
});
