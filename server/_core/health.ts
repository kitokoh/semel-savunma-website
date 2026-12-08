// Sonde de santé de la base, utilisée par GET /api/health.
//
// Le point qui compte : distinguer quatre situations qu'un simple `{ ok: true }`
// rendait indiscernables — base absente (aucune DATABASE_URL), base injoignable
// (conteneur arrêté, réseau, mot de passe faux), base joignable mais schéma non
// migré (tables manquantes) et base prête. Sans cette distinction, un site qui
// répond 200 sur ses pages publiques passait pour entièrement fonctionnel alors
// que le catalogue, les comptes et les devis étaient morts.
import { readdirSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { env } from "./env";

export type DatabaseStatus = "ok" | "unconfigured" | "unreachable" | "migrations_pending";

export type DatabaseHealth = {
  status: DatabaseStatus;
  /** Nombre de migrations appliquées, quand la base est joignable. */
  applied?: number;
  /** Nombre de fichiers de migration du dépôt (absent hors dépôt). */
  expected?: number;
  /** Message court, sans chaîne de connexion ni identifiants. */
  detail?: string;
};

const MIGRATIONS_DIR = path.resolve(process.cwd(), "drizzle", "migrations");

/** Nombre de fichiers `.sql` du dépôt ; `null` si le dossier n'est pas là (prod). */
function expectedMigrations(): number | null {
  try {
    return readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).length;
  } catch {
    return null;
  }
}

/** Une requête SQL qui confirme que le schéma applicatif est en place. */
const TABLES_DEPLOYED = sql`
  select to_regclass('public.products') is not null
     and to_regclass('public.site_pages') is not null
     and to_regclass('public.content_entries') is not null
     and to_regclass('public.users') is not null
  as ready
`;

/** Message court, sans chaîne de connexion ni pile. */
function errorMessage(err: unknown): string {
  if (!(err instanceof Error)) return "erreur inconnue";
  const cause = (err as { cause?: unknown }).cause;
  const causeMessage =
    cause instanceof Error ? cause.message : typeof cause === "string" ? cause : "";
  return [err.message, causeMessage]
    .filter(Boolean)
    .join(" — ")
    .replace(/\s+/g, " ")
    .slice(0, 300)
    .trim();
}

/** `db.execute` renvoie { rows } sur les deux pilotes (pg et neon-http). */
function rowsOf(result: unknown): Record<string, unknown>[] {
  const rows = (result as { rows?: unknown }).rows;
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
}

export async function databaseHealth(): Promise<DatabaseHealth> {
  if (!env.databaseConfigured) {
    return { status: "unconfigured" };
  }

  const expected = expectedMigrations() ?? undefined;

  try {
    const [tables] = rowsOf(await db.execute(TABLES_DEPLOYED));
    if (!tables?.ready) {
      return {
        status: "migrations_pending",
        expected,
        detail: "Tables applicatives absentes : lancer `bun run db:migrate`.",
      };
    }

    const [counted] = rowsOf(
      await db.execute(sql`select count(*)::int as n from drizzle.__drizzle_migrations`),
    );
    const applied = Number(counted?.n ?? 0);

    if (expected !== undefined && applied < expected) {
      return {
        status: "migrations_pending",
        applied,
        expected,
        detail: `${expected - applied} migration(s) du dépôt non appliquée(s) : lancer \`bun run db:migrate\`.`,
      };
    }

    return { status: "ok", applied, ...(expected === undefined ? {} : { expected }) };
  } catch (err) {
    // Drizzle enveloppe l'erreur du pilote : son message est la requête, la
    // cause réseau est dans `.cause`. Les deux ensemble, sur une ligne, sont ce
    // qui distingue « mot de passe faux » de « conteneur arrêté ».
    return { status: "unreachable", expected, detail: errorMessage(err) };
  }
}
