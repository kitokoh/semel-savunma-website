import { describe, expect, it } from "vitest";
import { normalizeSuggestion } from "./mobile-product-ai";

describe("mobile product AI suggestion", () => {
  it("falls back to the operator name for every language", () => {
    const result = normalizeSuggestion({}, "Filtre à huile");
    expect(result.nameFr).toBe("Filtre à huile");
    expect(result.nameTr).toBe("Filtre à huile");
    expect(result.nameAr).toBe("Filtre à huile");
    expect(result.category).toBe("mecanique");
    expect(result.nsn).toBe("");
  });

  it("keeps a valid NSN and rejects an invalid one", () => {
    expect(normalizeSuggestion({ nsn: "2520010615766" }, "X").nsn).toBe(
      "2520-01-061-5766",
    );
    expect(normalizeSuggestion({ nsn: "12345" }, "X").nsn).toBe("");
  });

  it("bounds text and rejects an unknown category", () => {
    const result = normalizeSuggestion(
      { nameFr: "  a   b  ", category: "inconnue", specFr: "x".repeat(500) },
      "Nom",
    );
    expect(result.nameFr).toBe("a b");
    expect(result.category).toBe("mecanique");
    expect(result.specFr.length).toBe(300);
  });
});
