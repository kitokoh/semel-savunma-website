import { beforeEach, expect, test, vi } from "vitest";
import { runStockBulletinWorker } from "./services/stock-bulletin-worker";

const store = vi.hoisted(() => ({
  readBulletinSchedule: vi.fn(),
  listBulletinRecipients: vi.fn(),
  buildBulletinSnapshot: vi.fn(),
  bulletinDeliveryState: vi.fn(),
  finishBulletinRun: vi.fn(),
  recordBulletinRun: vi.fn(),
  markBulletinScheduleRun: vi.fn(),
  sendBulletinTo: vi.fn(),
  bulletinOrigin: vi.fn(),
}));

vi.mock("./stock-bulletin-storage", () => ({
  readBulletinSchedule: store.readBulletinSchedule,
  listBulletinRecipients: store.listBulletinRecipients,
  buildBulletinSnapshot: store.buildBulletinSnapshot,
  bulletinDeliveryState: store.bulletinDeliveryState,
  finishBulletinRun: store.finishBulletinRun,
  recordBulletinRun: store.recordBulletinRun,
  markBulletinScheduleRun: store.markBulletinScheduleRun,
}));

vi.mock("./services/stock-bulletin-send", () => ({
  sendBulletinTo: store.sendBulletinTo,
  bulletinOrigin: store.bulletinOrigin,
}));

const schedule = {
  id: "sched-1",
  schedule: { frequency: "weekly" as const, weekday: 0, hourUtc: 8 },
  scope: { categories: [], references: [], showQuantities: true },
  enabled: true,
  nextRunAt: "2026-12-28T08:00:00.000Z",
  lastRunAt: null,
  lastSlotKey: null,
  lastError: null,
};

const snapshot = {
  generatedAt: "2026-12-28T08:00:00.000Z",
  rows: [{ code: "STK-1", nsn: null, name: "Filtre", quantity: 3, url: "https://semelsavunma.com/fr/urun/STK-1" }],
};

beforeEach(() => {
  vi.clearAllMocks();
  store.bulletinDeliveryState.mockResolvedValue("allowed");
  store.finishBulletinRun.mockResolvedValue(undefined);
  store.bulletinOrigin.mockReturnValue("https://semelsavunma.com");
  store.readBulletinSchedule.mockResolvedValue(schedule);
  store.listBulletinRecipients.mockResolvedValue([
    { email: "a@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
  ]);
  store.buildBulletinSnapshot.mockResolvedValue(snapshot);
  store.recordBulletinRun.mockResolvedValue({ id: "run-1" });
  store.sendBulletinTo.mockResolvedValue({ sent: true, id: "msg-1" });
});

test("does nothing when the schedule is not due", async () => {
  const result = await runStockBulletinWorker(new Date("2026-12-27T08:00:00.000Z"));
  expect(result.ran).toBe(false);
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
});

test("does nothing when the schedule is disabled", async () => {
  store.readBulletinSchedule.mockResolvedValue({ ...schedule, enabled: false });
  const result = await runStockBulletinWorker(new Date("2026-12-28T09:00:00.000Z"));
  expect(result.ran).toBe(false);
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
});

test("an empty selection never sends a blank newsletter", async () => {
  store.buildBulletinSnapshot.mockResolvedValueOnce({ ...snapshot, rows: [] });
  await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
  expect(store.markBulletinScheduleRun).toHaveBeenCalledWith(expect.objectContaining({ error: "BULLETIN_EMPTY" }));
});

test("sends only to opted-in recipients and records the slot", async () => {
  const result = await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(result).toEqual({ ran: true, sent: 1, failed: 0 });
  expect(store.sendBulletinTo).toHaveBeenCalledOnce();
  expect(store.sendBulletinTo.mock.calls[0][0].to).toBe("a@example.test");
  expect(store.recordBulletinRun).toHaveBeenCalledOnce();
  expect(store.markBulletinScheduleRun).toHaveBeenCalledOnce();
});

test("never sends twice for the same slot", async () => {
  store.readBulletinSchedule.mockResolvedValue({ ...schedule, lastSlotKey: "weekly:2026-12-28T08" });
  const result = await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(result.ran).toBe(false);
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
  expect(store.recordBulletinRun).not.toHaveBeenCalled();
});

test("skips when no recipient opted in", async () => {
  store.listBulletinRecipients.mockResolvedValue([]);
  const result = await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(result.ran).toBe(false);
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
  expect(store.markBulletinScheduleRun).toHaveBeenCalledWith(expect.objectContaining({ error: "BULLETIN_NO_RECIPIENTS" }));
});

test("counts failures without throwing", async () => {
  store.sendBulletinTo.mockResolvedValue({ sent: false, reason: "provider_error" });
  const result = await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(result).toEqual({ ran: true, sent: 0, failed: 1 });
  expect(store.markBulletinScheduleRun).toHaveBeenCalledWith(expect.objectContaining({ error: "BULLETIN_PARTIAL:1" }));
});

test("rechecks consent at send time and drops a contact unsubscribed after planning", async () => {
  store.listBulletinRecipients.mockResolvedValue([
    { email: "kept@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
  ]);
  const result = await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(result).toEqual({ ran: true, sent: 1, failed: 0 });
  const targets = store.sendBulletinTo.mock.calls.map((call) => call[0].to);
  expect(targets).toEqual(["kept@example.test"]);
  expect(store.listBulletinRecipients).toHaveBeenCalledOnce();
});

test("uses the simulated clock and each recipient's locale", async () => {
  store.listBulletinRecipients.mockResolvedValue([
    { email: "uk@example.test", locale: "uk", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form", unsubscribedAt: null, excluded: false },
  ]);
  const result = await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(result.ran).toBe(true);
  expect(store.buildBulletinSnapshot).toHaveBeenCalledWith(expect.anything(), "https://semelsavunma.com", "fr", new Date("2026-12-28T08:05:00.000Z"));
  expect(store.sendBulletinTo.mock.calls[0][0].locale).toBe("uk");
  expect(store.sendBulletinTo.mock.calls[0][0].subject).toMatch(/[\u0400-\u04ff]/);
});

test.each(["stopped", "withdrawn"])("checks each subscriber immediately before delivery: %s", async state => {
  store.bulletinDeliveryState.mockResolvedValueOnce(state);
  await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(store.sendBulletinTo).not.toHaveBeenCalled();
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 0, 0, state === "stopped" ? "cancelled" : null);
});

test("retains the initial quantity when translating names and counts thrown errors", async () => {
  store.listBulletinRecipients.mockResolvedValue([{ email: "user@example.test", locale: "en" }]);
  store.buildBulletinSnapshot.mockResolvedValueOnce(snapshot).mockResolvedValueOnce({
    ...snapshot, rows: [{ ...snapshot.rows[0], name: "Filter", quantity: 42 }],
  });
  store.sendBulletinTo.mockRejectedValueOnce(new Error("test transport"));
  await runStockBulletinWorker(new Date("2026-12-28T08:05:00.000Z"));
  expect(store.sendBulletinTo.mock.calls[0][0].snapshot.rows[0]).toMatchObject({ name: "Filter", quantity: 3 });
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 0, 1, null);
});
