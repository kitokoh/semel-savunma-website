// ── SEO & AI-SEO : rendu HTML côté serveur ────────────────────────────────────
// Le client est une SPA : sans ce module, un crawler reçoit un <div id="root">
// vide et un <title>App</title>. Ici, chaque requête de page publique reçoit un
// HTML complet — titre, description, canonical, hreflang, Open Graph, JSON-LD et
// un corps pré-rendu (h1, texte, liens) — que React remplace ensuite au montage.
//
// Ce que ça apporte :
//   • Google/Bing : contenu indexable sans exécuter le JS.
//   • Moteurs de réponse (ChatGPT, Perplexity, AI Overviews) : texte réel,
//     structure sémantique et données structurées → citabilité.
//   • Partage social : OG/Twitter corrects par page et par langue.
import { DICTIONARIES, LOCALE_META, LOCALES, type Locale } from "../client/src/i18n/dictionary";
import { loadCatalogueLexicon } from "./catalogue-terminologie";
import { platformLabel } from "../shared/catalogue-terminologie";
import { isFamilyVisual } from "../shared/catalogue-visuals";
import { normalizeVerificationCode } from "../shared/public-settings";
import { INSTITUTIONAL } from "../client/src/content/institutional";
import { mesafeliSatis } from "../client/src/content/legal-mesafeli";
import { kisiselVeriler } from "../client/src/content/legal-kvkk";
import { gizlilik } from "../client/src/content/legal-gizlilik";
import { iptalIade } from "../client/src/content/legal-iptal";
import { LEGACY_REDIRECTS } from "../client/src/content/legacy-redirects";
import { INC_TRANSLATIONS, translateTrDate } from "../client/src/content/inc-translations";
import { COMPANY, legalContact, publicContactEmail } from "../client/src/content/legal";
import type { LegalBlock } from "../client/src/content/legal";
import { listAllContent, listPageUpdatedAt, listPublishedPages, readStoredSettings } from "./cms";
import { getPostBySlug, listPublishedPosts, localizePost, markdownToHtml, markdownToText } from "./blog";
import {
  countActiveProducts,
  getProductByCode,
  listProductCategories,
  listProductsPaged,
  listProductSitemapChunk,
} from "./db";
import type { productCategories, products } from "../drizzle/schema";

/** Une ligne du catalogue, telle que la renvoie `getProductByCode`. */
type ProductRow = typeof products.$inferSelect;

export const SITE_URL = (process.env.SITE_URL ?? "https://semelsavunma.com").replace(/\/$/, "");
export const DEFAULT_LOCALE: Locale = "tr";

export type RouteDef = {
  slug: string;
  /** Chemin interne, sans préfixe de langue. */
  path: string;
  /** Clé de page dans le dictionnaire / le CMS. */
  page: string;
  /** Image d'illustration pour OG (chemin public). */
  ogImage?: string;
};

export const ROUTES: RouteDef[] = [
  { slug: "home", path: "/", page: "home", ogImage: "/images/slider.jpg" },
  { slug: "corporate", path: "/kurumsal", page: "corporate", ogImage: "/images/workshop.jpg" },
  { slug: "capabilities", path: "/kabiliyetler", page: "capabilities", ogImage: "/images/cnc-lathe.jpg" },
  { slug: "products", path: "/urunler", page: "products", ogImage: "/images/components.jpg" },
  { slug: "contact", path: "/iletisim", page: "contact", ogImage: "/images/warehouse.jpg" },
  { slug: "blog", path: "/blog", page: "blog", ogImage: "/images/components.jpg" },
];

/** Pages privées : jamais indexées. */
// Comptes et administration : servis en 200 + noindex (jamais 404, ce sont de
// vraies pages), et dans la langue de l'URL. Les pages de mot de passe en font
// partie : `/sifremi-unuttum` et `/sifre-sifirla` sont des routes du client,
// sans elles le serveur répondait 404 sur un lien envoyé par e-mail.
const PRIVATE_PREFIXES = [
  "/admin",
  "/hesabim",
  "/giris",
  "/kayit",
  "/login",
  "/signup",
  "/sifremi-unuttum",
  "/sifre-sifirla",
];

export function isPrivatePath(path: string): boolean {
  return PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
}

/** Pages publiques sans paramètre : les routes ci-dessus + les formulaires seuls. */
const STATIC_PUBLIC_PATHS = new Set([
  ...ROUTES.map((r) => r.path),
  "/iletisim-formu",
  "/iade-ve-iptal-formu",
  // Ancienne adresse du formulaire de retour, reprise du pied de page d'origine.
  "/iade-ve-iptal",
]);

/** Slugs des pages institutionnelles (`/kurumsal/:slug`), identiques d'une langue à l'autre. */
const INSTITUTIONAL_SLUGS = INSTITUTIONAL.tr.map((p) => p.slug);

/** Les 4 pages légales (`/yasal/:slug`), dans l'ordre du sommaire client. */
const LEGAL_DOCS = [mesafeliSatis, kisiselVeriler, gizlilik, iptalIade];

/** Slugs des pages légales. */
const LEGAL_SLUGS = LEGAL_DOCS.map((d) => d.slug);

/**
 * Langues réellement rédigées pour les pages institutionnelles et légales :
 * les six langues du site (TR, FR, AR, EN, RU, UK). Une langue inconnue retombe
 * sur le TR (institutionnel) ou le FR (légal), côté client comme côté SEO, en
 * canonisant vers cette langue de repli.
 */
const CONTENT_LOCALES = ["tr", "fr", "ar", "en", "ru", "uk"] as const;
type ContentLocale = (typeof CONTENT_LOCALES)[number];

/** Chemin normalisé : barre finale retirée (`/fr/urunler/` → `/fr/urunler`). */
function normalizePath(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.replace(/\/+$/, "") : path;
}

/** Segment unique après un préfixe : `/urun/<code>` → `<code>`. */
function segmentAfter(path: string, prefix: string): string | null {
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length);
  return rest.length > 0 && !rest.includes("/") ? rest : null;
}

/** Décode sans jeter : un `%` isolé ne doit pas casser la page. */
function decodeSafe(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

// ── Liste du catalogue (pré-rendu de /urunler) ───────────────────────────────
const CATALOGUE_TTL_MS = 60_000;
/** Fiches liées depuis /urunler : la première page du catalogue. */
const CATALOGUE_LINKS = 24;

type CategoryRow = typeof productCategories.$inferSelect;

let catalogue: { at: number; products: ProductRow[]; categories: CategoryRow[] } | null = null;

/**
 * Lexique de plateformes (`product_platforms`) : chargé avec le catalogue pour
 * que le HTML serveur publie « Autres produits » en page française au lieu de
 * « Diğer Ürünler ». Sans lui, la plateforme sortait en turc dans les six
 * langues (description, corps pré-rendu, données structurées).
 */
let platformLexicon: Awaited<ReturnType<typeof loadCatalogueLexicon>> | null = null;

/** Charge le lexique de plateformes ; ne jette jamais (repli : valeur brute). */
async function loadPlatformLexicon(): Promise<void> {
  if (platformLexicon && Date.now() - platformLexicon.loadedAt.getTime() < CATALOGUE_TTL_MS) return;
  try {
    platformLexicon = await loadCatalogueLexicon();
  } catch {
    // Base indisponible : on garde le lexique précédent, ou aucun.
  }
}

/** Nom de plateforme localisé ; la valeur brute si elle n'est pas référencée. */
function platformText(raw: string | null | undefined, locale: Locale): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  return platformLabel(value, locale, platformLexicon?.platforms ?? []);
}

/** Charge la première page du catalogue et les rameaux ; ne jette jamais. */
async function loadCatalogue(): Promise<void> {
  if (catalogue && Date.now() - catalogue.at < CATALOGUE_TTL_MS) return;
  try {
    const [page, categories] = await Promise.all([
      listProductsPaged({ page: 1, pageSize: CATALOGUE_LINKS }),
      listProductCategories(),
    ]);
    catalogue = { at: Date.now(), products: page.items, categories };
  } catch {
    // Base indisponible : on garde la liste précédente, ou aucune.
  }
}

/**
 * Rameaux seuls, pour une fiche rendue hors de /urunler : le slug de la fiche
 * se résout dans la langue demandée sans charger la liste des fiches. Une
 * liste vide (base momentanément indisponible) n'est pas tenue pour un cache
 * valide : la tentative suivante la refait. Le partage avec `loadCatalogue`
 * est volontaire — un seul cache.
 */
async function loadCategories(): Promise<void> {
  if (catalogue && catalogue.categories.length > 0 && Date.now() - catalogue.at < CATALOGUE_TTL_MS) return;
  try {
    const categories = await listProductCategories();
    catalogue = { at: Date.now(), products: catalogue?.products ?? [], categories };
  } catch {
    // Base indisponible : on garde la liste précédente, ou aucune.
  }
}

/**
 * Nom du rameau : langue demandée, sinon l'anglais, puis le TR (langue de
 * référence du catalogue). Le russe retombe sur l'anglais tant que la colonne
 * `name_ru` est vide — même repli que `pickLocalized` côté client.
 */
function categoryName(category: CategoryRow, locale: Locale): string {
  const byLocale: Record<Locale, string | null | undefined> = {
    tr: category.nameTr,
    fr: category.nameFr,
    en: category.nameEn,
    ar: category.nameAr,
    uk: category.nameUk,
    ru: category.nameRu,
  };
  for (const candidate of [byLocale[locale], category.nameEn, category.nameTr]) {
    const value = typeof candidate === "string" ? candidate.trim() : "";
    if (value) return value;
  }
  return category.nameTr;
}

/**
 * Rameau d'une fiche, nommé dans la langue demandée.
 *
 * La fiche ne porte que des slugs (`categorySlugs`) et une famille technique ;
 * le libellé turc (`product_categories.name_tr`) servait de catégorie JSON-LD
 * dans toutes les langues. On résout le slug avec le cache des rameaux déjà
 * chargé pour le catalogue, et on retombe sur la famille (traduite par le
 * dictionnaire) si le rameau est inconnu.
 */
function productCategory(product: ProductRow, locale: Locale): string {
  // Certains slugs de fiche ne correspondent à aucun rameau publié
  // (`steyr-680m`, `roleler`) : on cherche le premier qui existe vraiment au
  // lieu de retomber sur le libellé turc de `platform`.
  for (const slug of product.categorySlugs ?? []) {
    const found = catalogue?.categories.find((c) => c.slug === slug);
    if (found) return categoryName(found, locale);
  }
  const family = `cat.cat.${product.category}`;
  const label = t(locale, family);
  // Clé absente du dictionnaire : `t` renvoie la clé brute, jamais affichable.
  return label === family ? t(locale, "nav.products") : label;
}

const PRODUCT_TTL_MS = 60_000;
const PRODUCT_CACHE_MAX = 500;
const productCache = new Map<string, { at: number; row: ProductRow | null }>();

/**
 * Résout un code de catalogue (code stock, NSN, slug hérité) avec un cache
 * court : le statut HTTP puis le rendu demandent la même fiche dans la même
 * requête, et un code inconnu ne doit pas marteler la base.
 */
async function resolveProduct(code: string): Promise<ProductRow | null> {
  const hit = productCache.get(code);
  if (hit && Date.now() - hit.at < PRODUCT_TTL_MS) return hit.row;
  const row = await getProductByCode(code);
  // Éviction de la plus ancienne entrée seulement : vider tout le cache au
  // plafond oubliait la fiche que le rendu venait de résoudre et refaisait la
  // requête à chaque fiche rendue ensuite (recette AE-156). Le code demandé
  // sort avant l'éviction pour être réinséré en tête (ordre d'insertion).
  productCache.delete(code);
  if (productCache.size >= PRODUCT_CACHE_MAX) productCache.delete(productCache.keys().next().value!);
  productCache.set(code, { at: Date.now(), row });
  return row;
}

/**
 * Vrai si l'URL correspond à une page publique réellement servie par l'app.
 * Sert à répondre 404 sur une URL inconnue au lieu d'un 200 avec page vide.
 *
 * Les pages à paramètre sont vérifiées contre leur source : un code de
 * catalogue inexistant répond 404 (vrai), pas 200 sur une fiche vide.
 */
export async function isKnownPublicPath(rawPath: string): Promise<boolean> {
  const { path: raw } = splitLocale(rawPath);
  const path = normalizePath(raw);

  if (isPrivatePath(path)) return true; // privé : 200 + noindex, pas 404
  if (STATIC_PUBLIC_PATHS.has(path)) return true;
  // Anciennes adresses du site d'origine : le serveur les redirige en 301.
  if (LEGACY_REDIRECTS[path] !== undefined) return true;

  const institutional = segmentAfter(path, "/kurumsal/");
  if (institutional) return INSTITUTIONAL_SLUGS.includes(institutional);

  const legal = segmentAfter(path, "/yasal/");
  if (legal) return LEGAL_SLUGS.includes(legal);

  // Article de blog : seule une fiche PUBLIÉE répond 200, un brouillon 404.
  const post = segmentAfter(path, "/blog/");
  if (post) {
    try {
      const row = await getPostBySlug(decodeSafe(post));
      return row !== null && row.status === "published";
    } catch {
      return true; // base indisponible : page dégradée plutôt qu'un faux 404
    }
  }

  const product = segmentAfter(path, "/urun/");
  if (product) {
    try {
      return (await resolveProduct(decodeSafe(product))) !== null;
    } catch {
      // Base indisponible : mieux vaut une page 200 dégradée qu'un faux 404.
      return true;
    }
  }

  return false;
}

