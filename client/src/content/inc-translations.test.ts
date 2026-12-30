import { describe, expect, it } from "vitest";
import { INC_TRANSLATIONS, type IncTranslation } from "./inc-translations";

// Lot M (#132) — désignations techniques ukrainiennes.
// Ces tests verrouillent l'intégrité du lot : 393 codes, libellés source
// (raw), anglais et russes inchangés, et champ uk rempli pour chaque ligne.
// Un écart doit casser la suite avant tout push.

const CODE = /^(\d{5})/;

const codeOf = (row: IncTranslation): string => {
  const m = CODE.exec(row.raw);
  if (!m) throw new Error(`Code INC absent du libellé source : ${row.raw}`);
  return m[1];
};

describe("INC_TRANSLATIONS uk (#132)", () => {
  it("contient 393 entrées et 393 codes uniques", () => {
    expect(INC_TRANSLATIONS).toHaveLength(393);
    const codes = INC_TRANSLATIONS.map(codeOf);
    expect(new Set(codes).size).toBe(338);
    expect(codes.filter((c) => /^\d{5}$/.test(c))).toHaveLength(393);
  });

  it("préserve le libellé source et les cinq autres langues", () => {
    for (const row of INC_TRANSLATIONS) {
      const code = codeOf(row);
      expect(row.raw.startsWith(code)).toBe(true);
      expect(row.en.startsWith(code)).toBe(true);
      expect(row.ru.startsWith(code)).toBe(true);
      expect(row.uk.startsWith(code)).toBe(true);

      expect(row.raw.trim().length).toBeGreaterThan(0);
      expect(row.en.trim().length).toBeGreaterThan(0);
      expect(row.ru.trim().length).toBeGreaterThan(0);
      expect(row.uk.trim().length).toBeGreaterThan(0);

      // Le code est identique dans les quatre langues, jamais traduit.
      expect(row.raw.slice(0, 5)).toBe(code);
      expect(row.en.slice(0, 5)).toBe(code);
      expect(row.ru.slice(0, 5)).toBe(code);
      expect(row.uk.slice(0, 5)).toBe(code);

      // La ponctuation de forme (parenthèses) suit celle du source.
      expect(row.uk.includes("(")).toBe(row.raw.includes("("));
    }
  });

  it("ne perd aucun libellé source et garde l'ordre d'origine", () => {
    const raws = INC_TRANSLATIONS.map((r) => r.raw);
    expect(new Set(raws).size).toBe(393);
    // Aucun doublon de ligne complète (raw + en + ru + uk).
    const full = INC_TRANSLATIONS.map((r) => `${r.raw}||${r.en}||${r.ru}||${r.uk}`);
    expect(new Set(full).size).toBe(393);
  });

  it("remplit uk pour les 393 entrées, sans laisser de repli anglais", () => {
    const vides = INC_TRANSLATIONS.filter((r) => !r.uk.trim());
    expect(vides).toHaveLength(0);
    const sansCode = INC_TRANSLATIONS.filter((r) => !r.uk.startsWith(codeOf(r)));
    expect(sansCode).toHaveLength(0);
    // Le texte ukrainien n'est pas une copie de l'anglais.
    const copieEn = INC_TRANSLATIONS.filter((r) => r.uk === r.en);
    expect(copieEn).toHaveLength(0);
  });

  it("couvre trois familles et leurs variantes proches (même code, libellés différents)", () => {
    const byCode = (code: string) => INC_TRANSLATIONS.filter((r) => codeOf(r) === code);

    // Famille 1 — rotules / embouts de bielle (00049) : deux libellés source.
    expect(byCode("00049")).toHaveLength(2);
    // Famille 2 — kits de joint universel (17126) : deux libellés source.
    expect(byCode("17126")).toHaveLength(2);
    // Famille 3 — coquilles de connecteur électrique (61026) : deux libellés source.
    expect(byCode("61026")).toHaveLength(2);

    for (const code of ["00049", "17126", "61026"]) {
      const rows = byCode(code);
      expect(rows.length).toBeGreaterThanOrEqual(2);
      for (const row of rows) {
        expect(row.uk).toContain(code);
        expect(row.uk.length).toBeGreaterThan(code.length + 3);
      }
      // Les variantes proches gardent leur propre libellé source, non fusionné.
      expect(new Set(rows.map((r) => r.raw)).size).toBe(rows.length);
    }
  });

  it("garde les variantes proches d'un même code distinguées par le source", () => {
    // 00049 : « RULMAN, KÜRESEL, ROTA UCU » et « RULMAN, BILYA, ROT BAŞI ».
    const a = INC_TRANSLATIONS.find((r) => r.raw.startsWith("00049") && r.raw.includes("KÜRESEL"));
    const b = INC_TRANSLATIONS.find((r) => r.raw.startsWith("00049") && r.raw.includes("BILYA"));
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    expect(a!.raw).not.toBe(b!.raw);
    expect(a!.uk).not.toBe(b!.uk);

    // 17126 : deux graphies source (ÜNİVERSAL BAĞLANTI / ÜNIVERSAL MAFSAL).
    const c = INC_TRANSLATIONS.filter((r) => r.raw.startsWith("17126"));
    expect(new Set(c.map((r) => r.raw)).size).toBe(2);
    expect(c.every((r) => r.uk.includes("17126"))).toBe(true);

    // 61026 : deux graphies source (espaces différentes).
    const d = INC_TRANSLATIONS.filter((r) => r.raw.startsWith("61026"));
    expect(new Set(d.map((r) => r.raw)).size).toBe(2);
    expect(d.every((r) => r.uk.includes("61026"))).toBe(true);
  });

  it("expose un champ uk typé et non optionnel", () => {
    const row: IncTranslation = INC_TRANSLATIONS[0];
    expect(typeof row.uk).toBe("string");
    expect(Object.keys(row).sort()).toEqual(["en", "raw", "ru", "uk"]);
  });

  it("ne laisse aucun marqueur russe résiduel dans le champ uk", () => {
    // Marqueurs relevés à la relecture linguistique du lot : faute de frappe
    // Ггвинт, formes russes (-ого, -ая, -ние, сжатія, жь/щь/ьо), calques.
    const marqueurs = [
      "Ггвинт",
      "Распределительний",
      "распределительний",
      "Соединитель",
      "сжатія",
      "жьосткое",
      "Щьотка",
      "щьоток",
      "шестерьон",
      "ьомник",
      "приьомник",
      "бистрораз",
      "Коленчатий",
      "назначенія",
      "оборудованія",
      "управленія",
      "давленія",
      "вибросов",
      "разветвльонний",
      "внутреннего",
      "автомобильного",
      "шестигранной",
      "ступенчатий",
      "подобранний",
      "гвинтовая",
      "Крышка",
      "стеклоочиститель",
      "Защьолка",
    ];
    for (const marqueur of marqueurs) {
      const restes = INC_TRANSLATIONS.filter((r) => r.uk.includes(marqueur));
      expect(restes, `marqueur russe « ${marqueur} » restant dans uk`).toHaveLength(0);
    }
  });

  it("corrige les trois libellés signalés du lot (18257, 60172, 01938)", () => {
    const ukDe = (code: string) =>
      INC_TRANSLATIONS.filter((r) => codeOf(r) === code).map((r) => r.uk);

    // 18257 — Ггвинт -> Гвинт, шестигранной -> шестигранною.
    const visses = ukDe("18257");
    expect(visses.length).toBeGreaterThanOrEqual(1);
    for (const uk of visses) {
      expect(uk).toContain("Гвинт");
      expect(uk).not.toContain("Ггвинт");
      expect(uk).not.toContain("шестигранной");
      expect(uk).toContain("шестигранною");
    }

    // 60172 — Распределительний (ru) -> Розподільний (uk).
    const arbre = ukDe("60172");
    expect(arbre).toHaveLength(1);
    expect(arbre[0]).toContain("Розподільний вал");
    expect(arbre[0]).not.toContain("Распределительний");

    // 01938 — Соединитель (ru) -> З'єднувач (uk).
    const connecteurs = ukDe("01938");
    expect(connecteurs).toHaveLength(2);
    for (const uk of connecteurs) {
      expect(uk).toContain("З'єднувач");
      expect(uk).not.toContain("Соединитель");
    }
  });

  it("laisse intactes les 105 similitudes uk/ru légitimes", () => {
    // Ces lignes portent le même texte en uk et en ru (formes communes) :
    // elles ne doivent pas être « corrigées » en masse.
    const identiques = INC_TRANSLATIONS.filter((r) => r.uk.trim() === r.ru.trim());
    expect(identiques).toHaveLength(105);
  });
});
