import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { ProductQuickView } from "./ProductQuickView";

const fixture = vi.hoisted(() => ({
  product: { code: "TEST", stockCode: "STK", nameFr: "Exemple", category: "mecanique",
    platform: "Diğer Ürünler", imageKey: "/test.png" as string | null },
  media: [
    { folder: "produit-STK", url: "/clip.mp4", contentType: "video/mp4" },
    { folder: "produit-UNKNOWN", url: "/other.jpg", contentType: "image/jpeg" },
  ],
}));
vi.mock("@/_core/trpc", () => ({ trpc: {
  products: {
    detail: { useQuery: () => ({ isSuccess: true, data: { product: fixture.product } }) },
    categories: { useQuery: () => ({ data: [{ nameTr: "Diğer Ürünler", nameFr: "Autres produits" }] }) },
  },
  cms: { publicMedia: { useQuery: () => ({ data: fixture.media }) } },
} }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr", t: (key: string) => key }),
  pickLocalized: (row: Record<string,string>, field: string) => row[field+"Fr"] }));
vi.mock("@/components/ui-kit", () => ({ Spinner: () => null }));
const render = () => renderToStaticMarkup(<ProductQuickView code="TEST" onClose={() => {}} actions={<button>Ajouter</button>} />);

test("quick view separates the translated platform from the product family and keeps order actions in the portal", () => {
  const html = render();
  expect(html).toContain("Autres produits");
  expect(html).toContain("cat.cat.mecanique");
  expect(html).toContain("Ajouter");
  expect(html).toContain("detail.zoom");
  expect(html).toContain("MP4");
  expect(html).not.toMatch(/other\.jpg|href="\/urun|Diğer Ürünler/);
});

test("a video-only product plays inline without a dead zoom button", () => {
  fixture.product.imageKey = null;
  try {
    const html = render();
    expect(html).toContain("<video");
    expect(html).toContain("/clip.mp4");
    expect(html).not.toContain("detail.zoom");
  } finally { fixture.product.imageKey = "/test.png"; }
});
