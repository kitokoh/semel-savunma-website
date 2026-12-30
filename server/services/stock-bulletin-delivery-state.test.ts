import { beforeEach, expect, test, vi } from "vitest";
import { bulletinDeliveryState } from "../stock-bulletin-storage";

// Run Drizzle's query builder, then simulate only the pg driver response.
// The consent join itself is exercised against PostgreSQL in stock-bulletin-storage.test.ts.
const fake = vi.hoisted(() => ({
  query: vi.fn(),
  statements: [] as string[],
  bound: [] as unknown[][],
}));

vi.mock("../_core/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { Pool } = (await import("pg")).default;
  const pool = new Pool();
  pool.query = fake.query;
  return { db: drizzle(pool) };
});

const runId = "11111111-1111-4111-8111-111111111111";
const alice = "alice@example.test";
const bob = "bob@example.test";
const state = { status: "sending", eligible: "1" as string | null };

beforeEach(() => {
  state.status = "sending";
  state.eligible = "1";
  fake.statements.length = 0;
  fake.bound.length = 0;
  fake.query.mockReset().mockImplementation(async ({ text }: { text: string }, params: unknown[]) => {
    fake.statements.push(text);
    fake.bound.push(params);
    return { rows: params[2] === runId ? [[state.status, state.eligible]] : [] };
  });
});

test("un contact consenti et non désabonné est autorisé", async () => {
  expect(await bulletinDeliveryState(runId, alice)).toBe("allowed");
});

test("un contact désabonné est retiré, sans arrêter le lot", async () => {
  state.eligible = null;

  expect(await bulletinDeliveryState(runId, alice)).toBe("withdrawn");
  expect(await bulletinDeliveryState(runId, bob)).toBe("withdrawn");
});

test("un run annulé n'envoie plus rien, même à un contact consentant", async () => {
  state.status = "cancelled";

  expect(await bulletinDeliveryState(runId, alice)).toBe("stopped");
});

test("un run inconnu est traité comme arrêté, pas comme autorisé", async () => {
  expect(await bulletinDeliveryState("22222222-2222-4222-8222-222222222222", alice)).toBe("stopped");
});

test("la requête joint le consentement sur l'adresse, non exclue et non désabonnée", async () => {
  await bulletinDeliveryState(runId, alice);

  const sql = fake.statements.at(-1) ?? "";
  expect(sql).toContain('from "stock_bulletin_runs"');
  expect(sql).toContain('left join "stock_bulletin_opt_ins"');
  expect(sql).toContain('"stock_bulletin_opt_ins"."email" = $1');
  expect(sql).toContain('"stock_bulletin_opt_ins"."excluded" = $2');
  expect(sql).toContain('"stock_bulletin_opt_ins"."unsubscribed_at" is null');
  expect(sql).toContain('"stock_bulletin_runs"."id" = $3');
});

test("l'adresse est normalisée avant la jointure", async () => {
  await bulletinDeliveryState(runId, "  ALICE@Example.TEST  ");

  // Le premier paramètre lié est l'adresse comparée : elle part en minuscules
  // et sans espaces, comme la colonne `lower(email)` de l'index unique.
  const params = fake.bound.at(-1)!;
  expect(params[0]).toBe(alice);
  expect(params[0]).not.toBe("  ALICE@Example.TEST  ");
  // Le run et la limite suivent : la requête reste bornée à un seul run.
  expect(params[2]).toBe(runId);
  expect(params[1]).toBe(false);
  expect(params[3]).toBe(1);
});

test("une erreur de lecture du consentement ne vaut jamais autorisation", async () => {
  fake.query.mockRejectedValueOnce(new Error("read failed"));
  await expect(bulletinDeliveryState(runId, alice)).rejects.toThrow();
});
