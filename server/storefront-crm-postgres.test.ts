import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import type { AppContext } from "./_core/context";
import { storefrontActivityRouter } from "./storefront-activity";
import { prospectCrmRouter } from "./prospect-crm";
import { prospectionRouter } from "./prospection";
import { expireStorefrontActivity } from "./login-security-retention";
import { consentCookieHeader, createConsent } from "../client/src/lib/cookieConsent";

describe.skipIf(process.env.SEMEL_TRADE_TEST !== "1")("AZ · CRM · disposable PostgreSQL", () => {
  const actor=randomUUID(), peer=randomUUID(), other=randomUUID(), customer=randomUUID();
  const first=randomUUID(), duplicate=randomUUID(), product=randomUUID(), receipt=randomUUID();
  let client:Client, db:AppContext["db"];
  const cookie = (analytics:boolean, id?:string, savedAt=Date.now()-100) =>
    consentCookieHeader({...createConsent({analytics,marketing:false},savedAt),activityReceipt:id},false).split(";")[0];
  const proof=cookie(true,receipt);
  function context(id:string, raw="", role=id===customer?"user":"admin") {
    return { user:{id,role}, db, c:{header:vi.fn(),req:{header:()=>raw}} } as unknown as AppContext;
  }
  const crm=(id:string)=>prospectCrmRouter.createCaller(context(id));
  const activity=(id:string,raw="")=>storefrontActivityRouter.createCaller(context(id,raw));
  const personal={viewerId:customer}, view={...personal,kind:"product_view" as const,productId:product};
  beforeAll(async()=>{
    const url=new URL(process.env.DATABASE_URL!);
    if(process.env.NODE_ENV!=="test" || url.hostname!=="127.0.0.1" || url.search ||
      url.pathname!=="/semel_docs_test" || process.env.VDS_MAIL_ENABLED!=="false") throw Error("Disposable database only");
    vi.stubEnv("SUPER_ADMIN_ID",actor);
    client=new Client({connectionString:url.toString()});
    await client.connect();
    await client.query("BEGIN");
    db=drizzle(client) as unknown as AppContext["db"];
    for(const id of [actor,peer,other,customer]) await client.query(
      "insert into users(id,email,role) values($1,$2,$3)",[id,id+"@sample.test",id===customer?"user":"admin"]);
    for (const id of [first,duplicate]) {
      await client.query("insert into prospect_campaigns(id,name) values($1,'Sample')",[id]);
      await client.query("insert into prospect_contacts(id,campaign_id,email,unsubscribed_at) values($1,$1,$2,now())",
        [id,id===first?customer+"@sample.test":"  "+customer.toUpperCase()+"@SAMPLE.TEST "]);
    }
    await client.query("insert into products(id,code,category,platform,name_fr,name_tr,name_ar) values($1,$2,'mecanique','test','Test','Test','Test')",[product,"QA-"+product.slice(0,8)]);
  });
  afterAll(async()=>{vi.unstubAllEnvs(); if(client) { await client.query("ROLLBACK"); await client.end(); }});

  it("does not measure anonymous, general, expired or malformed choices, or store typed fields",async()=>{
    for (const value of ["",cookie(false,receipt),cookie(true),cookie(true,receipt,Date.now()-181*86400000),proof]) {
      expect(await activity(customer,value).record(view)).toBe(false);
    }
    await expect(storefrontActivityRouter.createCaller({...context(customer),user:null}).record(view)).rejects.toMatchObject({code:"UNAUTHORIZED"});
    await expect(activity(customer,cookie(true)).consent({...personal,enable:true})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(activity(customer,proof).record({...personal,kind:"search",text:"not collected"} as never)).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(activity(peer,proof).record(view)).rejects.toMatchObject({code:"FORBIDDEN"});
  });

  it("ties the grant to one account, refuses unknown products and limits repeat events",async()=>{
    const api=activity(customer,proof);
    expect(await api.consent({...personal,enable:true})).toBe(true);
    expect(await api.permission(personal)).toBe(true);
    expect(await activity(peer,proof).record({...view,viewerId:peer})).toBe(false);
    expect(await activity(customer,cookie(true,randomUUID())).record(view)).toBe(false);
    expect(await api.record({...view,productId:randomUUID()})).toBe(false);
    expect(await api.record(view)).toBe(true);
    expect(await api.record(view)).toBe(false);
    expect(await api.record({...personal,kind:"search"})).toBe(true);
    expect(await api.record({...personal,kind:"request_open"})).toBe(true);
  });

  it("enforces account scope and stable pagination even for tied timestamps",async()=>{
    await expect(activity(customer).list(personal)).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(activity(peer).list({viewerId:peer,userId:customer})).rejects.toMatchObject({code:"FORBIDDEN"});
    const q={viewerId:actor,userId:customer,limit:2};
    const firstPage=await activity(actor).list(q);
    expect(firstPage.rows).toHaveLength(2);
    const next=await activity(actor).list({...q,cursor:firstPage.next!});
    expect(next.rows).toHaveLength(1);
    expect(new Set([...firstPage.rows,...next.rows].map(i=>i.id)).size).toBe(3);
    const filtered=await activity(actor).list({...q,kind:"search"});
    expect(filtered.rows).toHaveLength(1);
    expect(Object.keys(filtered.rows[0]).sort()).toEqual(["at","code","email","id","kind"]);
    expect(filtered.rows[0].code).toBeNull();
  });

  it("expires old rows and forgets activity on withdrawal even if an earlier tab retains a receipt",async()=>{
    await client.query("update public_activity_events set created_at=now()-interval '31 days' where user_id=$1 and kind='search'",[customer]);
    await expireStorefrontActivity(db);
    expect((await client.query("select id from public_activity_events where user_id=$1",[customer])).rowCount).toBe(2);
    await activity(customer).consent({...personal,enable:false});
    expect(await activity(customer,proof).record(view)).toBe(false);
    expect((await activity(actor).list({viewerId:actor,userId:customer})).rows).toEqual([]);
  });

  const owned={viewerId:actor,contactId:first}, shared={viewerId:peer,contactId:duplicate};
  it("deduplicates by normalized campaign contact and never links automatically",async()=>{
    await expect(crm(customer).claim({...owned,viewerId:customer})).rejects.toMatchObject({code:"FORBIDDEN"});
    await crm(actor).claim(owned);
    await expect(crm(peer).claim(shared)).rejects.toMatchObject({code:"CONFLICT"});
    await expect(crm(peer).detail(shared)).rejects.toMatchObject({code:"FORBIDDEN"});
    const a=await crm(actor).detail(owned);
    expect(a.record).toMatchObject({owner:true,linked:false,candidate:customer,revision:1});
    expect(JSON.stringify(a)).not.toMatch(/unitPrice|inventory|orderId|stock|password/i);
  });

  it("limits sharing, rejects stale assignments and revokes the second reader",async()=>{
    const api=crm(actor);
    for(const colleagueId of [customer,actor]) await expect(api.change({...owned,revision:1,action:"share",colleagueId})).rejects.toMatchObject({code:"CONFLICT"});
    await api.change({...owned,revision:1,action:"share",colleagueId:peer});
    const a=await crm(peer).detail(shared);
    expect(a.record).toMatchObject({owner:false,linked:false,candidate:null,revision:2});
    expect(a.admins).toEqual([]);
    await expect(crm(peer).change({...shared,revision:2,action:"link",customerId:customer})).rejects.toMatchObject({code:"CONFLICT"});
    await crm(peer).change({...shared,revision:2,action:"stage",stage:"reviewed"});
    await expect(api.change({...owned,revision:2,action:"share",colleagueId:other})).rejects.toMatchObject({code:"CONFLICT"});
    await api.change({...owned,revision:3,action:"share",colleagueId:null});
    await expect(crm(peer).detail(shared)).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(crm(peer).change({...shared,revision:4,action:"stage",stage:"closed"})).rejects.toMatchObject({code:"CONFLICT"});
  });

  it("only the owner can qualify a current case, and changing the label cannot undo a refusal",async()=>{
    const id=randomUUID(), email=id+"@sample.test";
    await client.query("insert into prospect_contacts(id,campaign_id,email) values($1,$2,$3)",[id,first,email]);
    const edit=(who:string)=>prospectionRouter.createCaller(context(who)).editQualification;
    const change={id,viewerId:actor,revision:1,qualification:"client" as const};
    await expect(edit(actor)(change)).rejects.toMatchObject({code:"CONFLICT"});
    await crm(actor).claim({viewerId:actor,contactId:id});
    await expect(edit(peer)(change)).rejects.toMatchObject({code:"FORBIDDEN"});
    await crm(actor).change({viewerId:actor,contactId:id,revision:1,action:"share",colleagueId:peer});
    await expect(edit(peer)({...change,viewerId:peer,revision:2})).rejects.toMatchObject({code:"CONFLICT"});
    await expect(edit(actor)(change)).rejects.toMatchObject({code:"CONFLICT"});
    await expect(edit(actor)({...change,revision:2})).resolves.toMatchObject({qualification:"client"});
    await edit(actor)({...change,revision:3,qualification:"do_not_contact"});
    await expect(edit(actor)({...change,revision:4})).rejects.toMatchObject({code:"CONFLICT"});
    await expect(edit(actor)({...change,id:first,revision:4})).rejects.toMatchObject({code:"CONFLICT"});
    expect((await client.query("SELECT 1 FROM prospect_suppressions WHERE email=$1",[email])).rowCount).toBe(1);
    expect((await crm(actor).detail({viewerId:actor,contactId:id})).history[0]?.action).toBe("crm.qualification");
  });

  it("requires a current exact customer, preserves opt-outs and logs all successful changes",async()=>{
    const api=crm(actor);
    await expect(api.change({...owned,revision:4,action:"link",customerId:other})).rejects.toMatchObject({code:"CONFLICT"});
    await client.query("insert into inventory_access(user_id) values($1)",[customer]);
    await expect(api.change({...owned,revision:4,action:"link",customerId:customer})).rejects.toMatchObject({code:"CONFLICT"});
    await client.query("delete from inventory_access where user_id=$1",[customer]);
    await api.change({...owned,revision:4,action:"link",customerId:customer});
    expect((await api.detail(owned)).record?.linked).toBe(true);
    await api.change({...owned,revision:5,action:"link",customerId:null});
    const a=await api.detail(owned);
    expect(a.history.map(h=>h.revision)).toEqual([6,5,4,3,2,1]);
    expect((await client.query("select id from prospect_contacts where id in ($1,$2) and unsubscribed_at is not null",[first,duplicate])).rowCount).toBe(2);
    await client.query("update users set role='user' where id=$1",[actor]);
    await expect(api.detail(owned)).rejects.toMatchObject({code:"FORBIDDEN"});
  });
});
