// Recette #156 — référencement naturel des fiches produit.
//
// Produits FICTIFS uniquement (codes AE156-…), base mockée : aucun accès au
// catalogue réel, aucune écriture. Le rendu testé est celui du serveur
// (`renderProductPage` via `renderPageAsync`), c'est-à-dire le HTML que lisent
// Google, Bing et les moteurs de réponse sans exécuter React.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./_core/db", () => ({ db: {}, atomic: vi.fn(), closeDb: vi.fn() }));

vi.mock("./db", () => ({
  getProductByCode: vi.fn(async () => null),
  listProductSitemapChunk: vi.fn(async () => []),
  countActiveProducts: vi.fn(async () => 0),
  listProductsPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 24 })),
  listProductCategories: vi.fn(async () => []),
}));

// Lexique de plateformes fictif : même forme que la table `product_platforms`.
vi.mock("./catalogue-terminologie", () => ({
  loadCatalogueLexicon: vi.fn(async () => ({
    terms: new Map(),
    platforms: [
      {
        source: "Diğer Ürünler",
        nameTr: "Diğer Ürünler",
        nameFr: "Autres produits",
        nameEn: "Other Products",
        nameAr: "منتجات أخرى",
        nameRu: "Прочие изделия",
        nameUk: "Інші вироби",
      },
    ],
    types: [],
    loadedAt: new Date(),
  })),
  invalidateCatalogueLexicon: vi.fn(),
}));

const { getProductByCode, listProductsPaged, listProductCategories, listProductSitemapChunk } = await import("./db");
const seo = await import("./seo");

const HOST = "https://semelsavunma.com";
const SHELL = '<html><head><title>app</title></head><body><div id="root"></div></body></html>';
const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;

type Fixture = Record<string, unknown>;

/** Ligne de catalogue fictive, dans la forme de `products` + `publicPrice`. */
const product = (overrides: Fixture = {}) =>
  ({
    id: "00000000-0000-4000-8000-00000000ae56",
    code: "AE156-0001",
    nsn: "2530-01-999-0001",
    partNumber: "12713754",
    stockCode: "AE156-STK-1",
    barcode: null,
    category: "hydraulique",
    platform: "M113 A2 / A3",
    categorySlugs: [] as string[],
    material: null,
    nameFr: "Vérin hydraulique de commande",
    nameTr: "Hidrolik kumanda silindiri",
    nameEn: "Hydraulic control cylinder",
    nameAr: "أسطوانة تحكم هيدروليكية",
    nameRu: "Гидравлический цилиндр управления",
    nameUk: "Гідравлічний циліндр керування",
    specFr: "Alésage 40 mm · course 120 mm · 210 bar",
    specTr: null,
    specEn: "Bore 40 mm · stroke 120 mm · 210 bar",
    specAr: null,
    specRu: null,
    specUk: null,
    imageKey: "/images/products/ae156-verin.jpg",
    alternates: ["2530-01-999-0001", "12713754"] as string[],
    attributes: [{ label: "Tedarik Grubu (FSG)", value: "2530" }] as { label: string; value: string }[],
    active: true,
    minOrderQty: 1,
    sortOrder: 0,
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    publicPrice: null,
    ...overrides,
  }) as never;

const serve = (row: Fixture, pathname: string) => {
  vi.mocked(getProductByCode).mockResolvedValue(row as never);
  return seo.renderPageAsync({ pathname, html: SHELL });
};

const headOf = (html: string) => /<head>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? "";
const titleOf = (html: string) => /<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? "";
const canonicalOf = (html: string) =>
  [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
const alternatesOf = (html: string) =>
  [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g)].map((m) => [m[1], m[2]]);
const meta = (html: string, attr: "name" | "property", key: string) => {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...html.matchAll(new RegExp(`<meta ${attr}="${escaped}" content="([^"]*)" />`, "g"))].map((m) => m[1]);
};
const jsonLd = (html: string) => {
  const raw = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";
  return JSON.parse(raw) as { "@context": string; "@graph": Array<Record<string, any>> };
};
const productNode = (html: string) => jsonLd(html)["@graph"].find((n) => n["@type"] === "Product");
const unescapeHtml = (s: string) =>
  s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Aucune balise de prix privé ne doit apparaître dans le HTML servi. */
const PRIVATE_PRICE_MARKERS = ['"offers"', '"price"', '"priceCurrency"', "publicPrice", "sampleAmount", "validFrom"];

beforeEach(() => {
  vi.clearAllMocks();
  seo.invalidateSitemapCache();
  vi.mocked(getProductByCode).mockResolvedValue(null);
  vi.mocked(listProductsPaged).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 24 } as never);
  vi.mocked(listProductCategories).mockResolvedValue([] as never);
});

