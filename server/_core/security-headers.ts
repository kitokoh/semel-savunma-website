import type { MiddlewareHandler } from "hono";
import { randomBytes } from "node:crypto";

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
//   - `script-src 'self' 'nonce-<aléatoire>'` : chaque réponse HTML reçoit un
//     nonce unique, posé sur les scripts inline (JSON-LD, amorçage des polices)
//     par `applyCspNonce`. `'unsafe-inline'` n'est plus accepté : un script
//     injecté sans le nonce de la requête ne s'exécute pas. Les seuls scripts
//     tiers sont Google Tag Manager, chargé UNIQUEMENT après consentement
//     (`client/src/components/audienceMeasurement.ts`).
//   - `style-src 'self' 'unsafe-inline'` : les attributs `style` de React
//     (barres de progression, couleurs dynamiques) ne peuvent pas porter de
//     nonce ; `'unsafe-inline'` reste donc nécessaire pour les styles.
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

/** Clé Hono où le middleware dépose le nonce de la requête. */
export const CSP_NONCE_KEY = "cspNonce";

type NonceContext = {
  set: (key: string, value: string) => void;
  get: (key: string) => unknown;
};

/** Dépose le nonce sur le contexte de la requête (Hono non typé ici). */
export function setCspNonce(c: unknown, nonce: string): void {
  (c as NonceContext).set(CSP_NONCE_KEY, nonce);
}

/** Relit le nonce posé par le middleware pour cette requête. */
export function getCspNonce(c: unknown): string | undefined {
  const value = (c as NonceContext).get(CSP_NONCE_KEY);
  return typeof value === "string" ? value : undefined;
}

/** Nonce aléatoire (128 bits, base64) propre à chaque réponse HTML. */
export function createCspNonce(): string {
  return randomBytes(16).toString("base64");
}

/**
 * Pose le nonce sur les scripts inline (sans `src`) et les balises `<style>`
 * d'un document HTML. Les scripts externes restent autorisés par `'self'`.
 */
export function applyCspNonce(html: string, nonce: string): string {
  return html
    .replace(/<script(?![^>]*\bnonce=)(?![^>]*\bsrc=)/gi, `<script nonce="${nonce}"`)
    .replace(/<style(?![^>]*\bnonce=)/gi, `<style nonce="${nonce}"`);
}

/** Directives CSP communes au développement et à la production. */
function contentSecurityPolicy(isProd: boolean, nonce: string): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${GOOGLE_TAG_MANAGER}`,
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
  return async (c, next) => {
    const nonce = createCspNonce();
    setCspNonce(c, nonce);
    const csp = contentSecurityPolicy(isProd, nonce);
    await next();
    const headers = c.res.headers;
    // Une route peut avoir posé sa propre CSP (les octets de la médiathèque
    // répondent `default-src 'none'; sandbox`) : on ne l'écrase jamais.
    if (!headers.has("Content-Security-Policy")) headers.set("Content-Security-Policy", csp);
    if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
    if (!headers.has("X-Frame-Options")) headers.set("X-Frame-Options", "SAMEORIGIN");
    if (!headers.has("Referrer-Policy"))
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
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
