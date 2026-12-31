import { expect, it } from "vitest";
import { buildDescription, isReferenceOnly } from "./catalogue-terminologie";

it("uses a product group label for Ukrainian catalogue descriptions", () => {
  const description = buildDescription({
    name: "Реле", family: "Електроніка", platform: "", reference: "P/N 10922694",
  }, "uk");
  expect(description).toContain("Група виробів : Електроніка");
  expect(description).not.toContain("Родина");
});

const row = { nsn: "5945-00-079-8667", part_number: "10922694, A15379" };

it("accepts only a documented reference prefixed by its type", () => {
  for (const value of ["P/N 10922694", "p/n A15379", "NSN 5945-00-079-8667", "NSN 5945000798667"]) {
    expect(isReferenceOnly(value, row), value).toBe(true);
  }
});

it("preserves manual words, ambiguous lists and unmatched identifiers", () => {
  for (const value of [
    "Manual", "Transmission", "10922694", "P/N 11608338", "P/N 10922694, A15379",
    "P/N 10922694 avec joint", "NSN 5945000798668", "24 V · groupe moteur",
    "P/N 10922694 · Famille : Électronique", "NSN 5945-00-079-8667 · Родина", "",
  ]) {
    expect(isReferenceOnly(value, row), value).toBe(false);
  }
  expect(isReferenceOnly("P/N 10922694", { ...row, part_number: null })).toBe(false);
  expect(isReferenceOnly("NSN 5945000798667", { ...row, nsn: null })).toBe(false);
});
