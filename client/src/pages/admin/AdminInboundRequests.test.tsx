import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import AdminInboundRequests from "./AdminInboundRequests";

const state = vi.hoisted((): { locale: Locale } => ({ locale: "fr" }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: state.locale }) }));
vi.mock("./InboundCaseBoard", () => ({ default: () => <div data-case-board="fixture" /> }));
vi.mock("./AdminDashboard", () => ({
  AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

afterEach(() => { state.locale = "fr"; });
function renderEntry() {
  return renderToStaticMarkup(<Router hook={() => ["/admin/demandes-entrantes", () => {}]}><AdminInboundRequests /></Router>);
}

test("the actual page links only to the existing inbox and contacts, never an external action", () => {
  const html = renderEntry();
  expect(html).toContain("Suivi des demandes entrantes");
  expect(html).toContain("Un message reçu est un échange à lire.");
  expect(html).toContain('data-case-board="fixture"');
  expect([...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]))
    .toEqual(["/admin/communication", "/admin/communication?tab=contacts"]);
  expect(html).toContain('aria-labelledby="inbound-link-0" aria-describedby="inbound-detail-0"');
  expect(html).toContain('aria-labelledby="inbound-link-1" aria-describedby="inbound-detail-1"');
  expect(html).toContain("sm:grid-cols-2");
  expect(html).not.toMatch(/<form|<input|<button|mailto:|target="_blank"/);
});

test("all published locales render a populated title, guide and translated menu entry", () => {
  const headings = new Set<string>();
  for (const locale of LOCALES) {
    state.locale = locale;
    const html = renderEntry();
    const title = html.match(/<h2[^>]+>([^<]+)<\/h2>/)?.[1];
    expect(title?.trim()).toBeTruthy();
    headings.add(title!);
    expect(DICTIONARIES[locale]["adm.inboundRequests"].trim()).toBeTruthy();
    expect(html.match(/<a /g)).toHaveLength(2);
  }
  expect(headings.size).toBe(LOCALES.length);
});

test("the canonical entry is unique, under the existing admin gate and part of both menus", () => {
  const app = readFileSync(new URL("../../App.tsx", import.meta.url), "utf8");
  const dashboard = readFileSync(new URL("./AdminDashboard.tsx", import.meta.url), "utf8");
  const html = app.match(/<Route path="\/admin\/demandes-entrantes">([\s\S]*?)<\/Route>/g);
  expect(html).toHaveLength(1);
  expect(html?.[0]).toContain("<AdminOnly><AdminInboundRequests /></AdminOnly>");
  const gate = readFileSync(new URL("./AdminSessionGate.tsx", import.meta.url), "utf8");
  expect(app).toContain('import { AdminSessionGate } from "./pages/admin/AdminSessionGate"');
  const adminOnly = app.match(/function AdminOnly\([\s\S]*?\n}/)?.[0];
  expect(adminOnly).toMatch(/return <AdminSessionGate[\s\S]*?>\{children\}<\/AdminSessionGate>/);
  expect(gate).toContain('if (user.role !== "admin") return <>{denied}</>;');
  expect(gate.indexOf('if (user.role !== "admin")')).toBeLessThan(gate.indexOf('return <>{children}</>;'));
  expect(dashboard).toContain('href: "/admin/demandes-entrantes", key: "adm.inboundRequests"');
  expect(dashboard).toContain("{showAdminNav && <AdminNav overrides={overrides} />}");
  expect(dashboard).toContain("<AdminNav overrides={overrides} onNavigate={() => closeMobileNav(false)} />");
});

