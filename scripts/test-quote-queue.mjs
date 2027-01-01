// Ephemeral migration-test container. Only the loopback test receiver may be contacted.
import assert from "node:assert/strict";
import pg from "pg";
assert.match(process.env.DATABASE_URL ?? "", /^postgres:\/\/postgres:[0-9a-f]{48}@127\.0\.0\.1:\d+\/semel_qa$/);
assert.equal(process.env.VDS_MAIL_ENABLED, "false");
const { catalogueQuoteParts, createQuote, accountQuotePdf, replayQuote, listQuotesFiltered, listAccountQuotes, createOrder, withPublicPrices,
  getOrderForUser, listOrdersByUserPaged, listOrdersByUser, updateOrderStatus, createOrderPhoto,
  getOrderById, OrderNotFoundError, OrderStatusTransitionError } = await import("../server/db.ts");
const { deliverNextQuote, quoteMessage } = await import("../server/services/quote-mail.ts");
const { prepareMail, validPdf } = await import("../server/services/vds-mail.ts");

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

// Use the same isolated PostgreSQL instance as the mail rehearsal. Only the
// data layer is invoked, without a real upload, notification or customer.
async function checkCustomerAccess() {
  const [{id:owner}] = await query("INSERT INTO users(email) VALUES ($1) RETURNING id",[input.email.toUpperCase()]);
  const [{id:other}] = await query("INSERT INTO users(email) VALUES ('other@example.invalid') RETURNING id");
  const [{id:staff}] = await query("INSERT INTO users(email, role) VALUES ('staff@example.invalid', 'admin') RETURNING id");
  const quotes = await listAccountQuotes(owner);
  assert.equal(quotes.length,2);
  assert.deepEqual(quotes.find(q=>q.id===id).items,parts);
  assert.equal(quotes.find(q=>q.id===ordinary.id).items,null);
  assert.deepEqual(await listAccountQuotes(other),[]);
  const items = parts.map(p=>({productId:p.id, quantity:p.quantity}));
  const order = await createOrder({userId:owner,items,customerNote:"Customer comment"});
  assert.ok(!("adminNote" in order));
  const orderId = order.id;
  const move = (status,extra={})=>updateOrderStatus({orderId,status,...extra});
  await assert.rejects(move("submitted"),OrderStatusTransitionError);
  await assert.rejects(move("delivered"),OrderStatusTransitionError);
  const review = await move("review",{adminNote:"Internal only",note:"Customer update"});
  assert.equal(review.reference,order.reference);
  assert.equal(review.adminNote,"Internal only");
  await move("production");
  await move("shipped");
  const storageKey = `orders/${orderId}/test-photo.jpg`;
  await createOrderPhoto({orderId,storageKey,uploadedBy:staff,title:"Delivery",fileName:"test-photo.jpg",
    contentType:"image/jpeg",size:100,locale:"fr"});
  await move("delivered");
  await assert.rejects(move("cancelled"),OrderStatusTransitionError);
  const detail = await getOrderForUser(orderId,owner);
  assert.equal(detail.customerNote,"Customer comment");
  assert.deepEqual(detail.events.map(e=>e.status),["submitted","review","production","shipped","delivered"]);
  assert.equal(detail.events[1].note,"Customer update");
  assert.deepEqual(detail.documents.map(d=>d.url),["/app-storage/"+storageKey]);
  assert.equal((await getOrderById(orderId)).adminNote,"Internal only");
  const page = {term:order.reference,status:"delivered"};
  const mine = await listOrdersByUserPaged(owner,page);
  assert.equal(mine.total,1);
  for(const row of [detail, mine.items[0], (await listOrdersByUser(owner))[0]]) {
    assert.ok(!("adminNote" in row));
    assert.ok(!JSON.stringify(row).includes("Internal only"));
    assert.deepEqual(row.items.map(i=>[i.productCode,i.quantity]).sort(),parts.map(p=>[p.code,p.quantity]).sort());
  }
  assert.equal(await getOrderForUser(orderId,other),null);
  assert.deepEqual(await listOrdersByUser(other),[]);
  assert.equal((await listOrdersByUserPaged(other,page)).total,0);
  const second = await createOrder({userId:other,items:items.slice(0,1)});
  const concurrent = await Promise.allSettled([1,2].map(()=>updateOrderStatus({orderId:second.id,status:"cancelled"})));
  assert.equal(concurrent.filter(r=>r.status==="fulfilled").length,1);
  assert.ok(concurrent.find(r=>r.status==="rejected")?.reason instanceof OrderStatusTransitionError);
  const cancelled = await getOrderForUser(second.id,other);
  assert.equal(cancelled.status,"cancelled");
  assert.deepEqual(cancelled.events.map(e=>e.status),["submitted","cancelled"]);
  assert.equal(await getOrderForUser(second.id,owner),null);
  await assert.rejects(updateOrderStatus({orderId:staff,status:"review"}),OrderNotFoundError);
  const { checkOrderFileAccess } = await import("./test-order-file-access.mjs");
  await checkOrderFileAccess({query,owner,other,staff,storageKey});
  console.log("Customer orders OK: distinct owners, quote lines, lifecycle, cancellation, event notes and photo metadata.");
}
await checkCustomerAccess();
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

