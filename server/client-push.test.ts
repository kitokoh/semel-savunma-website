import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { clientPushRouter, runPushQueue } from "./client-push";
import * as store from "./client-push-storage";
import { sendPushToUser } from "./services/fcm";

vi.mock("./client-push-storage", () => ({
  enqueue: vi.fn(), cancel: vi.fn(), scheduled: vi.fn(), takeNext: vi.fn(), activeProduct:vi.fn(),
  inbox: vi.fn(), acknowledge: vi.fn(),
  claim: vi.fn(), audience: vi.fn(), finish: vi.fn(), history: vi.fn(), devices: vi.fn(), subscribe: vi.fn(), subscribed: vi.fn(),
  marketingConsent: vi.fn(), setMarketingConsent: vi.fn(),
}));
vi.mock("./services/fcm", () => ({ sendPushToUser: vi.fn() }));

const admin = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const draft = {
  id: "a6f0567a-8799-49f6-b9e0-1aa0f571822f",
  recipient: "3cd133c1-dbe5-4015-afec-32a39e678715",
  title: "Nouveauté", body: "Voir le catalogue",
};
const caller = (id = admin, role = "admin") => clientPushRouter.createCaller({ user: { id, role } } as AppContext);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", admin);
  vi.mocked(store.claim).mockResolvedValue(true);
  vi.mocked(store.audience).mockResolvedValue([{ id: draft.recipient, email: "a@example.invalid", name: null, locale: "fr" }]);
});
afterEach(() => vi.unstubAllEnvs());

const batch = { id:draft.id, recipients:[draft.recipient], title:draft.title, body:draft.body };
test("programming never sends early, and cancellation is scoped to its author", async () => {
  const scheduledAt = new Date(Date.now()+60000).toISOString();
  expect(await caller().campaign({...batch, scheduledAt})).toBe(1);
  expect(store.enqueue).toHaveBeenCalledWith({...batch, scheduledAt:new Date(scheduledAt)}, admin);
  expect(sendPushToUser).not.toHaveBeenCalled();
  await caller().cancel(batch.id);
  expect(store.cancel).toHaveBeenCalledWith(batch.id,admin);
});

test("campaigns reject invalid audiences, past dates and unprivileged operators", async () => {
  for (const recipients of [[], [draft.recipient,draft.recipient], Array(26).fill(draft.recipient)]) {
    await expect(caller().campaign({...batch, recipients})).rejects.toMatchObject({code:"BAD_REQUEST"});
  }
  await expect(caller().campaign({...batch,scheduledAt:new Date(0).toISOString()})).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(caller(draft.recipient).campaign(batch)).rejects.toMatchObject({code:"FORBIDDEN"});
  expect(store.enqueue).not.toHaveBeenCalled();
});

test("the queue checks consent again and skips expired campaigns", async () => {
  const row = {...draft, productCode:null, author:admin, scheduledAt:new Date(), status:"pending", campaignId:draft.id,
    accepted:0, failed:0, receivedAt:null, openedAt:null, createdAt:new Date()};
  vi.mocked(store.takeNext).mockResolvedValueOnce({...row, scheduledAt:new Date(0)}).mockResolvedValueOnce(row);
  vi.mocked(store.audience).mockResolvedValue([]);
  await runPushQueue();
  expect(store.finish).toHaveBeenCalledWith(row.id,"cancelled",0,0);
  expect(store.finish).toHaveBeenCalledWith(row.id,"ineligible",0,0);
  expect(sendPushToUser).not.toHaveBeenCalled();
});

test("the inbox is scoped to the signed-in account", async () => {
  await caller(draft.recipient, "user").inbox();
  expect(store.inbox).toHaveBeenCalledWith(draft.recipient);
});

test("inactive products cannot be promoted", async () => {
  vi.mocked(store.activeProduct).mockResolvedValue(false);
  await expect(caller().campaign({...batch,productCode:"HIDDEN"})).rejects.toMatchObject({code:"BAD_REQUEST"});
  expect(store.enqueue).not.toHaveBeenCalled();
});

