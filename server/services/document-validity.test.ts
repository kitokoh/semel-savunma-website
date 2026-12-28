import { describe, expect, it } from "vitest";
import { isPastDocumentValidity, turkeyToday } from "./document-validity";

describe("validité des documents commerciaux", () => {
  it("reste valable toute la date imprimée et expire le jour suivant", () => {
    expect(isPastDocumentValidity("2026-12-26", "2026-12-26")).toBe(false);
    expect(isPastDocumentValidity("2026-12-26", "2026-12-27")).toBe(true);
  });

  it("traite une validité absente comme sans échéance", () => {
    expect(isPastDocumentValidity(null, "2026-12-27")).toBe(false);
    expect(isPastDocumentValidity(undefined, "2026-12-27")).toBe(false);
  });

  it("calcule la date du jour selon le fuseau turc", () => {
    expect(turkeyToday(new Date("2026-12-26T21:30:00.000Z"))).toBe("2026-12-27");
  });
});
