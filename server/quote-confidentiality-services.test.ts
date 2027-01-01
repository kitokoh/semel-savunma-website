import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * #81 — confidentialité des prix des devis B2B.
 *
 * Recette de service, sans PostgreSQL réel, sans SMTP réel, sans donnée client :
 * deux clients fictifs (`.test`), deux profils internes fictifs, panier de trois
 * lignes dont une sans tarif, puis tarif daté, mélange de devises, devis révisé,
 * blocage de l'envoi incomplet, unicité après reprise.
 *
 * Aucun routeur n'est modifié : les tests appellent directement les services
 * (`quote-mail`, `commercial-flow`) et n'importent ni `routers.ts` ni
 * `commercial-flow-router.ts`.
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
    tables: [] as string[],
  };
  return { state };
});

vi.mock("./_core/db", () => {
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

vi.mock("./services/vds-mail", async (importOriginal) => {
  const actual = (await importOriginal()) as typeof import("./services/vds-mail");
  return {
    ...actual,
    localReady: () => true,
    submitLocal: vi.fn(async () => "message-id-test"),
  };
});

vi.mock("./services/invoice-pdf", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./services/invoice-pdf")>();
  return {
    ...actual,
    // The automatic queue validates the actual attachment before archiving it.
    // The manual offer test below inspects the unencoded input for private data.
    buildInvoicePdf: (data: Parameters<typeof actual.buildInvoicePdf>[0]) =>
      data.reference.startsWith("PF-DEV-") ? actual.buildInvoicePdf(data)
        : Buffer.from(JSON.stringify({ lines: data.lines, total: data.totalAmount, note: data.note }), "utf8"),
    invoiceFilename: (number: string) => `${number}.pdf`,
  };
});

vi.mock("./services/document-mail", () => ({
  dispatchDocument: vi.fn(async () => ({ sent: true, detail: null })),
}));

vi.mock("./services/packing-list", () => ({
  buildPackingListPdf: () => Buffer.from("%PDF-1.4 test", "utf8"),
  packingListFilename: () => "packing.pdf",
}));

vi.mock("./cms", () => ({
  readStoredSettings: async () => ({}),
}));

vi.mock("./services/fcm", () => ({
  sendPushToAdmins: async () => ({ sent: 1, failed: 0, detail: null }),
  sendPushToUser: async () => ({ sent: 1, failed: 0, detail: null }),
  orderStepPushContent: () => ({ title: "t", body: "b" }),
}));

vi.mock("./services/trade-profile", () => ({
  readTradeCompany: async () => ({ legalName: "DEMO", address: "Ankara", country: "TR", email: "demo@example.invalid", phone: "—" }),
  documentProfile: async () => ({
    company: { name: "SEMEL SAVUNMA (fictif)", address: "Adresse fictive", city: "Ankara", country: "TR" },
    signatory: undefined,
  }),
  normalizeMarks: () => ({}),
}));

import { quoteMessage, quoteReplyDelayBounds, deliverNextQuote } from "./services/quote-mail";
import { db } from "./_core/db";
import { prepareMail } from "./services/vds-mail";
import { publishOffer, ensureOrderForAcceptedOffer } from "./services/commercial-flow";

// ── Profils fictifs ──────────────────────────────────────────────────────────

const clientA = { name: "Client Alpha Fictif", email: "alpha.client@example.test", locale: "fr" };
const clientB = { name: "Client Bravo Fictif", email: "bravo.client@example.test", locale: "en" };
const internalAdmin = { name: "Admin Fictif", email: "admin.fictif@example.test", role: "admin" };
const internalSales = { name: "Commercial Fictif", email: "commercial.fictif@example.test", role: "admin" };

// ── Panier de trois lignes dont une sans tarif ───────────────────────────────

const cart = [
  { id: "p-pompe", code: "NSN-100", name: "Pompe hydraulique fictive", quantity: 2 },
  { id: "p-joint", code: "NSN-200", name: "Joint étanche fictif", quantity: 5 },
  { id: "p-capteur", code: "NSN-300", name: "Capteur pression fictif", quantity: 1 },
];

const datedPrice = { id: "p-pompe", amount: "120.00", currency: "EUR" };
const fullPrices = [
  datedPrice,
  { id: "p-joint", amount: "45.00", currency: "TRY" },
  { id: "p-capteur", amount: "50.00", currency: "EUR" },
];

type Job = {
  id: string; email: string; locale: string; year: number;
  items: Array<{ id: string; code: string; name: string; quantity: number }>;
  stage: "receipt" | "reply"; attempts: number; handled: boolean;
};

function jobFor(client: { email: string; locale: string }, stage: Job["stage"], items = cart, id = "11111111-1111-4111-8111-111111111111"): Job {
  return { id, email: client.email, locale: client.locale, year: 2026, items, stage, attempts: 0, handled: false };
}

const internalNote = "NOTE INTERNE FICTIVE — marge 38%, ne jamais montrer au client";
const privateCost = "77.00";

function expectNoPrivateData(html: string, allowedEmails: string[] = []) {
  expect(html.toLowerCase()).not.toContain("note interne");
  expect(html.toLowerCase()).not.toContain("internal note");
  expect(html).not.toContain(internalNote);
  expect(html).not.toContain(privateCost);
  for (const internal of [internalAdmin, internalSales]) {
    expect(html).not.toContain(internal.email);
  }
  for (const email of [clientA.email, clientB.email]) {
    if (!allowedEmails.includes(email)) expect(html).not.toContain(email);
  }
}

function dossierFor(client: { name: string; email: string }, id: string, reference: string, status: string) {
  return {
    id, reference, status, currency: "EUR", locale: "fr",
    customerName: client.name, customerEmail: client.email,
    customerCompany: null, customerAddress: null, customerPhone: null,
    customerCountry: "FR", customerTaxId: null, customerTaxOffice: null,
    customerMessage: null, internalNote,
    createdAt: new Date("2026-12-29"), updatedAt: new Date("2026-12-29"),
  };
}

function offerFor(dossierId: string, id: string, number: string, status: string) {
  return {
    id, dossierId, revision: 1, number, status, currency: "EUR",
    subtotal: "240.00", shippingAmount: null, taxAmount: null, total: "240.00",
    validUntil: "2027-01-28", customerMessage: "Merci pour votre demande fictive",
    internalNote, pdfBase64: "JVBERi0=", requestCustomerMark: false, acceptedPdfBase64: null,
    tokenHash: null, tokenExpiresAt: null, sentAt: null, sentTo: null,
    deliveryStatus: "sending", deliveryDetail: null, messageId: null,
    validatedBy: "u-admin", validatedAt: new Date("2026-12-29"),
    validationNote: internalNote, acceptedAt: null, acceptedBy: null, acceptedIp: null,
    declinedAt: null, declinedReason: null, createdBy: "u-admin",
    createdAt: new Date("2026-12-29"), updatedAt: new Date("2026-12-29"),
  };
}

function offerLinesFor(offerId: string) {
  return cart.map((line, index) => ({
    id: `ol-${offerId}-${index}`, offerId, position: index,
    productCode: line.code, productName: line.name, nsn: null, partNumber: null,
    quantity: line.quantity, unitPrice: index === 0 ? "120.00" : index === 1 ? "45.00" : "50.00",
    lineTotal: index === 0 ? "240.00" : index === 1 ? "225.00" : "50.00",
    fulfillmentPath: "stock", promisedQuantity: null, targetDate: null,
    decision: "pending", decidedAt: null, decisionReason: null,
  }));
}

beforeEach(() => {
  vi.restoreAllMocks();
  mocks.state.dossiers = [];
  mocks.state.offers = [];
  mocks.state.offerLines = [];
  mocks.state.orders = [];
  mocks.state.orderLines = [];
  mocks.state.notifications = [];
  mocks.state.audits = [];
  mocks.state.tables = [];
});

describe("#81 — devis : confidentialité, tarif daté, devises, révision", () => {
  it("isole les deux clients et n'adresse jamais un devis à un profil interne", () => {
    const a = quoteMessage(jobFor(clientA, "receipt"), []);
    const b = quoteMessage(jobFor(clientB, "receipt"), []);
    expect(a.message.to).toEqual([clientA.email]);
    expect(b.message.to).toEqual([clientB.email]);
    expect(a.message.html).not.toContain(clientB.email);
    expect(b.message.html).not.toContain(clientA.email);
    for (const internal of [internalAdmin, internalSales]) {
      expect(a.message.to).not.toContain(internal.email);
      expect(b.message.to).not.toContain(internal.email);
    }
  });

  it("bloque l'envoi incomplet : trois lignes dont une sans tarif restent en attente, sans prix partiel", () => {
    const partial = [datedPrice, { id: "p-joint", amount: "45.00", currency: "TRY" }];
    const msg = quoteMessage(jobFor(clientA, "reply"), partial);
    expect(msg.result).toBe("waiting");
    expect(msg.message.html).not.toContain("120.00");
    expect(msg.message.html).not.toContain("45.00");
    expect(msg.message.html).not.toContain(">Total<");
    expectNoPrivateData(msg.message.html, [clientA.email]);
  });

  it("applique le tarif daté applicable et rend le devis complet uniquement quand toutes les lignes sont tarifées", () => {
    const msg = quoteMessage(jobFor(clientA, "reply"), fullPrices);
    expect(msg.result).toBe("priced");
    expect(msg.message.to).toEqual([clientA.email]);
    expect(msg.message.html).toContain("120");
    expect(msg.message.html).toContain("45");
    expect(msg.message.html).toContain("50");
    expect(msg.message.html).toContain("EUR");
    expect(msg.message.html).toContain("TRY");
    expectNoPrivateData(msg.message.html, [clientA.email]);
  });

  it("sépare les devises : trois totaux distincts, jamais un total unique mélangé", () => {
    const prices = [
      { id: "p-pompe", amount: "10.00", currency: "EUR" },
      { id: "p-joint", amount: "20.00", currency: "TRY" },
      { id: "p-capteur", amount: "5.00", currency: "USD" },
    ];
    const msg = quoteMessage(jobFor(clientB, "reply"), prices);
    expect(msg.result).toBe("priced");
    expect((msg.message.html.match(/Total/g) ?? []).length).toBe(3);
    for (const currency of ["EUR", "TRY", "USD"]) expect(msg.message.html).toContain(currency);
    expectNoPrivateData(msg.message.html, [clientB.email]);
  });

  it("révise un devis : nouvelle quantité, nouveau prix, nouvelle référence, aucune fuite vers l'autre client", () => {
    const revised = cart.map((line) => (line.id === "p-pompe" ? { ...line, quantity: 3 } : line));
    const prices = [
      { id: "p-pompe", amount: "110.00", currency: "EUR" },
      { id: "p-joint", amount: "45.00", currency: "TRY" },
      { id: "p-capteur", amount: "50.00", currency: "EUR" },
    ];
    const original = quoteMessage(jobFor(clientA, "reply", cart, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"), prices);
    const revision = quoteMessage(jobFor(clientA, "reply", revised, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"), prices);
    expect(revision.result).toBe("priced");
    expect(revision.message.to).toEqual([clientA.email]);
    expect(revision.message.subject).toContain("DEV-2026-BBBBBB");
    expect(revision.message.subject).not.toBe(original.message.subject);
    expect(revision.message.html).toContain("110");
    expect(revision.message.html).not.toContain(clientB.email);
    expectNoPrivateData(revision.message.html, [clientA.email]);
  });

  it("borne le délai de réponse du devis", () => {
    expect(quoteReplyDelayBounds({})).toEqual({ minSeconds: 300, maxSeconds: 600 });
    expect(quoteReplyDelayBounds({ "commercial.quoteDelayMinMinutes": "1", "commercial.quoteDelayMaxMinutes": "30" }))
      .toEqual({ minSeconds: 60, maxSeconds: 1800 });
    expect(quoteReplyDelayBounds({ "commercial.quoteDelayMinMinutes": "0", "commercial.quoteDelayMaxMinutes": "999" }))
      .toEqual({ minSeconds: 300, maxSeconds: 600 });
  });
});

describe("#81 — devis : file d'attente, reprise et unicité", () => {
  it("ne renvoie pas de second mail client tant qu'une ligne reste sans tarif, puis envoie une seule fois après reprise", async () => {
    const job = jobFor(clientA, "reply");
    const execute = vi.spyOn(db, "execute");
    execute
      .mockResolvedValueOnce({ rows: [job] } as never)
      .mockResolvedValueOnce({ rows: [datedPrice, { id: "p-joint", amount: "45.00", currency: "TRY" }] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);
    const deliver = vi.fn(async () => "msg-1");

    await expect(deliverNextQuote(job.id, deliver as never)).resolves.toBe(true);
    expect(deliver).not.toHaveBeenCalled();

    execute
      .mockResolvedValueOnce({ rows: [{ ...job, attempts: 1 }] } as never)
      .mockResolvedValueOnce({ rows: fullPrices } as never)
      .mockResolvedValueOnce({ rows: [{ quote_id: job.id }] } as never) // Archive saved.
      .mockResolvedValueOnce({ rows: [] } as never);

    await expect(deliverNextQuote(job.id, deliver as never)).resolves.toBe(true);
    expect(deliver).toHaveBeenCalledTimes(1);
    const message = (deliver as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(message.html).toContain("EUR");
    expect(message.html).toContain("TRY");
    expect(message.to).toEqual([clientA.email]);
    expect(message.pdfFilename).toMatch(/^PF-DEV-.*-R1\.pdf$/);
    expect(Buffer.from(message.pdf, "base64").subarray(0, 5).toString()).toBe("%PDF-");
    expectNoPrivateData(message.html, [clientA.email]);
  });

  it("réutilise le même Message-ID déterministe lors de la reprise (pas de doublon de devis)", () => {
    const job = jobFor(clientA, "reply");
    const message = quoteMessage(job, fullPrices).message;
    const first = prepareMail(message as never);
    const retry = prepareMail(message as never);
    expect(first.id).toBe(retry.id);
    expect(first.id).toBe(`quote-${job.id}-reply@semelsavunma.com.tr`);
  });
});

describe("#81 — devis : PDF, notification et commande sans donnée privée", () => {
  it("le PDF et la notification d'une offre publiée ne contiennent ni note interne ni coût interne", async () => {
    const dossier = dossierFor(clientB, "d-dossier-b", "DOS-2026-BBBBBB", "offer_draft");
    const offer = offerFor(dossier.id, "o-2", "OFF-2026-BBBBBB-R1", "draft");
    const offerLines = offerLinesFor(offer.id);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(offer);
    mocks.state.offerLines.push(...offerLines);

    const result = await publishOffer({ offerId: offer.id, actorId: "u-admin", actorEmail: internalAdmin.email });
    expect(result.ok).toBe(true);

    const pdfText = Buffer.from(result.pdf!, "base64").toString("utf8");
    expect(pdfText).not.toContain(internalNote);
    expect(pdfText).not.toContain(privateCost);
    expect(pdfText).not.toContain(clientA.email);
    expect(pdfText).toContain("120.00");

    const notification = mocks.state.notifications.find((row) => row.template === "offer_published");
    expect(notification?.recipient).toBe(clientB.email);
    expect(JSON.stringify(notification ?? {})).not.toContain(internalNote);
    expect(JSON.stringify(notification ?? {})).not.toContain(privateCost);
    expect(JSON.stringify(notification ?? {})).not.toContain(clientA.email);
  });

  it("l'acceptation d'une offre ne crée qu'une seule commande, même rejouée", async () => {
    const dossier = dossierFor(clientA, "d-dossier-a", "DOS-2026-AAAAAA", "offer_published");
    const offer = offerFor(dossier.id, "o-3", "OFF-2026-AAAAAA-R1", "published");
    const offerLines = offerLinesFor(offer.id);
    mocks.state.dossiers.push(dossier);
    mocks.state.offers.push(offer);
    mocks.state.offerLines.push(...offerLines);

    await expect(ensureOrderForAcceptedOffer(offer as never, dossier as never)).rejects.toThrow(/acceptée/);
    expect(mocks.state.orders).toHaveLength(0);
    offer.status = "accepted";
    const first = await ensureOrderForAcceptedOffer(offer as never, dossier as never);
    expect(first).toBeTruthy();
    const second = await ensureOrderForAcceptedOffer(offer as never, dossier as never);
    expect(second).toStrictEqual(first);
    expect(mocks.state.orders.filter((row) => row.offerId === offer.id)).toHaveLength(1);
    expect(mocks.state.orders[0].idempotencyKey).toBe(`offer:${offer.id}`);
    expect(JSON.stringify(mocks.state.orders[0])).not.toContain(internalNote);
  });
});