// ── 1. Liens canoniques .com ─────────────────────────────────────────────────
describe("canonical .com d'une fiche fictive", () => {
  it.each(LOCALES)("une seule canonical, sur l'hôte .com et la langue demandée (%s)", async (locale) => {
    const html = await serve(product(), `/${locale}/urun/AE156-STK-1`);
    const head = headOf(html);

    expect(canonicalOf(head)).toEqual([`${HOST}/${locale}/urun/AE156-STK-1`]);
    expect(html).not.toContain("semelsavunma.com.tr/");
    expect(meta(head, "property", "og:url")).toEqual([`${HOST}/${locale}/urun/AE156-STK-1`]);
    // Aucune canonical héritée du shell, aucune autre canonical que celle de la fiche.
    expect(head.match(/rel="canonical"/g)).toHaveLength(1);
  });

  it.each([
    ["/fr/urun/AE156-0001", "code catalogue"],
    ["/fr/urun/2530-01-999-0001", "NSN"],
    ["/fr/urun/12713754", "P/N"],
    ["/fr/urun/verin-hydraulique-nsn-2530-01-999-0001", "slug hérité avec NSN"],
    ["/fr/urun/verin-pn-12713754-ae156", "slug hérité avec P/N"],
    ["/fr/urun/AE156-STK-1/", "barre finale"],
  ])("atteinte par %s (%s), la fiche canonise sur le code stock", async (pathname) => {
    const html = await serve(product(), pathname);
    expect(canonicalOf(html)).toEqual([`${HOST}/fr/urun/AE156-STK-1`]);
  });

  it("sans code stock, la canonical retombe sur le code catalogue", async () => {
    const html = await serve(product({ stockCode: null }), "/en/urun/AE156-0001");
    expect(canonicalOf(html)).toEqual([`${HOST}/en/urun/AE156-0001`]);
    expect(meta(html, "property", "og:url")).toEqual([`${HOST}/en/urun/AE156-0001`]);
  });

  it("une ancienne adresse ou un NSN redirige en 301 vers la canonical .com de la langue", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product() as never);
    expect(await seo.permanentRedirectFor("/fr/urun/2530-01-999-0001")).toBe("/fr/urun/AE156-STK-1");
    expect(await seo.permanentRedirectFor("/en/urunlerimiz/AE156-0001")).toBe("/en/urun/AE156-STK-1");
    expect(await seo.permanentRedirectFor("/fr/urun/AE156-STK-1")).toBeNull();
  });

  it("le sitemap de la langue liste la canonical .com, une fois par langue", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product() as never);
    vi.mocked(listProductSitemapChunk).mockResolvedValue([
      { code: "AE156-0001", stockCode: "AE156-STK-1", updatedAt: new Date("2026-12-01T00:00:00.000Z") },
    ] as never);
    const xml = (await seo.sitemapFile("urunler-fr-1.xml")) ?? "";
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([`${HOST}/fr/urun/AE156-STK-1`]);
  });
});

