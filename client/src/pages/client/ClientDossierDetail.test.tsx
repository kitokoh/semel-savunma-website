import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import ClientDossierDetail from "./ClientDossierDetail";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  dossierId: "d1",
  dossiers: [] as Record<string, unknown>[],
  products: [] as Record<string, unknown>[],
  loading: false,
  error: false,
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    commercialFlow: {
      mine: {
        useQuery: () => ({
          data: model.dossiers, isLoading: model.loading, isError: model.error,
          refetch: vi.fn(),
        }),
      },
      acceptMine: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      declineMine: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      requestRevisionMine: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      offerPdfMine: { fetch: async () => ({ pdf: "", fileName: "offer.pdf" }) },
      proformaPdfMine: { fetch: async () => ({ pdf: "", fileName: "proforma.pdf" }) },
    },
    products: { byCodes: { useQuery: () => ({ data: model.products, isLoading: false, isError: false }) } },
    useUtils: () => ({
      commercialFlow: {
        mine: { invalidate: vi.fn() },
        offerPdfMine: { fetch: async () => ({ pdf: "", fileName: "offer.pdf" }) },
        proformaPdfMine: { fetch: async () => ({ pdf: "", fileName: "proforma.pdf" }) },
      },
      customerOrders: { mine: { invalidate: vi.fn() } },
      clientPush: { inbox: { invalidate: vi.fn() } },
    }),
  },
}));
vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => <a href={href} {...rest}>{children}</a>,
  useParams: () => ({ id: model.dossierId }),
}));
vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  pickLocalized: (row: Record<string, unknown>, base: string) => String(row[`${base}Fr`] ?? row[base] ?? ""),
  useI18n: () => ({
    locale: model.locale,
    t: (key: string) => (DICTIONARIES[model.locale] as Record<string, string>)[key] ?? key,
  }),
}));
vi.mock("./ClientDashboard", () => ({ AccountShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/ui-kit", () => ({
  Spinner: ({ label }: { label?: string }) => <p>{label}</p>,
  EmptyState: ({ title, action }: { title: string; action?: ReactNode }) => <div><p>{title}</p>{action}</div>,
  StatusPill: ({ status }: { status: string }) => <span>{status}</span>,
}));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("@/components/ProductVisual", () => ({ ProductVisual: ({ src }: { src?: string }) => (src ? <img src={src} alt="" /> : null) }));

const products = [
  { code: "A-1", stockCode: "A-1", nsn: null, imageKey: "/images/products/a.jpg", category: "mecanique", nameFr: "Filtre à huile" },
];

const offerDossier = {
  id: "d1", reference: "DOS-2026-ABC123", status: "offer_published", currency: "EUR",
  locale: "fr", customerMessage: "Merci de chiffrer ces pièces.", internalNote: "marge interne 42%",
  createdAt: "2026-02-04T10:00:00Z",
  lines: [{ id: "l1", productCode: "A-1", productName: "Filtre à huile", quantity: 2, fulfillmentPath: "stock" }],
  offers: [
    {
      id: "offer-2", revision: 2, number: "OFF-2026-ABC123-R2", status: "published", currency: "EUR",
      subtotal: "20.00", shippingAmount: "3.00", taxAmount: "2.00", total: "25.00", validUntil: "2099-12-31",
      customerMessage: "Offre révisée.", hasPdf: true, sentAt: "2026-02-05T10:00:00Z",
      lines: [{ productCode: "A-1", productName: "Filtre à huile", quantity: 2, unitPrice: "10.00", lineTotal: "20.00", fulfillmentPath: "stock", targetDate: "2026-03-01" }],
    },
    {
      id: "offer-1", revision: 1, number: "OFF-2026-ABC123-R1", status: "superseded", currency: "EUR",
      subtotal: "22.00", total: "22.00", validUntil: "2026-02-20", hasPdf: true, sentAt: "2026-02-04T11:00:00Z",
      lines: [{ productCode: "A-1", productName: "Filtre à huile", quantity: 2, unitPrice: "11.00", lineTotal: "22.00", fulfillmentPath: "stock" }],
    },
  ],
  order: null,
};

