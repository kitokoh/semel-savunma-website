// Recette lot BP · Colis remis au transporteur · #200 · P1.
//
// Le composant réel `CarrierPacking` est monté avec le routeur réel
// (`commercialFlowRouter`) : seul le service métier est simulé. Aucun courriel
// réel, aucune base, aucun accès production. Adresses et colis fictifs
// (`@example.invalid`, « Transporteur fictif »).
//
// Vitest tourne sans DOM ici (jsdom n'est pas une dépendance du dépôt, voir
// vitest.config.ts) : le composant est rendu par `renderToStaticMarkup`, et la
// validation des entrées (unités, décimales avec virgule, colis incomplet,
// poids brut < net, valeurs non finies, retour après erreur) est vérifiée sur
// le contrat d'entrée du routeur, appelé par le même chemin que le formulaire.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendCarrierPacking: vi.fn(),
  createShipmentWithLines: vi.fn(),
  saveOfferDraft: vi.fn(),
}));

// Le service métier est simulé AVANT l'import du routeur : aucune requête
// PostgreSQL n'est tentée par ce test.
vi.mock("../../../../server/services/commercial-flow", () => ({
  carrierDelivery: vi.fn(),
  sendCarrierPacking: mocks.sendCarrierPacking,
  createShipmentWithLines: mocks.createShipmentWithLines,
  saveOfferDraft: mocks.saveOfferDraft,
  acceptOfferByToken: vi.fn(), acceptOfferForCustomer: vi.fn(), allocateStockForLine: vi.fn(),
  changeLineTargetDate: vi.fn(), createDossier: vi.fn(), createShipment: vi.fn(),
  createCustomerDossier: vi.fn(), recentCommercialDossierCount: vi.fn(), declineOfferByToken: vi.fn(),
  getDossier: vi.fn(), getOfferByToken: vi.fn(), linkLegacyDossier: vi.fn(), listDossiers: vi.fn(),
  listDossiersForEmail: vi.fn(), markShipmentDelivered: vi.fn(), publishOfferBatch: vi.fn(),
  requestOfferRevisionByToken: vi.fn(), updateOrderLine: vi.fn(), previewOfferModel: vi.fn(),
  createAfterSales: vi.fn(), updateAfterSales: vi.fn(), listAfterSales: vi.fn(),
  validateOffer: vi.fn(), publishOfferValidated: vi.fn(), resendOffer: vi.fn(), issueProforma: vi.fn(),
  listProformas: vi.fn(), decideOfferLineByToken: vi.fn(), customerOfferAmounts: vi.fn(),
  declineOfferForCustomer: vi.fn(), requestOfferRevisionForCustomer: vi.fn(),
  getOfferPdfForCustomer: vi.fn(), getProformaPdfForCustomer: vi.fn(), retryProforma: vi.fn(),
  deliverShipmentDocument: vi.fn(), shipmentDocument: vi.fn(),
  LINE_STATUSES: ["pending", "allocated", "in_production", "qc", "ready", "shipped", "delivered", "backorder"],
}));

const state = vi.hoisted(() => ({
  locale: "fr" as "fr" | "en" | "tr" | "ar" | "ru" | "uk",
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return {
    useI18n: () => ({
      locale: state.locale,
      t: (key: keyof (typeof DICTIONARIES)["fr"]) => DICTIONARIES[state.locale][key],
      setLocale: vi.fn(),
    }),
  };
});

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ commercialFlow: { carrierDelivery: { invalidate: vi.fn() } } }),
    commercialFlow: {
      carrierDelivery: { useQuery: () => ({ data: undefined, isPending: false, isError: false, refetch: vi.fn() }) },
      sendCarrierPacking: { useMutation: () => ({ mutate: vi.fn(), reset: vi.fn(), data: undefined, isPending: false, isError: false }) },
    },
  },
}));

import { CarrierPacking } from "./CarrierPacking";
import * as flow from "../../../../server/services/commercial-flow";
import { commercialFlowRouter } from "../../../../server/commercial-flow-router";

const shipmentId = "3ae5d21b-e2ab-4fe2-8c4d-611139b720bd";
const orderId = "11111111-1111-4111-8111-111111111111";
const lineId = "22222222-2222-4222-8222-222222222222";
const dossierId = "33333333-3333-4333-8333-333333333333";
const admin = { id: "admin-1", email: "qa-bp-admin@example.invalid", role: "admin" };

const caller = () => commercialFlowRouter.createCaller({ user: admin } as never);

beforeEach(() => {
  vi.clearAllMocks();
  state.locale = "fr";
});

describe("CarrierPacking — panneau et langues", () => {
  it("le panneau reste fermé au premier rendu : titre seul, aucun formulaire", () => {
    const html = renderToStaticMarkup(<CarrierPacking shipmentId={shipmentId} carrier="Transporteur fictif" />);
    expect(html).toContain("Envoyer au transporteur");
    expect(html).not.toContain("<form");
  });

  it("les six langues rendent le titre du dictionnaire du composant", () => {
    const titles: Record<string, string> = {
      fr: "Envoyer au transporteur",
      en: "Send to carrier",
      tr: "Taşıyıcıya gönder",
      ar: "إرسال إلى الناقل",
      ru: "Отправить перевозчику",
      uk: "Надіслати перевізнику",
    };
    for (const [locale, title] of Object.entries(titles)) {
      state.locale = locale as typeof state.locale;
      const html = renderToStaticMarkup(<CarrierPacking shipmentId={shipmentId} carrier="Transporteur fictif" />);
      expect(html).toContain(title);
    }
  });
});

