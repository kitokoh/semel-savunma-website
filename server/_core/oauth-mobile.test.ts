import { beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

// ── Mocks ────────────────────────────────────────────────────────────────────
// oauth.ts ouvre une vraie connexion Postgres au chargement : on le remplace
// entièrement. On garde la même surface que le module réel.
const consumeState = vi.fn();
const createState = vi.fn();
const exchangeCode = vi.fn();
const linkOrCreateUser = vi.fn();
const setSessionCookie = vi.fn();
const readProvider = vi.fn();
const publicProviders = vi.fn();
const authorizeUrl = vi.fn();
const redirectUriFor = vi.fn();
const isProviderId = vi.fn();

vi.mock("./oauth", () => ({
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
}));

vi.mock("./auth", () => ({ accountsEnabled: () => true }));

const inserted: Record<string, unknown>[] = [];
vi.mock("./db", () => ({
  db: {
    insert: () => ({
      values(v: Record<string, unknown>) {
        inserted.push(v);
        return Promise.resolve();
      },
    }),
  },
}));

vi.mock("../../drizzle/schema", () => ({ oauthStates: {} }));

const { registerOAuthRoutes } = await import("./oauth-routes");

function app() {
  const a = new Hono();
  registerOAuthRoutes(a);
  return a;
}

beforeEach(() => {
  inserted.length = 0;
  vi.clearAllMocks();
  isProviderId.mockReturnValue(true);
  readProvider.mockResolvedValue({ enabled: true, label: "Google" });
  createState.mockResolvedValue({ state: "s1", challenge: "c1", verifier: "v1" });
  authorizeUrl.mockReturnValue("https://accounts.google.com/o/oauth2/v2/auth?x=1");
  redirectUriFor.mockReturnValue("https://semelsavunma.com.tr/api/auth/google/callback");
});

describe("OAuth mobile — démarrage", () => {
  it("marque l'état comme mobile quand ?mobile=1 est passé", async () => {
    const res = await app().request("/api/auth/google/start?mobile=1");
    expect(res.status).toBe(302);
    expect(createState).toHaveBeenCalledWith({ provider: "google", redirectTo: "mobile" });
  });

  it("garde le retour web quand ?mobile=1 est absent", async () => {
    await app().request("/api/auth/google/start?retour=/hesabim");
    expect(createState).toHaveBeenCalledWith({ provider: "google", redirectTo: "/hesabim" });
  });
});

describe("OAuth mobile — callback", () => {
  it("redirige vers semelclient:// avec un code à usage unique, sans cookie", async () => {
    consumeState.mockResolvedValue({ redirectTo: "mobile", codeVerifier: "v1" });
    exchangeCode.mockResolvedValue({ providerUserId: "g-1", email: "a@b.c", name: "A" });
    linkOrCreateUser.mockResolvedValue({ id: "u-1", email: "a@b.c", role: "user" });

    const res = await app().request("/api/auth/google/callback?code=abc&state=s1");
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location.startsWith("semelclient://auth?")).toBe(true);
    expect(location).toContain("code=");
    expect(location).toContain("provider=google");
    // Aucune session par cookie pour le mobile.
    expect(setSessionCookie).not.toHaveBeenCalled();
    // Le code est bien persisté dans oauth_states avec provider = mobile.
    expect(inserted).toHaveLength(1);
    expect(inserted[0].provider).toBe("mobile");
    expect(inserted[0].codeVerifier).toBe("u-1");
  });

  it("garde le comportement web (cookie + redirection) sans marqueur mobile", async () => {
    consumeState.mockResolvedValue({ redirectTo: "/hesabim", codeVerifier: "v1" });
    exchangeCode.mockResolvedValue({ providerUserId: "g-1", email: "a@b.c", name: "A" });
    linkOrCreateUser.mockResolvedValue({ id: "u-1", email: "a@b.c", role: "user" });

    const res = await app().request("/api/auth/google/callback?code=abc&state=s1");
    expect(res.status).toBe(302);
    expect(setSessionCookie).toHaveBeenCalledWith(expect.anything(), "u-1");
    expect(res.headers.get("location")).toContain("/hesabim?connexion=google");
  });
});

describe("POST /api/auth/mobile/exchange", () => {
  it("échange un code valide contre une session", async () => {
    consumeState.mockResolvedValue({ codeVerifier: "u-1" });
    const res = await app().request("/api/auth/mobile/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "one-time-code" }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(consumeState).toHaveBeenCalledWith("one-time-code", "mobile");
    expect(setSessionCookie).toHaveBeenCalledWith(expect.anything(), "u-1");
  });

  it("refuse un code inconnu ou expiré", async () => {
    consumeState.mockResolvedValue(null);
    const res = await app().request("/api/auth/mobile/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "bad" }),
    });
    expect(res.status).toBe(400);
    expect(setSessionCookie).not.toHaveBeenCalled();
  });

  it("refuse un corps sans code", async () => {
    const res = await app().request("/api/auth/mobile/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });
});
