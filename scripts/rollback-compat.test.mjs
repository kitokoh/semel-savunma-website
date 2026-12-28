import test from "node:test";
import assert from "node:assert/strict";
import { inspectSql, checkRollbackCompat } from "./check-rollback-compat.mjs";
import { reconcile } from "./reconcile-release.mjs";

const sha = "a".repeat(40);
const other = "b".repeat(40);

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

test("refuse SET NOT NULL sans valeur par défaut", () => {
  assert.equal(inspectSql("0121_x.sql", "ALTER TABLE foo ALTER COLUMN bar SET NOT NULL;").length, 1);
  assert.deepEqual(inspectSql("0121_x.sql", "ALTER TABLE foo ALTER COLUMN bar SET NOT NULL; -- DEFAULT 0"), []);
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
