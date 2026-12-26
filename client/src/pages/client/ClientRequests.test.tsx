import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import ClientRequests from "./ClientRequests";

const model = vi.hoisted(() => ({ locale: "fr" as Locale, rows: [] as Record<string, unknown>[] }));
vi.mock("@/_core/trpc", () => ({trpc:{quotes:{mineByEmail:{
  useQuery: () => ({isSuccess:true, data:model.rows}),
}},products:{byCodes:{useQuery: () => ({data:[]})}}}}));
vi.mock("@/_core/useAuth", () => ({useAuth: () => ({user:{email:"a@example.org"}})}));
vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  useI18n: () => ({locale:model.locale, t:(key:keyof typeof DICTIONARIES.fr) => DICTIONARIES[model.locale][key]}),
}));
vi.mock("./ClientDashboard", () => ({AccountShell: ({children}:{children:ReactNode}) => children}));
vi.mock("@/components/ui-kit", () => ({StatusPill: () => null}));
vi.mock("@/components/ProductQuickView", () => ({ProductQuickView: () => null}));
vi.mock("@/components/ProductVisual", () => ({ProductVisual: ({src}:{src?:string}) => src ? <img src={src} alt="" /> : null}));
vi.mock("wouter", () => ({Link: ({href,children}:{href:string;children:ReactNode}) => <a href={href}>{children}</a>}));

const basic = {id:"one",reference:"DEV-123",status:"new",createdAt:new Date("2026-02-01T10:00:00Z")};

it.each(LOCALES)("shows every requested part inside the customer portal in %s", (locale) => {
  model.locale = locale;
  model.rows = [{...basic, items:[
    {productCode:"A-1",name:"First part",quantity:4},
    {productCode:"B-2",name:"Two & three",quantity:12},
  ]}];
  const html = renderToStaticMarkup(<ClientRequests />);
  expect(html).toContain('href="/hesabim/yeni-siparis?quote=1"');
  expect(html).toContain("First part");
  expect(html).toContain("Two &amp; three");
  expect(html).toContain(DICTIONARIES[locale]["detail.open"] + " A-1");
  expect(html).toContain(DICTIONARIES[locale]["detail.open"] + " B-2");
  expect(html).toContain("<bdi>4</bdi>");
  expect(html).toContain("<bdi>12</bdi>");
  expect(html).not.toMatch(/undefined|href="\/urun\//);
});

it("retains older quotes and allows ordering only for an unexpired offer", () => {
  model.locale = "fr";
  model.rows = [
    {...basic, productCode:"A-1", quantity:"5", quotationUnitPrice:"25.00", quotationCurrency:"TRY", expired:false},
    {...basic, id:"two", productCode:"B-2", quantity:"2", quotationUnitPrice:"19.00", quotationCurrency:"EUR", expired:true},
    {...basic, id:"three", items:[]},
  ];
  const html = renderToStaticMarkup(<ClientRequests />);
  expect(html).toContain("A-1");
  expect(html).toContain("B-2");
  expect(html).toContain("25.00 TRY");
  expect(html).toContain("yeni-siparis?offer=one");
  expect(html).not.toContain("yeni-siparis?offer=two");
  expect(html).not.toContain("undefined");
});
