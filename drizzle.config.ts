import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// A raw Kit invocation would bypass the operator-text guard in db:migrate.
if (process.argv.slice(2).includes("migrate")) {
  throw new Error("Utiliser pnpm run db:migrate pour protéger les fiches déjà modifiées.");
}

// Postgres dialect is FIXED by the template (DESIGN §5.1). Runtime queries pick
// their driver via DB_DRIVER (node-postgres TCP or Neon HTTP, see _core/db.ts),
// but db:migrate ALWAYS connects over TCP with DATABASE_URL — on Neon
// prefer the direct (non-pooler) connection string. Ordered migration files
// under drizzle/migrations are the source of truth for prod promotion
// (DESIGN §5.5.1) — never diff a live DB.
export default defineConfig({
  dialect: "postgresql",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
});
