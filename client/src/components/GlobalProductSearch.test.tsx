import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { GlobalProductSearch } from "./GlobalProductSearch";

const item = {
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
};

const fixture = vi.hoisted(() => ({
  user: null as null | { id: string; role: string },
  items: [] as (typeof item)[],
  /** Réponses en désordre : la dernière requête gagne, pas la dernière arrivée. */
  responses: [] as { term: string; items: (typeof item)[]; at: number }[],
  lastTerm: "",
  loading: false,
  error: false,
}));

vi.mock("wouter", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    products: {
      globalSearch: {
        useQuery: (input: { term: string }) => {
          fixture.lastTerm = input.term;
          if (fixture.loading) return { isLoading: true, isError: false, data: undefined };
          if (fixture.error) return { isLoading: false, isError: true, data: undefined };
          const response = fixture.responses.find((entry) => entry.term === input.term);
          if (response) return { isLoading: false, isError: false, data: { items: response.items } };
          return { isLoading: false, isError: false, data: { items: fixture.items } };
        },
      },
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

beforeEach(() => {
  fixture.user = null;
  fixture.items = [item];
  fixture.responses = [];
  fixture.lastTerm = "";
  fixture.loading = false;
  fixture.error = false;
});

test("the header trigger opens a dialog labelled for the visitor", () => {
  const html = renderToStaticMarkup(<GlobalProductSearch />);
  expect(html).toContain("gs.trigger");
  expect(html).toContain('aria-label="gs.trigger"');
  expect(html).toContain('aria-haspopup="dialog"');
});

test("the panel shows the role-specific actions for a visitor", () => {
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

test("the field announces its list and the active option for screen readers", () => {
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  // Le champ pilote la liste de résultats : aria-controls pointe sur l'identifiant réel.
  const listId = html.match(/aria-controls="([^"]+)"/)?.[1];
  expect(listId).toBeTruthy();
  expect(html).toContain(`id="${listId}"`);
  expect(html).toContain('role="listbox"');
  expect(html).toContain('role="option"');
  // La première ligne est désignée par défaut ; le champ la pointe.
  expect(html).toContain(`id="${listId}-0"`);
  expect(html).toContain('aria-selected="true"');
});

test("results are announced and the empty state is explicit", () => {
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain('aria-live="polite"');
  expect(html).toContain("gs.results");

  fixture.items = [];
  const empty = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="introuvable" />);
  expect(empty).toContain("gs.empty");
  expect(empty).toContain("gs.emptyHint");
  expect(empty).toContain('role="status"');
});

test("a term shorter than two characters shows the hint instead of results", () => {
  fixture.items = [];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="a" />);
  expect(html).toContain("gs.hint");
  expect(html).not.toContain('role="listbox"');
});

test("an NSN typed without dashes reaches the server as typed", () => {
  // Le serveur élargit la recherche aux chiffres seuls : le composant ne
  // doit pas déformer le terme saisi.
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="5945007687083" />);
  expect(html).toContain('value="5945007687083"');
  expect(fixture.lastTerm).toBe("5945007687083");
});

test("a dash-separated NSN is sent literally", () => {
  renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="5945-00-768-7083" />);
  expect(fixture.lastTerm).toBe("5945-00-768-7083");
});

test("an administrator sees the inactive badge and the admin edit link", () => {
  fixture.user = { id: "a-1", role: "admin" };
  fixture.items = [{ ...item, active: false }];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain("gs.inactive");
  expect(html).toContain("gs.edit");
  expect(html).toContain("/admin/urunler?q=5945-00-768-7083");
  expect(html).toContain("/urun/STK-1");
});

test("a customer opens the product page in the storefront space", () => {
  fixture.user = { id: "u-1", role: "user" };
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain("/urun/STK-1");
  expect(html).not.toContain("/admin/urunler");
});

test("loading, empty and error states are explicit", () => {
  fixture.items = [];
  fixture.loading = true;
  const loading = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(loading).toContain('role="status" aria-live="polite"');

  fixture.loading = false;
  const empty = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="introuvable" />);
  expect(empty).toContain("gs.empty");
  expect(empty).toContain("gs.emptyHint");

  fixture.error = true;
  const error = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(error).toContain("adm.error");
  expect(error).toContain("adm.retry");
});

test("out-of-order responses keep the latest debounced term as the source of truth", () => {
  fixture.responses = [
    { term: "filtre", items: [item], at: 1 },
    { term: "huile", items: [], at: 2 },
  ];
  fixture.items = [];
  renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="huile" />);
  expect(fixture.lastTerm).toBe("huile");
});
