import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "./_core/db";
import { inventoryBalances, products, stockBulletinOptIns, stockBulletinRuns, stockBulletinSchedules } from "../drizzle/schema";
import {
  bulletinOptIn,
  bulletinProductUrl,
  bulletinSchedule,
  bulletinScope,
  bulletinSnapshot,
  filterBulletinRecipients,
  nextBulletinRun,
  type BulletinLocale,
  type BulletinOptIn,
  type BulletinSchedule,
  type BulletinScope,
  type BulletinSnapshot,
} from "@shared/stock-bulletin";

export type BulletinScheduleRow = {
  id: string;
  schedule: BulletinSchedule;
  scope: BulletinScope;
  enabled: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastSlotKey: string | null;
  lastError: string | null;
};

export type BulletinRunRow = {
  id: string;
  slotKey: string;
  generatedAt: string;
  subject: string;
  body: string;
  audience: number;
  sent: number;
  failed: number;
  trigger: string;
  status: string;
  error: string | null;
  cancelledAt: string | null;
  createdAt: string;
};

const iso = (value: Date | null | undefined) => (value ? value.toISOString() : null);

/** Liste des consentements (admin). */
export async function listBulletinOptIns(): Promise<BulletinOptIn[]> {
  const rows = await db.select().from(stockBulletinOptIns).orderBy(desc(stockBulletinOptIns.createdAt)).limit(2000);
  return rows.map((row) =>
    bulletinOptIn.parse({
      email: row.email,
      locale: row.locale,
      consentAt: row.consentAt.toISOString(),
      consentSource: row.consentSource,
      unsubscribedAt: iso(row.unsubscribedAt),
      excluded: row.excluded,
    }),
  );
}

/** Enregistre ou met à jour un consentement explicite. */
export async function saveBulletinOptIn(input: {
  email: string;
  locale: BulletinLocale;
  consentSource: string;
  excluded: boolean;
}): Promise<BulletinOptIn> {
  const email = input.email.trim().toLowerCase();
  const now = new Date();
  const [row] = await db
    .insert(stockBulletinOptIns)
    .values({
      email,
      locale: input.locale,
      consentAt: now,
      consentSource: input.consentSource,
      excluded: input.excluded,
    })
    .onConflictDoUpdate({
      // Drizzle's index target type omits SQL expressions; the migration uses
      // the same lower(email) unique index and this expression must stay intact.
      target: sql`lower(${stockBulletinOptIns.email})` as unknown as typeof stockBulletinOptIns.email,
      set: {
        locale: input.locale,
        consentSource: input.consentSource,
        excluded: input.excluded,
        unsubscribedAt: null,
        updatedAt: now,
      },
    })
    .returning();
  return bulletinOptIn.parse({
    email: row.email,
    locale: row.locale,
    consentAt: row.consentAt.toISOString(),
    consentSource: row.consentSource,
    unsubscribedAt: iso(row.unsubscribedAt),
    excluded: row.excluded,
  });
}

/** Désabonnement : conserve la preuve de consentement et date le retrait. */
export async function unsubscribeBulletin(email: string): Promise<boolean> {
  const result = await db
    .update(stockBulletinOptIns)
    .set({ unsubscribedAt: new Date(), updatedAt: new Date() })
    .where(sql`lower(${stockBulletinOptIns.email}) = ${email.trim().toLowerCase()}`)
    .returning({ id: stockBulletinOptIns.id });
  return result.length === 1;
}

/** Destinataires éligibles : consentants, non exclus, non désabonnés, dédupliqués. */
export async function listBulletinRecipients(): Promise<BulletinOptIn[]> {
  const rows = await db
    .select()
    .from(stockBulletinOptIns)
    .where(and(eq(stockBulletinOptIns.excluded, false), isNull(stockBulletinOptIns.unsubscribedAt)))
    .limit(5000);
  return filterBulletinRecipients(
    rows.map((row) =>
      bulletinOptIn.parse({
        email: row.email,
        locale: row.locale,
        consentAt: row.consentAt.toISOString(),
        consentSource: row.consentSource,
        unsubscribedAt: iso(row.unsubscribedAt),
        excluded: row.excluded,
      }),
    ),
  );
}

/** Instantané horodaté des stocks du périmètre choisi. Aucun prix. */
export async function buildBulletinSnapshot(
  scope: BulletinScope,
  origin: string,
  locale: BulletinLocale,
  now = new Date(),
): Promise<BulletinSnapshot> {
  const conditions = [eq(products.active, true)];
  if (scope.categories.length) {
    conditions.push(sql`${products.category} = ANY(${scope.categories})`);
  }
  if (scope.references.length) {
    conditions.push(sql`(${products.code} = ANY(${scope.references}) OR ${products.nsn} = ANY(${scope.references}))`);
  }
  const rows = await db
    .select({
      code: products.code,
      nsn: products.nsn,
      nameFr: products.nameFr,
      nameEn: products.nameEn,
      nameTr: products.nameTr,
      quantity: sql<number>`coalesce(sum(${inventoryBalances.quantity}), 0)::int`,
    })
    .from(products)
    .leftJoin(inventoryBalances, eq(inventoryBalances.productId, products.id))
    .where(and(...conditions))
    .groupBy(products.id, products.code, products.nsn, products.nameFr, products.nameEn, products.nameTr)
    .orderBy(products.code)
    .limit(5000);

  const nameFor = (row: { nameFr: string; nameEn: string | null; nameTr: string }) =>
    locale === "en" ? row.nameEn || row.nameFr : locale === "tr" ? row.nameTr || row.nameFr : row.nameFr;

  return bulletinSnapshot.parse({
    generatedAt: now.toISOString(),
    rows: rows.map((row) => ({
      code: row.code,
      nsn: row.nsn,
      name: nameFor(row),
      quantity: Number(row.quantity) || 0,
      url: bulletinProductUrl(origin, locale, row.code),
    })),
  });
}

