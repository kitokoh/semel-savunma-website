import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { checkMigrationOrder } from "./migration-order.mjs";

// Preserve even an operator's deliberately unspaced comma. Only records
// inserted by the catalogue import in THIS upgrade can be reformatted.
// Running the punctuation migration separately protects every existing row.
const snapshot = `
  LOCK TABLE public.products IN SHARE ROW EXCLUSIVE MODE;
  CREATE TEMP TABLE IF NOT EXISTS semel_existing_products
    ON COMMIT DROP AS SELECT id FROM public.products;
  CREATE UNIQUE INDEX IF NOT EXISTS semel_existing_products_id
    ON pg_temp.semel_existing_products (id);
`;
const protect = `
  CREATE FUNCTION pg_temp.semel_keep_operator_text() RETURNS trigger
  LANGUAGE plpgsql AS $guard$
  BEGIN
    IF EXISTS (SELECT 1 FROM pg_temp.semel_existing_products WHERE id = OLD.id) THEN
      RETURN NULL;
    END IF;
    RETURN NEW;
  END;
  $guard$;
  CREATE TRIGGER semel_keep_operator_text
    BEFORE UPDATE ON public.products FOR EACH ROW
    EXECUTE FUNCTION pg_temp.semel_keep_operator_text();
`;
const release = `
  DROP TRIGGER semel_keep_operator_text ON public.products;
  DROP FUNCTION pg_temp.semel_keep_operator_text();
`;

// A shared NSN is not proof of a duplicate. Keep the IDs of active AND inactive
// products across each pending upgrade. A missing ID aborts Drizzle's transaction,
// including cascading changes and the receipt. A retry starts with a fresh baseline.
const rememberProducts = `
  LOCK TABLE public.products IN SHARE ROW EXCLUSIVE MODE;
  CREATE TEMP TABLE semel_product_ids_before_upgrade ON COMMIT DROP
    AS SELECT id FROM public.products;
`;
const requireProducts = `
  DO $guard$
  BEGIN
    IF EXISTS (
      SELECT 1 FROM pg_temp.semel_product_ids_before_upgrade original
      WHERE NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = original.id)
    ) THEN
      RAISE EXCEPTION 'Catalogue migration would remove an existing product'
        USING ERRCODE = 'P7501';
    END IF;
  END
  $guard$;
  DROP TABLE pg_temp.semel_product_ids_before_upgrade;
`;

export async function migrateSafely(db, { migrationsFolder }) {
  const { entries } = JSON.parse(readFileSync(join(migrationsFolder, "meta", "_journal.json"), "utf8"));
  const errors = checkMigrationOrder(entries);
  if (errors.length) throw new Error(errors.join("\n"));
  const files = readMigrationFiles({ migrationsFolder });
  const position = entries.findIndex(entry => entry.tag === "0062_virgule_libelles");
  if (position >= 0) {
    const start = position - 2;
    if (entries[start]?.tag !== "0061_catalogue_kkairis" ||
        entries[start + 1]?.tag !== "0062_quote_mail_queue") {
      throw new Error("Unexpected catalogue migration sequence");
    }
    files[start].sql.unshift(snapshot);
    files[position].sql.unshift(snapshot, protect);
    files[position].sql.push(release);
  }
  const baseline = entries.findIndex(entry => entry.tag === "0066_name_en_libelles_anglais_2");
  if (baseline >= 0) {
    for (const file of files.slice(baseline + 1)) {
      file.sql.unshift(rememberProducts);
      file.sql.push(requireProducts);
    }
  }
  // Same PostgreSQL dialect as drizzle-orm/node-postgres/migrator. Its single
  // transaction covers guards, original statements and original file receipts.
  // A failed guard rolls everything back, including the import and trigger.
  await db.dialect.migrate(files, db.session, { migrationsFolder });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await import("dotenv/config");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    await migrateSafely(drizzle(pool), { migrationsFolder: resolve("drizzle/migrations") });
    console.log("Database migrations completed.");
  } catch (error) {
    // A Drizzle error may otherwise print the complete SQL statement.
    console.error("Migration aborted.", error.cause?.code ?? error.name);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
