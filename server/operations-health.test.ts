import { afterEach, describe, expect, test, vi } from "vitest";
import { createOperationsMonitor } from "./operations-health";
import type { DatabaseHealth } from "./_core/health";

vi.mock("./_core/health", () => ({ databaseHealth: vi.fn() }));
afterEach(() => vi.useRealTimers());

function setup(probe = vi.fn<() => Promise<DatabaseHealth>>().mockResolvedValue({
  status: "ok", applied: 129, expected: 129,
  detail: "postgresql://fixture:secret@private.invalid/database",
})) {
  let current = 0;
  const monitor = createOperationsMonitor({
    probe,
    now: () => current,
    wall: () => new Date(Date.UTC(2026, 0, 1) + current),
    probeTtlMs: 15_000, probeWaitMs: 5_000,
  });
  return { monitor, probe, advance: (ms: number) => { current += ms; } };
}

describe("local operations health", () => {
  test("projects only finite aggregate fields; no driver detail, error details or connection string", async () => {
    const { monitor } = setup();
    expect(await monitor.snapshot()).toEqual({
      sampledAt: "2026-01-01T00:00:00.000Z",
      database: { status: "ok", applied: 129, expected: 129, checkedAt: "2026-01-01T00:00:00.000Z" },
      databaseChecks: { completed: 1, notReady: 0, observedMinutes: 1 },
    });
    expect((await monitor.snapshot()).databaseChecks).toEqual({ completed: 1, notReady: 0, observedMinutes: 1 });
    expect(JSON.stringify(await monitor.snapshot())).not.toMatch(/secret|postgres|private|detail/);
  });

  test("completed check outcomes cover current minute and previous 59 buckets; no previous process history", async () => {
    const { monitor, advance, probe } = setup();
    probe.mockResolvedValueOnce({ status: "unreachable" });
    expect((await monitor.snapshot()).databaseChecks).toEqual({ completed: 1, notReady: 1, observedMinutes: 1 });
    advance(59 * 60_000);
    expect((await monitor.snapshot()).databaseChecks).toEqual({ completed: 2, notReady: 1, observedMinutes: 60 });
    advance(60_000);
    expect((await monitor.snapshot()).databaseChecks).toEqual({ completed: 2, notReady: 0, observedMinutes: 60 });
    advance(60 * 60_000);
    expect((await monitor.snapshot()).databaseChecks).toEqual({ completed: 1, notReady: 0, observedMinutes: 60 });
    expect((await setup().monitor.snapshot()).databaseChecks).toEqual({ completed: 1, notReady: 0, observedMinutes: 1 });
  });

  test.each(["migrations_pending", "unconfigured", "unreachable"] as const)(
    "reports %s instead of claiming ready", async status => {
      const { monitor } = setup(vi.fn().mockResolvedValue({ status, applied: -1, expected: Infinity, detail: "hidden" }));
      const result = await monitor.snapshot();
      expect(result.database.status).toBe(status);
      expect(result.database).not.toHaveProperty("applied");
      expect(result.database).not.toHaveProperty("expected");
      expect(result.database).not.toHaveProperty("detail");
      expect(result.databaseChecks.completed).toBe(1);
      expect(result.databaseChecks.notReady).toBe(1);
    },
  );

  test("single-flight coalesces concurrent requests and bounds probe refresh rate", async () => {
    const { monitor, probe, advance } = setup();
    await Promise.all(Array.from({ length: 20 }, () => monitor.snapshot()));
    expect(probe).toHaveBeenCalledTimes(1);
    expect((await monitor.snapshot()).databaseChecks.completed).toBe(1);
    advance(14_999);
    expect((await monitor.snapshot()).database.checkedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(probe).toHaveBeenCalledTimes(1);
    advance(1);
    expect((await monitor.snapshot()).database.checkedAt).toBe("2026-01-01T00:00:15.000Z");
    expect(probe).toHaveBeenCalledTimes(2);
    expect((await monitor.snapshot()).databaseChecks.completed).toBe(2);
  });

  test("slow DB is unverified; no fanout after timeout and recovery when outstanding probe resolves", async () => {
    vi.useFakeTimers();
    let resolve!: (value: DatabaseHealth) => void;
    const probe = vi.fn<() => Promise<DatabaseHealth>>(() => new Promise(done => { resolve = done; }));
    const { monitor } = setup(probe);
    const first = monitor.snapshot();
    await vi.advanceTimersByTimeAsync(5_000);
    const timedOut = await first;
    expect(timedOut.database).toEqual({ status: "unverified", checkedAt: null });
    expect(timedOut.databaseChecks.completed).toBe(0);
    const next = monitor.snapshot();
    await vi.advanceTimersByTimeAsync(5_000);
    expect((await next).database.status).toBe("unverified");
    expect(probe).toHaveBeenCalledTimes(1);
    const waiting = monitor.snapshot();
    resolve({ status: "ok" });
    const recovered = await waiting;
    expect(recovered.database.status).toBe("ok");
    expect(recovered.databaseChecks).toMatchObject({ completed: 1, notReady: 0 });
  });

  test("unexpected probe rejection is unverified, not the raw exception", async () => {
    const { monitor } = setup(vi.fn().mockRejectedValue(new Error("driver-secret")));
    const result = await monitor.snapshot();
    expect(result.database).toEqual({ status: "unverified", checkedAt: null });
    expect(result.databaseChecks).toMatchObject({ completed: 1, notReady: 1 });
  });
});
