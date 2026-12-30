import { beforeEach, expect, test, vi } from "vitest";
import { listUserActivity } from "./db";

const query = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ rows: [] })));
vi.mock("./_core/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  // A disposable driver stub captures SQL instead of opening a connection.
  return { db: drizzle({ client: { query } as never }), atomic: vi.fn(), isUniqueViolation: vi.fn() };
});

beforeEach(() => { query.mockClear(); });

test("both the journal page and its cursor use the same account, period and retention filters", async () => {
  const userId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
  const cursorId = "8b7e18a1-60d8-4fa3-a3f0-7b7a2f4b7f11";
  const from = "2026-12-01T00:00:00.000Z";
  const before = "2027-01-01T00:00:00.000Z";
  await listUserActivity({ userId, event: "login", from, before, afterId: cursorId, limit: 51 });
  expect(query).toHaveBeenCalledTimes(1);
  const [config, params] = query.mock.calls[0] as unknown as [{ text: string }, unknown[]];
  const sql = config.text;
  expect(sql.match(/"audit_log"\."actor_id" = /g)).toHaveLength(2);
  expect(sql.match(/"audit_log"\."created_at" >= /g)).toHaveLength(4);
  expect(sql.match(/"audit_log"\."created_at" < /g)).toHaveLength(2);
  expect(sql).toContain('("audit_log"."created_at", "audit_log"."id") < (select ');
  expect(sql).toContain('order by "audit_log"."created_at" desc, "audit_log"."id" desc');
  expect(params.filter(value => value === userId)).toHaveLength(2);
  expect(params.filter(value => value === cursorId)).toHaveLength(1);
  expect(params.filter(value => value === "auth.login")).toHaveLength(2);
  expect(params.filter(value => value === from)).toHaveLength(2);
  expect(params.filter(value => value === before)).toHaveLength(2);
  expect(params.at(-1)).toBe(51);
});
