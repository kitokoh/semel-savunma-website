// ── Parité du catalogue avec le fournisseur kkairis.com ──────────────────────
//
// Objectif : savoir, à la demande depuis l'administration, ce que le site
// kkairis.com publie et que notre catalogue ne contient pas encore — puis
// pré-remplir la fiche pour l'ajouter en un clic.
//
// Tout est lu à la source, jamais recopié :
//   - le catalogue kkairis vient de ses sitemaps produit (product-sitemap*.xml) ;
//   - les fiches du catalogue SEMEL sont lues dans `products` ;
//   - le détail d'une fiche kkairis (NSN, P/N, plateforme, catégories, photo)
//     est lu dans la page produit au moment de l'ajout, pas deviné.
//
// Le rapprochement se fait par NSN (format OTAN `1234-56-789-0123`) et par
// code stock : le NSN à plat (13 chiffres) est le code de nos fiches d'origine.
// Rien n'est écrit ici : la comparaison est en lecture seule.
import { db } from "./_core/db";
import { products } from "../drizzle/schema";

/** User-agent de lecture : le site kkairis refuse les clients anonymes. */
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

/** Les quatre sitemaps produit du fournisseur (voir scripts/source-kkairis-images.ts). */
export const KKAIRIS_SITEMAPS = [
  "https://kkairis.com/product-sitemap.xml",
  "https://kkairis.com/product-sitemap2.xml",
  "https://kkairis.com/product-sitemap3.xml",
  "https://kkairis.com/product-sitemap4.xml",
];

export type KkairisProduit = {
  /** URL de la page produit chez kkairis. */
  url: string;
  /** NSN OTAN quand la page en porte un (`1234-56-789-0123`). */
  nsn: string | null;
  /** Code stock kkairis (SKU de la page) quand il est connu. */
  sku: string | null;
  name: string;
  partNumber: string | null;
  /** Plateformes / catégories kkairis (« M109 A1, A2 / M110 A1, A2 »…). */
  categories: string[];
  /** Photo principale (URL absolue) quand la page en publie une. */
  image: string | null;
};

export type KkairisComparaison = {
  /** Nombre de pages produit lues chez kkairis. */
  total: number;
  /** Fiches déjà présentes dans notre catalogue (même NSN ou même code). */
  presents: number;
  /** Produits kkairis absents de notre catalogue. */
  absents: KkairisProduit[];
  /** Absents qui portent un NSN (les seuls rapprochables avec certitude). */
  absentsAvecNsn: number;
  /** Absents sans NSN (rapprochement par nom/photo seulement, à vérifier). */
  absentsSansNsn: number;
  /** Pages illisibles ou hors sujet, comptées pour ne pas les passer sous silence. */
  ignorees: number;
  /** Date de la comparaison (ISO). */
  luLe: string;
};

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchTexte(url: string, essais = 3): Promise<string | null> {
  for (let i = 0; i < essais; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow" });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch {
      /* nouvel essai */
    }
    await pause(400 * (i + 1));
  }
  return null;
}

/** NSN au format OTAN trouvé dans une chaîne (slug, titre, description). */
export function extraireNsn(texte: string): string | null {
  const m = texte.match(/(\d{4})-(\d{2})-(\d{3})-(\d{4})/);
  return m ? m[0] : null;
}

/**
 * NSN « collé » (13 chiffres sans tirets) : kkairis écrit parfois
 * `nsn0005454906` ou `NSN: 0021548406`. On ne le reformate pas — on le garde
 * tel quel pour ne pas inventer de séparateurs — et il sert au rapprochement
 * par code stock (nos codes d'origine sont exactement ces 13 chiffres).
 */
export function extraireNsnColle(texte: string): string | null {
  // « NSN Flat: 0021548406 », « nsn0005454906 », « NSN: 0021548406 ».
  const m = texte.match(/nsn[\s_-]*(?:flat)?\s*:?\s*(\d{10,13})/i);
  return m ? m[1] : null;
}

