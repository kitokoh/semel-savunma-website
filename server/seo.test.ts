import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// `./cms` importe le driver réel (`./_core/db`), qui exige DATABASE_URL au
// chargement. On le mocke : ce fichier teste le rendu et les listes de routes,
// pas la base.
vi.mock("./_core/db", () => ({ db: {}, atomic: vi.fn(), closeDb: vi.fn() }));

vi.mock("./db", () => ({
  getProductByCode: vi.fn(async () => null),
  listProductSitemapChunk: vi.fn(async () => []),
  countActiveProducts: vi.fn(async () => 0),
  listProductsPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 24 })),
  listProductCategories: vi.fn(async () => []),
}));

const {
  getProductByCode,
  listProductsPaged,
  listProductCategories,
  listProductSitemapChunk,
  countActiveProducts,
} = await import("./db");
// Lexique de plateformes : mock deterministe pour tester la traduction de la
// plateforme dans le HTML serveur.
vi.mock("./catalogue-terminologie", () => ({
  loadCatalogueLexicon: vi.fn(async () => ({
    terms: new Map(),
    platforms: [
      { source: "Diğer Ürünler", nameTr: "Diğer Ürünler", nameFr: "Autres produits", nameEn: "Other Products", nameAr: "منتجات أخرى", nameRu: "Прочие изделия", nameUk: "Інші вироби" },
    ],
    types: [],
    loadedAt: new Date(),
  })),
  invalidateCatalogueLexicon: vi.fn(),
}));

const seo = await import("./seo");

beforeEach(() => {
  vi.clearAllMocks();
  // Le sitemap a un cache de 10 min : on le vide pour que chaque test lise
  // l'état des mocks qu'il vient de poser.
  seo.invalidateSitemapCache();
  vi.mocked(getProductByCode).mockResolvedValue(null);
  vi.mocked(listProductSitemapChunk).mockResolvedValue([]);
  vi.mocked(countActiveProducts).mockResolvedValue(0);
  vi.mocked(listProductsPaged).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 24 });
  vi.mocked(listProductCategories).mockResolvedValue([]);
});

/** Override SEO d'un chemin, tel qu'une ligne de `site_pages` éditée dans l'admin. */
const override = (path: string, locale: string, value: { title?: string; description?: string }) =>
  ({ [path]: { [locale]: value } }) as never;

// Le 404 de production venait d'ici : `isKnownPublicPath` ne connaissait que
// les 5 routes de ROUTES, donc toute fiche produit, page institutionnelle ou
// page légale répondait 404 alors que React l'affichait.
describe("isKnownPublicPath", () => {
  it.each([
    "/tr",
    "/fr/urunler",
    "/tr/iletisim",
    "/tr/iletisim-formu",
    "/tr/iade-ve-iptal-formu",
    "/tr/kurumsal",
    "/tr/kurumsal/arge",
    "/fr/kurumsal/sertifikalar",
    "/tr/yasal/kisisel-veriler-politikasi",
    "/ar/yasal/iptal-ve-iade",
    "/kategoriler", // ancienne adresse du site d'origine, redirigée côté client
  ])("reconnaît la page publique %s", async (url) => {
    expect(await seo.isKnownPublicPath(url)).toBe(true);
  });

  it.each([
    "/tr/route-qui-nexiste-pas",
    "/tr/kurumsal/inconnu",
    "/tr/yasal/inconnu",
    "/tr/urun/0000-00-000-0000",
  ])("refuse 404 sur %s", async (url) => {
    expect(await seo.isKnownPublicPath(url)).toBe(false);
  });

  it("valide un code de catalogue contre la base", async () => {
    vi.mocked(getProductByCode).mockResolvedValue({ code: "5945007687083" } as never);

    expect(await seo.isKnownPublicPath("/tr/urun/5945007687083")).toBe(true);
    expect(getProductByCode).toHaveBeenCalledWith("5945007687083");
  });

  it("ne transforme pas une panne de base en faux 404", async () => {
    vi.mocked(getProductByCode).mockRejectedValue(new Error("database down"));

    expect(await seo.isKnownPublicPath("/fr/urun/STK-1")).toBe(true);
  });
});

