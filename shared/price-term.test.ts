import { describe, expect, test } from "vitest";
import { priceReferenceLabel, priceSearchTerm } from "./price-term";

describe("terme de recherche du sélecteur de tarif", () => {
  test("un NSN tapé sans tirets prend la forme groupée du catalogue", () => {
    expect(priceSearchTerm("2530014127788")).toBe("2530-01-412-7788");
  });

  test("un NSN déjà groupé, un P/N ou un code restent tels quels", () => {
    expect(priceSearchTerm("2530-01-412-7788")).toBe("2530-01-412-7788");
    expect(priceSearchTerm("  P-1  ")).toBe("P-1");
    expect(priceSearchTerm("STK-1")).toBe("STK-1");
    expect(priceSearchTerm("")).toBe("");
  });

  test("un nombre qui n'est pas un NSN de 13 chiffres n'est pas reformaté", () => {
    expect(priceSearchTerm("253001412778")).toBe("253001412778");
    expect(priceSearchTerm("2530 01 412 7788")).toBe("2530 01 412 7788");
  });
});

describe("libellé d'une référence proposée", () => {
  test("réunit le code et ce qui distingue deux fiches partageant le même NSN", () => {
    expect(priceReferenceLabel({ code: "STK-1", nsn: "2530-01-412-7788", partNumber: "P-1", name: "Filtre" }))
      .toBe("STK-1 · 2530-01-412-7788 · P-1 · Filtre");
    expect(priceReferenceLabel({ code: "STK-2", nsn: null, partNumber: null, name: null })).toBe("STK-2");
  });
});
