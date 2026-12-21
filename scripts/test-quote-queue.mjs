// Invoked exclusively for the ephemeral migration-test container, with no SMTP transport.
import assert from "node:assert/strict";
import pg from "pg";
assert.match(process.env.DATABASE_URL ?? "", /^postgres:\/\/postgres:[0-9a-f]{48}@127\.0\.0\.1:\d+\/semel_qa$/);
assert.equal(process.env.VDS_MAIL_ENABLED, "false");
const { catalogueQuoteParts, createQuote, listQuotesFiltered } = await import("../server/db.ts");
const { deliverNextQuote, quoteMessage } = await import("../server/services/quote-mail.ts");
const { prepareMail } = await import("../server/services/vds-mail.ts");

const client = new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
const query = async (text,values) => (await client.query(text,values)).rows;
const now = id => query("UPDATE quote_mail_queue SET due_at=now() WHERE quote_id=$1", [id]);
const read = async id => (await query("SELECT *, EXTRACT(EPOCH FROM due_at - receipt_at) AS wait FROM quote_mail_queue WHERE quote_id=$1", [id]))[0];
const messages = [];
const capture = async m => {
  const envelope = prepareMail(m);
  messages.push({...m,...envelope});
  return envelope.id;
};
const input = {fullName:"Test",email:"semel@example.invalid",locale:"fr",message:"Not customer-visible."};
await query(`INSERT INTO products(code,category,platform,name_fr,name_tr,name_ar)
  VALUES ('QA-B','qa','qa','Pompe <test>','Test B','ب'), ('QA-C','qa','qa','Relais','Test C','ج')`);
const items = ["QA-NEW","QA-B","QA-C"].map((productCode,i)=>({productCode,quantity:i+1}));
const parts = await catalogueQuoteParts(items,"fr");
assert.equal(parts.length,3);
assert.deepEqual(await catalogueQuoteParts([items[0],items[0]],"fr"),[]);
assert.deepEqual(await catalogueQuoteParts([{productCode:"NOT-A-PART",quantity:1}],"fr"),[]);
const ordinary = await createQuote(input);
assert.equal(await read(ordinary.id),undefined);
const first = await createQuote(input,parts);
const {id} = first;
const claims = await Promise.all([deliverNextQuote(id,capture), deliverNextQuote(id,capture)]);
assert.equal(claims.filter(Boolean).length,1);
const queued = await read(id);
assert.equal(queued.stage,"reply");
assert.ok(+queued.wait >= 300 && +queued.wait <= 600);
assert.equal(await deliverNextQuote(id,capture),false);
assert.equal(messages.length,1);
assert.match(messages[0].html,/Pompe &lt;test&gt;/);
assert.doesNotMatch(messages[0].html,/Not customer-visible|EUR/);
assert.doesNotMatch(messages[0].data,/In-Reply-To:/);
for (const item of parts) assert.ok(messages[0].html.includes(item.code));

// Install prices after receipt. Expired and future records must not win.
await query(`INSERT INTO product_prices(product_id,amount,currency,valid_from,valid_until)
  VALUES ($1,0.10,'EUR',current_date-2,null),($2,1.20,'EUR',current_date-2,null),
  ($3,10.51,'TRY',current_date-2,null),($1,80,'EUR',current_date+3,null),
  ($2,99,'EUR',current_date-5,current_date-2)`,parts.map(p=>p.id));
await now(id);
assert.ok(await deliverNextQuote(undefined,capture));
assert.equal((await read(id)).result,"priced");
assert.equal(messages[0].subject,messages[1].subject);
assert.equal(messages[0].to,messages[1].to);
assert.ok(messages[1].data.includes("In-Reply-To: <"+messages[0].id+">"));
assert.ok(messages[1].data.includes("References: <"+messages[0].id+">"));
assert.notEqual(messages[1].id,messages[0].id);
assert.match(messages[1].html,/2,50 EUR/);
assert.match(messages[1].html,/31,53 TRY/);
assert.equal(await deliverNextQuote(id,capture),false);

const next = await createQuote(input,parts);
await deliverNextQuote(next.id,async()=>{throw Error("simulated local SMTP outage");});
assert.equal((await read(next.id)).stage,"receipt");
assert.equal(await deliverNextQuote(next.id,capture),false);
await now(next.id);
await deliverNextQuote(next.id,capture);
await query("UPDATE product_prices SET valid_until=current_date-2 WHERE product_id=$1",[parts[2].id]);
await now(next.id);
await deliverNextQuote(next.id,capture);
assert.equal((await read(next.id)).result,"waiting");
assert.match(messages[3].html,/Vérification en cours/);
assert.doesNotMatch(messages[3].html,/EUR|TRY/);

// A product may have been assigned a different code between messages.
const changed = await createQuote(input,[parts[0]]);
await deliverNextQuote(changed.id,capture);
await query("UPDATE products SET code='QA-RENUMBERED' WHERE id=$1",[parts[0].id]);
await now(changed.id);
await deliverNextQuote(changed.id,capture);
assert.equal((await read(changed.id)).result,"waiting");
assert.doesNotMatch(messages[5].html,/EUR/);
const handled = await createQuote(input,parts);
await deliverNextQuote(handled.id,capture);
await query("UPDATE quote_requests SET status='quoted' WHERE id=$1",[handled.id]);
await now(handled.id);
await deliverNextQuote(handled.id,capture);
assert.equal((await read(handled.id)).result,"handled");
assert.equal(messages.length,7);
const admin = await listQuotesFiltered({term:"semel@example.invalid"});
assert.equal(admin.find(row=>row.id===id).followUp.result,"priced");
assert.equal(admin.find(row=>row.id===next.id).followUp.items.length,3);
assert.equal(admin.find(row=>row.id===ordinary.id).followUp,null);
for (const locale of ["fr","tr","en","ar","uk","ru"]) {
  const receipt = quoteMessage({...first,locale,stage:"receipt",items:parts,year:2026},[]);
  assert.ok(receipt.message.html.includes('lang="'+locale+'"'));
  assert.ok(receipt.message.html.includes(locale==="ar"?'dir="rtl"':'dir="ltr"'));
}
assert.throws(()=>prepareMail({...messages[0],to:[input.email],quoteThread:{id:"bad\r\nBcc: test@example.org",stage:"reply"}}));
await client.end();
console.log("Quote queue OK: concurrent claims, receipt, delay, current prices, currencies, threading, SMTP retry, missing price, manual intervention, six languages.");
