import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import ClientDossiers from "./ClientDossiers";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  orders: [] as Record<string, unknown>[],
  requests: [] as Record<string, unknown>[],
  customerOrders: [] as Record<string, unknown>[],
  commercialDossiers: [] as Record<string, unknown>[],
  products: [] as Record<string, unknown>[],
  loading: false,
  error: false,
  acceptPending: false,
  acceptError: null as { message?: string } | null,
  acceptVariables: undefined as { offerId: string } | undefined,
  mutate: vi.fn(),
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    orders: { mine: { useQuery: () => ({ data: model.orders, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) } },
    quotes: { mineByEmail: { useQuery: () => ({ data: model.requests, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) } },
    customerOrders: { mine: { useQuery: () => ({ data: model.customerOrders, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) } },
    commercialFlow: {
      mine: { useQuery: () => ({ data: model.commercialDossiers, isLoading: model.loading, isError: model.error, isSuccess: !model.error, refetch: vi.fn() }) },
      acceptMine: {
        useMutation: () => ({
          mutate: model.mutate, isPending: model.acceptPending, isError: Boolean(model.acceptError),
          error: model.acceptError, variables: model.acceptVariables,
        }),
      },
    },
    products: { byCodes: { useQuery: () => ({ data: model.products, isLoading: false, isError: false }) } },
    useUtils: () => ({
      commercialFlow: { mine: { invalidate: vi.fn() } },
      customerOrders: { mine: { invalidate: vi.fn() }, myDocumentPdf: { fetch: async () => ({ pdf: "" }) } },
    }),
  },
}));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: { email: "a@example.org" } }) }));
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

const products = [
  { code: "A-1", stockCode: "A-1", nsn: null, imageKey: "/images/products/a.jpg", category: "mecanique", nameFr: "Filtre à huile" },
  { code: "B-2", stockCode: "B-2", nsn: null, imageKey: "/images/products/b.jpg", category: "electromecanique", nameFr: "Interrupteur" },
];

const orders = [{
  id: "o1", reference: "CMD-2026-001", status: "submitted", createdAt: "2026-02-01T10:00:00Z",
  items: [{ id: "i1", productCode: "A-1", productName: "Filtre à huile", quantity: 4 }],
  documents: [{ id: "d1", title: "Bon de livraison", fileName: "bl.pdf", url: "/app-storage/orders/o1/bl.pdf" }],
}];

const requests = [{
  id: "q1", reference: "DEV-2026-AAA111", status: "quoted", createdAt: "2026-02-02T10:00:00Z",
  productCode: "B-2", quantity: 6,
  items: [{ productCode: "B-2", name: "Interrupteur", quantity: 6 }],
  quotationUnitPrice: "25.00", quotationCurrency: "TRY", quotationValidUntil: "2026-03-01", expired: false,
}];

const customerOrders = [{
  id: "c1", reference: "CMD-2026-002", status: "proforma_sent", currency: "EUR", createdAt: "2026-02-03T10:00:00Z",
  items: [{ productCode: "A-1", productName: "Filtre à huile", quantity: 2, unitPrice: "12.50" }],
  documents: [{ id: "cd1", kind: "proforma", number: "PRO-2026-002", amount: "25.00", currency: "EUR", validUntil: "2026-03-10", signedAt: null, acceptedAt: null, hasPdf: true }],
}];

const commercialDossier = {
  id: "d1", reference: "DOS-2026-ABC123", status: "offered", currency: "EUR", createdAt: "2026-02-04T10:00:00Z",
  lines: [{ id: "l1", productCode: "A-1", productName: "Filtre à huile", quantity: 2 }],
  offers: [{ id: "offer-1", revision: 1, number: "OFF-2026-ABC123-R1", status: "published", currency: "EUR", total: "25.00", lines: [{ productCode: "A-1", unitPrice: "12.50" }] }],
};

function fill() {
  model.products = products;
  model.orders = orders;
  model.requests = requests;
  model.customerOrders = customerOrders;
  model.commercialDossiers = [];
  model.loading = false;
  model.error = false;
  model.acceptPending = false;
  model.acceptError = null;
  model.acceptVariables = undefined;
  model.mutate.mockClear();
}

it.each(LOCALES)("shows demandes, offres, proformas and commandes in one readable file list in %s", (locale) => {
  model.locale = locale;
  fill();
  const html = renderToStaticMarkup(<ClientDossiers />);
  const d = DICTIONARIES[locale];
  expect(html).toContain("CMD-2026-001");
  expect(html).toContain("DEV-2026-AAA111");
  expect(html).toContain("CMD-2026-002");
  expect(html).toContain("Filtre à huile");
  expect(html).toContain("Interrupteur");
  expect(html).toContain('src="/images/products/a.jpg"');
  expect(html).toContain('src="/images/products/b.jpg"');
  expect(html).toContain("× 4");
  expect(html).toContain("× 6");
  expect(html).toContain("× 2");
  expect(html).toContain("submitted");
  expect(html).toContain("quoted");
  expect(html).toContain("proforma_sent");
  expect(html).toContain('href="/hesabim/siparisler/o1"');
  expect(html).toContain('href="/hesabim/yeni-siparis?offer=q1"');
  expect(html).toContain('href="/hesabim/talepler"');
  expect(html).toContain("Bon de livraison");
  expect(html).toContain("PRO-2026-002");
  expect(html).toContain(d["cli.downloadPdf"]);
  expect(html).toContain(d["cli.dossierOffers"] + " · 2");
  expect(html).toContain(d["cli.dossierOrders"] + " · 1");
  expect(html).not.toMatch(/undefined/);
});