/** Nettoie le libellé d'une fiche kkairis : « BODY, VALVE 2530-00-735-4233 ». */
export function nettoyerNom(titre: string, nsn: string | null): string {
  let nom = titre.replace(/\s*[-–|]\s*Kairis military parts\s*$/i, "").trim();
  nom = nom.replace(/^NSN\s*:\s*/i, "").trim();
  if (nsn) {
    // Le NSN apparaît souvent en fin de titre, avec ou sans le préfixe « NSN ».
    nom = nom.replace(new RegExp(`\\s*(?:NSN\\s*:?\\s*)?${nsn}\\s*$`, "i"), "").trim();
  }
  nom = nom.replace(/\s*NSN\s*:\s*\d[\d-]*\s*$/i, "").trim();
  // Un titre qui n'était que le NSN (« NSN: 6240-12-165-5766 ») garde le NSN
  // comme nom plutôt que de revenir vide.
  return nom || nsn || titre.trim();
}

/** Lit une page produit kkairis (description, catégories, photo). */
export function lirePageProduit(html: string, url: string): KkairisProduit | null {
  const titre =
    html.match(/<h1[^>]*class="[^"]*product_title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ??
    html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ??
    "";
  const titreTexte = titre.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!titreTexte) return null;

  const og =
    html.match(/property="og:description"\s+content="([^"]*)"/i)?.[1] ??
    html.match(/name="description"\s+content="([^"]*)"/i)?.[1] ??
    "";
  const ogTexte = og.replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"');

  // NSN : d'abord dans la description (source la plus fiable), puis le slug.
  // Certaines fiches kkairis ne publient qu'un NSN « collé » (0021548406) : on
  // garde alors cette valeur telle quelle, sans fabriquer de tirets.
  const nsn = extraireNsn(ogTexte) ?? extraireNsn(titreTexte) ?? extraireNsn(url);
  const nsnColle = extraireNsnColle(ogTexte) ?? extraireNsnColle(titreTexte) ?? extraireNsnColle(url);

  // P/N : « Part Number: A0021548406 » ou « Part Number: 5703513, 10934063 ».
  const pnMatch = ogTexte.match(/Part\s*Number\s*:\s*([^\n]*?)(?:\s+Suitable for use with|\s+Kairis Parts|\s*$)/i);
  const partNumber = pnMatch?.[1]?.trim().replace(/[,\s]+$/, "") || null;

  // Catégories de la fiche : bloc `posted_in` (une seule fiche, pas les
  // menus de navigation du thème qui listent, eux, toutes les catégories).
  const blocCategories =
    html.match(/<span[^>]*class="[^"]*posted_in[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? "";
  const categories: string[] = [];
  for (const m of blocCategories.matchAll(/product-category\/([a-z0-9-]+)\/"[^>]*>([^<]+)</g)) {
    const nom = m[2].replace(/&amp;/g, "&").trim();
    if (nom && !categories.includes(nom)) categories.push(nom);
  }

  // Photo principale : `data-large_image` puis og:image, sans vignettes.
  const photos: string[] = [];
  for (const m of html.matchAll(/data-large_image="([^"]+)"/g)) photos.push(m[1]);
  const ogImage = html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1];
  if (ogImage) photos.push(ogImage);
  const image =
    photos
      .map((p) => p.replace(/&amp;/g, "&"))
      .find(
        (p) =>
          /^https:\/\/kkairis\.com\/wp-content\/uploads\//i.test(p) &&
          !/-\d+x\d+\.(jpe?g|png|webp)$/i.test(p) &&
          !/noImage|not[-_ ]?available/i.test(p),
      ) ?? null;

  return {
    url,
    nsn: nsn ?? (nsnColle ? formaterNsnColle(nsnColle) : null),
    sku: html.match(/<span[^>]*class="[^"]*sku[^"]*"[^>]*>\s*([^<\s]+)\s*<\/span>/i)?.[1] ?? null,
    name: nettoyerNom(titreTexte, nsn),
    partNumber,
    categories,
    image,
  };
}

/**
 * `0021548406` → `0021-54-8406` ? Non : ce format de 10 chiffres n'est pas
 * un NSN OTAN complet (il manque un groupe). On garde la valeur telle quelle
 * pour le rapprochement, sans fabriquer de tirets.
 */
function formaterNsnColle(colle: string): string {
  return colle;
}

/** Toutes les pages produit listées dans les sitemaps kkairis. */
export async function listerPagesKkairis(): Promise<string[]> {
  const urls = new Set<string>();
  for (const sitemap of KKAIRIS_SITEMAPS) {
    const xml = await fetchTexte(sitemap);
    if (!xml) continue;
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const page = m[1].trim();
      if (/\/product\//.test(page)) urls.add(page);
    }
  }
  return [...urls];
}

