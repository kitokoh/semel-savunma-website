// Only the disposable database created by test-migration-upgrade.mjs.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
assert.match(connectionString ?? "", /^postgres:\/\/postgres:[0-9a-f]{48}@127\.0\.0\.1:\d+\/semel_qa$/);
assert.equal(process.env.NODE_ENV, "test");
assert.equal(process.env.VDS_MAIL_ENABLED, "false");
assert.equal(process.env.DB_DRIVER, "tcp");
const { listInventoryBalances, listInventoryProducts } = await import("../server/db.ts");

async function session(run) {
  const db = new pg.Client({ connectionString });
  await db.connect();
  try {
    return await run(async (sql, args) => (await db.query(sql, args)).rows);
  } finally {
    await db.end();
  }
}

const code = "QA79-LAST";
const empty = "QA79-EMPTY";
const imageKey = "/qa/fixture-79.png";
const { id, actorId, locationId } = await session(async query => {
  const [actor] = await query("INSERT INTO users(email) VALUES ('qa79@example.invalid') RETURNING id");
  const [rack] = await query("INSERT INTO inventory_locations(code,name) VALUES ('QA79-R3','QA rack') RETURNING id");
  const [product] = await query(`
    INSERT INTO products(code,category,platform,name_fr,name_tr,name_ar,nsn,stock_code,part_number,barcode,alternates,image_key,active)
    VALUES ($1,'qa','qa','Essai','Deneme','اختبار','9979-99-999-9979','QA79-STOCK','QA79-PN','QA79-BAR',ARRAY['QA79-ALT'],$2,true)
    RETURNING id`, [code, imageKey]);
  await query(`
    INSERT INTO products(code,category,platform,name_fr,name_tr,name_ar,image_key,active)
    VALUES ($1,'qa','qa','Vide','Boş','فارغ',$2,true)`, [empty,imageKey]);
  return { id:product.id, actorId:actor.id, locationId:rack.id };
});

const movements = [
  { operationId:randomUUID(), productId:id, action:"receipt", quantity:10, toLocationId:locationId },
  { operationId:randomUUID(), productId:id, action:"issue", quantity:4, fromLocationId:locationId },
];

// Persist both operation IDs across a lost acknowledgement and two new
// connections. Each pass calls the same SQL function as inventory.record.
for (let pass = 0; pass <= 2; pass++) {
  await session(async query => {
    for (const op of movements) {
      const [row] = await query("SELECT apply_inventory_operation($1::jsonb,$2::uuid) AS result", [op,actorId]);
      assert.equal(row.result.duplicate, pass > 0);
      const [balance] = await query("SELECT quantity FROM inventory_balances WHERE product_id=$1 AND location_id=$2",[id,locationId]);
      assert.equal(balance.quantity, !pass && op.action==="receipt" ? 10 : 6);
    }
    const [journal] = await query("SELECT count(*)::int AS n FROM inventory_movements WHERE product_id=$1",[id]);
    assert.equal(journal.n,2);
  });
}

// Prepend 205 other balances with unique timestamps. All fixture data is
// discarded with the container after the test, with no application cleanup.
await session(async query => {
  await query(`
    WITH items AS (
      INSERT INTO products(code,category,platform,name_fr,name_tr,name_ar,active)
      SELECT 'QA79-FILL-'||i,'qa','qa','Essai','Deneme','اختبار',true FROM generate_series(1,205) i
      RETURNING id, code
    )
    INSERT INTO inventory_balances(stock_key,product_id,quantity,updated_at)
    SELECT code,id,1,now() + interval '1 hour' FROM items`);
});
const first = await listInventoryBalances("QA79-",200,0);
assert.equal(first.length,200);
assert.ok(!first.some(row => row.productId === id));
const next = await listInventoryBalances("QA79-",200,200);
assert.equal(next.length,6);
assert.equal(new Set([...first,...next].map(row => row.id)).size,206);
assert.equal(next.at(-1).productId,id);
for (const key of [code,"QA79-PN","QA79-ALT","QA79-BAR","QA79-STOCK","9979-99-999-9979","QA79-R3"]) {
  const found = await listInventoryBalances(key);
  assert.equal(found.length,1,key);
  assert.equal(found[0].productId,id);
  assert.equal(found[0].quantity,6);
  assert.equal(found[0].locationCode,"QA79-R3");
  assert.equal(found[0].imageKey,imageKey);
}
assert.deepEqual(await listInventoryBalances(empty),[]);
const [entry] = await listInventoryProducts(empty);
assert.equal(entry.code,empty);
assert.equal(entry.imageKey,imageKey);
console.log("Stock #79 OK: 206 balances, seven lookups, item without movements, 10 - 4 = 6 and two journal entries across two reconnects.");
