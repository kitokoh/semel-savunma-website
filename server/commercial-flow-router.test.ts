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
  createShipmentWithLines: vi.fn(), decideOfferLineByToken: vi.fn(),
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
});
