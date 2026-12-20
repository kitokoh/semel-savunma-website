import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createInboundCaseInput, advanceInboundCaseInput, inboundBoard, inboundCaseLimit, type InboundBoard, type InboundCase } from "@shared/admin-inbound-requests";
import { inboundCaseOperations, inboundRequestsRouter } from "./admin-inbound-requests";
import type { AppContext } from "./_core/context";

const date = "2026-12-20T12:00:00.000Z";
const later = "2026-12-20T13:00:00.000Z";
const model = (state: InboundCase["state"], updatedAt = date): InboundCase => ({
  id: randomUUID(), kind: "adminQuestion", state, createdAt: date, updatedAt,
});
function inMemory(initial: InboundBoard = { revision: null, cases: [] }) {
  let value = initial;
  const store = {
    read: vi.fn(async () => structuredClone(value)),
    compareAndSwap: vi.fn(async (expected: InboundBoard["revision"], next: InboundBoard) => {
      if (value.revision !== expected) return false;
      value = structuredClone(next);
      return true;
    }),
  };
  return { store, api: inboundCaseOperations(store, randomUUID, () => new Date(later)) };
}
const fixtureAccount = {
  id: randomUUID(), name: "Fixture", email: "fixture@example.invalid", locale: "fr",
};

describe("fixed-purpose administrative support board (no mailbox fields)", () => {
  it("rejects arbitrary categories, text, identities, URLs, recipients, references and extra fields", () => {
    for (const value of [
      { kind: "procurement" }, { note: "a note" }, { email: "fixture@example.invalid" },
      { recipient: "fixture@example.invalid" }, { url: "https://example.invalid" }, { messageId: randomUUID() },
      { contactId: randomUUID() }, { orderId: randomUUID() }, { quote: randomUUID() },
    ]) expect(createInboundCaseInput.safeParse({ revision: null, kind: "siteSupport", ...value }).success).toBe(false);
    expect(advanceInboundCaseInput.safeParse({ revision: randomUUID(), id: randomUUID(), state: "new" }).success).toBe(false);
    expect(inboundBoard.safeParse({ revision: randomUUID(), cases: [{ ...model("new"), note: "extra" }] }).success).toBe(false);
  });

  it("persists timestamps and opaque IDs, allows forward states only, and returns exact safe fields", async () => {
    const { api } = inMemory();
    const initial = await api.create({ revision: null, kind: "siteSupport" });
    const [item] = initial.cases;
    expect(item).toEqual({ id: expect.any(String), kind: "siteSupport", state: "new", createdAt: later, updatedAt: later });
    await expect(api.advance({ revision: initial.revision!, id: item.id, state: "done" })).rejects.toBeInstanceOf(Error);
    const started = await api.advance({ revision: initial.revision!, id: item.id, state: "inProgress" });
    const finished = await api.advance({ revision: started.revision!, id: item.id, state: "done" });
    expect((await api.list()).cases[0].state).toBe("done");
    expect(finished.revision).not.toEqual(started.revision);
  });

  it("uses a genuine CAS boundary, so one of two simultaneous edits of the same revision wins", async () => {
    const { store, api } = inMemory();
    const both = await Promise.allSettled([
      api.create({ revision: null, kind: "siteSupport" }), api.create({ revision: null, kind: "accountAccess" }),
    ]);
    expect(both.map(x => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(store.compareAndSwap).toHaveBeenCalledTimes(2);
    expect((await api.list()).cases).toHaveLength(1);
  });

  it("makes room only by evicting the oldest completed item, never an active item", async () => {
    const oldest = model("done");
    const moreRecent = model("done", later);
    const active = Array.from({ length: inboundCaseLimit - 2 }, () => model("new"));
    const revision = randomUUID();
    const { api } = inMemory({ revision, cases: [moreRecent, ...active, oldest] });
    const next = await api.create({ kind: "adminQuestion", revision });
    expect(next.cases).toHaveLength(inboundCaseLimit);
    expect(next.cases.map(item => item.id)).not.toContain(oldest.id);
    expect(next.cases.slice(1)).toEqual([moreRecent, ...active]);
    const full = inMemory({ revision, cases: Array.from({ length: inboundCaseLimit }, () => model("inProgress")) });
    await expect(full.api.create({ kind: "adminQuestion", revision })).rejects.toBeInstanceOf(Error);
    expect(full.store.compareAndSwap).not.toHaveBeenCalled();
  });

  it("denies non-admin read and mutations before accessing the database; strict admin input is still enforced", async () => {
    const db = { select: vi.fn(), insert: vi.fn(), update: vi.fn() };
    const anonymous = inboundRequestsRouter.createCaller({ db, user: null } as unknown as AppContext);
    const regular = inboundRequestsRouter.createCaller({ db, user: { ...fixtureAccount, role: "user" } } as unknown as AppContext);
    const admin = inboundRequestsRouter.createCaller({ db, user: { ...fixtureAccount, role: "admin" } } as unknown as AppContext);
    await expect(anonymous.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(regular.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(regular.create({ revision: null, kind: "adminQuestion" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(admin.create({ revision: null, kind: "adminQuestion", hidden: "not allowed" } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    for (const method of Object.values(db)) expect(method).not.toHaveBeenCalled();
  });
});