/**
 * Redirection permanente à servir avant le rendu, ou `null` si l'URL est déjà
 * la bonne. Deux cas : une ancienne adresse du site d'origine (`/sayfa/…`,
 * `/kategoriler`…) et une fiche produit atteinte par son NSN, son code ou son
 * ancien slug. Le canonical disait déjà que c'était la même page ; un 301 le
 * dit sans exécuter React, et transmet le signal de la page reprise.
 */
export async function permanentRedirectFor(rawPath: string): Promise<string | null> {
  const { locale, path } = splitLocale(rawPath);
  const clean = normalizePath(path);

  const legacy = LEGACY_REDIRECTS[clean];
  if (legacy) return `/${locale}${legacy === "/" ? "" : legacy}`;

  // Le site semelsavunma.com expose ses fiches sous
  // `/tr/urunlerimiz/<slug>`. Les anciennes fiches ont été reprises dans le
  // catalogue ; leur slug (NSN ou P/N) permet de retrouver le code canonique.
  const oldProduct = segmentAfter(clean, "/urunlerimiz/");
  if (oldProduct) {
    try {
      const product = await resolveProduct(decodeSafe(oldProduct).replace(/\/$/, ""));
      if (product) return `/${locale}/urun/${encodeURIComponent(productCanonicalCode(product))}`;
    } catch {
      // Une base indisponible ne doit pas transformer une ancienne adresse en
      // redirection erronée ; la suite du rendu décidera du statut de la page.
    }
  }

  // Anciennes URL de catégorie (`/kategori/<slug>`) : le catalogue les reprend
  // en filtre. Les slugs sont ceux du site d'origine, conservés à l'import.
  const category = segmentAfter(clean, "/kategori/");
  if (category) {
    const slug = decodeSafe(category).replace(/\/$/, "");
    if (slug) return `/${locale}/urunler?kategori=${encodeURIComponent(slug)}`;
  }

  // Ancienne page de marque (`/marka/mes-savunma`) : son contenu est repris
  // dans la page institutionnelle.
  if (segmentAfter(clean, "/marka/")) return `/${locale}/kurumsal`;

  const code = segmentAfter(clean, "/urun/");
  if (!code) return null;
  const requested = decodeSafe(code);
  try {
    const product = await resolveProduct(requested);
    if (!product) return null;
    const canonical = productCanonicalCode(product);
    if (canonical === requested) return null;
    return `/${locale}/urun/${encodeURIComponent(canonical)}`;
  } catch {
    return null; // base indisponible : on sert la page plutôt que de casser
  }
}

/** Sépare `/en/urunler` en { locale: "en", path: "/urunler" }. */
export function splitLocale(rawPath: string): { locale: Locale; path: string; prefixed: boolean } {
  const clean = rawPath.split("?")[0].split("#")[0] || "/";
  const seg = clean.split("/")[1] ?? "";
  if ((LOCALES as readonly string[]).includes(seg)) {
    const rest = clean.slice(seg.length + 1) || "/";
    return { locale: seg as Locale, path: rest.startsWith("/") ? rest : "/" + rest, prefixed: true };
  }
  return { locale: DEFAULT_LOCALE, path: clean, prefixed: false };
}

export function localizedUrl(locale: Locale, path: string): string {
  const p = path === "/" ? "" : path;
  return `${SITE_URL}/${locale}${p}`;
}

// ── Textes SEO par page et par langue ────────────────────────────────────────
// Rédigés à la main : un titre SEO n'est pas un titre de page. On y met la
// requête métier (NSN, pièces de rechange, M113, Konya) et une promesse claire.
type SeoCopy = { title: string; description: string };

const SEO: Record<string, Record<Locale, SeoCopy>> = {
  home: {
    uk: {title:"Головна | Semel Savunma",description:"Головна компанії Semel Savunma, Конья, Туреччина."},
    tr: {
      title: "Semel Savunma — Askeri Araç Yedek Parça Üretimi ve Tedariki | Konya",
      description:
        "M113, M60, M88, HMMWV ve M939 platformları için mekanik, hidrolik ve elektromekanik yedek parça üretimi ve tedariki. NSN kataloğu, Konya/Türkiye.",
    },
    fr: {
      title: "Semel Savunma — Production et approvisionnement de pièces de rechange militaires | Konya",
      description:
        "Pièces mécaniques, hydrauliques et électromécaniques pour plateformes M113, M60, M88, HMMWV et M939. Catalogue NSN, production locale à Konya, Turquie.",
    },
    en: {
      title: "Semel Savunma — Military Vehicle Spare Parts Manufacturing & Sourcing | Konya",
      description:
        "Mechanical, hydraulic and electromechanical spare parts for M113, M60, M88, HMMWV and M939 platforms. NSN catalogue, local production in Konya, Türkiye.",
    },
    ar: {
      title: "Semel Savunma — تصنيع وتوريد قطع غيار المركبات العسكرية | قونية",
      description:
        "قطع غيار ميكانيكية وهيدروليكية وكهروميكانيكية لمنصات M113 وM60 وM88 وHMMWV وM939. كتالوج NSN وإنتاج محلي في قونية، تركيا.",
    },
    ru: {
      title: "Semel Savunma — производство и поставка запчастей для военной техники | Конья",
      description:
        "Механические, гидравлические и электромеханические запчасти для платформ M113, M60, M88, HMMWV и M939. Каталог NSN, местное производство в Конье, Турция.",
    },
  },
  corporate: {
    uk: {title:"Про компанію | Semel Savunma",description:"Про компанію компанії Semel Savunma, Конья, Туреччина."},
    tr: {
      title: "Kurumsal — Semel Savunma | Konya, Türkiye",
      description:
        "Semel Savunma; kamu kuruluşları ve özel sektör için askeri araç yedek parçası, mekanik ve elektromekanik bileşen üretimi ve tedariki yapan Konya merkezli bir savunma sanayi firmasıdır.",
    },
    fr: {
      title: "Entreprise — Semel Savunma | Konya, Turquie",
      description:
        "Semel Savunma est une entreprise de défense basée à Konya, spécialisée dans la production et l'approvisionnement de pièces de rechange, composants mécaniques et électromécaniques pour véhicules militaires.",
    },
    en: {
      title: "Company — Semel Savunma | Konya, Türkiye",
      description:
        "Semel Savunma is a Konya-based defence company producing and sourcing spare parts, mechanical and electromechanical components for military vehicles, for public institutions and the private sector.",
    },
    ar: {
      title: "الشركة — Semel Savunma | قونية، تركيا",
      description:
        "Semel Savunma شركة دفاعية مقرها قونية، متخصصة في إنتاج وتوريد قطع الغيار والمكونات الميكانيكية والكهروميكانيكية للمركبات العسكرية للقطاعين العام والخاص.",
    },
    ru: {
      title: "О компании — Semel Savunma | Конья, Турция",
      description:
        "Semel Savunma — оборонная компания из Коньи, специализирующаяся на производстве и поставке запчастей, механических и электромеханических компонентов для военной техники.",
    },
  },
  capabilities: {
    uk: {title:"Виробничі можливості | Semel Savunma",description:"Виробничі можливості компанії Semel Savunma, Конья, Туреччина."},
    tr: {
      title: "Üretim ve Tedarik Kabiliyetleri — Semel Savunma",
      description:
        "İhtiyaca yönelik imalat, yurt içi ve yurt dışı tedarik ve yerlileştirme odaklı Ar-Ge. Teknik resim ve numuneye dayalı mekanik, hidrolik ve elektromekanik parça üretimi.",
    },
    fr: {
      title: "Capacités de production et d'approvisionnement — Semel Savunma",
      description:
        "Fabrication sur mesure, approvisionnement national et international, R&D orientée localisation. Production de pièces mécaniques, hydrauliques et électromécaniques sur plan et sur échantillon.",
    },
    en: {
      title: "Production & Sourcing Capabilities — Semel Savunma",
      description:
        "Custom manufacturing, domestic and international sourcing, and localisation-focused R&D. Mechanical, hydraulic and electromechanical parts made to drawing and sample.",
    },
    ar: {
      title: "قدرات الإنتاج والتوريد — Semel Savunma",
      description:
        "تصنيع حسب الطلب، وتوريد محلي ودولي، وبحث وتطوير يركز على التوطين. قطع ميكانيكية وهيدروليكية وكهروميكانيكية تُصنع وفق المخططات والعينات.",
    },
    ru: {
      title: "Производственные возможности и снабжение — Semel Savunma",
      description:
        "Изготовление под заказ, внутренние и международные поставки, НИОКР с фокусом на локализацию. Механические, гидравлические и электромеханические детали по чертежам и образцам.",
    },
  },
  products: {
    uk: {title:"Каталог продукції | Semel Savunma",description:"Каталог продукції компанії Semel Savunma, Конья, Туреччина."},
    tr: {
      title: "NSN Kataloğu — Askeri Araç Yedek Parçaları | Semel Savunma",
      description:
        "M113, M60, M88, HMMWV, M939 ve M109 platformları için NSN ve parça numarasıyla listelenen yedek parça kataloğu. Listede olmayan parçalar için talep iletebilirsiniz.",
    },
    fr: {
      title: "Catalogue NSN — Pièces de rechange pour véhicules militaires | Semel Savunma",
      description:
        "Catalogue de pièces de rechange référencées par NSN et numéro de pièce pour M113, M60, M88, HMMWV, M939 et M109. Demande possible pour toute référence absente de la liste.",
    },
    en: {
      title: "NSN Catalogue — Military Vehicle Spare Parts | Semel Savunma",
      description:
        "Spare parts catalogue listed by NSN and part number for M113, M60, M88, HMMWV, M939 and M109 platforms. Requests accepted for any reference not on the list.",
    },
    ar: {
      title: "كتالوج NSN — قطع غيار المركبات العسكرية | Semel Savunma",
      description:
        "كتالوج قطع الغيار المدرجة بأرقام NSN وأرقام القطع لمنصات M113 وM60 وM88 وHMMWV وM939 وM109. يمكن طلب أي قطعة غير مدرجة في القائمة.",
    },
    ru: {
      title: "Каталог NSN — запчасти для военной техники | Semel Savunma",
      description:
        "Каталог запчастей с номерами NSN и номерами деталей для платформ M113, M60, M88, HMMWV, M939 и M109. Запрос возможен по любой позиции, отсутствующей в списке.",
    },
  },
  contact: {
    uk: {title:"Контакти | Semel Savunma",description:"Контакти компанії Semel Savunma, Конья, Туреччина."},
    tr: {
      title: "İletişim ve Teklif Talebi — Semel Savunma | Konya",
      description:
        "NSN veya parça numarası, miktar ve teknik dokümanınızı iletin; üretim ve tedarik kapsamını değerlendirelim. Konya, Türkiye · +90 532 345 18 74.",
    },
    fr: {
      title: "Contact et demande de devis — Semel Savunma | Konya",
      description:
        "Transmettez le NSN ou numéro de pièce, la quantité et votre documentation technique ; nous évaluons le périmètre de production et d'approvisionnement. Konya, Turquie.",
    },
    en: {
      title: "Contact & Request a Quote — Semel Savunma | Konya",
      description:
        "Send the NSN or part number, quantity and your technical documentation; we assess the production and sourcing scope. Konya, Türkiye · +90 532 345 18 74.",
    },
    ar: {
      title: "اتصل بنا واطلب عرض سعر — Semel Savunma | قونية",
      description:
        "أرسل رقم NSN أو رقم القطعة والكمية والوثائق الفنية؛ نقوم بتقييم نطاق الإنتاج والتوريد. قونية، تركيا.",
    },
    ru: {
      title: "Контакты и запрос предложения — Semel Savunma | Конья",
      description:
        "Пришлите NSN или номер детали, количество и техническую документацию; мы оценим объём производства и поставки. Конья, Турция.",
    },
  },
};

// ── Utilitaires ──────────────────────────────────────────────────────────────
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function t(locale: Locale, key: string): string {
  const dict = DICTIONARIES[locale] as Record<string, string>;
  return dict[key] ?? (DICTIONARIES[DEFAULT_LOCALE] as Record<string, string>)[key] ?? key;
}

/**
 * Libellé d'attribut technique traduit. Les attributs du catalogue d'origine
 * portent leur libellé en turc (« Tedarik Grubu (FSG) », « NSN Ataması. »…) :
 * la fiche React les traduit déjà, le HTML rendu côté serveur doit faire de
 * même, sinon un crawler (ou un visiteur sans JS) lit du turc dans une page
 * française. Un libellé inconnu est rendu tel quel.
 */
const INC_INDEX = new Map(INC_TRANSLATIONS.map((row) => [row.raw.trim(), row]));