const orderDossier = {
  ...offerDossier,
  status: "ordered",
  offers: [
    {
      ...offerDossier.offers[1],
      id: "offer-accepted", revision: 2, number: "OFF-2026-ABC123-R2", status: "accepted",
      acceptedAt: "2026-02-06T09:00:00Z", validUntil: "2099-12-31",
    },
  ],
  order: {
    id: "o1", reference: "CMD-2026-000777", status: "in_progress", currency: "EUR", total: "25.00",
    createdAt: "2026-02-06T09:00:00Z",
    lines: [{
      id: "ol1", productCode: "A-1", productName: "Filtre à huile", quantity: 4, unitPrice: "10.00",
      fulfillmentPath: "production", status: "qc", shippedQuantity: 0, deliveredQuantity: 0,
      targetDate: "2026-12-20", actualDate: null,
    }],
    shipments: [{
      id: "sh1", carrier: "DHL", trackingNumber: "TRK-123", shippedAt: "2026-12-10T08:00:00Z",
      deliveredAt: null, status: "in_transit", proofReference: "/app-storage/orders/o1/proof.jpg",
      createdAt: "2026-12-10T08:00:00Z",
      lines: [{ orderLineId: "ol1", productCode: "A-1", productName: "Filtre à huile", quantity: 2 }],
    }],
    events: [
      { id: "e1", lineId: "ol1", type: "line_status", status: "qc", createdAt: "2026-12-05T12:00:00Z" },
      { id: "e2", lineId: "ol1", type: "date_change", status: null, createdAt: "2026-12-01T12:00:00Z" },
      { id: "e3", lineId: null, type: "shipment", status: "in_transit", createdAt: "2026-12-10T08:00:00Z" },
    ],
    dateChanges: [{
      id: "ch1", lineId: "ol1", previousDate: "2026-12-01", newDate: "2026-12-20",
      customerMessage: "Délai fournisseur ajusté.", reasonInternal: "retard sous-traitant interne",
      createdAt: "2026-12-01T12:00:00Z",
    }],
    proformas: [{
      id: "pf1", number: "PF-2026-000777", currency: "EUR", subtotal: "20.00", total: "25.00",
      validUntil: "2026-12-31", issuedAt: "2026-12-02T10:00:00Z", hasPdf: true,
    }],
  },
};

beforeEach(() => {
  model.locale = "fr";
  model.dossierId = "d1";
  model.dossiers = [offerDossier];
  model.products = products;
  model.loading = false;
  model.error = false;
});

it.each(LOCALES)("shows successive offers, validity and decision actions in %s", (locale) => {
  model.locale = locale;
  const html = renderToStaticMarkup(<ClientDossierDetail />);
  const d = DICTIONARIES[locale];
  expect(html).toContain("DOS-2026-ABC123");
  expect(html).toContain("OFF-2026-ABC123-R2");
  expect(html).toContain("OFF-2026-ABC123-R1");
  expect(html).toContain("2099-12-31");
  expect(html).toContain("25.00 EUR");
  expect(html).toContain("20.00 EUR");
  expect(html).toContain("Offre révisée.");
  expect(html).toContain(d["cf.accept"]);
  expect(html).toContain(d["cf.requestRevision"]);
  expect(html).toContain(d["cf.decline"]);
  expect(html).toContain('href="/hesabim/dossiers"');
  expect(html).toContain('src="/images/products/a.jpg"');
  expect(html).not.toMatch(/undefined/);
  // Les notes internes et coûts ne sortent jamais vers le client.
  expect(html).not.toContain("marge interne");
});

