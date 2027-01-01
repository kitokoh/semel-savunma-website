// ── Connexion via fournisseur d'identité (OAuth 2.0 / OpenID Connect) ────────
//
// Le client du site n'a qu'un seul bouton « Continuer avec Google » : tout ce
// qui dépend du fournisseur (adresse d'autorisation, échange du code, lecture
// du profil) est décrit dans FOURNISSEURS ci-dessous. Ajouter un fournisseur,
// c'est ajouter une entrée ici — aucune autre couche ne change.
//
// Les identifiants (client id / secret) ne sont JAMAIS dans le code : ils sont
// saisis dans l'espace d'administration et stockés chiffrés dans
// `integration_settings` (provider = 'oauth.<id>'). Tant qu'ils manquent, le
// bouton correspondant n'apparaît pas sur la page de connexion.
import { and, eq, lt } from "drizzle-orm";
import { jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { db } from "./db";
import { env } from "./env";
import { oauthStates, userIdentities, users } from "../../drizzle/schema";
import { type UserRole } from "../../shared/constants";
import { issueAuthSession } from "./auth";
import { activityIp, activityUserAgent } from "../activity-context";
import type { SessionUser } from "../../shared/types";
import { readIntegration, type IntegrationProvider } from "../services/integration-settings";
import { isUniqueViolation } from "./db-errors";

/** Fournisseurs proposés d'origine. `extra` permet d'en ajouter sans redéploiement. */
export type ProviderId =
  | "google"
  | "facebook"
  | "microsoft"
  | "apple"
  | "github"
  | "linkedin"
  | "twitter"
  | "yandex"
  | "custom";

type ProviderSpec = {
  label: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scope: string;
  /** Paramètres supplémentaires du fournisseur (sélecteur de compte, etc.). */
  extraAuthorize?: Record<string, string>;
  /** Champ renvoyé par le profil qui porte l'identifiant stable du compte. */
  idField: string;
  emailField: string;
  nameField?: string;
  /** Facebook et consorts renvoient le profil dans une enveloppe `{ data }`. */
  nested?: boolean;
};

export const FOURNISSEURS: Record<ProviderId, ProviderSpec> = {
  google: {
    label: "Google",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://openidconnect.googleapis.com/v1/userinfo",
    scope: "openid email profile",
    extraAuthorize: { access_type: "online", prompt: "select_account" },
    idField: "sub",
    emailField: "email",
    nameField: "name",
  },
  facebook: {
    label: "Facebook",
    authorizeUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
    userInfoUrl: "https://graph.facebook.com/me?fields=id,name,email",
    scope: "email public_profile",
    idField: "id",
    emailField: "email",
    nameField: "name",
  },
  microsoft: {
    label: "Microsoft",
    authorizeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    userInfoUrl: "https://graph.microsoft.com/oidc/userinfo",
    scope: "openid email profile",
    idField: "sub",
    emailField: "email",
    nameField: "name",
  },
  apple: {
    label: "Apple",
    authorizeUrl: "https://appleid.apple.com/auth/authorize",
    tokenUrl: "https://appleid.apple.com/auth/token",
    userInfoUrl: "", // Apple ne fournit pas de profil : l'e-mail arrive dans l'id_token.
    scope: "name email",
    idField: "sub",
    emailField: "email",
  },
  github: {
    label: "GitHub",
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    userInfoUrl: "https://api.github.com/user",
    scope: "read:user user:email",
    idField: "id",
    emailField: "email",
    nameField: "name",
  },
  linkedin: {
    label: "LinkedIn",
    authorizeUrl: "https://www.linkedin.com/oauth/v2/authorization",
    tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
    userInfoUrl: "https://api.linkedin.com/v2/userinfo",
    scope: "openid profile email",
    idField: "sub",
    emailField: "email",
    nameField: "name",
  },
  twitter: {
    label: "X",
    authorizeUrl: "https://twitter.com/i/oauth2/authorize",
    tokenUrl: "https://api.twitter.com/2/oauth2/token",
    userInfoUrl: "https://api.twitter.com/2/users/me",
    scope: "tweet.read users.read",
    idField: "id",
    emailField: "",
    nameField: "name",
    nested: true,
  },
  yandex: {
    label: "Yandex",
    authorizeUrl: "https://oauth.yandex.com/authorize",
    tokenUrl: "https://oauth.yandex.com/token",
    userInfoUrl: "https://login.yandex.ru/info?format=json",
    scope: "login:email login:info",
    idField: "id",
    emailField: "default_email",
  },
  // Fournisseur libre : adresses et champs saisis dans l'administration.
  custom: {
    label: "Autre fournisseur",
    authorizeUrl: "",
    tokenUrl: "",
    userInfoUrl: "",
    scope: "openid email profile",
    idField: "sub",
    emailField: "email",
    nameField: "name",
  },
};

export const PROVIDER_IDS = Object.keys(FOURNISSEURS) as ProviderId[];

export function isProviderId(value: string): value is ProviderId {
  return (PROVIDER_IDS as string[]).includes(value);
}

/** Identifiants enregistrés pour un fournisseur (depuis l'espace d'administration). */
export type ProviderCredentials = {
  provider: ProviderId;
  label: string;
  clientId: string;
  clientSecret: string;
  /** Surcharges facultatives (fournisseur `custom`). */
  authorizeUrl?: string;
  tokenUrl?: string;
  userInfoUrl?: string;
  scope?: string;
  /** Adresse de retour à déclarer chez le fournisseur (calculée si absente). */
  redirectUri?: string;
  enabled: boolean;
};

const STORAGE_KEY = (provider: ProviderId) => `oauth.${provider}` as IntegrationProvider;

/**
 * Réglages de tous les fournisseurs. Un fournisseur sans client id / secret
 * n'est pas proposé au client : la page de connexion n'affiche que le possible.
 */
export async function readProviders(): Promise<ProviderCredentials[]> {
  const out: ProviderCredentials[] = [];
  for (const provider of PROVIDER_IDS) {
    const integration = await readIntegration(STORAGE_KEY(provider));
    const spec = FOURNISSEURS[provider];
    const clientId = integration.settings.clientId?.trim() ?? "";
    const clientSecret = integration.secret ?? "";
    out.push({
      provider,
      label: integration.settings.label?.trim() || spec.label,
      clientId,
      clientSecret,
      authorizeUrl: integration.settings.authorizeUrl?.trim() || spec.authorizeUrl,
      tokenUrl: integration.settings.tokenUrl?.trim() || spec.tokenUrl,
      userInfoUrl: integration.settings.userInfoUrl?.trim() || spec.userInfoUrl,
      scope: integration.settings.scope?.trim() || spec.scope,
      redirectUri: integration.settings.redirectUri?.trim() || undefined,
      enabled: integration.settings.enabled === "false" ? false : Boolean(clientId && clientSecret),
    });
  }
  return out;
}

/** Ce que la page de connexion a le droit de savoir : jamais le secret. */
export async function publicProviders() {
  const all = await readProviders();
  return all
    .filter((p) => p.enabled)
    .map((p) => ({ provider: p.provider, label: p.label }));
}

export async function readProvider(provider: ProviderId): Promise<ProviderCredentials | null> {
  const all = await readProviders();
  return all.find((p) => p.provider === provider) ?? null;
}

/** Adresse de retour : celle déclarée chez le fournisseur, sinon celle du site. */
export function redirectUriFor(provider: ProviderId, credentials: ProviderCredentials, origin: string): string {
  return credentials.redirectUri ?? `${origin}/api/auth/${provider}/callback`;
}

function base64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ── État anti-CSRF + PKCE ────────────────────────────────────────────────────
export async function createState(input: {
  provider: ProviderId;
  redirectTo?: string | null;
}): Promise<{ state: string; verifier: string; challenge: string }> {
  const state = base64url(randomBytes(24));
  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  const expiresAt = new Date(Date.now() + 10 * 60_000);
  await db.insert(oauthStates).values({
    state,
    provider: input.provider,
    codeVerifier: verifier,
    redirectTo: input.redirectTo ?? null,
    expiresAt,
  });
  // Ménage opportuniste : un état périmé ne sert plus à rien.
  await db.delete(oauthStates).where(lt(oauthStates.expiresAt, new Date()));
  return { state, verifier, challenge };
}

export async function consumeState(state: string, provider: ProviderId | "mobile") {
  // One database statement claims the code, including for simultaneous mobile exchanges.
  const [row] = await db.delete(oauthStates)
    .where(and(eq(oauthStates.state, state), eq(oauthStates.provider, provider)))
    .returning();
  return row && row.expiresAt.getTime() > Date.now() ? row : null;
}

export function authorizeUrl(input: {
  credentials: ProviderCredentials;
  redirectUri: string;
  state: string;
  challenge: string;
}): string {
  const { credentials } = input;
  if (!credentials.authorizeUrl) {
    throw new Error(`Le fournisseur « ${credentials.label} » n'a pas d'adresse d'autorisation.`);
  }
  const url = new URL(credentials.authorizeUrl);
  const spec = FOURNISSEURS[credentials.provider];
  url.searchParams.set("client_id", credentials.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", credentials.scope ?? spec.scope);
  url.searchParams.set("state", input.state);
  url.searchParams.set("code_challenge", input.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  for (const [k, v] of Object.entries(spec.extraAuthorize ?? {})) url.searchParams.set(k, v);
  return url.toString();
}

// ── Échange du code contre un profil ─────────────────────────────────────────
export type RemoteProfile = { providerUserId: string; email: string | null; name: string | null };

function decodeIdTokenEmail(idToken: string | undefined): { sub: string | null; email: string | null; name: string | null } {
  if (!idToken) return { sub: null, email: null, name: null };
  try {
    const payload = idToken.split(".")[1];
    const json = JSON.parse(Buffer.from(payload, "base64").toString("utf8")) as Record<string, unknown>;
    return {
      sub: typeof json.sub === "string" ? json.sub : null,
      email: typeof json.email === "string" ? json.email : null,
      name: typeof json.name === "string" ? json.name : null,
    };
  } catch {
    return { sub: null, email: null, name: null };
  }
}

export async function exchangeCode(input: {
  credentials: ProviderCredentials;
  code: string;
  redirectUri: string;
  verifier: string;
}): Promise<RemoteProfile> {
  const { credentials } = input;
  if (!credentials.tokenUrl) {
    throw new Error(`Le fournisseur « ${credentials.label} » n'a pas d'adresse de jeton.`);
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: input.code,
    redirect_uri: input.redirectUri,
    client_id: credentials.clientId,
    code_verifier: input.verifier,
  });
  // Apple et Microsoft exigent le secret dans le corps ; Google l'accepte.
  body.set("client_secret", credentials.clientSecret);

  const tokenRes = await fetch(credentials.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
  });
  const tokenText = await tokenRes.text();
  if (!tokenRes.ok) {
    throw new Error(`Échange du code refusé (${tokenRes.status}) : ${tokenText.slice(0, 200)}`);
  }
  let tokenJson: Record<string, unknown> = {};
  try {
    tokenJson = JSON.parse(tokenText) as Record<string, unknown>;
  } catch {
    // GitHub répond en formulaire quand on ne demande pas de JSON.
    tokenJson = Object.fromEntries(new URLSearchParams(tokenText));
  }
  const accessToken = typeof tokenJson.access_token === "string" ? tokenJson.access_token : null;
  if (!accessToken) throw new Error("Le fournisseur n'a pas renvoyé de jeton d'accès.");

  const fromToken = decodeIdTokenEmail(typeof tokenJson.id_token === "string" ? tokenJson.id_token : undefined);
  const spec = FOURNISSEURS[credentials.provider];

  if (!credentials.userInfoUrl) {
    // Apple : tout vient de l'id_token.
    if (!fromToken.sub) throw new Error("Profil incomplet : identifiant du compte absent.");
    return { providerUserId: fromToken.sub, email: fromToken.email, name: fromToken.name };
  }

  const profileRes = await fetch(credentials.userInfoUrl, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json", "User-Agent": "SemelSavunma" },
  });
  if (!profileRes.ok) {
    throw new Error(`Lecture du profil refusée (${profileRes.status}).`);
  }
  const raw = (await profileRes.json()) as Record<string, unknown>;
  const profile = (spec.nested && raw.data && typeof raw.data === "object" ? (raw.data as Record<string, unknown>) : raw) as Record<string, unknown>;

  const id = profile[spec.idField] ?? fromToken.sub;
  if (id === undefined || id === null || id === "") {
    throw new Error("Profil incomplet : identifiant du compte absent.");
  }
  const email =
    (spec.emailField ? (profile[spec.emailField] as string | undefined) : undefined) ??
    fromToken.email ??
    null;
  const name =
    (spec.nameField ? (profile[spec.nameField] as string | undefined) : undefined) ??
    fromToken.name ??
    null;
  return { providerUserId: String(id), email: email && email.includes("@") ? email : null, name: name ?? null };
}

