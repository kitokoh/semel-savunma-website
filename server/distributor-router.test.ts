import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { distributorRouter } from "./distributor-router";

const service = vi.hoisted(() => ({
  readDistributorSettings: vi.fn(), saveDistributorSettings: vi.fn(),
  distributorProgress: vi.fn(), listDistributorProposalsForCustomer: vi.fn(),
  listDistributorProposals: vi.fn(), issueDistributorProposal: vi.fn(),
  acceptDistributorProposal: vi.fn(), declineDistributorProposal: vi.fn(),
  listProposalHistory: vi.fn(), revokeDistributorProposal: vi.fn(),
}));
const writable = vi.hoisted(() => vi.fn());
vi.mock("./services/distributor-program", () => service);
vi.mock("./services/maintenance-guard", () => ({ assertWritesAllowed: writable }));

const proposalId = "3e6500b0-d007-4e99-9336-262f45fade16";
const accepted = { proposalId, acceptedVersion: "B", acceptedDurationDays: 90, acceptedZoneCode: "TR-42" };
const issue = {
  email: "buyer@example.test", label: "Konya", zone: "tr-42", version: "B", duration: 90,
  daysValid: 10, commitment: "Local support", exclusive: true, discount: 0,
};
function caller(role: "user" | "admin" | null = "user") {
  const user = role ? { id: role, role, email: role + "@example.test" } : null;
  return distributorRouter.createCaller({ user } as AppContext);
}

describe("Distributor permissions and scope #165", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it("requires authentication before reading or deciding", async () => {
    const guest = caller(null);
    for (const run of [() => guest.mine(), () => guest.decline({proposalId}), () => guest.accept(accepted)]) {
      await expect(run()).rejects.toMatchObject({code:"UNAUTHORIZED"});
    }
    expect(writable).not.toHaveBeenCalled();
  });
  it("denies management and history to customers, even for their own proposals", async () => {
    const customer = caller();
    for (const run of [
      () => customer.overview(), () => customer.issue(issue), () => customer.history({proposalId}),
      () => customer.settings({ threshold: 3, periodDays: 365, benefitsApproved: true }),
      () => customer.revoke({proposalId, reason:"QA"}),
    ]) await expect(run()).rejects.toMatchObject({code:"FORBIDDEN"});
    for (const fn of Object.values(service)) expect(fn).not.toHaveBeenCalled();
  });
  it("hides a foreign proposal and internal fields, and presents expired terms as expired", async () => {
    service.distributorProgress.mockResolvedValue({eligible:false});
    const row = {id: proposalId, issuedBy:"private", customerId:"user", terms:{ durationDays: 1 },
      state:"accepted", decidedAt:"2020-01-01T00:00:00Z", validUntil:"2020-02-01T00:00:00Z"};
    service.listDistributorProposalsForCustomer.mockResolvedValue([row, {...row,customerId:"someone-else"}]);
    const answer = await caller().mine();
    expect(service.distributorProgress).toHaveBeenCalledWith({customerId:"user"});
    expect(service.listDistributorProposalsForCustomer).toHaveBeenCalledWith("user");
    expect(answer.offers).toHaveLength(1);
    expect(answer.offers[0]).toMatchObject({id:proposalId,state:"expired"});
    expect(answer.offers[0]).not.toHaveProperty("issuedBy");
  });
  it("rejects a delegated identity and uses the authenticated decision maker", async () => {
    const customer = caller();
    await expect(customer.accept({...accepted,actorId:"admin"} as typeof accepted))
      .rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(service.acceptDistributorProposal).not.toHaveBeenCalled();
    service.acceptDistributorProposal.mockResolvedValue({ok:false,error:"FORBIDDEN"});
    await expect(customer.accept(accepted)).resolves.toEqual({ok:false});
    expect(service.acceptDistributorProposal).toHaveBeenCalledWith(expect.objectContaining({
      ...accepted, actorId:"user", actorEmail:"user@example.test",
    }));
  });
  it("enforces eligibility, canonical zones, and server identity on invitation", async () => {
    service.issueDistributorProposal.mockResolvedValue({ok:false,error:"NOT_ELIGIBLE"});
    await expect(caller("admin").issue(issue)).resolves.toEqual({ok:false,error:"NOT_ELIGIBLE"});
    expect(service.issueDistributorProposal).toHaveBeenCalledWith(expect.objectContaining({
      issuedBy:"admin", requireEligibility:true, terms:expect.objectContaining({
        zone:{code:"TR-42",label:"Konya",exclusive:true},benefits:[],
      }),
    }));
  });
  it("fails closed when writes are paused", async () => {
    writable.mockRejectedValue(new Error("maintenance"));
    await expect(caller("admin").issue(issue)).rejects.toThrow("maintenance");
    await expect(caller().decline({proposalId})).rejects.toThrow("maintenance");
    expect(service.issueDistributorProposal).not.toHaveBeenCalled();
    expect(service.declineDistributorProposal).not.toHaveBeenCalled();
  });
});