// ── 2. Alternances linguistiques ─────────────────────────────────────────────
describe("alternances hreflang d'une fiche fictive", () => {
  it.each(LOCALES)("six langues + x-default vers le turc, identiques depuis chaque langue (%s)", async (locale) => {
    const html = await serve(product(), `/${locale}/urun/AE156-STK-1`);
    const alternates = alternatesOf(html);

    expect(alternates).toEqual([
      ...LOCALES.map((l) => [l, `${HOST}/${l}/urun/AE156-STK-1`]),
      ["x-default", `${HOST}/tr/urun/AE156-STK-1`],
    ]);
    // Chaque langue pointe sur elle-même (réciprocité) et vers la canonical.
    expect(alternates.find(([lang]) => lang === locale)?.[1]).toBe(canonicalOf(html)[0]);
    expect(headOf(html).match(/hreflang=/g)).toHaveLength(7);
  });

  it("les alternates suivent le code stock même quand l'adresse demandée est le NSN", async () => {
    const html = await serve(product(), "/ar/urun/2530-01-999-0001");
    expect(alternatesOf(html).map(([, href]) => href)).toContain(`${HOST}/fr/urun/AE156-STK-1`);
    expect(html).toContain('<html lang="ar" dir="rtl">');
  });

  it.each([
    ["fr", "Vérin hydraulique de commande"],
    ["tr", "Hidrolik kumanda silindiri"],
    ["en", "Hydraulic control cylinder"],
    ["ar", "أسطوانة تحكم هيدروليكية"],
    ["ru", "Гидравлический цилиндр управления"],
    ["uk", "Гідравлічний циліндр керування"],
  ])("le nom affiché et le JSON-LD sont ceux de la langue %s", async (locale, name) => {
    const html = await serve(product(), `/${locale}/urun/AE156-STK-1`);
    expect(html).toContain(`<h1>${name}</h1>`);
    expect(productNode(html)?.name).toBe(name);
    expect(productNode(html)?.description).toContain(name);
    expect(meta(html, "property", "og:locale")).toEqual([locale]);
  });

  it("langue absente : repli anglais puis turc, et la page reste dans sa langue", async () => {
    const row = product({
      nameFr: null,
      nameRu: null,
      nameUk: null,
      nameEn: "Hydraulic control cylinder",
      nameTr: "Hidrolik kumanda silindiri",
    });
    const ru = await serve(row, "/ru/urun/AE156-STK-1");
    expect(ru).toContain("<h1>Hydraulic control cylinder</h1>");
    expect(ru).toContain('<html lang="ru" dir="ltr">');
    expect(canonicalOf(ru)).toEqual([`${HOST}/ru/urun/AE156-STK-1`]);

    // ni nom anglais ni nom arabe : la fiche ukrainienne retombe sur le turc.
    const uk = await serve(
      product({ code: "AE156-0002", stockCode: "AE156-STK-2", nameFr: null, nameRu: null, nameUk: null, nameEn: null, nameAr: null }),
      "/uk/urun/AE156-STK-2",
    );
    expect(uk).toContain("<h1>Hidrolik kumanda silindiri</h1>");
    // La spec absente en ukrainien retombe sur la spec turque, puis anglaise.
    expect(unescapeHtml(meta(uk, "name", "description")[0])).toContain("Bore 40 mm · stroke 120 mm · 210 bar");
  });

  it("toutes les langues vides : le nom retombe sur le NSN, jamais sur une page sans titre", async () => {
    const html = await serve(
      product({ nameFr: null, nameTr: null, nameEn: null, nameAr: null, nameRu: null, nameUk: null }),
      "/fr/urun/AE156-STK-1",
    );
    expect(html).toContain("<h1>NSN 2530-01-999-0001</h1>");
    expect(productNode(html)?.name).toBe("NSN 2530-01-999-0001");
  });

  it("la plateforme turque du lexique est traduite dans une page étrangère", async () => {
    const html = await serve(product({ platform: "Diğer Ürünler" }), "/fr/urun/AE156-STK-1");
    expect(html).toContain("Autres produits");
    expect(html).not.toContain("Diğer Ürünler");
    expect(productNode(html)?.description).toContain("Autres produits");
  });
});

