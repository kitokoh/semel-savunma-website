import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Tests #218 : décisions par ligne, refus de toutes les lignes, décisions
// concurrentes et cohérence du montant accepté (taxe proratisée, transport
// conservé, PDF/proforma alignés).

const q = vi.hoisted(() => ({
  selects: [] as unknown[][],
  updates: [] as unknown[][],
  inserts: [] as unknown[][],
  inserted: [] as unknown[],
  audits: [] as unknown[],
}));

function chainable() {
  const result = () => Promise.resolve(q.selects.shift() ?? []);
  const afterWhere = {
    limit: () => result(),
    orderBy: () => result(),
    then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => result().then(resolve, reject),
  };
  return {
    from: () => ({
      where: () => afterWhere,
      orderBy: () => result(),
    }),
  };
}

const tx = {
  insert: () => ({ values: (v: unknown) => { q.inserted.push(v); return { returning: () => Promise.resolve(q.inserts.shift() ?? []) }; } }),
  update: () => ({ set: () => ({ where: () => Promise.resolve([]) }) }),
};

vi.mock("../_core/db", () => ({
  db: {
    select: () => chainable(),
    update: () => ({ set: () => ({ where: () => ({ returning: () => Promise.resolve(q.updates.shift() ?? []) }) }) }),
    insert: () => ({
      values: (v: unknown) => {
        q.inserted.push(v);
        const rows = q.inserts.shift() ?? [];
        return Object.assign(Promise.resolve(rows), { returning: () => Promise.resolve(rows) });
      },
    }),
  },
  atomic: async (build: (d: typeof tx) => unknown[]) => Promise.all(build(tx)),
  isUniqueViolation: () => false,
}));
vi.mock("../db", () => ({
  writeAudit: vi.fn(async (input: unknown) => { q.audits.push(input); }),
  findUserIdByEmail: vi.fn(async () => null),
  applyInventoryOperation: vi.fn(),
}));
vi.mock("../cms", () => ({ readStoredSettings: vi.fn(async () => ({})) }));
vi.mock("./vds-mail", () => ({ localReady: () => false, submitLocal: vi.fn() }));
vi.mock("./fcm", () => ({
  sendPushToAdmins: vi.fn(async () => ({ sent: 0, failed: 0, detail: null })),
  sendPushToUser: vi.fn(async () => ({ sent: 0, failed: 0, detail: null })),
  orderStepPushContent: vi.fn(() => ({ title: "t", body: "b", data: {} })),
}));

import {
  acceptedOrderTotals,
  customerOfferAmounts,
  getOfferPdfForCustomer,
  getOfferByToken,
  acceptOfferByToken,
  acceptOfferForCustomer,
  declineOfferForCustomer,
  requestOfferRevisionForCustomer,
  decideOfferLineByToken,
} from "./commercial-flow";
import { writeAudit } from "../db";
import { sendPushToAdmins } from "./fcm";

const token = "a".repeat(64);
const offerId = "11111111-1111-4111-8111-111111111111";
const dossierId = "22222222-2222-4222-8222-222222222222";
const lineA = "33333333-3333-4333-8333-333333333333";
const lineB = "44444444-4444-4444-8444-444444444444";

