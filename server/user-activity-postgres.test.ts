import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Client } from "pg";
import { USER_ACTIVITY_RETENTION_DAYS } from "../shared/userActivity";

// Bind the actual Drizzle queries to a single transaction. The temporary table
// shadows the migrated audit log. No customer or operator records are read.
const connection = vi.hoisted(() => ({ client: null as Client | null }));
vi.mock("./_core/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  if (!connection.client) throw new Error("Missing isolated activity connection");
  return { db: drizzle(connection.client), atomic: vi.fn(), isUniqueViolation: vi.fn() };
});

describe.skipIf(process.env.SEMEL_TRADE_TEST !== "1")("activity journal on PostgreSQL", () => {
  let api: typeof import("./db");
  let client: Client;
  const userId = randomUUID(), other = randomUUID();
  const first = randomUUID(), second = randomUUID(), foreign = randomUUID();
  const now = Date.now();
  const until = new Date(now - 300_000).toISOString();
  const from = new Date(now - 600_000).toISOString();
  const cutoff = new Date(now - USER_ACTIVITY_RETENTION_DAYS * 86_400_000).toISOString();
  const expired = randomUUID(), retained = randomUUID(), unrelated = randomUUID();

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (process.env.NODE_ENV !== "test" || url.hostname !== "127.0.0.1" || url.search ||
        url.pathname !== "/semel_docs_test" || process.env.VDS_MAIL_ENABLED !== "false")
      throw new Error("Expected the disposable local document test database");
    client = new Client({ connectionString: url.toString(), connectionTimeoutMillis: 5000 });
    await client.connect();
    await client.query("BEGIN");
    await client.query("CREATE TEMP TABLE audit_log (LIKE public.audit_log INCLUDING ALL) ON COMMIT DROP");
    await client.query("SET LOCAL search_path = pg_temp, pg_catalog");
    connection.client = client;
    api = await import("./db");
    await client.query(`INSERT INTO pg_temp.audit_log(id, actor_id, entity, action, created_at) VALUES
      ($1, $4, 'auth', 'auth.login', $6::timestamptz + interval '2 microseconds'),
      ($2, $4, 'auth', 'auth.login', $6::timestamptz + interval '1 microsecond'),
      ($3, $5, 'auth', 'auth.login', $6::timestamptz + interval '2 microseconds'),
      (gen_random_uuid(), $4, 'auth', 'auth.logout', $6::timestamptz),
      (gen_random_uuid(), $4, 'auth', 'auth.login', $7::timestamptz),
      ($8, $4, 'auth', 'auth.login', $11::timestamptz - interval '1 day'),
      ($9, $4, 'auth', 'auth.login', $11::timestamptz + interval '1 day'),
      ($10, $4, 'order', 'order.update', $11::timestamptz - interval '1 day')`,
      [first, second, foreign, userId, other, from, until, expired, retained, unrelated, cutoff]);
  }, 45_000);

  afterAll(async () => {
    if (!connection.client) return;
    try { await client.query("ROLLBACK"); } finally { await client.end(); }
  });

  it("keeps microseconds, account, event and half-open period when paging", async () => {
    const scope = { userId, event: "login" as const, from, before: until, limit: 1 };
    const page = await api.listUserActivity(scope);
    expect(page.map(r => r.id)).toEqual([first]);
    expect((await api.listUserActivity({ ...scope, afterId: first })).map(r => r.id)).toEqual([second]);
    expect(await api.listUserActivity({ ...scope, afterId: second })).toEqual([]);
    expect(await api.listUserActivity({ ...scope, afterId: foreign })).toEqual([]);
    expect(await api.listUserActivity({ ...scope, afterId: expired })).toEqual([]);
    expect(await api.listUserActivity({ ...scope, event: "logout", afterId: first })).toEqual([]);
    expect(await api.listUserActivity({ ...scope, event: "logout" })).toHaveLength(1);
  });

  it("excludes old security records on read and purges only those records on write", async () => {
    const ids = (await api.listUserActivity({ userId })).map(row => row.id);
    expect(ids).toContain(retained);
    expect(ids).not.toContain(expired);
    expect(ids).not.toContain(unrelated);
    await api.recordUserActivity({
      event: "login", userId, ip: "192.0.2.11", userAgent: "FixtureBrowser/1.0", method: "password",
    });
    const { rows } = await client.query("SELECT id FROM pg_temp.audit_log WHERE id = ANY($1::uuid[])", [[expired, retained, unrelated]]);
    expect(rows.map(r => r.id).sort()).toEqual([retained, unrelated].sort());
    const latest = await api.listUserActivity({ userId, limit: 1 });
    expect(latest[0]).toMatchObject({
      userId, event: "login", ip: "192.0.2.11", userAgent: "FixtureBrowser/1.0", method: "password",
    });
  });
});
