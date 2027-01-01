import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import AdminProducts, { AdminProductThumb, seoIssueCopy } from "./AdminProducts";
import AdminPrices from "./AdminPrices";
import { DICTIONARIES } from "@/i18n/dictionary";

const mock = vi.hoisted(() => {
  const productsFixture = {
    items: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        code: "STK-1",
        nsn: "2530-01-412-7788",
        partNumber: "P-1",
        stockCode: "STK-1",
        category: "mecanique",
        platform: "M113",
        nameTr: "Filtre",
        nameFr: "Filtre à huile",
        nameEn: "Oil filter",
        nameAr: "فلتر زيت",
        nameRu: "Масляный фильтр",
        nameUk: null,
        specFr: "Filtre à huile 24 V.",
        specTr: null,
        specEn: null,
        specAr: null,
        specRu: null,
        specUk: null,
        imageKey: "/images/products/kkairis-nsn-2530-01-412-7788.jpg",
        previewImageKey: "/images/products/kkairis-nsn-2530-01-412-7788.jpg",
        minOrderQty: 1,
        sortOrder: 0,
        active: true,
      },
    ],
    total: 1,
    page: 1,
    pageSize: 25,
  };
  const emptyMutation = () => ({
    isPending: false,
    mutate: vi.fn(),
    mutateAsync: vi.fn(async () => ({ id: "11111111-1111-4111-8111-111111111111" })),
  });
  return { adminPagedCalls: [] as unknown[], productsFixture, emptyMutation };
});

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES: dicts } = await import("@/i18n/dictionary");
  const translate = (key: string) => (dicts.fr as Record<string, string>)[key] ?? key;
  return {
    useI18n: () => ({ locale: "fr", t: translate }),
    pickLocalized: (row: Record<string, unknown>, base: string) => row[`${base}Fr`] ?? "",
  };
});

vi.mock("wouter", () => ({
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));

vi.mock("./AdminDashboard", () => ({
  AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

// Rôle de l'utilisateur courant : administrateur dans ce fichier (accès au
// tarif depuis la fiche). Les tests sans droits simulent `user: null`.
vi.mock("@/_core/useAuth", () => ({
  useAuth: () => ({ user: { id: "admin-1", email: "admin@example.test", name: null, locale: "fr", role: "admin" } }),
}));

vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("./CatalogueStudio", () => ({ StudioButtons: () => null }));
vi.mock("@/components/GalleryFiles", () => ({
  GalleryFiles: () => null,
  useGalleryUpload: () => async () => undefined,
}));
vi.mock("@/components/MediaPicker", () => ({ MediaPicker: () => null }));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    products: {
      adminPaged: {
        useQuery: (input: unknown) => {
          mock.adminPagedCalls.push(input);
          return { data: mock.productsFixture, isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() };
        },
      },
      translationStats: {
        useQuery: () => ({
          data: {
            total: 1, tr: 1, fr: 1, en: 1, ar: 1, ru: 1, uk: 0,
            descriptions: { tr: 0, fr: 1, en: 0, ar: 0, ru: 0, uk: 0 },
          },
          isLoading: false, isError: false, refetch: vi.fn(),
        }),
      },
      categories: {
        useQuery: () => ({
          data: [{ slug: "m-1117-serisi", nameTr: "M-1117 Serisi", nameFr: "Série M-1117" }],
        }),
      },
      imageAudit: {
        useQuery: () => ({ data: undefined, isLoading: false, isError: false }),
      },
      seoAudit: {
        useQuery: () => ({ data: undefined, isLoading: false, isError: false }),
      },
      create: { useMutation: mock.emptyMutation },
      update: { useMutation: mock.emptyMutation },
      exportSeoAudit: { useMutation: mock.emptyMutation },
    },
    commercialPrices: {
      candidates: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
      list: {
        useQuery: () => ({
          data: [],
          isLoading: false,
          isError: false,
          pending: false,
        }),
      },
      create: { useMutation: mock.emptyMutation },
      update: { useMutation: mock.emptyMutation },
      exportXlsx: { useMutation: mock.emptyMutation },
    },
    // Le sélecteur de l'éditeur de tarif cherche dans le catalogue (#160).
    priceSearch: {
      search: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
    },
    // L'éditeur de tarif partagé (`PriceEditor`) passe par `useUtils` pour
    // invalider la liste après un enregistrement.
    useUtils: () => ({ commercialPrices: { list: { invalidate: vi.fn() } } }),
  },
}));

describe("admin catalogue tools", () => {
  test("shows a thumbnail before the code and collapsible advanced filters", () => {
    const html = renderToStaticMarkup(<AdminProducts />);
    expect(html).toContain('src="/images/products/kkairis-nsn-2530-01-412-7788.jpg"');
    expect(html).toContain("Filtres");
    expect(html).toContain('aria-controls="catalogue-advanced-filters"');
    // Les filtres avancés restent repliés par défaut.
    expect(html).not.toContain('id="catalogue-advanced-filters"');
    expect(html).toContain("Audit des images");
    expect(html).toContain("Audit SEO");
    // Chaque langue ouvre directement l'onglet de la fiche.
    expect(html).toContain('aria-label="Modifier la référence STK-1 · UK"');
    expect(html).toContain("UK — Nom : Traduction manquante");
  });

  test("falls back to the family visual before showing an empty thumbnail", () => {
    const html = renderToStaticMarkup(<AdminProductThumb src={null} category="mecanique" />);
    expect(html).toContain('src="/images/products/categorie-mecanique.jpg"');
    const empty = renderToStaticMarkup(<AdminProductThumb src={null} category="inconnue" />);
    expect(empty).not.toContain("<img");
  });

  test("SEO issue labels use the interface language", () => {
    const t = (key: string) => (DICTIONARIES.fr as Record<string, string>)[key] ?? key;
    expect(seoIssueCopy("nameUk", t)).toBe("Désignation UK");
    expect(seoIssueCopy("description", t)).toBe("Description");
    expect(seoIssueCopy("photo", t)).toBe("Photo");
    expect(seoIssueCopy("referenceName", t)).toBe("Nom réduit à une référence");
  });

  test("price page offers the internal XLSX export with its warning", () => {
    const html = renderToStaticMarkup(<AdminPrices />);
    expect(html).toContain("Exporter la liste interne (XLSX)");
    expect(html).toContain("Document interne : contient les prix privés.");
  });
});
