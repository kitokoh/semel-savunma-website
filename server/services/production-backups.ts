import { TRPCError } from "@trpc/server";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { productionBackupActivity, productionBackupControl } from "../../drizzle/schema";
import { db } from "../_core/db";
import { reportedBackupHealth } from "./production-backup-health";

const READY_WINDOW_HOURS = 40;

export async function productionBackupStatus(canManage: boolean) {
  const [[control], activity, [latestExecution], [latestSuccess]] = await Promise.all([
    db.select().from(productionBackupControl).where(eq(productionBackupControl.id, 1)).limit(1),
    db.select().from(productionBackupActivity).orderBy(desc(productionBackupActivity.startedAt)).limit(50),
    // Independently of history pagination or repeated enable/pause toggles.
    db.select().from(productionBackupActivity)
      .where(inArray(productionBackupActivity.status, ["running", "success", "failed", "skipped"]))
      .orderBy(desc(productionBackupActivity.startedAt)).limit(1),
    db.select().from(productionBackupActivity)
      .where(eq(productionBackupActivity.status, "success"))
      .orderBy(desc(productionBackupActivity.startedAt)).limit(1),
  ]);
  const now = Date.now();
  const ready = Boolean(control?.ready && control.checkedAt && control.checkedAt.getTime() <= now &&
    now - control.checkedAt.getTime() < READY_WINDOW_HOURS * 3600_000);
  const enabled = control?.enabled ?? false;
  return { enabled, ready, checkedAt: control?.checkedAt ?? null, canManage, activity,
    executionHealth: reportedBackupHealth(enabled, latestExecution, latestSuccess, now) };
}

export async function setProductionBackupEnabled(enabled: boolean) {
  const result = await db.execute(sql`
    WITH changed AS (
      UPDATE production_backup_control
      SET enabled = ${enabled}
      WHERE id = 1
        AND enabled IS DISTINCT FROM ${enabled}
        AND (NOT ${enabled} OR (ready AND checked_at <= now() AND checked_at > now() - ${READY_WINDOW_HOURS} * interval '1 hour'))
      RETURNING enabled
    )
    INSERT INTO production_backup_activity (status, finished_at)
    SELECT CASE WHEN enabled THEN 'enabled' ELSE 'disabled' END, now() FROM changed
    RETURNING status
  `);
  if (result.rows.length === 0) {
    const status = await productionBackupStatus(false);
    if (status.enabled !== enabled) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "BACKUP_NOT_READY" });
  }
  return { enabled };
}