test.each(["received", "tap", "read"] as const)("scopes %s to the caller", async event => {
  await caller(draft.recipient, "user").acknowledge({id:draft.id,event});
  expect(store.acknowledge).toHaveBeenCalledWith(draft.recipient,draft.id,event);
});

test("rejects forged recipient and timestamp and unknown events", async () => {
  for (const extra of [{recipient:admin}, {openedAt:"2026-12-24"}, {event:"delivered"}]) {
    await expect(caller().acknowledge({id:draft.id,event:"read",...extra} as never))
      .rejects.toMatchObject({code:"BAD_REQUEST"});
  }
  expect(store.acknowledge).not.toHaveBeenCalled();
});

test("only the super admin can access subscribers, history and sending", async () => {
  for (const role of ["admin","user"]) {
    const other = caller(draft.recipient, role);
    await expect(other.history()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(other.audience("")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(other.send(draft)).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  expect(store.claim).not.toHaveBeenCalled();
});

test("opt out only acts on the authenticated account", async () => {
  await caller(draft.recipient,"user").subscribe(false);
  expect(store.subscribe).toHaveBeenCalledWith(draft.recipient,false);
});

test("empty copy cannot be dispatched", async () => {
  await expect(caller().send({...draft,title:"  "})).rejects.toMatchObject({ code:"BAD_REQUEST" });
  expect(store.claim).not.toHaveBeenCalled();
});

test("rechecking eligibility blocks a withdrawn subscription", async () => {
  vi.mocked(store.audience).mockResolvedValue([]);
  expect(await caller().send(draft)).toBe("ineligible");
  expect(store.audience).toHaveBeenCalledWith({ id:draft.recipient });
  expect(sendPushToUser).not.toHaveBeenCalled();
});

test("a duplicate dispatch cannot trigger Firebase twice", async () => {
  vi.mocked(store.claim).mockResolvedValue(false);
  await expect(caller().send(draft)).rejects.toMatchObject({ code:"CONFLICT" });
  expect(sendPushToUser).not.toHaveBeenCalled();
});

test.each([
  [1,0,"accepted"], [1,1,"partial"], [0,1,"failed"], [0,0,"ineligible"],
] as const)("records %i accepted and %i failed as %s", async (sent, failed, status) => {
  vi.mocked(sendPushToUser).mockResolvedValue({ configured:true, sent, failed, detail:null });
  expect(await caller().send(draft)).toBe(status);
  expect(store.claim).toHaveBeenCalledWith({...draft,author:admin});
  expect(sendPushToUser).toHaveBeenCalledWith(draft.recipient, {
    title:draft.title,body:draft.body,data:{kind:"announcement",dispatchId:draft.id},
  });
  expect(store.finish).toHaveBeenCalledWith(draft.id,status,sent,failed);
});

test("le consentement commercial est explicite et révocable (#141)", async () => {
  vi.mocked(store.marketingConsent).mockResolvedValue({ consent: false, at: null });
  expect(await caller(draft.recipient, "user").marketingConsent()).toEqual({ consent: false, at: null });
  await caller(draft.recipient, "user").setMarketingConsent(true);
  expect(store.setMarketingConsent).toHaveBeenCalledWith(draft.recipient, true);
  await caller(draft.recipient, "user").setMarketingConsent(false);
  expect(store.setMarketingConsent).toHaveBeenLastCalledWith(draft.recipient, false);
});

test("device aggregates never expose tokens and stay super-admin only (#75)", async () => {
  vi.mocked(store.devices).mockResolvedValue([
    { app: "client", role: "user", count: 3, lastSeen: new Date() },
    { app: "stock", role: "admin", count: 2, lastSeen: new Date() },
  ] as never);
  const rows = await caller().devices();
  expect(rows).toEqual([
    { app: "client", role: "user", count: 3, lastSeen: expect.any(Date) },
    { app: "stock", role: "admin", count: 2, lastSeen: expect.any(Date) },
  ]);
  for (const role of ["admin", "user"]) {
    await expect(caller(draft.recipient, role).devices()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});
