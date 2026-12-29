import { describe, expect, it } from "vitest";
import { containsPattern, escapeLikeTerm, prefixPattern, prefixPatterns, searchTerms } from "./catalogue-search";

describe("motifs de recherche catalogue", () => {
  it("échappe les jokers LIKE et les antislashs pour une recherche littérale", () => {
    expect(escapeLikeTerm("5945-00-768-7083")).toBe("5945-00-768-7083");
    expect(escapeLikeTerm("100%_\\P/N")).toBe("100\\%\\_\\\\P/N");
    expect(containsPattern("%")).toBe("%\\%%");
    expect(prefixPattern("A_B")).toBe("A\\_B%");
    expect(containsPattern("  soupape  ")).toBe("%soupape%");
  });
});

describe("termes candidats pour un NSN", () => {
  it("garde le terme tel quel et ajoute la forme chiffres seuls", () => {
    expect(searchTerms("5945-00-768-7083")).toEqual(["5945-00-768-7083", "5945007687083"]);
    expect(searchTerms("5945 00 768")).toEqual(["5945 00 768", "594500768"]);
    expect(searchTerms("5945007687083")).toEqual(["5945007687083"]);
  });

  it("ne fabrique pas de forme chiffres pour un terme sans groupement", () => {
    expect(searchTerms("filtre")).toEqual(["filtre"]);
    expect(searchTerms("M113")).toEqual(["M113"]);
    expect(searchTerms("A-1")).toEqual(["A-1"]);
    expect(searchTerms("  ")).toEqual([]);
  });

  it("produit les motifs « commence par » de chaque candidat", () => {
    expect(prefixPatterns("5945-00-768")).toEqual(["5945-00-768%", "594500768%"]);
  });
});
