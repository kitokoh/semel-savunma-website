import { expect, test, vi } from "vitest";
import { request as httpRequest } from "node:http";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import type { AppContext } from "./_core/context";
import { mailboxRouter } from "./mailbox";

vi.mock("./services/email",()=>({mailPreferences:vi.fn()}));
vi.mock("./services/integration-settings",()=>({readIntegration:vi.fn()}));
vi.mock("./_core/fetch",()=>({outboundFetch:vi.fn()}));
vi.mock("node:http",()=>({request:vi.fn()}));
const caller = (user: null | { role:string; id:string })=>mailboxRouter.createCaller({user} as AppContext);

test("only administrators can ask the mailbox for notice counts",async()=>{
  await expect(caller(null).inboxNotices()).rejects.toMatchObject({code:"UNAUTHORIZED"});
  await expect(caller({role:"user",id:"1"}).inboxNotices()).rejects.toMatchObject({code:"FORBIDDEN"});
  expect(httpRequest).not.toHaveBeenCalled();
});

test("notice response exposes only the persisted counters",async()=>{
  const request = (_options:unknown, callback:(incoming:Readable)=>void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout:()=>req,
      end:(raw:string)=>{
        expect(JSON.parse(raw)).toEqual({action:"inboxNotices"});
        const result = { generation: 123, info: 4, contact: 2, subject: "not a response field" };
        callback(Object.assign(Readable.from([JSON.stringify(result)]),{statusCode:200}));
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(request as unknown as typeof httpRequest);
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/run/semel-mail/test-only.sock");
  try {
    expect(await caller({role:"admin",id:"1"}).inboxNotices()).toEqual({generation:123,info:4,contact:2});
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});

test("installations without the optional VDS bridge do not create alerts",async()=>{
  vi.stubEnv("SEMEL_MAIL_BRIDGE",undefined);
  try {
    expect(await caller({role:"admin",id:"1"}).inboxNotices()).toBeNull();
    expect(httpRequest).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