// A small order with no sample tariff must not receive a wholesale quote.
const demo = await createQuote(input, parts);
const sampleMails = [];
const collectSample = async message => { sampleMails.push(message.html); return "test"; };
await deliverNextQuote(demo.id, collectSample);
await query("UPDATE products SET min_order_qty=3 WHERE id=$1", [parts[1].id]);
await now(demo.id);
await deliverNextQuote(demo.id, collectSample);
assert.equal((await read(demo.id)).result, "waiting");
assert.equal(sampleMails.length, 1);
await query("UPDATE product_prices SET min_qty=4, sample_amount=4.00 WHERE product_id=$1 AND valid_until IS NULL", [parts[1].id]);
await query("UPDATE products SET min_order_qty=1 WHERE id=$1", [parts[1].id]);
const card = { id: parts[1].id, minOrderQty: 1 };
assert.deepEqual(await withPublicPrices([card]), [{...card, publicPrice: null}]);
await query("UPDATE product_prices SET public_visible=true WHERE product_id=$1 AND valid_until IS NULL", [card.id]);
const [shown] = await withPublicPrices([card]);
assert.equal(shown.minOrderQty, 4);
assert.equal(shown.publicPrice.sampleAmount, "4.00");
await query("UPDATE product_prices SET public_visible=false WHERE product_id=$1", [card.id]);
assert.deepEqual(await withPublicPrices([card]), [{...card, publicPrice: null}]);
await now(demo.id);
await deliverNextQuote(demo.id, collectSample);
assert.equal((await read(demo.id)).result, "priced");
assert.equal(sampleMails.length, 2);
assert.match(sampleMails[1], /8,10 EUR/);
assert.doesNotMatch(sampleMails[1], /1,20 EUR/);
await query("UPDATE product_prices SET min_qty=NULL, sample_amount=NULL WHERE product_id=$1", [parts[1].id]);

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
// Un prix manquant ne déclenche plus de second e-mail : le client a déjà reçu
// l'accusé de réception, la file reste visible pour l'administrateur.
assert.equal(messages.length,3);
assert.doesNotMatch(messages[2].html,/EUR|TRY/);

