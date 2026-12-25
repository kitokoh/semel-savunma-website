// ── Limitation de débit en mémoire ───────────────────────────────────────────
//
// `auth.login` et `auth.signup` n'avaient AUCUNE limite : un attaquant pouvait
// essayer des milliers de mots de passe par minute contre une adresse connue
// (bourrage d'identifiants), et créer des comptes en masse. Le seul garde-fou
// existant était le coût bcrypt, qui protège le serveur mais pas le compte.
//
// Ce compteur est volontairement simple et en mémoire : le site tourne en UN
// processus (`server/_core/index.ts`), donc une `Map` suffit et évite une
// dépendance (Redis) que l'exploitation ne fournit pas. Si le déploiement
// passe un jour à plusieurs instances, chaque instance aura son propre
// compteur — la limite devient alors N fois plus permissive, jamais absente.
//
// Deux dimensions sont comptées séparément :
//   - par IP : arrête un attaquant qui balaie beaucoup d'adresses ;
//   - par identifiant (e-mail) : arrête un attaquant distribué qui vise UN
//     compte depuis plusieurs IP.
//
// La fenêtre est glissante par paliers (fixed window) : assez précis pour un
// usage d'authentification, et sans la complexité d'un journal de timestamps.

export type RateLimitRule = {
  /** Nombre d'événements autorisés dans la fenêtre. */
  limit: number;
  /** Durée de la fenêtre, en millisecondes. */
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  /** Secondes à attendre avant de réessayer (en-tête `Retry-After`). */
  retryAfterSeconds: number;
  remaining: number;
};

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Au-delà de ce nombre de clés suivies, on purge les fenêtres expirées. */
const MAX_KEYS = 10_000;

function purgeExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Consomme un jeton pour `key`. Retourne l'état après consommation.
 *
 * `now` est injectable pour que les tests n'aient pas à attendre une vraie
 * fenêtre.
 */
export function consume(key: string, rule: RateLimitRule, now = Date.now()): RateLimitResult {
  if (buckets.size > MAX_KEYS) purgeExpired(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + rule.windowMs });
    return { allowed: true, retryAfterSeconds: 0, remaining: rule.limit - 1 };
  }

  if (bucket.count >= rule.limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      remaining: 0,
    };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0, remaining: rule.limit - bucket.count };
}

/** Remet un compteur à zéro (après une connexion réussie, par exemple). */
export function reset(key: string): void {
  buckets.delete(key);
}

/** Vide tous les compteurs — réservé aux tests. */
export function resetAll(): void {
  buckets.clear();
}

/**
 * Adresse du client, telle que la voit l'application derrière Caddy.
 *
 * `x-forwarded-for` est une liste « client, proxy1, proxy2 » : le PREMIER
 * élément est l'adresse d'origine. On ne fait pas confiance à l'en-tête pour
 * une décision de sécurité forte (il est falsifiable si le proxy ne le
 * réécrit pas), mais Caddy le réécrit systématiquement — et pour une limite de
 * débit, une valeur falsifiée ne fait que déplacer le compteur, elle ne donne
 * pas accès à un compte.
 */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

/** Règles appliquées aux points d'entrée d'authentification. */
export const AUTH_RULES = {
  /** Connexion : 10 essais par IP et par fenêtre de 15 minutes. */
  loginByIp: { limit: 10, windowMs: 15 * 60_000 },
  /** Connexion : 5 essais par adresse e-mail et par fenêtre de 15 minutes. */
  loginByAccount: { limit: 5, windowMs: 15 * 60_000 },
  /** Inscription : 5 comptes par IP et par heure. */
  signupByIp: { limit: 5, windowMs: 60 * 60_000 },
  /** Réinitialisation de mot de passe : 3 demandes par IP et par heure. */
  passwordResetByIp: { limit: 3, windowMs: 60 * 60_000 },
} as const satisfies Record<string, RateLimitRule>;
