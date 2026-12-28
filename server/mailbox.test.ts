import { expect, test, vi } from "vitest";
import { request as httpRequest } from "node:http";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { createHash, randomUUID } from "node:crypto";
import { MAILBOX_ATTACHMENT_BYTES, MAILBOX_ATTACHMENT_DOWNLOAD_LIMIT, MAILBOX_ATTACHMENT_JSON_LIMIT,
  MAILBOX_ATTACHMENT_TOTAL } from "@shared/mailboxAttachments";
import type { AppContext } from "./_core/context";
import { mailboxRouter, plainBody } from "./mailbox";
import { applyMailTemplate, signedBody, signatureKey } from "../client/src/pages/admin/mailbox-compose";
import { recordMailboxSend } from "./services/mailbox-audit";
import { outboundFetch } from "./_core/fetch";
import { readIntegration } from "./services/integration-settings";

vi.mock("./services/email",()=>({mailPreferences:async()=>({apiKey:"test",from:"info@example.com"})}));
vi.mock("./services/integration-settings",()=>({readIntegration:vi.fn(async()=>({secret:"test"}))}));
vi.mock("./services/mailbox-audit",()=>({recordMailboxSend:vi.fn(async()=>undefined)}));
vi.mock("./_core/fetch",()=>({outboundFetch:vi.fn()}));
vi.mock("node:http",()=>({request:vi.fn()}));

