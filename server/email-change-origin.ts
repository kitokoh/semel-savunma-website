// Origine fiable du lien de confirmation du changement d'adresse e-mail.
//
// Le lien part par courrier vers une adresse que le demandeur a saisie : il
// ne doit jamais être composé depuis l'en-tête `Host` ou `X-Forwarded-Host`
// d'une requête (un client peut les écrire, et un lien de confirmation forgé
// sur un domaine étranger mènerait la victime, jeton compris, chez un tiers).
//
// L'origine vient donc de la configuration du site (`SITE_URL`), la même que
// celle des autres liens envoyés aux clients (SEO, bulletins de stock). À
// défaut — et seulement hors production — l'origine de la requête peut servir
// au développement local, jamais un domaine public.

const CANONICAL_FALLBACK = "https://semelsavunma.com";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Origine canonique configurée, ou `null` si la configuration est absente ou
 * inutilisable. En production, seule une origine `https:` sans identifiants
 * est acceptée ; hors production, `http://localhost` l'est aussi.
 */
export function configuredSiteOrigin(value: string | undefined, isProduction: boolean): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.username || url.password) return null;
    if (url.protocol === "https:") {
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)) return null;
      return url.origin;
    }
    if (!isProduction && url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname.toLowerCase())) {
      return url.origin;
    }
  } catch {
    /* configuration illisible : pas de lien */
  }
  return null;
}

/**
 * Origine à utiliser pour le lien de confirmation.
 *
 * `requestOrigin` (celui du contexte de requête) n'est retenu que hors
 * production et seulement s'il s'agit d'une boucle locale : jamais un hôte
 * quelconque, jamais en production.
 */
export function emailChangeOrigin(input: {
  configured?: string;
  requestOrigin?: string | null;
  isProduction: boolean;
}): string {
  return (
    configuredSiteOrigin(input.configured, input.isProduction) ??
    (input.isProduction ? CANONICAL_FALLBACK : null) ??
    localRequestOrigin(input.requestOrigin) ??
    CANONICAL_FALLBACK
  );
}

function localRequestOrigin(value?: string | null) {
  const origin = configuredSiteOrigin(value ?? undefined, false);
  return origin && LOCAL_HOSTS.has(new URL(origin).hostname) ? origin : null;
}

/** Chemin de l'écran de compte qui porte le jeton reçu par courrier. */
export function emailChangeConfirmUrl(origin: string, token: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/login#email-change=${encodeURIComponent(token)}`;
}
