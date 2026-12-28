import { describe, expect, it } from "vitest";
import { isChunkLoadError } from "./LazyBoundary";

// Après un déploiement, un visiteur qui avait la page ouverte demande un chunk
// que le nouveau build n'a plus : l'import dynamique échoue. Cette erreur ne
// doit pas être confondue avec une vraie erreur de rendu, sinon le garde-fou
// relance la page en boucle au lieu d'afficher le détail.
describe("erreurs de chunk après déploiement", () => {
  it("reconnaît le message des navigateurs quand un module dynamique manque", () => {
    expect(isChunkLoadError(new TypeError(
      "Failed to fetch dynamically imported module: https://semelsavunma.com/assets/AdminCommunication-CSYR5402.js",
    ))).toBe(true);
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new Error("Loading chunk 42 failed."))).toBe(true);
    expect(isChunkLoadError(new Error("error loading dynamically imported module"))).toBe(true);
  });

  it("laisse passer les vraies erreurs de rendu", () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(isChunkLoadError(new TypeError("x is not a function"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError("Failed to fetch dynamically imported module")).toBe(true);
  });
});
