import { describe, expect, it } from "vitest";
import { quoteLines, quoteMessageBody } from "./quoteLines";

describe("quoteLines", () => {
  it("lit les lignes d'une sélection partie du catalogue", () => {
    const message = "Demande de test pour deux pièces.\n\n1015001339581 x 1\n1015121435512 x 3";
    expect(quoteLines(message)).toEqual([
      { productCode: "1015001339581", quantity: 1 },
      { productCode: "1015121435512", quantity: 3 },
    ]);
  });

  it("ne prend pas le texte libre pour une ligne de sélection", () => {
    expect(quoteLines("Bonjour, je cherche un filtre pour M113 x 2 merci")).toEqual([]);
    expect(quoteLines("Référence REF-01 x beaucoup")).toEqual([]);
  });

  it("retire le bloc de sélection du texte affiché", () => {
    const message = "Besoin de deux pièces.\n\nREF-01 x 4\nREF-02 x 2";
    expect(quoteMessageBody(message)).toBe("Besoin de deux pièces.");
    expect(quoteMessageBody("Demande simple, sans sélection.")).toBe("Demande simple, sans sélection.");
  });
});