const dossier = {
  id: dossierId, reference: "DOS-2026-ABC123", customerName: "Buyer", customerEmail: "buyer@example.org",
  customerCompany: null, customerAddress: null, locale: "fr", currency: "EUR", status: "offer_published",
  customerMessage: null, internalNote: null, createdAt: new Date(), updatedAt: new Date(),
};
const offer = {
  id: offerId, dossierId, revision: 1, number: "OFF-1", status: "published", currency: "EUR",
  subtotal: "30.00", shippingAmount: "10.00", taxAmount: "6.00", total: "46.00",
  validUntil: "2099-12-31", customerMessage: null, internalNote: null, pdfBase64: null,
  tokenHash: createHash("sha256").update(token).digest("hex"), tokenExpiresAt: null, sentAt: new Date(), sentTo: "buyer@example.org",
  deliveryStatus: "sent", deliveryDetail: null, messageId: null, validatedBy: null, validatedAt: null,
  validationNote: null, acceptedAt: null, acceptedBy: null, acceptedIp: null, declinedAt: null,
  declinedReason: null, createdBy: null, createdAt: new Date(), updatedAt: new Date(),
};
const lines = [
  { id: lineA, offerId, position: 0, productCode: "A-1", productName: "Filtre", quantity: 2, unitPrice: "10.00", lineTotal: "20.00", fulfillmentPath: "stock", promisedQuantity: null, targetDate: null, decision: "pending", decidedAt: null, decisionReason: null },
  { id: lineB, offerId, position: 1, productCode: "B-2", productName: "Joint", quantity: 1, unitPrice: "10.00", lineTotal: "10.00", fulfillmentPath: "stock", promisedQuantity: null, targetDate: null, decision: "pending", decidedAt: null, decisionReason: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  q.selects = [];
  q.updates = [];
  q.inserts = [];
  q.inserted = [];
  q.audits = [];
});