// ── 3. Caractères spéciaux ───────────────────────────────────────────────────
describe("caractères spéciaux", () => {
  const NAME = `Joint torique d'étanchéité "Ø40" <A&B> — 100 % NBR`;
  const PN = `12"34<&>'`;
  const special = () =>
    product({ nameFr: NAME, partNumber: PN, specFr: null, platform: "M113 / A2", alternates: [] });

  it("le titre, la description et les métadonnées sont échappés une fois, sans balise injectée", async () => {
    const html = await serve(special(), "/fr/urun/AE156-STK-1");
    const head = headOf(html);
    const title = titleOf(html);

    // Échappement HTML dans les balises issues du nom : chaque caractère dangereux est entité.
    expect(html).toContain("<h1>Joint torique d&#39;étanchéité &quot;Ø40&quot; &lt;A&amp;B&gt; — 100 % NBR</h1>");
    expect(html).toMatch(/<img src="[^"]+" alt="Joint torique d&#39;étanchéité &quot;Ø40&quot; &lt;A&amp;B&gt;/);
    // L'attribut alt de l'image est échappé lui aussi (entités comprises une seule fois).
    expect(meta(head, "property", "og:image:alt")).toEqual([
      "Joint torique d&#39;étanchéité &quot;Ø40&quot; &lt;A&amp;B&gt; — 100 % NBR",
    ]);
    expect(unescapeHtml(meta(head, "property", "og:image:alt")[0])).toBe(`Joint torique d'étanchéité "Ø40" <A&B> — 100 % NBR`);
    expect(meta(head, "property", "og:title")).toEqual([unescapeHtml(title)]);
    expect(unescapeHtml(meta(head, "name", "description")[0])).toContain(`Joint torique d'étanchéité "Ø40" <A&B>`);
    // Rien n'est échappé deux fois.
    expect(head).not.toContain("&amp;amp;");
    expect(head).not.toContain("&amp;#39;");
    // Le titre est borné : le nom échappé y est tronqué, jamais une balise brute.
    expect(unescapeHtml(title).length).toBeLessThanOrEqual(60);
    expect(title).not.toContain("<A&B>");
    // Le nom échappé dans le HTML redevient le nom exact dans le JSON-LD.
    const node = productNode(html);
    expect(node?.name).toBe(NAME);
    expect(JSON.stringify(node)).not.toContain("<script");
    expect(node?.mpn).toBe(PN);
    // Les chevrons du nom n'existent qu'échappés dans les attributs visibles.
    expect(head).not.toMatch(/content="[^"]*<[A-Z]/);
  });

  it("le JSON-LD reste du JSON valide et complet", async () => {
    const html = await serve(special(), "/fr/urun/AE156-STK-1");
    const ld = jsonLd(html);
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@graph"].map((n) => n["@type"])).toEqual(["Organization", "BreadcrumbList", "Product"]);
    expect(productNode(html)?.mpn).toBe(PN);
    expect(productNode(html)?.additionalProperty).toEqual(
      expect.arrayContaining([{ "@type": "PropertyValue", propertyID: "P/N", value: PN }]),
    );
  });

  it("le P/N déjà préfixé « P/N » n'est pas répété dans la description", async () => {
    const html = await serve(
      product({ nameFr: "Filtre à huile", nsn: null, partNumber: "P/N 10922694", specFr: null }),
      "/fr/urun/AE156-STK-1",
    );
    expect(html).not.toContain("P/N P/N");
    expect(unescapeHtml(meta(html, "name", "description")[0])).toContain("P/N 10922694");
    expect(html).toContain("<li>P/N : 10922694</li>");
  });

  it("un code stock avec espaces, barre oblique, accent et dièse est encodé dans toutes les URL", async () => {
    const stockCode = "STK 156/É#2";
    const encoded = encodeURIComponent(stockCode);
    seo.invalidateSitemapCache();
    vi.mocked(getProductByCode).mockResolvedValue(product({ stockCode }) as never);

    expect(await seo.isKnownPublicPath(`/fr/urun/${encoded}`)).toBe(true);
    expect(await seo.permanentRedirectFor("/fr/urun/AE156-0001")).toBe(`/fr/urun/${encoded}`);

    const html = await seo.renderPageAsync({ pathname: `/fr/urun/${encoded}`, html: SHELL });
    expect(canonicalOf(html)).toEqual([`${HOST}/fr/urun/${encoded}`]);
    // Les URL (canonical, alternates, og:url, JSON-LD url) portent le code encodé.
    for (const href of [canonicalOf(html)[0], ...alternatesOf(html).map(([, h]) => h), meta(html, "property", "og:url")[0], productNode(html)?.url]) {
      expect(href).toContain(encoded);
      expect(href).not.toContain("STK 156");
    }
    // Le code brut reste la valeur de donnée (sku, additionalProperty), pas une URL.
    expect(productNode(html)?.sku).toBe("AE156-0001");
    expect(productNode(html)?.additionalProperty).toEqual(
      expect.arrayContaining([{ "@type": "PropertyValue", propertyID: "stockCode", value: stockCode }]),
    );
    for (const [, href] of alternatesOf(html)) {
      expect(href).toMatch(new RegExp(`^${HOST}/[a-z]{2}/urun/${encoded.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    }
    expect(productNode(html)?.url).toBe(`${HOST}/fr/urun/${encoded}`);
  });

  it("un segment mal encodé (%) ne casse pas le rendu", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product() as never);
    const html = await seo.renderPageAsync({ pathname: "/fr/urun/%E0%A4%A", html: SHELL });
    expect(html).toContain("<title>");
    expect(canonicalOf(html)).toEqual([`${HOST}/fr/urun/AE156-STK-1`]);
  });
});

// ── 4. Titre ─────────────────────────────────────────────────────────────────
describe("titre de la fiche", () => {
  it("tient en 60 caractères, garde le NSN et la marque, coupe au mot entier", async () => {
    const html = await serve(
      product({ nameFr: "Relais électromagnétique de commande auxiliaire pour engin blindé" }),
      "/fr/urun/AE156-STK-1",
    );
    const title = unescapeHtml(titleOf(html));
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toContain("— NSN 2530-01-999-0001");
    expect(title.endsWith(" | Semel Savunma")).toBe(true);
    expect(title).toMatch(/^Relais( électromagnétique)? — NSN/);
    expect(title).not.toContain("électromagnéti —");
  });

  it("un nom d'un seul mot trop long est tronqué proprement, pas supprimé", async () => {
    const html = await serve(
      product({ nameFr: "VérinHydrauliqueDeCommandeAuxiliaireLong", nsn: "2530-01-999-0001" }),
      "/fr/urun/AE156-STK-1",
    );
    const title = unescapeHtml(titleOf(html));
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toMatch(/^VérinHydraulique/);
    expect(title).toContain("— NSN 2530-01-999-0001");
    expect(title).not.toMatch(/^ — NSN/);
  });

  it("sans NSN, le titre garde le nom et la marque", async () => {
    const html = await serve(product({ nsn: null, nameFr: "Filtre à huile" }), "/fr/urun/AE156-STK-1");
    expect(unescapeHtml(titleOf(html))).toBe("Filtre à huile | Semel Savunma");
    expect(meta(html, "property", "og:title")[0]).toBe(unescapeHtml(titleOf(html)));
  });

  it("un NSN anomalement long reste borné à 60 caractères", async () => {
    const longNsn = "2530-01-999-0001-EXTREMEMENT-LONG-0000000000000000000000000000";
    const html = await serve(product({ nsn: longNsn }), "/fr/urun/AE156-STK-1");
    const title = unescapeHtml(titleOf(html));
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toContain(longNsn.slice(0, 40));
  });

  it("le titre générique du shell a disparu et un seul <title> subsiste", async () => {
    const html = await serve(product(), "/fr/urun/AE156-STK-1");
    expect(html).not.toContain("<title>app</title>");
    expect(html.match(/<title>/g)).toHaveLength(1);
  });
});

// ── 5. Description ───────────────────────────────────────────────────────────
describe("description de la fiche", () => {
  it("nom, détail, rameau, plateforme, références et localisation, dans l'ordre", async () => {
    const html = await serve(product(), "/fr/urun/AE156-STK-1");
    const description = unescapeHtml(meta(html, "name", "description")[0] ?? "");

    // La description est bornée à 160 caractères utiles : le début est figé, la fin est coupée.
    expect(description).toMatch(
      /^Vérin hydraulique de commande · Alésage 40 mm · course 120 mm · 210 bar · Hydraulique · M113 A2 \/ A3 · NSN 2530-01-999-0001 · P\/N 12713754 · Semel Savunma/,
    );
    expect(description.length).toBeLessThanOrEqual(161);
    expect(description.endsWith("…")).toBe(true);
    // Même texte pour og:, twitter: et le JSON-LD (HTML échappé près).
    expect(unescapeHtml(meta(html, "property", "og:description")[0] ?? "")).toBe(description);
    expect(unescapeHtml(meta(html, "name", "twitter:description")[0] ?? "")).toBe(description);
    expect(productNode(html)?.description).toBe(description);
  });

  it("sans spec française, la spec anglaise prend le relais ; sans aucune spec, la description reste factuelle", async () => {
    const en = await serve(product({ specFr: null, nameTr: "Hidrolik kumanda silindiri" }), "/fr/urun/AE156-STK-1");
    expect(unescapeHtml(meta(en, "name", "description")[0])).toMatch(
      /^Vérin hydraulique de commande · Bore 40 mm · stroke 120 mm · 210 bar · Hydraulique · M113 A2 \/ A3 · NSN/,
    );

    // Nouvelle fiche fictive (code distinct) : le cache de résolution est vidé entre deux fixtures.
    seo.invalidateSitemapCache();
    const none = await serve(
      product({ code: "AE156-0099", stockCode: "AE156-STK-99", specFr: null, specEn: null, specTr: null, specAr: null, specRu: null, specUk: null, nameTr: "Hidrolik kumanda silindiri" }),
      "/fr/urun/AE156-STK-99",
    );
    const description = unescapeHtml(meta(none, "name", "description")[0] ?? "");
    expect(description).toBe(
      "Vérin hydraulique de commande · Hydraulique · M113 A2 / A3 · NSN 2530-01-999-0001 · P/N 12713754 · Semel Savunma, Konya",
    );
    // Le nom n'apparaît qu'une fois.
    expect(description.split("Vérin hydraulique de commande")).toHaveLength(2);
  });

  it("sans NSN ni P/N, la référence est le code catalogue", async () => {
    const html = await serve(product({ nsn: null, partNumber: null, specFr: null }), "/fr/urun/AE156-STK-1");
    expect(unescapeHtml(meta(html, "name", "description")[0])).toContain("· AE156-0001 ·");
  });

  it("un rameau du catalogue (slug de la fiche) nomme la catégorie dans la langue", async () => {
    seo.invalidateSitemapCache();
    vi.mocked(listProductCategories).mockResolvedValue([
      { slug: "m-1117-serisi", nameFr: "Série M-1117", nameTr: "M-1117 Serisi", nameEn: "M-1117 Series", nameAr: "سلسلة", nameRu: null, nameUk: null },
    ] as never);
    const html = await serve(
      product({ categorySlugs: ["slug-inexistant", "m-1117-serisi"], specFr: null }),
      "/fr/urun/AE156-STK-1",
    );
    expect(productNode(html)?.category).toBe("Série M-1117");
    expect(unescapeHtml(meta(html, "name", "description")[0])).toContain("· Série M-1117 ·");
  });

  it("une fiche servie hors de /urunler nomme le rameau par son libellé, pas la famille technique", async () => {
    seo.invalidateSitemapCache();
    vi.mocked(listProductCategories).mockResolvedValue([
      { slug: "m-1117-serisi", nameFr: "Série M-1117", nameTr: "M-1117 Serisi", nameEn: "M-1117 Series", nameAr: "سلسلة", nameRu: null, nameUk: null },
    ] as never);
    const html = await serve(product({ categorySlugs: ["m-1117-serisi"], specFr: null }), "/fr/urun/AE156-STK-1");
    expect(productNode(html)?.category).toBe("Série M-1117");
  });

  it("une description très longue est coupée à la longueur utile sans couper un mot", async () => {
    const html = await serve(
      product({ specFr: "Alésage 40 mm ".repeat(30) }),
      "/fr/urun/AE156-STK-1",
    );
    const description = unescapeHtml(meta(html, "name", "description")[0] ?? "");
    expect(description.length).toBeLessThanOrEqual(161);
    expect(description.endsWith("…")).toBe(true);
    expect(description).not.toMatch(/\s…$/);
  });
});

// ── 6. Données structurées ───────────────────────────────────────────────────
describe("données structurées Product", () => {
  it("graphe Organization + BreadcrumbList + Product, Product complet et conforme", async () => {
    const html = await serve(product(), "/fr/urun/AE156-STK-1");
    const graph = jsonLd(html)["@graph"];
    expect(graph.map((n) => n["@type"])).toEqual(["Organization", "BreadcrumbList", "Product"]);

    const breadcrumb = graph[1];
    expect(breadcrumb.itemListElement.map((i: any) => [i.position, i.item])).toEqual([
      [1, `${HOST}/fr`],
      [2, `${HOST}/fr/urunler`],
      [3, `${HOST}/fr/urun/AE156-STK-1`],
    ]);

    expect(productNode(html)).toMatchObject({
      "@id": `${HOST}/fr/urun/AE156-STK-1#product`,
      name: "Vérin hydraulique de commande",
      sku: "AE156-0001",
      mpn: "12713754",
      category: "Hydraulique",
      image: `${HOST}/images/products/ae156-verin.jpg`,
      url: `${HOST}/fr/urun/AE156-STK-1`,
      brand: { "@type": "Brand", name: "Semel Savunma" },
      manufacturer: { "@id": `${HOST}/#organization` },
    });
    expect(productNode(html)?.additionalProperty).toEqual([
      { "@type": "PropertyValue", propertyID: "NSN", value: "2530-01-999-0001" },
      { "@type": "PropertyValue", propertyID: "P/N", value: "12713754" },
      { "@type": "PropertyValue", propertyID: "stockCode", value: "AE156-STK-1" },
    ]);
  });

  it("sans NSN ni P/N : pas de mpn ni de propriété vide", async () => {
    const html = await serve(product({ nsn: null, partNumber: null }), "/fr/urun/AE156-STK-1");
    const node = productNode(html);
    expect(node).not.toHaveProperty("mpn");
    expect(node?.additionalProperty).toEqual([
      { "@type": "PropertyValue", propertyID: "stockCode", value: "AE156-STK-1" },
    ]);
  });

  it("le fil d'Ariane visible et le fil structuré disent la même chose", async () => {
    const html = await serve(product(), "/fr/urun/AE156-STK-1");
    expect(html).toContain(
      '<nav aria-label="Produits"><a href="https://semelsavunma.com/fr">Accueil</a> › <a href="https://semelsavunma.com/fr/urunler">Produits</a></nav>',
    );
    const items = jsonLd(html)["@graph"].find((n) => n["@type"] === "BreadcrumbList")?.itemListElement;
    expect(items[0].name).toBe("Accueil");
    expect(items[1].name).toBe("Produits");
  });

  it("les attributs techniques et références alternatives sont pré-rendus, libellé traduit", async () => {
    seo.invalidateSitemapCache();
    const html = await serve(product(), "/fr/urun/AE156-STK-1");
    expect(html).toContain("<p>Références alternatives : 2530-01-999-0001, 12713754</p>");
    expect(html).toContain("<h2>Données techniques</h2>");
    expect(html).toContain("<li>Groupe d&#39;approvisionnement (FSG) : 2530</li>");
    expect(html).not.toContain("Tedarik Grubu");
  });
});

