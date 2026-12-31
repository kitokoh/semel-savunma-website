import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Hono } from "hono";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./_core/db";
import { authProvider } from "./_core/auth";
import { authSessions, users } from "../drizzle/schema";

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
});
