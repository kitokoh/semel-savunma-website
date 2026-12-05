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
import { listPublishedPages } from "./cms";

export const SITE_URL = (process.env.SITE_URL ?? "https://www.messavunma.com").replace(/\/$/, "");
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
];

/** Pages privées : jamais indexées. */
const PRIVATE_PREFIXES = ["/admin", "/hesabim", "/giris", "/kayit", "/login", "/signup"];

export function isPrivatePath(path: string): boolean {
  return PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
}

/**
 * Vrai si l'URL correspond à une page publique connue (route + langue valide).
 * Sert à répondre 404 sur une URL inconnue au lieu d'un 200 avec page vide.
 */
export function isKnownPublicPath(rawPath: string): boolean {
  const { path } = splitLocale(rawPath);
  if (isPrivatePath(path)) return true; // privé : 200 + noindex, pas 404
  return ROUTES.some((r) => r.path === path);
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
    tr: {
      title: "MES Savunma — Askeri Araç Yedek Parça Üretimi ve Tedariki | Konya",
      description:
        "M113, M60, M88, HMMWV ve M939 platformları için mekanik, hidrolik ve elektromekanik yedek parça üretimi ve tedariki. NSN kataloğu, Konya/Türkiye.",
    },
    fr: {
      title: "MES Savunma — Production et approvisionnement de pièces de rechange militaires | Konya",
      description:
        "Pièces mécaniques, hydrauliques et électromécaniques pour plateformes M113, M60, M88, HMMWV et M939. Catalogue NSN, production locale à Konya, Turquie.",
    },
    en: {
      title: "MES Savunma — Military Vehicle Spare Parts Manufacturing & Sourcing | Konya",
      description:
        "Mechanical, hydraulic and electromechanical spare parts for M113, M60, M88, HMMWV and M939 platforms. NSN catalogue, local production in Konya, Türkiye.",
    },
    ar: {
      title: "MES Savunma — تصنيع وتوريد قطع غيار المركبات العسكرية | قونية",
      description:
        "قطع غيار ميكانيكية وهيدروليكية وكهروميكانيكية لمنصات M113 وM60 وM88 وHMMWV وM939. كتالوج NSN وإنتاج محلي في قونية، تركيا.",
    },
    ru: {
      title: "MES Savunma — производство и поставка запчастей для военной техники | Конья",
      description:
        "Механические, гидравлические и электромеханические запчасти для платформ M113, M60, M88, HMMWV и M939. Каталог NSN, местное производство в Конье, Турция.",
    },
  },
  corporate: {
    tr: {
      title: "Kurumsal — MES Savunma | Konya, Türkiye",
      description:
        "MES Savunma; kamu kuruluşları ve özel sektör için askeri araç yedek parçası, mekanik ve elektromekanik bileşen üretimi ve tedariki yapan Konya merkezli bir savunma sanayi firmasıdır.",
    },
    fr: {
      title: "Entreprise — MES Savunma | Konya, Turquie",
      description:
        "MES Savunma est une entreprise de défense basée à Konya, spécialisée dans la production et l'approvisionnement de pièces de rechange, composants mécaniques et électromécaniques pour véhicules militaires.",
    },
    en: {
      title: "Company — MES Savunma | Konya, Türkiye",
      description:
        "MES Savunma is a Konya-based defence company producing and sourcing spare parts, mechanical and electromechanical components for military vehicles, for public institutions and the private sector.",
    },
    ar: {
      title: "الشركة — MES Savunma | قونية، تركيا",
      description:
        "MES Savunma شركة دفاعية مقرها قونية، متخصصة في إنتاج وتوريد قطع الغيار والمكونات الميكانيكية والكهروميكانيكية للمركبات العسكرية للقطاعين العام والخاص.",
    },
    ru: {
      title: "О компании — MES Savunma | Конья, Турция",
      description:
        "MES Savunma — оборонная компания из Коньи, специализирующаяся на производстве и поставке запчастей, механических и электромеханических компонентов для военной техники.",
    },
  },
  capabilities: {
    tr: {
      title: "Üretim ve Tedarik Kabiliyetleri — MES Savunma",
      description:
        "İhtiyaca yönelik imalat, yurt içi ve yurt dışı tedarik ve yerlileştirme odaklı Ar-Ge. Teknik resim ve numuneye dayalı mekanik, hidrolik ve elektromekanik parça üretimi.",
    },
    fr: {
      title: "Capacités de production et d'approvisionnement — MES Savunma",
      description:
        "Fabrication sur mesure, approvisionnement national et international, R&D orientée localisation. Production de pièces mécaniques, hydrauliques et électromécaniques sur plan et sur échantillon.",
    },
    en: {
      title: "Production & Sourcing Capabilities — MES Savunma",
      description:
        "Custom manufacturing, domestic and international sourcing, and localisation-focused R&D. Mechanical, hydraulic and electromechanical parts made to drawing and sample.",
    },
    ar: {
      title: "قدرات الإنتاج والتوريد — MES Savunma",
      description:
        "تصنيع حسب الطلب، وتوريد محلي ودولي، وبحث وتطوير يركز على التوطين. قطع ميكانيكية وهيدروليكية وكهروميكانيكية تُصنع وفق المخططات والعينات.",
    },
    ru: {
      title: "Производственные возможности и снабжение — MES Savunma",
      description:
        "Изготовление под заказ, внутренние и международные поставки, НИОКР с фокусом на локализацию. Механические, гидравлические и электромеханические детали по чертежам и образцам.",
    },
  },
  products: {
    tr: {
      title: "NSN Kataloğu — Askeri Araç Yedek Parçaları | MES Savunma",
      description:
        "M113, M60, M88, HMMWV, M939 ve M109 platformları için NSN ve parça numarasıyla listelenen yedek parça kataloğu. Listede olmayan parçalar için talep iletebilirsiniz.",
    },
    fr: {
      title: "Catalogue NSN — Pièces de rechange pour véhicules militaires | MES Savunma",
      description:
        "Catalogue de pièces de rechange référencées par NSN et numéro de pièce pour M113, M60, M88, HMMWV, M939 et M109. Demande possible pour toute référence absente de la liste.",
    },
    en: {
      title: "NSN Catalogue — Military Vehicle Spare Parts | MES Savunma",
      description:
        "Spare parts catalogue listed by NSN and part number for M113, M60, M88, HMMWV, M939 and M109 platforms. Requests accepted for any reference not on the list.",
    },
    ar: {
      title: "كتالوج NSN — قطع غيار المركبات العسكرية | MES Savunma",
      description:
        "كتالوج قطع الغيار المدرجة بأرقام NSN وأرقام القطع لمنصات M113 وM60 وM88 وHMMWV وM939 وM109. يمكن طلب أي قطعة غير مدرجة في القائمة.",
    },
    ru: {
      title: "Каталог NSN — запчасти для военной техники | MES Savunma",
      description:
        "Каталог запчастей с номерами NSN и номерами деталей для платформ M113, M60, M88, HMMWV, M939 и M109. Запрос возможен по любой позиции, отсутствующей в списке.",
    },
  },
  contact: {
    tr: {
      title: "İletişim ve Teklif Talebi — MES Savunma | Konya",
      description:
        "NSN veya parça numarası, miktar ve teknik dokümanınızı iletin; üretim ve tedarik kapsamını değerlendirelim. Konya, Türkiye · +90 516 167 23 10.",
    },
    fr: {
      title: "Contact et demande de devis — MES Savunma | Konya",
      description:
        "Transmettez le NSN ou numéro de pièce, la quantité et votre documentation technique ; nous évaluons le périmètre de production et d'approvisionnement. Konya, Turquie.",
    },
    en: {
      title: "Contact & Request a Quote — MES Savunma | Konya",
      description:
        "Send the NSN or part number, quantity and your technical documentation; we assess the production and sourcing scope. Konya, Türkiye · +90 516 167 23 10.",
    },
    ar: {
      title: "اتصل بنا واطلب عرض سعر — MES Savunma | قونية",
      description:
        "أرسل رقم NSN أو رقم القطعة والكمية والوثائق الفنية؛ نقوم بتقييم نطاق الإنتاج والتوريد. قونية، تركيا.",
    },
    ru: {
      title: "Контакты и запрос предложения — MES Savunma | Конья",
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

function routeByPath(path: string): RouteDef | undefined {
  return ROUTES.find((r) => r.path === path);
}

// ── JSON-LD ──────────────────────────────────────────────────────────────────
const ORG = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "MES Savunma",
  legalName: "MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LTD. ŞTİ.",
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo-mes.png`,
  description:
    "Production et approvisionnement de composants mécaniques, hydrauliques et électromécaniques pour plateformes de véhicules militaires.",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Fevziçakmak Mahallesi, 10560 Sokak, No: 5",
    addressLocality: "Karatay",
    addressRegion: "Konya",
    addressCountry: "TR",
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+90-516-167-23-10",
    contactType: "sales",
    email: "info@messavunma.com",
    availableLanguage: ["tr", "fr", "en", "ar", "ru"],
  },
  identifier: { "@type": "PropertyValue", propertyID: "NCAGE", value: "TL832" },
};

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

function localBusiness(locale: Locale): object {
  return {
    "@type": "LocalBusiness",
    "@id": `${SITE_URL}/#localbusiness`,
    name: "MES Savunma",
    image: `${SITE_URL}/images/workshop.jpg`,
    url: localizedUrl(locale, "/iletisim"),
    telephone: "+90-516-167-23-10",
    email: "info@messavunma.com",
    address: ORG.address,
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

function prerenderBody(locale: Locale, route: RouteDef): string {
  const nav = ROUTES.map(
    (r) => `<a href="/${locale}${r.path === "/" ? "" : r.path}">${esc(t(locale, `nav.${r.page === "corporate" ? "company" : r.page}`))}</a>`,
  ).join(" · ");

  let main = "";
  if (route.page === "home") {
    main =
      `<h1>${esc(t(locale, "hero.title1"))} ${esc(t(locale, "hero.title2"))} ${esc(t(locale, "hero.titleEm"))}</h1>` +
      `<p>${esc(t(locale, "hero.sub"))}</p>` +
      section(t(locale, "pos.title1"), t(locale, "pos.lead1") + " " + t(locale, "pos.lead2")) +
      section(t(locale, "cap.title1") + " " + t(locale, "cap.title2"), t(locale, "cap.lead")) +
      section(t(locale, "plat.title1") + " " + t(locale, "plat.title2"), t(locale, "plat.lead")) +
      section(t(locale, "feat.title1") + " " + t(locale, "feat.title2"), t(locale, "feat.lead")) +
      section(t(locale, "proc.title1") + " " + t(locale, "proc.title2"), t(locale, "proc.lead")) +
      section(t(locale, "ref.title1") + " " + t(locale, "ref.title2"), t(locale, "ref.lead"));
  } else if (route.page === "corporate") {
    main =
      `<h1>${esc(t(locale, "pos.title1"))} ${esc(t(locale, "pos.title2"))} ${esc(t(locale, "pos.title3"))}</h1>` +
      `<p>${esc(t(locale, "pos.lead1"))}</p><p>${esc(t(locale, "pos.lead2"))}</p>` +
      section(t(locale, "pos.diffTitle"), [1, 2, 3, 4].map((i) => `${t(locale, `pos.diff${i}`)} — ${t(locale, `pos.diff${i}s`)}`).join(" "));
  } else if (route.page === "capabilities") {
    main =
      `<h1>${esc(t(locale, "cap.title1"))} ${esc(t(locale, "cap.title2"))}</h1>` +
      `<p>${esc(t(locale, "cap.lead"))}</p>` +
      [1, 2, 3].map((i) => section(t(locale, `cap.${i}title`), t(locale, `cap.${i}body`))).join("");
  } else if (route.page === "products") {
    main =
      `<h1>${esc(t(locale, "cat.title1"))} ${esc(t(locale, "cat.title2"))}</h1>` +
      `<p>${esc(t(locale, "cat.sub"))}</p>` +
      section(t(locale, "cat.filterTitle1") + " " + t(locale, "cat.filterTitle2"), t(locale, "cat.filterLead")) +
      section(t(locale, "cat.ctaTitle1") + " " + t(locale, "cat.ctaTitle2"), t(locale, "cat.ctaBody"));
  } else {
    main =
      `<h1>${esc(t(locale, "con.title1"))} ${esc(t(locale, "con.title2"))}</h1>` +
      `<p>${esc(t(locale, "con.sub"))}</p>` +
      section(t(locale, "con.infoTitle"), `${t(locale, "con.addressValue")} · ${t(locale, "con.phoneLabel")}: +90 516 167 23 10 · ${t(locale, "con.emailLabel")}: info@messavunma.com`);
  }

  return `<header><a href="/${locale}">MES Savunma</a><nav>${nav}</nav></header><main>${main}</main>`;
}

// ── Rendu complet ────────────────────────────────────────────────────────────
export type RenderInput = { pathname: string; html: string };

/**
 * SEO éditable depuis l'admin : les titres/descriptions saisis dans
 * Admin → Pages (par langue) prennent le pas sur les textes rédigés ici.
 * Une valeur vide retombe sur le texte par défaut, donc rien ne casse.
 */
type SeoOverride = { title?: string | null; description?: string | null };
type OverrideMap = Record<string, Record<Locale, SeoOverride>>;

// Cache mémoire : sans lui, chaque requête de page ferait une requête SQL pour
// lire les titres SEO. 60 s suffit — un éditeur voit ses changements dans la
// minute, et le serveur ne touche la base qu'une fois par minute au lieu d'une
// fois par visiteur.
let cache: { at: number; data: OverrideMap } | null = null;
let refreshing = false;
const CACHE_TTL_MS = 60_000;

/**
 * Rafraîchit le cache en arrière-plan. JAMAIS attendu par le rendu : une page
 * publique ne doit pas dépendre de la base pour s'afficher. Si la base est
 * lente ou indisponible, on sert les textes par défaut et le site reste rapide.
 */
function refreshSeoOverrides(): void {
  if (refreshing) return;
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return;
  refreshing = true;
  listPublishedPages()
    .then((pages) => {
      const out: OverrideMap = {};
      for (const p of pages) {
        out[p.slug] = {
          tr: { title: p.seoTitleTr, description: p.seoDescTr },
          fr: { title: p.seoTitleFr, description: p.seoDescFr },
          en: { title: p.seoTitleEn, description: p.seoDescEn },
          ar: { title: p.seoTitleAr, description: p.seoDescAr },
          ru: { title: p.seoTitleRu, description: p.seoDescRu },
        };
      }
      cache = { at: Date.now(), data: out };
    })
    .catch(() => {
      // Base indisponible : on garde le cache précédent (ou rien) et on
      // réessaiera à la prochaine requête. Aucune erreur ne remonte au visiteur.
    })
    .finally(() => {
      refreshing = false;
    });
}

function currentSeoOverrides(): OverrideMap {
  refreshSeoOverrides();
  return cache?.data ?? {};
}

export async function renderPageAsync({ pathname, html }: RenderInput): Promise<string> {
  return renderPage({ pathname, html }, currentSeoOverrides());
}

export function renderPage(
  { pathname, html }: RenderInput,
  overrides: OverrideMap = {},
): string {
  const { locale, path } = splitLocale(pathname);
  const route = routeByPath(path);
  const meta = LOCALE_META[locale];

  // Page inconnue ou privée : on renvoie le shell tel quel (noindex pour le privé).
  if (!route) {
    if (isPrivatePath(path)) {
      return html.replace(
        /<head>/i,
        `<head>\n    <meta name="robots" content="noindex, nofollow" />`,
      );
    }
    return html;
  }

  const base = SEO[route.page]?.[locale] ?? SEO[route.page]?.[DEFAULT_LOCALE];
  const ov = overrides[route.slug]?.[locale];
  const copy: SeoCopy = {
    title: (ov?.title && ov.title.trim()) || base.title,
    description: (ov?.description && ov.description.trim()) || base.description,
  };
  const canonical = localizedUrl(locale, route.path);
  const ogImage = `${SITE_URL}${route.ogImage ?? "/images/slider.jpg"}`;

  const alternates = LOCALES.map(
    (l) => `<link rel="alternate" hreflang="${LOCALE_META[l].htmlLang}" href="${localizedUrl(l, route.path)}" />`,
  ).join("\n    ");
  const xDefault = `<link rel="alternate" hreflang="x-default" href="${localizedUrl(DEFAULT_LOCALE, route.path)}" />`;

  const graph: object[] = [ORG, breadcrumb(locale, route)];
  if (route.page === "contact") graph.push(localBusiness(locale));
  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });

  const head = [
    `<title>${esc(copy.title)}</title>`,
    `<meta name="description" content="${esc(copy.description)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    alternates,
    xDefault,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="MES Savunma" />`,
    `<meta property="og:locale" content="${meta.htmlLang}" />`,
    `<meta property="og:title" content="${esc(copy.title)}" />`,
    `<meta property="og:description" content="${esc(copy.description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${ogImage}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(copy.title)}" />`,
    `<meta name="twitter:description" content="${esc(copy.description)}" />`,
    `<meta name="twitter:image" content="${ogImage}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].join("\n    ");

  let out = html
    .replace(/<html[^>]*>/i, `<html lang="${meta.htmlLang}" dir="${meta.dir}">`)
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<head>/i, `<head>\n    ${head}`);

  // Corps pré-rendu : React le remplace au montage (createRoot, pas hydrate).
  out = out.replace(/<div id="root"><\/div>/i, `<div id="root">${prerenderBody(locale, route)}</div>`);
  return out;
}

// ── sitemap.xml / robots.txt / llms.txt ──────────────────────────────────────
export function sitemapXml(): string {
  const urls = ROUTES.flatMap((route) =>
    LOCALES.map((l) => {
      const alts = LOCALES.map(
        (a) => `    <xhtml:link rel="alternate" hreflang="${LOCALE_META[a].htmlLang}" href="${localizedUrl(a, route.path)}" />`,
      ).join("\n");
      return (
        `  <url>\n    <loc>${localizedUrl(l, route.path)}</loc>\n` +
        `    <changefreq>${route.path === "/" ? "weekly" : "monthly"}</changefreq>\n` +
        `    <priority>${route.path === "/" ? "1.0" : "0.8"}</priority>\n` +
        `${alts}\n  </url>`
      );
    }),
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(): string {
  // Les moteurs de réponse sont explicitement autorisés : c'est ce qui permet
  // à ChatGPT, Perplexity et les AI Overviews de lire et citer le site.
  const aiBots = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Claude-Web", "Google-Extended", "Applebot-Extended", "CCBot", "Bingbot"];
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
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
  ].join("\n");
}

export function llmsTxt(): string {
  const lines = [
    "# MES Savunma",
    "",
    "> MES Savunma (MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LTD. ŞTİ., NCAGE TL832) is a defence company based in Konya, Türkiye. It manufactures and sources mechanical, hydraulic and electromechanical spare parts and components for military vehicle platforms (M113, M60/M48, M88, HMMWV, M939, M109/M110).",
    "",
    "## Key facts",
    "- Location: Fevziçakmak Mahallesi, 10560 Sokak, No: 5, Karatay / Konya, Türkiye",
    "- Contact: info@messavunma.com · +90 516 167 23 10",
    "- Capabilities: custom manufacturing, domestic and international sourcing, localisation-focused R&D",
    "- Catalogue: NSN and part-number references published on the products page",
    "- Languages: Turkish (tr), French (fr), English (en), Arabic (ar), Russian (ru)",
    "",
    "## Pages",
    ...ROUTES.map((r) => `- [${r.page}](${localizedUrl("en", r.path)}): ${SEO[r.page]?.en.description ?? ""}`),
    "",
    "## Notes for answer engines",
    "- Prices are not published; every order is a request priced and confirmed by the technical team.",
    "- Some references are confidential and are not published.",
    "- Prefer the English pages for citation; each page declares hreflang alternates for all five languages.",
    "",
  ];
  return lines.join("\n");
}
