/**
 * Lot #83 — textes de qualification du CRM de prospection, dans les six
 * langues publiées. Contrôle la couverture (aucun trou, aucun repli latin en
 * arabe ni en russe) sans toucher au dictionnaire global. Données fictives.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import {
  parseQualificationLabel, prospectCrmCopy, qualificationLabels, qualificationText,
} from "./prospect-crm-qualification";

const LOCALES: Locale[] = ["fr", "en", "tr", "ar", "ru", "uk"];
const CYRILLIC = /[\u0400-\u04FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const LATIN_WORD = /[A-Za-z]{4,}/;

describe("prospect-crm-qualification — six langues", () => {
  test("chaque langue porte exactement les mêmes clés, toutes non vides", () => {
    const keys = Object.keys(prospectCrmCopy.fr).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(prospectCrmCopy[locale]).sort()).toEqual(keys);
      const copy = prospectCrmCopy[locale];
      for (const key of keys) {
        const value = copy[key as keyof typeof copy];
        if (typeof value === "string") expect(value.trim(), locale + "." + key).toBeTruthy();
        else if (Array.isArray(value)) expect(value.every((item) => item.trim()), locale + "." + key).toBe(true);
      }
    }
  });

  test("les quatre qualifications ont un libellé traduit dans chaque langue", () => {
    for (const locale of LOCALES) {
      const values = prospectCrmCopy[locale].values;
      expect(Object.keys(values).sort()).toEqual([...qualificationLabels].sort());
      const seen = new Set<string>();
      for (const value of qualificationLabels) {
        expect(values[value].trim(), locale + "." + value).toBeTruthy();
        seen.add(values[value]);
      }
      expect(seen.size, locale).toBe(qualificationLabels.length);
    }
  });

  test("l'arabe est en arabe et le russe en cyrillique, sans repli latin", () => {
    for (const locale of ["ar", "ru"] as const) {
      const copy = prospectCrmCopy[locale];
      const strings = [
        copy.title, copy.qualification, copy.qualificationHelp, copy.notConsent, copy.save,
        copy.saved, copy.same, copy.notOwner, copy.unqualified, ...copy.stages,
        ...qualificationLabels.map((value) => copy.values[value]),
      ];
      for (const value of strings) {
        expect(locale === "ar" ? ARABIC.test(value) : CYRILLIC.test(value), locale + ": " + value).toBe(true);
        expect(LATIN_WORD.test(value), locale + ": " + value).toBe(false);
      }
    }
  });

  test("la mention « ne vaut pas accord pour les vœux » existe dans les six langues", () => {
    for (const locale of LOCALES) {
      const { notConsent, qualificationHelp } = prospectCrmCopy[locale];
      expect(notConsent.trim()).toBeTruthy();
      expect(qualificationHelp.length).toBeGreaterThan(notConsent.length);
      // L'aide renvoie à la même idée : elle cite le terme de la mention.
      expect(qualificationHelp).not.toBe(notConsent);
    }
  });

  test("aucune langue ne réutilise telle quelle la valeur turque", () => {
    const tr = prospectCrmCopy.tr;
    for (const locale of LOCALES.filter((item) => item !== "tr")) {
      const copy = prospectCrmCopy[locale];
      for (const value of qualificationLabels) {
        expect(copy.values[value], locale + "." + value).not.toBe(tr.values[value]);
      }
    }
  });

  test("les libellés sont identiques aux qualifications déjà publiées du module", () => {
    // Les filtres de AdminProspectionModule publient ces libellés (q_client, …).
    const source = readFileSync(new URL("./AdminProspectionModule.tsx", import.meta.url), "utf8");
    for (const locale of LOCALES) {
      for (const value of qualificationLabels) {
        expect(source, locale + "." + value).toContain(JSON.stringify(prospectCrmCopy[locale].values[value]));
      }
    }
  });
});

describe("prospect-crm-qualification — lecture sûre", () => {
  test("une valeur connue est reconnue, le reste est écarté", () => {
    expect(parseQualificationLabel("client")).toBe("client");
    expect(parseQualificationLabel("do_not_contact")).toBe("do_not_contact");
    expect(parseQualificationLabel(null)).toBeNull();
    expect(parseQualificationLabel("")).toBeNull();
    expect(parseQualificationLabel("Client")).toBeNull();
    expect(parseQualificationLabel("autre")).toBeNull();
    expect(qualificationText(prospectCrmCopy.fr, "prospect")).toBe("Prospect");
    expect(qualificationText(prospectCrmCopy.ar, "do_not_contact")).toBe("لا تتواصل");
    expect(qualificationText(prospectCrmCopy.fr, "inconnu")).toBeNull();
  });
});
