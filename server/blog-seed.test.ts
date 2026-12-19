import { describe, expect, it } from "vitest";
import { PROPOSED_CALENDAR, calendarCovers, publicationDate } from "../scripts/blog-seed/calendrier";
import catalogue from "../scripts/blog-seed/catalogue";
import equilibrage from "../scripts/blog-seed/equilibrage";
import kalite from "../scripts/blog-seed/kalite";
import { SLUG as LAUNCH_SLUG } from "../scripts/blog-seed/launch";
import mevzuat from "../scripts/blog-seed/mevzuat";
import { SEED_LANGS } from "../scripts/blog-seed/types";

const ARTICLES = [...catalogue, ...equilibrage, ...kalite, ...mevzuat];
const ALL_SLUGS = [...ARTICLES.map((a) => a.slug), LAUNCH_SLUG];

describe("calendrier de publication du blog", () => {
  it("couvre exactement les articles du dépôt, sans doublon", () => {
    expect(new Set(ALL_SLUGS).size).toBe(ALL_SLUGS.length);
    expect(calendarCovers(ALL_SLUGS)).toEqual([]);
  });

  it("donne une date valide à chaque article", () => {
    for (const slug of ALL_SLUGS) {
      const day = PROPOSED_CALENDAR[slug];
      expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  // Les trois articles de la migration 0052 (`tedarik-zinciri-ve-teslim`,
  // `yerlilestirme-neden-baslar`, `nsn-nedir-nasil-okunur`) sont déjà en ligne :
  // ils ne figurent pas dans le dépôt et le seed ne les touche jamais. Ce test
  // vérifie seulement que le calendrier des douze autres ne les précède pas.
  it("ne date aucun article du dépôt avant le dernier article déjà en ligne", () => {
    const dernierEnLigne = "2026-12-12"; // nsn-nedir-nasil-okunur, migration 0052
    for (const slug of ALL_SLUGS) {
      expect(PROPOSED_CALENDAR[slug] > dernierEnLigne, slug).toBe(true);
    }
  });

  it("ne date pas deux articles le même jour", () => {
    const days = ALL_SLUGS.map((s) => PROPOSED_CALENDAR[s]);
    expect(new Set(days).size).toBe(days.length);
  });

  it("rend une date UTC à 09:00 pour une date passée", () => {
    const d = publicationDate("x", "2026-12-18", new Date("2026-12-20T00:00:00Z"));
    expect(d?.toISOString()).toBe("2026-12-18T09:00:00.000Z");
  });

  it("ne publie pas d'avance une date future", () => {
    const d = publicationDate("x", "2027-01-24", new Date("2026-12-17T12:00:00Z"));
    expect(d).toBeNull();
  });

  it("refuse une date mal formée", () => {
    expect(() => publicationDate("x", "24/01/2027")).toThrow(/Date invalide/);
  });

  it("signale un slug manquant ou en trop dans le calendrier", () => {
    const gaps = calendarCovers(["slug-inconnu"], { "autre-slug": "2026-12-18" });
    expect(gaps).toContain("manquant : slug-inconnu");
    expect(gaps).toContain("en trop : autre-slug");
  });
});

describe("articles du dépôt", () => {
  it("sont complets dans les six langues", () => {
    for (const article of ARTICLES) {
      for (const lang of SEED_LANGS) {
        const t = article[lang];
        expect(t.title.trim(), `${article.slug} · ${lang} · titre`).not.toBe("");
        expect(t.excerpt.trim(), `${article.slug} · ${lang} · résumé`).not.toBe("");
        expect(t.body.trim().length, `${article.slug} · ${lang} · texte`).toBeGreaterThan(400);
      }
    }
  });

  it("portent une rubrique connue", () => {
    const known = ["catalogue", "uretim", "kalite", "tedarik", "mevzuat"];
    for (const article of ARTICLES) expect(known).toContain(article.category);
  });

  it("n'ont pas de slug vide ni d'espace", () => {
    for (const slug of ALL_SLUGS) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});
