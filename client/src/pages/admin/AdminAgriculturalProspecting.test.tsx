import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import AdminAgriculturalProspecting from "./AdminAgriculturalProspecting";
import {
  AGRICULTURAL_SOURCES, decodeAgriculturalProgress,
  readAgriculturalProgress, setAgriculturalProgress,
} from "./agricultural-prospecting";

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
const renderEntry = () => renderToStaticMarkup(<AdminAgriculturalProspecting />);

test("the entry is guarded in App and rendered exclusively for an administrator", () => {
  const app = readFileSync(new URL("../../App.tsx", import.meta.url), "utf8");
  const nav = readFileSync(new URL("./AdminDashboard.tsx", import.meta.url), "utf8");
  expect(app).toMatch(/<Route path="\/admin\/prospection-agricole">\s*<AdminOnly><AdminAgriculturalProspecting \/><\/AdminOnly>/);
  expect(nav).toContain('href: "/admin/prospection-agricole", key: "adm.agriculturalProspecting"');

  expect(renderEntry()).toContain("Prospection agricole");
  expect(renderEntry()).toContain("Démonstration locale · aucun envoi");
  mock.user = { id: "fixture-client", role: "user" };
  expect(renderEntry()).toBe("");
  mock.user = null;
  expect(renderEntry()).toBe("");
});

test("all six locale entry points expose only the three reviewed source URLs and two manual tender links", () => {
  const links: string[] = [
    ...AGRICULTURAL_SOURCES.map(({ href }) => href),
    "https://ekapv2.kik.gov.tr/ekap/search",
    "https://ted.europa.eu/fr/advanced-search",
  ];
  const headings = new Set<string>();
  for (const locale of LOCALES) {
    mock.locale = locale;
    const html = renderEntry();
    const title = DICTIONARIES[locale]["adm.agriculturalProspecting"];
    expect(html).toContain(title);
    headings.add(title);
    expect([...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual(links);
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(5);
    expect(html).toContain("tarım makinesi yedek parça · traktör yedek parça");
    expect(html).toContain("CPV 16810000 · CPV 16000000");
    expect(html.match(/<select/g)).toHaveLength(5); // filter, three directories, demo mode
    expect(html).not.toMatch(/<form|mailto:|tel:|\/admin\/(?:mailbox|talepler|siparisler|urunler)/);
  }
  expect(headings.size).toBe(LOCALES.length);
});

test("the local tracker isolates users and persists only approved source ids and enum statuses", () => {
  const raw = new Map<string, string>();
  const storage = { getItem: (key: string) => raw.get(key) ?? null, setItem: (key: string, v: string) => { raw.set(key, v); } };
  expect(setAgriculturalProgress(storage, "account-a", "eima", "followUp")).toEqual({ eima: "followUp" });
  expect(setAgriculturalProgress(storage, "account-a", "invalid-source", "reviewed")).toBeNull();
  expect(setAgriculturalProgress(storage, "account-a", "ekap", "reviewed")).toBeNull();
  expect(setAgriculturalProgress(storage, "account-a", "ted", "reviewed")).toBeNull();
  expect(setAgriculturalProgress(storage, "account-a", "eima", "fixture@external.invalid")).toBeNull();
  expect(readAgriculturalProgress(storage, "account-b")).toEqual({});
  expect(readAgriculturalProgress(storage, "account-a")).toEqual({ eima: "followUp" });
  expect(setAgriculturalProgress(storage, "account-a", "eima", "pending")).toEqual({});
  expect([...raw.values()]).toEqual(["{}"]);
});

test("invalid, oversized, unfamiliar and arbitrary injected data is discarded", () => {
  expect(decodeAgriculturalProgress('{"eima":"reviewed","konya":{"email":"fixture@external.invalid"},"__proto__":{"x":"y"},"unknown":"reviewed"}'))
    .toEqual({ eima: "reviewed" });
  expect(decodeAgriculturalProgress("[".repeat(4097))).toEqual({});
  expect(decodeAgriculturalProgress("no")).toEqual({});
});
