import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkMigrationOrder } from "./migration-order.mjs";

const journal = JSON.parse(readFileSync(new URL("../drizzle/migrations/meta/_journal.json", import.meta.url), "utf8"));
const legacy = journal.entries.slice(0, 62);
const next = { idx: 63, tag: "0061_test", when: 1802200000001 };

test("published journal keeps its original indices and allows strictly newer entries", () => {
  assert.deepEqual(checkMigrationOrder(legacy), []);
  assert.deepEqual(checkMigrationOrder([...legacy, next]), []);
  assert.deepEqual(checkMigrationOrder(journal.entries), []);
});

test("rejects a repeated or retrograde timestamp even within one new batch", () => {
  for (const when of [next.when - 1, next.when - 10, null, "1802200000002", NaN]) {
    assert.ok(checkMigrationOrder([...legacy, { ...next, when }]).length);
  }
  const second = { ...next, tag: "0062_test", idx: 64 };
  assert.ok(checkMigrationOrder([...legacy, next, second]).length);
  assert.deepEqual(checkMigrationOrder([...legacy, next, { ...second, when: next.when + 1 }]), []);
});

test("rejects a missing baseline, duplicate index, future gap or unsafe filename", () => {
  assert.ok(checkMigrationOrder(legacy.slice(1)).length);
  for (const change of [{ idx: 62 }, { idx: 64 }, { tag: "../invalid" }]) {
    assert.ok(checkMigrationOrder([...legacy, { ...next, ...change }]).length);
  }
});
test("M109 valve migration maps both NSNs to the shared annotated image", () => {
  const sql = readFileSync(new URL("../drizzle/migrations/0085_catalogue_m109_valves.sql", import.meta.url), "utf8");
  const image = "/images/products/nsn-assembly-4810-00-177-8345-2520-00-475-1278.png";
  assert.match(sql, /4810-00-177-8345/);
  assert.match(sql, /2520-00-475-1278/);
  assert.match(sql, /10921563/);
  assert.match(sql, /10921565/);
  assert.equal((sql.match(new RegExp(image.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&"), "g")) ?? []).length >= 2, true);
  assert.match(sql, /ON CONFLICT \(code\) DO NOTHING/);
});
