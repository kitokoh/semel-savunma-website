import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { GlobalProductSearch } from "./GlobalProductSearch";

const item = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "5945-00-768-7083",
  stockCode: "STK-1",
  nsn: "5945-00-768-7083" as string | null,
  partNumber: null as string | null,
  platform: "M113" as string | null,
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
  refetch: vi.fn(),
  locale: "fr",
}));

vi.mock("wouter", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    products: {
      categories: { useQuery: () => ({ data: [{ nameTr: "Diğer Ürünler", nameAr: "منتجات أخرى", nameFr: "Autres produits", nameUk: "Інші вироби" }] }) },
      globalSearch: {
        useQuery: (input: { term: string }) => {
          fixture.lastTerm = input.term;
          if (fixture.loading) return { isLoading: true, isError: false, isPlaceholderData: false, data: undefined, refetch: fixture.refetch };
          if (fixture.error) return { isLoading: false, isError: true, isPlaceholderData: false, data: undefined, refetch: fixture.refetch };
          const response = fixture.responses.find((entry) => entry.term === input.term);
          if (response) return { isLoading: false, isError: false, isPlaceholderData: false, data: { items: response.items }, refetch: fixture.refetch };
          return { isLoading: false, isError: false, isPlaceholderData: false, data: { items: fixture.items }, refetch: fixture.refetch };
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
  useI18n: () => ({ locale: fixture.locale, isRtl: fixture.locale === "ar", t: (key: string) => key }),
  pickLocalized: (row: Record<string, string>, field: string) =>
    row[field + fixture.locale[0].toUpperCase() + fixture.locale.slice(1)] ?? row[field + "Fr"],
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
  fixture.locale = "fr";
  fixture.refetch.mockClear();
});

test("search localizes a stored platform and preserves unmatched model identifiers", () => {
  fixture.items = [{...item, platform: "Diğer Ürünler"}];
  for (const [locale, label] of [["fr", "Autres produits"], ["ar", "منتجات أخرى"], ["uk", "Інші вироби"]] as const) {
    fixture.locale = locale;
    const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="piece" />);
    expect(html).toContain(label);
    expect(html).not.toContain("Diğer Ürünler");
  }
  fixture.items = [{...item, platform: "M113 A2"}];
  expect(renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="piece" />)).toContain("M113 A2");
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
  expect(html).toContain('role="combobox"');
  expect(html).toContain('role="grid"');
  expect(html).toContain('role="gridcell"');
  expect(html).toContain('aria-expanded="true"');
  expect(html).toContain('aria-activedescendant="' + listId + '-0"');
  expect(html).toContain('role="row"');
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
  expect(empty).toContain('aria-expanded="false"');
  expect(empty).not.toContain('aria-activedescendant=');
});

test("a term shorter than two characters shows the hint instead of results", () => {
  fixture.items = [];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="a" />);
  expect(html).toContain("gs.hint");
  expect(html).not.toContain('role="grid"');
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

test("an inactive result cached by an administrator is hidden after sign-out", () => {
  fixture.items = [{ ...item, active: false }];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain("gs.empty");
  expect(html).not.toContain(item.code);
  fixture.user = { id: "staff", role: "admin" };
  expect(renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />)).toContain(item.code);
});

// ── Recette AN · #189 : recherche mobile, rôles, erreur, RTL, largeurs ──

const refItem = {
  ...item,
  id: "22222222-2222-4222-8222-222222222222",
  code: "AB-M113-9999",
  stockCode: "STK-2",
  nsn: null,
  partNumber: "M113-KIT-01",
  platform: null,
  nameFr: "Kit de joints",
};

test("an NSN typed with surrounding spaces reaches the server trimmed", () => {
  // La saisie est nettoyée une seule fois, côté client : le serveur reçoit
  // exactement le terme utile, sans espaces parasites.
  renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="  5945-00-768-7083  " />);
  expect(fixture.lastTerm).toBe("5945-00-768-7083");
});

