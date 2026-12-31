import { beforeAll, describe, expect, it, vi } from "vitest";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { turkeyToday } from "./document-validity";

vi.mock("./vds-mail", () => ({ localReady: () => true, submitLocal: vi.fn(async () => "local-only") }));
vi.mock("./email", () => ({ mailPreferences: async () => ({ recipient: "team@example.invalid" }) }));
vi.mock("./fcm", () => ({ sendPushToAdmins: vi.fn(), orderStepPushContent: () => ({}) }));
vi.mock("../db", () => ({ writeAudit: vi.fn() }));

describe.skipIf(process.env.SEMEL_TRADE_TEST !== "1")("historical public document links on disposable PostgreSQL", () => {
  let db: typeof import("../_core/db").db;
  let tables: typeof import("../_core/db").schema;
  let flow: typeof import("./order-flow");
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (process.env.NODE_ENV !== "test" || !["127.0.0.1", "localhost"].includes(url.hostname)
        || url.pathname !== "/semel_docs_test" || process.env.VDS_MAIL_ENABLED !== "false") {
      throw new Error("Only the isolated semel_docs_test database may run the document fixture");
    }
    ({ db, schema: tables } = await import("../_core/db"));
    flow = await import("./order-flow");
  });

  async function fixture(kind: "offer" | "proforma") {
    const [order] = await db.insert(tables.customerOrders).values({
      reference: randomUUID(), customerName: "Example", customerEmail: "buyer@example.invalid",
      status: kind === "offer" ? "offer_sent" : "proforma_sent",
    }).returning();
    async function add(overrides: Partial<typeof tables.customerOrderDocuments.$inferInsert> = {}) {
      const token = randomBytes(32).toString("hex");
      const [doc] = await db.insert(tables.customerOrderDocuments).values({
        orderId: order.id, number: randomUUID(), kind, sentAt: new Date(), deliveryStatus: "sent",
        validUntil: turkeyToday(), tokenHash: createHash("sha256").update(token).digest("hex"),
        tokenExpiresAt: new Date(Date.now() + 600_000), pdfBase64: "UFJJVkFURQ==", ...overrides,
      }).returning();
      return { token, doc };
    }
    return { order, add };
  }

  it.each(["offer", "proforma"] as const)("rejects stale %s even on a timestamp tie, preserving private history", async kind => {
    const { add, order } = await fixture(kind);
    const createdAt = new Date();
    const ids = [randomUUID(), randomUUID()].sort();
    const v1 = await add({ id: ids[0], createdAt });
    expect((await flow.getDocumentByToken(v1.token))?.doc.id).toBe(v1.doc.id);
    const v2 = await add({ id: ids[1], createdAt });
    expect(await flow.getDocumentByToken(v1.token)).toBeNull();
    expect((await flow.getDocumentByToken(v2.token))?.doc.id).toBe(v2.doc.id);
    const act = kind === "offer" ? flow.acceptOffer : flow.signProforma;
    expect((await act({ token: v1.token, name: "Outdated" })).ok).toBe(false);
    expect(await flow.getCustomerOrderPdfForEmail(v1.doc.id, order.customerEmail)).toEqual(v1.doc.pdfBase64);
    expect(await flow.getCustomerOrderPdfForEmail(v1.doc.id, "other@example.invalid")).toBeNull();

    const { submitLocal } = await import("./vds-mail");
    vi.mocked(submitLocal).mockClear();
    const names = ["First", "Second"];
    const decisions = await Promise.all(names.map(name => act({ token: v2.token, name })));
    expect(decisions.filter(r => r.ok && !r.already)).toHaveLength(1);
    expect(decisions.filter(r => r.ok && r.already)).toHaveLength(1);
    expect(await act({ token: v2.token, name: "Overwrite" })).toEqual({ ok: true, already: true });
    expect(submitLocal).toHaveBeenCalledTimes(1);
    const [saved] = await db.select().from(tables.customerOrderDocuments).where(eq(tables.customerOrderDocuments.id, v2.doc.id));
    expect(kind === "offer" ? saved.acceptedBy : saved.signedName).toBe(names[decisions.findIndex(r => r.ok && !r.already)]);
    expect((await flow.getCustomerOrder(order.id))?.status).toBe(kind === "offer" ? "accepted" : "proforma_signed");
  });

  it("rejects failed, undelivered, expired and revoked links", async () => {
    const { add } = await fixture("offer");
    for (const fields of [
      { sentAt: null }, { deliveryStatus: "failed" }, { validUntil: "2000-01-01" },
      { tokenExpiresAt: new Date(0) }, { tokenHash: null },
    ]) {
      const { token } = await add(fields);
      expect(await flow.getDocumentByToken(token)).toBeNull();
      expect((await flow.acceptOffer({ token, name: "Invalid" })).ok).toBe(false);
    }
  });

  it("keeps edits private even while a reopened order still has an old hash", async () => {
    const { order, add } = await fixture("offer");
    const { token } = await add();
    await db.update(tables.customerOrders).set({ status: "received" }).where(eq(tables.customerOrders.id, order.id));
    expect(await flow.getDocumentByToken(token)).toBeNull();
    expect((await flow.acceptOffer({ token, name: "Changed" })).ok).toBe(false);
  });

  it("two simultaneous offer sends leave exactly one usable token", async () => {
    const [order] = await db.insert(tables.customerOrders).values({
      reference: randomUUID(), customerName: "Example", customerEmail: "buyer@example.invalid",
    }).returning();
    const results = await Promise.all([1, 2].map(() => flow.sendOffer({
      orderId: order.id, amount: "0.00", actorId: randomUUID(),
    })));
    expect(results.every(r => r.ok && r.link)).toBe(true);
    const docs = await db.select().from(tables.customerOrderDocuments)
      .where(eq(tables.customerOrderDocuments.orderId, order.id));
    expect(docs).toHaveLength(2);
    const tokens = results.map(r => r.link!.split("/").pop()!);
    const active = await Promise.all(tokens.map(t => flow.getDocumentByToken(t)));
    expect(active.filter(Boolean)).toHaveLength(1);
    expect(active.filter(Boolean)[0]!.doc.id).toBe(docs.find(d => d.tokenHash !== null)?.id);
  });

  it.each(["offer", "proforma"] as const)("refuses an undecided late %s link after the order has advanced", async kind => {
    const { order, add } = await fixture(kind);
    const { token, doc } = await add();
    await db.update(tables.customerOrders).set({ status: kind === "offer" ? "accepted" : "proforma_signed" })
      .where(eq(tables.customerOrders.id, order.id));
    expect(await flow.getDocumentByToken(token)).toBeNull();
    expect(await flow.getCustomerOrderPdfForEmail(doc.id, order.customerEmail)).toBe(doc.pdfBase64);
  });

  it("a late offer send cannot reopen an accepted order", async () => {
    const { order, add } = await fixture("offer");
    const v1 = await add();
    const { submitLocal } = await import("./vds-mail");
    let entered!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    vi.mocked(submitLocal).mockImplementationOnce(async () => { entered(); await gate; return "late"; });
    const pending = flow.sendOffer({ orderId: order.id, amount: "0.00", actorId: randomUUID() });
    await started;
    expect(await flow.acceptOffer({ token: v1.token, name: "Buyer" })).toEqual({ ok: true, already: false });
    release();
    const late = await pending;
    expect(late).toMatchObject({ ok: false, sent: true, link: null });
    const rows = await db.select().from(tables.customerOrderDocuments)
      .where(eq(tables.customerOrderDocuments.orderId, order.id));
    expect(rows.find(row => row.id !== v1.doc.id)?.tokenHash).toBeNull();
    expect((await flow.getCustomerOrder(order.id))?.status).toBe("accepted");
    const proforma = await flow.sendProforma({ orderId: order.id, actorId: randomUUID() });
    expect(proforma.ok).toBe(true);
  });

  it("records one decision across operator and public channels and preserves the operator audit", async () => {
    const { order, add } = await fixture("offer");
    const { token } = await add();
    const { writeAudit } = await import("../db");
    const actorId = randomUUID();
    const result = await flow.recordOfferAcceptance({ orderId: order.id, actorId, customerName: "Caller", evidence: "Test record" });
    expect(result.ok).toBe(true);
    expect(writeAudit).toHaveBeenCalledWith(expect.objectContaining({ actorId, entityId: order.id,
      after: expect.objectContaining({ evidence: "Test record" }) }));
    expect(await flow.acceptOffer({ name: "Duplicate", token })).toEqual({ ok: true, already: true });
  });
});
