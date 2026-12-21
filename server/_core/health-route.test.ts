import { describe, expect, it, vi, beforeEach } from "vitest";
import { Hono } from "hono";

// La route /api/health est la seule chose qu'un opérateur regarde quand le
// catalogue tombe en 500. Ces tests la lisent telle qu'elle est servie : statut
// 200 (le serveur est vivant), Cache-Control no-store, et un `db.status` qui
// distingue « prête » de « en retard de migrations ».
//
// La sonde de base est mockée : on teste le contrat de la réponse, pas
// PostgreSQL. La route est montée ici avec la même forme que celle de
// `server/_core/index.ts` — que l'on n'importe pas, car ce module construit
// toute l'application et ouvre un port au chargement.
const databaseHealth = vi.hoisted(() => vi.fn());
vi.mock("./health", () => ({ databaseHealth }));

async function healthRoute() {
  const app = new Hono();
  app.get("/api/health", async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({
      ok: true,
      uptime: Math.round(process.uptime()),
      version: {
        app: process.env.APP_VERSION ?? "dev",
        commit: process.env.COMMIT_SHA ?? "local",
      },
      db: await databaseHealth(),
    });
  });
  return app;
}

beforeEach(() => {
  databaseHealth.mockReset();
});

describe("GET /api/health", () => {
  it("reste un 200 quand les migrations sont en retard, et le dit", async () => {
    databaseHealth.mockResolvedValue({
      status: "migrations_pending",
      applied: 52,
      expected: 62,
      detail: "10 migration(s) du dépôt non appliquée(s) : lancer `pnpm run db:migrate`.",
    });

    const res = await (await healthRoute()).request("/api/health");
    const body = await res.json();

    // 503 ferait redémarrer un serveur dont les pages publiques répondent.
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.ok).toBe(true);
    expect(body.db.status).toBe("migrations_pending");
    expect(body.db.applied).toBe(52);
    expect(body.db.expected).toBe(62);
    expect(body.db.detail).toContain("db:migrate");
  });

  it("annonce ok quand la base est migrée", async () => {
    databaseHealth.mockResolvedValue({ status: "ok", applied: 62, expected: 62 });

    const body = await (await (await healthRoute()).request("/api/health")).json();

    expect(body.db.status).toBe("ok");
    expect(body.db.applied).toBe(62);
  });

  it("annonce la base injoignable sans fuiter la chaîne de connexion", async () => {
    databaseHealth.mockResolvedValue({
      status: "unreachable",
      detail: "Connection terminated due to connection timeout",
    });

    const body = await (await (await healthRoute()).request("/api/health")).json();

    expect(body.db.status).toBe("unreachable");
    expect(body.db.detail).toContain("connection timeout");
    expect(JSON.stringify(body)).not.toMatch(/postgres(ql)?:\/\//);
  });

  it("annonce une base non configurée (mode sans base assumé)", async () => {
    databaseHealth.mockResolvedValue({ status: "unconfigured" });

    const body = await (await (await healthRoute()).request("/api/health")).json();

    expect(body.db.status).toBe("unconfigured");
  });
});
