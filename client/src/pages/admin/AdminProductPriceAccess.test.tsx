import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import AdminProducts from "./AdminProducts";
import { PriceEditor } from "@/components/PriceEditor";

/**
 * Accès au tarif depuis le catalogue : l'entrée n'existe que pour un
 * administrateur (le rôle que le routeur `commercialPrices` accepte). Un
 * utilisateur sans droits — ou un visiteur — garde la liste sans accès.
 */
const mock = vi.hoisted(() => ({
  user: null as { id: string; email: string; name: string | null; locale: string; role: string } | null,
  priceQueries: [] as unknown[],
}));

vi.mock("@/_core/useAuth", () => ({
  useAuth: () => ({ user: mock.user }),
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES: dicts } = await import("@/i18n/dictionary");
  const translate = (key: string) => (dicts.fr as Record<string, string>)[key] ?? key;
  return {
    useI18n: () => ({ locale: "fr", t: translate, dir: "ltr", isRtl: false }),
    pickLocalized: (row: Record<string, unknown>, base: string) => row[`${base}Fr`] ?? "",
  };
});

vi.mock("wouter", () => ({ useSearchParams: () => [new URLSearchParams(), vi.fn()] }));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("./CatalogueStudio", () => ({ StudioButtons: () => null }));
vi.mock("@/components/GalleryFiles", () => ({ GalleryFiles: () => null, useGalleryUpload: () => async () => undefined }));
vi.mock("@/components/MediaPicker", () => ({ MediaPicker: () => null }));

const product = {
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
};

function emptyMutation() { return { isPending: false, mutate: vi.fn(), mutateAsync: vi.fn(async () => ({ id: product.id })) }; }

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ commercialPrices: { list: { invalidate: vi.fn() } } }),
    products: {
      adminPaged: { useQuery: () => ({ data: { items: [product], total: 1, page: 1, pageSize: 25 }, isLoading: false, isError: false, isSuccess: true, refetch: vi.fn() }) },
      translationStats: { useQuery: () => ({ data: { total: 1, tr: 1, fr: 1, en: 1, ar: 1, ru: 1, uk: 0, descriptions: { tr: 0, fr: 1, en: 0, ar: 0, ru: 0, uk: 0 } }, isLoading: false, isError: false, refetch: vi.fn() }) },
      categories: { useQuery: () => ({ data: [{ slug: "m-1117-serisi", nameTr: "M-1117 Serisi", nameFr: "Série M-1117" }] }) },
      imageAudit: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) },
      seoAudit: { useQuery: () => ({ data: undefined, isLoading: false, isError: false }) },
      create: { useMutation: emptyMutation },
      update: { useMutation: emptyMutation },
      exportSeoAudit: { useMutation: emptyMutation },
    },
    commercialPrices: {
      candidates: { useQuery: (input: unknown) => { mock.priceQueries.push(input); return { data: [], isLoading: false, isError: false }; } },
      list: { useQuery: (input: unknown) => { mock.priceQueries.push(input); return { data: [], isLoading: false, isError: false, pending: false }; } },
      create: { useMutation: emptyMutation },
      update: { useMutation: emptyMutation },
      exportXlsx: { useMutation: emptyMutation },
    },
    priceSearch: {
      search: { useQuery: (input: unknown) => { mock.priceQueries.push(input); return { data: [], isLoading: false, isError: false }; } },
    },
  },
}));

describe("tarif depuis le catalogue — accès par rôle", () => {
  test("un administrateur voit l'entrée « Ajouter un tarif » sur chaque fiche", () => {
    mock.user = { id: "admin-1", email: "admin@example.test", name: null, locale: "fr", role: "admin" };
    const html = renderToStaticMarkup(<AdminProducts />);
    expect(html).toContain('aria-label="Ajouter un tarif STK-1"');
    expect(html).toContain("Ajouter un tarif");
    // Aucune requête de tarif n'est déclenchée par la simple liste.
    expect(mock.priceQueries).toEqual([]);
  });

  test("sans droits — utilisateur non administrateur ou visiteur — l'entrée est absente", () => {
    for (const user of [null, { id: "client-1", email: "client@example.test", name: null, locale: "fr", role: "user" }]) {
      mock.user = user;
      const html = renderToStaticMarkup(<AdminProducts />);
      expect(html).not.toContain("Ajouter un tarif");
      expect(html).not.toContain("adm.priceAdd");
    }
  });

  test("l'éditeur partagé affiche la fiche imposée et laisse le prix privé par défaut", () => {
    const html = renderToStaticMarkup(
      <PriceEditor lockedProduct={{ id: product.id, code: product.code, nsn: product.nsn, partNumber: product.partNumber, name: product.nameFr, imageKey: product.imageKey, category: product.category, active: true }} />,
    );
    expect(html).toContain("Tarif pour ce produit");
    expect(html).toContain("STK-1 · 2530-01-412-7788 · P-1 · Filtre à huile");
    expect(html).toContain("Privé par défaut");
    // Case « Visible publiquement » décochée : le prix reste interne.
    expect(html).toMatch(/type="checkbox"[^>]*checked|<input[^>]*type="checkbox"[^>]*\/>/);
    expect(html).not.toMatch(/type="checkbox"[^>]*checked/);
  });
});
