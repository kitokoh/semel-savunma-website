import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// `db` est remplacé : ces tests parlent du diagnostic, pas de PostgreSQL. Le
// pilote réel ouvrirait un pool vers DATABASE_URL au chargement du module.
const execute = vi.hoisted(() => vi.fn());
vi.mock("./db", () => ({ db: { execute } }));

const savedDatabaseUrl = process.env.DATABASE_URL;

/** `env.ts` lit process.env au chargement : un module neuf par scénario. */
async function loadHealth() {
  vi.resetModules();
  const { databaseHealth } = await import("./health");
  return databaseHealth();
}

beforeEach(() => {
  execute.mockReset();
  process.env.DATABASE_URL = "postgresql://u:p@127.0.0.1:5432/db";
});

afterEach(() => {
  if (savedDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = savedDatabaseUrl;
});

describe("databaseHealth", () => {
  it("signale une base absente sans tenter de connexion", async () => {
    delete process.env.DATABASE_URL;

    const health = await loadHealth();

    expect(health.status).toBe("unconfigured");
    expect(execute).not.toHaveBeenCalled();
  });

  it("signale une base injoignable en gardant la cause du pilote", async () => {
    execute.mockRejectedValue(
      new Error("Failed query: select 1", {
        cause: new Error('password authentication failed for user "local"'),
      }),
    );

    const health = await loadHealth();

    expect(health.status).toBe("unreachable");
    expect(health.detail).toContain("password authentication failed");
    // Le message reste une ligne : pas de pile, pas de requête entière.
    expect(health.detail).not.toContain("\n");
  });

  it("signale un schéma absent même quand la base répond", async () => {
    execute.mockResolvedValue({ rows: [{ ready: false }] });

    const health = await loadHealth();

    expect(health.status).toBe("migrations_pending");
    expect(health.detail).toContain("db:migrate");
    // Une seule requête : compter les migrations sur un schéma absent échouerait.
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("signale les migrations du dépôt non appliquées", async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ ready: true }] })
      .mockResolvedValueOnce({ rows: [{ n: 3 }] });

    const health = await loadHealth();

    expect(health.status).toBe("migrations_pending");
    expect(health.applied).toBe(3);
    expect(health.expected).toBeGreaterThan(3);
    expect(health.detail).toContain("db:migrate");
  });

  it("répond ok quand la base est migrée", async () => {
    execute
      .mockResolvedValueOnce({ rows: [{ ready: true }] })
      .mockResolvedValueOnce({ rows: [{ n: 999 }] });

    const health = await loadHealth();

    expect(health.status).toBe("ok");
    expect(health.applied).toBe(999);
  });
});
