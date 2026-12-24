import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { clientPushRouter } from "./client-push";
import * as store from "./client-push-storage";
import { sendPushToUser } from "./services/fcm";

vi.mock("./client-push-storage", () => ({
  inbox: vi.fn(), acknowledge: vi.fn(),
  claim: vi.fn(), audience: vi.fn(), finish: vi.fn(), history: vi.fn(), subscribe: vi.fn(), subscribed: vi.fn(),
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

test("the inbox is scoped to the signed-in account", async () => {
  await caller(draft.recipient, "user").inbox();
  expect(store.inbox).toHaveBeenCalledWith(draft.recipient);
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
