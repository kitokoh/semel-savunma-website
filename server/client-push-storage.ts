import { and, asc, desc, eq, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "./_core/db";
import { products, users, pushSubscriptions as prefs, pushDevices, pushDispatches as log, clientNotificationReads } from "../drizzle/schema";
import { buildCommercialNotifications, isCommercialNotificationKey, type ClientInboxRow } from "./services/client-notifications";

export async function subscribed(userId: string) {
  const [row] = await db.select().from(prefs).where(eq(prefs.userId, userId));
  return row?.enabled ?? false;
}

export async function subscribe(userId: string, enabled: boolean) {
  await db.insert(prefs).values({ userId, enabled }).onConflictDoUpdate({
    target: prefs.userId, set: { enabled, updatedAt: sql`now()` },
  });
}

/** Consentement commercial explicite et révocable (#141). */
export async function setMarketingConsent(userId: string, consent: boolean) {
  await db.insert(prefs).values({
    userId, enabled: false, marketingConsent: consent,
    marketingConsentAt: consent ? sql`now()` : null,
  }).onConflictDoUpdate({
    target: prefs.userId,
    set: { marketingConsent: consent, marketingConsentAt: consent ? sql`now()` : null, updatedAt: sql`now()` },
  });
}

export async function marketingConsent(userId: string) {
  const [row] = await db.select({ consent: prefs.marketingConsent, at: prefs.marketingConsentAt })
    .from(prefs).where(eq(prefs.userId, userId));
  return { consent: row?.consent ?? false, at: row?.at ?? null };
}

export async function audience(filter: { id: string } | { search: string }) {
  const condition = "id" in filter ? eq(users.id, filter.id) :
    or(ilike(users.name, "%"+filter.search+"%"), ilike(users.email, "%"+filter.search+"%"));
  return db.selectDistinct({ id: users.id, email: users.email, name: users.name, locale: users.locale })
    .from(users).innerJoin(prefs, eq(prefs.userId, users.id))
    .innerJoin(pushDevices, eq(pushDevices.userId, users.id))
    .where(and(condition, eq(users.role, "user"), eq(prefs.enabled, true),
      eq(prefs.marketingConsent, true), eq(pushDevices.app, "client")))
    .orderBy(users.email).limit(25);
}

export async function claim(input: typeof log.$inferInsert) {
  const rows = await db.insert(log).values(input).onConflictDoNothing().returning({ id: log.id });
  return rows.length === 1;
}

export async function finish(id: string, status: string, accepted: number, failed: number) {
  await db.update(log).set({ status, accepted, failed }).where(eq(log.id, id));
}

export async function activeProduct(code: string) {
  const [row] = await db.select({ code: products.code }).from(products)
    .where(and(eq(products.active,true),eq(products.code,code))).limit(1);
  return Boolean(row);
}

export async function enqueue(input: {
  productCode?: string;
  id: string; recipients: string[]; title: string; body: string; scheduledAt: Date;
}, author: string) {
  // One INSERT: reusing the campaign ID conflicts on the first row and rolls back the whole batch.
  await db.insert(log).values(input.recipients.map((recipient, index) => ({
    id: index === 0 ? input.id : randomUUID(), campaignId: input.id,
    recipient, author, title: input.title, body: input.body, productCode: input.productCode,
    scheduledAt: input.scheduledAt, status: "scheduled",
  })));
}

export async function cancel(campaignId: string, author: string) {
  const rows = await db.update(log).set({status:"cancelled"}).where(and(
    eq(log.author, author), eq(log.campaignId, campaignId), eq(log.status, "scheduled"),
  )).returning({id:log.id});
  return rows.length;
}

export function scheduled() {
  return db.select({campaignId: log.campaignId, title: log.title, scheduledAt: log.scheduledAt,
    remaining: sql<number>`count(*)::int`})
    .from(log).where(eq(log.status, "scheduled"))
    .groupBy(log.campaignId, log.title, log.scheduledAt).orderBy(asc(log.scheduledAt));
}

export async function takeNext(now: Date) {
  const [next] = await db.select({id:log.id}).from(log)
    .where(and(eq(log.status, "scheduled"), lte(log.scheduledAt, now)))
    .orderBy(asc(log.scheduledAt), asc(log.id)).limit(1);
  if (!next) return;
  // Cancellation and concurrent workers compete on the same status transition.
  const [row] = await db.update(log).set({status:"pending"})
    .where(and(eq(log.id, next.id), eq(log.status, "scheduled"))).returning();
  return row;
}

/**
 * Appareils enregistrés, agrégés par application et par rôle (#75/#141).
 * Aucun jeton ni identifiant d'appareil n'est exposé : seulement des nombres.
 */
export function devices() {
  return db.select({
    app: pushDevices.app,
    role: users.role,
    count: sql<number>`count(*)::int`,
    lastSeen: sql<Date | null>`max(${pushDevices.updatedAt})`,
  }).from(pushDevices)
    .innerJoin(users, eq(users.id, pushDevices.userId))
    .groupBy(pushDevices.app, users.role)
    .orderBy(asc(pushDevices.app), asc(users.role));
}

export function history() {
  return db.select({ entry: log, email: users.email }).from(log)
    .innerJoin(users, eq(users.id, log.recipient)).orderBy(desc(log.createdAt)).limit(30);
}

export async function inbox(userId: string): Promise<ClientInboxRow[]> {
  const [pushRows, userRow] = await Promise.all([
    db.select({
      id: log.id, title: log.title, body: log.body,
      createdAt: log.createdAt, openedAt: log.openedAt, productCode: log.productCode,
    }).from(log).where(and(eq(log.recipient, userId), inArray(log.status, ["accepted", "partial"])))
      .orderBy(desc(log.createdAt)).limit(50),
    db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1),
  ]);
  const announcements: ClientInboxRow[] = pushRows.map((row) => ({
    ...row, kind: "announcement", dossierId: null, dossierReference: null,
    offerId: null, offerNumber: null, offerRevision: null, proformaId: null,
    itemCode: null, newDate: null, status: null,
  }));
  const commercial = userRow[0]?.email
    ? await buildCommercialNotifications({ userId, email: userRow[0].email }).catch(() => [])
    : [];
  return [...announcements, ...commercial]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 50);
}

export async function acknowledge(userId: string, id: string, event: "received" | "tap" | "read") {
  if (isCommercialNotificationKey(id)) {
    if (event === "received") return true;
    await db.insert(clientNotificationReads).values({ userId, notificationKey: id }).onConflictDoNothing();
    return true;
  }
  // A foreground callback can arrive before Firebase's response is persisted.
  // Keep the first timestamp across retries and multiple devices of the same user.
  const openedAt = sql`coalesce(${log.openedAt}, now())`;
  const receivedAt = sql`coalesce(${log.receivedAt}, now())`;
  const [row] = await db.update(log).set({
    receivedAt: event === "read" ? undefined : receivedAt,
    openedAt: event === "received" ? undefined : openedAt,
  }).where(and(eq(log.id, id), eq(log.recipient, userId),
    inArray(log.status, event === "read" ? ["accepted", "partial"] : ["pending", "accepted", "partial"])))
    .returning({ id: log.id });
  return Boolean(row);
}
