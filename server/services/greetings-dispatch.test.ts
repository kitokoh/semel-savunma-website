import { afterEach, beforeEach, expect, test, vi } from "vitest";
import jpeg from "jpeg-js";
import { defaultGreetingsCampaign } from "@shared/greetings-campaign";
import { deliveryKey, dispatchGreetings, reviewGreetings, sanitizeGreetingsImage } from "./greetings-dispatch";
import { prepareMail } from "./vds-mail";

const fakes=vi.hoisted(()=>({query:vi.fn(),submit:vi.fn()}));
vi.mock("../_core/db",()=>({db:{execute:fakes.query}}));
vi.mock("./vds-mail",async importOriginal=>({
  ...await importOriginal<typeof import("./vds-mail")>(),
  localReady:()=>true, submitLocal:fakes.submit,
}));

const campaign={...defaultGreetingsCampaign(),campaignId:"voeux-"+new Date(Date.now()+3*3600000).getUTCFullYear(),audience:{source:"subscribers" as const}};
const row={email:"user@example.invalid",locale:"fr",created_at:new Date("2025-01-01"),refused:false};
const recipients={rows:[row]};
const owner="super-demo";
async function approved() {
  const {phrase,signature,expires}=await reviewGreetings(owner,campaign);
  return {...campaign,signature,expires,typed:phrase,offset:0};
}

beforeEach(()=>{
  vi.stubEnv("NODE_ENV","test");
  vi.stubEnv("VDS_MAIL_ENABLED","false");
  fakes.query.mockReset().mockResolvedValue(recipients);
  fakes.submit.mockReset().mockResolvedValue("local-1");
});
afterEach(()=>vi.unstubAllEnvs());

test("preview is aggregate, expires and cannot authorize a different audience, operator or text",async()=>{
  const preview=await reviewGreetings(owner,campaign);
  expect(preview.mode).toBe("local");
  expect(JSON.stringify(preview)).not.toContain(row.email);
  const input=await approved();
  for(const change of [
    {typed:"yes"},{expires:0},{audience:{source:"paste" as const,addresses:[row.email]}},
    {messages:{...campaign.messages,fr:{subject:"new",body:"new"}}},
  ]) await expect(dispatchGreetings(owner,{...input,...change})).rejects.toThrow("GREETINGS_CHANGED");
  await expect(dispatchGreetings("another",input)).rejects.toThrow("GREETINGS_CHANGED");
  fakes.query.mockResolvedValueOnce({rows:[{...row,email:"other@example.invalid"}]});
  await expect(dispatchGreetings(owner,input)).rejects.toThrow("GREETINGS_CHANGED");
  expect(fakes.submit).not.toHaveBeenCalled();
});

test("last-second refusal prevents delivery even after a valid preview",async()=>{
  const input=await approved();
  fakes.query.mockResolvedValueOnce(recipients).mockResolvedValueOnce({rows:[{...row,refused:true}]});
  expect(await dispatchGreetings(owner,input)).toMatchObject({sent:0,skipped:1});
  expect(fakes.submit).not.toHaveBeenCalled();
});

test("database reservations prevent a repeated delivery and a local test cannot reserve a real recipient",async()=>{
  const input=await approved();
  expect(deliveryKey(input.campaignId,row.email,true)).toEqual(deliveryKey(input.campaignId,row.email.toUpperCase(),true));
  expect(deliveryKey(input.campaignId,row.email,true)).not.toBe(deliveryKey(input.campaignId,row.email,false));
  fakes.query.mockResolvedValueOnce(recipients).mockResolvedValueOnce(recipients)
    .mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[{status:"sent"}]});
  expect(await dispatchGreetings(owner,input)).toMatchObject({sent:0,skipped:1});
  expect(fakes.submit).not.toHaveBeenCalled();
});

test("a transport timeout stops the batch without blindly retrying",async()=>{
  fakes.submit.mockRejectedValueOnce(new Error("timeout"));
  expect(await dispatchGreetings(owner,await approved())).toEqual({sent:0,skipped:0,uncertain:1,next:null});
  expect(fakes.submit).toHaveBeenCalledTimes(1);
  expect(fakes.submit.mock.calls[0][0].to).toEqual([row.email]);
  expect(fakes.submit.mock.calls[0][0].html).toContain("STOP");
});

test("localized messages have an optional embedded JPEG without tracking or additional recipients",()=>{
  const bytes=jpeg.encode({width:48,height:24,data:Buffer.alloc(48*24*4,190)},80).data;
  const photo=sanitizeGreetingsImage(bytes.toString("base64"));
  const data=prepareMail({to:[row.email],subject:"Vœux",html:"<img src='cid:greetings@semel'>",greetingJpeg:photo}).data;
  expect(data).toContain("Content-Type: multipart/related");
  expect(data).toContain("Content-ID: <greetings@semel>");
  expect(data).not.toContain("Bcc:");
  expect(()=>sanitizeGreetingsImage("/9j/AAAA")).toThrow("GREETINGS_IMAGE");
  expect(()=>sanitizeGreetingsImage("<svg>")).toThrow("GREETINGS_IMAGE");
  expect(sanitizeGreetingsImage()).toBeUndefined();
});