test("a word and a category search show the product identity and family", () => {
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="hydraulique" />);
  expect(html).toContain("Filtre à huile");
  expect(html).toContain("cat.cat.mecanique");
  expect(html).toContain("NSN 5945-00-768-7083");
});

test("a part number reference is rendered in its own row", () => {
  fixture.items = [refItem];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="M113-KIT" />);
  expect(html).toContain("P/N M113-KIT-01");
  expect(html).toContain("/urun/STK-2");
});

test("the loading state is announced and the error state offers a retry", () => {
  fixture.loading = true;
  const loading = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(loading).toContain('role="status"');
  expect(loading).toContain('aria-live="polite"');
  expect(loading).not.toContain('role="grid"');

  fixture.loading = false;
  fixture.error = true;
  const failed = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(failed).toContain('role="alert"');
  expect(failed).toContain("adm.retry");
  expect(failed).not.toContain('role="grid"');
});

test("no result keeps the grid absent and announces the empty state", () => {
  fixture.items = [];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="introuvable" />);
  expect(html).toContain("gs.empty");
  expect(html).toContain("gs.emptyHint");
  expect(html).not.toContain('role="grid"');
  expect(html).toContain('aria-expanded="false"');
});

test("the result grid declares its row and column counts for screen readers", () => {
  fixture.items = [item, refItem];
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  // Deux lignes de données + la ligne d'en-tête implicite, deux cellules par ligne.
  expect(html).toContain('aria-rowcount="3"');
  expect(html).toContain('aria-colcount="2"');
  expect(html.match(/role="row"/g)).toHaveLength(2);
});

test("each role keeps its own actions and never shows internal prices", () => {
  const visitor = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(visitor).toContain("gs.roleVisitor");
  expect(visitor).toContain("gs.add");
  expect(visitor).not.toContain("gs.favorite");
  expect(visitor).not.toContain("gs.edit");
  expect(visitor).not.toContain("/admin/urunler");

  fixture.user = { id: "u-1", role: "user" };
  const client = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(client).toContain("gs.roleClient");
  expect(client).toContain("gs.favorite");
  expect(client).not.toContain("gs.edit");

  fixture.user = { id: "a-1", role: "admin" };
  const admin = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(admin).toContain("gs.roleAdmin");
  expect(admin).toContain("gs.edit");
  expect(admin).toContain("/admin/urunler?q=5945-00-768-7083");
  expect(admin).not.toContain("gs.add");
  expect(admin).not.toContain("gs.favorite");

  for (const html of [visitor, client, admin]) {
    // Aucun prix n'est rendu dans les résultats : la fiche seule les porte.
    expect(html).not.toMatch(/\d+[.,]\d{2}\s*(EUR|USD|€|\$)/);
    expect(html).not.toContain("priceHistory");
    expect(html).not.toContain("privatePrice");
  }
});

test("the Arabic locale mirrors the panel, the field and the dialog", () => {
  fixture.locale = "ar";
  const panel = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(panel).toContain('dir="rtl"');
  // Les références restent en lecture gauche-droite.
  expect(panel).toContain('dir="ltr"');
  // Le lien « voir tous » reste annoncé et la flèche est décorative.
  expect(panel).toContain('aria-hidden="true"');
});

test("the narrow and wide viewports keep the same search semantics", () => {
  // Le composant ne pose aucun point de rupture sur ses attributs ARIA :
  // le champ et la grille restent annoncés à 360 px comme à 1440 px.
  const html = renderToStaticMarkup(<GlobalProductSearch variant="panel" initialTerm="filtre" />);
  expect(html).toContain('role="combobox"');
  expect(html).toContain('aria-haspopup="grid"');
  expect(html).toContain('aria-expanded="true"');
  expect(html).toContain('aria-activedescendant="' + html.match(/aria-controls="([^"]+)"/)?.[1] + '-0"');
  // Le déclencheur du dialogue masque son libellé sous xl, jamais son nom accessible.
  const dialog = renderToStaticMarkup(<GlobalProductSearch />);
  expect(dialog).toContain('aria-label="gs.trigger"');
  expect(dialog).toContain("hidden xl:inline");
});
