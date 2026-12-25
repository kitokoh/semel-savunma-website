import type { MiddlewareHandler } from "hono";

// ── En-têtes de sécurité HTTP ────────────────────────────────────────────────
//
// Le site n'envoyait AUCUN en-tête de sécurité : ni `X-Content-Type-Options`, ni
// `Referrer-Policy`, ni `X-Frame-Options`, ni `Content-Security-Policy`. Un
// navigateur pouvait donc interpréter un fichier servi avec le mauvais type
// MIME, envoyer l'URL complète (jetons de réinitialisation, références de
// devis) dans le `Referer` d'un lien sortant, et afficher le site dans une
// iframe tierce (clickjacking sur les formulaires de connexion et d'admin).
//
// Ce module est la SEULE source de ces en-têtes : il est monté une fois dans
// `index.ts`, avant les routes, et s'applique à toutes les réponses.
//
// La CSP est écrite pour ce que le site charge réellement :
//   - `script-src 'self'` + `'unsafe-inline'` : le shell `index.html` contient
//     un script inline (splash) et Vite injecte des modules ; les seuls scripts
//     tiers sont Google Tag Manager, chargé UNIQUEMENT après consentement
//     (`client/src/components/audienceMeasurement.ts`).
//   - `style-src 'self' 'unsafe-inline'` : Tailwind v4 et les attributs `style`
//     du splash.
//   - `img-src 'self' data: blob:` : les photos du catalogue sont servies par
//     l'origine elle-même (`/images`, `/media`), plus les aperçus `blob:` de la
//     médiathèque.
//   - `connect-src 'self'` + les domaines de mesure : tRPC est sur l'origine.
//   - `frame-ancestors 'self'` : le site ne doit pas être encadré ailleurs.
//     C'est la version moderne de `X-Frame-Options: SAMEORIGIN`, conservée en
//     parallèle pour les navigateurs qui ne lisent pas la CSP.
//
// `upgrade-insecure-requests` n'est ajouté qu'en production : en développement
// le serveur écoute en HTTP et la directive casserait le HMR de Vite.

const GOOGLE_TAG_MANAGER = "https://www.googletagmanager.com";
const GOOGLE_ANALYTICS = "https://www.google-analytics.com https://*.google-analytics.com";

/** Directives CSP communes au développement et à la production. */
function contentSecurityPolicy(isProd: boolean): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${GOOGLE_TAG_MANAGER}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${GOOGLE_TAG_MANAGER} ${GOOGLE_ANALYTICS}`,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ];
  if (isProd) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

/**
 * En-têtes appliqués à TOUTES les réponses.
 *
 * `Cross-Origin-Opener-Policy: same-origin-allow-popups` plutôt que
 * `same-origin` : la connexion OAuth ouvre une fenêtre chez le fournisseur
 * (Google, Microsoft) et doit pouvoir revenir sur l'origine.
 */
export function securityHeaders(isProd: boolean): MiddlewareHandler {
  const csp = contentSecurityPolicy(isProd);
  return async (c, next) => {
    await next();
    const headers = c.res.headers;
    // Une route peut avoir posé sa propre CSP (les octets de la médiathèque
    // répondent `default-src 'none'; sandbox`) : on ne l'écrase jamais.
    if (!headers.has("Content-Security-Policy")) headers.set("Content-Security-Policy", csp);
    if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
    if (!headers.has("X-Frame-Options")) headers.set("X-Frame-Options", "SAMEORIGIN");
    if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    if (!headers.has("Cross-Origin-Opener-Policy")) {
      headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    }
    // Aucune de ces API n'est utilisée par le site : les refuser explicitement
    // ferme la porte à une injection future qui les activerait.
    if (!headers.has("Permissions-Policy")) {
      headers.set(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
      );
    }
    // HSTS uniquement en production : en développement le site est en HTTP et
    // un HSTS mémorisé par le navigateur rendrait `localhost` inaccessible.
    if (isProd && !headers.has("Strict-Transport-Security")) {
      headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
  };
}
