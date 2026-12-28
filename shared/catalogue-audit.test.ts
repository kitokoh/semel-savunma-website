import { describe, expect, test } from "vitest";
import {
  classifyImageProvenance,
  emptyImageStatusCounts,
  emptySeoIssueCounts,
  hasUsablePhoto,
  looksLikeReferenceName,
  seoIssueLabel,
  seoIssues,
} from "./catalogue-audit";

describe("image provenance audit", () => {
  test("classifies known prefixes without guessing from the image content", () => {
    expect(classifyImageProvenance(null).status).toBe("missing");
    expect(classifyImageProvenance("")).toMatchObject({ source: "aucune", status: "missing" });
    expect(classifyImageProvenance("/images/products/kkairis-nsn-2530-01-412-7788.jpg"))
      .toMatchObject({ source: "kkairis", licence: "a_verifier", status: "review" });
    expect(classifyImageProvenance("/images/products/001-kkairis-depot-nsn-3020-00-679-8057.jpg"))
      .toMatchObject({ source: "kkairis", status: "review" });
    expect(classifyImageProvenance("/images/products/verifie-nsn-1111-11-111-1111.jpg"))
      .toMatchObject({ source: "web_verifie", status: "review" });
    expect(classifyImageProvenance("/images/products/wbparts-pn-123.jpg"))
      .toMatchObject({ source: "wbparts", status: "review" });
    expect(classifyImageProvenance("/images/products/nsnlookup-123.jpg"))
      .toMatchObject({ source: "nsnlookup", status: "review" });
    expect(classifyImageProvenance("/images/products/web-nsn-123.jpg"))
      .toMatchObject({ source: "web_non_verifie", licence: "non_verifiee", status: "unverified" });
    expect(classifyImageProvenance("/images/products/bing-123.jpg"))
      .toMatchObject({ source: "bing", licence: "non_verifiee", status: "unverified" });
    expect(classifyImageProvenance("/images/products/214-adsiz-tasarim-97.jpg"))
      .toMatchObject({ source: "logo_marque", status: "brand" });
    expect(classifyImageProvenance("/images/products/categorie-mecanique.jpg"))
      .toMatchObject({ source: "visuel_famille", status: "family" });
    expect(classifyImageProvenance("/media/4ef77fcb-7f0b-4826-868e-c0414c122b86"))
      .toMatchObject({ source: "media_interne", licence: "interne", status: "review" });
    expect(classifyImageProvenance("/images/products/mystere.jpg"))
      .toMatchObject({ source: "inconnue", licence: "inconnue", status: "unknown" });
  });

  test("treats hidden, brand and fallback images as unusable photos for SEO", () => {
    expect(hasUsablePhoto(null)).toBe(false);
    expect(hasUsablePhoto("/images/components.jpg")).toBe(false);
    expect(hasUsablePhoto("/images/products/categorie-mecanique.jpg")).toBe(false);
    expect(hasUsablePhoto("/images/products/web-nsn-123.jpg")).toBe(false);
    expect(hasUsablePhoto("/images/products/214-adsiz-tasarim-97.jpg")).toBe(false);
    expect(hasUsablePhoto("/images/products/kkairis-nsn-123.jpg")).toBe(true);
    expect(hasUsablePhoto("/media/4ef77fcb-7f0b-4826-868e-c0414c122b86")).toBe(true);
  });

  test("initial counters cover every status", () => {
    expect(emptyImageStatusCounts()).toEqual({
      missing: 0, family: 0, brand: 0, unverified: 0, unknown: 0, review: 0,
    });
  });
});

describe("SEO audit", () => {
  const complete = {
    code: "STK-1",
    nsn: "2530-01-412-7788",
    partNumber: "P-1",
    stockCode: "STK-1",
    category: "mecanique",
    platform: "M113",
    nameTr: "Filtre",
    nameFr: "Filtre à huile",
    nameEn: "Oil filter",
    nameAr: "فلتر زيت",
    nameRu: "Масляный фильтр",
    nameUk: "Мастильний фільтр",
    specFr: "Filtre à huile 24 V.",
    imageKey: "/images/products/kkairis-nsn-2530-01-412-7788.jpg",
  };

  test("a complete active product has no missing field", () => {
    expect(seoIssues(complete)).toEqual([]);
  });

  test("reports each missing field, unverified photo and reference-only name", () => {
    const issues = seoIssues({
      ...complete,
      nameUk: " ",
      specFr: null,
      nsn: null,
      imageKey: "/images/products/web-nsn-123.jpg",
      nameFr: "NSN:2530-01-412-7788",
    });
    expect(issues).toEqual(["nameUk", "description", "nsn", "photo", "referenceName"]);
  });

  test("detects reference-only names without flagging normal names", () => {
    expect(looksLikeReferenceName("NSN:2463452003")).toBe(true);
    expect(looksLikeReferenceName("2530-01-412-7788")).toBe(true);
    expect(looksLikeReferenceName("Filtre à huile")).toBe(false);
    expect(looksLikeReferenceName("")).toBe(false);
  });

  test("export labels and counters are stable", () => {
    expect(emptySeoIssueCounts().nameUk).toBe(0);
    expect(seoIssueLabel("nameUk")).toBe("Nom UK");
    expect(seoIssueLabel("photo")).toBe("Photo");
    expect(seoIssueLabel("referenceName")).toBe("Nom réduit à une référence");
  });
});
