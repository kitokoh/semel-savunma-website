import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./_core/db";
import { authProvider } from "./_core/auth";
import { auditLog, authSessions, users } from "../drizzle/schema";
import { registerOAuthRoutes } from "./_core/oauth-routes";
import { createState } from "./_core/oauth";

// Only the remote identity service is simulated. Session creation, state
// consumption, persistence, audit writes and logout use the application code.
vi.mock("./_core/oauth", async (original) => ({
  ...await original<typeof import("./_core/oauth")>(),
  readProvider: async () => ({ enabled: true }),
  redirectUriFor: () => "https://example.invalid/api/auth/google/callback",
  exchangeCode: async () => ({
    providerUserId: "isolated-session-test", email: "session-first@example.invalid", name: "Fixture",
  }),
}));

const databaseUrl = process.env.DATABASE_URL ?? "";
let isolated = false;
try {
  const parsed = new URL(databaseUrl);
  isolated = process.env.SEMEL_AUTH_SESSION_TEST === "1"
    && process.env.VDS_MAIL_ENABLED === "false"
    && ["127.0.0.1", "localhost"].includes(parsed.hostname)
    && parsed.pathname === "/semel_auth_session_test";
} catch { /* the test remains skipped without an explicit disposable database */ }

const describeIsolated = describe.skipIf(!isolated);
const app = new Hono();
registerOAuthRoutes(app);
const credentials = [
  { email: "session-first@example.invalid", password: "isolated-session-test-1" },
] as const;
const ids: string[] = [];

app.get("/login/:index", async (c) => {
  const item = credentials[Number(c.req.param("index"))];
  if (!item) return c.json({ error: "missing" }, 404);
  const session = await authProvider().login(c, item.email, item.password);
  return c.json({ id: session.id });
});
app.get("/me", async (c) => c.json(await authProvider().getSession(c)));
app.post("/logout", async (c) => {
  await authProvider().logout(c);
  return c.json({ ok: true });
});

function sessionCookie(response: Response) {
  const value = response.headers.get("set-cookie")?.split(";")[0];
  if (!value) throw new Error("Login response did not issue an auth cookie");
  return value;
}

describeIsolated("persisted JWT revocation on disposable PostgreSQL", () => {
  beforeAll(async () => {
    for (const item of credentials) {
      const [row] = await db.insert(users).values({
        email: item.email,
        passwordHash: await hash(item.password, 4),
      }).returning({ id: users.id });
      ids.push(row.id);
    }
  });

  afterAll(async () => {
    for (const id of ids) await db.delete(users).where(eq(users.id, id));
  });

  it("revokes only the logged-out token and leaves another device session usable", async () => {
    const first = await app.request("/login/0");
    const second = await app.request("/login/0");
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const firstCookie = sessionCookie(first);
    const secondCookie = sessionCookie(second);

    expect(await (await app.request("/me", { headers: { cookie: firstCookie } })).json())
      .toMatchObject({ email: credentials[0].email });
    expect(await (await app.request("/me", { headers: { cookie: secondCookie } })).json())
      .toMatchObject({ email: credentials[0].email });

    const [activeBefore] = await db.select().from(authSessions).where(eq(authSessions.userId, ids[0]!));
    expect(activeBefore?.revokedAt).toBeNull();
    const loggedOut = await app.request("/logout", { method: "POST", headers: { cookie: firstCookie } });
    expect(loggedOut.status).toBe(200);
    expect(await (await app.request("/me", { headers: { cookie: firstCookie } })).json()).toBeNull();
    expect(await (await app.request("/me", { headers: { cookie: secondCookie } })).json())
      .toMatchObject({ email: credentials[0].email });

    const persisted = await db.select().from(authSessions).where(eq(authSessions.userId, ids[0]!));
    expect(persisted).toHaveLength(2);
    expect(persisted.filter((session) => session.revokedAt instanceof Date)).toHaveLength(1);
    expect(persisted.filter((session) => session.revokedAt === null)).toHaveLength(1);
  });

  it("persists OAuth web and mobile logins, records no codes and revokes each session separately", async () => {
    const start = async (redirectTo: string) => {
      const { state } = await createState({ provider: "google", redirectTo });
      return app.request("/api/auth/google/callback?code=fixture-code&state=" + state, {
        headers: { "user-agent": "Test web", "x-forwarded-for": "192.0.2.55" },
      });
    };
    const web = await start("/hesabim");
    expect(web.headers.get("location")).toBe("/hesabim?connexion=google");
    const webCookie = sessionCookie(web);
    const mobile = await start("mobile");
    expect(mobile.headers.get("set-cookie")).toBeNull();
    const code = new URL(mobile.headers.get("location")!).searchParams.get("code");
    expect(code).toBeTruthy();
    const exchange = () => app.request("/api/auth/mobile/exchange", {
      method: "POST", headers: { "content-type": "application/json", "user-agent": "Test mobile" },
      body: JSON.stringify({ code }),
    });
    const pair = await Promise.all([exchange(), exchange()]);
    expect(pair.map(r => r.status).sort()).toEqual([200, 400]);
    expect(pair.find(r => r.status === 400)!.headers.get("set-cookie")).toBeNull();
    const mobileCookie = sessionCookie(pair.find(r => r.status === 200)!);
    const me = async (cookie: string) => (await app.request("/me", { headers: { cookie } })).json();
    for (const cookie of [webCookie, mobileCookie]) expect(await me(cookie)).toMatchObject({ id: ids[0] });
    const events = await db.select().from(auditLog).where(eq(auditLog.actorId, ids[0]!));
    const logins = events.filter(e => e.action === "auth.login");
    expect(logins).toHaveLength(2);
    expect(logins.map(e => e.after)).toEqual(expect.arrayContaining([
      { method: "oauth", ip: null, userAgent: "Test web" },
      { method: "oauth", ip: null, userAgent: "Test mobile" },
    ]));
    expect(logins.every(e => e.actorEmail === credentials[0].email)).toBe(true);
    expect(JSON.stringify(logins)).not.toContain(code);
    expect(JSON.stringify(logins)).not.toContain("fixture-code");
    await app.request("/logout", { method: "POST", headers: { cookie: webCookie } });
    expect(await me(webCookie)).toBeNull();
    expect(await me(mobileCookie)).toMatchObject({ id: ids[0] });
    await app.request("/logout", { method: "POST", headers: { cookie: mobileCookie } });
    expect(await me(mobileCookie)).toBeNull();
  }, 30_000);
});
