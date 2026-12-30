import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { DICTIONARIES, type Locale } from "@/i18n/dictionary";
import ClientDossiers from "./ClientDossiers";

const LOCALES: Locale[] = ["fr", "en", "tr", "ar"];

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  orders: [] as Record<string, unknown>[],
  requests: [] as Record<string, unknown>[],
  customerOrders: [] as Record<string, unknown>[],
  commercialDossiers: [] as Record<string, unknown>[],
  products: [] as Record<string, unknown>[],
  loading: false,
  error: false,
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    orders: { mine: { useQuery: () => ({ data: model.orders, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) } },
    quotes: { mineByEmail: { useQuery: () => ({ data: model.requests, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) } },
    customerOrders: { mine: { useQuery: () => ({ data: model.customerOrders, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) } },
    commercialFlow: {
      mine: { useQuery: () => ({ data: model.commercialDossiers, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) },
    },
    products: { byCodes: { useQuery: () => ({ data: model.products, isLoading: false, isError: false }) } },
    useUtils: () => ({
      commercialFlow: { mine: { invalidate: vi.fn() } },
      customerOrders: { mine: { invalidate: vi.fn() }, myDocumentPdf: { fetch: async () => ({ pdf: "" }) } },
    }),
  },
}));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: { email: "buyer@example.test" } }) }));
vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  pickLocalized: (row: Record<string, unknown>, base: string) => String(row[`${base}Fr`] ?? row[base] ?? ""),
  useI18n: () => ({ locale: model.locale, t: (key: keyof typeof DICTIONARIES.fr) => DICTIONARIES[model.locale][key] }),
}));
vi.mock("./ClientDashboard", () => ({ AccountShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/ui-kit", () => ({
  Spinner: ({ label }: { label?: string }) => <p role="status">{label}</p>,
  EmptyState: ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
    <div><p>{title}</p>{hint ? <p>{hint}</p> : null}{action}</div>
  ),
  StatusPill: ({ status }: { status: string }) => <span>{status}</span>,
}));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("@/components/ProductVisual", () => ({ ProductVisual: ({ src }: { src?: string }) => (src ? <img src={src} alt="" /> : null) }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));

const originalWindow = globalThis.window;

afterEach(() => {
  // restore window stub between tests
  if (originalWindow === undefined) delete (globalThis as any).window;
  else (globalThis as any).window = originalWindow;
});

function stubWindow(search: string) {
  (globalThis as any).window = {
    location: { search, href: `http://localhost/hesabim/dossiers${search}`, pathname: "/hesabim/dossiers", hash: "" },
    history: { state: null, replaceState: vi.fn() },
  };
}

const commercialOffer = {
  id: "d-offer",
  reference: "DOS-2026-OFFER01",
  status: "offered",
  currency: "EUR",
  createdAt: "2026-02-04T10:00:00Z",
  lines: [{ id: "l1", productCode: "REF-100", productName: "Pompe hydraulique", quantity: 2 }],
  offers: [{ id: "offer-1", revision: 1, number: "OFF-2026-001-R1", status: "published", currency: "EUR", total: "500.00", lines: [{ productCode: "REF-100", unitPrice: "250.00" }] }],
};

const commercialRequest = {
  id: "d-req",
  reference: "DOS-2026-REQ002",
  status: "requested",
  currency: "EUR",
  createdAt: "2026-02-03T10:00:00Z",
  lines: [{ id: "l2", productCode: "REF-200", productName: "Vanne", quantity: 1 }],
  offers: [],
};

const commercialOrder = {
  id: "d-ord",
  reference: "DOS-2026-ORD003",
  status: "ordered",
  currency: "EUR",
  createdAt: "2026-02-05T10:00:00Z",
  lines: [{ id: "l3", productCode: "REF-300", productName: "Capteur", quantity: 3 }],
  offers: [{ id: "offer-2", revision: 1, number: "OFF-2026-003-R1", status: "accepted", currency: "EUR", total: "90.00", lines: [{ productCode: "REF-300", unitPrice: "30.00" }] }],
  order: { id: "o9", reference: "CMD-2026-999", status: "confirmed" },
};

