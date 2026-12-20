import { describe, expect, it } from "vitest";
import { DICTIONARIES, LOCALES } from "../../i18n/dictionary";
import { ADMIN_TERMINOLOGY_PATH, interfaceCoverage } from "./admin-terminology-coverage";

describe("administrative terminology", () => {
  it("counts only reference keys; empties and omitted keys stay visible", () => {
    expect(interfaceCoverage({ title: "Titre", tooltip: "Info", button: "OK" }, {
      title: "Title", tooltip: "  ", extra: "Not counted",
    })).toEqual({ total: 3, present: 1, missing: ["tooltip", "button"] });
  });

  it("reads six bundled dictionaries and keeps the administrative address", () => {
    expect(ADMIN_TERMINOLOGY_PATH).toBe("/admin/terminoloji");
    expect(LOCALES).toHaveLength(6);
    for (const language of LOCALES) {
      const coverage = interfaceCoverage(DICTIONARIES.tr, DICTIONARIES[language]);
      expect(coverage.total).toBeGreaterThan(0);
      expect(coverage.present + coverage.missing.length).toBe(coverage.total);
    }
  });
});