// Anciennes adresses et variantes de fiche : un 301 dit à Google quelle URL
// garde, là où la redirection en JS laissait un 200 vide.
describe("redirections permanentes", () => {
  it("envoie une ancienne adresse vers la page de reprise, sous la langue demandée", async () => {
    expect(await seo.permanentRedirectFor("/sayfa/ar-ge")).toBe("/tr/kurumsal/arge");
    expect(await seo.permanentRedirectFor("/fr/kategoriler")).toBe("/fr/urunler");
    expect(await seo.permanentRedirectFor("/sayfalar/")).toBe("/tr/kurumsal");
  });

  it("redirige les anciennes URL de catégorie et de marque", async () => {
    expect(await seo.permanentRedirectFor("/kategori/m-1117-serisi")).toBe("/tr/urunler?kategori=m-1117-serisi");
    expect(await seo.permanentRedirectFor("/en/kategori/5-ton")).toBe("/en/urunler?kategori=5-ton");
    expect(await seo.permanentRedirectFor("/marka/mes-savunma")).toBe("/tr/kurumsal");
  });

  it("ne redirige ni une URL déjà bonne, ni une adresse inconnue", async () => {
    expect(await seo.permanentRedirectFor("/fr/urunler")).toBeNull();
    expect(await seo.permanentRedirectFor("/sayfa/inconnu")).toBeNull();
  });

  it("redirige une fiche atteinte par son NSN vers son code stock", async () => {
    vi.mocked(getProductByCode).mockResolvedValue({
      code: "5945-00-768-7083",
      stockCode: "STK-1",
      nsn: "2530-01-412-7788",
    } as never);

    expect(await seo.permanentRedirectFor("/en/urun/2530-01-412-7788")).toBe("/en/urun/STK-1");
    expect(await seo.permanentRedirectFor("/en/urun/STK-1")).toBeNull();
  });
});

// L'index et les fichiers qu'il déclare : un fichier par langue et par nature
// de page, pour que Search Console lise « page produit », « article » et
// « page fixe » séparément — et pour rester sous la limite de 50 000 URL par
// fichier quand le catalogue grandira.
describe("sitemap", () => {
  const PRODUCTS = [
    { code: "A-1", stockCode: "STK-1", updatedAt: new Date("2026-11-20T08:00:00.000Z") },
    { code: "B-2", stockCode: null, updatedAt: new Date("2026-11-21T08:00:00.000Z") },
  ];

  const locs = (xml: string) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

  it("l'index déclare un fichier par langue et par nature de page", async () => {
    const xml = await seo.sitemapXml();

    expect(xml).toContain("<sitemapindex");
    const listed = locs(xml);
    for (const locale of ["tr", "fr", "en", "ar", "ru", "uk"]) {
      expect(listed).toContain(`https://semelsavunma.com/sitemap-xml/pages-${locale}.xml`);
      expect(listed).toContain(`https://semelsavunma.com/sitemap-xml/kurumsal-${locale}.xml`);
      expect(listed).toContain(`https://semelsavunma.com/sitemap-xml/yasal-${locale}.xml`);
      expect(listed).toContain(`https://semelsavunma.com/sitemap-xml/blog-${locale}.xml`);
      expect(listed).toContain(`https://semelsavunma.com/sitemap-xml/urunler-${locale}-1.xml`);
    }
    // Aucun fichier annoncé deux fois, et l'index ne liste que des fichiers servis.
    expect(new Set(listed).size).toBe(listed.length);
    expect(xml).not.toContain("<url>");
  });

  it("chaque fichier de langue ne contient que sa langue, avec ses alternates", async () => {
    vi.mocked(listProductSitemapChunk).mockResolvedValue(PRODUCTS);

    const fr = await seo.sitemapFile("pages-fr.xml");
    expect(fr).toContain("<loc>https://semelsavunma.com/fr</loc>");
    expect(fr).not.toContain("<loc>https://semelsavunma.com/tr</loc>");
    // Les alternates restent déclarés : une seule langue par fichier, toutes les
    // versions connues de chaque page.
    expect(fr).toContain('hreflang="tr" href="https://semelsavunma.com/tr"');

    const tr = await seo.sitemapFile("pages-tr.xml");
    expect(tr).toContain("<loc>https://semelsavunma.com/tr/urunler</loc>");
    expect(tr).toContain("<loc>https://semelsavunma.com/tr/iletisim-formu</loc>");
    expect(tr).not.toContain("<loc>https://semelsavunma.com/fr/urunler</loc>");
  });

  it("le catalogue est découpé par langue, avec le code stock quand il existe", async () => {
    vi.mocked(listProductSitemapChunk).mockResolvedValue(PRODUCTS);

    const xml = await seo.sitemapFile("urunler-ru-1.xml");
    expect(xml).toContain("<loc>https://semelsavunma.com/ru/urun/STK-1</loc>");
    expect(xml).toContain("<loc>https://semelsavunma.com/ru/urun/B-2</loc>"); // repli sur le code
    expect(xml).not.toContain("/ru/urun/STK-1</loc>\n    <lastmod></lastmod>\n  </url>\n  <url>\n    <loc>https://semelsavunma.com/tr");
    expect(xml).toContain("<lastmod>2026-11-20T08:00:00.000Z</lastmod>");
    // Une tranche se lit à son décalage : la 2e commence après 7 000 fiches.
    expect(listProductSitemapChunk).toHaveBeenCalledWith(0, 7_000);
    await seo.sitemapFile("urunler-ru-2.xml");
    expect(listProductSitemapChunk).toHaveBeenCalledWith(7_000, 7_000);
  });

  it("au-delà de 7 000 fiches, l'index annonce plusieurs tranches par langue", async () => {
    vi.mocked(countActiveProducts).mockResolvedValue(15_000);
    const listed = locs(await seo.sitemapXml());
    expect(listed).toContain("https://semelsavunma.com/sitemap-xml/urunler-tr-3.xml");
    expect(listed).not.toContain("https://semelsavunma.com/sitemap-xml/urunler-tr-4.xml");
  });

  it("déclare les pages institutionnelles et légales dans les six langues", async () => {
    const institutionnel = await seo.sitemapFile("kurumsal-ar.xml");
    expect(institutionnel).toContain("<loc>https://semelsavunma.com/ar/kurumsal/arge</loc>");
    expect(institutionnel).toContain(
      'hreflang="x-default" href="https://semelsavunma.com/tr/kurumsal/arge"',
    );

    const legal = await seo.sitemapFile("yasal-en.xml");
    expect(legal).toContain("<loc>https://semelsavunma.com/en/yasal/mesafeli-satis-sozlesmesi</loc>");
    expect(legal).toContain(
      'hreflang="x-default" href="https://semelsavunma.com/fr/yasal/gizlilik-ve-guvenlik"',
    );
  });

  it("refuse un nom de fichier inconnu plutôt que de servir du vide", async () => {
    expect(await seo.sitemapFile("nimporte-quoi.xml")).toBeNull();
    expect(await seo.sitemapFile("pages-zz.xml")).toBeNull();
    expect(await seo.sitemapFile("urunler-tr-0.xml")).toBeNull();
  });

  it("liste toutes les URL du site, sans doublon", async () => {
    vi.mocked(listProductSitemapChunk).mockResolvedValue(PRODUCTS);
    const urls = await seo.sitemapUrls();
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toContain("https://semelsavunma.com/fr/urunler");
    expect(urls).toContain("https://semelsavunma.com/uk/urun/STK-1");
    expect(urls).toContain("https://semelsavunma.com/en/yasal/gizlilik-ve-guvenlik");
  });

  // Le cache de 10 min porte sur le XML, pas sur les dates : une écriture le
  // vide, donc la nouvelle date de mise à jour sort immédiatement.
  it("n'est pas figé par le cache de 10 minutes", async () => {
    vi.mocked(listProductSitemapChunk).mockResolvedValue([
      { code: "A-1", stockCode: "STK-1", updatedAt: new Date("2026-01-02T03:04:05.000Z") },
    ]);
    const before = await seo.sitemapFile("urunler-tr-1.xml");
    expect(before).toContain("<lastmod>2026-01-02T03:04:05.000Z</lastmod>");

    vi.mocked(listProductSitemapChunk).mockResolvedValue([
      { code: "A-1", stockCode: "STK-1", updatedAt: new Date("2026-12-08T09:30:00.000Z") },
    ]);
    // Servi depuis le cache court : les dates ne sont pas recalculées à chaque
    // requête, c'est le prix assumé des 10 minutes.
    expect(await seo.sitemapFile("urunler-tr-1.xml")).toBe(before);

    seo.invalidateSitemapCache();
    expect(await seo.sitemapFile("urunler-tr-1.xml")).toContain(
      "<lastmod>2026-12-08T09:30:00.000Z</lastmod>",
    );
  });
});

