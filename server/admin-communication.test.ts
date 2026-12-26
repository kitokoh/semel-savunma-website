import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { adminCommunicationRouter } from "./admin-communication";
import { auditCommunication, changeCommunicationPlan, createCommunicationPlan, listCommunication, setCommunicationScheduler, planCommunicationProbe, readCommunicationProcessDraft, changeCommunicationProcessDraft } from "./admin-communication-storage";
import { probeCommunicationTransports } from "./admin-communication-probes";
import { communicationLocales, communicationModels, getCommunicationTemplate, type ProbeResults } from "@shared/admin-communication";

vi.mock("./admin-communication-storage", () => ({
  auditCommunication: vi.fn(), changeCommunicationPlan: vi.fn(), createCommunicationPlan: vi.fn(), listCommunication: vi.fn(),
  communicationSchedulerEnabled: vi.fn().mockResolvedValue(false), setCommunicationScheduler: vi.fn(), planCommunicationProbe: vi.fn(),
  readCommunicationProcessDraft: vi.fn(), changeCommunicationProcessDraft: vi.fn(),
}));
vi.mock("./admin-communication-probes", () => ({ probeCommunicationTransports: vi.fn() }));

const adminId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const caller = (user: null | { id: string; role: string }) => adminCommunicationRouter.createCaller({ user } as AppContext);
const superAdmin = () => caller({ id: adminId, role: "admin" });
const basic = { model: "internalCheck", channel: "email", locale: "fr" } as const;

beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("SUPER_ADMIN_ID", adminId); });
afterEach(() => vi.unstubAllEnvs());

test("entry point denies unauthenticated and regular users; administrators can view but not write", async () => {
  await expect(caller(null).overview()).rejects.toMatchObject({ code:"UNAUTHORIZED" });
  await expect(caller({ id:adminId, role:"user" }).overview()).rejects.toMatchObject({ code:"FORBIDDEN" });
  vi.mocked(listCommunication).mockResolvedValue({ plans: [], history: [], sends: [] });
  const reader = caller({ id: "someone-else", role:"admin" });
  expect(await reader.overview()).toEqual({ canManage: false, plans: [], history: [], sends: [], schedulerAvailable:false, schedulerEnabled:false });
  await expect(reader.simulate(basic)).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(reader.probe()).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(reader.plan({ ...basic, dueAt: new Date().toISOString() })).rejects.toMatchObject({code:"FORBIDDEN"});
  expect(listCommunication).toHaveBeenCalledOnce();
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
});

test("simulation records only safe fixed identifiers and never executes a transport", async () => {
  await expect(superAdmin().simulate({ ...basic, recipient: "person@example.test" } as typeof basic)).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(superAdmin().simulate({ ...basic, body: "custom text" } as typeof basic)).rejects.toMatchObject({code:"BAD_REQUEST"});
  expect(auditCommunication).not.toHaveBeenCalled();
  expect(await superAdmin().simulate(basic)).toEqual({ ...getCommunicationTemplate("fr","internalCheck"), delivered:false });
  expect(auditCommunication).toHaveBeenCalledExactlyOnceWith(adminId,{ kind:"simulation", ...basic });
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
});

test("planning is bounded metadata and update is a manual state transition", async () => {
  await expect(superAdmin().plan({ ...basic, dueAt:"2000-01-01T01:01:01.000Z" })).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(superAdmin().plan({ ...basic, dueAt:"9999-01-01T01:01:01.000Z" })).rejects.toMatchObject({code:"BAD_REQUEST"});
  expect(createCommunicationPlan).not.toHaveBeenCalled();
  const dueAt = new Date(Date.now() + 3 * 60 * 1000).toISOString();
  const row = { ...basic, id:adminId, dueAt, status:"pending" } as const;
  vi.mocked(createCommunicationPlan).mockResolvedValue(row);
  expect(await superAdmin().plan({ ...basic, dueAt })).toEqual(row);
  expect(createCommunicationPlan).toHaveBeenCalledExactlyOnceWith({ ...basic, dueAt }, adminId);
  vi.mocked(changeCommunicationPlan).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  expect(await superAdmin().setPlanState({ id:row.id, status:"done" })).toEqual({changed:true});
  await expect(superAdmin().setPlanState({ id:row.id, status:"cancelled" })).rejects.toMatchObject({code:"CONFLICT"});
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
});

