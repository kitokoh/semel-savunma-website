import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import AdminDefensePartsProspecting, { DefensePartsSourceBoard } from "./AdminDefensePartsProspecting";
import {
  DEFENSE_PARTS_SOURCES, checkDefenseNsn, compareDefenseReferences, decodeDefensePartsProgress,
  defensePartsAccountKey, defensePartsDateLabel, defensePartsDecisionLabel,
  defensePartsHistoryKey, defensePartsSourceLabel, defensePartsStateLabel, defensePartsStorageKey,
  normalizeDefenseNsn, readDefensePartsProgress, setDefensePartsProgress,
  readDefenseDecisions, appendDefenseDecision,
} from "./defense-parts-prospecting";

const mock = vi.hoisted(() => ({
  locale: "fr" as Locale,
  user: { id: "fixture-admin", role: "admin" } as { id: string; role: string } | null,
}));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: mock.user }) }));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return { useI18n: () => ({ locale: mock.locale, t: (key: keyof typeof DICTIONARIES.fr) => DICTIONARIES[mock.locale][key] }) };
});
vi.mock("./AdminDashboard", () => ({
  AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

afterEach(() => {
  mock.locale = "fr";
  mock.user = { id: "fixture-admin", role: "admin" };
});
const renderEntry = () => renderToStaticMarkup(<AdminDefensePartsProspecting />);

const memoryStorage = () => {
  const memory = new Map<string, string>();
  return {
    memory,
    storage: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } },
  };
};

test("la page rend les sources officielles et les liens approuvés", () => {
  const html = renderEntry();
  for (const source of DEFENSE_PARTS_SOURCES) {
    expect(html).toContain(source.label);
    expect(html).toContain(source.href);
  }
});

test("chaque source est suivie localement et filtrée par état", () => {
  const memory = new Map<string, string>();
  const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } };
  expect(readDefensePartsProgress(storage, "compte-1")).toEqual({});
  expect(setDefensePartsProgress(storage, "compte-1", "sipri", "reviewed")).toEqual({ sipri: "reviewed" });
  expect(setDefensePartsProgress(storage, "compte-1", "sipri", "pending")).toEqual({});
  expect(setDefensePartsProgress(storage, "compte-1", "inconnue", "reviewed")).toBeNull();
  expect(setDefensePartsProgress(storage, "compte-1", "sipri", "nimporte")).toBeNull();
});

test("le décodage ignore les états inconnus et les clés étrangères", () => {
  expect(decodeDefensePartsProgress(JSON.stringify({ sipri: "closed", autre: "reviewed", eda: "bogus" })))
    .toEqual({ sipri: "closed" });
  expect(decodeDefensePartsProgress("pas du json")).toEqual({});
  expect(decodeDefensePartsProgress(null)).toEqual({});
});

test("la qualification NSN accepte le format exact et refuse le reste", () => {
  expect(normalizeDefenseNsn("2530-01-412-7788")).toBe("2530-01-412-7788");
  expect(normalizeDefenseNsn("2530014127788")).toBe("2530-01-412-7788");
  expect(checkDefenseNsn("2530-01-412-7788")).toEqual({ state: "valid", nsn: "2530-01-412-7788" });
  expect(checkDefenseNsn("2530-01-412-778")).toEqual({ state: "invalid" });
  expect(checkDefenseNsn("abc")).toEqual({ state: "invalid" });
});

test("la page affiche le champ NSN et aucun formulaire d’envoi", () => {
  const html = renderEntry();
  expect(html).toContain("Numéro de stock (NSN)");
  expect(html).toContain("NSN 2530-01-412-7788");
  expect(html).not.toContain("<form");
});

test("les décisions humaines sont tracées localement sans toucher au catalogue", async () => {
  const { readDefenseDecisions, appendDefenseDecision } = await import("./defense-parts-prospecting");
  const memory = new Map<string, string>();
  const storage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => { memory.set(k, v); } };
  expect(readDefenseDecisions(storage, "compte-1")).toEqual([]);
  const next = appendDefenseDecision(storage, "compte-1", { nsn: "2530014127788", sourceId: "sipri", decision: "validated" }, new Date("2026-12-26T10:00:00Z"));
  expect(next).toHaveLength(1);
  expect(next?.[0]).toMatchObject({ nsn: "2530-01-412-7788", sourceId: "sipri", decision: "validated" });
  expect(appendDefenseDecision(storage, "compte-1", { nsn: "abc", sourceId: "sipri", decision: "validated" })).toBeNull();
  expect(appendDefenseDecision(storage, "compte-1", { nsn: "2530-01-412-7788", sourceId: "inconnue", decision: "validated" })).toBeNull();
  expect(appendDefenseDecision(storage, "compte-1", { nsn: "2530-01-412-7788", sourceId: "sipri", decision: "bogus" })).toBeNull();
  expect(readDefenseDecisions(storage, "compte-1")).toHaveLength(1);
});

test("la page rend le tableau de bord et les actions de décision distinctes", () => {
  const html = renderEntry();
  expect(html).toContain("Tableau de bord");
  expect(html).toContain("Décision humaine sur une référence");
  expect(html).toContain("Valider");
  expect(html).toContain("Rejeter");
  expect(html).toContain("Mettre en attente");
  expect(html).toContain("Historique des décisions");
});

