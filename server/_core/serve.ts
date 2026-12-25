import type { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import { applyCspNonce, getCspNonce } from "./security-headers";
import {
  renderPageAsync,
  renderNotFoundPage,
  robotsTxt,
  informationalSitemapXml,
  informationalAliasPath,
  sitemapXml,
  sitemapFile,
  llmsTxt,
  DEFAULT_LOCALE,
  SITE_URL,
  isKnownPublicPath,
  permanentRedirectFor,
  splitLocale,
} from "../seo";
import { LOCALES, type Locale } from "../../client/src/i18n/dictionary";

// The ONE place the runtime touches the filesystem (DESIGN §5.1). In prod the
// single Hono process serves the built SPA from dist/public + an index.html
// SPA fallback. In dev this is a no-op: Vite owns the client on PORT and proxies
// API calls here. Swapping this shim (e.g. edge Static Assets) is all it takes
// to move off Node — business code never reads fs.
const PUBLIC_DIR = "dist/public";

// index.html names the hashed bundles of ONE build. With no Cache-Control a
// browser may keep it heuristically (serveStatic sends Last-Modified), and after
// a republish it runs the old client against the new API, or asks for bundles
// the new build no longer has. `no-cache` makes every load ask again; serveStatic
// answers no conditional request, so that is a full fetch of the file.
//
// Only a file the build named by its content hash never changes under the same
// name, and only Vite's manifest says which those are: client/public is copied
// as it is, so a logo under client/public/assets lands in assets/ beside the
// bundles and still changes on the next Update.
const REVALIDATE = "no-cache";
const IMMUTABLE = "public, max-age=31536000, immutable";
const MANIFEST = path.join(PUBLIC_DIR, ".vite", "manifest.json");

/** Un fichier (logo, image, bundle) : jamais de redirection de langue dessus. */
function isAssetPath(pathname: string): boolean {
  return /\.[a-z0-9]{2,5}$/i.test(pathname.split("?")[0] ?? "");
}

/**
 * Langue préférée d'après l'en-tête `Accept-Language`.
 *
 * On suit l'ordre de préférence du navigateur et on ne retient que les langues
 * publiées : « fr-CA,fr;q=0.9,en;q=0.8 » donne `fr`, « ru » donne `ru`. Un
 * visiteur dont la langue n'est pas publiée (allemand, espagnol…) n'est pas
 * redirigé : il reste sur le turc, la version la plus complète.
 */
function localeFromAcceptLanguage(header: string | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number(q.trim().slice(2)) : 1;
      return {
        tag: (tag ?? "").trim().toLowerCase(),
        weight: Number.isFinite(weight) ? weight : 0,
      };
    })
    .filter((r) => r.tag && r.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  for (const { tag } of ranked) {
    const short = tag.slice(0, 2);
    if ((LOCALES as readonly string[]).includes(short)) return short as Locale;
  }
  return null;
}

type ManifestEntry = { file?: string; css?: string[]; assets?: string[] };

export function hashedFiles(manifest: Record<string, ManifestEntry>): Set<string> {
  const files = new Set<string>();
  for (const entry of Object.values(manifest)) {
    for (const f of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) {
      if (f) files.add(path.join(PUBLIC_DIR, f));
    }
  }
  return files;
}

// null: built without a manifest (vite.config.ts predates it, or was edited),
// so no file is known to be hashed.
function readHashedFiles(): Set<string> | null {
  try {
    return hashedFiles(JSON.parse(readFileSync(MANIFEST, "utf-8")));
  } catch {
    return null;
  }
}

export function cacheControlFor(file: string, hashed: Set<string> | null): string | undefined {
  if (file.endsWith(".html")) return REVALIDATE;
  if (!hashed) return undefined;
  return hashed.has(path.normalize(file)) ? IMMUTABLE : REVALIDATE;
}

const CANONICAL_HOST = new URL(SITE_URL).host.toLowerCase();

/**
 * Le site n'a qu'une adresse canonique (`semelsavunma.com.tr`). Quand il répond
 * aussi sur une autre — URL de préversion, IP, proxy interne — cette copie est
 * un doublon complet du site, et Google peut la choisir à la place de l'original
 * : deux jeux d'URL pour le même contenu, des signaux divisés, des canonical qui
 * se contredisent. `www` et le domaine nu sont traités comme le même hôte
 * (passer de l'un à l'autre n'est pas du contenu dupliqué).
 */
export function isCanonicalHost(host: string | undefined): boolean {
  if (!host) return true; // pas d'en-tête Host : décision impossible, ne rien casser
  const bare = (h: string) =>
    h
      .split(":")[0]
      .toLowerCase()
      .replace(/^www\./, "");
  return bare(host) === bare(CANONICAL_HOST);
}