// ── 7. Photo de partage ──────────────────────────────────────────────────────
describe("photo de partage (Open Graph / Twitter)", () => {
  const MEDIA = "4ef77fcb-7f0b-4826-868e-c0414c122b86";

  it("photo publique statique : og:image, twitter:image, alt et image Product", async () => {
    const html = await serve(product(), "/fr/urun/AE156-STK-1");
    const image = `${HOST}/images/products/ae156-verin.jpg`;

    expect(meta(html, "property", "og:image")).toEqual([image]);
    expect(meta(html, "property", "og:image:type")).toEqual(["image/jpeg"]);
    expect(meta(html, "property", "og:image:alt")).toEqual(["Vérin hydraulique de commande"]);
    expect(meta(html, "name", "twitter:image")).toEqual([image]);
    expect(meta(html, "name", "twitter:card")).toEqual(["summary_large_image"]);
    expect(productNode(html)?.image).toBe(image);
    expect(html).toContain(`<img src="${image}" alt="Vérin hydraulique de commande" />`);
    // Pas de logo concurrent sur la carte produit.
    expect(html).not.toContain("logo-semel-icon-512.png\" />\n    <meta name=\"twitter");
    expect(meta(html, "property", "og:image")).toHaveLength(1);
  });

  it("photo médiathèque : rendu carré 900×900 dédié au partage, image d'origine dans la page", async () => {
    const html = await serve(product({ imageKey: `/media/${MEDIA}` }), "/en/urun/AE156-STK-1");
    const share = `${HOST}/media/share-${MEDIA}.jpg`;

    expect(meta(html, "property", "og:image")).toEqual([share]);
    expect(meta(html, "property", "og:image:width")).toEqual(["900"]);
    expect(meta(html, "property", "og:image:height")).toEqual(["900"]);
    expect(meta(html, "name", "twitter:image")).toEqual([share]);
    expect(productNode(html)?.image).toBe(`${HOST}/media/${MEDIA}`);
    expect(html).toContain(`<img src="${HOST}/media/${MEDIA}"`);
  });

  it.each([
    ["/media/order-photo-123", "média privé d'une commande"],
    ["/media/not-a-uuid", "identifiant de média invalide"],
    ["/app-storage/orders/copie.pdf", "fichier de commande"],
    ["/images/../../secret.jpg", "remontée de répertoire"],
    ["/images/products/ae156-verin.jpg?x=1", "requête dans le chemin"],
    ["/images/products/ae156-verin.mp4", "vidéo"],
    ["javascript:alert(1)", "schéma étranger"],
  ])("refuse de publier %s (%s) et retombe sur l'illustration générique", async (imageKey) => {
    const html = await serve(product({ imageKey }), "/fr/urun/AE156-STK-1");
    expect(meta(html, "property", "og:image")).toEqual([`${HOST}/images/components.jpg`]);
    expect(meta(html, "name", "twitter:image")).toEqual([`${HOST}/images/components.jpg`]);
    expect(html).not.toContain("order-photo-123");
    expect(html).not.toContain("copie.pdf");
    expect(html).not.toContain("secret.jpg");
    expect(html).not.toContain("javascript:");
  });
});