// Sans ce rendu, les 3 500 fiches répondaient 200 avec le titre générique de
// l'index : mille pages identiques pour Google.
describe("fiche produit", () => {
  const SHELL = '<html><head><title>app</title></head><body><div id="root"></div></body></html>';

  const product = (overrides: Record<string, unknown>) =>
    ({
      code: "5945-00-768-7083",
      nsn: "5945-00-768-7083",
      partNumber: "12713754",
      stockCode: "STK-42",
      platform: "M939 / HMMWV",
      nameFr: "Relais électromagnétique",
      nameTr: "Elektromanyetik röle",
      nameEn: null,
      nameAr: "مرحل",
      nameRu: null,
      nameUk: null,
      specFr: "24 V DC · boîtier étanche",
      specTr: null,
      specEn: null,
      specAr: null,
      specRu: null,
      imageKey: "/images/components.jpg",
      ...overrides,
    }) as never;

  it("uses one square product JPEG for chats, preserving the original and the canonical URL", async () => {
    const id = "4ef77fcb-7f0b-4826-868e-c0414c122b86";
    vi.mocked(getProductByCode).mockResolvedValue(product({imageKey:"/media/"+id}));
    const html=await seo.renderPageAsync({pathname:"/tr/urun/STK-42",html:SHELL});
    expect(html.match(/property="og:image"/g)).toHaveLength(1);
    const url="https://semelsavunma.com/media/share-"+id+".jpg";
    expect(html).toContain('property="og:image" content="'+url+'"');
    expect(html).toContain('name="twitter:image" content="'+url+'"');
    expect(html).toContain('property="og:image:width" content="900"');
    expect(html).toContain('property="og:image:height" content="900"');
    expect(html).toContain('property="og:url" content="https://semelsavunma.com/tr/urun/STK-42"');
    expect(html).toContain('<img src="https://semelsavunma.com/media/'+id+'"');
  });

  it("does not offer the logo alongside a static part or publish private media", async () => {
    for (const [image,expected] of [
      ["/images/products/part.jpg","/images/products/part.jpg"],
      ["/media/order-photo-123","/images/components.jpg"],
      [null,"/images/components.jpg"],
    ]){
      seo.invalidateSitemapCache();
      vi.mocked(getProductByCode).mockResolvedValue(product({imageKey:image}));
      const html=await seo.renderPageAsync({pathname:"/en/urun/STK-42",html:SHELL});
      expect(html.match(/property="og:image"/g)).toHaveLength(1);
      expect(html).toContain('property="og:image" content="https://semelsavunma.com'+expected+'"');
      expect(html).not.toContain("og:image:width");
      expect(html).not.toContain("order-photo-123");
    }
  });

  it("titre, description, canonical et JSON-LD viennent de la base", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product({}));

    // URL héritée, résolue vers la fiche par son NSN.
    const html = await seo.renderPageAsync({
      pathname: "/fr/urun/relais-nsn-5945-00-768-7083",
      html: SHELL,
    });

    // Titre borné à 60 caractères : le nom est raccourci au mot entier, le NSN
    // et la marque restent lisibles en entier.
    expect(html).toContain("<title>Relais — NSN 5945-00-768-7083 | Semel Savunma</title>");
    expect(html).toContain('content="Relais électromagnétique · 24 V DC · boîtier étanche');
    // Canonical : le code stock, pas l'ancienne adresse ni le NSN.
    expect(html).toContain('rel="canonical" href="https://semelsavunma.com/fr/urun/STK-42"');
    expect(html).toContain('hreflang="ru" href="https://semelsavunma.com/ru/urun/STK-42"');
    expect(html).toContain('"@type":"Product"');
    expect(html).toContain('"sku":"5945-00-768-7083"');
    expect(html).toContain('"mpn":"12713754"');
    expect(html).toContain('"propertyID":"NSN"');
    expect(html).not.toContain('"price":"0"');
    expect(html).not.toContain('"availability":"https://schema.org/InStock"');
    expect(html).not.toContain('"offers":');
    expect(html).toContain("<h1>Relais électromagnétique</h1>");
    // Le titre générique du shell a bien été retiré.
    expect(html).not.toContain("<title>app</title>");
  });

  it("keeps a crawlable product name when all localized names are missing", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product({
      nameFr: null, nameTr: null, nameEn: null, nameAr: null, nameRu: null, nameUk: null,
    }));
    const html = await seo.renderPageAsync({ pathname: "/fr/urun/STK-42", html: SHELL });
    expect(html).toContain("<h1>NSN 5945-00-768-7083</h1>");
    expect(html).toContain('"name":"NSN 5945-00-768-7083"');
    expect(html).toContain('name="description" content="NSN 5945-00-768-7083');
  });

  it("publishes the Ukrainian name, canonical and Product markup on the UK page", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product({
      stockCode: "STK-45",
      nameUk: "Електромагнітне реле",
      nameRu: "Электромагнитное реле",
    }));

    const html = await seo.renderPageAsync({ pathname: "/uk/urun/STK-45", html: SHELL });

    expect(html).toContain('<html lang="uk" dir="ltr">');
    expect(html).toContain("<h1>Електромагнітне реле</h1>");
    expect(html).toContain('rel="canonical" href="https://semelsavunma.com/uk/urun/STK-45"');
    expect(html).toContain('hreflang="uk" href="https://semelsavunma.com/uk/urun/STK-45"');
    expect(html).toContain('"@type":"Product"');
    expect(html).toContain('"name":"Електромагнітне реле"');
    expect(html).toContain('name="description" content="Електромагнітне реле');
  });

  it("replie le nom sur l'anglais puis le turc, comme le client", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product({ stockCode: "STK-43" }));

    const html = await seo.renderPageAsync({ pathname: "/en/urun/STK-43", html: SHELL });

    expect(html).toContain("<title>Elektromanyetik röle — NSN 5945-00-768-7083 | Semel Savunma</title>");
    expect(html).toContain('rel="canonical" href="https://semelsavunma.com/en/urun/STK-43"');
  });

  it("traduit la plateforme turque dans une page étrangère", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product({
      platform: "Diğer Ürünler",
      stockCode: "STK-44",
    }));

    const html = await seo.renderPageAsync({ pathname: "/en/urun/STK-44", html: SHELL });

    // « Diğer Ürünler » ne doit plus sortir en turc dans la page anglaise.
    expect(html).toContain("Other Products");
    expect(html).not.toContain("Diğer Ürünler");
  });

  it("laisse le shell intact pour un code inconnu (le serveur répond 404)", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(null);

    const html = await seo.renderPageAsync({ pathname: "/tr/urun/INCONNU-9", html: SHELL });

    expect(html).toBe(SHELL);
  });

  it("borne le titre à 60 caractères même avec un NSN anomalement long", async () => {
    const longNsn = "5945-00-768-7083-EXTREMEMENT-LONG-000000000000000000000000000000";
    vi.mocked(getProductByCode).mockResolvedValue(product({
      nameFr: "Relais électromagnétique de commande auxiliaire pour engin blindé",
      nsn: longNsn,
    }));

    const html = await seo.renderPageAsync({ pathname: "/fr/urun/STK-42", html: SHELL });
    const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? "";

    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toContain(longNsn.slice(0, 40));
  });

  it("ne prête pas le nom de la pièce à une illustration générique et rend un fil d'Ariane", async () => {
    vi.mocked(getProductByCode).mockResolvedValue(product({ imageKey: "/images/components.jpg" }));

    const html = await seo.renderPageAsync({ pathname: "/fr/urun/STK-42", html: SHELL });

    expect(html).not.toContain('<img src="https://semelsavunma.com/images/components.jpg" alt=');
    expect(html).not.toContain('property="og:image:alt"');
    expect(html).not.toContain('"image":"https://semelsavunma.com/images/components.jpg"');
    expect(html).toContain('<nav aria-label="Produits"><a href="https://semelsavunma.com/fr">Accueil</a> › ');
    expect(html).toContain('<a href="https://semelsavunma.com/fr/urunler">Produits</a>');
  });
});

