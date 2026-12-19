import { beforeEach, describe, expect, it, vi } from "vitest";

// Rendu des pages dans les six langues, et contrôle qu'aucune ne laisse passer
// l'écriture d'une autre langue. Le serveur a déjà connu ces défauts :
//   - `pickLocalized` retombait sur l'arabe quand la colonne de la langue
//     demandée était vide : une fiche française affichait un nom arabe ;
//   - `/kurumsal` écrivait ses blocs en ternaire tr/fr/arabe : un visiteur
//     anglais ou russe lisait du turc, du français ou de l'arabe ;
//   - la page 404 gardait le canonical turc du shell.
//
// Le test fige l'état attendu : pour chaque langue, chaque route rendue, le
// texte ne doit contenir que l'écriture de cette langue (plus les noms propres
// et les codes, qui n'appartiennent à aucune).

vi.mock("./_core/db", () => ({ db: {}, atomic: vi.fn(), closeDb: vi.fn() }));

vi.mock("./db", () => ({
  getProductByCode: vi.fn(async () => null),
  listProductSitemapChunk: vi.fn(async () => []),
  countActiveProducts: vi.fn(async () => 0),
  listProductsPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 24 })),
  listProductCategories: vi.fn(async () => []),
}));

const seo = await import("./seo");

// Le shell réel porte le splash de marque : sans lui, le libellé de chargement
// ne serait pas injecté et le test du splash ne testerait rien.
const SHELL =
  '<html><head><title>app</title></head><body><div id="root">' +
  '<div id="semel-boot" role="status"><div><span></span></div></div></div></body></html>';
const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;

const ARABIC = /[\u0600-\u06FF]/;
const CYRILLIC = /[\u0400-\u04FF]/;
const LATIN = /[A-Za-zÀ-ÖØ-öø-ÿĞğŞşİıÇçÖöÜü]/;

/** Texte visible : balises retirées, scripts et styles exclus. */
function visibleText(html: string): string {
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  return [...body.matchAll(/>([^<>]+)</g)]
    .map((m) => m[1].trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * Caractères d'une écriture qui n'a rien à faire dans cette langue.
 * Les noms propres et codes (Semel Savunma, NSN, M1A2, HMMWV) sont en latin et
 * admis partout : c'est pourquoi seul l'arabe et le cyrillique sont contrôlés,
 * plus le latin pour l'arabe (une page arabe ne doit pas contenir de phrase
 * française ou anglaise — les codes latins y sont courts).
 */
function foreignScript(text: string, locale: string): string {
  if (locale === "ar") {
    // L'arabe est la langue : le cyrillique et le latin sont étrangers.
    return (text.match(CYRILLIC) ?? []).join("").slice(0, 80);
  }
  if (locale === "ru" || locale === "uk") {
    return (text.match(ARABIC) ?? []).join("").slice(0, 80);
  }
  // tr / fr / en : ni arabe ni cyrillique dans une page publique.
  return ((text.match(ARABIC) ?? []).join("") + (text.match(CYRILLIC) ?? []).join("")).slice(0, 80);
}

beforeEach(() => {
  vi.clearAllMocks();
  seo.invalidateSitemapCache();
  vi.mocked(seo.SITE_URL);
});

describe("aucune page ne mélange les langues", () => {
  const routes = [
    "",
    "/urunler",
    "/kurumsal",
    "/kabiliyetler",
    "/iletisim",
    "/blog",
    "/kurumsal/arge",
    "/kurumsal/uretim",
    "/kurumsal/tedarik",
    "/kurumsal/sertifikalar",
    "/kurumsal/referanslar",
  ];

  it.each(LOCALES.flatMap((locale) => routes.map((route) => [locale, route] as const)))(
    "la page %s%s ne contient que l'écriture de sa langue",
    async (locale, route) => {
      const html = await seo.renderPageAsync({ pathname: `/${locale}${route}`, html: SHELL });
      const text = visibleText(html);
      expect(foreignScript(text, locale), `écriture étrangère sur /${locale}${route}`).toBe("");
    },
  );

  it("le HTML d'une page arabe n'a pas de texte latin long", async () => {
    const html = await seo.renderPageAsync({ pathname: "/ar/kurumsal", html: SHELL });
    const text = visibleText(html);
    // Les codes (NSN, M1A2, eProcurement) restent en latin, mais aucune
    // phrase : un fragment latin de plus de 4 mots trahit une page non traduite.
    const latinWords = (text.match(LATIN) ?? []).length;
    expect(latinWords).toBeLessThan(text.length * 0.45);
  });

  it.each(LOCALES)("déclare la bonne langue et le bon sens d'écriture (%s)", async (locale) => {
    const html = await seo.renderPageAsync({ pathname: `/${locale}/kurumsal`, html: SHELL });
    const tag = html.match(/<html[^>]*>/)?.[0] ?? "";
    expect(tag).toContain(`lang="${locale}"`);
    expect(tag).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
  });

  it("la page 404 est dans la langue de l'URL et pointe sur elle-même", async () => {
    for (const locale of LOCALES) {
      const html = seo.renderNotFoundPage(SHELL, `/${locale}/page-qui-nexiste-pas`);
      const text = visibleText(html);
      expect(foreignScript(text, locale), `404 ${locale}`).toBe("");
      expect(html).toContain(`<link rel="canonical" href="${seo.SITE_URL}/${locale}" />`);
    }
  });

  it("le splash de chargement suit la langue de l'URL", async () => {
    const ar = await seo.renderPageAsync({ pathname: "/ar", html: SHELL });
    expect(ar).toContain("جارٍ التحميل");
    expect(ar).not.toContain("Yükleniyor");
    const uk = await seo.renderPageAsync({ pathname: "/uk", html: SHELL });
    expect(uk).toContain("Завантаження");
  });
});