describe("offres visibles par le client", () => {
  it("ferme le lien à minuit à Istanbul même si le jeton reste valide", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const lastDay = { ...offer, validUntil: "2026-12-31", tokenExpiresAt: new Date("2027-01-05T00:00:00Z") };
      vi.setSystemTime(new Date("2026-12-31T20:59:59Z"));
      q.selects.push([lastDay], [dossier], lines);
      expect((await getOfferByToken(token))?.offer.id).toBe(offerId);
      vi.setSystemTime(new Date("2026-12-31T21:00:00Z"));
      q.selects.push([lastDay], [dossier], lines);
      expect(await getOfferByToken(token)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("ne livre ni lien ni PDF d'un brouillon même au titulaire", async () => {
    const draft = { ...offer, status: "draft", pdfBase64: "private" };
    q.selects.push([draft], [dossier], lines);
    expect(await getOfferByToken(token)).toBeNull();
    q.selects = [[draft], [dossier]];
    expect(await getOfferPdfForCustomer({ offerId, email: dossier.customerEmail })).toBeNull();
  });

  it("affiche les montants retenus et conserve la révision publiée", () => {
    expect(customerOfferAmounts(offer, lines).total).toBe("46.00");
    expect(customerOfferAmounts(offer, [lines[0], { ...lines[1], decision: "declined" }])).toEqual({
      subtotal: "20.00", taxAmount: "4.00", shippingAmount: "10.00", total: "34.00",
    });
    expect(customerOfferAmounts(offer, lines.map(line => ({ ...line, decision: "declined" })))).toEqual({
      subtotal: "0.00", taxAmount: "0.00", shippingAmount: "0.00", total: "0.00",
    });
    expect(offer.total).toBe("46.00");
  });

  it("bloque une offre sans ligne", async () => {
    q.selects.push([offer], [dossier], [], []);
    expect(await acceptOfferByToken({ token, name: "Buyer" })).toMatchObject({ ok: false });
    expect(q.inserted).toHaveLength(0);
  });
});

describe("décision par ligne — refus de toutes les lignes", () => {
  it("refuse l'acceptation sans changer le statut de l'offre", async () => {
    const declined = lines.map((line) => ({ ...line, decision: "declined" }));
    // getOfferByToken : offre, dossier, lignes ; puis contrôle des lignes retenues
    q.selects.push([offer], [dossier], declined, declined);
    const result = await acceptOfferByToken({ token, name: "Buyer" });
    expect(result).toMatchObject({ ok: false });
    expect(result.ok === false && result.error).toContain("Toutes les lignes");
    // Aucune écriture de statut n'a été tentée.
    expect(q.updates).toHaveLength(0);
  });

  it("accepte quand au moins une ligne reste retenue", async () => {
    const partial = [lines[0], { ...lines[1], decision: "declined" }];
    q.selects.push([offer], [dossier], partial, partial);
    q.updates.push([{ ...offer, status: "accepted" }]); // offre acceptée
    q.updates.push([]); // dossier
    q.selects.push([]); // commande existante ?
    q.selects.push(partial); // lignes pour la commande
    q.inserts.push([{ id: "order-1", reference: "CMD-1", total: "30.00" }]); // commande
    q.inserts.push([{ id: "ol-1" }]); // lignes de commande
    q.inserts.push([{ id: "ev-1" }]); // événement
    q.inserts.push([]); // notification
    const result = await acceptOfferByToken({ token, name: "Buyer" });
    expect(result).toMatchObject({ ok: true });
    const orderInsert = q.inserted[0] as { total: string };
    expect(orderInsert.total).toBe("34.00"); // 20.00 retenus + 10.00 transport + 4.00 taxe proratisée
  });
});

describe("décision par ligne — concurrence", () => {
  it("refuse la décision si l'offre n'est plus publiée au moment de l'écriture", async () => {
    q.selects.push([offer], [dossier], lines);
    q.updates.push([]); // la mise à jour conditionnelle ne retourne rien
    const result = await decideOfferLineByToken({ token, lineId: lineA, decision: "declined", reason: "Trop cher" });
    expect(result).toMatchObject({ ok: false });
    expect(result.ok === false && result.error).toContain("statut");
    expect(q.audits).toHaveLength(0);
  });

  it("refuse la décision pendant une demande de révision", async () => {
    q.selects.push([offer], [{ ...dossier, status: "revision_requested" }], lines);
    const result = await decideOfferLineByToken({ token, lineId: lineA, decision: "accepted" });
    expect(result).toMatchObject({ ok: false });
    expect(q.updates).toHaveLength(0);
  });

  it("enregistre la décision et l'audit quand l'offre est encore publiée", async () => {
    q.selects.push([offer], [dossier], lines);
    q.updates.push([{ ...lines[0], decision: "declined", decisionReason: "Trop cher" }]);
    const result = await decideOfferLineByToken({ token, lineId: lineA, decision: "declined", reason: "Trop cher" });
    expect(result).toMatchObject({ ok: true });
    expect(q.audits).toHaveLength(1);
  });
});

describe("montant accepté — cohérence taxes et transport", () => {
  it("reprend la taxe de l'offre quand toutes les lignes sont retenues", () => {
    const totals = acceptedOrderTotals(offer, lines);
    expect(totals.subtotal).toBe("30.00");
    expect(totals.shipping).toBe("10.00");
    expect(totals.tax).toBe("6.00");
    expect(totals.total).toBe("46.00");
  });

  it("proratise la taxe et conserve le transport en cas de refus partiel", () => {
    const partial = [lines[0], { ...lines[1], decision: "declined" }];
    const totals = acceptedOrderTotals(offer, partial);
    expect(totals.retained).toHaveLength(1);
    expect(totals.subtotal).toBe("20.00");
    expect(totals.shipping).toBe("10.00");
    expect(totals.tax).toBe("4.00"); // 6.00 × 20/30
    expect(totals.total).toBe("34.00");
  });

  it("arrondit la taxe proratisée au centime le plus proche", () => {
    const partial = [lines[0], { ...lines[1], decision: "declined" }];
    const totals = acceptedOrderTotals({ ...offer, taxAmount: "5.00" }, partial);
    expect(totals.tax).toBe("3.33"); // 5.00 × 20/30 = 3.333…
  });

  it("sans taxe ni transport, le total égale le sous-total retenu", () => {
    const partial = [lines[0], { ...lines[1], decision: "declined" }];
    const totals = acceptedOrderTotals({ ...offer, shippingAmount: null, taxAmount: null }, partial);
    expect(totals.total).toBe("20.00");
  });
});

describe("portail client — décisions par compte (sans jeton)", () => {
  const customer = {
    offerId, customerId: "user-1", email: " BUYER@example.org ", name: "Account buyer", ip: "203.0.113.10",
  };

  it("refuse une offre d'un autre titulaire ou un brouillon sans aucune écriture", async () => {
    q.selects.push([offer], [{ ...dossier, customerEmail: "other@example.org" }]);
    await expect(acceptOfferForCustomer(customer)).resolves.toEqual({
      ok: false, error: "Offre introuvable.",
    });
    q.selects.push([{ ...offer, status: "draft" }]);
    await expect(declineOfferForCustomer(customer)).resolves.toEqual({
      ok: false, error: "Offre introuvable.",
    });
    q.selects.push([]);
    await expect(requestOfferRevisionForCustomer({ ...customer, message: "Corriger la quantité" })).resolves.toEqual({
      ok: false, error: "Offre introuvable.",
    });
    expect(q.updates).toHaveLength(0);
    expect(q.inserted).toHaveLength(0);
  });

  it("refuse l'acceptation par compte si toutes les lignes sont déclinées", async () => {
    const declined = lines.map((line) => ({ ...line, decision: "declined" }));
    q.selects.push([offer], [dossier], declined, declined);
    const result = await acceptOfferForCustomer(customer);
    expect(result).toMatchObject({ ok: false });
    expect(result.ok === false && result.error).toContain("Toutes les lignes");
    expect(q.updates).toHaveLength(0);
    expect(q.inserted).toHaveLength(0);
  });

  it("crée une seule commande avec les lignes retenues et l'audit du compte", async () => {
    const partial = [lines[0], { ...lines[1], decision: "declined" }];
    q.selects.push([offer], [dossier], partial, [], partial); // offre, dossier, contrôle des lignes, commande existante, lignes de la commande
    q.updates.push([{ ...offer, status: "accepted" }]); // acceptation
    q.selects.push([]); // aucune commande existante
    q.selects.push(partial); // lignes pour la commande
    q.inserts.push([{ id: "order-1", reference: "CMD-1", total: "34.00" }]);
    q.inserts.push([{ id: "ol-1" }]);
    q.inserts.push([{ id: "ev-1" }]);
    q.inserts.push([]); // journal de notification

    const result = await acceptOfferForCustomer(customer);
    expect(result).toMatchObject({ ok: true, already: false, order: { id: "order-1" } });
    expect(q.inserted[0]).toMatchObject({ total: "34.00", idempotencyKey: `offer:${offerId}` });
    expect(q.inserted[1]).toEqual([
      expect.objectContaining({ offerLineId: lineA, productCode: "A-1" }),
    ]);
    expect(q.audits).toEqual(expect.arrayContaining([
      expect.objectContaining({ actorId: "user-1", action: "commercial_offer.accepted" }),
    ]));
  });

  it("est idempotent sur une offre déjà acceptée sans créer de seconde commande", async () => {
    const existingOrder = { id: "order-1", reference: "CMD-1", total: "46.00" };
    q.selects.push([{ ...offer, status: "accepted" }], [dossier], [existingOrder]);
    const result = await acceptOfferForCustomer(customer);
    expect(result).toMatchObject({ ok: true, already: true, order: existingOrder });
    expect(q.inserted).toHaveLength(0);
    expect(q.updates).toHaveLength(0);
  });

  it("met à jour le motif sans dupliquer l'audit ni le push lors d'une révision répétée", async () => {
    q.selects.push([offer], [{ ...dossier, status: "revision_requested" }]);
    await expect(requestOfferRevisionForCustomer({
      ...customer, message: "Merci de revoir le délai",
    })).resolves.toEqual({ ok: true });
    expect(writeAudit).not.toHaveBeenCalled();
    expect(sendPushToAdmins).not.toHaveBeenCalled();

    q.selects.push([offer], [dossier]);
    await expect(requestOfferRevisionForCustomer({
      ...customer, message: "Merci de revoir le délai",
    })).resolves.toEqual({ ok: true });
    expect(writeAudit).toHaveBeenCalledTimes(1);
    expect(sendPushToAdmins).toHaveBeenCalledTimes(1);
  });

  it("bloque le refus par compte pendant une demande de révision", async () => {
    q.selects.push([offer], [{ ...dossier, status: "revision_requested" }]);
    await expect(declineOfferForCustomer({ ...customer, reason: "Trop cher" })).resolves.toEqual({
      ok: false, error: "Une demande de révision est en cours.",
    });
    expect(q.updates).toHaveLength(0);
    expect(writeAudit).not.toHaveBeenCalled();
  });
});
