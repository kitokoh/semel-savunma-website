import { describe, expect, test } from "vitest";
import { priceReferenceLabel, priceSearchState, priceSearchTerm } from "./price-term";

describe("terme de recherche du sélecteur de tarif", () => {
  test("la saisie stable déclenche la recherche même si le format change", () => {
    expect(priceSearchState("2530010233904", "2530010233904")).toEqual({
      queryTerm: "2530-01-023-3904", settled: true,
    });
    expect(priceSearchState("2530010233904", "25300102").settled).toBe(false);
    expect(priceSearchState(" 2530-01-02 ", "2530-01-02").settled).toBe(true);
    expect(priceSearchState("12253620", "12253620").queryTerm).toBe("12253620");
    expect(priceSearchState("", "12253620").settled).toBe(false);
    expect(priceSearchState("", "")).toEqual({ queryTerm: "", settled: true });
  });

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
