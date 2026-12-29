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

  it("requires code, NSN, photo and a complete name and description in each language", () => {
    const base = {
      code: "STK-1",
      nsn: "1234-56-789-0123",
      imageKey: "/img.jpg",
      nameTr: "Filtre",
      specTr: "Description",
      nameFr: "Filtre", specFr: "Description",
      nameEn: "Filter", specEn: "Description",
      nameAr: "مرشح", specAr: "وصف",
      nameRu: "Фильтр", specRu: "Описание",
      nameUk: "Фільтр", specUk: "Опис",
    };
    expect(isPublishable(base).ok).toBe(true);
    expect(isPublishable({ ...base, imageKey: null }).missing).toContain("image");
    expect(isPublishable({ ...base, nameTr: null, specUk: "  " }).missing).toEqual(["name:tr", "spec:uk"]);
    expect(isPublishable({ ...base, nsn: " ", code: "" }).missing).toEqual(["code", "nsn"]);
    expect(isPublishable({ code: "X", nsn: "1", imageKey: "/i", nameFr: "Nom", specEn: "Desc" }).ok).toBe(false);
  });
});
