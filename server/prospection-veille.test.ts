import { describe, expect, test } from "vitest";
import {
  VEILLE_CATEGORIES, VEILLE_DEFAULT_LINKS, aggregateVeilleVisits, buildVeilleHistoryCsv, csvCell,
  isVeilleCategory, normalizeVeilleUrl,
} from "./prospection-veille";

describe("veille — liens par défaut", () => {
  test("les six catégories demandées sont couvertes", () => {
    const categories = new Set(VEILLE_DEFAULT_LINKS.map((l) => l.category));
    for (const category of VEILLE_CATEGORIES) expect(categories.has(category)).toBe(true);
    expect(VEILLE_CATEGORIES).toEqual(["trade", "tenders", "fairs", "defense", "buyers", "tools"]);
  });

  test("chaque lien est en https, unique et clé non vide", () => {
    const keys = new Set<string>();
    for (const link of VEILLE_DEFAULT_LINKS) {
      expect(link.url.startsWith("https://")).toBe(true);
      expect(link.key).toMatch(/^[a-z0-9-]+$/);
      expect(keys.has(link.key)).toBe(false);
      keys.add(link.key);
      expect(link.label.length).toBeGreaterThan(1);
    }
  });

  test("Trade Map est présent dans commerce international", () => {
    const trade = VEILLE_DEFAULT_LINKS.find((l) => l.key === "trade-map");
    expect(trade?.category).toBe("trade");
    expect(trade?.url).toContain("trademap.org");
  });
});

describe("veille — validation des URL", () => {
  test("accepte une URL https publique", () => {
    expect(normalizeVeilleUrl("https://www.example.org/veille")).toBe("https://www.example.org/veille");
  });
  test("refuse http, les identifiants, localhost et les chaînes invalides", () => {
    expect(normalizeVeilleUrl("http://example.org")).toBeNull();
    expect(normalizeVeilleUrl("https://user:pass@example.org")).toBeNull();
    expect(normalizeVeilleUrl("https://localhost/x")).toBeNull();
    expect(normalizeVeilleUrl("pas une url")).toBeNull();
    expect(normalizeVeilleUrl("")).toBeNull();
  });
  test("reconnaît les catégories", () => {
    expect(isVeilleCategory("tenders")).toBe(true);
    expect(isVeilleCategory("inconnue")).toBe(false);
  });
});

describe("veille — agrégation des visites", () => {
  test("compte par lien et par utilisateur avec la dernière visite", () => {
    const d1 = new Date("2026-12-20T10:00:00Z");
    const d2 = new Date("2026-12-21T10:00:00Z");
    const stats = aggregateVeilleVisits([
      { linkKey: "ted", userId: "u1", userLabel: "Alice", visitedAt: d1 },
      { linkKey: "ted", userId: "u1", userLabel: "Alice", visitedAt: d2 },
      { linkKey: "ted", userId: "u2", userLabel: "Bob", visitedAt: d1 },
    ]);
    const ted = stats.get("ted");
    expect(ted?.total).toBe(3);
    expect(ted?.lastVisitAt).toEqual(d2);
    expect(ted?.byUser.u1.count).toBe(2);
    expect(ted?.byUser.u1.label).toBe("Alice");
    expect(ted?.byUser.u2.count).toBe(1);
  });
});

describe("veille — export CSV de l'historique", () => {
  test("échappe guillemets, virgules et retours à la ligne", () => {
    expect(csvCell("simple")).toBe("simple");
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('dit "oui"')).toBe('"dit ""oui"""');
    expect(csvCell("l1\nl2")).toBe('"l1\nl2"');
    expect(csvCell(null)).toBe("");
  });

  test("produit un en-tête et une ligne par visite", () => {
    const csv = buildVeilleHistoryCsv([
      { visitedAt: new Date("2026-12-20T10:00:00Z"), linkKey: "ted", linkLabel: "TED · Europe", category: "tenders", userLabel: "Alice", userId: "u1" },
      { visitedAt: new Date("2026-12-21T11:30:00Z"), linkKey: "custom-x", linkLabel: null, category: null, userLabel: null, userId: null },
    ]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("visited_at,link_key,link_label,category,user,user_id");
    expect(lines[1]).toBe("2026-12-20T10:00:00.000Z,ted,TED · Europe,tenders,Alice,u1");
    expect(lines[2]).toBe("2026-12-21T11:30:00.000Z,custom-x,,,,");
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});