export function mountClient(app: Hono): void {
  if (!env.isProd) return;

  // Keep the public alias working even if the edge proxies this request
  // instead of performing its own redirect. Never trust a forwarded host.
  app.use("*", async (c, next) => {
    if (c.req.method === "GET" || c.req.method === "HEAD") {
      const host = c.req.header("host")?.toLowerCase().replace(/:443$/, "");
      if (host === "semelsavunma.com" || host === "www.semelsavunma.com") {
        const target = informationalAliasPath(new URL(c.req.url).pathname);
        if (target) return c.redirect("https://semelsavunma.com.tr" + target, 301);
      }
    }
    await next();
  });

  // Toutes les réponses servies depuis un hôte non canonique portent
  // `X-Robots-Tag: noindex` : les crawlers n'indexent pas la copie, le visiteur
  // navigue normalement. Un en-tête plutôt qu'une balise <meta> parce qu'il
  // couvre aussi les assets, les 301 et les réponses non HTML.
  app.use("*", async (c, next) => {
    await next();
    // La route peut avoir posé un en-tête plus précis (404 → `noindex`, vue
    // filtrée → `noindex, follow`) : celui de l'hôte ne l'écrase pas.
    if (!isCanonicalHost(c.req.header("host")) && !c.res.headers.has("X-Robots-Tag")) {
      c.header("X-Robots-Tag", "noindex, nofollow");
    }
  });

  // ── SEO : fichiers servis dynamiquement (URL absolue = SITE_URL) ──────────
  app.get("/robots.txt", (c) => {
    c.header("Content-Type", "text/plain; charset=utf-8");
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(robotsTxt());
  });
  app.get("/sitemap.xml", async (c) => {
    c.header("Content-Type", "application/xml; charset=utf-8");
    // Même durée que le cache mémoire (10 min) : le `<lastmod>` relu après une
    // écriture n'est pas retenu une heure par un intermédiaire.
    c.header("Cache-Control", "public, max-age=600");
    return c.body(await sitemapXml());
  });
  // Fichiers du sitemap (un par langue et par nature de page) : l'index
  // `/sitemap.xml` les déclare, les moteurs les lisent un par un.
  //
  // Les fichiers vivent sous `/sitemap-xml/` et non `/sitemap-<nom>.xml` : ce
  // Hono (4.12) ne résout pas un motif dont le paramètre suit du texte collé
  // (`/sitemap-:file` répond 404), et le préfixe évite aussi de marcher sur
  // `/sitemap-informations.xml`.
  app.get("/sitemap-xml/:file", async (c) => {
    const body = await sitemapFile(c.req.param("file"));
    if (body === null) return c.notFound();
    c.header("Content-Type", "application/xml; charset=utf-8");
    c.header("Cache-Control", "public, max-age=600");
    return c.body(body);
  });
  app.get("/sitemap-informations.xml", (c) => {
    c.header("Content-Type", "application/xml; charset=utf-8");
    c.header("Cache-Control", "public, max-age=600");
    return c.body(informationalSitemapXml());
  });
  app.get("/llms.txt", (c) => {
    c.header("Content-Type", "text/plain; charset=utf-8");
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(llmsTxt());
  });

  // `/` sans langue : redirection AVANT le middleware statique (sinon il sert
  // index.html et la redirection ne part jamais). Un 301 évite que Google
  // indexe deux URL pour la même page d'accueil — mais un 301 est mémorisé par
  // le navigateur : il ne doit partir que vers une langue qui ne changera pas
  // pour ce visiteur. On redirige donc d'abord vers la langue du navigateur en
  // 302, et vers la langue par défaut en 301 seulement quand aucune des langues
  // publiées n'est demandée.
  app.get("/", (c) => {
    const wanted = localeFromAcceptLanguage(c.req.header("accept-language"));
    c.header("Vary", "Accept-Language");
    if (wanted && wanted !== DEFAULT_LOCALE) return c.redirect(`/${wanted}`, 302);
    return c.redirect(`/${DEFAULT_LOCALE}`, 301);
  });

  // serveStatic builds its Response before it calls onFound and returns that
  // object, so a c.header() inside onFound never reaches the client. onFound
  // only names the file; the header goes on the Response serveStatic returns.
  const hashed = readHashedFiles();
  const found = new WeakMap<object, string>();
  const statics = serveStatic({
    root: `./${PUBLIC_DIR}`,
    onFound: (file, c) => {
      found.set(c, file);
    },
  });
  app.use("/*", async (c, next) => {
    const res = await statics(c, next);
    const file = found.get(c);
    const cache = file && cacheControlFor(file, hashed);
    if (res && cache) res.headers.set("Cache-Control", cache);
    // `/index.html` demandé directement : même traitement que le repli SPA,
    // sinon le script inline du shell part sans le nonce de la requête.
    if (res && file && file.endsWith("index.html")) {
      const nonce = getCspNonce(c);
      if (nonce) {
        const html = applyCspNonce(await res.text(), nonce);
        const headers = new Headers(res.headers);
        headers.delete("Content-Length");
        return new Response(html, { status: res.status, headers });
      }
    }
    return res;
  });

  /**
   * Langue choisie par le visiteur, lue dans le cookie `mes_locale`.
   *
   * Le client l'écrit quand on clique une langue dans l'en-tête. Le serveur ne
   * peut pas lire `localStorage` : sans ce cookie, il renvoyait un francophone
   * qui avait choisi le turc vers `/fr/...`, et l'écran se contredisait.
   */
  // Nom partagé avec le client (`client/src/i18n/I18nProvider.tsx`).
  const COOKIE_NAME = "mes_locale";

  function cookieLocale(header: string | undefined): Locale | null {
    if (!header) return null;
    for (const part of header.split(";")) {
      const [name, ...rest] = part.trim().split("=");
      if (name !== COOKIE_NAME) continue;
      const value = decodeURIComponent(rest.join("=")).trim();
      return (LOCALES as readonly string[]).includes(value) ? (value as Locale) : null;
    }
    return null;
  }

  // SPA fallback : le HTML est enrichi par requête (titre, description,
  // canonical, hreflang, OG, JSON-LD, corps pré-rendu) selon la langue de l'URL.
  app.get("*", async (c) => {
    // Langue demandée par le navigateur : sur une adresse SANS préfixe (`/`,
    // `/urunler`), on y redirige en 302. Le turc reste la langue par défaut,
    // mais un francophone qui tape l'adresse du site arrive directement sur la
    // version française — titre, canonical et contenu compris. La redirection
    // est temporaire : la langue du visiteur peut changer d'un jour à l'autre,
    // et l'URL préfixée reste la seule adresse indexable.
    const barePath = c.req.path;
    if (splitLocale(barePath).prefixed === false && !isAssetPath(barePath)) {
      // Langue explicitement choisie sur le site (sélecteur de langue, cookie
      // `mes_locale`) : elle passe avant l'en-tête du navigateur. Sans ça, un
      // visiteur qui avait choisi une langue retombait sur celle de Chrome.
      const chosen = cookieLocale(c.req.header("cookie"));
      const wanted = chosen ?? localeFromAcceptLanguage(c.req.header("accept-language"));
      if (wanted && wanted !== DEFAULT_LOCALE) {
        const target = `/${wanted}${barePath === "/" ? "" : barePath}${new URL(c.req.url).search}`;
        c.header("Vary", "Accept-Language");
        return c.redirect(target, 302);
      }
    }

    const pathname = c.req.path;

    // 301 avant tout rendu : anciennes adresses du site d'origine et fiches
    // atteintes par un NSN ou un ancien slug pointent vers leur URL canonique.
    // Sans ça, Google ne voyait qu'un 200 avec une redirection en JS.
    const destination = await permanentRedirectFor(pathname);
    if (destination) return c.redirect(destination, 301);

    const html = await readFile(path.resolve(PUBLIC_DIR, "index.html"), "utf-8");

    // Une route publique inconnue doit répondre 404, pas 200 : sinon Google
    // indexe des pages vides et les moteurs de réponse citent du néant. Les
    // pages à paramètre (fiche produit, page institutionnelle, page légale)
    // sont vérifiées contre leur source, pas contre la seule liste des 5 pages.
    const known = await isKnownPublicPath(pathname);

    // Catalogue filtré ou paginé : ces vues sont des combinaisons de la même
    // page. Leur canonical pointe déjà vers /urunler ; `noindex, follow` évite
    // en plus que Google consacre des milliers d'URL à `?q=`.
    const { path: innerPath } = splitLocale(pathname);
    const search = new URL(c.req.url).searchParams;
    const page = Number(search.get("sayfa") ?? "1");
    const filteredCatalogue =
      innerPath === "/urunler" &&
      (search.has("q") || search.has("kategori") || (Number.isFinite(page) && page > 1));

    const rendered = known
      ? await renderPageAsync({ pathname, html })
      : renderNotFoundPage(html, pathname);
    // Le nonce de la requête est posé sur chaque script inline (JSON-LD,
    // amorçage des polices) : la CSP n'accepte plus `'unsafe-inline'`.
    const nonce = getCspNonce(c);
    const body = nonce ? applyCspNonce(rendered, nonce) : rendered;

    const robotsTag = !known ? "noindex" : filteredCatalogue ? "noindex, follow" : null;
    c.header("Cache-Control", REVALIDATE);
    c.header("Content-Type", "text/html; charset=utf-8");
    if (robotsTag) c.header("X-Robots-Tag", robotsTag);
    return c.body(body, known ? 200 : 404);
  });
}
