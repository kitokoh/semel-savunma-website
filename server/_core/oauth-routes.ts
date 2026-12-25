// ── Routes HTTP du flux « Continuer avec Google / Facebook / Microsoft… » ────
//
//   GET /api/auth/providers            → fournisseurs réellement configurés
//   GET /api/auth/:provider/start      → 302 vers le fournisseur
//   GET /api/auth/:provider/callback   → retour du fournisseur, ouvre la session
//
// Le client ne voit jamais de secret : la liste publique ne contient qu'un
// identifiant et un libellé. Un fournisseur sans identifiants enregistrés
// depuis l'espace d'administration répond 404 « non configuré » — le bouton
// n'est alors même pas affiché.
import type { Context, Hono } from "hono";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { oauthStates } from "../../drizzle/schema";
import {
  authorizeUrl,
  consumeState,
  createState,
  exchangeCode,
  isProviderId,
  linkOrCreateUser,
  publicProviders,
  readProvider,
  redirectUriFor,
  setSessionCookie,
} from "./oauth";
import { accountsEnabled } from "./auth";

/** Retour par défaut après connexion : l'espace client. */
const DEFAULT_RETURN = "/hesabim";

/**
 * Marqueur stocké dans `oauth_states.redirect_to` quand le flux a été démarré
 * depuis l'application mobile (`?mobile=1`). Au callback, au lieu d'ouvrir une
 * session par cookie (inutile dans un WebView), on émet un code à usage unique
 * et on redirige vers le schéma `semelclient://`.
 */
const MOBILE_RETURN = "mobile";

/** Schéma d'URL enregistré par l'application Semel Client (Android + iOS). */
const MOBILE_SCHEME = "semelclient";

/** Durée de vie du code à usage unique remis à l'application. */
const MOBILE_CODE_TTL_MS = 2 * 60_000;

function mobileRedirect(params: Record<string, string>): string {
  const query = new URLSearchParams(params).toString();
  return `${MOBILE_SCHEME}://auth?${query}`;
}

/**
 * Émet un code à usage unique pour l'application mobile.
 *
 * On réutilise la table `oauth_states` (déjà migrée) : `state` porte le code,
 * `provider` vaut `mobile`, `code_verifier` porte l'identifiant utilisateur.
 * `consumeState` supprime la ligne à la première lecture — le code ne peut
 * donc servir qu'une fois, et expire au bout de deux minutes.
 */
async function issueMobileCode(userId: string): Promise<string> {
  const code = randomBytes(24).toString("base64url");
  await db.insert(oauthStates).values({
    state: code,
    provider: "mobile",
    codeVerifier: userId,
    redirectTo: null,
    expiresAt: new Date(Date.now() + MOBILE_CODE_TTL_MS),
  });
  return code;
}

/** Seuls des chemins du site sont acceptés comme retour (pas d'URL externe). */
function safeReturn(value: string | null | undefined): string {
  if (!value) return DEFAULT_RETURN;
  if (!value.startsWith("/") || value.startsWith("//")) return DEFAULT_RETURN;
  return value;
}

function originOf(c: Context): string {
  const forwardedProto = c.req.header("x-forwarded-proto");
  const proto = forwardedProto ?? new URL(c.req.url).protocol.replace(":", "");
  const host = c.req.header("x-forwarded-host") ?? c.req.header("host");
  if (host) return `${proto}://${host}`;
  return new URL(c.req.url).origin;
}

function failure(c: Context, message: string, provider: string): Response {
  const url = `/giris?oauth=${encodeURIComponent(provider)}&erreur=${encodeURIComponent(message.slice(0, 200))}`;
  return c.redirect(url, 302);
}