test("transport check results distinguish reachability and rate-limit repeat checks", async () => {
  const results: ProbeResults = { mailBridge:"ready", smtp:"ready", notification:"ready", imaps:"unavailable" };
  vi.mocked(probeCommunicationTransports).mockResolvedValue(results);
  expect(await superAdmin().probe()).toEqual({ results, delivered:false });
  await expect(superAdmin().probe()).rejects.toMatchObject({code:"TOO_MANY_REQUESTS"});
  expect(probeCommunicationTransports).toHaveBeenCalledOnce();
  expect(auditCommunication).toHaveBeenCalledExactlyOnceWith(adminId,{ kind:"transportChecked",results });
});

test("three fixed models have nonempty text in all six locales", () => {
  for(const locale of communicationLocales) for (const model of communicationModels) {
    const item=getCommunicationTemplate(locale,model);
    expect(item.subject.trim()).not.toBe("");
    expect(item.body.trim()).not.toBe("");
  }
});


test("automatic checks are separately opt-in, role-bounded, and never accept recipients", async () => {
  await expect(superAdmin().setScheduler({enabled:true,confirmNoSend:true})).rejects.toMatchObject({code:"PRECONDITION_FAILED"});
  vi.stubEnv("NODE_ENV","production");
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/fixture/bridge.sock");
  await expect(caller({id:"regular-admin",role:"admin"}).setScheduler({enabled:true,confirmNoSend:true})).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(superAdmin().setScheduler({enabled:true,confirmNoSend:false as true})).rejects.toMatchObject({code:"BAD_REQUEST"});
  expect(setCommunicationScheduler).not.toHaveBeenCalled();
  expect(await superAdmin().setScheduler({enabled:true,confirmNoSend:true})).toEqual({enabled:true});
  expect(setCommunicationScheduler).toHaveBeenCalledExactlyOnceWith(true,adminId);
  const dueAt = new Date(Date.now()+120_000).toISOString();
  await expect(superAdmin().planProbe({dueAt,confirmNoSend:true,recipient:"test@example.test"} as {dueAt:string;confirmNoSend:true}))
    .rejects.toMatchObject({code:"BAD_REQUEST"});
  vi.mocked(planCommunicationProbe).mockResolvedValueOnce(undefined);
  await expect(superAdmin().planProbe({dueAt,confirmNoSend:true})).rejects.toMatchObject({code:"PRECONDITION_FAILED"});
  const row = {id:adminId,dueAt,mode:"transport",status:"pending",model:"internalCheck",locale:"en",channel:"adminNotice"} as const;
  vi.mocked(planCommunicationProbe).mockResolvedValueOnce(row);
  expect(await superAdmin().planProbe({dueAt,confirmNoSend:true})).toEqual(row);
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
});