const caller = (role:string)=>mailboxRouter.createCaller({user:{role,id:"staff"}} as AppContext);
const admin = caller("admin");
const id = "a39999a6-88e3-48b1-888b-beaabcde1b33";
test("mailbox permissions",async()=>{
  await expect(caller("user").list({account:"info",folder:"inbox"})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").status()).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").contactsList({})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").contactsCreate({email:"fictional@example.com"})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(caller("user").contactsAvailability()).rejects.toMatchObject({code:"FORBIDDEN"});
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
  const template = { subject: "Point sur le service", body: "Texte du modèle" };
  expect(applyMailTemplate({ subject: "", body: "" }, template)).toEqual(template);
  expect(applyMailTemplate({ subject: "Objet", body: "Bonjour" }, template))
    .toEqual({ subject: "Objet", body: "Bonjour\n\nTexte du modèle" });
});
test("Resend send validates headers and uses idempotency",async()=>{
  const data = {account:"resend" as const,to:"client@example.com",subject:"Bonjour",body:"Test",nonce:id};
  await expect(admin.send({...data,subject:"Test\nBcc: a@example.com"})).rejects.toThrow();
  vi.mocked(outboundFetch).mockResolvedValueOnce(Response.json({id}));
  expect(await admin.send(data)).toEqual({id});
  expect(outboundFetch).toHaveBeenLastCalledWith("https://api.resend.com/emails",
    expect.objectContaining({headers:expect.objectContaining({"Idempotency-Key":id})}));
  expect(recordMailboxSend).toHaveBeenCalledWith(expect.objectContaining({
    actorId:"staff", account:"resend", to:"client@example.com", attachments:0,
  }));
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
  const realEpochMilliseconds = 1_798_089_200_123;
  const source = {email,status:"new",category:"general",first_seen:realEpochMilliseconds,
    received:realEpochMilliseconds,sent:null,relationship:"unknown",source:"mail_observed",
    last_seen:null,received_count:null,sent_count:null};
  const request = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout:()=>req,
      end:(raw:string)=>{
        const data = JSON.parse(raw);
        actions.push(data);
        const result = data.action==="contactsList" ? {data:[source],has_more:false}
          : data.action==="contactsCreate" ? {created:true}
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
    expect(await admin.contactsCreate({email:" Fixture@Example.COM "})).toEqual({created:true});
    await expect(admin.contactsCreate({email:"bad address"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(await admin.contactsList({q:"fixture",state:"active",category:"general"})).toEqual({data:[source],has_more:false});
    expect(await admin.contactsUpdate({email,status:"reviewed",category:"administrative",relationship:"customer"})).toEqual({ok:true});
    await expect(admin.contactsUpdate({email:"missing@example.com",status:"reviewed",category:"other",relationship:"unknown"})).rejects.toMatchObject({code:"NOT_FOUND"});
    expect(await admin.contactsExport({q:"fixture",state:"reviewed",category:"administrative"})).toEqual({csv});
    expect(actions).toEqual([
      {action:"contactsCreate",email:"fixture@example.com"},
      {action:"contactsList",q:"fixture",state:"active",category:"general"},
      {action:"contactsUpdate",email,status:"reviewed",category:"administrative",relationship:"customer"},
      {action:"contactsUpdate",email:"missing@example.com",status:"reviewed",category:"other",relationship:"unknown"},
      {action:"contactsExport",q:"fixture",state:"reviewed",category:"administrative"},
    ]);
    expect(vi.mocked(outboundFetch).mock.calls.length).toBe(externalCalls);
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});

test("receives attachment metadata and only downloads bytes after an explicit admin request",async()=>{
  const actions:string[] = [];
  const item = {id,from:"office@example.org",to:["info@example.org"],subject:"Agenda",
    created_at:"2026-01-01T00:00:00Z",text:"Scheduling only."};
  const file = {index:0,name:"agenda.txt",mime:"text/plain" as const,size:2};
  const selected = {...file,sha256:createHash("sha256").update("hi").digest("hex")};
  let changed: Record<string,unknown> = {};
  function fakeHttp(_options:unknown, callback:(incoming:Readable)=>void) {
    const req = Object.assign(new EventEmitter(),{
      setTimeout:()=>req,
      end:(raw:string)=>{
        const input = JSON.parse(raw);
        actions.push(input.action);
        const result = input.action==="read" ?
          {...item,attachments:[{...selected,base64:"aGk="}],attachments_limited:false}
          : input.action==="downloadAttachment" ? {...file,base64:"aGk=",...changed}
          : input.action==="attachmentCapability" ? {version:1} : {id};
        callback(Object.assign(Readable.from([JSON.stringify(result)]),{statusCode:200}));
      },
    });
    return req;
  }
  vi.mocked(httpRequest).mockImplementation(fakeHttp as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  const fetchCalls = vi.mocked(outboundFetch).mock.calls.length;
  try {
    const box = {account:"info" as const,folder:"inbox" as const,id};
    await expect(caller("user").downloadAttachment({...box,selected})).rejects.toMatchObject({code:"FORBIDDEN"});
    const detail = await admin.read(box);
    expect(detail.attachments).toEqual([selected]);
    expect(detail.body).toBe("Scheduling only.");
    expect(actions).toEqual(["read"]);
    expect(await admin.downloadAttachment({...box,selected})).toEqual({...file,base64:"aGk="});
    await expect(admin.downloadAttachment({...box,selected:{...selected,index:3}})).rejects.toMatchObject({code:"BAD_REQUEST"});
    const draft={account:"info" as const,to:"office@example.org",subject:"Re: Agenda",body:"Ok",nonce:id,
      messageId:"<reply@example.org>", attachments:[{name:"agenda.txt",base64:"aGk="}]};
    await expect(caller("user").send(draft)).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(admin.send({...draft,attachments:[{name:"agenda.txt",base64:"garbage?"}]}))
      .rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(admin.send({...draft,account:"resend"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(await admin.send(draft)).toEqual({id});
    expect(actions).toEqual(["read","downloadAttachment","attachmentCapability","send"]);
    expect(vi.mocked(outboundFetch).mock.calls.length).toBe(fetchCalls);
    for (changed of [{base64:"YnI="},{base64:"aGl="},{index:1},{name:"other.txt"},{mime:"application/pdf"}]) {
      await expect(admin.downloadAttachment({...box,selected})).rejects.toMatchObject({code:"BAD_GATEWAY"});
    }
    expect(actions.slice(-5)).toEqual(Array(5).fill("downloadAttachment"));
  } finally {
    vi.unstubAllEnvs(); vi.mocked(httpRequest).mockReset();
  }
});

test("upload fails closed before send when the private bridge is older than the attachment protocol",async()=>{
  const actions:string[] = [];
  const stub = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(),{
      setTimeout:()=>req,
      end:(raw:string)=>{
        actions.push(JSON.parse(raw).action);
        callback(Object.assign(Readable.from(["{}"]),{statusCode:502}));
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(stub as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  try {
    await expect(admin.send({account:"info",to:"office@example.org",subject:"Agenda",body:"Synthetic",nonce:id,
      attachments:[{name:"agenda.txt",base64:"aGk="}]})).rejects.toMatchObject({code:"BAD_GATEWAY"});
    expect(actions).toEqual(["attachmentCapability"]);
  } finally {
    vi.unstubAllEnvs(); vi.mocked(httpRequest).mockReset();
  }
});

test("Mail attachments apply a declared ingress cap without invoking the bridge",async()=>{
  const calls = vi.mocked(httpRequest).mock.calls.length;
  const oversized = mailboxRouter.createCaller({user:{role:"admin",id:"staff"},
    c:{req:{header:()=>String(MAILBOX_ATTACHMENT_JSON_LIMIT + 1)}}} as unknown as AppContext);
  await expect(oversized.send({account:"info",to:"office@example.org",subject:"Agenda",body:"Synthetic",nonce:id}))
    .rejects.toMatchObject({code:"PAYLOAD_TOO_LARGE"});
  expect(vi.mocked(httpRequest).mock.calls.length).toBe(calls);
});

test("Contacts probes the Unix bridge without depending on optional Resend or fetching any rows", async()=>{
  const operations: Array<{method:string;path:string;body:unknown}> = [];
  let head: number | "error" = 204;
  const request = (options:{method:string;path:string}, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(), {
      destroy: ()=>req,
      end:(body?:string)=>{
        operations.push({method:options.method,path:options.path,body});
        if (head === "error") req.emit("error",new Error("test outage"));
        else callback(Object.assign(Readable.from([options.method==="HEAD" ? "" : '{"data":[],"has_more":false}']),
          {statusCode:options.method==="HEAD" ? head : 200}));
      },
      setTimeout:()=>req,
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(request as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  try {
    vi.mocked(readIntegration).mockRejectedValueOnce(new Error("optional integration lookup failed"));
    await expect(admin.status()).rejects.toThrow();
    await expect(admin.contactsAvailability()).resolves.toBe("ready");
    expect(operations).toEqual([{method:"HEAD",path:"/contacts-health",body:undefined}]);
    await expect(admin.contactsList({})).resolves.toEqual({data:[],has_more:false});
    head=503;
    await expect(admin.contactsAvailability()).resolves.toBe("store_unavailable");
    head=501;
    await expect(admin.contactsAvailability()).resolves.toBe("bridge_outdated");
    head="error";
    await expect(admin.contactsAvailability()).resolves.toBe("bridge_unavailable");
    head=204;
    await expect(admin.contactsAvailability()).resolves.toBe("ready");
    vi.stubEnv("SEMEL_MAIL_BRIDGE","");
    await expect(admin.contactsAvailability()).resolves.toBe("not_configured");
  } finally {
    vi.unstubAllEnvs(); vi.mocked(httpRequest).mockReset();
  }
});

test("the attachment-only download cap accepts a 3 MiB file without broadening other bridge responses",async()=>{
  const bytes = Buffer.alloc(MAILBOX_ATTACHMENT_BYTES,120).toString("base64");
  const selected={index:0,name:"agenda.txt",mime:"text/plain" as const,size:MAILBOX_ATTACHMENT_BYTES,
    sha256:createHash("sha256").update(Buffer.from(bytes,"base64")).digest("hex")};
  let oversized = false;
  const calls:string[] = [];
  const stub = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(),{
      setTimeout:()=>req,
      end:(raw:string)=>{
        const input = JSON.parse(raw);
        calls.push(input.action);
        const payload = input.action==="downloadAttachment"
          ? JSON.stringify({name:"agenda.txt",mime:"text/plain",index:0,size:MAILBOX_ATTACHMENT_BYTES,base64:bytes})
          : "x".repeat(3_000_001);
        const incoming = Object.assign(Readable.from([payload]),{statusCode:200,
          headers:{"content-length":oversized ? MAILBOX_ATTACHMENT_DOWNLOAD_LIMIT+1 : payload.length}});
        callback(incoming);
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(stub as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  try {
    const file = await admin.downloadAttachment({account:"info",folder:"inbox",id,selected});
    expect(file.size).toBe(MAILBOX_ATTACHMENT_BYTES);
    expect(file.base64.length).toBe(bytes.length);
    await expect(admin.list({account:"info",folder:"inbox"})).rejects.toMatchObject({code:"BAD_GATEWAY"});
    oversized=true;
    await expect(admin.downloadAttachment({account:"info",folder:"inbox",id,selected}))
      .rejects.toMatchObject({code:"BAD_GATEWAY"});
    expect(calls).toEqual(["downloadAttachment","list","downloadAttachment"]);
  } finally {
    vi.unstubAllEnvs(); vi.mocked(httpRequest).mockReset();
  }
});

test("larger attachments are sent only after bridge capability; explicit SMTP refusals remain actionable",async()=>{
  const encoded = (size:number)=>Buffer.alloc(size,120).toString("base64");
  const calls:string[] = [];
  let upgraded = false;
  let rejectSmtp = false;
  const stub = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(),{
      setTimeout:()=>req,
      end:(raw:string)=>{
        const input = JSON.parse(raw);
        calls.push(input.action);
        const capability = input.action==="attachmentCapability";
        const data = capability ? (upgraded ? {version:1,fileBytes:MAILBOX_ATTACHMENT_BYTES,totalBytes:MAILBOX_ATTACHMENT_TOTAL}
          : {version:1}) : rejectSmtp ? {reason:"ATTACHMENT_SMTP_SIZE"} : {id};
        callback(Object.assign(Readable.from([JSON.stringify(data)]),{statusCode:!capability&&rejectSmtp?413:200}));
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(stub as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  const draft={account:"info" as const,to:"office@example.org",subject:"Agenda",body:"Mock notes",nonce:id,attachments:[
    {name:"agenda.txt",base64:encoded(MAILBOX_ATTACHMENT_BYTES)},
    {name:"minutes.txt",base64:encoded(MAILBOX_ATTACHMENT_TOTAL-MAILBOX_ATTACHMENT_BYTES)},
  ]};
  try {
    await expect(admin.send(draft)).rejects.toMatchObject({code:"PAYLOAD_TOO_LARGE",message:"ATTACHMENT_BRIDGE_LIMIT"});
    expect(calls).toEqual(["attachmentCapability"]);
    upgraded=true;
    await expect(admin.send(draft)).resolves.toEqual({id});
    rejectSmtp=true;
    await expect(admin.send(draft)).rejects.toMatchObject({code:"PAYLOAD_TOO_LARGE",message:"ATTACHMENT_SMTP_SIZE"});
    expect(calls).toEqual(["attachmentCapability","attachmentCapability","send","attachmentCapability","send"]);
  } finally {
    vi.unstubAllEnvs(); vi.mocked(httpRequest).mockReset();
  }
});

test("the authorized alert status only returns private counts and is explicitly not cached", async () => {
  const header = vi.fn();
  const notices = mailboxRouter.createCaller({ user:{role:"admin",id:"staff"}, c:{header} } as unknown as AppContext);
  const channel = "/run/semel-mail/test-only.sock";
  const forwarded: unknown[] = [];
  const responseFixture = { generation:1_798_089_200_000, info:12, contact:0, subject:"not on the wire" };
  const request = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout: () => req,
      end: (raw:string) => {
        forwarded.push(JSON.parse(raw));
        callback(Object.assign(Readable.from([JSON.stringify(responseFixture)]), { statusCode:200 }));
      },
    });
    return req;
  };
  try {
    vi.stubEnv("SEMEL_MAIL_BRIDGE", "");
    await expect(notices.inboxNotices()).resolves.toBeNull();
    await expect(caller("user").inboxNotices()).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(forwarded).toEqual([]);
    vi.stubEnv("SEMEL_MAIL_BRIDGE", channel);
    vi.mocked(httpRequest).mockImplementation(request as unknown as typeof httpRequest);
    await expect(notices.inboxNotices()).resolves.toEqual({ generation:1_798_089_200_000, info:12, contact:0 });
    expect(forwarded).toEqual([{action:"inboxNotices"}]);
    expect(header).toHaveBeenCalledWith("Cache-Control","private, no-store");
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});
