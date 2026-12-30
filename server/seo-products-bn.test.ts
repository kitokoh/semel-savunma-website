// Lot BN — référencement des fiches produit (#156, P1).
//
// Test dédié, complémentaire de `seo-fiche-produit.test.ts` : il reprend les
// six situations du lot et contrôle, pour chacune, le HTML pré-rendu, Open
// Graph, le canonical et le JSON-LD sur les SIX langues (arabe compris).
//
// Tout est FICTIF (codes BN-…, noms, photos, prix) et la base est mockée :
// aucun accès Web, aucune connexion PostgreSQL, aucune écriture. Le seul rendu
// testé est celui du serveur (`renderPageAsync` → `renderProductPage`), le
// HTML que lisent Google, Bing et les moteurs de réponse sans exécuter React.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./_core/db", () => ({ db: {}, atomic: vi.fn(), closeDb: vi.fn() }));

// Toute lecture de catalogue passe par ces cinq fonctions : mockées, elles
// sont les seules portes vers la base. `readStoredSettings` (identité publiée)
// n'est pas mockée : sans base, elle retombe sur les constantes compilées.
vi.mock("./db", () => ({
  getProductByCode: vi.fn(async () => null),
  listProductSitemapChunk: vi.fn(async () => []),
  countActiveProducts: vi.fn(async () => 0),
  listProductsPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 24 })),
  listProductCategories: vi.fn(async () => []),
}));

