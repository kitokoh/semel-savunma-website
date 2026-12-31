import { describe, expect, it } from "vitest";
import { offerTotals, priceCents, formatCents, lineTotalCents } from "./commercial-flow";

// Invariants de calcul du parcours commercial unifié (#159) : montants en
// centimes entiers, jamais de flottant ; totaux d'offre = somme des lignes +
// transport + taxes.
describe("parcours commercial — montants", () => {
  it("convertit un prix en centimes sans perte", () => {
    expect(priceCents("12.50")).toBe(1250n);
    expect(priceCents("12.5")).toBe(1250n);
    expect(priceCents("0.01")).toBe(1n);
    expect(priceCents("1000")).toBe(100000n);
    expect(priceCents("abc")).toBe(0n);
  });

  it("formate les centimes avec deux décimales", () => {
    expect(formatCents(1250n)).toBe("12.50");
    expect(formatCents(1n)).toBe("0.01");
    expect(formatCents(100000n)).toBe("1000.00");
  });

  it("calcule le total d'une ligne sur la quantité", () => {
    expect(lineTotalCents("12.50", 4)).toBe(5000n);
    expect(lineTotalCents("0.10", 3)).toBe(30n);
  });

  it("additionne les lignes, le transport et les taxes", () => {
    const totals = offerTotals(
      [
        { unitPrice: "12.50", quantity: 2 },
        { unitPrice: "8.00", quantity: 1 },
      ],
      "15.00",
      "5.00",
    );
    expect(totals.subtotal).toBe("33.00");
    expect(totals.total).toBe("53.00");
  });

  it("sans transport ni taxes, le total égale le sous-total", () => {
    const totals = offerTotals([{ unitPrice: "10.00", quantity: 3 }]);
    expect(totals.subtotal).toBe("30.00");
    expect(totals.total).toBe("30.00");
  });
});

import { canAcceptOffer, computeOrderStatus, isLineTransitionAllowed, previewOfferModel } from "./commercial-flow";

describe("parcours commercial — statut global et transitions", () => {
  it("une commande mixte reste en cours tant qu'une ligne n'est pas livrée", () => {
    expect(computeOrderStatus([
      { quantity: 2, shippedQuantity: 2, deliveredQuantity: 2, status: "delivered" },
      { quantity: 3, shippedQuantity: 1, deliveredQuantity: 0, status: "shipped" },
    ])).toBe("partially_shipped");
  });

  it("toutes les lignes expédiées donnent le statut expédié", () => {
    expect(computeOrderStatus([
      { quantity: 2, shippedQuantity: 2, deliveredQuantity: 0, status: "shipped" },
      { quantity: 1, shippedQuantity: 1, deliveredQuantity: 0, status: "shipped" },
    ])).toBe("shipped");
  });

  it("toutes les lignes livrées donnent le statut livré", () => {
    expect(computeOrderStatus([
      { quantity: 2, shippedQuantity: 2, deliveredQuantity: 2, status: "delivered" },
    ])).toBe("delivered");
  });

  it("une sortie de stock sans colis ne déclare pas la commande expédiée (#162)", () => {
    // Cinq pièces sorties de réserve, aucun colis : la fiche reste en cours.
    expect(computeOrderStatus([
      { quantity: 5, shippedQuantity: 5, deliveredQuantity: 0, status: "allocated", packed: 0 },
    ])).toBe("in_progress");
    // Premier colis de trois : partiellement expédiée.
    expect(computeOrderStatus([
      { quantity: 5, shippedQuantity: 5, deliveredQuantity: 0, status: "allocated", packed: 3 },
    ])).toBe("partially_shipped");
    // Second colis de deux : expédiée, reliquat zéro.
    expect(computeOrderStatus([
      { quantity: 5, shippedQuantity: 5, deliveredQuantity: 0, status: "shipped", packed: 5 },
    ])).toBe("shipped");
  });

  it("une ligne livrée et une ligne partiellement expédiée restent partielles", () => {
    expect(computeOrderStatus([
      { quantity: 2, shippedQuantity: 2, deliveredQuantity: 2, status: "delivered", packed: 2 },
      { quantity: 5, shippedQuantity: 5, deliveredQuantity: 0, status: "allocated", packed: 3 },
    ])).toBe("partially_shipped");
  });

  it("un colis annulé ne compte pas dans les unités remises au transporteur", () => {
    expect(computeOrderStatus([
      { quantity: 5, shippedQuantity: 5, deliveredQuantity: 0, status: "allocated", packed: 0 },
    ])).toBe("in_progress");
  });

  it("une ligne en fabrication ne saute pas le contrôle qualité", () => {
    expect(isLineTransitionAllowed("production", "in_production", "qc")).toBe(true);
    expect(isLineTransitionAllowed("production", "in_production", "shipped")).toBe(false);
    expect(isLineTransitionAllowed("production", "qc", "ready")).toBe(true);
  });

  it("une ligne stock peut être allouée puis expédiée", () => {
    expect(isLineTransitionAllowed("stock", "pending", "allocated")).toBe(true);
    expect(isLineTransitionAllowed("stock", "allocated", "shipped")).toBe(true);
    expect(isLineTransitionAllowed("stock", "pending", "delivered")).toBe(false);
  });
});