// A product may have been assigned a different code between messages.
const changed = await createQuote(input,[parts[0]]);
await deliverNextQuote(changed.id,capture);
await query("UPDATE products SET code='QA-RENUMBERED' WHERE id=$1",[parts[0].id]);
await now(changed.id);
await deliverNextQuote(changed.id,capture);
assert.equal((await read(changed.id)).result,"waiting");
assert.equal(messages.length,4);
assert.doesNotMatch(messages[3].html,/EUR/);
const handled = await createQuote(input,parts);
await deliverNextQuote(handled.id,capture);
await query("UPDATE quote_requests SET status='quoted' WHERE id=$1",[handled.id]);
await now(handled.id);
await deliverNextQuote(handled.id,capture);
assert.equal((await read(handled.id)).result,"handled");
assert.equal(messages.length,5);
const admin = await listQuotesFiltered({term:"semel@example.invalid"});
assert.equal(admin.find(row=>row.id===id).followUp.result,"priced");
assert.equal(admin.find(row=>row.id===next.id).followUp.items.length,3);
assert.equal(admin.find(row=>row.id===ordinary.id).followUp,null);
const contact = await createQuote({...input, message:"DO-NOT-RELAY"}, [], true);
await deliverNextQuote(contact.id,async () => { throw new Error("SMTP unavailable"); });
assert.equal((await read(contact.id)).error_stage,"receipt");
await now(contact.id);
const receipts = await Promise.all([deliverNextQuote(contact.id,capture),deliverNextQuote(contact.id,capture)]);
assert.equal(receipts.filter(Boolean).length,1);
const saved = await read(contact.id);
assert.ok(saved.receipt_at && saved.completed_at);
assert.equal(saved.result,"received");
await now(contact.id);
assert.equal(await deliverNextQuote(contact.id,capture),false);
assert.equal(messages.length,6);
assert.doesNotMatch(messages.at(-1).html,/DO-NOT-RELAY|<table/);
assert.match(messages.at(-1).subject,new RegExp(contact.id.slice(0,6).toUpperCase()));
for (const locale of ["fr","tr","en","ar","uk","ru"]) {
  const single = quoteMessage({...contact,locale,stage:"receipt",items:[],year:2026},[]);
  assert.equal(single.result,"received");
  assert.ok(single.message.html.includes('lang="'+locale+'"'));
  assert.ok(single.message.html.includes(locale==="ar"?'dir="rtl"':'dir="ltr"'));
  const receipt = quoteMessage({...first,locale,stage:"receipt",items:parts,year:2026},[]);
  assert.ok(receipt.message.html.includes('lang="'+locale+'"'));
  assert.ok(receipt.message.html.includes(locale==="ar"?'dir="rtl"':'dir="ltr"'));
}
assert.throws(()=>prepareMail({...messages[0],to:[input.email],quoteThread:{id:"bad\r\nBcc: test@example.org",stage:"reply"}}));
// Exercise both products in one transaction against the disposable test DB.
const { catalogueStudio } = await import("../server/catalogue-studio.ts");
const [operator] = await query("INSERT INTO users(email,role) VALUES ('studio@example.invalid','admin') RETURNING id,role,email");
const studio = catalogueStudio.createCaller({user:operator,c:{},db:{}});
const [primary] = await query(`INSERT INTO products (code,nsn,name_tr,name_ar,name_fr,category,platform,image_key)
  VALUES ('QA-KEEP','9999-01-888-9998','örnek','ب','test','mecanique','QA','/keep.jpg') RETURNING id`);
