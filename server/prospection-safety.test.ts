import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { publicDestination, publicV4 } from "./services/prospection-public";
import { mapRows, parseSpreadsheet } from "../client/src/pages/admin/prospection-import";

const fixture = vi.hoisted(()=>({db:null as unknown, send:vi.fn(async (_m:unknown)=>"mock-id")}));
vi.mock("./_core/db",()=>({get db(){return fixture.db;}}));
vi.mock("./services/vds-mail",()=>({commercial:"sales@example.org",localReady:()=>true,submitLocal:fixture.send}));
vi.mock("./services/integration-settings",()=>({readIntegration:vi.fn()}));
vi.mock("./services/prospection-draft",()=>({prospectionLocales:["fr","en","ar","ru","tr","uk"],renderProspectionHtml:(s:string)=>s}));
import {prospectionRouter,sendDueApproved} from "./prospection";
import {prospectionWorkerEnabled} from "./prospection-worker";

it("refuses non-public destinations and non-HTTPS schemes",()=>{
  for(const host of ["http://example.org","https://127.0.0.1","https://[::1]","https://x.local","https://a:b@example.org","https://example.org:9000"]) expect(publicDestination(host)).toBeNull();
  for(const ip of ["0.0.0.0","10.0.0.1","172.16.1.1","127.0.0.1","169.254.169.254","100.64.0.1","::1","192.168.1.1"]) expect(publicV4(ip)).toBe(false);
  expect(publicV4("8.8.8.8")).toBe(true);
});
it("never starts scheduled delivery by default",()=>{
  vi.stubEnv("NODE_ENV","production");
  vi.stubEnv("PROSPECTION_WORKER",undefined);
  try { expect(prospectionWorkerEnabled()).toBe(false); } finally {vi.unstubAllEnvs();}
});
it("checks access before database or mail operations",async()=>{
  for(const user of [null,{role:"user"},{role:"operator"}]){
    const caller=prospectionRouter.createCaller({user} as never);
    await expect(caller.sendApproved({campaignId:randomUUID()})).rejects.toMatchObject({code:user?"FORBIDDEN":"UNAUTHORIZED"});
  }
  expect(fixture.send).not.toHaveBeenCalled();
});
it("preserves an opt-out on duplicate rows",async()=>{
  const sheet=await parseSpreadsheet({name:"a.csv",size:120,text:async()=>"Email;Status\na@example.org;prospect\nA@example.org;STOP"} as File);
  expect(mapRows(sheet.rows,{email:"Email",owner:"",interest:"",qualification:"Status"}).contacts[0].qualification).toBe("do_not_contact");
  await expect(parseSpreadsheet({name:"a.xlsx",size:3000000} as File)).rejects.toThrow();
});
it.runIf(process.env.SEMEL_PROSPECT_FIXTURE==="1")("prevents double delivery and respects schedules, customers and suppression",async()=>{
 const url=new URL(process.env.DATABASE_URL!);
 if (url.hostname!=="127.0.0.1" || url.pathname!=="/semel_docs_test" || url.search ||
    process.env.NODE_ENV!=="test" || process.env.VDS_MAIL_ENABLED!=="false") throw Error("Disposable fixture only");
 const client=new Client({connectionString:url.href});
 await client.connect();
 try{
  await client.query("BEGIN; SET LOCAL search_path=pg_temp,pg_catalog; CREATE TEMP TABLE users(email text); CREATE TEMP TABLE quote_requests(email text,status text);");
  // Use the current schema, including the daily limit and learning fields, without copying any rows.
  await client.query(`CREATE TEMP TABLE prospect_campaigns (LIKE public.prospect_campaigns INCLUDING ALL);
    CREATE TEMP TABLE prospect_contacts (LIKE public.prospect_contacts INCLUDING ALL);
    CREATE TEMP TABLE prospect_suppressions (LIKE public.prospect_suppressions INCLUDING ALL);`);
  fixture.db=drizzle(client);
  const id=randomUUID();
  await client.query("INSERT INTO prospect_campaigns(id,name) VALUES ($1,'mock')",[id]);
  await client.query("INSERT INTO users VALUES ('customer@example.org'); INSERT INTO prospect_suppressions(email) VALUES ('stop@example.org')");
  for(const name of ["ok","future","stop","customer","manual"]){
    const date=name==="manual"?null:new Date(Date.now()+(name==="future"?600000:-600000));
    await client.query("INSERT INTO prospect_contacts(campaign_id,email,subject,body,status,approved_by,approved_at,scheduled_at,draft_locale) VALUES ($1,$2,'subject','body','approved',$3,$4,$5,'tr')",[id,name+"@example.org",randomUUID(),new Date(),date]);
  }
  await Promise.all([sendDueApproved({scheduledOnly:true}),sendDueApproved({scheduledOnly:true})]);
  expect(fixture.send).toHaveBeenCalledTimes(1);
  expect(fixture.send).toHaveBeenCalledWith(expect.objectContaining({to:["ok@example.org"]}));
  await sendDueApproved({campaignId:id});
  expect(fixture.send).toHaveBeenCalledTimes(2);
  expect(fixture.send).toHaveBeenLastCalledWith(expect.objectContaining({to:["manual@example.org"]}));
 } finally {await client.query("ROLLBACK");await client.end();}
});
