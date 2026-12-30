import { describe, expect, it } from "vitest";
import { priceCents, pricingError } from "./commercial-pricing";

describe("commercial offer price completeness", () => {
  it("reports the exact unpriced line in a mixed offer", () => {
    expect(pricingError([
      { productCode: "P-1", unitPrice: "12.50" },
      { productCode: "P-2", unitPrice: "0.00" },
      { productCode: "P-3", unitPrice: "8.25" },
    ])).toBe("Prix unitaire manquant ou invalide pour P-2.");
    expect(pricingError([{ productCode: "P-2", unitPrice: "0.00" }], "tr"))
      .toBe("Birim fiyatı eksik veya geçersiz ürünler P-2.");
    expect(pricingError([{ productCode: "P-2", unitPrice: "0.00" }], "uk"))
      .toBe("Відсутня або неправильна ціна за одиницю для P-2.");
  });

  it("rejects invalid, negative, and zero unit prices", () => {
    for (const unitPrice of ["0", "0.00", "-2.00", "NaN", "4.999", ""]) {
      expect(pricingError([{ productCode: "P-2", unitPrice }])).toContain("P-2");
    }
  });

  it("accepts a complete offer and leaves shipping and tax zero valid", () => {
    expect(pricingError([
      { productCode: "P-1", unitPrice: "0.01" },
      { productCode: "P-2", unitPrice: "12.50" },
    ])).toBeNull();
    expect(priceCents("0.00")).toBe(0n);
  });

  it("requires at least one line", () => {
    expect(pricingError([])).toBe("Ajoutez au moins une ligne au devis.");
    expect(pricingError([], "en")).toBe("Add at least one quotation line.");
  });
});