it("hides the order action for an expired offer and keeps its trace", () => {
  model.locale = "fr";
  fill();
  model.requests = [{ ...requests[0], id: "q9", reference: "DEV-2026-EXP999", expired: true }];
  const html = renderToStaticMarkup(<ClientDossiers />);
  expect(html).toContain("DEV-2026-EXP999");
  expect(html).not.toContain("yeni-siparis?offer=q9");
  expect(html).toContain(DICTIONARIES.fr["cli.expired"]);
});

it("offers acceptance of a published unified offer from the authenticated portal", () => {
  model.locale = "fr";
  fill();
  model.commercialDossiers = [commercialDossier];
  const html = renderToStaticMarkup(<ClientDossiers />);
  expect(html).toContain(DICTIONARIES.fr["cf.accept"]);
  expect(html).toContain("DOS-2026-ABC123");
  expect(html).toContain("25.00 EUR");
  expect(html).toContain('href="/hesabim/dossiers/d1"');
});

it("hides the accept action once the dossier has an order", () => {
  model.locale = "fr";
  fill();
  model.orders = [];
  model.requests = [];
  model.customerOrders = [];
  model.commercialDossiers = [{ ...commercialDossier, status: "ordered", order: { id: "o9", reference: "CMD-2026-999", status: "confirmed" } }];
  const html = renderToStaticMarkup(<ClientDossiers />);
  expect(html).not.toContain(DICTIONARIES.fr["cf.accept"]);
  expect(html).toContain(DICTIONARIES.fr["cli.kindOrder"]);
  expect(html).toContain("confirmed");
  expect(html).toContain('href="/hesabim/dossiers/d1"');
});

it("shows the loading state, the retryable error and the empty list", () => {
  model.locale = "fr";
  fill();
  model.loading = true;
  const loading = renderToStaticMarkup(<ClientDossiers />);
  expect(loading).toContain('aria-busy="true"');
  expect(loading).toContain(DICTIONARIES.fr["acc.loading"]);

  model.loading = false;
  model.error = true;
  const failed = renderToStaticMarkup(<ClientDossiers />);
  expect(failed).toContain(DICTIONARIES.fr["adm.error"]);
  expect(failed).toContain(DICTIONARIES.fr["adm.retry"]);

  model.error = false;
  model.orders = [];
  model.requests = [];
  model.customerOrders = [];
  model.commercialDossiers = [];
  const empty = renderToStaticMarkup(<ClientDossiers />);
  expect(empty).toContain(DICTIONARIES.fr["cli.dossierEmpty"]);
  expect(empty).toContain('href="/urunler"');
  expect(empty).toContain(DICTIONARIES.fr["cli.dossierAll"] + " · 0");
});

it("announces a pending acceptance and scopes the error to the offer concerned", () => {
  model.locale = "fr";
  fill();
  model.commercialDossiers = [commercialDossier];
  model.acceptPending = true;
  model.acceptVariables = { offerId: "offer-1" };
  const pending = renderToStaticMarkup(<ClientDossiers />);
  // `isPending` seul ne dit pas quelle offre est en vol : sans identifiant
  // mémorisé, le bouton restait sur « Accepter l'offre ».
  expect(pending).toContain('disabled="" aria-busy="true"');
  expect(pending).toContain(DICTIONARIES.fr["acc.submitting"]);

  model.acceptPending = false;
  model.acceptError = { message: "Offre introuvable." };
  const failed = renderToStaticMarkup(<ClientDossiers />);
  expect(failed).toContain("Offre introuvable.");
  expect(failed).toContain('role="alert"');

  model.acceptVariables = { offerId: "other-offer" };
  const other = renderToStaticMarkup(<ClientDossiers />);
  expect(other).not.toContain("Offre introuvable.");
});

it("keeps product codes and references readable in Arabic and narrow screens", () => {
  model.locale = "ar";
  fill();
  model.commercialDossiers = [commercialDossier];
  const html = renderToStaticMarkup(<ClientDossiers />);
  expect(html).toContain('dir="ltr">DOS-2026-ABC123</h3>');
  expect(html).toContain('dir="ltr">A-1</span>');
  expect(html).toContain(DICTIONARIES.ar["cli.dossierOrders"] + " · 1");
  expect(html).not.toMatch(/undefined/);
});
