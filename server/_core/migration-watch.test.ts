import { describe, expect, it, vi } from "vitest";
import { migrationWarning, warnOnMigrationLag } from "./migration-watch";

// La sonde est passée en paramètre : ces tests parlent du message de
// démarrage, pas de PostgreSQL (aucun pool ouvert, aucune DATABASE_URL).
type Health = { status: string; applied?: number; expected?: number; detail?: string };

const health = (h: Health) => vi.fn(async () => h);

describe("avertissement de démarrage sur les migrations", () => {
  it("ne dit rien quand la base est prête", async () => {
    expect(await migrationWarning(health({ status: "ok", applied: 62, expected: 62 }))).toBeNull();
  });

  it("ne dit rien quand aucune base n'est configurée (mode sans base assumé)", async () => {
    expect(await migrationWarning(health({ status: "unconfigured" }))).toBeNull();
  });

  it("donne le retard chiffré et la commande à lancer", async () => {
    const warning = await migrationWarning(
      health({
        status: "migrations_pending",
        applied: 52,
        expected: 62,
        detail: "10 migration(s) du dépôt non appliquée(s) : lancer `pnpm run db:migrate`.",
      }),
    );

    expect(warning?.status).toBe("migrations_pending");
    expect(warning?.message).toContain("52");
    expect(warning?.message).toContain("62");
    expect(warning?.message).toContain("drizzle-kit migrate");
    // Une seule ligne : lisible dans un journal Docker ou un terminal.
    expect(warning?.message).not.toContain("\n");
  });

  it("donne aussi la cause quand la base est injoignable", async () => {
    const warning = await migrationWarning(
      health({ status: "unreachable", detail: "Connection terminated due to connection timeout" }),
    );

    expect(warning?.status).toBe("unreachable");
    expect(warning?.message).toContain("Connection terminated");
    expect(warning?.message).toContain("/api/health");
  });

  it("écrit l'avertissement sur la console", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const result = await warnOnMigrationLag(health({ status: "migrations_pending", applied: 1, expected: 2 }));
      expect(result?.status).toBe("migrations_pending");
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain("migrations");
    } finally {
      warn.mockRestore();
    }
  });

  it("n'écrit rien et ne jette jamais si la sonde échoue", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const boom = vi.fn(async () => {
        throw new Error("sonde cassée");
      });
      await expect(warnOnMigrationLag(boom as never)).resolves.toBeNull();
      // Le serveur doit continuer à se lever : on prévient, on ne propage pas.
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });
});