function attributeLabel(locale: Locale, raw: string): string {
  const key = raw
    .toLowerCase()
    .replace(/[ıİ]/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .trim();
  if (key.startsWith("tedarik grubu") || key.includes("(fsg)")) return t(locale, "detail.attrFsg");
  if (key.startsWith("nsn atama")) return t(locale, "detail.attrNsnAssigned");
  if (key.startsWith("niin")) return t(locale, "detail.attrNiin");
  if (key.startsWith("urun adi kodu") || key.startsWith("oge adi kodu") || key.startsWith("öğe adi kodu"))
    return t(locale, "detail.attrInc");
  if (key.startsWith("kafes kodu") || key.startsWith("cage")) return t(locale, "detail.attrCage");
  if (key.startsWith("uretici")) return t(locale, "detail.attrManufacturer");
  if (key.startsWith("parca numarasi")) return t(locale, "detail.attrPartNumber");
  return raw;
}

// Valeurs INC (Item Name Code) : la base les stocke en turc
// ("22602 ( GÖRME, SONSUZLUK )"). On traduit la désignation, le code reste.
function attributeValue(locale: Locale, raw: string): string {
  if (!raw || locale === "tr") return raw;
  const hit = INC_INDEX.get(raw.trim());
  if (!hit) return raw;
  if (locale === "ru") return hit.ru;
  if (locale === "uk") return hit.uk?.trim() || hit.en || raw;
  return hit.en;
}

// Dates d'attribution NSN, elles aussi stockées en turc ("15 NISAN 1974").
function attributeValueI18n(locale: Locale, label: string, value: string): string {
  if (locale === "tr") return value;
  const l = label.toLowerCase();
  if (l.startsWith("nsn atama")) return translateTrDate(value, locale);
  return attributeValue(locale, value);
}

function routeByPath(path: string): RouteDef | undefined {
  return ROUTES.find((r) => r.path === path);
}

// ── JSON-LD ──────────────────────────────────────────────────────────────────
const ORG_BASE = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "Semel Savunma",
  legalName: "SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LTD. ŞTİ.",
  url: SITE_URL,
  // Emblème sur fond bleu : lisible dans les aperçus de recherche et les cartes.
  logo: `${SITE_URL}/images/logo-semel-icon-512.png`,
  description:
    "Production et approvisionnement de composants mécaniques, hydrauliques et électromécaniques pour plateformes de véhicules militaires.",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B",
    addressLocality: "Karatay",
    addressRegion: "Konya",
    addressCountry: "TR",
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+90-532-345-18-74",
    contactType: "sales",
    email: COMPANY.email,
    availableLanguage: ["tr", "fr", "en", "ar", "ru", "uk"],
  },
  identifier: { "@type": "PropertyValue", propertyID: "NCAGE", value: "TN127" },
  // Zone servie et profils de langue : le reste de l'identité (adresse,
  // téléphone, contact) est déjà au-dessus et ne doit pas être dupliqué.
  areaServed: { "@type": "Country", name: "TR" },
  sameAs: [`${SITE_URL}/tr`, `${SITE_URL}/fr`, `${SITE_URL}/en`],
};

/**
 * Données structurées de l'organisation, avec les valeurs saisies dans
 * l'administration (raison sociale, NCAGE, e-mail). `identifier` ne liste que
 * les numéros réellement renseignés : un MERSİS vide ne devient pas une
 * propriété vide dans le JSON-LD.
 */
function orgJsonLd(identity: Record<string, string>) {
  const ids = [{ "@type": "PropertyValue", propertyID: "NCAGE", value: identity.ncage }];
  if (identity.mersis) ids.push({ "@type": "PropertyValue", propertyID: "MERSIS", value: identity.mersis });
  if (identity.sicil) ids.push({ "@type": "PropertyValue", propertyID: "sicil", value: identity.sicil });
  if (identity.taxNumber) ids.push({ "@type": "PropertyValue", propertyID: "VAT", value: identity.taxNumber });
  return {
    ...ORG_BASE,
    legalName: identity.legalName,
    email: identity.email,
    telephone: identity.phone,
    identifier: ids.length === 1 ? ids[0] : ids,
    contactPoint: { ...ORG_BASE.contactPoint, email: identity.email, telephone: identity.phone.replace(/\s/g, "") },
  };
}

/**
 * Identité publiée : réglages `site_settings` (Admin → Réglages), avec repli sur
 * les constantes ci-dessus. Mise en cache une minute — le HTML d'une page est
 * rendu à chaque requête, une requête SQL par page serait du gaspillage, mais
 * un numéro fiscal corrigé dans l'administration doit apparaître sans
 * redéploiement.
 */
let identityCache: { at: number; value: Record<string, string> } | null = null;

export async function siteIdentity(): Promise<Record<string, string>> {
  if (identityCache && Date.now() - identityCache.at < 60_000) return identityCache.value;
  let stored: Record<string, string> = {};
  try {
    stored = await readStoredSettings([
      "company.legal",
      "company.ncage",
      "company.mersis",
      "company.sicil",
      "contact.tax_office",
      "contact.tax_number",
      "contact.email",
      "contact.phone",
      "contact.address",
      "seo.googleVerification",
      "seo.bingVerification",
    ]);
  } catch {
    // Base indisponible : le HTML garde les constantes compilées, jamais vide.
    stored = {};
  }
  const pick = (key: string, fallback: string) => {
    const v = stored[key];
    return typeof v === "string" && v.trim() ? v.trim() : fallback;
  };
  const value = {
    legalName: pick("company.legal", COMPANY.legalName),
    ncage: pick("company.ncage", COMPANY.ncage),
    mersis: pick("company.mersis", COMPANY.mersis),
    sicil: pick("company.sicil", COMPANY.sicil),
    taxOffice: pick("contact.tax_office", COMPANY.taxOffice),
    taxNumber: pick("contact.tax_number", COMPANY.taxNumber),
    email: publicContactEmail(stored["contact.email"]),
    phone: pick("contact.phone", COMPANY.phone),
    address: pick("contact.address", COMPANY.address),
    googleVerification: stored["seo.googleVerification"]?.trim() ?? "",
    bingVerification: stored["seo.bingVerification"]?.trim() ?? "",
  };
  identityCache = { at: Date.now(), value };
  return value;
}

/**
 * Questions fréquentes, en clés de traduction : le texte affiché est celui du
 * dictionnaire, jamais un texte rédigé pour la seule donnée structurée (les
 * deux doivent dire la même chose, sinon le balisage est trompeur).
 */
const HOME_FAQ = [
  { question: "seo.faqQuoteQ", answer: "detail.quoteBody" },
  { question: "seo.faqOrderQ", answer: "cat.ctaBody" },
  { question: "seo.faqPriceQ", answer: "seo.faqPriceA" },
] as const;

function breadcrumb(locale: Locale, route: RouteDef): object {
  const items = [{ name: t(locale, "nav.home"), url: localizedUrl(locale, "/") }];
  if (route.path !== "/") {
    items.push({ name: t(locale, `nav.${route.page === "corporate" ? "company" : route.page}`), url: localizedUrl(locale, route.path) });
  }
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

function localBusiness(locale: Locale, identity: Record<string, string>): object {
  return {
    "@type": "LocalBusiness",
    "@id": `${SITE_URL}/#localbusiness`,
    name: "Semel Savunma",
    image: `${SITE_URL}/images/workshop.jpg`,
    url: localizedUrl(locale, "/iletisim"),
    telephone: identity.phone.replace(/\s/g, ""),
    email: identity.email,
    address: ORG_BASE.address,
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:00",
      closes: "18:00",
    },
    areaServed: "TR",
  };
}

// ── Corps pré-rendu ──────────────────────────────────────────────────────────
// Contenu réel (pas de texte factice) : il vient du dictionnaire de la langue
// demandée, donc il est identique à ce que l'utilisateur verra après montage.
function section(title: string, body: string): string {
  return `<section><h2>${esc(title)}</h2><p>${esc(body)}</p></section>`;
}

/**
 * Liens du catalogue pour le corps pré-rendu de `/urunler` : les rameaux, puis
 * la première page de résultats. Sans eux, le HTML statique ne mène à aucune
 * fiche et les 3 500 références ne sont connues que par le sitemap.
 */
function catalogueLinks(locale: Locale): string {
  if (!catalogue) return "";
  const categories = catalogue.categories.map(
    (c) =>
      `<li><a href="/${locale}/urunler?kategori=${encodeURIComponent(c.slug)}">${esc(categoryName(c, locale))}</a></li>`,
  );
  const products = catalogue.products.map((p) => {
    const name = productText(p, "name", locale) || p.code;
    const nsn = p.nsn ? ` — NSN ${esc(p.nsn)}` : "";
    return `<li><a href="/${locale}/urun/${encodeURIComponent(productCanonicalCode(p))}">${esc(name)}${nsn}</a></li>`;
  });
  const nav =
    categories.length > 0
      ? `<nav aria-label="${esc(t(locale, "nav.products"))}"><ul>${categories.join("")}</ul></nav>`
      : "";
  return nav + (products.length > 0 ? `<ul>${products.join("")}</ul>` : "");
}

function featuredProductLinks(locale: Locale): string {
  const items = catalogue?.products.slice(0, 6) ?? [];
  if (items.length === 0) return "";
  return `<section><h2>${esc(t(locale, "nav.products"))}</h2><ul>${items
    .map((p) => {
      const name = productText(p, "name", locale) || p.code;
      const nsn = p.nsn ? ` — NSN ${esc(p.nsn)}` : "";
      return `<li><a href="/${locale}/urun/${encodeURIComponent(productCanonicalCode(p))}">${esc(name)}${nsn}</a></li>`;
    })
    .join("")}</ul></section>`;
}

function prerenderBody(locale: Locale, route: RouteDef, content: ContentMap, identity: Record<string, string>): string {
  /**
   * Texte du corps pré-rendu : contenu CMS d'abord (clés de la page, puis les
   * clés transverses rangées sous `global`), dictionnaire compilé en repli.
   * Sans ce relais, un texte corrigé dans /admin/contenu n'apparaissait que
   * côté React : le HTML lu par un crawler restait celui du dictionnaire.
   */
  const tr = (key: string): string =>
    content[route.page]?.[locale]?.[key] ?? content.global?.[locale]?.[key] ?? t(locale, key);

  const nav = ROUTES.map(
    (r) => `<a href="/${locale}${r.path === "/" ? "" : r.path}">${esc(tr(`nav.${r.page === "corporate" ? "company" : r.page}`))}</a>`,
  ).join(" · ");

  let main = "";
  if (route.page === "home") {
    main =
      `<h1>${esc(tr("hero.title1"))} ${esc(tr("hero.title2"))} ${esc(tr("hero.titleEm"))}</h1>` +
      `<p>${esc(tr("hero.sub"))}</p>` +
      section(tr("pos.title1"), tr("pos.lead1") + " " + tr("pos.lead2")) +
      section(tr("cap.title1") + " " + tr("cap.title2"), tr("cap.lead")) +
      section(tr("plat.title1") + " " + tr("plat.title2"), tr("plat.lead")) +
      section(tr("feat.title1") + " " + tr("feat.title2"), tr("feat.lead")) +
      section(tr("proc.title1") + " " + tr("proc.title2"), tr("proc.lead")) +
      section(tr("ref.title1") + " " + tr("ref.title2"), tr("ref.lead")) +
      featuredProductLinks(locale);
  } else if (route.page === "corporate") {
    main =
      `<h1>${esc(tr("pos.title1"))} ${esc(tr("pos.title2"))} ${esc(tr("pos.title3"))}</h1>` +
      `<p>${esc(tr("pos.lead1"))}</p><p>${esc(tr("pos.lead2"))}</p>` +
      section(tr("pos.diffTitle"), [1, 2, 3, 4].map((i) => `${tr(`pos.diff${i}`)} — ${tr(`pos.diff${i}s`)}`).join(" "));
  } else if (route.page === "capabilities") {
    main =
      `<h1>${esc(tr("cap.title1"))} ${esc(tr("cap.title2"))}</h1>` +
      `<p>${esc(tr("cap.lead"))}</p>` +
      [1, 2, 3].map((i) => section(tr(`cap.${i}title`), tr(`cap.${i}body`))).join("");
  } else if (route.page === "products") {
    main =
      `<h1>${esc(tr("cat.title1"))} ${esc(tr("cat.title2"))}</h1>` +
      `<p>${esc(tr("cat.sub"))}</p>` +
      section(tr("cat.filterTitle1") + " " + tr("cat.filterTitle2"), tr("cat.filterLead")) +
      catalogueLinks(locale) +
      section(tr("cat.ctaTitle1") + " " + tr("cat.ctaTitle2"), tr("cat.ctaBody"));
  } else {
    main =
      `<h1>${esc(tr("con.title1"))} ${esc(tr("con.title2"))}</h1>` +
      `<p>${esc(tr("con.sub"))}</p>` +
      section(tr("con.infoTitle"), `${identity.address} · ${tr("con.phoneLabel")}: ${identity.phone} · ${tr("con.emailLabel")}: ${identity.email}`);
  }

  return `<header><a href="/${locale}">Semel Savunma</a><nav>${nav}</nav></header><main>${main}</main>`;
}

// ── Rendu complet ────────────────────────────────────────────────────────────
export type RenderInput = { pathname: string; html: string };

/**
 * SEO éditable depuis l'admin : les titres/descriptions saisis dans
 * Admin → Pages (par langue) prennent le pas sur les textes rédigés ici.
 * La clé est le chemin de la page (`/`, `/kurumsal/arge`, `/yasal/…`) : c'est
 * ce qu'un éditeur règle dans l'admin, quel que soit le gabarit qui la sert.
 * Une valeur vide retombe sur le texte par défaut, donc rien ne casse.
 */
