import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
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
  const rows = await db.select().from(stockBulletinOptIns).orderBy(desc(stockBulletinOptIns.createdAt));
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
  // Migration 0121 defines an expression index, not a column constraint.
  // Use one parameterized statement so concurrent confirmations remain atomic.
  const result = await db.execute(sql`
    INSERT INTO stock_bulletin_opt_ins (email, locale, consent_at, consent_source, excluded)
    VALUES (${email}, ${input.locale}, now(), ${input.consentSource}, ${input.excluded})
    ON CONFLICT (lower(email)) DO UPDATE SET
      locale = EXCLUDED.locale, consent_at = EXCLUDED.consent_at,
      consent_source = EXCLUDED.consent_source, excluded = EXCLUDED.excluded,
      unsubscribed_at = NULL, updated_at = now()
    RETURNING email, locale, consent_at, consent_source, excluded
  `);
  const row = result.rows[0];
  return bulletinOptIn.parse({
    email: row.email, locale: row.locale, consentSource: row.consent_source,
    consentAt: new Date(String(row.consent_at)).toISOString(),
    unsubscribedAt: null, excluded: row.excluded,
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

// Use exactly the same exclusions for the initial count and final SMTP handoff.
function bulletinAllowed(campaignId?: string) {
  const key = sql`lower(btrim(${stockBulletinOptIns.email}))`;
  return and(
    eq(stockBulletinOptIns.excluded, false),
    isNull(stockBulletinOptIns.unsubscribedAt),
    campaignId ? sql`EXISTS (SELECT 1 FROM prospect_contacts member WHERE
      member.campaign_id = ${campaignId}::uuid AND lower(btrim(member.email)) = ${key})` : undefined,
    sql`NOT EXISTS (SELECT 1 FROM prospect_suppressions s WHERE lower(btrim(s.email)) = ${key})`,
    sql`NOT EXISTS (SELECT 1 FROM prospect_contacts p WHERE lower(btrim(p.email)) = ${key}
      AND (p.qualification = 'do_not_contact' OR p.unsubscribed_at IS NOT NULL OR p.reply_outcome = 'not_interested'))`
  );
}

/** Destinataires éligibles : consentants, non exclus, non désabonnés, dédupliqués. */
export async function listBulletinRecipients(campaignId?: string): Promise<BulletinOptIn[]> {
  const rows = await db
    .select()
    .from(stockBulletinOptIns)
    .where(bulletinAllowed(campaignId))
    .orderBy(stockBulletinOptIns.id);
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
    conditions.push(inArray(products.category, scope.categories));
  }
  if (scope.references.length) {
    conditions.push(or(inArray(products.code, scope.references), inArray(products.nsn, scope.references),
      inArray(products.partNumber, scope.references), inArray(products.stockCode, scope.references))!);
  }
  const rows = await db
    .select({
      code: products.code,
      nsn: products.nsn,
      nameFr: products.nameFr,
      nameEn: products.nameEn,
      nameTr: products.nameTr,
      nameRu: products.nameRu,
      nameUk: products.nameUk,
      nameAr: products.nameAr,
      quantity: sql<number>`coalesce(sum(${inventoryBalances.quantity}), 0)::int`,
    })
    .from(products)
    .innerJoin(inventoryBalances, eq(inventoryBalances.productId, products.id))
    .where(and(...conditions))
    .groupBy(products.id, products.code, products.nsn, products.nameFr, products.nameEn, products.nameTr, products.nameRu, products.nameUk, products.nameAr)
    // Filter the net balance before pagination. An empty catalogue is a skipped mailing.
    .having(sql`coalesce(sum(${inventoryBalances.quantity}), 0) > 0`)
    .orderBy(products.code)
    .limit(10001);

  const nameFor = (row: (typeof rows)[number]) => ({
    fr: row.nameFr, en: row.nameEn, tr: row.nameTr, ar: row.nameAr, ru: row.nameRu, uk: row.nameUk,
  }[locale] || row.nameEn || row.nameFr);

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
    campaignId: row.campaignId ?? undefined,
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
    campaignId: input.scope.campaignId ?? null,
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
  status: "sending" | "sent" | "partial" | "failed" | "cancelled";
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

/** Check the current run and subscription immediately before each handoff. */
export async function bulletinDeliveryState(id: string, email: string, campaignId?: string) {
  const [row] = await db.select({
    status: stockBulletinRuns.status,
    eligible: stockBulletinOptIns.id,
  }).from(stockBulletinRuns).leftJoin(stockBulletinOptIns, and(
    eq(stockBulletinOptIns.email, email.trim().toLowerCase()),
    bulletinAllowed(campaignId),
  )).where(eq(stockBulletinRuns.id, id)).limit(1);
  if (row?.status !== "sending") return "stopped" as const;
  return row.eligible ? "allowed" as const : "withdrawn" as const;
}

export async function finishBulletinRun(
  id: string, sent: number, failed: number, stop: "cancelled" | "interrupted" | null,
) {
  const status = stop === "cancelled" || (!stop && !sent && !failed) ? "cancelled"
    : failed || stop ? (sent ? "partial" : "failed") : "sent";
  await db.update(stockBulletinRuns).set({
    sent, failed,
    status: sql`case when ${stockBulletinRuns.cancelledAt} is not null then 'cancelled' else ${status} end`,
    error: stop === "interrupted" ? "BULLETIN_INTERRUPTED" : failed ? "BULLETIN_DELIVERY_FAILED" : null,
  }).where(and(eq(stockBulletinRuns.id, id), inArray(stockBulletinRuns.status, ["sending", "cancelled"])));
}

export async function cancelBulletinRun(id: string): Promise<boolean> {
  const result = await db.update(stockBulletinRuns)
    .set({ status: "cancelled", cancelledAt: new Date() })
    .where(and(eq(stockBulletinRuns.id, id), eq(stockBulletinRuns.status, "sending")))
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
