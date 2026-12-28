import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { PgDialect } from "drizzle-orm/pg-core";
import superjson from "superjson";
import type { SessionUser } from "../shared/types";
import { loginSecurityEvents } from "../drizzle/schema";

const fixture = vi.hoisted(() => {
  const offset = vi.fn();
  const limit = vi.fn(() => ({ offset }));
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ orderBy }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  const values = vi.fn();
  const insert = vi.fn(() => ({ values }));
  const getSession = vi.fn();
  return { offset, limit, orderBy, where, from, select, values, insert, getSession };
});
vi.mock("./_core/db", () => ({ db: { select: fixture.select, insert: fixture.insert } }));
vi.mock("./_core/auth", () => ({ authProvider: () => ({ getSession: fixture.getSession }) }));

import { createContext } from "./_core/context";
import { router } from "./_core/trpc";
import { loginSecurityAuditRouter, recordPasswordLogin } from "./login-security-audit";

const adminId = "11111111-1111-4111-8111-111111111111";
const otherAdminId = "22222222-2222-4222-8222-222222222222";
const accountId = "33333333-3333-4333-8333-333333333333";
const user = (id: string, role: SessionUser["role"]): SessionUser =>
  ({ id, role, email: "fixture@example.invalid", name: null, locale: "fr" });
const targetInput = { userId: accountId, offset: 5 };

function app() {
  const a = new Hono();
  // Use the same Hono/tRPC transport and real context factory as production,
  // with synthetic sessions and a DB boundary mock. No client-supplied role.
  a.use("/trpc/*", trpcServer({
    router: router({ loginSecurityAudit: loginSecurityAuditRouter }),
    createContext: (_opts, c) => createContext(c),
  }));
  return a;
}
function list(a: Hono, input: unknown = targetInput) {
  const query = new URLSearchParams({ input: JSON.stringify(superjson.serialize(input)) });
  return a.request(`/trpc/loginSecurityAudit.list?${query}`, {
    headers: { "x-role": "admin", "x-user-id": adminId },
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", adminId);
  vi.stubEnv("SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER", "");
  fixture.offset.mockResolvedValue([]);
  fixture.values.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("login security journal — real HTTP transport", () => {
  it.each([
    { session: null, status: 401 },
    { session: user(adminId, "user"), status: 403 },
    { session: user(otherAdminId, "admin"), status: 403 },
  ])("denies non-owner or unauthenticated sessions before querying", async ({ session, status }) => {
    fixture.getSession.mockResolvedValue(session);
    expect((await list(app())).status).toBe(status);
    expect(fixture.select).not.toHaveBeenCalled();
  });

  it("rechecks configured ownership and role on each request, including revocation", async () => {
    const a = app();
    fixture.getSession.mockResolvedValue(user(adminId, "admin"));
    expect((await list(a)).status).toBe(200);
    vi.stubEnv("SUPER_ADMIN_ID", "");
    expect((await list(a)).status).toBe(403);
    vi.stubEnv("SUPER_ADMIN_ID", otherAdminId);
    expect((await list(a)).status).toBe(403);
    vi.stubEnv("SUPER_ADMIN_ID", adminId);
    fixture.getSession.mockResolvedValue(user(adminId, "user"));
    expect((await list(a)).status).toBe(403);
    expect(fixture.select).toHaveBeenCalledTimes(1);
  });

  it("selects only the allowed columns, one account and a bounded period with 50-row pagination", async () => {
    const now = new Date("2026-12-28T07:00:00.000Z");
    vi.useFakeTimers({ now });
    fixture.getSession.mockResolvedValue(user(adminId, "admin"));
    const rows = Array.from({ length: 51 }, (_, i) => ({
      id: `fixture-${i}`, occurredAt: now, method: "password", agentFamily: "Chrome", trustedIp: null,
    }));
    fixture.offset.mockResolvedValue(rows);
    const response = await list(app(), {
      ...targetInput, from: "2020-01-01T00:00:00.000Z", until: "2030-01-01T00:00:00.000Z",
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(fixture.select).toHaveBeenCalledExactlyOnceWith({
      id: loginSecurityEvents.id, occurredAt: loginSecurityEvents.occurredAt,
      method: loginSecurityEvents.method, agentFamily: loginSecurityEvents.agentFamily,
      trustedIp: loginSecurityEvents.trustedIp,
    });
    expect(fixture.from).toHaveBeenCalledWith(loginSecurityEvents);
    const [restriction] = fixture.where.mock.calls[0] as unknown as [Parameters<PgDialect["sqlToQuery"]>[0]];
    const query = new PgDialect().sqlToQuery(restriction);
    expect(query.sql).toBe('("login_security_events"."user_id" = $1 and "login_security_events"."occurred_at" >= $2 and "login_security_events"."occurred_at" < $3)');
    expect(query.params).toEqual([accountId, "2026-11-28T07:00:00.000Z", now.toISOString()]);
    expect(fixture.limit).toHaveBeenCalledWith(51);
    expect(fixture.offset).toHaveBeenCalledWith(5);
    const body = await response.json() as { result: { data: ReturnType<typeof superjson.serialize> } };
    expect(superjson.deserialize(body.result.data)).toEqual({ rows: rows.slice(0, 50), nextOffset: 55 });
  });

  it.each([
    { userId: "not-a-uuid" },
    { userId: accountId, offset: 100001 },
    { userId: accountId, from: "2026-12-27T00:00:00Z", until: "2026-12-26T00:00:00Z" },
  ])("rejects invalid filters before storage", async (input) => {
    fixture.getSession.mockResolvedValue(user(adminId, "admin"));
    expect((await list(app(), input)).status).toBe(400);
    expect(fixture.select).not.toHaveBeenCalled();
  });
});

describe("login security audit — writer failure", () => {
  it("does not reveal the supplied header, DB failure detail or account data, and does not throw", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fixture.values.mockRejectedValueOnce(new Error("synthetic secret in driver error"));
    const a = new Hono();
    a.get("/fixture", async (c) => {
      // Simulates the post-success call only, not an authentication provider.
      await recordPasswordLogin(accountId, c);
      return c.text("ok");
    });
    const response = await a.request("/fixture", { headers: {
      "user-agent": "Firefox/133 synthetic-private-header",
      "x-forwarded-for": "198.51.100.7",
    } });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("ok");
    expect(fixture.insert).toHaveBeenCalledWith(loginSecurityEvents);
    expect(fixture.values).toHaveBeenCalledExactlyOnceWith({
      userId: accountId, method: "password", agentFamily: "Firefox", trustedIp: null,
    });
    expect(warn).toHaveBeenCalledExactlyOnceWith("login.security.audit unavailable");
  });
});
