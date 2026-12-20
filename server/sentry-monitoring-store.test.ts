import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, expect, test, vi } from "vitest";
import { db } from "./_core/db";
import { readIntegration, saveIntegration } from "./services/integration-settings";
import { pauseSentryFor, saveSentryDsn, setSentryEnabled, takeSentryPermit } from "./sentry-monitoring-store";

vi.mock("./_core/db", () => ({ db: { execute: vi.fn(), update: vi.fn() } }));
vi.mock("./services/integration-settings", () => ({ readIntegration: vi.fn(), saveIntegration: vi.fn() }));
const actor = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const dsn = `https://${"a".repeat(32)}@o55.ingest.de.sentry.io/10`;
const dialect = new PgDialect();
const executeMock = vi.mocked(db.execute);
const sqlFixture = (rows: unknown[]) => ({ rows }) as Awaited<ReturnType<typeof db.execute>>;
const getQuery = () => dialect.sqlToQuery(executeMock.mock.lastCall![0] as Parameters<PgDialect["sqlToQuery"]>[0]);

beforeEach(() => { vi.clearAllMocks(); });

test("config replaces or clears the encrypted secret and always stores disabled plus a new opaque revision", async () => {
  await saveSentryDsn(actor, dsn);
  await saveSentryDsn(actor, null);
  const [first, second] = vi.mocked(saveIntegration).mock.calls;
  expect(first[0]).toMatchObject({ provider: "monitoring.sentry", updatedBy: actor, settings: { enabled: "false" }, secret: dsn });
  expect(second[0]).toMatchObject({ provider: "monitoring.sentry", updatedBy: actor, settings: { enabled: "false" }, clearSecret: true });
  expect(second[0].secret).toBeUndefined();
  expect(second[0].settings.revision).not.toBe(first[0].settings.revision);
});

test("permit SQL is atomic, checks current config/revision, serializes and excludes capped days or cooldowns", async () => {
  executeMock.mockResolvedValueOnce(sqlFixture([{ provider: "monitoring.sentry.budget" }])).mockResolvedValueOnce(sqlFixture([]));
  expect(await takeSentryPermit("synthetic-revision")).toBe(true);
  expect(await takeSentryPermit("synthetic-revision")).toBe(false);
  const query = getQuery();
  expect(query.sql).toMatch(/for share[\s\S]+at time zone 'UTC'[\s\S]+on conflict \(provider\) do update/);
  expect(query.sql).toContain("settings->>'enabled' = 'true'");
  expect(query.sql).toContain("secret_ciphertext is not null");
  expect(query.sql).toContain("settings->>'revision'");
  expect(query.sql).toContain("updated_at <= now()");
  expect(query.sql).toContain("settings->>'used')::integer <");
  expect(query.sql).toContain("settings->>'pauseUntil'");
  expect(query.params).toEqual(["monitoring.sentry", "synthetic-revision", "monitoring.sentry.budget", 300_000, 30]);
});

test("provider backoff only extends the shared pause and does not change counters or default timing", async () => {
  executeMock.mockResolvedValueOnce(sqlFixture([]));
  await pauseSentryFor(0);
  expect(executeMock).not.toHaveBeenCalled();
  await pauseSentryFor(120_000);
  const query = getQuery();
  expect(query.sql).toContain("jsonb_set(settings, '{pauseUntil}'");
  expect(query.sql).toContain("greatest");
  expect(query.sql).not.toContain("updated_at");
  expect(query.params).toEqual([120_000, "monitoring.sentry.budget"]);
});

test("arming an outdated or invalid DSN cannot silently authorize a new configuration", async () => {
  vi.mocked(readIntegration)
    .mockResolvedValueOnce({ provider: "monitoring.sentry", secret: "invalid", settings: { revision: "fixture" }, updatedAt: null })
    .mockResolvedValueOnce({ provider: "monitoring.sentry", secret: dsn, settings: { revision: "fixture" }, updatedAt: null });
  expect(await setSentryEnabled(actor, true)).toBe(false);
  expect(executeMock).not.toHaveBeenCalled();
  executeMock.mockResolvedValueOnce(sqlFixture([]));
  expect(await setSentryEnabled(actor, true)).toBe(false);
  expect(getQuery().params).toEqual([actor, "monitoring.sentry", "fixture"]);
});
