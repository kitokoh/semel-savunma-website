import { expect, test, vi } from "vitest";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppContext } from "./_core/context";
import { mailboxRouter, plainBody } from "./mailbox";
import { outboundFetch } from "./_core/fetch";

vi.mock("./services/email",()=>({mailPreferences:async()=>({apiKey:"test",from:"info@example.com"})}));
vi.mock("./services/integration-settings",()=>({readIntegration:async()=>({secret:"test"})}));
vi.mock("./_core/fetch",()=>({outboundFetch:vi.fn()}));

const caller = (role:string)=>mailboxRouter.createCaller({user:{role,id:"staff"}} as AppContext);
const admin = caller("admin");
const id = "a39999a6-88e3-48b1-888b-beaabcde1b33";
test("mailbox and key management permissions",async()=>{
  await expect(caller("user").list({account:"info",folder:"inbox"})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(admin.configureAI({key:null})).rejects.toMatchObject({code:"FORBIDDEN"});
});
test("no active HTML in the message viewer",()=>{
  expect(plainBody({html:"<script>bad()</script><p>Semel &amp; Co</p>"})).toBe("Semel & Co");
});
test("free reply is an isolated request and sends no mail",async()=>{
  vi.mocked(outboundFetch).mockResolvedValueOnce(Response.json({choices:[{message:{content:"Bonjour"}}]}));
  expect(await admin.suggest({excerpt:"Question"})).toBe("Bonjour");
  expect(outboundFetch).toHaveBeenCalledTimes(1);
  const [url,opts] = vi.mocked(outboundFetch).mock.calls[0];
  expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
  expect(JSON.parse(String(opts?.body)).model).toBe("openrouter/free");
});
test("Resend send validates headers and uses idempotency",async()=>{
  const data = {account:"resend" as const,to:"client@example.com",subject:"Bonjour",body:"Test",nonce:id};
  await expect(admin.send({...data,subject:"Test\nBcc: a@example.com"})).rejects.toThrow();
  vi.mocked(outboundFetch).mockResolvedValueOnce(Response.json({id}));
  expect(await admin.send(data)).toEqual({id});
  expect(outboundFetch).toHaveBeenLastCalledWith("https://api.resend.com/emails",
    expect.objectContaining({headers:expect.objectContaining({"Idempotency-Key":id})}));
});

test("admin reads an internal message, suggests then explicitly sends a reply",async()=>{
  const channel = process.platform==="win32" ? "\\\\.\\pipe\\semel-"+randomUUID() : join(tmpdir(),randomUUID()+".sock");
  const actions:string[] = [];
  const item = {id,from:"info@semelsavunma.com.tr",to:["contact@semelsavunma.com.tr"],
    subject:"Test Semel",created_at:new Date().toISOString(),message_id:"<test@example.org>"};
  const service = createServer((req,res)=>{
    let raw = "";
    req.on("data",part=>{raw+=part});
    req.on("end",()=>{
      const data=JSON.parse(raw);
      actions.push(data.action);
      if(data.account!=="contact"){res.writeHead(400).end();return}
      if(data.action==="list") res.end(JSON.stringify({data:[item],has_more:false}));
      else if(data.action==="read") res.end(JSON.stringify({...item,text:"Bonjour, bien reçu ?"}));
      else if(data.to===item.from && data.messageId===item.message_id && data.body==="Bien reçu.") res.end(JSON.stringify({id}));
      else res.writeHead(400).end();
    });
  });
  await new Promise<void>((resolve,reject)=>{service.once("error",reject);service.listen(channel,resolve)});
  vi.stubEnv("SEMEL_MAIL_BRIDGE",channel);
  try {
    const box={account:"contact",folder:"inbox"} as const;
    const listed=await admin.list(box);
    const mail=await admin.read({...box,id:listed.data[0].id});
    expect(mail.body).toBe("Bonjour, bien reçu ?");
    vi.mocked(outboundFetch).mockResolvedValueOnce(Response.json({choices:[{message:{content:"Bien reçu."}}]}));
    const draft=await admin.suggest({excerpt:mail.body});
    expect(actions).toEqual(["list","read"]);
    const result=await admin.send({account:"contact",to:mail.reply,subject:"Re: Test Semel",body:draft,
      nonce:randomUUID(),messageId:mail.messageId});
    expect(result.id).toBe(id);
    expect(actions).toEqual(["list","read","send"]);
  } finally {
    vi.unstubAllEnvs();
    service.close();
    service.closeAllConnections();
  }
});

