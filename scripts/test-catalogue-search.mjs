// Disposable PostgreSQL only. No callbacks, credentials, contacts or remote requests.
import assert from "node:assert/strict";
import pg from "pg";

assert.match(process.env.DATABASE_URL ?? "", /^postgres:\/\/postgres:[0-9a-f]{48}@127\.0\.0\.1:\d+\/semel_qa$/);
assert.equal(process.env.VDS_MAIL_ENABLED, "false");
const { searchGlobalProducts, searchActiveProducts, listProductsPaged, listProductsAdminPaged, getProductByCode } =
  await import("../server/db.ts");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const fixtures = [
  ["QA-SR-A", "0987-65-432-1098", "Designated", true],
  ["QA-SR-B", null, "Possibly 0987654321098 or 0987-65-432-1098", true],
  ["QA-SR-C", "0987-65-432-1098", "Inactive", false],
  ["QA-SR-D", "0891 42 065 3890", "Stored with spaces", true],
  ["QA-SR-E", "0891420653890", "Inactive alternate", false],
];
try {
  for (const [code, nsn, name, active] of fixtures) {
    await db.query(
      "INSERT INTO products(code,category,platform,name_fr,name_tr,name_ar,nsn,active) VALUES ($1,'qa','qa',$2,$2,$2,$3,$4)",
      [code, name, nsn, active],
    );
  }
  const codes = rows => rows.map(p => p.code);
  for (const term of ["0987654321098", "0987 65 432 1098", "0987-65-432-1098", "098765432"]) {
    assert.deepEqual(codes(await searchGlobalProducts(term, { limit: 1 })), ["QA-SR-A"], term);
    assert.equal((await listProductsPaged({ term, pageSize: 1 })).items[0]?.code, "QA-SR-A", term);
    assert.ok(codes(await searchActiveProducts(term)).includes("QA-SR-A"), term);
    assert.ok(!codes(await searchGlobalProducts(term)).includes("QA-SR-C"), term);
    assert.ok(codes(await searchGlobalProducts(term, { includeInactive: true })).includes("QA-SR-C"), term);
    assert.ok(codes((await listProductsAdminPaged({ term, status: "inactive" })).items).includes("QA-SR-C"), term);
  }
  for (const term of ["0891420653890", "0891-42-065-3890", "0891 42 065 3890"]) {
    assert.deepEqual(codes(await searchGlobalProducts(term)), ["QA-SR-D"], term);
    assert.equal((await getProductByCode(term))?.code, "QA-SR-D", term);
  }
  await db.query("UPDATE products SET active = true WHERE code = 'QA-SR-E'");
  assert.equal(await getProductByCode("0891-42-065-3890"), null);
  assert.equal((await getProductByCode("QA-SR-D"))?.code, "QA-SR-D");
  for (const term of ["ZZZ-0987654321098", "  ", "%0987654321098_"]) {
    assert.deepEqual(await searchGlobalProducts(term), []);
    assert.deepEqual(await searchActiveProducts(term), []);
  }
  console.log("NSN search verified in public and admin results, including partial codes, literal terms, ranking and visibility.");
} finally {
  await db.query("DELETE FROM products WHERE code = ANY($1::text[])", [fixtures.map(r => r[0])]);
  await db.end();
}