// ── 8. Cas sans photo ────────────────────────────────────────────────────────
describe("cas sans photo", () => {
  it.each([null, "", "   "])("imageKey %j : illustration générique, sans alt ni image structurée", async (imageKey) => {
    const html = await serve(product({ imageKey }), "/fr/urun/AE156-STK-1");
    const generic = `${HOST}/images/components.jpg`;

    expect(meta(html, "property", "og:image")).toEqual([generic]);
    expect(meta(html, "name", "twitter:image")).toEqual([generic]);
    expect(meta(html, "property", "og:image:alt")).toEqual([]);
    expect(meta(html, "property", "og:image:width")).toEqual([]);
    expect(productNode(html)).not.toHaveProperty("image");
    expect(html).not.toContain(`<img src="${generic}"`);
    // La fiche reste complète sans photo.
    expect(canonicalOf(html)).toEqual([`${HOST}/fr/urun/AE156-STK-1`]);
    expect(alternatesOf(html)).toHaveLength(7);
    expect(html).toContain("<h1>Vérin hydraulique de commande</h1>");
    expect(productNode(html)?.description.length).toBeGreaterThan(20);
  });

  it("l'illustration générique explicite n'est pas une photo de la pièce", async () => {
    const html = await serve(product({ imageKey: "/images/components.jpg" }), "/fr/urun/AE156-STK-1");
    expect(productNode(html)).not.toHaveProperty("image");
    expect(meta(html, "property", "og:image:alt")).toEqual([]);
    expect(html).not.toContain('<img src="https://semelsavunma.com/images/components.jpg"');
  });

  it("un visuel de famille (categorie-<famille>.jpg) n'est pas une photo de la pièce", async () => {
    const html = await serve(
      product({ imageKey: "/images/products/categorie-hydraulique.jpg" }),
      "/fr/urun/AE156-STK-1",
    );
    expect(meta(html, "property", "og:image")).toEqual([`${HOST}/images/components.jpg`]);
    expect(meta(html, "property", "og:image:alt")).toEqual([]);
    expect(productNode(html)).not.toHaveProperty("image");
    expect(html).not.toContain('<img src="https://semelsavunma.com/images/products/categorie-hydraulique.jpg"');
  });
});

