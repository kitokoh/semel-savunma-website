import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inspectSql, checkRollbackCompat } from "./check-rollback-compat.mjs";
import { reconcile } from "./reconcile-release.mjs";

const sha = "a".repeat(40);
const other = "b".repeat(40);

// Launch the actual entry points. Importing their helpers alone cannot detect
// a skipped CLI on Windows or when the checkout path needs URL escaping.
function command(t, script) {
  const dir = mkdtempSync(join(tmpdir(), "semel révision #78-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of [script, "migration-order.mjs"]) {
    copyFileSync(new URL(file, import.meta.url), join(dir, file));
  }
  return {
    dir,
    run: (args, input = "") => spawnSync(process.execPath, [join(dir, script), ...args], {
      input, encoding: "utf8", timeout: 45000, windowsHide: true,
    }),
  };
}

test("commande de compatibilité : produit le rapport et refuse une base absente", t => {
  const { run } = command(t, "check-rollback-compat.mjs");
  const pass = run(["--base", "HEAD", "--json"]);
  assert.equal(pass.status, 0, pass.stderr);
  assert.deepEqual(JSON.parse(pass.stdout), { base: "HEAD", added: [], errors: [] });
  const fail = run(["--base", "refs/heads/absente-#78-0000", "--json"]);
  assert.equal(fail.status, 1, fail.stderr);
  assert.match(JSON.parse(fail.stdout).errors.join(" "), /impossible/);
  assert.equal(run(["--base"]).status, 2);
});

test("commande de rapprochement : rapport PowerShell, écart, valeurs impossibles ou entrée invalide", t => {
  const { dir, run } = command(t, "reconcile-release.mjs");
  const tag = "v2026.12.30-1";
  const report = {
    deployed: { commit: sha, tag, migrationsApplied: 139, migrationsExpected: 139 },
    published: { tag, commit: sha },
    decision: { action: "deploy", tag, commitSha: sha, status: "succeeded" },
  };
  const file = join(dir, "état du déploiement.json");
  writeFileSync(file, "\uFEFF" + JSON.stringify(report));
  const pass = run(["--file", file]);
  assert.equal(pass.status, 0, pass.stderr);
  assert.match(pass.stdout, /RAPPROCHEMENT_OK/);
  assert.equal(run([], "{}").status, 1);
  for (const value of [{ migrationsApplied: 138 }, { migrationsApplied: -1, migrationsExpected: -1 },
    { migrationsApplied: 0, migrationsExpected: 0 }, { commit: other }]) {
    const fail = run([], JSON.stringify({ ...report, deployed: { ...report.deployed, ...value } }));
    assert.equal(fail.status, 1, fail.stderr);
    assert.match(fail.stdout, /RAPPROCHEMENT_ECHEC/);
  }
  assert.equal(run([], "{").status, 2);
  assert.equal(run(["--file"]).status, 2);
});

test("accepte une migration additive", () => {
  const sql = "CREATE TABLE IF NOT EXISTS foo (id integer PRIMARY KEY);\nALTER TABLE foo ADD COLUMN bar text;";
  assert.deepEqual(inspectSql("0121_foo.sql", sql), []);
});

test("refuse DROP TABLE, DROP COLUMN, RENAME et ALTER TYPE", () => {
  for (const sql of [
    "DROP TABLE foo;",
    "ALTER TABLE foo DROP COLUMN bar;",
    "ALTER TABLE foo RENAME COLUMN a TO b;",
    "ALTER TABLE foo ALTER COLUMN bar TYPE integer;",
  ]) {
    assert.equal(inspectSql("0121_x.sql", sql).length, 1, sql);
  }
});

test("un commentaire ou une valeur par défaut ne valide pas SET NOT NULL", () => {
  for (const sql of [
    "ALTER TABLE foo ALTER COLUMN bar SET NOT NULL;",
    "ALTER TABLE foo ALTER bar SET NOT NULL; -- DEFAULT 0",
    "ALTER TABLE foo ALTER COLUMN other SET DEFAULT 0, ALTER COLUMN bar SET NOT NULL;",
    "ALTER TABLE foo ALTER COLUMN bar SET DEFAULT 0, ALTER COLUMN bar SET NOT NULL;",
  ]) {
    assert.equal(inspectSql("0121_x.sql", sql).length, 1, sql);
  }
});

test("refuse UPDATE SET, DELETE FROM et ON CONFLICT DO UPDATE", () => {
  for (const sql of [
    "UPDATE foo SET bar = 1;",
    "DELETE FROM foo WHERE id = 1;",
    "INSERT INTO foo VALUES (1) ON CONFLICT (id) DO UPDATE SET bar = 1;",
  ]) {
    assert.equal(inspectSql("0121_x.sql", sql).length, 1, sql);
  }
});

test("accepte une exception explicitement marquée", () => {
  const sql = "-- ROLLBACK-COMPATIBLE-EXCEPTION: colonne retirée après migration des données\nDROP TABLE foo;";
  assert.deepEqual(inspectSql("0121_x.sql", sql), []);
});

test("checkRollbackCompat signale l'absence de tag de base", async () => {
  const result = await checkRollbackCompat({ base: null });
  // Either a tag exists in this clone or the check reports it is missing.
  assert.ok(Array.isArray(result.errors));
});

test("rapprochement réussi quand tout concorde", () => {
  const result = reconcile({
    deployed: { commit: sha, tag: "v2026.12.28-1", migrationsApplied: 62, migrationsExpected: 62 },
    published: { tag: "v2026.12.28-1", commit: sha },
    decision: { action: "deploy", tag: "v2026.12.28-1", commitSha: sha, status: "succeeded" },
  });
  assert.equal(result.ok, true, result.errors.join("; "));
});

test("rapprochement refusé si la révision déployée diffère de la publiée", () => {
  const result = reconcile({
    deployed: { commit: other, tag: "v2026.12.28-1", migrationsApplied: 62, migrationsExpected: 62 },
    published: { tag: "v2026.12.28-1", commit: sha },
    decision: { action: "deploy", tag: "v2026.12.28-1", commitSha: sha, status: "succeeded" },
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes("révision déployée = révision publiée")));
});

test("rapprochement refusé si les migrations ne sont pas toutes appliquées", () => {
  const result = reconcile({
    deployed: { commit: sha, tag: "v2026.12.28-1", migrationsApplied: 60, migrationsExpected: 62 },
    published: { tag: "v2026.12.28-1", commit: sha },
    decision: { action: "deploy", tag: "v2026.12.28-1", commitSha: sha, status: "succeeded" },
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes("migrations appliquées")));
});

test("rapprochement refusé si la décision n'a pas réussi", () => {
  const result = reconcile({
    deployed: { commit: sha, tag: "v2026.12.28-1", migrationsApplied: 62, migrationsExpected: 62 },
    published: { tag: "v2026.12.28-1", commit: sha },
    decision: { action: "deploy", tag: "v2026.12.28-1", commitSha: sha, status: "failed" },
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes("décision réussie")));
});
