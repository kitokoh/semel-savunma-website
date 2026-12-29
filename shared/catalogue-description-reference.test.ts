import { expect, it } from "vitest";
import { isReferenceOnly } from "./catalogue-terminologie";

it("reconnaît une description réduite à la seule référence", () => {
  for (const value of ["P/N 11608338", "NSN 5945-00-079-8667", "P/N 10922694, A15379", "p/n 11640392", "NSN 1015-01-010-3284"]) {
    expect(isReferenceOnly(value), value).toBe(true);
  }
});

it("ne touche pas une description qui porte famille, plateforme ou phrase", () => {
  for (const value of [
    "Sous-ensemble monté",
    "24 V · groupe moteur",
    "P/N 11608338 · Famille : Électronique · Plateforme : M48A5 / M60 / MOLF · Référence : P/N 11608338 · Semel Savunma — Konya.",
    "NSN 1015-01-010-3284 · Родина : Електроніка · Платформа : M60 / M48A5",
    "Texte saisi",
    "",
  ]) {
    expect(isReferenceOnly(value), value).toBe(false);
  }
});
