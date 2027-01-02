import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Router } from "wouter";
import { LOCALES, type Locale } from "@/i18n/dictionary";
import AdminCommercialFlow, { draftPriceGaps, offerDraftToSave, offerPriceState, priceWarnings } from "./AdminCommercialFlow";

const state = vi.hoisted(() => ({
  locale: "fr" as Locale,
  detail: null as unknown,
}));

vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: { id: "admin-test" } }) }));
vi.mock("./CarrierPacking", () => ({ CarrierPacking: () => null }));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES: dictionaries } = await import("@/i18n/dictionary");
  return { useI18n: () => ({
    locale: state.locale,
    t: (key: keyof typeof dictionaries.fr) => dictionaries[state.locale][key],
    setLocale: vi.fn(),
  }) };
});
vi.mock("@/_core/trpc", () => {
  const inert = { isPending: false, mutate: vi.fn(), reset: vi.fn(), data: undefined };
  const mutation = () => ({ ...inert, useMutation: () => inert });
  return { trpc: {
    useUtils: () => ({ commercialFlow: { previewOffer: { fetch: vi.fn() } } }),
    commercialFlow: {
      signingDefaults: { useQuery: () => ({ data: {
        signature: true, stamp: false, request: false,
        defaults: { signature: true, stamp: false, request: false },
      } }) },
      list: { useQuery: () => ({ data: [] }) },
      get: { useQuery: () => ({ data: state.detail }) },
      afterSalesList: { useQuery: () => ({ data: [] }) },
      create: mutation(), saveOfferDraft: mutation(), validateOffer: mutation(), issueProforma: mutation(),
      publishOffer: mutation(), resendOffer: mutation(), updateLine: mutation(), allocateStock: mutation(),
      createShipmentWithLines: mutation(), markShipmentDelivered: mutation(), afterSalesCreate: mutation(),
      afterSalesUpdate: mutation(), changeTargetDate: mutation(), retryDocument: mutation(),
    },
  } };
});

const render = () => renderToStaticMarkup(<Router ssrPath="/admin/commercial-flow"><AdminCommercialFlow /></Router>);
const line = (productCode: string, unitPrice: string, quantity = 2) =>
  ({ productCode, productName: `Pièce ${productCode}`, quantity, unitPrice });

/** Dossier d'essai : une ligne tarifée, une ligne à zéro, frais et taxe à zéro. */
const dossier = {
  id: "11111111-1111-4111-8111-111111111111",
  reference: "DEV-TEST-0001",
  customerName: "Client de test",
  customerEmail: "client@example.invalid",
  customerCompany: null,
  customerAddress: null,
  locale: "fr",
  currency: "EUR",
  status: "draft",
  lines: [line("REF-A1", "10.00"), line("REF-B2", "")],
  offers: [{
    id: "22222222-2222-4222-8222-222222222222",
    number: "DEV-TEST-0001-R1",
    revision: 1,
    status: "draft",
    currency: "EUR",
    subtotal: "20.00",
    shippingAmount: "0",
    taxAmount: "0.00",
    total: "20.00",
    validUntil: null,
    validatedAt: null,
    lines: [line("REF-A1", "10.00"), line("REF-B2", "0")],
  }],
  order: null,
};

test("une modification active l'enregistrement, même si une ligne reste à chiffrer", () => {
  const lines = ["12,50", ""].map((value, i) => ({ ...line("P" + i, value), fulfillmentPath: "stock" as const }));
  const prices = offerPriceState(lines);
  expect(offerDraftToSave(lines, prices, false, false)).toBeNull();
  expect(offerDraftToSave(lines, prices, true, true)).toBeNull();
  const pending = offerDraftToSave(lines, prices, true, false)!;
  expect(pending.map(item => item.unitPrice)).toEqual(["12.50", "0"]);
  expect(offerPriceState(pending).complete).toBe(false);
  lines[1]!.unitPrice = "1.20";
  expect(offerDraftToSave(lines, offerPriceState(lines), true, false)?.[1]?.unitPrice).toBe("1.20");
  expect(offerDraftToSave(lines, offerPriceState(lines, "-1"), true, false)).toBeNull();
  lines[1]!.unitPrice = "12,567";
  expect(offerDraftToSave(lines, offerPriceState(lines), true, false)).toBeNull();
});

test("un brouillon enregistré sans tarif nomme la ligne fautive et bloque validation et envoi", () => {
  state.locale = "fr";
  state.detail = dossier;
  const html = render();
  const warning = priceWarnings.fr;
  expect(html).toContain(warning.title);
  expect(html).toContain("Après acceptation du devis");
  expect(html).not.toContain("Créer et envoyer la proforma");
  expect(html).toContain(warning.missing(1));
  expect(html).toContain(warning.row);
  expect(html).toContain('<bdi class="font-mono" dir="ltr">REF-B2</bdi>');
  // Le bouton de validation est présent mais inactif ; l'envoi n'est pas proposé.
  const validate = html.match(/<button[^>]*>([^<]*Valider[^<]*)<\/button>/)?.[0] ?? "";
  expect(validate).toContain('disabled=""');
  expect(html).not.toMatch(/<button[^>]*>[^<]*Publier[^<]*<\/button>/);
});

test("le sous-total ne compte que les lignes tarifées et le total reste provisoire", () => {
  const partial = offerPriceState([line("REF-A1", "10.00"), line("REF-B2", "")], "0", "0.00");
  expect(partial.subtotal).toBe("20.00");
  expect(partial.total).toBe("20.00");
  expect(partial.missing).toBe(1);
  expect(partial.zeroCharges).toBe(2);
  expect(partial.complete).toBe(false);

  const zero = offerPriceState([line("REF-A1", "10.00"), line("REF-B2", "0,00")], "5", "1.50");
  expect(zero.subtotal).toBe("20.00");
  expect(zero.total).toBe("26.50");
  expect(zero.missing).toBe(1);
  expect(zero.complete).toBe(false);

  const full = offerPriceState([line("REF-A1", "10.00"), line("REF-B2", "3,50")], "5", "1.50");
  expect(full.subtotal).toBe("27.00");
  expect(full.total).toBe("33.50");
  expect(full.complete).toBe(true);
  expect(full.missing).toBe(0);
});

test("un brouillon enregistré sans tarif garde la liste des lignes en défaut", () => {
  expect(draftPriceGaps(dossier.offers[0].lines).map((g) => g.productCode)).toEqual(["REF-B2"]);
});

test("les six langues nomment la ligne sans tarif et comptent celles qui restent", () => {
  for (const locale of LOCALES) {
    state.locale = locale;
    state.detail = dossier;
    const html = render();
    const warning = priceWarnings[locale];
    expect(html).toContain(warning.title);
    expect(html).toContain(warning.missing(1));
    expect(html).toContain(warning.row);
  }
});
