import { describe, expect, it } from "vitest";
import { containsPattern, escapeLikeTerm, prefixPattern } from "./catalogue-search";

describe("motifs de recherche catalogue", () => {
  it("échappe les jokers LIKE et les antislashs pour une recherche littérale", () => {
    expect(escapeLikeTerm("5945-00-768-7083")).toBe("5945-00-768-7083");
    expect(escapeLikeTerm("100%_\\P/N")).toBe("100\\%\\_\\\\P/N");
    expect(containsPattern("%")).toBe("%\\%%");
    expect(prefixPattern("A_B")).toBe("A\\_B%");
    expect(containsPattern("  soupape  ")).toBe("%soupape%");
  });
});
