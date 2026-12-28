import { describe, expect, test } from "vitest";
import { reportedBackupHealth } from "./production-backup-health";

const now = Date.parse("2026-12-28T12:00:00Z");
const time = (hours: number) => new Date(now - hours * 3_600_000);
const success = { status: "success" as const, startedAt: time(2), finishedAt: time(1) };
const running = { status: "running" as const, startedAt: time(1), finishedAt: null };
const failed = { status: "failed" as const, startedAt: time(.5), finishedAt: time(.25) };
const skipped = { status: "skipped" as const, startedAt: time(.5), finishedAt: time(.25) };

describe("reported backup health (not restore proof)", () => {
  test("paused is distinct from success, but the last completed run remains visible", () => {
    expect(reportedBackupHealth(false, failed, success, now)).toMatchObject({
      state: "paused", lastReportedSuccessAt: success.finishedAt,
      scope: "reported_activity_only",
    });
  });
  test("enabled empty history alerts", () => {
    expect(reportedBackupHealth(true, undefined, undefined, now)).toMatchObject({
      state: "missing", lastReportedSuccessAt: null,
    });
  });
  test("later failure or skip overrides a recent reported success", () => {
    expect(reportedBackupHealth(true, failed, success, now)).toMatchObject({ state: "failed", lastReportedSuccessAt: success.finishedAt });
    expect(reportedBackupHealth(true, skipped, success, now).state).toBe("skipped");
  });
  test("running expires at two hours", () => {
    expect(reportedBackupHealth(true, running, success, now).state).toBe("running");
    expect(reportedBackupHealth(true, { ...running, startedAt: time(2) }, success, now).state).toBe("overdue");
  });
  test("success becomes stale at 36 hours, not falsely green", () => {
    expect(reportedBackupHealth(true, success, success, now).state).toBe("recent");
    const stale = { ...success, startedAt: time(37), finishedAt: time(36) };
    expect(reportedBackupHealth(true, stale, stale, now).state).toBe("stale");
  });
  test("future, invalid, missing or reversed timestamps never become success", () => {
    for (const malformed of [
      { ...success, finishedAt: time(-1) },
      { ...success, startedAt: time(-1) },
      { ...success, finishedAt: time(3) },
      { ...success, finishedAt: null },
      { ...success, finishedAt: new Date(NaN) },
    ]) {
      expect(reportedBackupHealth(true, malformed, malformed, now)).toMatchObject({
        state: "invalid", lastReportedSuccessAt: null,
      });
    }
    expect(reportedBackupHealth(true, { ...running, finishedAt: time(0) }, undefined, now).state).toBe("invalid");
  });
});
