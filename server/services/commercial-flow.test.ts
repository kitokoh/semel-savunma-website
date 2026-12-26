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
