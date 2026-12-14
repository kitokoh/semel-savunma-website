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
      const { state, challenge } = await createState({
        provider,
        redirectTo: safeReturn(c.req.query("retour")),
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
      await setSessionCookie(c, user.id);
      const target = safeReturn(stored.redirectTo);
      return c.redirect(`${target}${target.includes("?") ? "&" : "?"}connexion=${provider}`, 302);
    } catch (e) {
      return failure(c, e instanceof Error ? e.message : "connexion refusée", provider);
    }
  });
}
