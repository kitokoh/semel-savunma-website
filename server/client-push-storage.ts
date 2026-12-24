import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "./_core/db";
import { users, pushSubscriptions as prefs, pushDevices, pushDispatches as log } from "../drizzle/schema";

export async function subscribed(userId: string) {
  const [row] = await db.select().from(prefs).where(eq(prefs.userId, userId));
  return row?.enabled ?? false;
}

export async function subscribe(userId: string, enabled: boolean) {
  await db.insert(prefs).values({ userId, enabled }).onConflictDoUpdate({
    target: prefs.userId, set: { enabled, updatedAt: sql`now()` },
  });
}

export async function audience(filter: { id: string } | { search: string }) {
  const condition = "id" in filter ? eq(users.id, filter.id) :
    or(ilike(users.name, "%"+filter.search+"%"), ilike(users.email, "%"+filter.search+"%"));
  return db.selectDistinct({ id: users.id, email: users.email, name: users.name, locale: users.locale })
    .from(users).innerJoin(prefs, eq(prefs.userId, users.id))
    .innerJoin(pushDevices, eq(pushDevices.userId, users.id))
    .where(and(condition, eq(users.role, "user"), eq(prefs.enabled, true), eq(pushDevices.app, "client")))
    .orderBy(users.email).limit(25);
}

export async function claim(input: typeof log.$inferInsert) {
  const rows = await db.insert(log).values(input).onConflictDoNothing().returning({ id: log.id });
  return rows.length === 1;
}

export async function finish(id: string, status: string, accepted: number, failed: number) {
  await db.update(log).set({ status, accepted, failed }).where(eq(log.id, id));
}

export function history() {
  return db.select({ entry: log, email: users.email }).from(log)
    .innerJoin(users, eq(users.id, log.recipient)).orderBy(desc(log.createdAt)).limit(30);
}
