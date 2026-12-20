import { expect, test, vi } from "vitest";
import { request as httpRequest } from "node:http";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import type { AppContext } from "./_core/context";
import { mailboxRouter, plainBody } from "./mailbox";
import { signedBody, signatureKey } from "../client/src/pages/admin/mailbox-compose";
import { outboundFetch } from "./_core/fetch";

vi.mock("./services/email",()=>({mailPreferences:async()=>({apiKey:"test",from:"info@example.com"})}));
vi.mock("./services/integration-settings",()=>({readIntegration:async()=>({secret:"test"})}));
vi.mock("./_core/fetch",()=>({outboundFetch:vi.fn()}));
vi.mock("node:http",()=>({request:vi.fn()}));

const caller = (role:string)=>mailboxRouter.createCaller({user:{role,id:"staff"}} as AppContext);
const admin = caller("admin");
const id = "a39999a6-88e3-48b1-888b-beaabcde1b33";
test("mailbox permissions",async()=>{
  await expect(caller("user").list({account:"info",folder:"inbox"})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").status()).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").contactsList({})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").contactsUpdate({email:"fixture@example.com",status:"reviewed",category:"administrative"})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").contactsExport({})).rejects.toMatchObject({code:"FORBIDDEN"});
});
test("no active HTML in the message viewer",()=>{
  expect(plainBody({html:"<script>bad()</script><p>Semel &amp; Co</p>"})).toBe("Semel & Co");
});
test("signature settings are scoped by account and administrator",()=>{
  expect(signatureKey("one","info")).not.toBe(signatureKey("one","contact"));
  expect(signatureKey("one","info")).not.toBe(signatureKey("two","info"));
  expect(signedBody("  Bonjour  ","   ")).toBe("Bonjour");
  expect(signedBody("   ","Signature")).toBe("");
});
test("Resend send validates headers and uses idempotency",async()=>{
  const data = {account:"resend" as const,to:"client@example.com",subject:"Bonjour",body:"Test",nonce:id};
  await expect(admin.send({...data,subject:"Test\nBcc: a@example.com"})).rejects.toThrow();
  vi.mocked(outboundFetch).mockResolvedValueOnce(Response.json({id}));
  expect(await admin.send(data)).toEqual({id});
  expect(outboundFetch).toHaveBeenLastCalledWith("https://api.resend.com/emails",
    expect.objectContaining({headers:expect.objectContaining({"Idempotency-Key":id})}));
});

test("admin reads a synthetic internal message, then explicitly sends a signed reply",async()=>{
  const channel = "/run/semel-mail/test-only.sock";
  const actions:string[] = [];
  const item = {id,from:"info@semelsavunma.com.tr",to:["contact@semelsavunma.com.tr"],
    subject:"Test Semel",created_at:new Date().toISOString(),message_id:"<test@example.org>"};
  const request = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout: () => req,
      end: (raw:string) => {
        const data = JSON.parse(raw);
        actions.push(data.action);
        let result:unknown;
        if(data.account==="contact") {
          if(data.action==="list") result={data:[item],has_more:false};
          else if(data.action==="read") result={...item,text:"Bonjour, bien reçu ?"};
          else if(data.action==="send" && data.to===item.from && data.messageId===item.message_id &&
            data.body==="Bien reçu.\n\n-- \nÉquipe SEMEL") result={id};
        }
        const incoming = Object.assign(Readable.from([JSON.stringify(result ?? {})]), {statusCode:result?200:400});
        callback(incoming);
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(request as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE",channel);
  try {
    const box={account:"contact",folder:"inbox"} as const;
    const listed=await admin.list(box);
    const mail=await admin.read({...box,id:listed.data[0].id});
    expect(mail.body).toBe("Bonjour, bien reçu ?");
    const draft=signedBody("Bien reçu.","Équipe SEMEL");
    expect(actions).toEqual(["list","read"]);
    const result=await admin.send({account:"contact",to:mail.reply,subject:"Re: Test Semel",body:draft,
      nonce:randomUUID(),messageId:mail.messageId});
    expect(result.id).toBe(id);
    expect(actions).toEqual(["list","read","send"]);
    expect(httpRequest).toHaveBeenCalledWith(expect.objectContaining({socketPath:channel}),expect.any(Function));
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});


test("address book lists, qualifies, and exports VDS test contacts without touching messages or external services",async()=>{
  const actions:unknown[] = [];
  const email = "fixture@example.com";
  const csv = 'email,status,category\r\nfixture@example.com,reviewed,administrative\r\n';
  const source = {email,status:"new",category:"general",first_seen:123,received:123,sent:null};
  const request = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout:()=>req,
      end:(raw:string)=>{
        const data = JSON.parse(raw);
        actions.push(data);
        const result = data.action==="contactsList" ? {data:[source],has_more:false}
          : data.action==="contactsUpdate" ? {ok:data.email===email}
          : data.action==="contactsExport" ? {csv} : {};
        callback(Object.assign(Readable.from([JSON.stringify(result)]),{statusCode:200}));
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(request as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  const externalCalls = vi.mocked(outboundFetch).mock.calls.length;
  try {
    expect(await admin.contactsList({q:"fixture",state:"active"})).toEqual({data:[source],has_more:false});
    expect(await admin.contactsUpdate({email,status:"reviewed",category:"administrative"})).toEqual({ok:true});
    await expect(admin.contactsUpdate({email:"missing@example.com",status:"reviewed",category:"other"})).rejects.toMatchObject({code:"NOT_FOUND"});
    expect(await admin.contactsExport({q:"fixture",state:"reviewed"})).toEqual({csv});
    expect(actions).toEqual([
      {action:"contactsList",q:"fixture",state:"active"},
      {action:"contactsUpdate",email,status:"reviewed",category:"administrative"},
      {action:"contactsUpdate",email:"missing@example.com",status:"reviewed",category:"other"},
      {action:"contactsExport",q:"fixture",state:"reviewed"},
    ]);
    expect(vi.mocked(outboundFetch).mock.calls.length).toBe(externalCalls);
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});
