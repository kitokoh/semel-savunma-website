import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createCustomerDossier: vi.fn(),
  recentCommercialDossierCount: vi.fn(),
  sendCustomerQuoteReceipt: vi.fn(),
  sendQuoteNotification: vi.fn(),
  sendPushToAdmins: vi.fn(),
}));

vi.mock("./services/commercial-flow", () => ({
  acceptOfferByToken: vi.fn(), acceptOfferForCustomer: vi.fn(), allocateStockForLine: vi.fn(),
  changeLineTargetDate: vi.fn(), createDossier: vi.fn(), createShipment: vi.fn(),
  createCustomerDossier: mocks.createCustomerDossier, recentCommercialDossierCount: mocks.recentCommercialDossierCount,
  declineOfferByToken: vi.fn(), getDossier: vi.fn(), getOfferByToken: vi.fn(), linkLegacyDossier: vi.fn(),
  listDossiers: vi.fn(), listDossiersForEmail: vi.fn(), markShipmentDelivered: vi.fn(), publishOfferBatch: vi.fn(),
  requestOfferRevisionByToken: vi.fn(), saveOfferDraft: vi.fn(), updateOrderLine: vi.fn(), previewOfferModel: vi.fn(),
  declineOfferForCustomer: vi.fn(), requestOfferRevisionForCustomer: vi.fn(),
  getOfferPdfForCustomer: vi.fn(), getProformaPdfForCustomer: vi.fn(),
  createAfterSales: vi.fn(), updateAfterSales: vi.fn(), listAfterSales: vi.fn(), validateOffer: vi.fn(),
  publishOfferValidated: vi.fn(), resendOffer: vi.fn(), issueProforma: vi.fn(), listProformas: vi.fn(),
  createShipmentWithLines: vi.fn(), decideOfferLineByToken: vi.fn(), customerOfferAmounts: vi.fn(),
  LINE_STATUSES: ["pending", "allocated", "in_production", "qc", "ready", "shipped", "delivered", "backorder"],
}));
vi.mock("./services/email", () => ({
  sendCustomerQuoteReceipt: mocks.sendCustomerQuoteReceipt,
  sendQuoteNotification: mocks.sendQuoteNotification,
}));
vi.mock("./services/fcm", () => ({ sendPushToAdmins: mocks.sendPushToAdmins }));

import { commercialFlowRouter } from "./commercial-flow-router";
import * as flow from "./services/commercial-flow";

const productId = "11111111-1111-4111-8111-111111111111";
const dossier = {
  id: "22222222-2222-4222-8222-222222222222",
  reference: "DOS-2026-ABC123",
  customerName: "Buyer",
  customerEmail: "buyer@example.org",
  customerCompany: null,
  customerPhone: null,
  customerCountry: null,
  lines: [{ productCode: "NSN-01", productName: "Pump", quantity: 2 }],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.recentCommercialDossierCount.mockResolvedValue(0);
  mocks.createCustomerDossier.mockResolvedValue(dossier);
  mocks.sendCustomerQuoteReceipt.mockResolvedValue({ sent: true, id: "mail-1" });
  mocks.sendQuoteNotification.mockResolvedValue({ sent: true, id: "mail-2" });
  mocks.sendPushToAdmins.mockResolvedValue({ sent: 1, failed: 0, detail: null });
});

