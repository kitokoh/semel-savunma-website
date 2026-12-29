import { describe, expect, it } from "vitest";
import { INC_TRANSLATIONS } from "./inc-translations";

describe("INC_TRANSLATIONS uk (#132)", () => {
  it("has 393 entries and all codes/names preserved with uk", () => {
    expect(INC_TRANSLATIONS).toHaveLength(393);
    const codes = INC_TRANSLATIONS.map((r) => r.raw.match(/^(\d+)/)?.[1]);
    expect(codes.every(Boolean)).toBe(true);
    expect(new Set(codes).size).toBe(338);
    for (const row of INC_TRANSLATIONS) {
      const code = row.raw.match(/^(\d+)/)?.[1];
      expect(code).toBeTruthy();
      expect(row.raw.startsWith(code!)).toBe(true);
      expect(row.en.startsWith(code!)).toBe(true);
      expect(row.ru.startsWith(code!)).toBe(true);
      expect(row.uk.startsWith(code!)).toBe(true);
      expect(row.raw.trim().length).toBeGreaterThan(0);
      expect(row.en.trim().length).toBeGreaterThan(0);
      expect(row.ru.trim().length).toBeGreaterThan(0);
      expect(row.uk.trim().length).toBeGreaterThan(0);
    }
    // no raw lost
    expect(new Set(INC_TRANSLATIONS.map((r) => r.raw)).size).toBe(393);
  });

  it("covers close variants for same code (3 families)", () => {
    const byCode = (code: string) => INC_TRANSLATIONS.filter((r) => r.raw.startsWith(code + " "));
    expect(byCode("00049")).toHaveLength(2); // spherical rod end vs ball rot başı
    expect(byCode("17126")).toHaveLength(2); // universal joint variants
    expect(byCode("61026")).toHaveLength(2); // spacing variants
    for (const code of ["00049", "17126", "61026"]) {
      for (const row of byCode(code)) {
        expect(row.uk).toContain(code);
        expect(row.uk.length).toBeGreaterThan(code.length + 3);
      }
    }
  });
});