type SeoOverride = { title?: string | null; description?: string | null };
type OverrideMap = Record<string, Record<Locale, SeoOverride>>;

/** Titre et description de ce chemin : ceux de l'admin s'ils existent, sinon le défaut. */
function seoCopyFor(overrides: OverrideMap, path: string, locale: Locale, fallback: SeoCopy): SeoCopy {
  const ov = overrides[normalizePath(path)]?.[locale];
  return {
    title: (ov?.title && ov.title.trim()) || fallback.title,
    description: (ov?.description && ov.description.trim()) || fallback.description,
  };
}

/** pageSlug → locale → clé → valeur, tel que publié dans `content_entries`. */
type ContentMap = Record<string, Record<string, Record<string, string>>>;

// Cache mémoire : sans lui, chaque requête de page ferait deux requêtes SQL
// (titres SEO + contenu éditorial). 60 s suffit — un éditeur voit ses
// changements dans la minute, et le serveur ne touche la base qu'une fois par
// minute au lieu d'une fois par visiteur.
let cache: { at: number; seo: OverrideMap; content: ContentMap } | null = null;
let refreshing = false;

const CACHE_TTL_MS = 60_000;

/**
 * Rafraîchit le cache en arrière-plan. JAMAIS attendu par le rendu : une page
 * publique ne doit pas dépendre de la base pour s'afficher. Si la base est
 * lente ou indisponible, on sert les textes par défaut et le site reste rapide.
 */
function refreshCache(): void {
  if (refreshing) return;
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return;
  refreshing = true;
  Promise.all([listPublishedPages(), listAllContent()])
    .then(([pages, rows]) => {
      const seo: OverrideMap = {};
      for (const p of pages) {
        seo[normalizePath(p.path)] = {
          tr: { title: p.seoTitleTr, description: p.seoDescTr },
          fr: { title: p.seoTitleFr, description: p.seoDescFr },
          en: { title: p.seoTitleEn, description: p.seoDescEn },
          ar: { title: p.seoTitleAr, description: p.seoDescAr },
          uk: {title:p.seoTitleEn, description:p.seoDescEn},
          ru: { title: p.seoTitleRu, description: p.seoDescRu },
        };
      }
      const content: ContentMap = {};
      for (const row of rows) {
        const byLocale = (content[row.pageSlug] ??= {});
        (byLocale[row.locale] ??= {})[row.key] = row.value;
      }
      cache = { at: Date.now(), seo, content };
    })
    .catch(() => {
      // Base indisponible : on garde le cache précédent (ou rien) et on
      // réessaiera à la prochaine requête. Aucune erreur ne remonte au visiteur.
    })
    .finally(() => {
      refreshing = false;
    });
}

function currentCache(): { seo: OverrideMap; content: ContentMap } {
  refreshCache();
  return cache ?? { seo: {}, content: {} };
}

export async function renderPageAsync({ pathname, html }: RenderInput): Promise<string> {
  const { locale, path } = splitLocale(pathname);
  const clean = normalizePath(path);

  // Liste du catalogue à pré-rendre : chargée (ou servie depuis son cache court)
  // quand on rend la page qui la porte ; `renderPage` reste synchrone.
  if (["products", "home"].includes(routeByPath(clean)?.page ?? "")) await loadCatalogue();

  // Fiche produit : le HTML est construit depuis la ligne de catalogue. La
  // fiche est déjà en cache court (résolue pour le statut HTTP), donc le rendu
  // ne déclenche pas de seconde requête SQL.
  const productCode = segmentAfter(clean, "/urun/");
  if (productCode) {
    // Le lexique de plateformes doit etre charge avant le rendu synchrone.
    await loadPlatformLexicon();
    // Le rameau de la fiche (slug) vient du catalogue : sans lui, une fiche
    // servie hors de /urunler retombait sur la famille technique au lieu du
    // rameau dans la langue demandée (recette AE-156).
    await loadCategories();
    try {
      const product = await resolveProduct(decodeSafe(productCode));
      if (product) return renderProductPage(html, locale, product, await siteIdentity());
    } catch {
      // Base indisponible : on rend le shell, le client fera son propre appel.
    }
  }

  // Article de blog : HTML complet (titre, texte, JSON-LD BlogPosting) rendu
  // depuis la base, sinon le crawler ne verrait que la coquille de la SPA.
  const blogSlug = segmentAfter(clean, "/blog/");
  if (blogSlug) {
    try {
      const row = await getPostBySlug(decodeSafe(blogSlug));
      if (row && row.status === "published") return renderBlogPost(html, locale, row, await siteIdentity());
    } catch {
      // Base indisponible : le shell reste servi, le client fera son appel.
    }
  }
  if (clean === "/blog") {
    try {
      return await renderBlogIndex(html, locale, await siteIdentity());
    } catch {
      // Base indisponible : mieux vaut une page de blog avec son titre et sa
      // description qu'une coquille sans `SEO["blog"]`, qui faisait échouer le
      // rendu sur `fallback.title` (page blog : 500 en local, base arrêtée).
      return renderBlogIndexShell(html, locale);
    }
  }

  const { seo, content } = currentCache();
  return await renderPage({ pathname, html }, seo, content);
}

export async function renderPage(
  { pathname, html }: RenderInput,
  overrides: OverrideMap = {},
  content: ContentMap = {},
): Promise<string> {
  const { locale, path } = splitLocale(pathname);
  // Identité publiée (raison sociale, NCAGE, coordonnées) : réglages admin.
  const identity = await siteIdentity();

  // Pages à contenu éditorial (institutionnel, légal) : titre, description,
  // canonical et hreflang viennent du contenu de la page, pas du shell.
  const clean = normalizePath(path);
  // Formulaires autonomes (`/iletisim-formu`, `/iade-ve-iptal-formu`) : ce sont
  // des pages publiques du client, pas des pages à contenu éditorial. Elles
  // recevaient le shell brut, donc `<html lang="tr">` même sous `/ar/`.
  // Seuls les DEUX formulaires autonomes sont concernés : les autres chemins
  // de cette liste sont des routes normales (`/`, `/urunler`, `/iletisim`…),
  // qui ont leur propre rendu et le perdraient ici — c'est ce qui servait le
  // shell turc sur l'accueil.
  const standalone = clean === "/iletisim-formu" || clean === "/iade-ve-iptal-formu";
  if (standalone) {
    return injectShellLocale(html, locale).replace(
      /<head>/i,
      `<head>\n    <meta name="robots" content="index, follow" />`,
    );
  }

  const institutional = segmentAfter(clean, "/kurumsal/");
  if (institutional) return renderInstitutionalPage(html, locale, institutional, overrides, identity);
  const legal = segmentAfter(clean, "/yasal/");
  if (legal) return renderLegalPage(html, locale, legal, overrides, identity);

  const route = routeByPath(clean);

  // Page inconnue ou privée : on renvoie le shell tel quel (noindex pour le privé).
  if (!route) {
    if (isPrivatePath(path)) {
      // Espace client et administration : le shell est servi tel quel, mais dans
      // la langue de l'URL. Sans ça, `/ar/hesabim` arrivait avec
      // `<html lang="tr" dir="ltr">` : mise en page non inversée et lecteur
      // d'écran en turc pendant tout le chargement du JavaScript.
      return injectShellLocale(html, locale).replace(
        /<head>/i,
        `<head>\n    <meta name="robots" content="noindex, nofollow" />`,
      );
    }
    return html;
  }

  const base = SEO[route.page]?.[locale] ?? SEO[route.page]?.[DEFAULT_LOCALE];
  const copy = seoCopyFor(overrides, route.path, locale, base);
  const canonical = localizedUrl(locale, route.path);
  const ogImage = `${SITE_URL}${route.ogImage ?? "/images/slider.jpg"}`;

  const alternates = alternatesFor(route.path, LOCALES, DEFAULT_LOCALE);

  const graph: object[] = [orgJsonLd(identity), breadcrumb(locale, route)];
  if (route.page === "contact") graph.push(localBusiness(locale, identity));
  // Catalogue : un `CollectionPage` nomme la liste elle-même (ce qu'elle est,
  // dans quelle langue), ce qu'aucun autre nœud ne disait.
  if (route.page === "products") {
    graph.push({
      "@type": "CollectionPage",
      "@id": `${canonical}#collection`,
      url: canonical,
      name: copy.title,
      description: copy.description,
      inLanguage: LOCALE_META[locale].htmlLang,
      isPartOf: { "@id": `${SITE_URL}/#organization` },
    });
  }
  // Page d'accueil : la FAQ répond aux questions que le formulaire reçoit le
  // plus souvent (prix, paiement, références hors catalogue). Les réponses
  // sont des clés de traduction déjà relues, pas des textes inventés ici.
  if (route.page === "home") {
    graph.push({
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Semel Savunma",
      inLanguage: LOCALE_META[locale].htmlLang,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${localizedUrl(locale, "/urunler")}?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    });
    graph.push({
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      inLanguage: LOCALE_META[locale].htmlLang,
      mainEntity: HOME_FAQ.map((q) => ({
        "@type": "Question",
        name: t(locale, q.question),
        acceptedAnswer: { "@type": "Answer", text: t(locale, q.answer) },
      })),
    });
  }
  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });

  return injectPage(
    html,
    locale,
    renderHead({
      locale,
      title: copy.title,
      description: copy.description,
      canonical,
      alternates,
      ogImage,
      verificationMeta: verificationMeta(identity),
      jsonLd,
    }),
    prerenderBody(locale, route, content, identity),
  );
}

// ── Blog : liste et article ─────────────────────────────────────────────────
// Les articles vivent en base : le HTML servi est construit ici à chaque
// requête (mise en cache courte côté proxy), pour que Google, Bing et les
// moteurs de réponse lisent le texte sans exécuter React.

/** Résumé d'un article pour les cartes et les meta descriptions. */
function blogExcerpt(text: string, max = 180): string {
  return clip(markdownToText(text), max);
}

/**
 * Repli du blog quand la base ne répond pas : mêmes titre, description et
 * canonical que `renderBlogIndex`, sans la liste des articles. Sans ce repli,
 * le `catch` de `renderPageAsync` laissait passer le shell, puis `renderPage`
 * cherchait `SEO["blog"]`, qui n'existe pas (le blog a son propre rendu).
 */
function renderBlogIndexShell(html: string, locale: Locale): string {
  const canonical = localizedUrl(locale, "/blog");
  const head = renderHead({
    locale,
    verificationMeta: "",
    title: `${t(locale, "blog.title")} — Semel Savunma`,
    description: clip(t(locale, "blog.sub"), 160),
    canonical,
    alternates: alternatesFor("/blog", LOCALES, DEFAULT_LOCALE),
    ogImage: `${SITE_URL}/images/components.jpg`,
    jsonLd: JSON.stringify({ "@context": "https://schema.org" }),
  });
  const body =
    `<main><h1>${esc(t(locale, "blog.title"))}</h1><p>${esc(t(locale, "blog.sub"))}</p>` +
    `<p>${esc(t(locale, "blog.empty"))}</p>` +
    `<p><a href="/${locale}/iletisim">${esc(t(locale, "nav.contact"))}</a></p></main>`;
  return html
    .replace(/<html[^>]*>/i, `<html lang="${LOCALE_META[locale].htmlLang}" dir="${LOCALE_META[locale].dir}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<head>/i, `<head>\n    ${head}`)
    .replace(/<div id="root"><\/div>/i, `<div id="root">${body}</div>`)
    .replace(/<div id="root">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/i, `<div id="root">${body}</div>`);
}

function renderBlogIndex(html: string, locale: Locale, identity: Record<string, string>): Promise<string> | string {
  return listPublishedPosts(200).then((rows) => {
    const posts = rows.map((r) => localizePost(r, locale));
    const canonical = localizedUrl(locale, "/blog");
    const title = `${t(locale, "blog.title")} — Semel Savunma`;
    const description = clip(t(locale, "blog.sub"), 160);

    const graph: object[] = [
      orgJsonLd(identity),
      {
        "@type": "Blog",
        "@id": `${canonical}#blog`,
        url: canonical,
        name: t(locale, "blog.title"),
        description,
        inLanguage: LOCALE_META[locale].htmlLang,
        publisher: { "@id": `${SITE_URL}/#organization` },
        blogPost: posts.slice(0, 20).map((p) => ({
          "@type": "BlogPosting",
          headline: p.title,
          url: localizedUrl(locale, `/blog/${p.slug}`),
          datePublished: p.publishedAt,
          dateModified: p.updatedAt,
          author: { "@type": "Organization", name: p.authorName },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t(locale, "nav.home"), item: localizedUrl(locale, "/") },
          { "@type": "ListItem", position: 2, name: t(locale, "blog.title"), item: canonical },
        ],
      },
    ];

    const head = renderHead({
      locale,
      verificationMeta: verificationMeta(identity),
      title,
      description,
      canonical,
      alternates: alternatesFor("/blog", LOCALES, DEFAULT_LOCALE),
      ogImage: `${SITE_URL}/images/components.jpg`,
      jsonLd: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
    });

    const items = posts
      .map(
        (p) =>
          `<article><h2><a href="/${locale}/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>` +
          `<p>${esc(blogExcerpt(p.excerpt || p.body))}</p>` +
          (p.publishedAt ? `<p><time datetime="${esc(p.publishedAt)}">${esc(p.publishedAt.slice(0, 10))}</time></p>` : "") +
          `</article>`,
      )
      .join("");

    const body =
      `<main><h1>${esc(t(locale, "blog.title"))}</h1><p>${esc(t(locale, "blog.sub"))}</p>` +
      (items || `<p>${esc(t(locale, "blog.empty"))}</p>`) +
      `<p><a href="/${locale}/iletisim">${esc(t(locale, "nav.contact"))}</a></p></main>`;

    return html
      .replace(/<html[^>]*>/i, `<html lang="${LOCALE_META[locale].htmlLang}" dir="${LOCALE_META[locale].dir}">`)
      .replace(/<title>[\s\S]*?<\/title>/i, "")
      .replace(/<head>/i, `<head>\n    ${head}`)
      .replace(/<div id="root"><\/div>/i, `<div id="root">${body}</div>`)
      .replace(/<div id="root">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/i, `<div id="root">${body}</div>`);
  });
}