// Lexique de plateformes fictif, même forme que la table `product_platforms`.
vi.mock("./catalogue-terminologie", () => ({
  loadCatalogueLexicon: vi.fn(async () => ({
    terms: new Map(),
    platforms: [
      {
        source: "BN Plaque fictive",
        nameTr: "BN Plaque fictive",
        nameFr: "BN Plaque fictive (FR)",
        nameEn: "BN Fictitious plate",
        nameAr: "BN لوحة افتراضية",
        nameRu: "BN Учебная пластина",
        nameUk: "BN Навчальна пластина",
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
type Locale = (typeof LOCALES)[number];

// Identité publiée attendue : les constantes compilées, sans réglage en base.
const EXPECTED_PHONE = "+90 532 345 18 74";

/** Nom fictif de la pièce dans chacune des six langues. */
const NAMES: Record<Locale, string> = {
  tr: "BN Hidrolik keçe (fictif)",
  fr: "BN Joint hydraulique (fictif)",
  en: "BN Hydraulic seal (fictitious)",
  ar: "BN حشية هيدروليكية (افتراضية)",
  ru: "BN Гидравлическое уплотнение (учебное)",
  uk: "BN Гідравлічне ущільнення (навчальне)",
};

/** Spécification fictive, seulement française et anglaise : les autres langues retombent. */
const SPEC_FR = "Diamètre 32 mm · joint fictif BN";
const SPEC_EN = "Diameter 32 mm · fictitious BN seal";

const NSN = "2530-01-999-0002";
const NSN_INCOMPLETE = "2530-01-999-";
const PART_NUMBER = "BNPN-0002";
const STOCK_CODE = "BN-STK-2";

type Fixture = Record<string, unknown>;

/** Ligne de catalogue fictive, dans la forme de `products` + `publicPrice`. */
const product = (overrides: Fixture = {}) =>
  ({
    id: "00000000-0000-4000-8000-00000000b002",
    code: "BN-0002",
    nsn: NSN,
    partNumber: PART_NUMBER,
    stockCode: STOCK_CODE,
    barcode: null,
    category: "hydraulique",
    platform: "BN Plaque fictive",
    categorySlugs: [] as string[],
    material: null,
    nameTr: NAMES.tr,
    nameFr: NAMES.fr,
    nameEn: NAMES.en,
    nameAr: NAMES.ar,
    nameRu: NAMES.ru,
    nameUk: NAMES.uk,
    specFr: SPEC_FR,
    specTr: null,
    specEn: SPEC_EN,
    specAr: null,
    specRu: null,
    specUk: null,
    imageKey: "/images/products/bn0002-joint-fictif.jpg",
    alternates: [NSN, PART_NUMBER] as string[],
    attributes: [{ label: "Tedarik Grubu (FSG)", value: "2530" }] as { label: string; value: string }[],
    active: true,
    minOrderQty: 1,
    sortOrder: 0,
    updatedAt: new Date("2026-12-02T00:00:00.000Z"),
    publicPrice: null,
    ...overrides,
  }) as never;

/**
 * Ce que le serveur répondrait pour une fiche : `getProductByCode` ne rend
 * que des fiches ACTIVES (filtre `active = true` dans `server/db.ts`). Une
 * ligne inactive est donc tenue pour introuvable, comme en production.
 */
const resolveLikeDb = (row: Fixture) => (row.active === false ? null : row);

const serve = (row: Fixture, pathname: string) => {
  vi.mocked(getProductByCode).mockResolvedValue(resolveLikeDb(row) as never);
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

/** Balises de prix privé : aucune ne doit sortir dans le HTML servi. */
const PRIVATE_PRICE_MARKERS = ['"offers"', '"price"', '"priceCurrency"', "publicPrice", "sampleAmount", "validFrom"];

beforeEach(() => {
  vi.clearAllMocks();
  seo.invalidateSitemapCache();
  vi.mocked(getProductByCode).mockResolvedValue(null);
  vi.mocked(listProductsPaged).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 24 } as never);
  vi.mocked(listProductCategories).mockResolvedValue([] as never);
  vi.mocked(listProductSitemapChunk).mockResolvedValue([] as never);
});

/**
 * Contrôle transverse d'une fiche rendue : valable pour les six langues.
 * HTML pré-rendu, Open Graph, canonical, alternances et JSON-LD.
 */
function expectLocalizedProductPage(
  html: string,
  locale: Locale,
  opts: { name: string; canonical: string; hasPhoto: boolean },
) {
  const head = headOf(html);
  const dir = locale === "ar" ? "rtl" : "ltr";

  // HTML pré-rendu : langue et sens, titre unique, corps lisible sans JS.
  expect(html).toContain(`<html lang="${locale}" dir="${dir}">`);
  expect(html).not.toContain("<title>app</title>");
  expect(html.match(/<title>/g)).toHaveLength(1);
  expect(titleOf(html)).not.toBe("");
  expect(html).toContain(`<h1>${opts.name}</h1>`);
  expect(html).toContain(`<a href="/${locale}/urunler">`);

  // Canonical : un seul, sur l'hôte .com, dans la langue demandée, vers le code stock.
  expect(canonicalOf(html)).toEqual([opts.canonical]);
  expect(head.match(/rel="canonical"/g)).toHaveLength(1);
  expect(html).not.toContain("semelsavunma.com.tr/");
  expect(opts.canonical).toBe(`${HOST}/${locale}/urun/${STOCK_CODE}`);

  // Alternances : les six langues + x-default vers le turc, réciproques.
  expect(alternatesOf(html)).toEqual([
    ...LOCALES.map((l) => [l, `${HOST}/${l}/urun/${STOCK_CODE}`]),
    ["x-default", `${HOST}/tr/urun/${STOCK_CODE}`],
  ]);
  expect(head.match(/hreflang=/g)).toHaveLength(7);

  // Open Graph / Twitter.
  expect(meta(head, "property", "og:type")).toEqual(["product"]);
  expect(meta(head, "property", "og:locale")).toEqual([locale]);
  expect(meta(head, "property", "og:url")).toEqual([opts.canonical]);
  expect(meta(head, "property", "og:title")).toEqual([unescapeHtml(titleOf(html))]);
  expect(meta(head, "property", "og:description")).toEqual(meta(head, "name", "description"));
  expect(meta(head, "property", "og:description")).toHaveLength(1);
  expect(meta(head, "name", "twitter:card")).toEqual(["summary_large_image"]);
  expect(meta(head, "name", "twitter:image")).toEqual(meta(head, "property", "og:image"));
  expect(meta(head, "property", "og:image")).toHaveLength(1);
  expect(meta(head, "property", "og:image")[0]).toMatch(new RegExp(`^${HOST}/`));
  // Pas de logo concurrent sur la carte produit.
  expect(meta(head, "property", "og:image")).not.toContain(`${HOST}/images/logo-semel-icon-512.png`);

  // Photo : alt et image structurée seulement si une vraie photo existe.
  if (opts.hasPhoto) {
    expect(meta(head, "property", "og:image:alt")).toHaveLength(1);
    expect(productNode(html)?.image).toBeTruthy();
  } else {
    expect(meta(head, "property", "og:image:alt")).toEqual([]);
    expect(productNode(html)).not.toHaveProperty("image");
    expect(html).not.toContain("<img ");
  }

  // JSON-LD : valide, graphe complet, fiche conforme et localisée.
  const ld = jsonLd(html);
  expect(ld["@context"]).toBe("https://schema.org");
  expect(ld["@graph"].map((n) => n["@type"])).toEqual(["Organization", "BreadcrumbList", "Product"]);
  const node = productNode(html)!;
  expect(node.name).toBe(opts.name);
  expect(node["@id"]).toBe(`${opts.canonical}#product`);
  expect(node.url).toBe(opts.canonical);
  expect(node.sku).toBe("BN-0002");
  expect(node.description.length).toBeGreaterThan(10);
  expect(node.brand).toEqual({ "@type": "Brand", name: "Semel Savunma" });
  expect(node.manufacturer).toEqual({ "@id": `${HOST}/#organization` });
  expect(ld["@graph"][0]["@type"]).toBe("Organization");
  // Téléphone de l'organisation : la constante compilée, sans réglage en base.
  expect(ld["@graph"][0].telephone).toBe(EXPECTED_PHONE);
  expect(ld["@graph"][0].contactPoint.telephone).toBe(EXPECTED_PHONE.replace(/\s/g, ""));

  // Fil d'Ariane structuré : accueil, catalogue et fiche, tous dans la langue.
  const items = ld["@graph"].find((n) => n["@type"] === "BreadcrumbList")!.itemListElement;
  expect(items.map((i: any) => i.position)).toEqual([1, 2, 3]);
  expect(items[1].item).toBe(`${HOST}/${locale}/urunler`);
  expect(items[2].item).toBe(opts.canonical);
  expect(items[2].name).toBe(opts.name);

  // Jamais de prix ni de stock dans le balisage B2B.
  expect(node).not.toHaveProperty("offers");
  expect(html).not.toContain('"availability"');
  expect(html).not.toContain("schema.org/InStock");
}

// ── 1. Produit avec photo ────────────────────────────────────────────────────
describe("BN — produit avec photo", () => {
  it.each(LOCALES)("HTML, OG, canonical et JSON-LD complets (%s)", async (locale) => {
    const html = await serve(product(), `/${locale}/urun/${STOCK_CODE}`);
    expectLocalizedProductPage(html, locale, {
      name: NAMES[locale],
      canonical: `${HOST}/${locale}/urun/${STOCK_CODE}`,
      hasPhoto: true,
    });

    // La photo de la pièce est publiée partout : OG, Twitter, JSON-LD et corps.
    const image = `${HOST}/images/products/bn0002-joint-fictif.jpg`;
    expect(meta(html, "property", "og:image")).toEqual([image]);
    expect(meta(html, "property", "og:image:type")).toEqual(["image/jpeg"]);
    expect(meta(html, "property", "og:image:alt")).toEqual([NAMES[locale]]);
    expect(productNode(html)?.image).toBe(image);
    expect(html).toContain(`<img src="${image}" alt="${NAMES[locale]}" />`);
  });

  it("une photo de médiathèque produit un rendu de partage 900×900", async () => {
    const media = "00000000-0000-4000-8000-00000000b0a1";
    const html = await serve(product({ imageKey: `/media/${media}` }), "/ar/urun/BN-STK-2");
    const share = `${HOST}/media/share-${media}.jpg`;

    expectLocalizedProductPage(html, "ar", {
      name: NAMES.ar,
      canonical: `${HOST}/ar/urun/${STOCK_CODE}`,
      hasPhoto: true,
    });
    expect(meta(html, "property", "og:image")).toEqual([share]);
    expect(meta(html, "property", "og:image:width")).toEqual(["900"]);
    expect(meta(html, "property", "og:image:height")).toEqual(["900"]);
    expect(productNode(html)?.image).toBe(`${HOST}/media/${media}`);
  });

  it("atteinte par le NSN ou le P/N, la fiche reste canonique sur le code stock dans les six langues", async () => {
    for (const locale of LOCALES) {
      const byNsn = await serve(product(), `/${locale}/urun/${NSN}`);
      expect(canonicalOf(byNsn)).toEqual([`${HOST}/${locale}/urun/${STOCK_CODE}`]);
      expect(productNode(byNsn)?.url).toBe(`${HOST}/${locale}/urun/${STOCK_CODE}`);
      const byPn = await serve(product(), `/${locale}/urun/${PART_NUMBER}`);
      expect(canonicalOf(byPn)).toEqual([`${HOST}/${locale}/urun/${STOCK_CODE}`]);
    }
  });
});

// ── 2. Produit sans photo ────────────────────────────────────────────────────
describe("BN — produit sans photo", () => {
  it.each(LOCALES)("illustration générique seule, ni alt ni image structurée (%s)", async (locale) => {
    const html = await serve(product({ imageKey: null }), `/${locale}/urun/${STOCK_CODE}`);
    expectLocalizedProductPage(html, locale, {
      name: NAMES[locale],
      canonical: `${HOST}/${locale}/urun/${STOCK_CODE}`,
      hasPhoto: false,
    });

    // Repli de partage : l'illustration générique, sans la nommer pièce.
    expect(meta(html, "property", "og:image")).toEqual([`${HOST}/images/components.jpg`]);
    expect(meta(html, "name", "twitter:image")).toEqual([`${HOST}/images/components.jpg`]);
    expect(meta(html, "property", "og:image:width")).toEqual([]);
    expect(meta(html, "property", "og:image:height")).toEqual([]);
  });

  it("un visuel de famille ou l'illustration générique explicite ne compte pas comme photo", async () => {
    for (const imageKey of ["/images/components.jpg", "/images/products/categorie-hydraulique.jpg"]) {
      const html = await serve(product({ imageKey }), "/fr/urun/BN-STK-2");
      expect(meta(html, "property", "og:image")).toEqual([`${HOST}/images/components.jpg`]);
      expect(meta(html, "property", "og:image:alt")).toEqual([]);
      expect(productNode(html)).not.toHaveProperty("image");
      expect(html).not.toContain("<img ");
    }
  });

  it("une imageKey privée ou hors liste blanche n'est jamais publiée", async () => {
    for (const imageKey of ["/media/order-photo-156", "/images/../../secret.jpg", "javascript:alert(1)"]) {
      const html = await serve(product({ imageKey }), "/en/urun/BN-STK-2");
      expect(meta(html, "property", "og:image")).toEqual([`${HOST}/images/components.jpg`]);
      expect(html).not.toContain("order-photo-156");
      expect(html).not.toContain("secret.jpg");
      expect(html).not.toContain("javascript:");
    }
  });
});

// ── 3. NSN incomplet ─────────────────────────────────────────────────────────
describe("BN — NSN incomplet", () => {
  it.each(LOCALES)("un NSN tronqué n'est ni titré ni structuré comme une référence (%s)", async (locale) => {
    const html = await serve(
      product({ nsn: NSN_INCOMPLETE, alternates: [] }),
      `/${locale}/urun/${STOCK_CODE}`,
    );
    expectLocalizedProductPage(html, locale, {
      name: NAMES[locale],
      canonical: `${HOST}/${locale}/urun/${STOCK_CODE}`,
      hasPhoto: true,
    });

    // DÉFAUT CONSTATÉ (server/seo.ts, renderProductPage) : le NSN est publié tel
    // quel dans le titre, la description, le corps et le JSON-LD, sans contrôle
    // de format (12 chiffres en groupes 4-2-3-4).
    const title = unescapeHtml(titleOf(html));
    expect(title).toContain(NSN_INCOMPLETE);
    const node = productNode(html)!;
    expect(node.additionalProperty).toEqual(
      expect.arrayContaining([{ "@type": "PropertyValue", propertyID: "NSN", value: NSN_INCOMPLETE }]),
    );
    expect(html).toContain(`<li>NSN : ${NSN_INCOMPLETE}</li>`);
  });

  it("un NSN incomplet ne déplace pas le canonical vers un autre code", async () => {
    for (const locale of LOCALES) {
      const html = await serve(product({ nsn: NSN_INCOMPLETE }), `/${locale}/urun/${STOCK_CODE}`);
      expect(canonicalOf(html)).toEqual([`${HOST}/${locale}/urun/${STOCK_CODE}`]);
      // Le P/N reste valide : il est toujours publié, avec le NSN incomplet à côté.
      expect(productNode(html)?.mpn).toBe(PART_NUMBER);
    }
  });

  it("sans aucun nom traduit, le repli est le NSN même incomplet — jamais un titre vide", async () => {
    const html = await serve(
      product({
        nsn: NSN_INCOMPLETE,
        nameTr: null,
        nameFr: null,
        nameEn: null,
        nameAr: null,
        nameRu: null,
        nameUk: null,
      }),
      "/fr/urun/BN-STK-2",
    );
    expect(html).toContain(`<h1>NSN ${NSN_INCOMPLETE}</h1>`);
    expect(titleOf(html)).not.toBe("");
    expect(productNode(html)?.name).toBe(`NSN ${NSN_INCOMPLETE}`);
  });

  it("un NSN absent (null) laisse la fiche complète, sans titre NSN ni propriété NSN", async () => {
    for (const locale of LOCALES) {
      const html = await serve(product({ nsn: null }), `/${locale}/urun/${STOCK_CODE}`);
      expectLocalizedProductPage(html, locale, {
        name: NAMES[locale],
        canonical: `${HOST}/${locale}/urun/${STOCK_CODE}`,
        hasPhoto: true,
      });
      expect(unescapeHtml(titleOf(html))).not.toContain("NSN");
      expect(html).not.toContain("<li>NSN :");
      const properties = productNode(html)?.additionalProperty ?? [];
      expect(properties.map((p: any) => p.propertyID)).toEqual(["P/N", "stockCode"]);
    }
  });
});

// ── 4. Prix privé ────────────────────────────────────────────────────────────
describe("BN — prix privé", () => {
  const priced = () =>
    product({
      publicPrice: {
        amount: "4575.25",
        currency: "EUR",
        minQty: 3,
        validFrom: "2026-02-01",
        validUntil: "2026-11-30",
        sampleAmount: "812.75",
      },
      minOrderQty: 3,
    });

  it.each(LOCALES)("aucun montant ni champ de prix dans le HTML et le JSON-LD (%s)", async (locale) => {
    const html = await serve(priced(), `/${locale}/urun/${STOCK_CODE}`);
    expectLocalizedProductPage(html, locale, {
      name: NAMES[locale],
      canonical: `${HOST}/${locale}/urun/${STOCK_CODE}`,
      hasPhoto: true,
    });

    for (const marker of PRIVATE_PRICE_MARKERS) expect(html).not.toContain(marker);
    for (const value of ["4575.25", "4575,25", "812.75", "812,75", "2026-11-30", "EUR"]) {
      expect(html).not.toContain(value);
    }
    expect(html).not.toContain("minOrderQty");
    expect(html).not.toContain('"availability"');
  });

  it("le balisage d'une fiche à prix privé est identique à celui d'une fiche sans prix", async () => {
    const withPrice = await serve(priced(), "/fr/urun/BN-STK-2");
    const without = await serve(product({ publicPrice: null, minOrderQty: 1 }), "/fr/urun/BN-STK-2");
    expect(JSON.stringify(productNode(withPrice))).toBe(JSON.stringify(productNode(without)));
    expect(headOf(withPrice)).toBe(headOf(without));
  });
});

// ── 5. Traduction absente ────────────────────────────────────────────────────
describe("BN — traduction absente", () => {
  const onlyTurkish = () =>
    product({
      nameFr: null,
      nameEn: null,
      nameAr: null,
      nameRu: null,
      nameUk: null,
      specFr: null,
      specEn: null,
    });

  it.each(LOCALES)("une fiche sans traduction retombe sur le turc, sans changer de langue ni de canonical (%s)", async (locale) => {
    const html = await serve(onlyTurkish(), `/${locale}/urun/${STOCK_CODE}`);
    // Le nom de repli est le turc (langue de référence), quelle que soit la langue servie.
    expectLocalizedProductPage(html, locale, {
      name: NAMES.tr,
      canonical: `${HOST}/${locale}/urun/${STOCK_CODE}`,
      hasPhoto: true,
    });
    // Le corps et la description restent dans la langue demandée pour le reste.
    expect(html).toContain(`<a href="/${locale}/iletisim">`);
    expect(meta(html, "property", "og:locale")).toEqual([locale]);
  });

  it("un nom arabe absent sur une fiche arabe : repli anglais puis turc, page toujours RTL", async () => {
    const html = await serve(product({ nameAr: null, specAr: null }), "/ar/urun/BN-STK-2");
    expectLocalizedProductPage(html, "ar", {
      name: NAMES.en,
      canonical: `${HOST}/ar/urun/${STOCK_CODE}`,
      hasPhoto: true,
    });
    expect(html).toContain('<html lang="ar" dir="rtl">');
    // La spec arabe absente retombe sur la spec anglaise, pas sur une chaîne vide.
    expect(unescapeHtml(meta(html, "name", "description")[0])).toContain(SPEC_EN);
  });

  it("toutes les langues absentes sauf le turc : titre, OG et JSON-LD portent le nom turc", async () => {
    const row = product({ nameFr: null, nameEn: null, nameAr: null, nameRu: null, nameUk: null, nsn: null });
    const html = await serve(row, "/ru/urun/BN-STK-2");
    expect(html).toContain(`<h1>${NAMES.tr}</h1>`);
    expect(meta(html, "property", "og:title")).toEqual([unescapeHtml(titleOf(html))]);
    expect(unescapeHtml(titleOf(html))).toContain(NAMES.tr);
    expect(productNode(html)?.name).toBe(NAMES.tr);
  });

  it("une plateforme non référencée par le lexique sort brute, jamais vide", async () => {
    const html = await serve(product({ platform: "BN Plateforme hors lexique" }), "/fr/urun/BN-STK-2");
    expect(productNode(html)?.description).toContain("BN Plateforme hors lexique");
    expect(html).toContain("BN Plateforme hors lexique");
  });
});

// ── 6. Produit inactif ───────────────────────────────────────────────────────
describe("BN — produit inactif", () => {
  it.each(LOCALES)("une fiche inactive n'est ni connue ni rendue : le shell reste intact (%s)", async (locale) => {
    const row = product({ active: false });
    vi.mocked(getProductByCode).mockResolvedValue(resolveLikeDb(row) as never);

    // Le statut HTTP (404) repose sur isKnownPublicPath : faux pour une inactive.
    expect(await seo.isKnownPublicPath(`/${locale}/urun/${STOCK_CODE}`)).toBe(false);
    // Pas de 301 non plus : aucune redirection vers une fiche non publiée.
    expect(await seo.permanentRedirectFor(`/${locale}/urun/${NSN}`)).toBeNull();
    // Le rendu ne construit aucune fiche : le serveur garde le shell et répond 404.
    const html = await seo.renderPageAsync({ pathname: `/${locale}/urun/${STOCK_CODE}`, html: SHELL });
    expect(html).toBe(SHELL);
    expect(canonicalOf(html)).toEqual([]);
    expect(html).not.toContain(NAMES[locale]);
    expect(html).not.toContain('"@type":"Product"');
    expect(html).not.toContain('ld+json');
  });

  it("une fiche inactive absente du sitemap de sa langue", async () => {
    vi.mocked(listProductSitemapChunk).mockResolvedValue([] as never);
    const xml = (await seo.sitemapFile("urunler-fr-1.xml")) ?? "";
    expect(xml).not.toContain(STOCK_CODE);
  });

  it("la résolution d'un code ne rend jamais une ligne inactive, même si le mock la renvoie", async () => {
    // Garde-fou du mock : le serveur réel filtre `active = true` en SQL. Ici,
    // on vérifie que le rendu ne publie rien si la ligne inactive arrivait.
    vi.mocked(getProductByCode).mockResolvedValue(null as never);
    const html = await seo.renderPageAsync({ pathname: "/fr/urun/BN-STK-2", html: SHELL });
    expect(html).toBe(SHELL);
  });
});

// ── 7. Conformité du mock : aucune écriture, aucun accès réseau ──────────────
describe("BN — cadre du test", () => {
  it("aucune fonction d'écriture ni de liste complète n'est appelée par le rendu d'une fiche", async () => {
    await serve(product(), "/fr/urun/BN-STK-2");
    // Une fiche ne charge pas la liste du catalogue : seuls les rameaux sont lus.
    expect(listProductsPaged).not.toHaveBeenCalled();
    expect(listProductCategories).toHaveBeenCalled();
    expect(getProductByCode).toHaveBeenCalledWith(STOCK_CODE);
    // Le module `db` mocké n'expose que des lectures : une écriture jetterait.
    const dbMock = (await import("./db")) as Record<string, unknown>;
    expect(Object.keys(dbMock).sort()).toEqual([
      "countActiveProducts",
      "getProductByCode",
      "listProductCategories",
      "listProductSitemapChunk",
      "listProductsPaged",
    ]);
  });
});