test("inactive process drafts can be accessed and mutated only by their authenticated admin owner", async () => {
  const other = "1b50af90-e459-4f7f-a503-51e07ff77a36";
  const account = { account: adminId };
  const revision = "bb9156f6-8b3d-4d39-bfbe-24897651598e";
  const draft = { status: "draft", model: "accountAccess", channel: "email", timing: "manualReview" } as const;
  const first = { ...account, revision: null, draft };
  await expect(caller(null).processDraft(account)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(caller({ id: adminId, role: "user" }).saveProcessDraft(first)).rejects.toMatchObject({ code: "FORBIDDEN" });
  const anotherAdmin = caller({ id: other, role: "admin" });
  await expect(anotherAdmin.processDraft(account)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(anotherAdmin.saveProcessDraft(first)).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(readCommunicationProcessDraft).not.toHaveBeenCalled();
  expect(changeCommunicationProcessDraft).not.toHaveBeenCalled();
  for (const invalid of [
    {...draft, model: "quoteReceived"}, {...draft, model: "orderCreated"},
    {...draft, status: "active"}, {...draft, recipient: "fixture@example.invalid"},
    {...draft, body: "unsafe custom text"}, {...draft, enabled: true},
    {...draft, dueAt: "2027-01-01T10:00:00Z"},
  ]) {
    await expect(superAdmin().saveProcessDraft({ ...first, draft: invalid as typeof draft })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  }
  expect(changeCommunicationProcessDraft).not.toHaveBeenCalled();
  vi.mocked(changeCommunicationProcessDraft).mockResolvedValueOnce({ draft, revision });
  expect(await superAdmin().saveProcessDraft(first)).toEqual({ draft, revision });
  expect(changeCommunicationProcessDraft).toHaveBeenCalledWith(adminId, null, draft);
  vi.mocked(readCommunicationProcessDraft).mockResolvedValueOnce({ draft, revision });
  expect(await superAdmin().processDraft(account)).toEqual({ draft, revision });
  expect(readCommunicationProcessDraft).toHaveBeenCalledWith(adminId);
  vi.mocked(readCommunicationProcessDraft).mockResolvedValueOnce({ draft: null, revision: null });
  expect(await anotherAdmin.processDraft({ account: other })).toEqual({ draft: null, revision: null });
  expect(readCommunicationProcessDraft).toHaveBeenCalledWith(other);
  vi.mocked(changeCommunicationProcessDraft).mockResolvedValueOnce({ draft: null, revision })
    .mockResolvedValueOnce(null);
  expect(await superAdmin().saveProcessDraft({ ...account, revision, draft: null })).toEqual({ draft: null, revision });
  await expect(superAdmin().saveProcessDraft({ ...first, revision })).rejects.toMatchObject({ code: "CONFLICT" });
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
  expect(planCommunicationProbe).not.toHaveBeenCalled();
  expect(createCommunicationPlan).not.toHaveBeenCalled();
});

test("web notification proof requires the same admin and tab, a read, then exactly one acknowledgment", async () => {
  const tab = "26b55419-d8ff-4d61-9a6d-286775c58611";
  const otherTab = "ce9c5376-47ad-4c5e-81a9-90d376da79f9";
  const owner = caller({ id:"web-proof-owner", role:"admin" });
  const other = caller({ id:"web-proof-other", role:"admin" });
  await expect(caller(null).startWebNotificationProof({ tab })).rejects.toMatchObject({ code:"UNAUTHORIZED" });
  await expect(caller({ id:"web-proof-user", role:"user" }).startWebNotificationProof({tab})).rejects.toMatchObject({ code:"FORBIDDEN" });
  await expect(owner.startWebNotificationProof({ tab, recipient:"elsewhere" } as { tab:string })).rejects.toMatchObject({ code:"BAD_REQUEST" });
  const { id } = await owner.startWebNotificationProof({ tab });
  await expect(owner.startWebNotificationProof({ tab:otherTab })).rejects.toMatchObject({ code:"TOO_MANY_REQUESTS" });
  expect(await other.readWebNotificationProof({ tab, id })).toEqual({ received:false });
  expect(await owner.readWebNotificationProof({ tab:otherTab, id })).toEqual({ received:false });
  expect(await owner.acknowledgeWebNotificationProof({ tab, id })).toEqual({ acknowledged:false });
  expect(await owner.readWebNotificationProof({ tab, id })).toEqual({ received:true });
  expect(await owner.readWebNotificationProof({ tab, id })).toEqual({ received:false });
  expect(await owner.acknowledgeWebNotificationProof({ tab, id })).toEqual({ acknowledged:true });
  expect(await owner.acknowledgeWebNotificationProof({ tab, id })).toEqual({ acknowledged:false });
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
  expect(auditCommunication).not.toHaveBeenCalled();
});

test("web notification proof expires and never replays across a later attempt", async () => {
  vi.useFakeTimers();
  try {
    const tab = "26b55419-d8ff-4d61-9a6d-286775c58611";
    const owner = caller({ id:"web-proof-expiry", role:"admin" });
    const prior = await owner.startWebNotificationProof({ tab });
    vi.advanceTimersByTime(45_001);
    expect(await owner.readWebNotificationProof({ tab, id:prior.id })).toEqual({ received:false });
    const current = await owner.startWebNotificationProof({ tab });
    expect(current.id).not.toBe(prior.id);
    expect(await owner.readWebNotificationProof({ tab, id:current.id })).toEqual({ received:true });
  } finally { vi.useRealTimers(); }
});

test("real HTTP adapter returns acceptance, receipt and acknowledgment on separate synthetic requests", async () => {
  const { fetchRequestHandler } = await import("@trpc/server/adapters/fetch");
  const { createTRPCClient, httpLink } = await import("@trpc/client");
  const { default: superjson } = await import("superjson");
  const paths: string[] = [];
  const browser = createTRPCClient<typeof adminCommunicationRouter>({
    links: [httpLink({
      url:"https://fixture.invalid/trpc", transformer:superjson,
      fetch: async (url, init) => {
        const request = new Request(url, init);
        paths.push(new URL(request.url).pathname);
        return fetchRequestHandler({
          req:request, endpoint:"/trpc", router:adminCommunicationRouter,
          createContext: async () => ({ user:{ id:"web-proof-http", role:"admin" } } as AppContext),
        });
      },
    })],
  });
  const tab = "26b55419-d8ff-4d61-9a6d-286775c58611";
  const { id } = await browser.startWebNotificationProof.mutate({ tab });
  expect(await browser.readWebNotificationProof.mutate({ tab, id })).toEqual({ received:true });
  expect(await browser.acknowledgeWebNotificationProof.mutate({ tab, id })).toEqual({ acknowledged:true });
  expect(paths).toEqual(["/trpc/startWebNotificationProof", "/trpc/readWebNotificationProof", "/trpc/acknowledgeWebNotificationProof"]);
});
