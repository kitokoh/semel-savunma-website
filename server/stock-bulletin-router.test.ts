import { beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { stockBulletinRouter } from "./stock-bulletin-router";

const store = vi.hoisted(() => ({
  listBulletinOptIns: vi.fn(),
  listBulletinRecipients: vi.fn(),
  listBulletinRuns: vi.fn(),
  readBulletinSchedule: vi.fn(),
  saveBulletinSchedule: vi.fn(),
  saveBulletinOptIn: vi.fn(),
  unsubscribeBulletin: vi.fn(),
  buildBulletinSnapshot: vi.fn(),
  bulletinDeliveryState: vi.fn(),
  finishBulletinRun: vi.fn(),
  recordBulletinRun: vi.fn(),
  cancelBulletinRun: vi.fn(),
  sendBulletinTo: vi.fn(),
  bulletinOrigin: vi.fn(),
}));

vi.mock("./stock-bulletin-storage", () => ({
  listBulletinOptIns: store.listBulletinOptIns,
  listBulletinRecipients: store.listBulletinRecipients,
  listBulletinRuns: store.listBulletinRuns,
  readBulletinSchedule: store.readBulletinSchedule,
  saveBulletinSchedule: store.saveBulletinSchedule,
  saveBulletinOptIn: store.saveBulletinOptIn,
  unsubscribeBulletin: store.unsubscribeBulletin,
  buildBulletinSnapshot: store.buildBulletinSnapshot,
  bulletinDeliveryState: store.bulletinDeliveryState,
  finishBulletinRun: store.finishBulletinRun,
  recordBulletinRun: store.recordBulletinRun,
  cancelBulletinRun: store.cancelBulletinRun,
}));

vi.mock("./services/stock-bulletin-send", () => ({
  sendBulletinTo: store.sendBulletinTo,
  bulletinOrigin: store.bulletinOrigin,
}));

const adminId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const caller = (user: null | { id: string; role: string }) => stockBulletinRouter.createCaller({ user } as AppContext);
const superAdmin = () => caller({ id: adminId, role: "admin" });
const scope = { categories: [], references: [], showQuantities: true };
const snapshot = {
  generatedAt: "2026-12-26T12:00:00.000Z",
  rows: [{ code: "STK-1", nsn: null, name: "Filtre", quantity: 3, url: "https://semelsavunma.com/fr/urun/STK-1" }],
};

beforeEach(() => {
  vi.clearAllMocks();
  store.bulletinDeliveryState.mockResolvedValue("allowed");
  store.finishBulletinRun.mockResolvedValue(undefined);
  vi.stubEnv("SUPER_ADMIN_ID", adminId);
  store.bulletinOrigin.mockReturnValue("https://semelsavunma.com");
  store.buildBulletinSnapshot.mockResolvedValue(snapshot);
  store.listBulletinOptIns.mockResolvedValue([]);
  store.listBulletinRecipients.mockResolvedValue([]);
  store.listBulletinRuns.mockResolvedValue([]);
  store.readBulletinSchedule.mockResolvedValue(null);
});

test("entry point denies unauthenticated and regular users", async () => {
  await expect(caller(null).overview()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(caller({ id: adminId, role: "user" }).overview()).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("overview exposes opt-ins, recipients and schedule", async () => {
  store.listBulletinOptIns.mockResolvedValue([
    { email: "a@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
    { email: "b@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: "2026-12-10T10:00:00.000Z", excluded: false },
  ]);
  const result = await superAdmin().overview();
  expect(result.canManage).toBe(true);
  expect(result.recipients).toBe(1);
  expect(result.origin).toBe("https://semelsavunma.com");
});

test("preview returns snapshot and draft without sending", async () => {
  const result = await superAdmin().preview({ scope, locale: "fr" });
  expect(result.snapshot.rows).toHaveLength(1);
  expect(result.draft.body).toContain("STK-1");
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
});

test("exportXlsx returns a base64 workbook", async () => {
  const result = await superAdmin().exportXlsx({ scope, locale: "fr" });
  expect(result.filename).toMatch(/^semel-stock-\d+\.xlsx$/);
  expect(Buffer.from(result.base64, "base64").subarray(0, 2).toString("latin1")).toBe("PK");
  expect(result.rows).toBe(1);
});

test("send refuses when no recipient opted in", async () => {
  await expect(superAdmin().send({ scope, locale: "fr" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
});

test("an empty preview cannot turn into a real mailing", async () => {
  store.buildBulletinSnapshot.mockResolvedValueOnce({ ...snapshot, rows: [] });
  await expect(superAdmin().send({ scope, locale: "fr" })).rejects.toMatchObject({ message: "BULLETIN_EMPTY" });
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
});

test("send targets only opted-in recipients and records the run", async () => {
  store.listBulletinRecipients.mockResolvedValue([
    { email: "a@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
  ]);
  store.recordBulletinRun.mockResolvedValue({ id: "run-1" });
  store.sendBulletinTo.mockResolvedValue({ sent: true, id: "msg-1" });
  const result = await superAdmin().send({ scope, locale: "fr" });
  expect(result).toEqual({ sent: 1, failed: 0, test: false });
  expect(store.sendBulletinTo).toHaveBeenCalledOnce();
  expect(store.sendBulletinTo.mock.calls[0][0].to).toBe("a@example.test");
});

test("send test goes to a single address only", async () => {
  store.sendBulletinTo.mockResolvedValue({ sent: true, id: "msg-1" });
  const result = await superAdmin().send({ scope, locale: "fr", testTo: "test@example.test" });
  expect(result).toEqual({ sent: 1, failed: 0, test: true });
  expect(store.listBulletinRecipients).not.toHaveBeenCalled();
  expect(store.sendBulletinTo.mock.calls[0][0].to).toBe("test@example.test");
});

test("non super-admin cannot save schedule or send", async () => {
  const reader = caller({ id: "someone-else", role: "admin" });
  await expect(reader.saveSchedule({ schedule: { frequency: "weekly", weekday: 0, hourUtc: 8 }, scope, enabled: true }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(reader.send({ scope, locale: "fr" })).rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("manual send counts provider failures and never retries a slot already recorded", async () => {
  store.listBulletinRecipients.mockResolvedValue([
    { email: "a@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
    { email: "b@example.test", locale: "en", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
  ]);
  store.recordBulletinRun.mockResolvedValue({ id: "run-1" });
  store.sendBulletinTo.mockResolvedValueOnce({ sent: true, id: "msg-1" }).mockResolvedValueOnce({ sent: false, reason: "provider_error" });
  const result = await superAdmin().send({ scope, locale: "fr" });
  expect(result).toEqual({ sent: 1, failed: 1, test: false });
  expect(store.sendBulletinTo).toHaveBeenCalledTimes(2);
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 1, 1, null);

  store.recordBulletinRun.mockResolvedValue(null);
  await expect(superAdmin().send({ scope, locale: "fr" })).rejects.toMatchObject({ code: "CONFLICT", message: "BULLETIN_ALREADY_SENT" });
});

test("manual send checks recipients at call time and refuses when none remain", async () => {
  store.listBulletinRecipients.mockResolvedValue([]);
  await expect(superAdmin().send({ scope, locale: "fr" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  expect(store.recordBulletinRun).not.toHaveBeenCalled();
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
});

test("operator intro keeps the footer and cannot inject email headers", async () => {
  store.sendBulletinTo.mockResolvedValue({ sent: true });
  const input = { scope, locale: "en" as const, testTo: "tester@example.test", body: "Custom greeting", subject: "Available now" };
  await superAdmin().send(input);
  expect(store.sendBulletinTo.mock.calls[0][0].body).toMatch(/^Custom greeting[\s\S]+STOP/);
  await expect(superAdmin().send({ ...input, subject: "Stock\r\nCc: invalid@example.test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(store.sendBulletinTo).toHaveBeenCalledOnce();
});
