import { describe, expect, it } from "vitest";
import { currentTariff, missingQuotePrices, quoteAmount, quoteLines, quoteMessageBody, quoteSummary } from "./quoteLines";

describe("quoteLines", () => {
  it("lit les lignes d'une sélection partie du catalogue", () => {
    const message = "Demande de test pour deux pièces.\n\n1015001339581 x 1\n1015121435512 x 3";
    expect(quoteLines(message)).toEqual([
      { productCode: "1015001339581", quantity: 1 },
      { productCode: "1015121435512", quantity: 3 },
    ]);
  });

  it("ne prend pas le texte libre pour une ligne de sélection", () => {
    expect(quoteLines("Bonjour, je cherche un filtre pour M113 x 2 merci")).toEqual([]);
    expect(quoteLines("Référence REF-01 x beaucoup")).toEqual([]);
  });

  it("retire le bloc de sélection du texte affiché", () => {
    const message = "Besoin de deux pièces.\n\nREF-01 x 4\nREF-02 x 2";
    expect(quoteMessageBody(message)).toBe("Besoin de deux pièces.");
    expect(quoteMessageBody("Demande simple, sans sélection.")).toBe("Demande simple, sans sélection.");
  });
});

describe("demandes de la vitrine", () => {
  const items = [
    { code: "AB 12", name: "Câble de liaison", quantity: 2 },
    { code: "ABC-3", name: "Moteur", quantity: 1 },
  ];
  const auto = "AB 12 x 2 — Câble de liaison\nABC-3 x 1 — Moteur";

  it("affiche une fois chaque ligne enregistrée, sans interpréter la note", () => {
    expect(quoteSummary({ message: "SAMPLE x 9\n" + auto, followUp:{items} })).toEqual({
      body: "SAMPLE x 9",
      lines: items.map(p => ({productCode:p.code, name:p.name, quantity:p.quantity})),
    });
    expect(quoteSummary({message:auto, followUp:{items}}).body).toBe("");
    expect(quoteSummary({message:"Note conservée", followUp:{items}}).body).toBe("Note conservée");
  });

  it("préserve le texte libre d'une demande simple ou ancienne", () => {
    expect(quoteSummary({message:"ABC x 2", productCode:"OTHER"}).lines).toEqual([]);
    expect(quoteMessageBody("ABC x 2\nCeci est un exemple")).toBe("ABC x 2\nCeci est un exemple");
    expect(quoteMessageBody("ABC x 0")).toBe("ABC x 0");
  });
});

describe("devise des propositions", () => {
  const price = {code:"ABC", currency:"TRY", amount:"100.00", id:"b", createdAt:"2026-12-08",
    validFrom:"2026-12-01",validUntil:"2026-12-21"};
  it("ne réutilise pas de tarif ni de brouillon en changeant de devise", () => {
    expect(quoteAmount({}, "id", "EUR", price)).toBe("");
    expect(quoteAmount({}, "id", "TRY", price)).toBe("100.00");
    expect(quoteAmount({"id:TRY":"90"}, "id", "EUR", price)).toBe("");
    expect(quoteAmount({"id:TRY":""}, "id", "TRY", price)).toBe("");
  });
  it("respecte les dates et la priorité du tarif le plus récent", () => {
    const older = {...price, createdAt:"2026-12-07", currency:"EUR"};
    const future = {...price, validFrom:"2026-12-22", validUntil:null};
    expect(currentTariff([older, future, price], "ABC", "2026-12-21")).toBe(price);
    expect(currentTariff([price], "ABC", "2026-12-22")).toBeUndefined();
    expect(currentTariff([price], "XYZ", "2026-12-21")).toBeUndefined();
  });
  it("liste seulement les références sans tarif actif", () => {
    const lines = [{productCode:"ABC", quantity:1}, {productCode:"XYZ", quantity:2}, {productCode:"XYZ", quantity:3}];
    expect(missingQuotePrices(lines, [price], "2026-12-21")).toEqual(["XYZ"]);
  });
});