test("chaque source et chaque état sont libellés dans les six langues, noms propres conservés", () => {
  for (const locale of ["fr", "en", "tr", "ar", "ru", "uk"] as const) {
    expect(defensePartsSourceLabel("sipri", locale)).toContain("SIPRI");
    if (locale !== "en") expect(defensePartsSourceLabel("sipri", locale)).not.toContain("Transfers Database");
    expect(defensePartsSourceLabel("eda", locale).length).toBeGreaterThan(3);
    expect(defensePartsSourceLabel("nspa", locale).length).toBeGreaterThan(3);
    for (const state of ["pending", "reviewed", "followUp", "closed"] as const) {
      expect(defensePartsStateLabel(state, locale).length).toBeGreaterThan(2);
    }
    for (const decision of ["validated", "rejected", "on_hold"] as const) {
      expect(defensePartsDecisionLabel(decision, locale).length).toBeGreaterThan(2);
    }
  }
  expect(defensePartsStateLabel("pending", "fr")).toBe("À consulter");
  expect(defensePartsStateLabel("pending", "en")).toBe("To review");
  expect(defensePartsStateLabel("pending", "tr")).toBe("İncelenecek");
  expect(defensePartsSourceLabel("eda", "fr")).toContain("EDA");
  expect(defensePartsSourceLabel("nspa", "tr")).toContain("NSPA");
});

test("les dates suivent la langue demandée et restent lisibles", () => {
  const at = "2026-12-26T10:00:00.000Z";
  for (const locale of ["fr", "en", "tr", "ar", "ru", "uk"] as const) {
    const formatted = defensePartsDateLabel(at, locale);
    expect(formatted.length).toBeGreaterThan(4);
    expect(formatted).not.toBe("—");
  }
  expect(defensePartsDateLabel("pas une date", "fr")).toBe("—");
});

test("chaque compte a ses propres clés : aucun tableau du compte précédent après déconnexion", () => {
  const { memory, storage } = memoryStorage();
  setDefensePartsProgress(storage, "compte-1", "sipri", "reviewed");
  appendDefenseDecision(storage, "compte-1", { nsn: "2530-01-412-7788", sourceId: "sipri", decision: "validated" }, new Date("2026-12-26T10:00:00Z"));

  expect(memory.has(defensePartsStorageKey("compte-1"))).toBe(true);
  expect(memory.has(defensePartsHistoryKey("compte-1"))).toBe(true);

  // Le compte suivant ne voit rien du précédent.
  expect(readDefensePartsProgress(storage, "compte-2")).toEqual({});
  expect(readDefenseDecisions(storage, "compte-2")).toEqual([]);
  expect(setDefensePartsProgress(storage, "compte-2", "eda", "closed")).toEqual({ eda: "closed" });
  expect(readDefensePartsProgress(storage, "compte-1")).toEqual({ sipri: "reviewed" });

  // Déconnexion : plus de compte, plus de lecture ni d’écriture, et aucune clé « anonymous ».
  expect(defensePartsAccountKey(null)).toBeNull();
  expect(defensePartsAccountKey("  ")).toBeNull();
  expect(readDefensePartsProgress(storage, null)).toEqual({});
  expect(readDefenseDecisions(storage, undefined)).toEqual([]);
  expect(setDefensePartsProgress(storage, null, "sipri", "reviewed")).toBeNull();
  expect(appendDefenseDecision(storage, null, { nsn: "2530-01-412-7788", sourceId: "sipri", decision: "validated" })).toBeNull();
  expect(memory.has(defensePartsStorageKey("anonymous"))).toBe(false);
  expect(memory.has(defensePartsHistoryKey("anonymous"))).toBe(false);
});

test("le tableau de bord et les états vides suivent la langue de l’interface", () => {
  for (const [locale, expected] of [["fr", "Tableau de bord"], ["en", "Dashboard"], ["tr", "Gösterge paneli"]] as const) {
    mock.locale = locale;
    const html = renderEntry();
    expect(html).toContain(expected);
    expect(html).toContain(locale === "fr" ? "Aucune décision enregistrée pour le moment." : locale === "en" ? "No decision recorded yet." : "Henüz kayıtlı karar yok.");
  }
  mock.locale = "fr";
  expect(renderEntry()).toContain("À consulter");
});

test("sans compte, aucun état du compte précédent n’est rendu", () => {
  mock.locale = "fr";
  const html = renderToStaticMarkup(<DefensePartsSourceBoard accountId={null} />);
  expect(html).toContain("À consulter");
  expect(html).toContain("Aucune décision enregistrée pour le moment.");
});

test("comparaison indépendante du format, aucun rapprochement approximatif", () => {
  expect(compareDefenseReferences("0000-00-000-0123", "0000000000123")?.match).toBe(true);
  expect(compareDefenseReferences("0000-00-000-0123", "0000000000124")?.match).toBe(false);
  expect(compareDefenseReferences("0000-00-000-0123", "0000000000123A")).toBeNull();
  expect(compareDefenseReferences("", "0000000000123")).toBeNull();
});

test("une différence interdit la validation et garde les deux références en attente", () => {
  const { storage, memory } = memoryStorage();
  const input = { sourceId: "eda", nsn: "0000000000123", requestedNsn: "0000000000124", decision: "validated" };
  expect(appendDefenseDecision(storage, "a", input)).toBeNull();
  expect(appendDefenseDecision(storage, "a", { ...input, requestedNsn: "bad" })).toBeNull();
  expect(memory.size).toBe(0);
  appendDefenseDecision(storage, "a", { ...input, decision: "on_hold" });
  appendDefenseDecision(storage, "a", { ...input, requestedNsn: input.nsn });
  expect(readDefenseDecisions(storage, "a")).toMatchObject([
    { decision: "validated", requestedNsn: "0000-00-000-0123", nsn: "0000-00-000-0123" },
    { decision: "on_hold", requestedNsn: "0000-00-000-0124", nsn: "0000-00-000-0123" },
  ]);
  expect(readDefenseDecisions(storage, "b")).toEqual([]);
});