function fill() {
  model.products = [
    { code: "REF-100", stockCode: "REF-100", nameFr: "Pompe hydraulique", category: "hydraulique" },
    { code: "REF-200", stockCode: "REF-200", nameFr: "Vanne", category: "hydraulique" },
    { code: "REF-300", stockCode: "REF-300", nameFr: "Capteur", category: "electronique" },
  ];
  model.orders = [];
  model.requests = [];
  model.customerOrders = [];
  model.commercialDossiers = [commercialOffer, commercialRequest, commercialOrder];
  model.loading = false;
  model.error = false;
}

it.each(LOCALES)("shows search, status filters, keyboard-focusable controls and RTL-safe refs in %s", (locale) => {
  model.locale = locale;
  fill();
  stubWindow("");
  const html = renderToStaticMarkup(<ClientDossiers />);
  const d = DICTIONARIES[locale];
  // search by reference input is present and labelled (keyboard reachable via native input)
  expect(html).toContain('type="search"');
  expect(html).toContain(`aria-label="${d["adm.search"]}"`);
  // status/kind filters present
  expect(html).toContain(d["cli.dossierAll"]);
  expect(html).toContain(d["cli.dossierRequests"]);
  expect(html).toContain(d["cli.dossierOffers"]);
  expect(html).toContain(d["cli.dossierOrders"]);
  // references rendered as LTR for readability (incl. RTL locales)
  expect(html).toContain('dir="ltr">DOS-2026-OFFER01</h3>');
  expect(html).toContain('dir="ltr">REF-100</span>');
  // keyboard: buttons/links are native elements
  expect(html).toContain('type="button"');
  expect(html).toContain('href="/hesabim/dossiers/d-offer"');
  expect(html).not.toMatch(/undefined/);
});

it.each(LOCALES)("filters by reference search and shows no-results state in %s", (locale) => {
  model.locale = locale;
  fill();
  stubWindow("?q=DOS-2026-REQ002");
  const html = renderToStaticMarkup(<ClientDossiers />);
  const d = DICTIONARIES[locale];
  expect(html).toContain("DOS-2026-REQ002");
  expect(html).not.toContain("DOS-2026-OFFER01");
  expect(html).not.toContain("DOS-2026-ORD003");

  // absence of results
  stubWindow("?q=REF-INEXISTANTE");
  const empty = renderToStaticMarkup(<ClientDossiers />);
  expect(empty).toContain(d["adm.noResults"]);
  expect(empty).not.toContain("DOS-2026-REQ002");
});

it.each(LOCALES)("shows status labels and distinguishes offer from sale in %s", (locale) => {
  model.locale = locale;
  fill();
  stubWindow("");
  const html = renderToStaticMarkup(<ClientDossiers />);
  const d = DICTIONARIES[locale];
  // statuses are shown (offer/order/request keep their own status)
  expect(html).toContain("published");
  expect(html).toContain("requested");
  expect(html).toContain("confirmed");
  // an offer is not presented as a sale/order: no accept action on list, and offer dossier links to detail (review)
  expect(html).not.toContain(d["cf.accept"]);
  expect(html).toContain(d["cli.kindOffer"]);
  expect(html).toContain(d["cli.kindOrder"]);
  // the offer keeps its "offer" nature (link to dossier detail, not direct sale)
  expect(html).toContain('href="/hesabim/dossiers/d-offer"');
});

it.each(LOCALES)("handles error then retry/recovery in %s", (locale) => {
  model.locale = locale;
  fill();
  model.error = true;
  stubWindow("");
  const failed = renderToStaticMarkup(<ClientDossiers />);
  const d = DICTIONARIES[locale];
  expect(failed).toContain(d["adm.error"]);
  expect(failed).toContain(d["adm.retry"]);
  // retry is a keyboard-operable native button
  expect(failed).toContain(`<button`);
  expect(failed).toContain(d["adm.retry"]);

  // reprise: after error clears, dossiers render again
  model.error = false;
  const recovered = renderToStaticMarkup(<ClientDossiers />);
  expect(recovered).toContain("DOS-2026-OFFER01");
  expect(recovered).not.toContain(d["adm.error"]);
});
