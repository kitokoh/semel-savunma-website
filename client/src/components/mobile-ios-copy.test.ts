import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { MOBILE_IOS_COPY, mobileIosCopy } from "./mobile-ios-copy";

describe("local iOS dictionary", () => {
  it("covers the six site languages without relying on the global dictionary", () => {
    expect(Object.keys(MOBILE_IOS_COPY).sort()).toEqual([...LOCALES].sort());
    for (const locale of LOCALES) {
      const copy = mobileIosCopy(locale);
      expect(copy.appStore.trim().length).toBeGreaterThan(4);
      expect(copy.testFlight.trim().length).toBeGreaterThan(4);
      expect(copy.unavailable.trim().length).toBeGreaterThan(4);
      // Chaque libellé est distinct : un texte de repli ne peut pas se glisser
      // à la place d'une action réelle.
      expect(new Set([copy.appStore, copy.testFlight, copy.unavailable]).size).toBe(3);
      expect(copy.unavailable).not.toBe(copy.appStore);
    }
  });

  it("names the store and the unavailability in every language", () => {
    for (const locale of LOCALES) {
      const copy = mobileIosCopy(locale);
      expect(copy.appStore).toContain("App Store");
      expect(copy.unavailable).toContain("iOS");
    }
  });
});
