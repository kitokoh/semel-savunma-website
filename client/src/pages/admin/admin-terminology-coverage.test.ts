import { describe, expect, it } from "vitest";
import { DICTIONARIES, LOCALES } from "../../i18n/dictionary";
import { ADMIN_TERMINOLOGY_PATH, interfaceCoverage, searchInterfaceLabels } from "./admin-terminology-coverage";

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

describe("read-only interface label explorer", () => {
  const tr = { "adm.mailbox": "Posta kutusu", "adm.close": "Kapat", "adm.search": "Ara", "internal.catalog": "Non-interface source" };
  const fr = { "adm.mailbox": "Boîte de réception", "adm.close": "  ", "internal.catalog": "Non-interface translation" };
  it("matches keys, reference and selected text, folding Latin accents", () => {
    expect(searchInterfaceLabels(tr, fr, "  BOITE reception  ", "all")).toEqual([
      { key: "adm.mailbox", source: "Posta kutusu", translation: "Boîte de réception" },
    ]);
    expect(searchInterfaceLabels(tr, fr, "  posta kutusu  ", "present").map(row => row.key)).toEqual(["adm.mailbox"]);
    expect(searchInterfaceLabels(tr, fr, "adm.mailbox réception", "all").map(row => row.key)).toEqual(["adm.mailbox"]);
  });

  it("filters missing/blank translations while keeping total coverage independent", () => {
    expect(searchInterfaceLabels(tr, fr, "", "missing").map(row => row.key)).toEqual(["adm.close", "adm.search"]);
    expect(searchInterfaceLabels(tr, fr, "", "present").map(row => row.key)).toEqual(["adm.mailbox"]);
    expect(searchInterfaceLabels(tr, fr, "mailbox", "missing")).toEqual([]);
    expect(interfaceCoverage(tr, fr)).toEqual({ total: 4, present: 2, missing: ["adm.close", "adm.search"] });
  });

  it("never includes values outside the neutral interface label allowlist", () => {
    expect(searchInterfaceLabels(tr, fr, "Non-interface", "all")).toEqual([]);
    expect(searchInterfaceLabels(tr, fr, "internal.catalog", "all")).toEqual([]);
    expect(searchInterfaceLabels(tr, fr, "arbitrary", "all")).toEqual([]);
  });

  it("spaces and Arabic diacritics do not prevent finding RTL translations", () => {
    expect(searchInterfaceLabels(tr, { "adm.mailbox": "صُنْدُوق البَرِيد" }, "صندوق البريد", "present"))
      .toHaveLength(1);
  });
});