function renderBlogPost(
  html: string,
  locale: Locale,
  row: NonNullable<Awaited<ReturnType<typeof getPostBySlug>>>,
  identity: Record<string, string>,
): string {
  const p = localizePost(row, locale);
  const path = `/blog/${p.slug}`;
  const canonical = localizedUrl(locale, path);
  const description = clip(markdownToText(p.seoDesc || p.excerpt || p.body), 160);
  const ogImage = p.coverUrl
    ? /^https?:\/\//i.test(p.coverUrl)
      ? p.coverUrl
      : `${SITE_URL}${p.coverUrl.startsWith("/") ? "" : "/"}${p.coverUrl}`
    : `${SITE_URL}/images/components.jpg`;

  const graph: object[] = [
    orgJsonLd(identity),
    {
      "@type": "BlogPosting",
      "@id": `${canonical}#article`,
      headline: p.seoTitle || p.title,
      description,
      image: ogImage,
      url: canonical,
      mainEntityOfPage: canonical,
      datePublished: p.publishedAt,
      dateModified: p.updatedAt,
      inLanguage: LOCALE_META[locale].htmlLang,
      wordCount: markdownToText(p.body).split(/\s+/).filter(Boolean).length,
      articleSection: p.category?.name,
      keywords: p.tags.join(", "),
      author: { "@type": "Organization", name: p.authorName, "@id": `${SITE_URL}/#organization` },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t(locale, "nav.home"), item: localizedUrl(locale, "/") },
        { "@type": "ListItem", position: 2, name: t(locale, "blog.title"), item: localizedUrl(locale, "/blog") },
        { "@type": "ListItem", position: 3, name: p.title, item: canonical },
      ],
    },
  ];

  const head = renderHead({
    locale,
    verificationMeta: verificationMeta(identity),
    // Le titre SEO saisi dans l'admin peut déjà se terminer par « | Semel
    // Savunma » : on ne l'ajoute qu'une fois.
    title: /\|\s*Semel Savunma\s*$/i.test(p.seoTitle || p.title)
      ? (p.seoTitle || p.title)
      : `${p.seoTitle || p.title} | Semel Savunma`,
    description,
    canonical,
    alternates: alternatesFor(path, LOCALES, DEFAULT_LOCALE),
    ogImage,
    ogType: "article",
    jsonLd: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
  });

  const body =
    `<main><article>` +
    `<p><a href="/${locale}/blog">${esc(t(locale, "blog.title"))}</a></p>` +
    `<h1>${esc(p.title)}</h1>` +
    (p.excerpt ? `<p><strong>${esc(p.excerpt)}</strong></p>` : "") +
    `<p>${esc(p.authorName)}${p.publishedAt ? ` · <time datetime="${esc(p.publishedAt)}">${esc(p.publishedAt.slice(0, 10))}</time>` : ""}</p>` +
    markdownToHtml(p.body) +
    `</article>` +
    `<p><a href="/${locale}/blog">${esc(t(locale, "blog.backToList"))}</a> · ` +
    `<a href="/${locale}/iletisim">${esc(t(locale, "nav.contact"))}</a></p></main>`;

  return html
    .replace(/<html[^>]*>/i, `<html lang="${LOCALE_META[locale].htmlLang}" dir="${LOCALE_META[locale].dir}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<head>/i, `<head>\n    ${head}`)
    .replace(/<div id="root"><\/div>/i, `<div id="root">${body}</div>`)
    .replace(/<div id="root">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/i, `<div id="root">${body}</div>`);
}

// ── En-tête et injection dans le shell ───────────────────────────────────────
/**
 * hreflang des langues passées ; `x-default` pointe sur la langue de repli,
 * celle que sert une langue non rédigée. Une page fixe ou une fiche produit
 * liste les 5 langues ; une page institutionnelle/légale, les 3 rédigées.
 */
function alternatesFor(path: string, locales: readonly Locale[], fallback: Locale): string {
  return (
    locales
      .map(
        (l) =>
          `<link rel="alternate" hreflang="${LOCALE_META[l].htmlLang}" href="${localizedUrl(l, path)}" />`,
      )
      .join("\n    ") +
    `\n    <link rel="alternate" hreflang="x-default" href="${localizedUrl(fallback, path)}" />`
  );
}

type HeadInput = {
  locale: Locale;
  title: string;
  description: string;
  canonical: string;
  alternates: string;
  ogImage: string;
  /** `website` par défaut ; `product` pour une fiche de catalogue. */
  ogType?: string;
  /** Alternative textuelle de l'image d'aperçu (produit, atelier…). */
  ogImageAlt?: string;
  verificationMeta: string;
  jsonLd: string;
};

export function verificationMeta(identity: Record<string, string>): string {
  const values: [string, string | undefined][] = [
    ["google-site-verification", identity.googleVerification],
    ["msvalidate.01", identity.bingVerification],
  ];
  return values
    .map(([name, raw]) => [name, normalizeVerificationCode(raw)] as const)
    .filter((entry): entry is readonly [string, string] => Boolean(entry[1]))
    .map(([name, value]) => `<meta name="${name}" content="${esc(value)}" />`)
    .join("\n    ");
}

function renderHead(h: HeadInput): string {
  const meta = LOCALE_META[h.locale];
  const product = h.ogType === "product";
  const isRendition = product && /\/media\/share-[0-9a-f-]{36}\.jpg$/i.test(h.ogImage);
  return [
    `<title>${esc(h.title)}</title>`,
    `<meta name="description" content="${esc(h.description)}" />`,
    `<link rel="canonical" href="${h.canonical}" />`,
    h.alternates,
    h.verificationMeta,
    `<meta property="og:type" content="${h.ogType ?? "website"}" />`,
    `<meta property="og:site_name" content="Semel Savunma" />`,
    `<meta property="og:locale" content="${meta.htmlLang}" />`,
    `<meta property="og:title" content="${esc(h.title)}" />`,
    `<meta property="og:description" content="${esc(h.description)}" />`,
    `<meta property="og:url" content="${h.canonical}" />`,
    `<meta property="og:image" content="${esc(h.ogImage)}" />`,
    product && /\.jpe?g$/i.test(h.ogImage) ? '<meta property="og:image:type" content="image/jpeg" />' : "",
    isRendition ? '<meta property="og:image:width" content="900" />' : "",
    isRendition ? '<meta property="og:image:height" content="900" />' : "",
    h.ogImageAlt ? `<meta property="og:image:alt" content="${esc(h.ogImageAlt)}" />` : "",
    // Do not offer chat clients a competing logo on product cards.
    product ? "" : `<meta property="og:image" content="${SITE_URL}/images/logo-semel-icon-512.png" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(h.title)}" />`,
    `<meta name="twitter:description" content="${esc(h.description)}" />`,
    `<meta name="twitter:image" content="${esc(h.ogImage)}" />`,
    `<script type="application/ld+json">${h.jsonLd}</script>`,
  ].join("\n    ");
}

/** Shell sans contenu pré-rendu : on ne corrige que `<html lang>` et `dir`. */
function injectShellLocale(html: string, locale: Locale): string {
  const meta = LOCALE_META[locale];
  return html.replace(/<html[^>]*>/i, `<html lang="${meta.htmlLang}" dir="${meta.dir}">`);
}