const existing = {id:primary.id,nsn:'9999-01-888-9998',category:'mecanique',nameTr:'',nameAr:'',nameEn:'',nameFr:'',nameRu:'',nameUk:''};
const fresh = {...existing,id:null,nsn:'9999-01-888-9999',nameTr:'test2',nameFr:'test2',nameAr:'ب',specFr:'Description de recette'};
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNg+M/wHwAEAQH/69f9WQAAAABJRU5ErkJggg==";
const request = {image,approved:true,items:[existing,fresh]};
assert.equal((await studio.findProduct("QA-KEEP"))[0].id,existing.id);
await assert.rejects(studio.publish({...request,approved:false}));
await assert.rejects(studio.publish({...request,items:[existing,{...fresh,specFr:"  "}]}));
await assert.rejects(studio.publish({...request,items:[{...fresh,nsn:existing.nsn},fresh]}));
assert.equal((await studio.lookup([fresh.nsn]))[0].matches.length,0);
assert.equal((await studio.publish(request)).added,2);
assert.equal((await query("SELECT spec_fr FROM products WHERE nsn='9999-01-888-9999'"))[0].spec_fr,fresh.specFr);
const [one,two] = await studio.lookup([existing.nsn, fresh.nsn]);
assert.equal(one.matches[0].imageKey,'/keep.jpg');
assert.equal(one.matches[0].nameTr,'örnek');
assert.equal(two.matches.length,1);
assert.match(two.matches[0].imageKey,/^\/media\//);
const supplied = {...fresh,id:two.matches[0].id};
assert.equal((await studio.publish({...request,items:[existing,supplied]})).added,0);
assert.equal((await query("SELECT id FROM media WHERE filename LIKE 'semel-999901888999%'")).length,2);
await assert.rejects(studio.saveLabel({id:existing.id,nsn:fresh.nsn,template:'semel'}));
await studio.saveLabel({id:existing.id,nsn:existing.nsn,template:'compact'});
assert.equal((await studio.labels())[0].title,'örnek');
assert.equal((await studio.labels())[0].template,'compact');
console.log("Studio OK: two NSNs, approval, cover preservation, idempotent media, label snapshot.");
// Test on PostgreSQL itself, with concurrent requests and a forced queue failure.
const retryContact = { ...input, email: "retry@example.invalid", submissionId: crypto.randomUUID() };
const attempts = await Promise.all(Array.from({length: 6}, () => createQuote(retryContact, [], true)));
assert.equal(new Set(attempts.map(row => row.id)).size, 1);
assert.equal(attempts.filter(row => !row.duplicate).length, 1);
assert.ok(await read(attempts[0].id));
assert.equal((await replayQuote(retryContact, [], true)).id, attempts[0].id);
for (const change of [{email: "second@example.invalid"}, {message: "My corrected request"}]) {
  assert.equal(await replayQuote({...retryContact,...change}, [], true), null);
}
assert.equal(await replayQuote(retryContact, [], false), null);
assert.equal(await replayQuote(retryContact, parts, true), null);
const silent = await createQuote(retryContact, [], false);
assert.notEqual(silent.id, attempts[0].id);
assert.equal(await read(silent.id), undefined);
assert.equal((await createQuote(retryContact, [], false)).id, silent.id);
const rollback = {...retryContact, email: "rollback@example.invalid"};
await query("ALTER TABLE quote_mail_queue ADD CONSTRAINT qa_queue_failure CHECK (false) NOT VALID");
try {
  await assert.rejects(createQuote(rollback, [], true));
  assert.equal(await replayQuote(rollback, [], true), null);
} finally {
  await query("ALTER TABLE quote_mail_queue DROP CONSTRAINT qa_queue_failure");
}
assert.ok(await read((await createQuote(rollback, [], true)).id));
const { testContactReceipt } = await import("./test-contact-receipt-smtp.mjs");
const smtpContact = await createQuote({ ...input, message: "DO-NOT-RELAY", submissionId: crypto.randomUUID() }, [], true);
await testContactReceipt({ contact: smtpContact, deliverNextQuote, prepareMail, read, now });
console.log("Contact OK: race, scoped retries, receipt opt-out, atomic rollback and retry.");

// A fully priced reply must be archived before SMTP and replayed byte for byte.
assert.match(messages[1].html,/proforma/i);
assert.match(messages[1].html,/révision 1/i);
assert.ok(validPdf(messages[1].pdf));
assert.ok(messages[1].data.includes("Content-Type: application/pdf"));
const archive = async key => query("SELECT * FROM quote_proforma_archive WHERE quote_id=$1",[key]);
const [file] = await archive(id);
assert.equal(file.revision,1);
assert.equal(file.pdf_base64,messages[1].pdf);
assert.equal(file.number+".pdf",messages[1].pdfFilename);
assert.equal(file.recipient,input.email);
assert.equal((await archive(next.id)).length,0);
assert.equal((await archive(handled.id)).length,0);
assert.equal((await archive(contact.id)).length,0);
const retryParts = [parts[1]];
const [{id:buyer}]=await query("SELECT id FROM users WHERE lower(email)=$1",[input.email]);
const [{id:stranger}]=await query("SELECT id FROM users WHERE email='other@example.invalid'");
assert.equal(await accountQuotePdf(buyer,id),null); // guest request, even same address
const retry = await createQuote({...input,submissionId:crypto.randomUUID()},retryParts,false,buyer);
await deliverNextQuote(retry.id,async ()=>"receipt");
await now(retry.id);
let attempted;
await deliverNextQuote(retry.id,async message=>{attempted=message; throw Error("SMTP offline");});
assert.ok(validPdf(attempted.pdf));
assert.equal(await accountQuotePdf(buyer,retry.id),null);
assert.equal((await listAccountQuotes(buyer)).find(q=>q.id===retry.id).initialProforma,null);
assert.equal((await archive(retry.id))[0].pdf_base64,attempted.pdf);
await query("UPDATE product_prices SET amount=99 WHERE product_id=$1",[retryParts[0].id]);
await now(retry.id);
let replayed;
await deliverNextQuote(retry.id,async message=>{replayed=message;return "replayed";});
assert.deepEqual(replayed,attempted);
assert.equal((await archive(retry.id)).length,1);
assert.equal((await read(retry.id)).result,"priced");
assert.equal(await accountQuotePdf(stranger,retry.id),null);
const initial=await accountQuotePdf(buyer,retry.id);
assert.equal(initial.pdf,attempted.pdf);
assert.equal((await listAccountQuotes(buyer)).find(q=>q.id===retry.id).initialProforma,initial.number);
await query("UPDATE quote_requests SET status='quoted',quotation_sent_at=now() WHERE id=$1",[retry.id]);
assert.deepEqual(await accountQuotePdf(buyer,retry.id),initial);
await query("UPDATE users SET email='changed@example.invalid' WHERE id=$1",[buyer]);
assert.equal(await accountQuotePdf(buyer,retry.id),null);
console.log("ER OK: owner-only download after delivery, guest, retry, changed account and manual revision.");
console.log("EA OK: archived proforma, revision, price change during SMTP retry, no partial PDF.");
await client.end();
console.log("Quote queue OK: concurrent claims, receipt, delay, current prices, currencies, threading, SMTP retry, missing price, manual intervention, six languages.");
