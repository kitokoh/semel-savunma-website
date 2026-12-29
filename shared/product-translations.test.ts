import { describe, expect, it } from "vitest";
import { hasAllNames, missingTranslations } from "./product-translations";

describe("product translations", () => {
  it("lists missing name and spec per locale", () => {
    const result = missingTranslations({ nameTr: "Filtre", nameFr: "Filtre" });
    expect(result).toContainEqual({ locale: "tr", fields: ["spec"] });
    expect(result).toContainEqual({ locale: "fr", fields: ["spec"] });
    expect(result).toContainEqual({ locale: "en", fields: ["name", "spec"] });
  });

  it("returns empty when all locales are complete", () => {
    const fields = {
      nameTr: "a", specTr: "b",
      nameFr: "a", specFr: "b",
      nameEn: "a", specEn: "b",
      nameAr: "a", specAr: "b",
      nameRu: "a", specRu: "b",
      nameUk: "a", specUk: "b",
    };
    expect(missingTranslations(fields)).toEqual([]);
    expect(hasAllNames(fields)).toBe(true);
  });

  it("detects missing names", () => {
    expect(hasAllNames({ nameTr: "a" })).toBe(false);
  });
});