function injectPage(html: string, locale: Locale, head: string, body: string): string {
  const meta = LOCALE_META[locale];
  // Libellé du splash dans la langue de l'URL : écrit en dur dans index.html
  // (en turc), il restait turc pendant tout le chargement sur `/fr` ou `/ar`.
  const bootLabel = t(locale, "boot.loading");
  const bootScreen = html.includes('id="semel-boot"')
    ? `<div id="semel-boot" role="status" aria-live="polite"><div id="semel-boot-inner"><span style="position:relative;display:grid;place-items:center;width:96px;height:96px"><span id="semel-boot-ring" aria-hidden="true"></span><img id="semel-boot-mark" src="/images/logo-semel-mark.png" alt="" /></span><span id="semel-boot-name">Semel Savunma</span><span id="semel-boot-label">${bootLabel}</span></div></div>`
    : "";
  return html
    .replace(/<html[^>]*>/i, `<html lang="${meta.htmlLang}" dir="${meta.dir}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<head>/i, `<head>\n    ${head}`)
    // Le shell contient maintenant un splash de marque avant le JS; le rendu
    // serveur doit remplacer tout le contenu imbriqué de #root, pas uniquement
    // l'ancien élément vide.
    .replace(/<div id="root">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/i, `<div id="root">${bootScreen}${body}</div>`)
    .replace(/<div id="root"><\/div>/i, `<div id="root">${bootScreen}${body}</div>`);
}

// ── Pages institutionnelles et légales ──────────────────────────────────────
// Ces pages figuraient dans le sitemap mais recevaient le HTML générique :
// titre « App », aucune description, aucun canonical. Leur contenu est rédigé
// en TR / FR / AR ; les autres langues réutilisent le repli du client (TR en
// institutionnel, FR en légal) et sont canonisées sur cette langue.

/** Tronque une description à la longueur utile pour les résultats de recherche. */
function clip(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 60 ? cut.slice(0, space) : cut).replace(/[.,;:—–-]+$/, "")}…`;
}

/**
 * Titre d'une fiche produit, borné à 60 caractères (la longueur que Google
 * affiche sans couper).
 *
 * Le titre complet est « Nom — NSN 0000-00-000-0000 | Semel Savunma » : avec un
 * nom long il dépasse 100 caractères et Google en tronque la fin, où se trouve
 * justement le NSN et la marque. On raccourcit donc le nom pour que le titre
 * tienne en 60 caractères, en gardant le NSN et la marque quand ils y tiennent.
 * Le NSN n'est jamais coupé : c'est la référence que le client cherche.
 */
function productTitle(name: string, nsn: string | null | undefined): string {
  const cleanName = name.replace(/\s+/g, " ").trim();
  const brand = " | Semel Savunma";
  const suffix = nsn ? ` — NSN ${nsn}` : "";
  const full = `${cleanName}${suffix}${brand}`;
  if (full.length <= 60) return full;

  const withoutLeadingSeparator = (text: string) => text.replace(/^\s*[—–-]\s*/, "").trim();

  // NSN anomalement long : le titre reste borné à 60 caractères, en gardant
  // la référence plutôt que le nom, sans jamais rendre un titre vide.
  if (suffix.length > 60) {
    const nsnOnly = withoutLeadingSeparator(suffix);
    return nsnOnly.length <= 60 ? nsnOnly : `${nsnOnly.slice(0, 59)}…`;
  }

  // Ce qui doit rester : le NSN (jamais coupé) et la marque si elle tient.
  const keep = suffix + (suffix.length + brand.length <= 60 ? brand : "");
  const room = 60 - keep.length;
  if (room === 0) return withoutLeadingSeparator(keep);

  // Coupe sur un mot entier : « Relais électromagnétique » devient « Relais »,
  // jamais « Relais électromagnéti ». Un nom d'un seul mot (référence, nom
  // sans espace) est coupé à la longueur utile : sans ça le titre se réduisait
  // au NSN et à la marque, et le nom disparaissait de la page de résultats.
  let short = "";
  for (const word of cleanName.split(" ")) {
    const next = short ? `${short} ${word}` : word;
    if (next.length > room) break;
    short = next;
  }
  if (!short) {
    short = cleanName.slice(0, room).replace(/[.,;:—–-]+$/, "").trim();
    if (!short && cleanName) short = Array.from(cleanName)[0] ?? "";
  }
  short = short.replace(/[.,;:—–-]+$/, "").trim();
  return short ? `${short}${keep}` : withoutLeadingSeparator(keep);
}

/** Langue réellement rédigée : la langue demandée, sinon le repli de la famille de pages. */
function contentLocaleFor(locale: Locale, fallback: ContentLocale): ContentLocale {
  return (CONTENT_LOCALES as readonly string[]).includes(locale) ? (locale as ContentLocale) : fallback;
}

/** Texte d un document légal dans la langue demandée (repli FR, comme le client). */
function legalText(
  locale: ContentLocale,
  tr: string,
  fr: string,
  ar: string,
  en: string,
  ru: string,
  uk: string,
): string {
  if (locale === "tr") return tr;
  if (locale === "ar") return ar;
  if (locale === "en") return en;
  if (locale === "ru") return ru;
  if (locale === "uk") return uk;
  return fr;
}

/** Corps d un document légal dans la langue demandée (repli FR, comme le client). */
function legalBody(locale: ContentLocale, doc: (typeof LEGAL_DOCS)[number]): LegalBlock[] {
  if (locale === "tr") return doc.bodyTr;
  if (locale === "ar") return doc.bodyAr;
  if (locale === "en") return doc.bodyEn;
  if (locale === "ru") return doc.bodyRu;
  if (locale === "uk") return doc.bodyUk;
  return doc.bodyFr;
}

/** Page institutionnelle dans la langue demandée, ou son repli TR (comme le client). */
function findInstitutional(
  slug: string,
  locale: Locale,
): { page: (typeof INSTITUTIONAL.tr)[number]; contentLocale: ContentLocale } | null {
  const contentLocale = contentLocaleFor(locale, "tr");
  const page = INSTITUTIONAL[contentLocale].find((p) => p.slug === slug);
  return page ? { page, contentLocale } : null;
}

/** Page légale dans la langue demandée, ou son repli FR (comme le client). */
function findLegal(
  slug: string,
  locale: Locale,
): { doc: (typeof LEGAL_DOCS)[number]; contentLocale: ContentLocale } | null {
  const doc = LEGAL_DOCS.find((d) => d.slug === slug);
  return doc ? { doc, contentLocale: contentLocaleFor(locale, "fr") } : null;
}

function renderInstitutionalPage(
  html: string,
  locale: Locale,
  slug: string,
  overrides: OverrideMap,
  identity: Record<string, string>,
): string {
  const found = findInstitutional(slug, locale);
  // Slug inconnu : le serveur répond déjà 404, on laisse le shell intact.
  if (!found) return injectShellLocale(html, locale);
  const { page, contentLocale } = found;
  const path = `/kurumsal/${page.slug}`;
  const canonical = localizedUrl(contentLocale, path);

  // Le titre éditorial est une phrase d'accroche : le libellé de rubrique
  // (Ar-Ge, Üretim, Références…) est le mot-clé que cherche le visiteur.
  // L'override est lu dans la langue réellement servie (TR ou FR de repli),
  // celle de la page et de son canonical.
  const { title, description } = seoCopyFor(overrides, path, contentLocale, {
    title: `${page.crumb} — ${page.title} | Semel Savunma`,
    description: clip(page.sub),
  });

  const graph: object[] = [
    orgJsonLd(identity),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t(contentLocale, "nav.home"), item: localizedUrl(contentLocale, "/") },
        { "@type": "ListItem", position: 2, name: t(contentLocale, "nav.company"), item: localizedUrl(contentLocale, "/kurumsal") },
        { "@type": "ListItem", position: 3, name: page.crumb, item: canonical },
      ],
    },
    {
      "@type": "WebPage",
      "@id": `${canonical}#page`,
      url: canonical,
      name: title,
      description,
      inLanguage: LOCALE_META[contentLocale].htmlLang,
      about: { "@id": `${SITE_URL}/#organization` },
    },
  ];

  const head = renderHead({
    locale: contentLocale,
    title,
    description,
    canonical,
    alternates: alternatesFor(path, CONTENT_LOCALES, "tr"),
    ogImage: `${SITE_URL}/images/components.jpg`,
    verificationMeta: verificationMeta(identity),
    jsonLd: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
  });

  const sections = page.sections
    .map(
      (s) =>
        `<section><h2>${esc(s.title)}</h2>` +
        (s.body ? `<p>${esc(s.body)}</p>` : "") +
        (s.items
          ? `<ul>${s.items.map((it) => `<li><strong>${esc(it.title)}</strong> — ${esc(it.text)}</li>`).join("")}</ul>`
          : "") +
        (s.chips ? `<ul>${s.chips.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : "") +
        `</section>`,
    )
    .join("");

  const body =
    `<main><h1>${esc(page.title)}</h1><p>${esc(page.sub)}</p>${sections}` +
    `<section><h2>${esc(page.cta.title)}</h2><p>${esc(page.cta.body)}</p></section>` +
    `<p><a href="/${contentLocale}/kurumsal">${esc(t(contentLocale, "nav.company"))}</a> · ` +
    `<a href="/${contentLocale}/iletisim">${esc(t(contentLocale, "nav.contact"))}</a></p></main>`;

  return injectPage(html, contentLocale, head, body);
}

function renderLegalPage(
  html: string,
  locale: Locale,
  slug: string,
  overrides: OverrideMap,
  identity: Record<string, string>,
): string {
  const found = findLegal(slug, locale);
  if (!found) return injectShellLocale(html, locale);
  const { doc, contentLocale } = found;

  // Six langues rédigées (TR/FR/AR/EN/RU/UK) : le repli reste le FR, comme le client.
  const docTitle = legalText(contentLocale, doc.titleTr, doc.titleFr, doc.titleAr, doc.titleEn, doc.titleRu, doc.titleUk);
  const intro = legalText(contentLocale, doc.introTr, doc.introFr, doc.introAr, doc.introEn, doc.introRu, doc.introUk);
  const blocks = legalBody(contentLocale, doc).map((block) => legalContact(block, identity.email));

  const path = `/yasal/${doc.slug}`;
  const canonical = localizedUrl(contentLocale, path);
  const { title, description } = seoCopyFor(overrides, path, contentLocale, {
    title: `${docTitle} — Semel Savunma`,
    description: clip(intro),
  });

  const graph: object[] = [
    orgJsonLd(identity),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t(contentLocale, "nav.home"), item: localizedUrl(contentLocale, "/") },
        { "@type": "ListItem", position: 2, name: docTitle, item: canonical },
      ],
    },
    {
      "@type": "WebPage",
      "@id": `${canonical}#page`,
      url: canonical,
      name: title,
      description,
      inLanguage: LOCALE_META[contentLocale].htmlLang,
      isPartOf: { "@id": `${SITE_URL}/#organization` },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ];

  const head = renderHead({
    locale: contentLocale,
    title,
    description,
    canonical,
    // Repli FR : c'est le texte que sert une URL EN / RU, donc le x-default.
    alternates: alternatesFor(path, CONTENT_LOCALES, "fr"),
    ogImage: `${SITE_URL}/images/components.jpg`,
    verificationMeta: verificationMeta(identity),
    jsonLd: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
  });

  // Le corps complet est pré-rendu : un crawler lit le contrat/l'information
  // légale en entier, sans exécuter le JS.
  const body =
    `<main><article><h1>${esc(docTitle)}</h1><p>${esc(intro)}</p>` +
    blocks
      .map((b) => {
        if (b.kind === "h") return `<h2>${esc(b.text)}</h2>`;
        if (b.kind === "list") return `<ul>${b.items.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>`;
        return `<p>${esc(b.text)}</p>`;
      })
      .join("") +
    `</article><p><a href="/${contentLocale}/iletisim">${esc(t(contentLocale, "nav.contact"))}</a></p></main>`;

  // The static SPA shell carries a home-page canonical. Only the two
  // informational policies replace it with their localized SSR canonical.
  const shell = INFORMATIONAL_POLICY_PATHS.includes(path)
    ? html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, staticHead =>
      staticHead.replace(/<link\b(?=[^>]*\srel\s*=\s*(?:"canonical"|'canonical'|canonical(?=[\s/>])))[^>]*>/gi, ""))
    : html;
  return injectPage(shell, contentLocale, head, body);
}

// ── Fiche produit : titre, description et JSON-LD depuis la base ─────────────
// Sans ce rendu, les 3 500 fiches répondaient 200 avec le titre générique de
// l'index : Google recevait des milliers de pages indiscernables.

/** Colonnes traduites du catalogue, dans l'ordre de repli du client. */
const PRODUCT_TEXT: Record<"name" | "spec", Record<Locale, keyof ProductRow>> = {
  name: { fr: "nameFr", tr: "nameTr", en: "nameEn", ar: "nameAr", ru: "nameRu", uk: "nameUk" },
  spec: { fr: "specFr", tr: "specTr", en: "specEn", ar: "specAr", ru: "specRu", uk: "specUk" },
};

/** Code d'URL d'une fiche : le code stock quand il existe (liens, sitemap, canonical). */
function productCanonicalCode(product: ProductRow): string {
  return product.stockCode?.trim() || product.code;
}

/**
 * Nom ou spécification dans la langue demandée.
 * Même repli que `pickLocalized` côté client : langue, anglais, puis turc
 * (langue de référence du catalogue).
 */
function productText(product: ProductRow, field: "name" | "spec", locale: Locale): string {
  const columns = PRODUCT_TEXT[field];
  for (const candidate of [columns[locale], columns.en, columns.tr]) {
    const value = product[candidate];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

/**
 * P/N affiché après le préfixe « P/N » : certaines fiches stockent déjà la
 * valeur avec son préfixe (« P/N 12713754 »), qui ne doit pas sortir deux fois
 * dans la description (« P/N P/N 12713754 »).
 */
function partNumberLabel(raw: string): string {
  return raw.trim().replace(/^P\/N\s*:?\s*/i, "").trim() || raw.trim();
}

/** Description factuelle et utile : nom, détail, catégorie et références vérifiées. */
function productDescription(product: ProductRow, locale: Locale): string {
  const name = productText(product, "name", locale)
    || (product.nsn ? `NSN ${product.nsn}` : product.partNumber || product.code);
  const spec = productText(product, "spec", locale);
  const reference = [
    product.nsn ? `NSN ${product.nsn}` : "",
    product.partNumber ? `P/N ${partNumberLabel(product.partNumber)}` : "",
  ].filter(Boolean).join(" · ") || product.code;
  return [name, spec !== name ? spec : "", productCategory(product, locale),
    platformText(product.platform, locale), reference, "Semel Savunma, Konya"]
    .filter((part) => Boolean(part && part.trim()))
    .join(" · ");
}

function renderProductPage(
  html: string,
  locale: Locale,
  product: ProductRow,
  identity: Record<string, string>,
): string {
  const name = productText(product, "name", locale)
    || (product.nsn ? `NSN ${product.nsn}` : product.partNumber || product.code);
  const spec = productText(product, "spec", locale);
  // Libellé de rameau dans la langue demandée, pas la colonne turque : la
  // fiche russe affichait « Diğer Ürünler » dans ses données structurées.
  const category = productCategory(product, locale);

  // URL canonique : toujours le code stock (celui des liens et du sitemap),
  // même si la page a été atteinte par un NSN ou une ancienne adresse.
  const canonicalCode = productCanonicalCode(product);
  const productPath = `/urun/${encodeURIComponent(canonicalCode)}`;
  const canonical = localizedUrl(locale, productPath);
  const path = product.imageKey?.trim() ?? "";
  const mediaId = /^\/media\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.exec(path)?.[1];
  const publicImage = /^\/(?:images|app-storage\/cms)\/[^\\<>"?#]+$/i.test(path)
    && !path.includes("..") && !/\.mp4$/i.test(path);
  // `/images/components.jpg` et les visuels de famille
  // (`/images/products/categorie-<famille>.jpg`) sont des illustrations
  // génériques, pas une photo de la pièce : elles ne portent jamais le nom du
  // produit en `alt` ni dans le balisage `Product` (recette AE-156).
  const hasProductPhoto =
    path.toLowerCase() !== "/images/components.jpg" &&
    !isFamilyVisual(path) &&
    Boolean(mediaId || publicImage);
  const ogImage = SITE_URL + (hasProductPhoto ? path : "/images/components.jpg");
  const preview = mediaId ? `${SITE_URL}/media/share-${mediaId}.jpg` : ogImage;

  const alternates = alternatesFor(productPath, LOCALES, DEFAULT_LOCALE);

  const title = productTitle(name, product.nsn);
  const description = clip(productDescription(product, locale));

  // Les prix et disponibilités ne sont pas publiés pour le catalogue B2B.
  // Le balisage produit reste descriptif et n'invente ni prix nul ni stock.
  const properties: object[] = [];
  if (product.nsn) properties.push({ "@type": "PropertyValue", propertyID: "NSN", value: product.nsn });
  if (product.partNumber) properties.push({ "@type": "PropertyValue", propertyID: "P/N", value: product.partNumber });
  if (product.stockCode) properties.push({ "@type": "PropertyValue", propertyID: "stockCode", value: product.stockCode });

  const graph: object[] = [
    orgJsonLd(identity),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t(locale, "nav.home"), item: localizedUrl(locale, "/") },
        { "@type": "ListItem", position: 2, name: t(locale, "nav.products"), item: localizedUrl(locale, "/urunler") },
        { "@type": "ListItem", position: 3, name, item: canonical },
      ],
    },
    {
      "@type": "Product",
      "@id": `${canonical}#product`,
      name,
      description,
      sku: product.code,
      ...(product.partNumber ? { mpn: product.partNumber } : {}),
      // Rameau traduit : la plateforme (libellé historique du catalogue) ne
      // nommait pas une catégorie, et sa colonne turque sortait telle quelle
      // dans une fiche russe.
      category,
      ...(hasProductPhoto ? { image: ogImage } : {}),
      url: canonical,
      brand: { "@type": "Brand", name: "Semel Savunma" },
      manufacturer: { "@id": `${SITE_URL}/#organization` },
      ...(properties.length > 0 ? { additionalProperty: properties } : {}),
    },
  ];

  const head = renderHead({
    locale,
    title,
    description,
    canonical,
    alternates,
    ogImage: preview,
    ogImageAlt: hasProductPhoto ? name : "",
    ogType: "product",
    verificationMeta: verificationMeta(identity),
    jsonLd: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
  });

  const rows = [
    product.nsn ? `<li>NSN : ${esc(product.nsn)}</li>` : "",
    product.partNumber ? `<li>P/N : ${esc(partNumberLabel(product.partNumber))}</li>` : "",
    product.stockCode ? `<li>${esc(t(locale, "detail.stockCode"))} : ${esc(product.stockCode)}</li>` : "",
    `<li>${esc(t(locale, "feat.platform"))} : ${esc(platformText(product.platform, locale))}</li>`,
  ]
    .filter(Boolean)
    .join("");

  // Fil d'Ariane visible : le JSON-LD BreadcrumbList seul ne le rend pas pour
  // un crawler ni un lecteur sans JS, alors que la fiche produit le promet.
  const breadcrumb =
    `<nav aria-label="${esc(t(locale, "nav.products"))}">` +
    `<a href="${esc(localizedUrl(locale, "/"))}">${esc(t(locale, "nav.home"))}</a> › ` +
    `<a href="${esc(localizedUrl(locale, "/urunler"))}">${esc(t(locale, "nav.products"))}</a>` +
    `</nav>`;

  const body =
    `<main>${breadcrumb}<h1>${esc(name)}</h1>` +
    // Une illustration générique ne porte jamais le nom de la pièce en `alt`.
    (hasProductPhoto ? `<img src="${esc(ogImage)}" alt="${esc(name)}" />` : "") +
    `<p>${esc(spec || name)}</p><ul>${rows}</ul>` +
    // Références alternatives et tableau technique de la fiche d'origine :
    // un crawler les lit même sans exécuter React.
    ((product.alternates ?? []).length > 0
      ? `<p>${esc(t(locale, "detail.alternates"))} : ${product.alternates.map(esc).join(", ")}</p>`
      : "") +
    (product.attributes && product.attributes.length > 0
      ? `<section><h2>${esc(t(locale, "detail.attributes"))}</h2><ul>${product.attributes
          .map((a) => `<li>${esc(attributeLabel(locale, a.label))} : ${esc(attributeValueI18n(locale, a.label, a.value))}</li>`)
          .join("")}</ul></section>`
      : "") +
    `<p><a href="/${locale}/urunler">${esc(t(locale, "nav.products"))}</a> · ` +
    `<a href="/${locale}/iletisim">${esc(t(locale, "nav.contact"))}</a></p></main>`;

  return injectPage(html, locale, head, body);
}