/** NSN ou code stock d'une fiche kkairis, pour le rapprochement. */
function clesProduit(p: { nsn: string | null; sku: string | null }): string[] {
  const cles: string[] = [];
  if (p.nsn) {
    cles.push(p.nsn, p.nsn.replace(/-/g, ""));
  }
  if (p.sku) cles.push(p.sku.toUpperCase());
  return cles;
}

/**
 * Compare le catalogue kkairis au nôtre, sans rien écrire.
 *
 * @param limite nombre maximum de pages kkairis lues (0 = toutes). La lecture
 *   complète (≈ 3 800 pages) prend plusieurs minutes ; l'administration peut
 *   demander un échantillon ou une lecture complète.
 */
export async function comparerAvecKkairis(limite = 0): Promise<KkairisComparaison> {
  const urls = await listerPagesKkairis();
  const cibles = limite > 0 ? urls.slice(0, limite) : urls;

  // Notre catalogue : NSN et codes, sans charger les fiches complètes.
  const lignes = await db
    .select({ code: products.code, nsn: products.nsn, stockCode: products.stockCode })
    .from(products);
  const nosCles = new Set<string>();
  for (const l of lignes) {
    if (l.code) nosCles.add(l.code.toUpperCase());
    if (l.nsn) {
      nosCles.add(l.nsn.toUpperCase());
      nosCles.add(l.nsn.replace(/-/g, "").toUpperCase());
    }
    if (l.stockCode) nosCles.add(l.stockCode.toUpperCase());
  }

  const absents: KkairisProduit[] = [];
  let presents = 0;
  let ignorees = 0;

  const CONCURRENCE = 6;
  let curseur = 0;
  async function travail() {
    while (curseur < cibles.length) {
      const url = cibles[curseur++];
      const html = await fetchTexte(url, 2);
      if (!html) {
        ignorees++;
        continue;
      }
      const p = lirePageProduit(html, url);
      if (!p) {
        ignorees++;
        continue;
      }
      const cles = clesProduit(p);
      if (cles.some((c) => nosCles.has(c.toUpperCase()))) presents++;
      else absents.push(p);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCE }, travail));

  absents.sort((a, b) => (a.nsn ?? a.name).localeCompare(b.nsn ?? b.name, "fr"));
  return {
    total: cibles.length,
    presents,
    absents,
    absentsAvecNsn: absents.filter((a) => a.nsn).length,
    absentsSansNsn: absents.filter((a) => !a.nsn).length,
    ignorees,
    luLe: new Date().toISOString(),
  };
}

/**
 * Lit la fiche kkairis d'un produit absent et renvoie le brouillon de fiche
 * SEMEL prêt à enregistrer (`products.create` / `inventory.saveProduct`).
 *
 * Les champs obligatoires de `products` sont remplis à partir de la page :
 * nom (FR/TR/AR/EN), famille technique (mécanique par défaut, la page ne la
 * publie pas), plateforme (catégorie kkairis traduite), rameau.
 * Aucune donnée n'est inventée : ce qui manque reste nul.
 */
export async function brouillonDepuisKkairis(url: string): Promise<{
  produit: KkairisProduit;
  brouillon: {
    code: string;
    nsn: string | null;
    partNumber: string | null;
    stockCode: string | null;
    category: string;
    platform: string;
    categorySlugs: string[];
    nameTr: string;
    nameFr: string;
    nameEn: string;
    nameAr: string;
    imageKey: string | null;
  };
} | null> {
  const html = await fetchTexte(url);
  if (!html) return null;
  const produit = lirePageProduit(html, url);
  if (!produit) return null;

  const nsn = produit.nsn;
  const code = (nsn ? nsn.replace(/-/g, "") : produit.sku ?? "").trim();
  if (!code) return null;

  const platform = produit.categories[0] ?? "Diğer Ürünler";
  const slug = produit.categories[0] ? slugifyPlateforme(produit.categories[0]) : "diger-urunler";
  const nom = produit.name || nsn || code;

  return {
    produit,
    brouillon: {
      code,
      nsn,
      partNumber: produit.partNumber,
      stockCode: code,
      category: "mecanique",
      platform,
      categorySlugs: [slug],
      nameTr: nom,
      nameFr: nom,
      nameEn: nom,
      nameAr: nom,
      imageKey: null,
    },
  };
}

/** Slug d'un rameau à partir du libellé de plateforme kkairis. */
export function slugifyPlateforme(libelle: string): string {
  return libelle
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
