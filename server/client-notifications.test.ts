import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listDossiersForEmail: vi.fn(),
  readRows: [] as { notificationKey: string; readAt: Date }[],
}));

vi.mock("./services/commercial-flow", () => ({
  listDossiersForEmail: mocks.listDossiersForEmail,
}));
vi.mock("./_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(mocks.readRows),
      }),
    }),
  },
}));

import { buildCommercialNotifications, isCommercialNotificationKey } from "./services/client-notifications";
import { DICTIONARIES, LOCALES } from "../client/src/i18n/dictionary";

const baseDossier = {
  id: "d1", reference: "DOS-2026-ABC123", status: "ordered", currency: "EUR", locale: "fr",
  customerMessage: null, createdAt: new Date("2026-02-04T10:00:00Z"), updatedAt: new Date("2026-02-06T09:00:00Z"),
  lines: [{ id: "l1", productCode: "A-1", productName: "Filtre", quantity: 4, fulfillmentPath: "stock", promisedQuantity: null, targetDate: null }],
  offers: [{
    id: "o2", revision: 2, number: "OFF-R2", status: "published", currency: "EUR",
    subtotal: "20.00", shippingAmount: "3.00", taxAmount: "2.00", total: "25.00", validUntil: "2099-12-31",
    customerMessage: null, sentAt: new Date("2026-02-05T10:00:00Z"), acceptedAt: null, declinedAt: null,
    hasPdf: true, lines: [],
  }],
  order: {
    id: "ord1", reference: "CMD-1", status: "in_progress", currency: "EUR", total: "25.00",
    createdAt: new Date("2026-02-06T09:00:00Z"),
    lines: [{ id: "ol1", productCode: "A-1", productName: "Filtre", quantity: 4, unitPrice: "10.00", fulfillmentPath: "production", status: "qc", shippedQuantity: 0, deliveredQuantity: 0, targetDate: "2026-12-20", actualDate: null }],
    shipments: [{ id: "sh1", carrier: "DHL", trackingNumber: "TRK-1", shippedAt: new Date("2026-12-10T08:00:00Z"), deliveredAt: null, status: "in_transit", proofReference: null, createdAt: new Date("2026-12-10T08:00:00Z"), lines: [] }],
    events: [{ id: "e1", lineId: "ol1", type: "line_status", status: "qc", createdAt: new Date("2026-12-05T12:00:00Z") }],
    dateChanges: [{ id: "ch1", lineId: "ol1", previousDate: "2026-12-01", newDate: "2026-12-20", customerMessage: "Délai ajusté.", createdAt: new Date("2026-12-01T12:00:00Z") }],
    proformas: [{ id: "pf1", number: "PF-1", currency: "EUR", subtotal: "20.00", shippingAmount: null, taxAmount: null, total: "25.00", deliveryTerms: null, validUntil: null, issuedAt: new Date("2026-12-02T10:00:00Z"), hasPdf: true }],
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readRows = [];
  mocks.listDossiersForEmail.mockResolvedValue([baseDossier]);
});

describe("commercial client notifications", () => {
  it("builds a persisted, linked and localized feed from the customer's own dossier", async () => {
    const rows = await buildCommercialNotifications({ userId: "u1", email: "client@example.org" });
    const keys = rows.map((row) => row.id);
    expect(keys).toContain("dossier-offer:o2");
    expect(keys).toContain("dossier-event:e1");
    expect(keys).toContain("dossier-date:ch1");
    expect(keys).toContain("dossier-shipment:sh1");
    expect(keys).toContain("dossier-proforma:pf1");
    const offer = rows.find((row) => row.id === "dossier-offer:o2")!;
    expect(offer.kind).toBe("offer");
    expect(offer.dossierId).toBe("d1");
    expect(offer.dossierReference).toBe("DOS-2026-ABC123");
    expect(offer.title).toBe("Nouvelle offre R2");
    expect(offer.body).toContain("OFF-R2");
    expect(offer.body).toContain("2099-12-31");
    const date = rows.find((row) => row.id === "dossier-date:ch1")!;
    expect(date.body).toContain("2026-12-20");
    expect(date.body).toContain("Délai ajusté.");
    expect(rows.every((row) => isCommercialNotificationKey(row.id))).toBe(true);
    expect(rows.every((row) => !("internalNote" in row) && !("reasonInternal" in row))).toBe(true);
  });

  it("sorts newest first and applies persisted read receipts", async () => {
    mocks.readRows = [{ notificationKey: "dossier-event:e1", readAt: new Date("2026-12-27T10:00:00Z") }];
    const rows = await buildCommercialNotifications({ userId: "u1", email: "client@example.org" });
    expect(rows[0].createdAt.getTime()).toBeGreaterThanOrEqual(rows[1].createdAt.getTime());
    expect(rows.find((row) => row.id === "dossier-event:e1")?.openedAt).toEqual(new Date("2026-12-27T10:00:00Z"));
    expect(rows.find((row) => row.id === "dossier-offer:o2")?.openedAt).toBeNull();
  });

  it.each(LOCALES)("uses the dossier language and its six-locale copy (%s)", async (locale) => {
    mocks.listDossiersForEmail.mockResolvedValue([{ ...baseDossier, locale, order: null }]);
    const rows = await buildCommercialNotifications({ userId: "u1", email: "client@example.org" });
    expect(rows).toHaveLength(1);
    expect(rows[0].title.length).toBeGreaterThan(2);
    expect(rows[0].body.length).toBeGreaterThan(2);
    expect(DICTIONARIES[locale]["cf.accept"]).toBeTruthy();
  });

  it("falls back to English when the dossier locale is unknown", async () => {
    mocks.listDossiersForEmail.mockResolvedValue([{ ...baseDossier, locale: "zz", order: null }]);
    const rows = await buildCommercialNotifications({ userId: "u1", email: "client@example.org" });
    expect(rows[0].title).toBe("New offer R2");
    expect(rows[0].body).toContain("Offer OFF-R2");
  });

  it("returns no commercial feed without an account e-mail", async () => {
    expect(await buildCommercialNotifications({ userId: "u1", email: null })).toEqual([]);
    expect(mocks.listDossiersForEmail).not.toHaveBeenCalled();
  });
});
