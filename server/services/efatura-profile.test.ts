import { describe, expect, it } from "vitest";
import {
  computeTotals, isValidTaxId, parseProfile, validateInvoice,
} from "./efatura-profile";

const base = {
  providerName: "Entegratör Test",
  profileId: "EARSIVFATURA",
  invoiceTypeCode: "SATIS",
  taxRate: "20",
  productionApproved: "true",
};

describe("parseProfile", () => {
  it("accepte un profil complet validé", () => {
    const { profile, problems } = parseProfile(base);
    expect(problems).toEqual([]);
    expect(profile.profileId).toBe("EARSIVFATURA");
    expect(profile.taxRule.rate).toBe(20);
    expect(profile.productionApproved).toBe(true);
  });

  it("refuse un profil ou un taux deviné", () => {
    const { problems } = parseProfile({ ...base, profileId: "INCONNU", taxRate: "" });
    expect(problems).toContain("profile_invalid");
    expect(problems).toContain("tax_rate_invalid");
  });

  it("refuse la production sans validation explicite", () => {
    const { problems } = parseProfile({ ...base, productionApproved: "false" });
    expect(problems).toContain("production_not_approved");
  });

  it("refuse un code d'exonération mal formé", () => {
    expect(parseProfile({ ...base, exemptionCode: "12" }).problems).toContain("exemption_code_invalid");
    expect(parseProfile({ ...base, exemptionCode: "301" }).problems).toEqual([]);
  });
});

describe("computeTotals", () => {
  it("calcule la TVA hors taxe", () => {
    const t = computeTotals([{ quantity: 2, unitPrice: "10.50" }, { quantity: 1, unitPrice: "5.00" }],
      { rate: 20, included: false, exemptionCode: "" });
    expect(t.lineExtension).toBe(26);
    expect(t.taxTotal).toBe(5.2);
    expect(t.taxInclusive).toBe(31.2);
  });

  it("calcule la TVA incluse", () => {
    const t = computeTotals([{ quantity: 1, unitPrice: "120" }],
      { rate: 20, included: true, exemptionCode: "" });
    expect(t.lineExtension).toBe(100);
    expect(t.taxTotal).toBe(20);
    expect(t.payable).toBe(120);
  });

  it("respecte un taux zéro", () => {
    const t = computeTotals([{ quantity: 1, unitPrice: "50" }],
      { rate: 0, included: false, exemptionCode: "301" });
    expect(t.taxTotal).toBe(0);
    expect(t.payable).toBe(50);
  });
});

describe("validateInvoice", () => {
  const valid = {
    invoiceNumber: "FAC-1", issueDate: "2026-12-25", currency: "EUR",
    customerName: "Jean Dupont", customerEmail: "jean@example.com",
    customerAddress: "12 rue Exemple", customerTaxId: "9876543210",
    lines: [{ productCode: "P-1", productName: "Filtre", quantity: 1, unitPrice: "10" }],
  };

  it("accepte une facture complète", () => {
    expect(validateInvoice(valid)).toEqual([]);
  });

  it("signale les champs manquants ou invalides", () => {
    const problems = validateInvoice({ ...valid, customerEmail: "nope", customerAddress: "", customerTaxId: "123" });
    expect(problems).toContain("customer_email_invalid");
    expect(problems).toContain("customer_address_missing");
    expect(problems).toContain("customer_tax_id_invalid");
  });

  it("valide VKN (10) et TCKN (11)", () => {
    expect(isValidTaxId("1234567890")).toBe(true);
    expect(isValidTaxId("12345678901")).toBe(true);
    expect(isValidTaxId("12345")).toBe(false);
  });
});