// Ces pages étaient dans le sitemap mais recevaient le shell générique :
// titre « App », pas de description ni de canonical. Leur contenu est rédigé en
// TR / FR / AR / EN ; le russe reprend le repli du client et est canonisé sur la
// langue réellement servie.
describe("pages institutionnelles et légales", () => {
  const SHELL = '<html><head><title>app</title></head><body><div id="root"></div></body></html>';

  it("institutionnel : titre, description, canonical et hreflang depuis le contenu", async () => {
    const html = await seo.renderPageAsync({ pathname: "/fr/kurumsal/arge", html: SHELL });

    expect(html).toContain("R&amp;D — Du besoin à la solution");
    expect(html).toContain('content="Nous menons des travaux de R&amp;D à Konya');
    expect(html).toContain('rel="canonical" href="https://semelsavunma.com/fr/kurumsal/arge"');
    expect(html).toContain('hreflang="ar" href="https://semelsavunma.com/ar/kurumsal/arge"');
    expect(html).toContain('hreflang="x-default" href="https://semelsavunma.com/tr/kurumsal/arge"');
    // Les cinq langues sont rédigées : le russe a sa variante.
    expect(html).toContain('hreflang="en" href="https://semelsavunma.com/en/kurumsal/arge"');
    expect(html).toContain('hreflang="ru" href="https://semelsavunma.com/ru/kurumsal/arge"');
    expect(html).toContain('<h1>Du besoin à la solution. Par l&#39;ingénierie locale.</h1>');
    expect(html).toContain('"@type":"WebPage"');
    expect(html).not.toContain("<title>app</title>");
  });

  it("institutionnel : le russe sert sa propre page, canonisée sur /ru", async () => {
    const html = await seo.renderPageAsync({ pathname: "/ru/kurumsal/tedarik", html: SHELL });

    expect(html).toContain('<html lang="ru" dir="ltr">');
    expect(html).toContain('rel="canonical" href="https://semelsavunma.com/ru/kurumsal/tedarik"');
    // Page RU « tedarik », pas la page 1 du tableau (ar-ge).
    expect(html).toContain("<h1>Чтобы найти нужную деталь, начните с точного описания.</h1>");
  });

  it.each(["fr", "tr", "en", "ar", "ru", "uk"])("publishes the working contact address in %s", async (lang) => {
    for (const path of ["iletisim", "yasal/kisisel-veriler-politikasi", "yasal/mesafeli-satis-sozlesmesi"]) {
      const html = await seo.renderPageAsync({ pathname: `/${lang}/${path}`, html: SHELL });
      expect(html).toContain("info@semelsavunma.com.tr");
      expect(html).not.toMatch(/info@semelsavunma\.com(?!\.tr)|\.com\.tr\.tr/iu);
    }
  });

  it("légal : titre, description, canonical et corps complet depuis le contenu", async () => {
    const html = await seo.renderPageAsync({ pathname: "/tr/yasal/mesafeli-satis-sozlesmesi", html: SHELL });

    expect(html).toContain("<title>Mesafeli Satış Sözleşmesi — Semel Savunma</title>");
    expect(html).toContain("Mesafeli olarak verilen siparişlere uygulanan genel sözleşme koşulları");
    expect(html).toContain(
      'rel="canonical" href="https://semelsavunma.com/tr/yasal/mesafeli-satis-sozlesmesi"',
    );
    expect(html).toContain('hreflang="fr" href="https://semelsavunma.com/fr/yasal/mesafeli-satis-sozlesmesi"');
    expect(html).toContain("<h2>1. Taraflar ve kapsam</h2>");
    expect(html).not.toContain("<title>app</title>");
  });

  it("légal : le russe sert le texte russe et le canonise sur /ru", async () => {
    const html = await seo.renderPageAsync({ pathname: "/ru/yasal/gizlilik-ve-guvenlik", html: SHELL });

    expect(html).toContain('<html lang="ru" dir="ltr">');
    expect(html).toContain("<title>Конфиденциальность и безопасность — Semel Savunma</title>");
    expect(html).toContain('rel="canonical" href="https://semelsavunma.com/ru/yasal/gizlilik-ve-guvenlik"');
    // x-default = la langue de repli des pages légales (FR).
    expect(html).toContain(
      'hreflang="x-default" href="https://semelsavunma.com/fr/yasal/gizlilik-ve-guvenlik"',
    );
  });

  it("laisse le shell intact pour un slug inconnu (le serveur répond 404)", async () => {
    // Le contenu du shell ne bouge pas ; seule `<html lang/dir>` suit la langue
    // de l'URL, sinon `/ar/…` arrivait en turc, non inversé.
    const legal = await seo.renderPageAsync({ pathname: "/tr/yasal/inconnu", html: SHELL });
    const institutional = await seo.renderPageAsync({ pathname: "/tr/kurumsal/inconnu", html: SHELL });
    expect(legal).toBe(SHELL.replace("<html>", '<html lang="tr" dir="ltr">'));
    expect(institutional).toBe(SHELL.replace("<html>", '<html lang="tr" dir="ltr">'));
  });

  it("un slug inconnu sous /ar laisse le shell en arabe et inversé", async () => {
    const html = await seo.renderPageAsync({ pathname: "/ar/yasal/inconnu", html: SHELL });
    expect(html).toBe(SHELL.replace("<html>", '<html lang="ar" dir="rtl">'));
  });

  // Ce que l'éditeur saisit dans Admin → Pages prime sur le texte du code,
  // comme pour les pages fixes.
  it("institutionnel : le titre et la description de l'admin remplacent ceux du code", async () => {
    const html = await seo.renderPage(
      { pathname: "/fr/kurumsal/arge", html: SHELL },
      override("/kurumsal/arge", "fr", { title: "TITRE ADMIN", description: "DESCRIPTION ADMIN" }),
    );

    expect(html).toContain("<title>TITRE ADMIN</title>");
    expect(html).toContain('content="DESCRIPTION ADMIN"');
    // Titre retenu aussi dans les données structurées.
    expect(html).toContain('"name":"TITRE ADMIN"');
  });

  it("institutionnel : le russe lit l'override de sa propre langue", async () => {
    const html = await seo.renderPage(
      { pathname: "/ru/kurumsal/tedarik", html: SHELL },
      override("/kurumsal/tedarik", "ru", { title: "ЗАГОЛОВОК АДМИН" }),
    );

    // La page RU sert le texte RU : c'est donc l'override RU qui s'applique.
    expect(html).toContain("<title>ЗАГОЛОВОК АДМИН</title>");
  });

  it("légal : le titre de l'admin s'applique, une description vide retombe sur l'intro", async () => {
    const html = await seo.renderPage(
      { pathname: "/tr/yasal/gizlilik-ve-guvenlik", html: SHELL },
      override("/yasal/gizlilik-ve-guvenlik", "tr", { title: "TITRE LÉGAL ADMIN", description: "  " }),
    );

    expect(html).toContain("<title>TITRE LÉGAL ADMIN</title>");
    expect(html).toContain('content="Bu sitede uygulanan bilgi paylaşımı');
  });
});

