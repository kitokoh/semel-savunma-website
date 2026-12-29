import { describe, it, expect } from "vitest";
// @ts-ignore - untyped .mjs helper
import { classifyProvenance } from "../scripts/build-visuels-manifest.mjs";

describe("classifyProvenance (#20)", () => {
  it("reconnaît les préfixes fournisseurs connus", () => {
    expect(classifyProvenance("kkairis-nsn-2520-01-067-8933.jpg").source).toBe("kkairis");
    expect(classifyProvenance("verifie-nsn-2520-01-067-8933.jpg").source).toBe("web_verifie");
    expect(classifyProvenance("web-nsn-2520-01-067-8933.jpg").licence).toBe("non_verifiee");
  });
  it("signale un visuel de marque comme non-photo", () => {
    expect(classifyProvenance("214-adsiz-tasarim-97.jpg").source).toBe("logo_marque");
  });
  it("ne devine jamais une provenance inconnue", () => {
    expect(classifyProvenance("photo-perso.jpg").source).toBe("inconnue");
    expect(classifyProvenance("").source).toBe("aucune");
  });
});