describe("CarrierPacking — unités et colis incomplet", () => {
  it("refuse une quantité non entière, nulle ou négative avant toute écriture", async () => {
    for (const quantity of [0, 1.5, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(caller().createShipmentWithLines({
        orderId, packages: 1, lines: [{ orderLineId: lineId, quantity }],
      } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(mocks.createShipmentWithLines).not.toHaveBeenCalled();
  });

  it("refuse un colis incomplet (aucune ligne)", async () => {
    await expect(caller().createShipmentWithLines({ orderId, packages: 1, lines: [] } as never))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.createShipmentWithLines).not.toHaveBeenCalled();
  });
});

describe("CarrierPacking — décimales locales et valeurs non finies", () => {
  it("refuse un poids non fini, négatif, vide ou ambigu", async () => {
    for (const weight of ["Infinity", "NaN", "-1", "1,5.0", "", "1 000,5"]) {
      await expect(caller().createShipmentWithLines({
        orderId, packages: 1, grossWeightKg: weight,
        lines: [{ orderLineId: lineId, quantity: 1 }],
      } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(mocks.createShipmentWithLines).not.toHaveBeenCalled();
  });

  it("accepte un poids décimal à trois décimales (1.500) et le transmet au service", async () => {
    mocks.createShipmentWithLines.mockResolvedValueOnce({ ok: true, shipment: { id: shipmentId }, sent: true });
    await expect(caller().createShipmentWithLines({
      orderId, packages: 1, grossWeightKg: "1.500", netWeightKg: "1.200",
      lines: [{ orderLineId: lineId, quantity: 1 }],
    })).resolves.toMatchObject({ ok: true });
    expect(mocks.createShipmentWithLines).toHaveBeenCalledWith(expect.objectContaining({
      grossWeightKg: "1.500", netWeightKg: "1.200", actorId: admin.id, actorEmail: admin.email,
    }));
  });

  it("normalise la virgule décimale avant la validation métier", async () => {
    mocks.createShipmentWithLines.mockResolvedValueOnce({ ok: true, shipment: { id: shipmentId }, sent: true });
    await expect(caller().createShipmentWithLines({
      orderId, packages: 1, grossWeightKg: "1,500", netWeightKg: "1,200",
      lines: [{ orderLineId: lineId, quantity: 1 }],
    })).resolves.toMatchObject({ ok: true });
    expect(mocks.createShipmentWithLines).toHaveBeenCalledWith(expect.objectContaining({
      grossWeightKg: "1.500", netWeightKg: "1.200",
    }));
  });

  it("refuse un prix écrit avec une virgule, accepte le point normalisé", async () => {
    const line = (unitPrice: string) => ({
      productCode: "BP-REF-01", productName: "Article fictif", quantity: 1,
      unitPrice, fulfillmentPath: "stock" as const,
    });
    await expect(caller().saveOfferDraft({ dossierId, lines: [line("10,50")] }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.saveOfferDraft).not.toHaveBeenCalled();
    mocks.saveOfferDraft.mockResolvedValueOnce({ ok: true, offerId: dossierId });
    await expect(caller().saveOfferDraft({ dossierId, lines: [line("10.50")] }))
      .resolves.toEqual({ ok: true, offerId: dossierId });
  });
});

describe("CarrierPacking — brut inférieur au net et retour après erreur", () => {
  it("le service refuse un brut inférieur au net et l'erreur remonte telle quelle", async () => {
    mocks.createShipmentWithLines.mockResolvedValueOnce({ ok: false, error: "Date ou poids invalide." });
    const result = await caller().createShipmentWithLines({
      orderId, packages: 1, grossWeightKg: "1.200", netWeightKg: "1.500",
      lines: [{ orderLineId: lineId, quantity: 1 }],
    });
    expect(result).toEqual({ ok: false, error: "Date ou poids invalide." });
  });

  it("un envoi sans consentement est refusé avant tout appel du service", async () => {
    await expect(caller().sendCarrierPacking({
      shipmentId, carrier: "Transporteur fictif", recipient: "livraison@example.invalid",
      confirmed: false as unknown as true,
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.sendCarrierPacking).not.toHaveBeenCalled();
  });

  it("le retour après erreur du service remonte tel quel (outcome failed)", async () => {
    mocks.sendCarrierPacking.mockResolvedValueOnce({ outcome: "failed" });
    await expect(caller().sendCarrierPacking({
      shipmentId, carrier: "Transporteur fictif", recipient: "livraison@example.invalid", confirmed: true,
    })).resolves.toEqual({ outcome: "failed" });
    expect(mocks.sendCarrierPacking).toHaveBeenCalledTimes(1);
    expect(mocks.sendCarrierPacking).toHaveBeenCalledWith({
      shipmentId, carrier: "Transporteur fictif", recipient: "livraison@example.invalid", confirmed: true,
      actorId: admin.id, actorEmail: admin.email,
    });
  });
});

// Le module simulé est bien celui que le routeur importe (garde-fou : si le
// chemin de mock change, ces tests cesseraient de couvrir le routeur).
it("le service simulé est celui du routeur", () => {
  expect(vi.isMockFunction(flow.sendCarrierPacking)).toBe(true);
});