it("shows outstanding units after partial delivery and hides them on cancellation", () => {
  const value = {...orderDossier,order:{...orderDossier.order,status:"partially_delivered",
    lines:[{...orderDossier.order.lines[0],shippedQuantity:4,deliveredQuantity:2}]}};
  model.dossiers=[value];
  const html=renderToStaticMarkup(<ClientDossierDetail/>);
  expect(html).toContain("partially_delivered");
  expect(html).toContain('Reste à recevoir</dt><dd class="font-mono">2</dd>');
  model.dossiers=[{...value,order:{...value.order,status:"cancelled"}}];
  expect(renderToStaticMarkup(<ClientDossierDetail/>)).not.toContain("Reste à recevoir");
});

it("renders execution progress, date history, shipment and proforma for an accepted order", () => {
  model.dossiers = [orderDossier];
  const html = renderToStaticMarkup(<ClientDossierDetail />);
  expect(html).toContain("Commande en cours d’exécution");
  expect(html).toContain("CMD-2026-000777");
  expect(html).toContain(DICTIONARIES.fr["cf.lineQc"]);
  expect(html).toContain("2026-12-01 → 2026-12-20");
  expect(html).toContain("Délai fournisseur ajusté.");
  expect(html).toContain("DHL");
  expect(html).toContain("TRK-123");
  expect(html).toContain('href="/app-storage/orders/o1/proof.jpg"');
  expect(html).toContain("PF-2026-000777");
  expect(html).toContain(DICTIONARIES.fr["cf.downloadPdf"]);
  expect(html).toContain("× 2");
  expect(html).not.toContain("retard sous-traitant interne");
  expect(html).not.toContain(DICTIONARIES.fr["cf.accept"]);
});

it("disables offer acceptance when every line has been declined", () => {
  const declined = {
    ...offerDossier,
    offers: [{
      ...offerDossier.offers[0],
      lines: offerDossier.offers[0].lines.map((line) => ({ ...line, decision: "declined" })),
    }, offerDossier.offers[1]],
  };
  model.dossiers = [declined];
  const html = renderToStaticMarkup(<ClientDossierDetail />);
  expect(html).toContain(DICTIONARIES.fr["cf.offerDeclined"]);
  const acceptButton = html.match(/<button[^>]*>[^<]*Accepter l’offre<\/button>/)?.[0];
  expect(acceptButton).toBeDefined();
  expect(acceptButton).toContain('disabled=""');
  expect(html).not.toContain("Une seule commande est créée");
});

it("keeps acceptance available when at least one line is retained", () => {
  const partial = {
    ...offerDossier,
    offers: [{
      ...offerDossier.offers[0],
      subtotal: "30.00", shippingAmount: "10.00", taxAmount: "6.00", total: "46.00",
      lines: [
        { ...offerDossier.offers[0].lines[0], decision: "pending" },
        { productCode: "B-2", productName: "Joint", quantity: 1, unitPrice: "10.00", lineTotal: "10.00", fulfillmentPath: "stock", decision: "declined" },
      ],
    }, offerDossier.offers[1]],
  };
  model.dossiers = [partial];
  model.products = [...products, { code: "B-2", stockCode: "B-2", nsn: null, imageKey: null, category: null, nameFr: "Joint" }];
  const html = renderToStaticMarkup(<ClientDossierDetail />);
  expect(html).toContain(DICTIONARIES.fr["cf.offerDeclined"]);
  expect(html).toContain("30.00 EUR");
  const acceptButton = html.match(/<button[^>]*>[^<]*Accepter l’offre<\/button>/)?.[0];
  expect(acceptButton).toBeDefined();
  expect(acceptButton).not.toContain('disabled=""');
});

it("shows a clear not-found state and a retryable error state", () => {
  model.dossiers = [];
  const missing = renderToStaticMarkup(<ClientDossierDetail />);
  expect(missing).toContain("Dossier introuvable.");
  expect(missing).toContain("Retour aux dossiers");

  model.error = true;
  const failed = renderToStaticMarkup(<ClientDossierDetail />);
  expect(failed).toContain(DICTIONARIES.fr["adm.error"]);
  expect(failed).toContain(DICTIONARIES.fr["adm.retry"]);
});