// ── 9. Absence de prix privé ────────────────────────────────────────────────
describe("aucun prix privé publié", () => {
  const priced = () =>
    product({
      publicPrice: {
        amount: "1234.50",
        currency: "EUR",
        minQty: 2,
        validFrom: "2026-01-01",
        validUntil: "2026-12-31",
        sampleAmount: "99.90",
      },
      minOrderQty: 2,
    });

  it("un prix public_visible attaché à la fiche n'entre ni dans le HTML ni dans le JSON-LD", async () => {
    const html = await serve(priced(), "/fr/urun/AE156-STK-1");
    for (const marker of PRIVATE_PRICE_MARKERS) expect(html).not.toContain(marker);
    for (const value of ["1234.50", "1234,50", "99.90", "99,90", "2026-12-31"]) {
      expect(html).not.toContain(value);
    }
    const node = productNode(html);
    expect(node).not.toHaveProperty("offers");
    expect(JSON.stringify(node)).not.toContain("EUR");
  });

  it.each(LOCALES)("même absence dans la page %s", async (locale) => {
    const html = await serve(priced(), `/${locale}/urun/AE156-STK-1`);
    expect(html).not.toContain('"offers"');
    expect(html).not.toContain('"price"');
    expect(html).not.toContain('"priceCurrency"');
    expect(html).not.toContain("1234.50");
  });

  it("le balisage ne déclare ni stock ni disponibilité", async () => {
    const html = await serve(priced(), "/fr/urun/AE156-STK-1");
    expect(html).not.toContain("schema.org/InStock");
    expect(html).not.toContain("schema.org/OutOfStock");
    expect(html).not.toContain('"availability"');
    expect(html).not.toContain("minOrderQty");
  });

  it("sans prix du tout, le balisage est identique à celui d'une fiche à prix privé", async () => {
    const withPrice = await serve(priced(), "/fr/urun/AE156-STK-1");
    const without = await serve(product({ publicPrice: null }), "/fr/urun/AE156-STK-1");
    expect(JSON.stringify(productNode(withPrice))).toBe(JSON.stringify(productNode(without)));
  });
});