export function registerOAuthRoutes(app: Hono) {
  app.get("/api/auth/providers", async (c) => {
    c.header("Cache-Control", "no-store");
    if (!accountsEnabled()) return c.json({ providers: [] });
    try {
      return c.json({ providers: await publicProviders() });
    } catch {
      // Base indisponible : la page de connexion reste utilisable sans SSO.
      return c.json({ providers: [] });
    }
  });

  app.get("/api/auth/:provider/start", async (c) => {
    const provider = c.req.param("provider");
    if (!accountsEnabled()) return c.json({ message: "Les comptes sont désactivés." }, 404);
    if (!isProviderId(provider)) return c.json({ message: "Fournisseur inconnu." }, 404);
    const credentials = await readProvider(provider);
    if (!credentials?.enabled) {
      return c.json({ message: `Le fournisseur « ${provider} » n'est pas configuré.` }, 404);
    }
    try {
      const origin = originOf(c);
      const mobile = c.req.query("mobile") === "1";
      const { state, challenge } = await createState({
        provider,
        redirectTo: mobile ? MOBILE_RETURN : safeReturn(c.req.query("retour")),
      });
      const url = authorizeUrl({
        credentials,
        redirectUri: redirectUriFor(provider, credentials, origin),
        state,
        challenge,
      });
      c.header("Cache-Control", "no-store");
      return c.redirect(url, 302);
    } catch (e) {
      return failure(c, e instanceof Error ? e.message : "échec du démarrage", provider);
    }
  });

  app.get("/api/auth/:provider/callback", async (c) => {
    const provider = c.req.param("provider");
    if (!isProviderId(provider)) return c.json({ message: "Fournisseur inconnu." }, 404);

    // Le fournisseur renvoie `error=access_denied` quand le client refuse.
    const denied = c.req.query("error");
    if (denied) return failure(c, c.req.query("error_description") ?? denied, provider);

    const code = c.req.query("code");
    const state = c.req.query("state");
    if (!code || !state) return failure(c, "Réponse du fournisseur incomplète.", provider);

    const credentials = await readProvider(provider);
    if (!credentials?.enabled) return failure(c, `Le fournisseur « ${provider} » n'est pas configuré.`, provider);

    const stored = await consumeState(state, provider);
    if (!stored) return failure(c, "La demande de connexion a expiré — recommencez.", provider);

    try {
      const profile = await exchangeCode({
        credentials,
        code,
        redirectUri: redirectUriFor(provider, credentials, originOf(c)),
        verifier: stored.codeVerifier ?? "",
      });
      const user = await linkOrCreateUser({ provider, profile });
      if (stored.redirectTo === MOBILE_RETURN) {
        // Application mobile : pas de cookie (inutile dans le WebView), on
        // remet un code à usage unique que l'app échange contre une session.
        const mobileCode = await issueMobileCode(user.id);
        c.header("Cache-Control", "no-store");
        return c.redirect(mobileRedirect({ code: mobileCode, provider }), 302);
      }
      await setSessionCookie(c, user.id);
      const target = safeReturn(stored.redirectTo);
      return c.redirect(`${target}${target.includes("?") ? "&" : "?"}connexion=${provider}`, 302);
    } catch (e) {
      return failure(c, e instanceof Error ? e.message : "connexion refusée", provider);
    }
  });

  /**
   * Échange le code à usage unique remis à l'application mobile contre une
   * session. Répond exactement comme `auth.login` : le cookie de session est
   * posé dans `Set-Cookie`, l'application le stocke dans son stockage sécurisé.
   */
  app.post("/api/auth/mobile/exchange", async (c) => {
    c.header("Cache-Control", "no-store");
    let body: { code?: unknown } = {};
    try {
      body = (await c.req.json()) as { code?: unknown };
    } catch {
      return c.json({ message: "Corps de requête invalide." }, 400);
    }
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!code) return c.json({ message: "Code manquant." }, 400);

    const stored = await consumeState(code, "mobile" as never);
    if (!stored || !stored.codeVerifier) {
      return c.json({ message: "Code invalide ou expiré — recommencez." }, 400);
    }
    await setSessionCookie(c, stored.codeVerifier);
    return c.json({ ok: true });
  });
}