describe("parcours commercial — acceptation d'offre", () => {
  const base = { status: "published", deliveryStatus: "sent", validUntil: "2027-01-31", isLatestRevision: true, today: "2026-12-26" };

  it("accepte une offre publiée, envoyée, à jour et non expirée", () => {
    expect(canAcceptOffer(base)).toEqual({ ok: true });
  });

  it("refuse une révision remplacée", () => {
    expect(canAcceptOffer({ ...base, isLatestRevision: false })).toEqual({ ok: false, reason: "superseded" });
  });

  it("refuse une offre expirée", () => {
    expect(canAcceptOffer({ ...base, validUntil: "2026-12-25" })).toEqual({ ok: false, reason: "expired" });
  });

  it("refuse une offre non envoyée", () => {
    expect(canAcceptOffer({ ...base, deliveryStatus: "failed" })).toEqual({ ok: false, reason: "not_sent" });
  });

  it("refuse une offre déjà acceptée ou refusée", () => {
    expect(canAcceptOffer({ ...base, status: "accepted" })).toEqual({ ok: false, reason: "status" });
    expect(canAcceptOffer({ ...base, status: "declined" })).toEqual({ ok: false, reason: "status" });
  });
});

describe("parcours commercial — prévisualisation", () => {
  it("produit les totaux et libellés sans écrire en base", () => {
    const model = previewOfferModel({
      reference: "DOS-2026-ABC123",
      customerName: "Client Test",
      customerEmail: "client@example.test",
      locale: "fr",
      currency: "EUR",
      lines: [
        { productCode: "A-1", productName: "Filtre", quantity: 2, unitPrice: "12.50" },
        { productCode: "B-2", productName: "Interrupteur", quantity: 1, unitPrice: "8.00" },
      ],
      shippingAmount: "15.00",
      taxAmount: "5.00",
    });
    expect(model.subtotal).toBe("33.00");
    expect(model.total).toBe("53.00");
    expect(model.lines[0]?.lineTotal).toBe("25.00");
    expect(model.labels.total).toBe("Total");
  });
});

import { acceptedOfferLines, computeBackorder } from "./commercial-flow";

describe("parcours commercial — décision par ligne", () => {
  it("exclut de la commande les lignes explicitement refusées", () => {
    const lines = [
      { id: "a", decision: "accepted" },
      { id: "b", decision: "declined" },
      { id: "c", decision: "pending" },
      { id: "d", decision: null },
    ];
    expect(acceptedOfferLines(lines).map((line) => line.id)).toEqual(["a", "c", "d"]);
  });

  it("sans décision par ligne, toutes les lignes sont retenues", () => {
    expect(acceptedOfferLines([{ id: "a" }, { id: "b" }])).toHaveLength(2);
  });
});

describe("parcours commercial — reliquat et colis", () => {
  it("calcule le reste à expédier et à livrer par ligne", () => {
    const rows = computeBackorder([
      { quantity: 5, shippedQuantity: 3, deliveredQuantity: 2 },
      { quantity: 2, shippedQuantity: 2, deliveredQuantity: 2 },
    ]);
    expect(rows[0]).toEqual({ quantity: 5, shipped: 3, delivered: 2, remainingToShip: 2, remainingToDeliver: 1 });
    expect(rows[1]?.remainingToShip).toBe(0);
    expect(rows[1]?.remainingToDeliver).toBe(0);
  });
});

describe("parcours commercial — devis multi-lignes", () => {
  it("additionne plusieurs lignes de quantités et prix différents sans flottant", () => {
    const totals = offerTotals(
      [
        { unitPrice: "0.10", quantity: 3 },
        { unitPrice: "19.99", quantity: 7 },
        { unitPrice: "1250.00", quantity: 2 },
      ],
      "45.50",
      "12.25",
    );
    expect(totals.subtotal).toBe("2640.23");
    expect(totals.total).toBe("2697.98");
  });

  it("gère une ligne à quantité 1 et un prix à deux décimales", () => {
    expect(lineTotalCents("0.99", 1)).toBe(99n);
    expect(lineTotalCents("0.99", 100)).toBe(9900n);
  });

  it("prévisualise un devis multi-lignes avec le total par ligne et le total général", () => {
    const model = previewOfferModel({
      reference: "DOS-2026-MULTI",
      customerName: "Client Multi",
      customerEmail: "multi@example.test",
      locale: "fr",
      currency: "EUR",
      lines: [
        { productCode: "A-1", productName: "Filtre", quantity: 3, unitPrice: "4.50" },
        { productCode: "B-2", productName: "Joint", quantity: 10, unitPrice: "0.35" },
        { productCode: "C-3", productName: "Pompe", quantity: 1, unitPrice: "120.00" },
      ],
      shippingAmount: "9.90",
      taxAmount: "20.00",
    });
    expect(model.lines.map((line) => line.lineTotal)).toEqual(["13.50", "3.50", "120.00"]);
    expect(model.subtotal).toBe("137.00");
    expect(model.total).toBe("166.90");
  });

  it("refuse un prix négatif ou non numérique en le ramenant à zéro", () => {
    expect(priceCents("-5.00")).toBe(0n);
    expect(priceCents("12,50")).toBe(0n);
  });
});
