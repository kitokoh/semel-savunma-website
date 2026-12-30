import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Socket } from "node:net";
import { startFakePostgres, fakePostgresPath } from "../../scripts/fake-postgres-wire.mjs";

/**
 * `bulletinDeliveryState` (#185) : le consentement relu juste avant chaque
 * remise, et lors d'une reprise.
 *
 * La requête est exécutée pour de vrai par drizzle + node-postgres contre un
 * serveur PostgreSQL jetable en mémoire (scripts/fake-postgres-wire.mjs), qui
 * écoute sur un tube local et ne lit ni n'écrit aucun fichier. Aucune base
 * réelle, aucun réseau, aucun envoi : les seules données sont fictives.
 */

/** Jeu de données fictif : un run en cours, deux contacts consentants. */
const runId = "11111111-1111-4111-8111-111111111111";
const alice = "alice@example.test";
const bob = "bob@example.test";

/** L'état que le serveur simulé renvoie pour la jointure du run. */
const state = { status: "sending", eligible: "1" as string | null };

/** Réglages du serveur simulé, lus par le mock de `../_core/db`. */
const fake = vi.hoisted(() => ({
  path: "",
  statements: [] as string[],
  /** Paramètres liés de chaque requête reçue, dans l'ordre. */
  bound: [] as string[][],
  server: null as null | { close: () => Promise<void> },
  pool: null as null | { end: () => Promise<void> },
}));

vi.mock("../_core/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const net = await import("node:net");
  const pg = (await import("pg")).default;
  // `pg.Pool` dials TCP; a named pipe is not a host, so the socket is opened on
  // the pipe while the pool keeps its ordinary options.
  class PipeClient extends pg.Client {
    constructor(config: Record<string, unknown>) {
      const stream = new net.Socket();
      const realConnect = net.Socket.prototype.connect;
      (stream as unknown as { connect: () => Socket }).connect = function () {
        return realConnect.call(this, fake.path);
      };
      super({ ...config, stream: stream as never });
    }
  }
  const pool = new pg.Pool({
    host: "localhost", port: 5432, user: "postgres", database: "semel_docs_test",
    connectionTimeoutMillis: 5_000, Client: PipeClient as never,
  });
  fake.pool = pool;
  return { db: drizzle(pool) };
});

import { bulletinDeliveryState } from "../stock-bulletin-storage";

beforeEach(async () => {
  state.status = "sending";
  state.eligible = "1";
  fake.statements.length = 0;
  fake.bound.length = 0;
  fake.path = fakePostgresPath();
  fake.server = await startFakePostgres({
    path: fake.path,
    handle(sql: string, params: unknown[]) {
      // La requête de `bulletinDeliveryState` joint le run au consentement
      // éligible ; on ne répond qu'à cette forme-là. Le run est le 3e paramètre
      // lié (après l'adresse et `excluded`), ce qui permet de distinguer un
      // run inconnu.
      if (!/stock_bulletin_runs/.test(sql) || !/left join "stock_bulletin_opt_ins"/i.test(sql)) {
        throw new Error(`unexpected statement: ${sql}`);
      }
      fake.statements.push(sql);
      fake.bound.push(params.map(String));
      const id = String(params[2] ?? "");
      if (id !== runId) return [{ rows: [], columns: ["status", "eligible"], tag: "SELECT 0" }];
      return [{ rows: [{ status: state.status, eligible: state.eligible }], columns: ["status", "eligible"], tag: "SELECT 1" }];
    },
  });
});

afterEach(async () => {
  await fake.server?.close();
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
  expect(params[3]).toBe("1");
});
