// Sonde de santé de la base, utilisée par GET /api/health.
//
// Quatre états qu'un simple `{ ok: true }` rendait indiscernables : base
// absente (aucune DATABASE_URL), base injoignable (conteneur arrêté, réseau,
// identifiants), base joignable mais schéma non migré, et base prête. Sans
// eux, un site qui répond 200 sur ses pages publiques passait pour
// entièrement fonctionnel alors que catalogue, comptes et devis étaient morts.
import { readdirSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { env } from "./env";

export type DatabaseStatus = "ok" | "unconfigured" | "unreachable" | "migrations_pending";

export type DatabaseHealth = {
  status: DatabaseStatus;
  /** Migrations appliquées, quand la base est joignable. */
  applied?: number;
  /** Fichiers de migration du dépôt (absent hors dépôt, ex. production). */
  expected?: number;
  /** Message court, sans chaîne de connexion ni identifiants. */
  detail?: string;
};

const MIGRATIONS_DIR = path.resolve(process.cwd(), "drizzle", "migrations");

/** Nombre de fichiers `.sql` du dépôt ; `undefined` si le dossier est absent. */
function expectedMigrations(): number | undefined {
  try {
    return readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).length;
  } catch {
    return undefined;
  }
}

/** Les quatre tables sans lesquelles l'application n'a rien à servir. */
const SCHEMA_READY = sql`
  select to_regclass('public.products') is not null
     and to_regclass('public.site_pages') is not null
     and to_regclass('public.content_entries') is not null
     and to_regclass('public.users') is not null
  as ready
`;

/** `db.execute` renvoie { rows } sur les deux pilotes (pg et neon-http). */
function rowsOf(result: unknown): Record<string, unknown>[] {
  const rows = (result as { rows?: unknown }).rows;
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
}

/** Une ligne, sans pile ni chaîne de connexion : la cause réseau est la plus utile. */
function errorMessage(err: unknown): string {
  if (!(err instanceof Error)) return "erreur inconnue";
  const cause = (err as { cause?: unknown }).cause;
  const causeMessage = cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "";
  return [err.message, causeMessage].filter(Boolean).join(" — ").replace(/\s+/g, " ").slice(0, 300);
}

function pending(
  expected: number | undefined,
  detail: string,
  applied?: number,
): DatabaseHealth {
  return {
    status: "migrations_pending",
    expected,
    applied,
    detail: `${detail} : lancer \`pnpm run db:migrate\`.`,
  };
}

export async function databaseHealth(): Promise<DatabaseHealth> {
  if (!env.databaseConfigured) return { status: "unconfigured" };

  const expected = expectedMigrations();
  try {
    const [schema] = rowsOf(await db.execute(SCHEMA_READY));
    if (!schema?.ready) return pending(expected, "Tables applicatives absentes");

    const [counted] = rowsOf(
      await db.execute(sql`select count(*)::int as n from drizzle.__drizzle_migrations`),
    );
    const applied = Number(counted?.n ?? 0);

    if (expected !== undefined && applied < expected) {
      return pending(expected, `${expected - applied} migration(s) du dépôt non appliquée(s)`, applied);
    }
    return { status: "ok", applied, expected };
  } catch (err) {
    return { status: "unreachable", expected, detail: errorMessage(err) };
  }
}
