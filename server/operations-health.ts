import { performance } from "node:perf_hooks";
import { databaseHealth, type DatabaseHealth } from "./_core/health";

const WINDOW_MINUTES = 60;
const PROBE_TTL_MS = 15_000;
const PROBE_WAIT_MS = 5_000;

export type LocalDatabaseHealth = {
  status: DatabaseHealth["status"] | "unverified";
  applied?: number;
  expected?: number;
  checkedAt: string | null;
};

export type OperationsHealth = {
  sampledAt: string;
  database: LocalDatabaseHealth;
  databaseChecks: { completed: number; notReady: number; observedMinutes: number };
};

const unknownDatabase = (): LocalDatabaseHealth => ({ status: "unverified", checkedAt: null });
const safeCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function projectDatabaseHealth(result: DatabaseHealth, checkedAt: string): LocalDatabaseHealth {
  const { status, applied, expected } = result;
  if (!["ok", "unconfigured", "unreachable", "migrations_pending"].includes(status))
    return unknownDatabase();
  // Never return the driver's detail, SQL, connection strings or exception.
  return {
    status, checkedAt,
    ...(safeCount(applied) ? { applied } : {}),
    ...(safeCount(expected) ? { expected } : {}),
  };
}

/**
 * Fixed-size, process-local aggregate; retains no request paths, identities,
 * payloads, exception text, per-event timestamps, or destination information.
 * Counts only this panel’s completed DB probes, in the current minute
 * bucket and previous 59. A cached or concurrent read is not another probe.
 */
export function createOperationsMonitor({
  probe = databaseHealth, now = () => performance.now(), wall = () => new Date(),
  probeTtlMs = PROBE_TTL_MS, probeWaitMs = PROBE_WAIT_MS,
}: {
  probe?: () => Promise<DatabaseHealth>;
  now?: () => number;
  wall?: () => Date;
  probeTtlMs?: number;
  probeWaitMs?: number;
} = {}) {
  const started = now();
  const bins = Array.from({ length: WINDOW_MINUTES }, () => ({ minute: -1, completed: 0, notReady: 0 }));
  let cached: { at: number; result: LocalDatabaseHealth } | undefined;
  let running: Promise<LocalDatabaseHealth> | undefined;
  const minute = () => Math.floor(Math.max(0, now() - started) / 60_000);

  function observeDatabaseCheck(result: LocalDatabaseHealth): void {
    const current = minute();
    const bin = bins[current % WINDOW_MINUTES];
    if (bin.minute !== current) {
      bin.minute = current;
      bin.completed = 0;
      bin.notReady = 0;
    }
    bin.completed = Math.min(Number.MAX_SAFE_INTEGER, bin.completed + 1);
    if (result.status !== "ok") bin.notReady = Math.min(Number.MAX_SAFE_INTEGER, bin.notReady + 1);
  }

  async function readiness(): Promise<LocalDatabaseHealth> {
    if (cached && now() - cached.at < probeTtlMs) return cached.result;
    // The existing DB probe is read-only. Coalesce refreshes and do not
    // launch another probe while one is outstanding, even after UI timeout.
    if (!running) {
      running = Promise.resolve().then(probe)
        .then(result => projectDatabaseHealth(result, wall().toISOString()))
        .catch(unknownDatabase)
        .then(result => {
          observeDatabaseCheck(result);
          cached = { at: now(), result };
          return result;
        }).finally(() => { running = undefined; });
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        running,
        new Promise<LocalDatabaseHealth>(resolve => {
          timer = setTimeout(() => resolve(unknownDatabase()), probeWaitMs);
        }),
      ]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async function snapshot(): Promise<OperationsHealth> {
    const database = await readiness();
    const current = minute();
    const recent = bins.filter(bin => bin.minute >= 0 && bin.minute <= current && bin.minute > current - WINDOW_MINUTES);
    const sum = (key: "completed" | "notReady") => recent.reduce((total, bin) =>
      Math.min(Number.MAX_SAFE_INTEGER, total + bin[key]), 0);
    return {
      sampledAt: wall().toISOString(),
      database,
      databaseChecks: { completed: sum("completed"), notReady: sum("notReady"), observedMinutes: Math.min(WINDOW_MINUTES, current + 1) },
    };
  }

  return { snapshot };
}

const monitor = createOperationsMonitor();
export const operationsHealth = monitor.snapshot;
