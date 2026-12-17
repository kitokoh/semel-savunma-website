import { TRPCError } from "@trpc/server";
import { desc, eq, sql } from "drizzle-orm";
import { productionBackupActivity, productionBackupControl } from "../../drizzle/schema";
import { db } from "../_core/db";

const READY_WINDOW_HOURS = 40;

export async function productionBackupStatus(canManage: boolean) {
  const [[control], activity] = await Promise.all([
    db.select().from(productionBackupControl).where(eq(productionBackupControl.id, 1)).limit(1),
    db.select().from(productionBackupActivity).orderBy(desc(productionBackupActivity.startedAt)).limit(50),
  ]);
  const ready = Boolean(control?.ready && control.checkedAt &&
    Date.now() - control.checkedAt.getTime() < READY_WINDOW_HOURS * 3600_000);
  return { enabled: control?.enabled ?? false, ready, checkedAt: control?.checkedAt ?? null, canManage, activity };
}

export async function setProductionBackupEnabled(enabled: boolean) {
  const result = await db.execute(sql`
    WITH changed AS (
      UPDATE production_backup_control
      SET enabled = ${enabled}
      WHERE id = 1
        AND enabled IS DISTINCT FROM ${enabled}
        AND (NOT ${enabled} OR (ready AND checked_at > now() - ${READY_WINDOW_HOURS} * interval '1 hour'))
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
