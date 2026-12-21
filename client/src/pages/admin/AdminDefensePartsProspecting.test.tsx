import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import AdminDefensePartsProspecting from "./AdminDefensePartsProspecting";
import {
  DEFENSE_PARTS_SOURCES, checkDefenseNsn, decodeDefensePartsProgress,
  normalizeDefenseNsn, readDefensePartsProgress, setDefensePartsProgress,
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