/** Planification courante (une seule ligne). */
export async function readBulletinSchedule(): Promise<BulletinScheduleRow | null> {
  const [row] = await db.select().from(stockBulletinSchedules).orderBy(desc(stockBulletinSchedules.createdAt)).limit(1);
  if (!row) return null;
  const schedule = bulletinSchedule.parse({
    frequency: row.frequency,
    weekday: row.weekday ?? undefined,
    dayOfMonth: row.dayOfMonth ?? undefined,
    hourUtc: row.hourUtc,
  });
  const scope = bulletinScope.parse({
    categories: row.categories,
    references: row.references,
    showQuantities: row.showQuantities,
  });
  return {
    id: row.id,
    schedule,
    scope,
    enabled: row.enabled,
    nextRunAt: iso(row.nextRunAt),
    lastRunAt: iso(row.lastRunAt),
    lastSlotKey: row.lastSlotKey,
    lastError: row.lastError,
  };
}

/** Enregistre la planification et calcule la prochaine échéance. */
export async function saveBulletinSchedule(input: {
  schedule: BulletinSchedule;
  scope: BulletinScope;
  enabled: boolean;
  actorId: string;
  now?: Date;
}): Promise<BulletinScheduleRow> {
  const now = input.now ?? new Date();
  const nextRunAt = input.enabled ? nextBulletinRun(input.schedule, now) : null;
  const existing = await readBulletinSchedule();
  const values = {
    frequency: input.schedule.frequency,
    weekday: input.schedule.weekday ?? null,
    dayOfMonth: input.schedule.dayOfMonth ?? null,
    hourUtc: input.schedule.hourUtc,
    categories: input.scope.categories,
    references: input.scope.references,
    showQuantities: input.scope.showQuantities,
    enabled: input.enabled,
    nextRunAt,
    updatedBy: input.actorId,
    updatedAt: now,
  };
  if (existing) {
    await db.update(stockBulletinSchedules).set(values).where(eq(stockBulletinSchedules.id, existing.id));
  } else {
    await db.insert(stockBulletinSchedules).values(values);
  }
  return (await readBulletinSchedule())!;
}

/** Historique des envois. */
export async function listBulletinRuns(limit = 50): Promise<BulletinRunRow[]> {
  const rows = await db.select().from(stockBulletinRuns).orderBy(desc(stockBulletinRuns.createdAt)).limit(limit);
  return rows.map((row) => ({
    id: row.id,
    slotKey: row.slotKey,
    generatedAt: row.generatedAt.toISOString(),
    subject: row.subject,
    body: row.body,
    audience: row.audience,
    sent: row.sent,
    failed: row.failed,
    trigger: row.trigger,
    status: row.status,
    error: row.error,
    cancelledAt: iso(row.cancelledAt),
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Enregistre un envoi ; la clé de créneau unique empêche un double envoi. */
export async function recordBulletinRun(input: {
  slotKey: string;
  generatedAt: Date;
  subject: string;
  body: string;
  audience: number;
  sent: number;
  failed: number;
  trigger: "scheduled" | "manual" | "test";
  status: "sent" | "partial" | "failed" | "cancelled";
  error?: string | null;
  actorId?: string | null;
}): Promise<BulletinRunRow | null> {
  const [row] = await db
    .insert(stockBulletinRuns)
    .values({
      slotKey: input.slotKey,
      generatedAt: input.generatedAt,
      subject: input.subject,
      body: input.body,
      audience: input.audience,
      sent: input.sent,
      failed: input.failed,
      trigger: input.trigger,
      status: input.status,
      error: input.error ?? null,
      createdBy: input.actorId ?? null,
    })
    .onConflictDoNothing({ target: stockBulletinRuns.slotKey })
    .returning();
  if (!row) return null;
  return {
    id: row.id,
    slotKey: row.slotKey,
    generatedAt: row.generatedAt.toISOString(),
    subject: row.subject,
    body: row.body,
    audience: row.audience,
    sent: row.sent,
    failed: row.failed,
    trigger: row.trigger,
    status: row.status,
    error: row.error,
    cancelledAt: iso(row.cancelledAt),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Annule un envoi planifié (marque l'historique et désactive la planification). */
export async function cancelBulletinRun(id: string): Promise<boolean> {
  const result = await db
    .update(stockBulletinRuns)
    .set({ status: "cancelled", cancelledAt: new Date() })
    .where(and(eq(stockBulletinRuns.id, id), eq(stockBulletinRuns.status, "sent")))
    .returning({ id: stockBulletinRuns.id });
  return result.length === 1;
}

/** Marque la planification comme exécutée et calcule l'échéance suivante. */
export async function markBulletinScheduleRun(input: {
  id: string;
  slotKey: string;
  now: Date;
  error?: string | null;
}): Promise<void> {
  const current = await readBulletinSchedule();
  if (!current) return;
  const nextRunAt = current.enabled ? nextBulletinRun(current.schedule, input.now) : null;
  await db
    .update(stockBulletinSchedules)
    .set({
      lastRunAt: input.now,
      lastSlotKey: input.slotKey,
      lastError: input.error ?? null,
      nextRunAt,
      updatedAt: input.now,
    })
    .where(eq(stockBulletinSchedules.id, input.id));
}
