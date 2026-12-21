// Run only against a disposable PostgreSQL 17 container. No application URL,
// .env loader, bind mounts, external database, seeder or production credentials.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { checkMigrationOrder } from "./migration-order.mjs";

const files = new URL("../drizzle/migrations/", import.meta.url);
const journal = JSON.parse(readFileSync(new URL("meta/_journal.json", files), "utf8"));
assert.deepEqual(checkMigrationOrder(journal.entries), []);
const prefix = journal.entries.findIndex(row => row.tag === "0057_catalogue_rameaux_ukrainien");
assert.equal(prefix, 58, "The tested pre-upgrade baseline has changed");
const name = "semel-upgrade-" + randomBytes(10).toString("hex");
const password = randomBytes(24).toString("hex");
const docker = (...args) => execFileSync("docker", args, {
  env: { ...process.env, POSTGRES_PASSWORD: password },
  encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120_000,
}).trim();

async function verify(pool, folder) {
  const db = drizzle(pool);
  const query = async (sql, values) => (await pool.query(sql, values)).rows;
  const journalFile = join(folder, "meta", "_journal.json");
  const upgrade = async (count) => {
    writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, count) }));
    await migrate(db, { migrationsFolder: folder });
    const records = await query("SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id");
    const expected = readMigrationFiles({ migrationsFolder: folder });
    assert.equal(records.length, count);
    assert.deepEqual(records.map(row => [row.hash, Number(row.created_at)]),
      expected.map(row => [row.hash, row.folderMillis]), "Unexpected migration history");
  };

  await upgrade(prefix);
  // Exercise real rows touched by the following translation migrations.
  const categories = await query(
    "UPDATE product_categories SET name_fr = $1, name_uk = $2 WHERE slug = 'diger-urunler' RETURNING id",
    ["Libellé personnalisé", "Власна назва"],
  );
  assert.equal(categories.length, 1);
  await query("INSERT INTO site_settings(key, value) VALUES ('qa.keep', 'Edited locally')");
  const products = await query(
    "UPDATE products SET name_fr = 'Édition manuelle' WHERE id = (SELECT id FROM products ORDER BY id LIMIT 1) RETURNING id",
  );
  assert.equal(products.length, 1);
  await query(`
    INSERT INTO products(code, barcode, category, platform, name_fr, name_tr, name_ar, category_slugs)
    VALUES ('QA-NEW', 'QA-BARCODE', 'qa', 'QA', 'Essai', 'Deneme', 'تجربة', ARRAY['diger-urunler'])
  `);
  async function snapshot() {
    return query(`
      SELECT
        (SELECT name_fr FROM products WHERE id=$1) AS edited,
        (SELECT name_fr FROM product_categories WHERE id=$2) AS fr,
        (SELECT name_uk FROM product_categories WHERE id=$2) AS uk,
        (SELECT value FROM site_settings WHERE key='qa.keep') AS setting,
        (SELECT json_build_array(id, code, barcode, name_fr, name_tr, name_ar, category_slugs)
           FROM products WHERE code='QA-NEW') AS created
    `, [products[0].id, categories[0].id]);
  }
  const expected = await snapshot();
  assert.ok(expected[0].created && expected[0].edited && expected[0].setting);
  for (const count of new Set([62, journal.entries.length])) {
    await upgrade(count);
    assert.deepEqual(await snapshot(), expected, "The upgrade changed operator-managed data");
  }
  await upgrade(journal.entries.length);
  assert.deepEqual(await snapshot(), expected, "The second upgrade changed operator-managed data");
  console.log("PostgreSQL 17 upgrade OK:", prefix, "to", journal.entries.length,
    "entries, hashes, dates, operator edits, new product and repeat run verified.");
}

const id = docker("run", "--rm", "--detach", "--name", name,
  "--tmpfs", "/var/lib/postgresql/data:rw,size=384m", "--publish", "127.0.0.1::5432",
  "--env", "POSTGRES_PASSWORD", "--env", "POSTGRES_DB=semel_qa", "postgres:17-alpine");
assert.match(id, /^[a-f0-9]{64}$/);
const temporaryFiles = [];
let pool, folder;
try {
  const address = docker("port", id, "5432/tcp");
  assert.match(address, /^127\.0\.0\.1:\d+$/);
  pool = new pg.Pool({
    host: "127.0.0.1", port: Number(address.split(":")[1]), ssl: false,
    database: "semel_qa", user: "postgres", password, max: 1, connectionTimeoutMillis: 2500,
  });
  for (let attempt = 1; ; attempt++) {
    try {
      docker("exec", id, "pg_isready", "--host=127.0.0.1", "--username=postgres", "--dbname=semel_qa");
      break;
    } catch {
      if (attempt >= 60) throw new Error("PostgreSQL 17 did not start within the expected time.");
      await delay(500);
    }
  }
  folder = mkdtempSync(join(tmpdir(), "semel-upgrade-"));
  mkdirSync(join(folder, "meta"));
  temporaryFiles.push(join(folder, "meta", "_journal.json"));
  for (const { tag } of journal.entries) {
    const dest = join(folder, tag + ".sql");
    // Git stores these SQL files as LF. Windows checkouts may use CRLF.
    writeFileSync(dest, readFileSync(new URL(tag + ".sql", files), "utf8").replaceAll("\r\n", "\n"), { flag: "wx" });
    temporaryFiles.push(dest);
  }
  await verify(pool, folder);
  execFileSync(process.execPath, ["--import", "tsx", "scripts/test-quote-queue.mjs"], {
    stdio:"inherit", timeout:60000,
    env:{ ...process.env, NODE_ENV:"test", DB_DRIVER:"tcp", VDS_MAIL_ENABLED:"false",
      DATABASE_URL:`postgres://postgres:${password}@${address}/semel_qa` },
  });
} finally {
  try {
    await pool?.end();
  } finally {
    docker("stop", "--time", "3", id);
    for (const file of temporaryFiles) {
      try { unlinkSync(file); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
    if (folder) {
      rmdirSync(join(folder, "meta"));
      rmdirSync(folder);
    }
  }
}
