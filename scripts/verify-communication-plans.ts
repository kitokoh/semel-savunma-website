import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";

// Deliberately refuse even a differently named local database. This fixture
// only runs against the isolated disposable PostgreSQL service in CI.
const fixtureUrl = "postgresql://communication_fixture:communication_fixture@127.0.0.1:55432/communication_fixture";
assert.equal(process.env.NODE_ENV, "test");
assert.equal(process.env.SEMEL_COMMUNICATION_FIXTURE, "1");
assert.equal(process.env.DB_DRIVER, "tcp");
assert.equal(process.env.DATABASE_URL, fixtureUrl);

const actor = "44444444-4444-4444-8444-444444444444";
const sql = new pg.Client({ connectionString: fixtureUrl, connectionTimeoutMillis: 5_000 });
await sql.connect();
try {
  await sql.query(`
    create table users (id uuid primary key, email text, name text, locale text default 'fr', role text default 'user');
    create table integration_settings (
      provider text primary key, settings jsonb not null default '{}',
      secret_ciphertext text, secret_iv text, secret_tag text,
      updated_by uuid references users(id) on delete set null, updated_at timestamptz not null default now()
    );
    create table audit_log (
      id uuid primary key default gen_random_uuid(), actor_id uuid, actor_email text,
      action text not null, entity text not null, entity_id text, before jsonb, after jsonb,
      created_at timestamptz not null default now()
    );
  `);
  await sql.query("insert into users(id) values ($1)", [actor]);
  const { db } = await import("../server/_core/db");
  try {
    const o = await import("../server/admin-communication-storage");
    const past = new Date(Date.now() - 60_000).toISOString();
    assert.equal(await o.communicationSchedulerEnabled(), false);
    assert.equal(await o.planCommunicationProbe(past, actor), undefined);
    await o.setCommunicationScheduler(true, actor);
    const manual = await o.createCommunicationPlan({ model:"internalCheck", channel:"adminNotice", locale:"fr", dueAt:past }, actor);
    const scheduled = await Promise.all([o.planCommunicationProbe(past, actor), o.planCommunicationProbe(past, actor)]);
    assert(scheduled.every(Boolean));
    const expired = await o.planCommunicationProbe(new Date(Date.now() - 25 * 3_600_000).toISOString(), actor);
    const claims = (await Promise.all(Array.from({ length: 8 }, () => o.claimCommunicationProbe(new Date()))))
      .filter((id): id is string => id !== undefined);
    assert.equal(claims.length, 1, "a connection race issues at most one permit");
    assert(scheduled.some(plan => plan?.id === claims[0]));
    assert.notEqual(claims[0], manual.id);
    assert.notEqual(claims[0], expired?.id);
    await o.finishCommunicationProbe(claims[0], { kind:"probeFinished", results: {
      mailBridge:"ready", smtp:"ready", imaps:"unavailable", notification:"ready",
    } });
    assert.equal(await o.claimCommunicationProbe(new Date()), undefined, "permit survives completed work");
    assert.equal(await o.changeCommunicationPlan(manual.id, "done", actor), true);
    assert.equal(await o.changeCommunicationPlan(manual.id, "done", actor), false);
    await o.setCommunicationScheduler(false, actor);
    assert.equal(await o.claimCommunicationProbe(new Date()), undefined);
    const data = await o.listCommunication();
    assert.equal(data.plans.find(plan => plan.id === claims[0])?.status, "probeComplete");
    assert.equal(data.plans.find(plan => plan.id === manual.id)?.status, "done");
    assert.equal(data.plans.find(plan => plan.id === expired?.id)?.status, "pending");
    assert.equal(data.history.filter(event => event.entry.kind === "probeClaimed").length, 1);
    assert.equal(data.history.filter(event => event.entry.kind === "probeFinished").length, 1);
    // Exercise the exact production DDL against this disposable database only.
    for (const migration of ["0060_push_notifications", "0086_client_push", "0087_client_push_receipts", "0088_push_campaigns", "0089_push_product", "0103_push_marketing_consent"]) {
      await sql.query(await readFile(new URL("../drizzle/migrations/" + migration + ".sql", import.meta.url), "utf8"));
    }
    const push = await import("../server/client-push-storage");
    const recipient = "11111111-1111-4111-8111-111111111111";
    const id = "22222222-2222-4222-8222-222222222222";
    await sql.query("insert into users(id,email) values ($1,'test@example.invalid')", [recipient]);
    await sql.query("insert into push_devices(user_id,token,app) values ($1,'fixture-stock','stock')", [recipient]);
    assert.equal(await push.subscribed(recipient), false);
    await push.subscribe(recipient, true);
    assert.equal((await push.audience({id:recipient})).length, 0);
    await push.setMarketingConsent(recipient, true);
    await sql.query("insert into push_devices(user_id,token,app) values ($1,'fixture-client','client')", [recipient]);
    assert.equal((await push.audience({search:"test@"})).length, 1);
    await sql.query("create table products(code text, active boolean); insert into products values ('DEMO',true), ('HIDDEN',false)");
    assert.equal(await push.activeProduct("DEMO"),true);
    assert.equal(await push.activeProduct("HIDDEN"),false);
    const dispatch = {id, recipient, author:actor, title:"Test", body:"Fixture", productCode:"DEMO"};
    const attempts = await Promise.all([push.claim(dispatch), push.claim(dispatch)]);
    assert.equal(attempts.filter(Boolean).length, 1);
    assert.equal((await push.inbox(recipient)).length, 0);
    await push.finish(id, "accepted", 1, 0);
    assert.equal((await push.inbox(recipient)).length, 1);
    assert.equal((await push.inbox(recipient))[0].productCode,"DEMO");
    assert.equal((await push.inbox(actor)).length, 0);
    assert.equal(await push.acknowledge(actor, id, "tap"), false);
    assert.equal(await push.acknowledge(recipient, id, "read"), true);
    const first = (await push.history())[0].entry;
    assert.ok(first.openedAt);
    assert.equal(first.receivedAt, null);
    await push.acknowledge(recipient, id, "tap");
    const second = (await push.history())[0].entry;
    assert.ok(second.receivedAt);
    assert.deepEqual(second.openedAt, first.openedAt);
    const campaign = {
      id:"33333333-3333-4333-8333-333333333333", recipients:[recipient,actor],
      title:"Fixture", body:"Scheduled", scheduledAt:new Date(Date.now()+60000),
    };
    await push.enqueue(campaign, actor);
    await assert.rejects(push.enqueue(campaign, actor));
    assert.equal((await push.scheduled())[0].remaining, 2);
    assert.equal(await push.takeNext(new Date()), undefined);
    assert.equal(await push.cancel(campaign.id, recipient), 0);
    assert.equal(await push.cancel(campaign.id, actor), 2);
    assert.equal(await push.takeNext(campaign.scheduledAt), undefined);
    await push.enqueue({...campaign,id:"55555555-5555-4555-8555-555555555555",recipients:[recipient]}, actor);
    const competing = await Promise.all([push.takeNext(campaign.scheduledAt),push.takeNext(campaign.scheduledAt)]);
    assert.equal(competing.filter(Boolean).length,1);
    await push.subscribe(recipient, false);
    assert.equal((await push.audience({id:recipient})).length, 0);
    console.log("Communication fixture passed: PostgreSQL concurrency, expiry, opt-in and audit; no transport used.");
  } finally {
    await (db as unknown as { $client: pg.Pool }).$client.end();
  }
} finally {
  await sql.end();
}