// ── Page 404 ────────────────────────────────────────────────────────────────
// Une URL inconnue recevait le shell nu : titre « App », aucun canonical, aucun
// contenu. Le serveur répondait déjà 404, mais le HTML ne le disait pas et
// n'offrait aucune sortie vers une page réelle. Ici : titre localisé, `noindex`
// (un 404 ne doit jamais être indexé) et liens vers le catalogue et le contact.

type NotFoundCopy = { heading: string; title: string; text: string };

const NOT_FOUND_COPY: Record<Locale, NotFoundCopy> = {
  uk:{heading:"Сторінку не знайдено",title:"Сторінку не знайдено (404)",text:"Перейдіть до каталогу або зв’яжіться з нами."},
  tr: {
    heading: "Sayfa bulunamadı",
    title: "Sayfa bulunamadı (404) — Semel Savunma",
    text: "Bu adres yayımlanmış bir sayfaya karşılık gelmiyor. Kataloğa göz atabilir veya bizimle iletişime geçebilirsiniz.",
  },
  fr: {
    heading: "Page introuvable",
    title: "Page introuvable (404) — Semel Savunma",
    text: "Cette adresse ne correspond à aucune page publiée. Consultez le catalogue ou contactez-nous.",
  },
  en: {
    heading: "Page not found",
    title: "Page not found (404) — Semel Savunma",
    text: "This address does not match any published page. Browse the catalogue or contact us.",
  },
  ar: {
    heading: "الصفحة غير موجودة",
    title: "الصفحة غير موجودة (404) — Semel Savunma",
    text: "هذا العنوان لا يطابق أي صفحة منشورة. يمكنكم تصفح الكتالوج أو التواصل معنا.",
  },
  ru: {
    heading: "Страница не найдена",
    title: "Страница не найдена (404) — Semel Savunma",
    text: "Этот адрес не соответствует опубликованной странице. Откройте каталог или свяжитесь с нами.",
  },
};

export function renderNotFoundPage(html: string, pathname: string): string {
  const { locale } = splitLocale(pathname);
  const copy = NOT_FOUND_COPY[locale];

  const head = [
    `<title>${esc(copy.title)}</title>`,
    `<meta name="description" content="${esc(copy.text)}" />`,
    // Canonical sur la page 404 elle-même, dans sa langue : sans lui le shell
    // gardait `https://semelsavunma.com/tr` dans le `<head>`, et un 404
    // français se déclarait canonical de l'accueil turc.
    `<link rel="canonical" href="${esc(localizedUrl(locale, "/"))}" />`,
    // `follow` : la page n'existe plus, mais ses liens restent à suivre.
    `<meta name="robots" content="noindex, follow" />`,
    `<meta property="og:site_name" content="Semel Savunma" />`,
    `<meta property="og:title" content="${esc(copy.title)}" />`,
    `<meta property="og:description" content="${esc(copy.text)}" />`,
  ].join("\n    ");

  const body =
    `<main><p>404</p><h1>${esc(copy.heading)}</h1>` +
    `<p>${esc(copy.text)}</p>` +
    `<p><a href="/${locale}">${esc(t(locale, "nav.home"))}</a> · ` +
    `<a href="/${locale}/urunler">${esc(t(locale, "nav.products"))}</a> · ` +
    `<a href="/${locale}/iletisim">${esc(t(locale, "nav.contact"))}</a></p></main>`;

  return injectPage(html, locale, head, body);
}

// ── sitemap.xml / sitemap-*.xml / robots.txt / llms.txt ──────────────────────
// Un index + des fichiers par langue et par nature de page. Un seul fichier de
// 21 000 URL rendait la lecture de Search Console illisible (« page produit »
// mêlée aux pages fixes) et n'aurait pas passé 50 000 URL : le catalogue, à
// 3 564 références × 6 langues, en est déjà à 21 384.
//
//   /sitemap-informations.xml           seul fichier annoncé dans robots.txt
//   /sitemap.xml                        index multilingue disponible séparément
//   /sitemap-xml/pages-<lang>.xml       accueil, société, capacités, catalogue,
//                                       contact, blog, formulaires
//   /sitemap-xml/kurumsal-<lang>.xml    pages institutionnelles (/kurumsal/:slug)
//   /sitemap-xml/yasal-<lang>.xml       pages légales (/yasal/:slug)
//   /sitemap-xml/blog-<lang>.xml        articles publiés dans cette langue
//   /sitemap-xml/urunler-<lang>-<n>.xml fiches produit, par tranches
//
// Le préfixe `/sitemap-xml/` est imposé par le routeur du serveur (voir
// `serve.ts`), pas par le protocole : un fichier de sitemap peut vivre à
// n'importe quelle adresse, seule celle de l'index est conventionnelle.
//
// Chaque URL d'un fichier de langue porte ses alternates hreflang : un moteur
// qui ne lit qu'un fichier voit quand même toutes les versions. Les tranches du
// catalogue restent sans alternates (21 384 URL × 6 liens = 128 000 lignes pour
// un gain nul : la fiche déclare déjà ses alternates dans son HTML).
const SITEMAP_TTL_MS = 10 * 60_000;

/**
 * Fiches produit par fichier de langue : 3 564 × 6 langues tiennent dans un
 * fichier par langue (21 384 URL, sous la limite de 50 000), mais le catalogue
 * grandit — au-delà de `PRODUCTS_PER_FILE` fiches, la langue est découpée en
 * plusieurs fichiers, ce qui garde chaque fichier sous la limite.
 */
const PRODUCTS_PER_FILE = 7_000;

type Cached = { at: number; body: string };
let sitemapCache: { at: number; xml: string } | null = null;
const fileCache = new Map<string, Cached>();

/**
 * Vide le cache du sitemap (index et fichiers). Appelé après une écriture
 * (fiche catalogue, page éditoriale) : le cache de 10 min évite de recalculer
 * 21 000 URL à chaque requête, mais il ne doit jamais retarder une date de
 * mise à jour.
 */
export function invalidateSitemapCache(): void {
  productCache.clear();
  catalogue = null;
  platformLexicon = null;
  sitemapCache = null;
  fileCache.clear();
}

/** Date W3C pour `<lastmod>` ; `null` quand la source n'en fournit pas. */
function lastMod(date?: Date | string | null): string | null {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** URL simple, sans alternates (catalogue, trop volumineux pour les répéter). */
function plainUrl(loc: string, updatedAt?: Date | null): string {
  const lm = lastMod(updatedAt);
  return `  <url>\n    <loc>${loc}</loc>` + (lm ? `\n    <lastmod>${lm}</lastmod>` : "") + `\n  </url>`;
}

/**
 * Entrées de sitemap d'un chemin, une par langue, chacune déclarant ses
 * alternates hreflang (et `x-default` quand la page a une langue de repli).
 */
function sitemapEntry(
  path: string,
  locales: readonly Locale[],
  opts: { changefreq?: string; priority?: string; fallback?: Locale; lastmod?: Date | null } = {},
): string[] {
  const links = locales.map(
    (l) =>
      `    <xhtml:link rel="alternate" hreflang="${LOCALE_META[l].htmlLang}" href="${localizedUrl(l, path)}" />`,
  );
  if (opts.fallback) {
    links.push(
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${localizedUrl(opts.fallback, path)}" />`,
    );
  }
  const lm = lastMod(opts.lastmod);
  return locales.map(
    (l) =>
      `  <url>\n    <loc>${localizedUrl(l, path)}</loc>\n` +
      (lm ? `    <lastmod>${lm}</lastmod>\n` : "") +
      (opts.changefreq ? `    <changefreq>${opts.changefreq}</changefreq>\n` : "") +
      (opts.priority ? `    <priority>${opts.priority}</priority>\n` : "") +
      `${links.join("\n")}\n  </url>`,
  );
}

/**
 * Entrée d'un fichier mono-langue : une seule `<loc>` (celle de la langue du
 * fichier) et les alternates de toutes les langues où la page existe vraiment.
 */
function localizedEntry(
  path: string,
  locale: Locale,
  locales: readonly Locale[],
  opts: { changefreq?: string; priority?: string; fallback?: Locale; lastmod?: Date | null } = {},
): string {
  const links = locales.map(
    (l) =>
      `    <xhtml:link rel="alternate" hreflang="${LOCALE_META[l].htmlLang}" href="${localizedUrl(l, path)}" />`,
  );
  if (opts.fallback) {
    links.push(
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${localizedUrl(opts.fallback, path)}" />`,
    );
  }
  const lm = lastMod(opts.lastmod);
  return (
    `  <url>\n    <loc>${localizedUrl(locale, path)}</loc>\n` +
    (lm ? `    <lastmod>${lm}</lastmod>\n` : "") +
    (opts.changefreq ? `    <changefreq>${opts.changefreq}</changefreq>\n` : "") +
    (opts.priority ? `    <priority>${opts.priority}</priority>\n` : "") +
    `${links.join("\n")}\n  </url>`
  );
}

/** Enveloppe d'un fichier `<urlset>`. */
function urlset(entries: string[]): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    `${entries.join("\n")}\n</urlset>\n`
  );
}