describe("pages fixes", () => {
  const SHELL = '<html><head><title>app</title></head><body><div id="root"></div></body></html>';

  it("le titre SEO de l'admin remplace celui codé pour le chemin de la page", async () => {
    const html = await seo.renderPage(
      { pathname: "/fr/urunler", html: SHELL },
      override("/urunler", "fr", { title: "CATALOGUE ADMIN" }),
    );

    expect(html).toContain("<title>CATALOGUE ADMIN</title>");
  });

  // Sans ces liens, le HTML de /urunler ne mène à aucune fiche : le catalogue
  // n'était atteignable que par le sitemap.
  it("/urunler pré-rend la première page du catalogue et les rameaux", async () => {
    vi.mocked(listProductsPaged).mockResolvedValue({
      items: [
        {
          code: "5945-00-768-7083",
          stockCode: "STK-9",
          nsn: "2530-01-412-7788",
          nameFr: "Vanne de régulation",
          nameTr: "Vana",
          nameEn: null,
          nameAr: "صمام",
          nameRu: null,
          nameUk: null,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 24,
    } as never);
    vi.mocked(listProductCategories).mockResolvedValue([
      { slug: "m-1117-serisi", nameFr: "Série M-1117", nameTr: "M-1117 Serisi", nameAr: "سلسلة" },
    ] as never);

    const html = await seo.renderPageAsync({ pathname: "/fr/urunler", html: SHELL });

    expect(html).toContain('href="/fr/urun/STK-9"');
    expect(html).toContain("Vanne de régulation");
    expect(html).toContain('href="/fr/urunler?kategori=m-1117-serisi"');
    expect(html).toContain("Série M-1117");
  });
});

// Le balisage doit dire la même chose que la page : une FAQ déclarée sans
// texte, ou une offre sans prix inventé, trompent les moteurs de réponse.
describe("données structurées", () => {
  const SHELL = '<html><head><title>app</title></head><body><div id="root"></div></body></html>';

  const graphOf = (html: string): { "@graph": Record<string, unknown>[] } => {
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    return JSON.parse(match?.[1] ?? "{}");
  };

  it("l'accueil déclare une FAQ dont les réponses sont traduites", async () => {
    const html = await seo.renderPageAsync({ pathname: "/fr", html: SHELL });
    const faq = graphOf(html)["@graph"].find((n) => n["@type"] === "FAQPage") as
      | { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }
      | undefined;

    expect(faq).toBeDefined();
    expect(faq!.mainEntity.length).toBeGreaterThanOrEqual(3);
    for (const q of faq!.mainEntity) {
      expect(q.name.trim().length).toBeGreaterThan(10);
      expect(q.acceptedAnswer.text.trim().length).toBeGreaterThan(20);
      // Jamais la clé brute : une traduction manquante s'afficherait telle quelle.
      expect(q.name).not.toContain("seo.");
      expect(q.acceptedAnswer.text).not.toContain("detail.");
    }
  });

  it("garde le splash de marque au-dessus du HTML rendu jusqu'au montage React", async () => {
    const shell = '<html><head><title>app</title></head><body><div id="root"><div id="semel-boot"><div><span></span></div></div></div></body></html>';
    const html = await seo.renderPageAsync({ pathname: "/fr", html: shell });
    expect(html.indexOf('id="semel-boot"')).toBeLessThan(html.indexOf("<h1"));
    expect(html).toContain('id="semel-boot-label">Chargement…</span>');
  });

  it("écrit le splash de chargement dans la langue de l'URL", async () => {
    const shell = '<html><head><title>app</title></head><body><div id="root"><div id="semel-boot"><div><span></span></div></div></div></body></html>';
    const ar = await seo.renderPageAsync({ pathname: "/ar", html: shell });
    const uk = await seo.renderPageAsync({ pathname: "/uk", html: shell });
    expect(ar).toContain('id="semel-boot-label">جارٍ التحميل…</span>');
    expect(ar).not.toContain("Yükleniyor");
    expect(uk).toContain('id="semel-boot-label">Завантаження…</span>');
  });

  it("le catalogue est déclaré comme une collection de la bonne langue", async () => {
    const html = await seo.renderPageAsync({ pathname: "/tr/urunler", html: SHELL });
    const page = graphOf(html)["@graph"].find((n) => n["@type"] === "CollectionPage") as
      | { inLanguage: string; url: string }
      | undefined;

    expect(page?.inLanguage).toBe("tr");
    expect(page?.url).toContain("/tr/urunler");
  });

  it("l'accueil ne déclare ni collection ni offre de produit", async () => {
    const graph = graphOf(await seo.renderPageAsync({ pathname: "/fr", html: SHELL }))["@graph"];
    expect(graph.some((n) => n["@type"] === "CollectionPage")).toBe(false);
    expect(graph.some((n) => n["@type"] === "Product")).toBe(false);
  });

  it("déclare le site et sa recherche catalogue sur l'accueil", async () => {
    const graph = graphOf(await seo.renderPageAsync({ pathname: "/fr", html: SHELL }))["@graph"];
    const website = graph.find((node) => node["@type"] === "WebSite");
    expect(website?.url).toBe(seo.SITE_URL);
    expect(website?.potentialAction).toMatchObject({
      "@type": "SearchAction",
      target: { urlTemplate: expect.stringContaining("/fr/urunler?q={search_term_string}") },
    });
  });
});

// robots.txt et llms.txt sont la porte d'entrée des moteurs et des IA : une
// faute ici retire le site des réponses générées.
describe("vérification du domaine", () => {
  it("publishes safe verification tokens and rejects markup", () => {
    const html = seo.verificationMeta({
      googleVerification: "abcDEF123_-",
      bingVerification: 'abc" /><script>alert(1)</script>',
    });
    expect(html).toContain('<meta name="google-site-verification" content="abcDEF123_-" />');
    expect(html).not.toContain("msvalidate.01");
    expect(html).not.toContain("<script>");
    expect(seo.verificationMeta({ googleVerification: "short", bingVerification: "" })).toBe("");
  });
});

describe("robots.txt et llms.txt", () => {
  it("robots.txt interdit les espaces privés et autorise nommément les IA", () => {
    const txt = seo.robotsTxt();
    expect(txt).toContain("Disallow: /admin");
    expect(txt).toContain("Disallow: /hesabim");
    expect(txt).toContain("Disallow: /trpc/");
    for (const bot of ["GPTBot", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "Google-Extended"]) {
      expect(txt).toContain(`User-agent: ${bot}`);
    }
    expect(txt.split("\n").filter((line) => /^sitemap:/i.test(line))).toEqual([
      "Sitemap: https://semelsavunma.com/sitemap-informations.xml",
    ]);
  });

  it.each(["OAI-SearchBot", "Claude-SearchBot"])("limits %s to informational policy URLs", (bot) => {
    const robots = seo.robotsTxt();
    const groups = robots.split(/\r?\n\r?\n/);
    const selected = groups.filter((group) => group.startsWith("User-agent: " + bot + "\n"));
    expect(selected).toHaveLength(1);
    const listed = [...seo.informationalSitemapXml().matchAll(/<loc>(.*?)<\/loc>/g)];
    const rules = selected[0].split("\n").slice(1);
    expect(rules.sort()).toEqual(["Disallow: /", ...listed.map(([, url]) => "Allow: " + new URL(url).pathname + "$")].sort());
    expect(groups).toContain("User-agent: GPTBot\nAllow: /");
    expect(groups).toContain("User-agent: ClaudeBot\nAllow: /");
  });

  it("llms.txt donne le contact, le catalogue et la règle de prix", () => {
    const txt = seo.llmsTxt();
    expect(txt.startsWith("# Semel Savunma")).toBe(true);
    expect(txt).toContain("info@semelsavunma.com.tr ·");
    expect(txt).toContain("Ukrainian (uk)");
    expect(txt).toContain("/en/urunler");
    expect(txt).toContain("/sitemap.xml");
    // La règle commerciale ne doit jamais être omise : pas de prix publiés.
    expect(txt.toLowerCase()).toContain("prices are not published");
  });

  it("llms-full.txt ajoute des informations de catalogue sans promettre prix ou disponibilité", () => {
    const txt = seo.llmsFullTxt();
    expect(txt).toContain("## Public pages and their purpose");
    expect(txt).toContain("## Product reference guidance");
    expect(txt).toContain("Do not infer availability");
    expect(txt).toContain("Prices are not public catalogue data.");
  });
});

describe("corps pré-rendu", () => {
  const SHELL = '<html><head><title>app</title></head><body><div id="root"></div></body></html>';

  it("sert le texte publié dans le CMS, pas celui du dictionnaire", async () => {
    const html = await seo.renderPage({ pathname: "/fr", html: SHELL }, {}, {
      home: { fr: { "hero.title1": "TITRE DEPUIS LE CMS" } },
    });

    expect(html).toContain("TITRE DEPUIS LE CMS");
  });

  it("retombe sur les clés transverses (`global`) puis sur le dictionnaire", async () => {
    const html = await seo.renderPage({ pathname: "/fr", html: SHELL }, {}, {
      global: { fr: { "nav.home": "Accueil CMS" } },
    });

    expect(html).toContain("Accueil CMS");
  });
});

describe("informational page metadata", () => {
  const shell = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
  const host = "https://semelsavunma.com";
  const languages = ["ar", "en", "fr", "ru", "tr", "uk"];
  const slugs = ["gizlilik-ve-guvenlik", "kisisel-veriler-politikasi"];
  const headOf = (html: string) => html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  const canonicals = (head: string) =>
    [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]);

  it.each(languages.flatMap((locale) => slugs.map((slug) => [locale, slug])))(
    "renders one localized canonical with intact hreflang on the real shell for %s/%s",
    async (locale, slug) => {
      const pathname = "/" + locale + "/yasal/" + slug;
      const html = await seo.renderPageAsync({ pathname, html: shell });
      const head = headOf(html);
      const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
      const description = head.match(/<meta name="description" content="([^"]+)"/)?.[1];
      expect(title?.trim().length).toBeGreaterThan(12);
      expect(description?.trim().length).toBeGreaterThan(24);
      expect(canonicals(headOf(shell))).toEqual([host + "/tr"]);
      expect(canonicals(head)).toEqual([host + pathname]);
      expect(head).toContain('rel="alternate icon"');
      for (const alternate of languages) {
        expect(head).toContain('hreflang="' + alternate + '" href="' + host + "/" + alternate + "/yasal/" + slug + '"');
      }
      expect(head).toContain('hreflang="x-default" href="' + host + "/fr/yasal/" + slug + '"');
    },
  );

  it("leaves the inherited shell metadata unchanged for a different legal document", async () => {
    const pathname = "/fr/yasal/iptal-ve-iade";
    const html = await seo.renderPageAsync({ pathname, html: shell });
    expect(canonicals(headOf(html))).toEqual([host + pathname, host + "/tr"]);
  });
});
