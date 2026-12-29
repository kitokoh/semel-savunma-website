import { describe, expect, it } from "vitest";
import { hasAllNames, isPublishable, missingTranslations } from "./product-translations";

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

  it("publishable only with code, nsn, image and turkish designation/description", () => {
    const base = {
      code: "STK-1",
      nsn: "1234-56-789-0123",
      imageKey: "/img.jpg",
      nameTr: "Filtre",
      specTr: "Description",
    };
    expect(isPublishable(base).ok).toBe(true);
    expect(isPublishable({ ...base, imageKey: null }).missing).toContain("image");
    expect(isPublishable({ ...base, nameTr: null }).missing).toContain("name");
    expect(isPublishable({ code: "X", nsn: "1", imageKey: "/i", nameFr: "Nom", specEn: "Desc" }).ok).toBe(true);
  });
});