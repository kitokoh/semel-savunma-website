// Run only against a disposable PostgreSQL 17 container. No application URL,
// .env loader, bind mounts, external database, seeder or production credentials.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { migrateSafely } from "./migrate-catalogue-safely.mjs";
import { classerFamilles } from "./classer-familles-kkairis.mjs";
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

// Exercise real SQL writes only in the disposable databases below. An
// operator's phone can lose the reply and retry after a server upgrade.
async function prepareInventory(query) {
  const [{id: productId}] = await query("SELECT id FROM products WHERE code='QA-NEW'");
  const [{id: actorId}] = await query("INSERT INTO users(email) VALUES ('qa-stock@example.invalid') RETURNING id");
  const locations = await query("INSERT INTO inventory_locations(code,name) VALUES ('A','Rack A'),('B','Rack B') RETURNING code,id");
  const { A, B } = Object.fromEntries(locations.map(row => [row.code,row.id]));
  async function record(payload) {
    const [row] = await query("SELECT apply_inventory_operation($1::jsonb, $2::uuid) AS result",
      [{operationId:randomUUID(), productId, ...payload}, actorId]);
    return row.result;
  }
  const receipt = {action:"receipt", quantity:10, operationId:randomUUID()};
  const accepted = await record(receipt);
  assert.equal(accepted.duplicate, false);
  assert.match(accepted.movementId, /^[0-9a-f-]{36}$/);
  return async () => {
    assert.deepEqual(await record(receipt), {duplicate:true, movementId:accepted.movementId});
    const serials = {quantity:2, serialCodes:["QA-S1","QA-S2"], lotCode:"QA-LOT"};
    assert.equal((await record({...serials,action:"production",toLocationId:A})).duplicate,false);
    assert.equal((await record({...serials,action:"transfer",fromLocationId:A,toLocationId:B})).duplicate,false);
    assert.equal((await record({...serials,action:"issue",quantity:1,serialCodes:["QA-S1"],fromLocationId:B})).duplicate,false);
    const issue = {action:"issue", quantity:5, operationId:randomUUID()};
    const issued = await record(issue);
    assert.equal(issued.duplicate,false);
    assert.deepEqual(await record(issue),{duplicate:true,movementId:issued.movementId});
    assert.equal((await record({action:"issue",quantity:6})).error,"STOCK_INSUFFICIENT");
    const balances = await query("SELECT quantity,lot_code,serial_code,location_id FROM inventory_balances WHERE product_id=$1 ORDER BY quantity", [productId]);
    assert.deepEqual(balances, [
      {quantity:1,lot_code:"QA-LOT",serial_code:"QA-S2",location_id:B},
      {quantity:5,lot_code:null,serial_code:null,location_id:null},
    ]);
    const [{count}] = await query("SELECT count(*)::int AS count FROM inventory_movements WHERE product_id=$1 AND actor_id=$2", [productId,actorId]);
    assert.equal(count,5, "Duplicate or rejected movement changed the audit log");
    console.log("Stock replay OK: offline receipt and issue, lot, serials, location, rollback and movement log.");
  };
}