describe("commercialFlow customer requests", () => {
  it("creates a public multi-line quote dossier and reports notification outcomes", async () => {
    const caller = commercialFlowRouter.createCaller({ user: null } as never);
    const result = await caller.requestPublic({
      fullName: "Buyer", email: "BUYER@example.org", locale: "en",
      customerMessage: "Please quote these parts", lines: [{ productId, quantity: 2 }],
    });

    expect(mocks.createCustomerDossier).toHaveBeenCalledWith(expect.objectContaining({
      customerName: "Buyer", customerEmail: "buyer@example.org",
      lines: [{ productId, quantity: 2 }],
    }));
    expect(result.reference).toBe(dossier.reference);
    expect(result.notification).toEqual({ customerEmailSent: true, internalEmailSent: true, adminPushSent: 1 });
  });

  it("derives the authenticated customer's identity from the session", async () => {
    const caller = commercialFlowRouter.createCaller({ user: { id: "user-1", name: "Account buyer", email: "account@example.org", role: "user" } } as never);
    await caller.request({ locale: "fr", lines: [{ productId, quantity: 1 }] });
    expect(mocks.createCustomerDossier).toHaveBeenCalledWith(expect.objectContaining({
      customerId: "user-1", customerName: "Account buyer", customerEmail: "account@example.org",
    }));
  });

  it("records a per-line customer decision through the public token route", async () => {
    const { decideOfferLineByToken } = await import("./services/commercial-flow");
    vi.mocked(decideOfferLineByToken).mockResolvedValue({ ok: true, line: { id: "line-1" } } as never);
    const caller = commercialFlowRouter.createCaller({ user: null } as never);
    const token = "a".repeat(64);
    const lineId = "33333333-3333-4333-8333-333333333333";
    await caller.decideLine({ token, lineId, decision: "declined", reason: "Trop cher" });
    expect(decideOfferLineByToken).toHaveBeenCalledWith({
      token, lineId, decision: "declined", reason: "Trop cher",
    });
  });

  it("blocks a fourth request in ten minutes before creating another dossier", async () => {
    mocks.recentCommercialDossierCount.mockResolvedValue(3);
    const caller = commercialFlowRouter.createCaller({ user: null } as never);
    await expect(caller.requestPublic({
      fullName: "Buyer", email: "buyer@example.org", locale: "en", lines: [{ productId, quantity: 1 }],
    })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(mocks.createCustomerDossier).not.toHaveBeenCalled();
  });

  it("scopes decline, revision and document access to the signed-in customer", async () => {
    const caller = commercialFlowRouter.createCaller({
      user: { id: "user-1", name: "Account buyer", email: "account@example.org", role: "user" },
    } as never);
    const offerId = "33333333-3333-4333-8333-333333333333";
    vi.mocked(flow.declineOfferForCustomer).mockResolvedValue({ ok: true, already: false });
    vi.mocked(flow.requestOfferRevisionForCustomer).mockResolvedValue({ ok: true });
    vi.mocked(flow.getOfferPdfForCustomer).mockResolvedValue({ pdf: "JVBERi0=", fileName: "OFF-R1.pdf" });
    vi.mocked(flow.getProformaPdfForCustomer).mockResolvedValue(null);

    await caller.declineMine({ offerId, reason: "Trop cher" });
    expect(flow.declineOfferForCustomer).toHaveBeenCalledWith({
      offerId, customerId: "user-1", email: "account@example.org", reason: "Trop cher",
    });
    await caller.requestRevisionMine({ offerId, message: "Merci de corriger la quantité" });
    expect(flow.requestOfferRevisionForCustomer).toHaveBeenCalledWith({
      offerId, customerId: "user-1", email: "account@example.org", message: "Merci de corriger la quantité",
    });
    await expect(caller.offerPdfMine({ offerId })).resolves.toEqual({ pdf: "JVBERi0=", fileName: "OFF-R1.pdf" });
    await expect(caller.proformaPdfMine({ proformaId: offerId })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("requires an authenticated customer account for dossier decisions", async () => {
    const caller = commercialFlowRouter.createCaller({ user: { id: "user-1", name: "No mail", email: null, role: "user" } } as never);
    await expect(caller.declineMine({ offerId: "33333333-3333-4333-8333-333333333333" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(flow.declineOfferForCustomer).not.toHaveBeenCalled();
  });

  it("accepts an offer from the account without exposing a token and forwards the client IP", async () => {
    const offerId = "33333333-3333-4333-8333-333333333333";
    const order = { id: "order-1", reference: "CMD-2026-000777" };
    vi.mocked(flow.acceptOfferForCustomer).mockResolvedValue({ ok: true as const, already: false, order } as never);
    const caller = commercialFlowRouter.createCaller({
      user: { id: "user-1", name: "  Account buyer  ", email: "ACCOUNT@example.org", role: "user" },
      c: { req: { header: (name: string) => (name === "x-forwarded-for" ? "203.0.113.10, 10.0.0.1" : undefined) } },
    } as never);

    await expect(caller.acceptMine({ offerId })).resolves.toMatchObject({ ok: true, order });
    expect(flow.acceptOfferForCustomer).toHaveBeenCalledWith({
      offerId, customerId: "user-1", email: "ACCOUNT@example.org", name: "Account buyer", ip: "203.0.113.10",
    });
  });

  it("rejects account acceptance without an e-mail or when the offer is refused by the service", async () => {
    const offerId = "33333333-3333-4333-8333-333333333333";
    const noMail = commercialFlowRouter.createCaller({ user: { id: "user-1", email: null, role: "user" } } as never);
    await expect(noMail.acceptMine({ offerId })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(flow.acceptOfferForCustomer).not.toHaveBeenCalled();

    vi.mocked(flow.acceptOfferForCustomer).mockResolvedValue({
      ok: false as const, error: "Toutes les lignes ont été refusées : l'offre ne peut pas être acceptée.",
    });
    const caller = commercialFlowRouter.createCaller({
      user: { id: "user-1", name: "Buyer", email: "account@example.org", role: "user" },
      c: { req: { header: () => undefined } },
    } as never);
    await expect(caller.acceptMine({ offerId })).rejects.toMatchObject({
      code: "BAD_REQUEST", message: "Toutes les lignes ont été refusées : l'offre ne peut pas être acceptée.",
    });
  });

  it("exposes retained customer amounts through the token view without internal offer data", async () => {
    const token = "a".repeat(64);
    vi.mocked(flow.getOfferByToken).mockResolvedValue({
      offer: { id: "offer-1", revision: 2, number: "OFF-R2", status: "published", currency: "EUR", validUntil: "2099-12-31", internalNote: "marge interne" },
      dossier: { reference: "DOS-2026-ABC123", customerName: "Buyer", customerEmail: "buyer@example.org", customerCompany: null, locale: "fr", currency: "EUR", status: "offer_published", internalNote: "confidentiel" },
      lines: [{ id: "line-1", productCode: "A-1", productName: "Filtre", quantity: 2, unitPrice: "10.00", lineTotal: "20.00", fulfillmentPath: "stock", promisedQuantity: null, targetDate: null, decision: "declined", decidedAt: null, decisionReason: "Trop cher" }],
    } as never);
    vi.mocked(flow.customerOfferAmounts).mockReturnValue({
      subtotal: "0.00", shippingAmount: "0.00", taxAmount: "0.00", total: "0.00",
    });

    const caller = commercialFlowRouter.createCaller({ user: null } as never);
    const result = await caller.byToken({ token });
    expect(flow.customerOfferAmounts).toHaveBeenCalledWith(
      expect.objectContaining({ id: "offer-1" }),
      expect.arrayContaining([expect.objectContaining({ id: "line-1", decision: "declined" })]),
    );
    expect(result.offer.total).toBe("0.00");
    expect(result.lines[0]).toMatchObject({ id: "line-1", decision: "declined", decisionReason: "Trop cher" });
    expect(JSON.stringify(result)).not.toContain("marge interne");
    expect(JSON.stringify(result)).not.toContain("confidentiel");

    vi.mocked(flow.getOfferByToken).mockResolvedValue(null);
    await expect(caller.byToken({ token })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
