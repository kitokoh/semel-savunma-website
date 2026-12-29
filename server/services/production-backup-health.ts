// Evidence from the local activity ledger only. A completed run is not
// independent proof of an offsite restore or of data integrity.
type Activity = {
  status: "running" | "success" | "failed" | "skipped" | "enabled" | "disabled";
  startedAt: Date;
  finishedAt: Date | null;
};
const HOUR = 3_600_000;
const MAX_SUCCESS_AGE = 36 * HOUR;
const MAX_RUNNING_AGE = 2 * HOUR;

function timeOf(value: Date | null | undefined, now: number) {
  const time = value instanceof Date ? value.getTime() : NaN;
  return Number.isFinite(time) && time <= now ? time : null;
}

export function reportedBackupHealth(
  enabled: boolean,
  latestExecution: Activity | undefined,
  latestSuccess: Activity | undefined,
  now = Date.now(),
) {
  const suppliedSuccess = latestExecution?.status === "success" ? latestExecution : latestSuccess;
  const successStart = timeOf(suppliedSuccess?.startedAt, now);
  const successFinish = timeOf(suppliedSuccess?.finishedAt, now);
  const lastReportedSuccessAt = suppliedSuccess?.status === "success"
    && successStart !== null && successFinish !== null && successFinish >= successStart
    ? suppliedSuccess.finishedAt : null;
  const startedAt = timeOf(latestExecution?.startedAt, now);
  const finishedAt = timeOf(latestExecution?.finishedAt, now);
  let state: "paused" | "missing" | "invalid" | "running" | "overdue" | "failed" | "skipped" | "stale" | "recent";
  if (!enabled) state = "paused";
  else if (!latestExecution) state = "missing";
  else if (startedAt === null) state = "invalid";
  else if (latestExecution.status === "running") {
    state = latestExecution.finishedAt !== null ? "invalid" : now - startedAt >= MAX_RUNNING_AGE ? "overdue" : "running";
  } else if (finishedAt === null || finishedAt < startedAt) state = "invalid";
  else if (latestExecution.status === "failed") state = "failed";
  else if (latestExecution.status === "skipped") state = "skipped";
  else if (latestExecution.status === "success") state = now - finishedAt >= MAX_SUCCESS_AGE ? "stale" : "recent";
  else state = "invalid";

  return {
    scope: "reported_activity_only" as const,
    state,
    lastReportedSuccessAt,
  };
}