async function verify(pool, folder, legacy = false) {
  const db = drizzle(pool);
  const query = async (sql, values) => (await pool.query(sql, values)).rows;
  const journalFile = join(folder, "meta", "_journal.json");
  const originals = new Map();
  if (legacy) {
    // Reproduce the original files in the temporary fixture only. Drizzle
    // itself must write the old receipts, never insert simulated DB rows.
    for (const position of [1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,28,59,60]) {
      const path = join(folder, journal.entries[position - 1].tag + ".sql");
      const sql = readFileSync(path, "utf8");
      originals.set(path, sql);
      writeFileSync(path, position < 59 ? sql.replaceAll("\n", "\r\n")
        : sql.replace(/^-- DATA-SAFETY-REVIEWED: [^\n]*\n/, ""));
    }
  }
  let reviewed = [];
  const upgrade = async (count) => {
    writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, count) }));
    const apply = count < 62 ? migrate : migrateSafely;
    await apply(db, { migrationsFolder: folder });
    const records = await query("SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id");
    const expected = readMigrationFiles({ migrationsFolder: folder });
    if (count === 62) {
      reviewed = expected;
      // The new release brings canonical SQL files. Already executed
      // migrations must keep the receipts of the original release.
      for (const [path, sql] of originals) writeFileSync(path, sql);
    }
    assert.equal(records.length, count);
    assert.deepEqual(records.map(row => [row.hash, Number(row.created_at)]),
      [...reviewed, ...expected.slice(reviewed.length)].map(row => [row.hash, row.folderMillis]),
      "Unexpected migration history");
    if (count >= 62) {
      execFileSync(process.platform === "win32" ? "python" : "python3",
        ["-I", resolve("scripts/verify-production-ledger.py"), count === 62 ? "before" : "after"], {
          cwd: resolve(folder, "../.."),
          input: records.map(row => row.created_at + "|" + row.hash).join("\n") + "\n",
          // Windows can take longer to start Python and open the SQL files
          // during parallel local builds. Keep the runner's existing limit.
          timeout: process.platform === "win32" ? 90_000 : 10_000,
        });
    }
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
    "UPDATE products SET name_fr = 'Édition,manuelle', name_en='Keep,manual', name_ru='R,U', name_ar='أ,ب', spec_fr='A,B' WHERE id = (SELECT id FROM products ORDER BY id LIMIT 1) RETURNING id",
  );
  assert.equal(products.length, 1);
  await query(`
    INSERT INTO products(code, barcode, category, platform, name_fr, name_tr, name_ar, category_slugs)
    VALUES ('QA-NEW', 'QA-BARCODE', 'qa', 'QA', 'Essai,manuel', 'Deneme', 'أ,ب', ARRAY['diger-urunler'])
  `);
  const checkInventory = await prepareInventory(query);
  // A common NSN alone never authorizes merging or hiding distinct parts.
  await query(`
    INSERT INTO products(code, nsn, active, category, platform, name_tr, name_fr, name_ar, sort_order)
    SELECT 'QA-NSN-' || i, 'QA-Shared-NSN', i <> 3, 'qa', 'qa', 'QA ' || i, 'QA ' || i, 'QA ' || i, i
    FROM generate_series(1,3) i
  `);
  async function snapshot() {
    return query(`
      SELECT
        (SELECT json_build_array(name_fr, name_en, name_ru, name_ar, spec_fr) FROM products WHERE id=$1) AS edited,
        (SELECT name_fr FROM product_categories WHERE id=$2) AS fr,
        (SELECT name_uk FROM product_categories WHERE id=$2) AS uk,
        (SELECT value FROM site_settings WHERE key='qa.keep') AS setting,
        (SELECT json_agg(json_build_array(id,code,active,nsn) ORDER BY code)
           FROM products WHERE code LIKE 'QA-NSN-%') AS shared_nsn,
        (SELECT json_build_array(id, code, barcode, name_fr, name_tr, name_ar, name_en, category_slugs)
           FROM products WHERE code='QA-NEW') AS created
    `, [products[0].id, categories[0].id]);
  }
  const expected = await snapshot();
  assert.ok(expected[0].created && expected[0].edited && expected[0].setting);
  const beforeFormat = journal.entries.findIndex(row => row.tag === "0062_virgule_libelles");
  assert.equal(beforeFormat, 64);
  for (const count of new Set([62, ...(legacy ? [beforeFormat, 66] : []), journal.entries.length])) {
    await upgrade(count);
    assert.deepEqual(await snapshot(), expected, "The upgrade changed operator-managed data");
    if (!legacy && count === 62) {
      // Fail specifically during formatting, after the catalogue import.
      await query("ALTER TABLE products ADD CONSTRAINT qa_abort_format CHECK (code <> '0330009367175' OR name_fr <> 'BELT, V')");
      await assert.rejects(upgrade(journal.entries.length), error => error.cause?.constraint === "qa_abort_format");
      assert.equal((await query("SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations"))[0].n, 62);
      assert.deepEqual(await query("SELECT 1 FROM products WHERE code='0330009367175'"), []);
      assert.deepEqual(await query("SELECT 1 FROM pg_trigger WHERE tgname='semel_keep_operator_text'"), []);
      assert.deepEqual(await snapshot(), expected);
      await query("ALTER TABLE products DROP CONSTRAINT qa_abort_format");
    }
    if (legacy && count === beforeFormat) {
      await query("UPDATE products SET name_fr = 'Avant,vente' WHERE code='0330009367175'");
    }
    if (legacy && count === 66) {
      await query("UPDATE products SET name_en='Custom English' WHERE code='0005454906'");
      await query("UPDATE products SET name_tr='Manual title' WHERE code='0021548506'");
      await query("UPDATE products SET updated_at=created_at+interval '1 hour' WHERE code='1005006072402'");
      await query("UPDATE products SET name_tr='CABLE' WHERE code='2590009711556'");
    }
  }
  // Simulate a later faulty migration only in the disposable PostgreSQL container.
  // The same NSN belongs to two active products and one inactive product.
  const tag = "9999_qa_catalogue_loss";
  const previous = journal.entries.at(-1);
  const trial = { ...previous, tag, idx: previous.idx + 1, when: previous.when + 1 };
  const trialFile = join(folder, tag + ".sql");
  const history = readFileSync(journalFile);
  try {
    writeFileSync(journalFile, JSON.stringify({ ...journal, entries: [...journal.entries, trial] }));
    for (const code of ["QA-NSN-1", "QA-NSN-3"]) {
      writeFileSync(trialFile, `DELETE FROM products WHERE code='${code}';`);
      await assert.rejects(migrateSafely(db, { migrationsFolder: folder }),
        error => error.cause?.code === "P7501");
      assert.deepEqual(await snapshot(), expected);
      assert.equal((await query("SELECT count(*)::int n FROM drizzle.__drizzle_migrations"))[0].n,
        journal.entries.length);
    }
    console.log("Catalogue deletion blocked for active and inactive products. Receipts preserved.");
  } finally {
    writeFileSync(journalFile, history);
    unlinkSync(trialFile);
  }
  const names = await query(`
    SELECT code, name_en FROM products WHERE code IN
      ('0005454906','0021548506','0085425717','0330009367175','1005006072402',
       '2590009711556','3020123484395','4730009374264','QA-NEW')
  `);
  assert.deepEqual(Object.fromEntries(names.map(row => [row.code, row.name_en])), {
    '0005454906': legacy ? 'Custom English' : 'SWITCH GENUINE',
    '0021548506': legacy ? null : 'ALTERNATOR GENERATOR',
    '0085425717': 'Sensor',
    '0330009367175': 'BELT,V',
    '1005006072402': legacy ? null : 'CABLE ASSEMBLY,SPECIAL PURPOSE,E',
    '2590009711556': legacy ? null : 'CABLEASSEMBLY,SPEC',
    '3020123484395': 'Grooved pulley',
    '4730009374264': 'ELBOW,AIR VENTILATOR',
    'QA-NEW': null,
  }, "English names must match the catalogue after guarded name migrations");
  console.log("English catalogue OK: eligible names, operator edits and ambiguous labels verified.");
  const [imported] = await query("SELECT name_fr FROM products WHERE code='0330009367175'");
  assert.equal(imported.name_fr, legacy ? "Avant,vente" : "BELT, V");
  assert.deepEqual(await query("SELECT 1 FROM pg_trigger WHERE tgname='semel_keep_operator_text'"), []);
  assert.equal((await query("UPDATE products SET name_fr='Après,test' WHERE code='0330009367175' RETURNING id")).length, 1);
  await upgrade(journal.entries.length);
  assert.equal((await query("SELECT name_fr FROM products WHERE code='0330009367175'"))[0].name_fr, "Après,test");
  assert.deepEqual(await snapshot(), expected, "The second upgrade changed operator-managed data");
  await checkInventory();
  // Use a disposable transaction for the operator's optional classification
  // tool. It is never executed by the migration command itself.
  await query("BEGIN");
  try {
    await query("UPDATE products SET category='structure' WHERE code='6105010752839'");
    await query("UPDATE products SET updated_at=created_at+interval '1 hour' WHERE code='6105010921484'");
    await query("UPDATE products SET category='mecanique', nsn='6105-00-000-0000', sort_order=3500, stock_code=code WHERE code='QA-NEW'");
    const before = await classerFamilles(pool);
    assert.equal(before.applied, 0);
    assert.ok(before.candidates > 0);
    const result = await classerFamilles(pool, {apply:true});
    assert.equal(result.applied, before.candidates);
    const assignments = await query("SELECT code, category FROM products WHERE code IN ('6105010752839','6105010921484','6105121515076','QA-NEW')");
    assert.deepEqual(Object.fromEntries(assignments.map(r=>[r.code,r.category])), {
      "6105010752839":"structure", "6105010921484":"mecanique",
      // The new guarded translation fills name fields and advances updated_at;
      // the classifier intentionally treats that row as operator-touched.
      "6105121515076": legacy ? "mecanique" : "electromecanique", "QA-NEW":"mecanique"
    });
    assert.equal((await classerFamilles(pool, {apply:true})).applied, 0);
    console.log("Catalogue classification OK: import only, existing edits preserved, repeat run ignored.");
  } finally {
    await query("ROLLBACK");
  }
  console.log("PostgreSQL 17 upgrade OK:", prefix, "to", journal.entries.length,
    "entries, hashes, dates, operator edits, new product and repeat run verified.",
    legacy ? "Original VDS history." : "Canonical history.");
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
  const settings = {
    host: "127.0.0.1", port: Number(address.split(":")[1]), ssl: false,
    database: "semel_qa", user: "postgres", password, max: 1, connectionTimeoutMillis: 2500,
  };
  pool = new pg.Pool(settings);
  for (let attempt = 1; ; attempt++) {
    try {
      docker("exec", id, "pg_isready", "--host=127.0.0.1", "--username=postgres", "--dbname=semel_qa");
      break;
    } catch {
      if (attempt >= (process.platform === "win32" ? 180 : 60)) throw new Error("PostgreSQL 17 did not start within the expected time.");
      await delay(500);
    }
  }
  folder = join(mkdtempSync(join(tmpdir(), "semel-upgrade-")), "drizzle", "migrations");
  mkdirSync(join(folder, "meta"), { recursive: true });
  temporaryFiles.push(join(folder, "meta", "_journal.json"));
  for (const { tag } of journal.entries) {
    const dest = join(folder, tag + ".sql");
    // Git stores these SQL files as LF. Windows checkouts may use CRLF.
    writeFileSync(dest, readFileSync(new URL(tag + ".sql", files), "utf8").replaceAll("\r\n", "\n"), { flag: "wx" });
    temporaryFiles.push(dest);
  }
  await verify(pool, folder);
  await pool.query("CREATE DATABASE semel_historical TEMPLATE template0");
  const historical = new pg.Pool({ ...settings, database: "semel_historical" });
  try {
    await verify(historical, folder, true);
  } finally {
    await historical.end();
  }
  // Verify 0129 against a synthetic set without touching the fixture catalogue.
  await pool.query("BEGIN");
  try {
    await pool.query("CREATE TEMP TABLE products (code text PRIMARY KEY, part_number text, nsn text, active boolean, updated_at timestamptz)");
    await pool.query("INSERT INTO products(code,part_number,nsn,active) VALUES " +
      "('5LTJDA7Q5R',NULL,'MANUAL',true),('HAWEQEKT3Q',NULL,NULL,false)," +
      "('QL8UJP3X3S',NULL,NULL,true),('U54ADDKDQ9',NULL,NULL,true)," +
      "('WYK7TP7V6H',NULL,NULL,true),('XQJLXUZN5A','CUSTOM',NULL,true)," +
      "('EXISTING',NULL,'5945010789297',true)");
    const applyRefs = readFileSync(join(folder, "0129_pn_nsn_wbparts_8_fiches.sql"), "utf8");
    await pool.query(applyRefs);
    const refs = async () => (await pool.query("SELECT code,part_number,nsn FROM pg_temp.products ORDER BY code")).rows
      .map(({code, part_number, nsn}) => [code, part_number, nsn]);
    const expectedRefs = [
      ["5LTJDA7Q5R", null, "MANUAL"], ["EXISTING", null, "5945010789297"],
      ["HAWEQEKT3Q", null, null], ["QL8UJP3X3S", "JC-J2A-003, M6106/19-014", null],
      ["U54ADDKDQ9", "M83536/32-003L", "5945-01-463-3569"],
      ["WYK7TP7V6H", "935235-9", null], ["XQJLXUZN5A", "CUSTOM", null]
    ];
    assert.deepEqual(await refs(), expectedRefs);
    await pool.query(applyRefs);
    assert.deepEqual(await refs(), expectedRefs);
    console.log("WBParts migration OK: inactive, conflicts, manual references, normalized duplicate and retry.");
  } finally {
    await pool.query("ROLLBACK");
  }
  // Rehearse the optional description tool against two synthetic products.
  // The first write simulates an editor saving the second row after the read.
  await pool.query(`
    CREATE SCHEMA description_qa;
    CREATE TABLE description_qa.products AS TABLE public.products WITH NO DATA;
    INSERT INTO description_qa.products(id, code, name_tr, active, spec_ar)
      VALUES (gen_random_uuid(), 'QA-A', 'Sample A', true, 'Manual'),
             (gen_random_uuid(), 'QA-B', 'Sample B', true, NULL);
    INSERT INTO description_qa.products(id, code, name_tr, active, spec_ar, spec_fr, spec_tr, part_number, nsn)
      VALUES (gen_random_uuid(), 'QA-C', 'Sample C', true, 'Transmission', 'P/N 123456', 'P/N 999999', '123456', '5945-00-079-8667');
    CREATE FUNCTION description_qa.edit_second() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      UPDATE description_qa.products SET spec_en='Edited meanwhile' WHERE code='QA-B';
      RETURN NEW;
    END $$;
    CREATE TRIGGER edit_second AFTER UPDATE ON description_qa.products
      FOR EACH ROW WHEN (NEW.code='QA-A') EXECUTE FUNCTION description_qa.edit_second();
  `);
  const runCatalogueTool = (script, ...flags) => execFileSync(process.execPath,
    ["--import", import.meta.resolve("tsx"), resolve(script), ...flags], {
      // The application loads .env from cwd. Keep it in the empty QA workspace.
      cwd: folder, stdio: "pipe", timeout: process.platform === "win32" ? 180_000 : 60_000,
      env: { ...process.env, NODE_ENV: "test", DB_DRIVER: "tcp", VDS_MAIL_ENABLED: "false",
        DATABASE_URL: `postgres://postgres:${password}@${address}/semel_qa?options=-csearch_path%3Ddescription_qa%2Cpublic` },
    });
  const runDescriptions = (...flags) => runCatalogueTool("scripts/decrire-fiches.ts", ...flags);
  const sample = async () => (await pool.query(
    "SELECT code,spec_en,spec_ar,spec_ru,spec_uk FROM description_qa.products ORDER BY code",
  )).rows;
  const initial = await sample();
  runDescriptions("--rapport");
  assert.deepEqual(await sample(), initial);
  runDescriptions("--apply");
  const [a,b] = await sample();
  assert.ok(a.spec_en && a.spec_ru && a.spec_uk);
  assert.equal(a.spec_ar, "Manual");
  assert.deepEqual(b, { ...initial[1], spec_en: "Edited meanwhile" });
  runDescriptions("--apply");
  const [,recovered] = await sample();
  assert.equal(recovered.spec_en, "Edited meanwhile");
  assert.ok(recovered.spec_ar && recovered.spec_ru && recovered.spec_uk);
  const readReference = async () => (await pool.query(
    "SELECT spec_fr,spec_ar,spec_tr FROM description_qa.products WHERE code='QA-C'",
  )).rows[0];
  const original = {spec_fr:"P/N 123456",spec_ar:"Transmission",spec_tr:"P/N 999999"};
  assert.deepEqual(await readReference(), original);
  runDescriptions("--rapport","--references");
  assert.deepEqual(await readReference(), original);
  runDescriptions("--apply","--references");
  const revised = await readReference();
  assert.match(revised.spec_fr, /Sample C.*P\/N 123456/);
  assert.equal(revised.spec_tr, original.spec_tr);
  assert.equal(revised.spec_ar, original.spec_ar);
  // An operator must explicitly review one locale at the current revision.
  const runNames = (...flags) => runCatalogueTool("scripts/retirer-nsn-noms.ts", ...flags);
  const readNames = async () => (await pool.query(
    "SELECT name_fr, name_tr, xmin::text AS revision FROM description_qa.products WHERE code='QA-C'",
  )).rows[0];
  await pool.query("UPDATE description_qa.products SET name_fr='5945 00 079 8667 Relais', name_tr='Röle 5945000798667' WHERE code='QA-C'");
  const oldNames = await readNames();
  const proposals = runNames("--rapport").toString().split(/\r?\n/).filter(line => line.startsWith("{"));
  assert.equal(proposals.length, 1);
  const proposal = JSON.parse(proposals[0]);
  assert.equal(proposal.locale, "fr");
  assert.equal(proposal.proposed, "Relais");
  assert.deepEqual(await readNames(), oldNames);
  assert.throws(() => runNames("--apply", "--prefixe"));
  const applyName = revision => runNames("--apply", "--code=QA-C", "--lang=fr", "--revision=" + revision);
  await pool.query("UPDATE description_qa.products SET name_en='Relay' WHERE code='QA-C'");
  assert.throws(() => applyName(oldNames.revision));
  assert.equal((await readNames()).name_fr, oldNames.name_fr);
  applyName((await readNames()).revision);
  const finalNames = await readNames();
  assert.equal(finalNames.name_fr, "Relais");
  assert.equal(finalNames.name_tr, oldNames.name_tr);
  console.log("NSN name preview OK: exact prefix, one locale, stale revisions and unscoped writes rejected.");
  console.log("Description updates OK: report, concurrent edit, existing text and retry.");
  // Exercise real approval, replay and packing-list transactions on an isolated
  // clone. Close every connection to the template before PostgreSQL clones it.
  await pool.end();
  pool = new pg.Pool({ ...settings, database: "postgres" });
  await pool.query("CREATE DATABASE semel_docs_test TEMPLATE semel_qa");
  execFileSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--no-file-parallelism",
    "server/services/trade-documents.test.ts", "server/stock-bulletin-storage.test.ts",
    "server/services/public-document-links.test.ts", "server/services/quote-three-lines-au.test.ts",
    "server/services/price-selection-postgres.test.ts",
    "server/user-activity-postgres.test.ts","server/storefront-crm-postgres.test.ts",
    "server/prospection-safety.test.ts"], {
    stdio:"inherit", timeout:process.platform === "win32" ? 240_000 : 90_000,
    env:{ ...process.env, NODE_ENV:"test", DB_DRIVER:"tcp", VDS_MAIL_ENABLED:"false", SEMEL_TRADE_TEST:"1", SEMEL_AU_TEST:"1", SEMEL_PROSPECT_FIXTURE:"1",
      JWT_SECRET:randomBytes(32).toString("hex"), DATABASE_URL:`postgres://postgres:${password}@${address}/semel_docs_test` },
  });
  // Exercise the stored signatures for two accounts. The test deliberately
  // rejects all other database names and must not reuse the order fixtures.
  await pool.query("CREATE DATABASE semel_v_docs_test TEMPLATE semel_qa");
  execFileSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--no-file-parallelism",
    "server/services/trade-documents-v.test.ts"], {
    stdio: "inherit", timeout: 180_000,
    env: { ...process.env, NODE_ENV: "test", DB_DRIVER: "tcp", VDS_MAIL_ENABLED: "false", SEMEL_TRADE_V: "1",
      JWT_SECRET: randomBytes(32).toString("hex"), DATABASE_URL: `postgres://postgres:${password}@${address}/semel_v_docs_test` },
  });
  await pool.query("CREATE DATABASE semel_162_test TEMPLATE semel_qa");
  execFileSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--no-file-parallelism",
    "server/services/partial-shipping-162.test.ts", "server/services/shipping-replay-ao.test.ts"], {
    stdio:"inherit", timeout:180_000,
    env:{ ...process.env, NODE_ENV:"test", DB_DRIVER:"tcp", VDS_MAIL_ENABLED:"false", SEMEL_PARTIAL_162:"1", SEMEL_AO_162:"1",
      JWT_SECRET:randomBytes(32).toString("hex"), DATABASE_URL:`postgres://postgres:${password}@${address}/semel_162_test` },
  });
  await pool.query("CREATE DATABASE semel_auth_session_test TEMPLATE semel_qa");
  execFileSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--no-file-parallelism",
    "server/auth-session-postgres.test.ts", "server/email-change-postgres.test.ts"], {
    stdio:"inherit", timeout:90_000,
    env:{ ...process.env, NODE_ENV:"test", DB_DRIVER:"tcp", VDS_MAIL_ENABLED:"false", SEMEL_AUTH_SESSION_TEST:"1",
      JWT_SECRET:randomBytes(32).toString("hex"), DATABASE_URL:`postgres://postgres:${password}@${address}/semel_auth_session_test` },
  });
  for (const fixture of ["scripts/test-catalogue-search.mjs", "scripts/test-quote-queue.mjs", "scripts/test-inventory-replay.mjs"]) {
    execFileSync(process.execPath, ["--import", "tsx", fixture], {
      stdio:"inherit", timeout:process.platform === "win32" ? 180_000 : 60_000,
      env:{ ...process.env, NODE_ENV:"test", DB_DRIVER:"tcp", VDS_MAIL_ENABLED:"false",
        DATABASE_URL:`postgres://postgres:${password}@${address}/semel_qa` },
    });
  }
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
      rmdirSync(resolve(folder, ".."));
      rmdirSync(resolve(folder, "../.."));
    }
  }
}