// ── Lien avec un compte du site ──────────────────────────────────────────────
const secretKey = new TextEncoder().encode(env.jwtSecret);

export async function setSessionCookie(c: Context, userId: string): Promise<void> {
  await issueAuthSession(c, userId);
  try {
    const { recordUserActivity } = await import("../db");
    const [account] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    await recordUserActivity({
      event: "login", userId, email: account?.email, method: "oauth",
      ip: activityIp({ c }), userAgent: activityUserAgent({ c }),
    });
  } catch {
    // A reporting outage must not invalidate an established session.
    console.warn("oauth.activity_unavailable");
  }
}

/** Lecture du jeton de session sans toucher à la base (utilisée par les tests). */
export async function sessionUserIdFromToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/**
 * Retrouve — ou crée — le compte du site correspondant à un profil distant.
 *
 * Trois cas, dans cet ordre :
 *  1. ce compte fournisseur est déjà lié → on ouvre sa session ;
 *  2. l'adresse e-mail correspond à un compte existant → on lie et on ouvre ;
 *  3. sinon on crée un compte sans mot de passe (le client pourra en définir
 *     un plus tard) dans la langue qu'il utilise sur le site.
 */
export async function linkOrCreateUser(input: {
  provider: ProviderId;
  profile: RemoteProfile;
  locale?: string | null;
}): Promise<SessionUser> {
  const { provider, profile } = input;

  const [linked] = await db
    .select()
    .from(userIdentities)
    .where(and(eq(userIdentities.provider, provider), eq(userIdentities.providerUserId, profile.providerUserId)))
    .limit(1);

  const toSession = (row: typeof users.$inferSelect): SessionUser => ({
    id: row.id,
    email: row.email,
    name: row.name,
    locale: row.locale,
    role: row.role as UserRole,
  });

  if (linked) {
    const [row] = await db.select().from(users).where(eq(users.id, linked.userId)).limit(1);
    if (!row) throw new Error("Compte lié introuvable.");
    return toSession(row);
  }

  const email = profile.email?.toLowerCase() ?? null;

  if (email) {
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing) {
      await db
        .insert(userIdentities)
        .values({ userId: existing.id, provider, providerUserId: profile.providerUserId, email })
        .onConflictDoNothing();
      return toSession(existing);
    }
  }

  // Sans adresse e-mail, un compte ne peut pas être créé : `users.email` est
  // obligatoire et unique. On le dit clairement plutôt que d'inventer une
  // adresse qui empêcherait le client de recevoir ses e-mails de commande.
  if (!email) {
    throw new Error(
      `Le fournisseur « ${FOURNISSEURS[provider].label} » n'a pas communiqué d'adresse e-mail. ` +
        "Autorisez l'accès à l'e-mail chez le fournisseur, ou créez un compte avec votre adresse.",
    );
  }

  try {
    const [created] = await db
      .insert(users)
      .values({ email, name: profile.name, ...(input.locale ? { locale: input.locale } : {}) })
      .returning();
    await db
      .insert(userIdentities)
      .values({ userId: created.id, provider, providerUserId: profile.providerUserId, email })
      .onConflictDoNothing();
    return toSession(created);
  } catch (e) {
    // Course entre deux onglets : l'adresse vient d'être créée par l'autre.
    if (isUniqueViolation(e)) {
      const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing) {
        await db
          .insert(userIdentities)
          .values({ userId: existing.id, provider, providerUserId: profile.providerUserId, email })
          .onConflictDoNothing();
        return toSession(existing);
      }
    }
    throw e;
  }
}

export { getCookie };