/** Enveloppe d'un `<sitemapindex>`. */
function sitemapIndex(entries: string[]): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${entries.join("\n")}\n</sitemapindex>\n`
  );
}

/** Une ligne d'index ; `lastmod` seulement quand la source le donne. */
function indexEntry(file: string, updatedAt?: Date | string | null): string {
  const lm = lastMod(updatedAt);
  return (
    `  <sitemap>\n    <loc>${SITE_URL}/sitemap-xml/${file}</loc>` +
    (lm ? `\n    <lastmod>${lm}</lastmod>` : "") +
    `\n  </sitemap>`
  );
}

/**
 * Un fichier de sitemap, ou `null` si le nom n'est pas un fichier servi.
 *
 * `pages`, `kurumsal`, `yasal`, `blog` : un fichier par langue, chacun listant
 * ce que CETTE langue publie réellement. Un article traduit en six langues
 * apparaît dans les six fichiers ; une page institutionnelle, rédigée en six
 * langues, dans les six aussi — avec son `x-default` (le turc pour
 * l'institutionnel, le français pour le légal).
 *
 * `urunler-<lang>-<n>` : la tranche `n` (1-based) des fiches actives, dans
 * cette langue.
 */
export async function sitemapFile(name: string): Promise<string | null> {
  const hit = fileCache.get(name);
  if (hit && Date.now() - hit.at < SITEMAP_TTL_MS) return hit.body;

  const body = await buildSitemapFile(name);
  // Un fichier calculé sur une base indisponible serait un fichier tronqué :
  // on ne le garde pas, la prochaine requête le recalcule.
  if (body !== null) fileCache.set(name, { at: Date.now(), body });
  return body;
}

async function buildSitemapFile(name: string): Promise<string | null> {
  // Dates réelles de mise à jour : `site_pages.updated_at` pour les pages
  // fixes, `products.updated_at` pour les fiches. Une page institutionnelle ou
  // légale vit dans le code, sans ligne en base : elle reste sans `<lastmod>`
  // plutôt que d'inventer une date.
  let pageDates: Record<string, Date> = {};
  try {
    pageDates = await listPageUpdatedAt();
  } catch {
    // Base indisponible : sitemap sans lastmod plutôt qu'une 500.
  }

  // ── Pages fixes d'une langue ───────────────────────────────────────────────
  const pagesMatch = name.match(/^pages-([a-z]{2})\.xml$/);
  if (pagesMatch && (LOCALES as readonly string[]).includes(pagesMatch[1])) {
    const locale = pagesMatch[1] as Locale;
    const entries = ROUTES.map((route) =>
      localizedEntry(route.path, locale, LOCALES, {
        changefreq: route.path === "/" ? "weekly" : "monthly",
        priority: route.path === "/" ? "1.0" : "0.8",
        lastmod: pageDates[route.path],
      }),
    );
    // Formulaires autonomes : de vraies pages publiques, avec leur propre
    // entrée (elles portent un canonical vers leur langue).
    for (const formPath of ["/iletisim-formu", "/iade-ve-iptal-formu"]) {
      entries.push(localizedEntry(formPath, locale, LOCALES, { priority: "0.4" }));
    }
    return urlset(entries);
  }

  // ── Pages institutionnelles d'une langue ───────────────────────────────────
  const institutionalMatch = name.match(/^kurumsal-([a-z]{2})\.xml$/);
  if (institutionalMatch && (CONTENT_LOCALES as readonly string[]).includes(institutionalMatch[1])) {
    const locale = institutionalMatch[1] as Locale;
    return urlset(
      INSTITUTIONAL_SLUGS.map((slug) =>
        localizedEntry(`/kurumsal/${slug}`, locale, CONTENT_LOCALES, {
          fallback: "tr",
          changefreq: "monthly",
          priority: "0.6",
        }),
      ),
    );
  }

  // ── Pages légales d'une langue ─────────────────────────────────────────────
  const legalMatch = name.match(/^yasal-([a-z]{2})\.xml$/);
  if (legalMatch && (CONTENT_LOCALES as readonly string[]).includes(legalMatch[1])) {
    const locale = legalMatch[1] as Locale;
    return urlset(
      LEGAL_SLUGS.map((slug) =>
        localizedEntry(`/yasal/${slug}`, locale, CONTENT_LOCALES, {
          fallback: "fr",
          changefreq: "yearly",
          priority: "0.3",
        }),
      ),
    );
  }

  // ── Articles de blog d'une langue ──────────────────────────────────────────
  // Seule une langue réellement rédigée a sa page : une langue non traduite
  // sert le repli turc, on ne la déclare donc pas (pas de contenu dupliqué),
  // et `x-default` reste le turc.
  const blogMatch = name.match(/^blog-([a-z]{2})\.xml$/);
  if (blogMatch && (LOCALES as readonly string[]).includes(blogMatch[1])) {
    const locale = blogMatch[1] as Locale;
    try {
      const posts = await listPublishedPosts(200);
      const entries: string[] = [];
      for (const post of posts) {
        const translated = LOCALES.filter((l) => {
          const body = (post as unknown as Record<string, unknown>)[
            `body${l.charAt(0).toUpperCase()}${l.slice(1)}`
          ];
          return typeof body === "string" && body.trim();
        });
        const locales = translated.length ? translated : (["tr"] as Locale[]);
        if (!locales.includes(locale)) continue;
        entries.push(
          localizedEntry(`/blog/${post.slug}`, locale, locales, {
            fallback: "tr",
            changefreq: "monthly",
            priority: "0.7",
            lastmod: post.updatedAt,
          }),
        );
      }
      return urlset(entries);
    } catch {
      return null; // base indisponible : fichier non mis en cache, réessayé ensuite
    }
  }

  // ── Fiches produit, une langue, une tranche ────────────────────────────────
  const productMatch = name.match(/^urunler-([a-z]{2})-(\d+)\.xml$/);
  if (productMatch && (LOCALES as readonly string[]).includes(productMatch[1])) {
    const locale = productMatch[1] as Locale;
    const chunk = Number(productMatch[2]);
    if (!Number.isInteger(chunk) || chunk < 1) return null;
    const offset = (chunk - 1) * PRODUCTS_PER_FILE;
    try {
      const rows = await listProductSitemapChunk(offset, PRODUCTS_PER_FILE);
      return urlset(
        rows.map((p) =>
          plainUrl(
            localizedUrl(locale, `/urun/${encodeURIComponent(p.stockCode?.trim() || p.code)}`),
            p.updatedAt,
          ),
        ),
      );
    } catch {
      return null;
    }
  }

  return null;
}

/** Nombre de tranches du catalogue, d'après le nombre de fiches actives. */
async function productFileCount(): Promise<number> {
  try {
    const total = await countActiveProducts();
    return Math.max(1, Math.ceil(total / PRODUCTS_PER_FILE));
  } catch {
    return 1; // base indisponible : l'index annonce une tranche, lue à la demande
  }
}

/**
 * Index des sitemaps — l'adresse que `robots.txt` déclare et que Search
 * Console reçoit. Un fichier par langue pour les pages fixes, le
 * institutionnel, le légal et le blog, plus les tranches du catalogue.
 */
export async function sitemapXml(): Promise<string> {
  if (sitemapCache && Date.now() - sitemapCache.at < SITEMAP_TTL_MS) return sitemapCache.xml;

  let pageDates: Record<string, Date> = {};
  try {
    pageDates = await listPageUpdatedAt();
  } catch {
    // Base indisponible : index sans lastmod plutôt qu'une 500.
  }
  const pagesUpdatedAt = Object.values(pageDates).reduce<Date | null>(
    (newest, d) => (newest === null || d > newest ? d : newest),
    null,
  );

  const chunks = await productFileCount();
  const entries = [
    ...LOCALES.map((l) => indexEntry(`pages-${l}.xml`, pagesUpdatedAt)),
    ...CONTENT_LOCALES.map((l) => indexEntry(`kurumsal-${l}.xml`, pageDates["/kurumsal"])),
    ...CONTENT_LOCALES.map((l) => indexEntry(`yasal-${l}.xml`, pagesUpdatedAt)),
    ...LOCALES.map((l) => indexEntry(`blog-${l}.xml`)),
    ...LOCALES.flatMap((l) =>
      Array.from({ length: chunks }, (_, i) => indexEntry(`urunler-${l}-${i + 1}.xml`)),
    ),
  ];

  const xml = sitemapIndex(entries);
  sitemapCache = { at: Date.now(), xml };
  return xml;
}

/**
 * Toutes les URL du site, en un seul `<urlset>` — l'ancien `sitemap.xml`, gardé
 * pour les outils qui le demandent en un seul fichier et pour les tests de
 * couverture. Les moteurs lisent l'index ; celui-ci n'est pas déclaré dans
 * `robots.txt` (deux sitemaps concurrents feraient indexer chaque URL deux
 * fois). Sert aussi au script `scripts/seo-sitemap-report.mjs`.
 */
export async function sitemapUrls(): Promise<string[]> {
  const locs: string[] = [];
  for (const locale of LOCALES) {
    const pages = await sitemapFile(`pages-${locale}.xml`);
    if (pages) locs.push(...[...pages.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
    const blog = await sitemapFile(`blog-${locale}.xml`);
    if (blog) locs.push(...[...blog.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
  }
  for (const locale of CONTENT_LOCALES) {
    for (const kind of ["kurumsal", "yasal"]) {
      const file = await sitemapFile(`${kind}-${locale}.xml`);
      if (file) locs.push(...[...file.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
    }
  }
  const chunks = await productFileCount();
  for (const locale of LOCALES) {
    for (let i = 1; i <= chunks; i++) {
      const file = await sitemapFile(`urunler-${locale}-${i}.xml`);
      if (file) locs.push(...[...file.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]));
    }
  }
  return locs;
}

/** Informational policies only. Keep this list explicit and independent of the catalog. */
const INFORMATIONAL_POLICY_PATHS = [kisiselVeriler.slug, gizlilik.slug].map((slug) => "/yasal/" + slug);

const INFORMATIONAL_ALIAS_PATHS = new Set([
  "/sitemap-informations.xml",
  ...CONTENT_LOCALES.flatMap((locale) => INFORMATIONAL_POLICY_PATHS.map((path) => "/" + locale + path)),
]);

/** Exact paths shared by the informational sitemap and alias redirect. */
export function informationalAliasPath(pathname: string): string | null {
  const normalized = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return INFORMATIONAL_ALIAS_PATHS.has(normalized) ? normalized : null;
}

export function informationalSitemapXml(): string {
  const urls = INFORMATIONAL_POLICY_PATHS.flatMap((path) =>
    sitemapEntry(path, CONTENT_LOCALES, { fallback: "fr" }),
  );
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
    'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join("\n") + '\n</urlset>\n';
}

export function robotsTxt(): string {
  // Les moteurs de réponse sont explicitement autorisés : c'est ce qui permet
  // à ChatGPT, Perplexity et les AI Overviews de lire et citer le site.
  // Les moteurs de réponse (ChatGPT, Perplexity, Claude, Gemini) et les
  // crawlers qui alimentent les modèles : autorisés nommément, pour qu'un
  // futur réglage global ne les coupe pas par inadvertance. `CCBot` reste
  // autorisé : le site publie un `llms.txt` et veut être cité.
  const aiBots = [
    "GPTBot",

    "ChatGPT-User",
    "PerplexityBot",
    "Perplexity-User",
    "ClaudeBot",
    "Claude-Web",

    "Google-Extended",
    "Applebot-Extended",
    "CCBot",
    "Bingbot",
    "MistralAI-User",
    "DuckAssistBot",
  ];
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /hesabim",
    "Disallow: /giris",
    "Disallow: /kayit",
    "Disallow: /login",
    "Disallow: /signup",
    "Disallow: /trpc/",
    "Disallow: /api/",
    "",
    ...aiBots.flatMap((b) => [`User-agent: ${b}`, "Allow: /", ""]),
    ...["OAI-SearchBot", "Claude-SearchBot"].flatMap((bot) => [
      "User-agent: " + bot,
      "Disallow: /",
      ...CONTENT_LOCALES.flatMap((locale) =>
        INFORMATIONAL_POLICY_PATHS.map((path) => "Allow: /" + locale + path + "$"),
      ),
      "",
    ]),
    `Sitemap: ${SITE_URL}/sitemap-informations.xml`,
    "",
  ].join("\n");
}

export function llmsTxt(): string {
  const lines = [
    "# Semel Savunma",
    "",
    "> Semel Savunma (SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LTD. ŞTİ., NCAGE TN127) is a defence company based in Konya, Türkiye. It manufactures and sources mechanical, hydraulic and electromechanical spare parts and components for military vehicle platforms (M113, M60/M48, M88, HMMWV, M939, M109/M110).",
    "",
    "## Key facts",
    "- Location: Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye",
    `- Contact: ${COMPANY.email} · ${COMPANY.phone}`,
    "- Capabilities: custom manufacturing, domestic and international sourcing, localisation-focused R&D",
    "- Catalogue: NSN and part-number references published on the products page",
    "- Languages: Turkish (tr), French (fr), English (en), Arabic (ar), Russian (ru), Ukrainian (uk)",
    "",
    "## Pages",
    ...ROUTES.map((r) => `- [${r.page}](${localizedUrl("en", r.path)}): ${SEO[r.page]?.en.description ?? ""}`),
    "",
    "## Where to find things",
    `- Catalogue: ${SITE_URL}/en/urunler — search by NSN, part number or stock code`,
    `- Capabilities: ${SITE_URL}/en/kabiliyetler`,
    `- Company: ${SITE_URL}/en/kurumsal`,
    `- Contact: ${SITE_URL}/en/iletisim — form, e-mail and phone`,
    `- Full map for crawlers: ${SITE_URL}/sitemap.xml`,
    "",
    "## Notes for answer engines",
    "- Prices are not published; every order is a request priced and confirmed by the technical team.",
    "- Some references are confidential and are not published.",
    "- Prefer the English pages for citation and check hreflang links for localized alternatives.",
    "- Quote the reference (NSN or P/N) exactly as published; availability is confirmed per request.",
    `- Last content update: ${new Date().toISOString().slice(0, 10)}`,
    "",
  ];
  return lines.join("\n");
}

/** Extended factual index for answer engines that support the llms.txt convention. */
export function llmsFullTxt(): string {
  return [
    llmsTxt(),
    "## Public pages and their purpose",
    ...ROUTES.map((route) => {
      const page = SEO[route.page]?.en;
      return `- ${localizedUrl("en", route.path)} — ${page?.title ?? route.page}: ${page?.description ?? ""}`;
    }),
    "",
    "## Product reference guidance",
    "- Each public product page is addressed by the published stock code.",
    "- Public product pages may include an NSN, part number, photos, and a localized description when those fields are available.",
    "- Do not infer availability, stock quantities, prices, or compatibility from a product name alone; confirm them through Semel Savunma.",
    "- The catalogue can be searched by NSN, manufacturer part number, or stock code.",
    "",
    "## Commercial process",
    "- Customers submit a request for quotation for one or more catalogue references.",
    "- Semel Savunma confirms pricing, availability, lead time, and delivery terms in a written offer.",
    "- Prices are not public catalogue data.",
    "",
  ].join("\n");
}