// ── 10. Robustesse du cache de résolution ───────────────────────────────────
describe("résolution des fiches", () => {
  it("une fiche demandée par un code inconnu, puis par son code stock, rend la bonne fiche", async () => {
    vi.mocked(getProductByCode).mockImplementation(async (code: string) =>
      (code === "AE156-STK-1" ? product() : null) as never,
    );
    expect(await seo.isKnownPublicPath("/fr/urun/AE156-INCONNU")).toBe(false);
    const html = await seo.renderPageAsync({ pathname: "/fr/urun/AE156-STK-1", html: SHELL });
    expect(html).toContain("<h1>Vérin hydraulique de commande</h1>");
  });

  it("au-delà de 500 codes résolus, la fiche rendue reste celle du code demandé et est mise en cache", async () => {
    vi.mocked(getProductByCode).mockImplementation(async (code: string) => product({ code, stockCode: code }) as never);
    for (let i = 0; i < 500; i++) await seo.isKnownPublicPath(`/fr/urun/AE156-B${i}`);
    const callsBefore = vi.mocked(getProductByCode).mock.calls.length;

    const html = await seo.renderPageAsync({ pathname: "/fr/urun/AE156-B500", html: SHELL });
    expect(productNode(html)?.sku).toBe("AE156-B500");
    expect(canonicalOf(html)).toEqual([`${HOST}/fr/urun/AE156-B500`]);
    // Résolue une seule fois (statut + rendu partagent le cache), puis relue du cache.
    const resolved = vi.mocked(getProductByCode).mock.calls.length - callsBefore;
    expect(resolved).toBe(1);
    await seo.isKnownPublicPath("/fr/urun/AE156-B500");
    expect(vi.mocked(getProductByCode).mock.calls.length - callsBefore).toBe(1);
  });

  it("deux fiches fictives successives ne se mélangent pas", async () => {
    vi.mocked(getProductByCode).mockImplementation(async (code: string) =>
      (code === "AE156-A" ? product({ code: "AE156-A", stockCode: "AE156-A", nameFr: "Fiche A" })
        : product({ code: "AE156-B", stockCode: "AE156-B", nameFr: "Fiche B" })) as never,
    );
    const a = await seo.renderPageAsync({ pathname: "/fr/urun/AE156-A", html: SHELL });
    const b = await seo.renderPageAsync({ pathname: "/fr/urun/AE156-B", html: SHELL });
    expect(a).toContain("<h1>Fiche A</h1>");
    expect(b).toContain("<h1>Fiche B</h1>");
    expect(a).not.toContain("Fiche B");
  });

  it("un code inconnu laisse le shell intact (le serveur répond 404)", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(null);
    expect(await seo.renderPageAsync({ pathname: "/tr/urun/AE156-INCONNU", html: SHELL })).toBe(SHELL);
  });
});
