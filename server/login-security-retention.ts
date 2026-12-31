import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "./_core/db";
import { auditLog } from "../drizzle/schema";
import { USER_ACTIVITY_RETENTION_DAYS } from "@shared/userActivity";

// Same long-lived application worker pattern as other server jobs.
// This housekeeping worker never records or transmits data.
export const LOGIN_EXPIRY_CADENCE_MS = 60 * 60_000;
export function createLoginRetentionWorker(expire: () => Promise<unknown>) {
  let running = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  async function run() {
    if (running) return "busy" as const;
    running = true;
    try {
      await expire();
      return "ok" as const;
    } catch {
      // No IDs, query details or bound values in diagnostics.
      console.warn("login.security.retention unavailable");
      return "error" as const;
    } finally {
      running = false;
    }
  }
  function start(enabled: boolean) {
    if (!enabled || timer) return;
    timer = setInterval(() => void run(), LOGIN_EXPIRY_CADENCE_MS);
    timer.unref();
    void run();
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = undefined;
  }
  return { run, start, stop };
}

// Only call the bounded expiration routine installed by the official migration.
// It uses the database clock; a caller cannot choose a cutoff or the affected rows.
export async function expireStorefrontActivity(source: Pick<typeof db, "execute"> = db) {
  await source.execute(sql`DELETE FROM public_activity_events WHERE created_at < now() - interval '30 days'`);
  await source.execute(sql`DELETE FROM public_activity_grants WHERE saved_at <= now() - interval '180 days'`);
}
const worker = createLoginRetentionWorker(async () => {
  await db.execute(sql`SELECT public.expire_login_security_events()`);
  await expireStorefrontActivity();
  const cutoff = new Date(Date.now() - USER_ACTIVITY_RETENTION_DAYS * 86_400_000);
  await db.delete(auditLog).where(and(eq(auditLog.entity, "auth"), lt(auditLog.createdAt, cutoff)));
});
export function startLoginRetentionWorker() {
  worker.start(process.env.NODE_ENV === "production");
}
