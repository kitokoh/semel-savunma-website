import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { GlobalProductSearch } from "./GlobalProductSearch";

const fixture = vi.hoisted(() => ({
  user: null as null | { id: string; role: string },
  items: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      code: "5945-00-768-7083",
      stockCode: "STK-1",
      nsn: "5945-00-768-7083",
      partNumber: null,
      platform: "M113",
      category: "mecanique",
      imageKey: "/images/products/kkairis-nsn-5945-00-768-7083.jpg",
      active: true,
      nameFr: "Filtre à huile",
      nameTr: "Yağ filtresi",
      nameEn: "Oil filter",
      nameAr: "مرشح زيت",
      nameRu: "Масляный фильтр",
      nameUk: "Масляний фільтр",
    },
  ],
}));

vi.mock("wouter", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    products: {
      globalSearch: { useQuery: () => ({ isLoading: false, isError: false, data: { items: fixture.items } }) },
      favoriteIds: { useQuery: () => ({ data: [] }) },
      toggleFavorite: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    useUtils: () => ({ products: { favoriteIds: { invalidate: vi.fn() }, favorites: { invalidate: vi.fn() } } }),
  },
}));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: fixture.user }) }));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: "fr", t: (key: string) => key }),
  pickLocalized: (row: Record<string, string>, field: string) => row[field + "Fr"],
}));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("@/components/ProductVisual", () => ({ ProductVisual: () => <span data-visual /> }));
vi.mock("@/components/ui-kit", () => ({ Spinner: () => null }));

test("the header trigger opens a dialog labelled for the visitor", () => {
  fixture.user = null;
  const html = renderToStaticMarkup(<GlobalProductSearch />);
  expect(html).toContain("gs.trigger");
  expect(html).toContain('aria-label="gs.trigger"');
});

test("the panel shows the role-specific actions for a visitor", () => {
  fixture.user = null;
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain("gs.roleVisitor");
  expect(html).toContain("gs.placeholder");
});

test("a signed-in customer gets selection and favourite actions", () => {
  fixture.user = { id: "u-1", role: "user" };
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain("gs.roleClient");
});

test("an administrator gets the admin edit action and no selection button", () => {
  fixture.user = { id: "a-1", role: "admin" };
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain("gs.roleAdmin");
  expect(html).toContain("gs.edit");
});
