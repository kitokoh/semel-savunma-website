import { desc, eq, inArray, like, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { auditLog, integrationSettings } from "../drizzle/schema";
import { atomic, db } from "./_core/db";
import {
  communicationAudit, planInput, planState, planMode, planStatusInput,
  storedProcessDraft, type CommunicationAudit, type PlannedCommunication, type ProcessDraft, type ProcessDraftState,
} from "@shared/admin-communication";
import type { z } from "zod";

const entity = "admin.communication";
const prefix = "comm-plan:";
const limit = 50;
const storedPlan = planInput.extend({ status: planState, mode: planMode.optional() });
const schedulerKey = "comm-scheduler:state";
const guardKey = "comm-scheduler:rate";
const schedulerWindow = 15 * 60_000;
const scheduleFreshness = 24 * 60 * 60_000;

function finding(actorId: string | null, entry: CommunicationAudit, entityId?: string) {
  // Fixed validated enums/booleans, timestamps and opaque IDs only. No
  // message content, email address, recipient, password or provider key.
  return { actorId, entity, entityId, action: "communication." + entry.kind, after: communicationAudit.parse(entry) };
}
export async function auditCommunication(actorId: string, entry: CommunicationAudit, entityId?: string) {
  await db.insert(auditLog).values(finding(actorId, entry, entityId));
}

const trackedActions = ["mailbox.send", "quote.send", "quote.reply", "quote.proforma"] as const;

function trackedSend(row: { id: string; date: Date; action: string; actorEmail: string | null; after: unknown }) {
  const data = row.after && typeof row.after === "object" ? row.after as Record<string, unknown> : {};
  const recipient = row.action === "mailbox.send" && typeof data.to === "string" ? data.to.slice(0, 254) : null;
  const ok = typeof data.emailSent === "boolean" ? data.emailSent
    : typeof data.accepted === "boolean" ? data.accepted
    : row.action === "mailbox.send" ? true : null;
  return { id: row.id, date: row.date, action: row.action, actorEmail: row.actorEmail, recipient, ok };
}

export async function listCommunication() {
  const [plans, history, sends] = await Promise.all([
    db.select({ key: integrationSettings.provider, settings: integrationSettings.settings })
      .from(integrationSettings).where(like(integrationSettings.provider, prefix + "%"))
      .orderBy(desc(integrationSettings.updatedAt)).limit(limit),
    db.select({ id: auditLog.id, date: auditLog.createdAt, entry: auditLog.after })
      .from(auditLog).where(eq(auditLog.entity, entity))
      .orderBy(desc(auditLog.createdAt)).limit(limit),
    db.select({ id: auditLog.id, date: auditLog.createdAt, action: auditLog.action,
      actorEmail: auditLog.actorEmail, after: auditLog.after })
      .from(auditLog).where(inArray(auditLog.action, trackedActions))
      .orderBy(desc(auditLog.createdAt)).limit(30),
  ]);
  return {
    plans: plans.flatMap(({ key, settings }) => {
      const plan = storedPlan.safeParse(settings);
      return plan.success ? [{ id: key.slice(prefix.length), ...plan.data }] : [];
    }),
    history: history.flatMap(row => {
      const entry = communicationAudit.safeParse(row.entry);
      return entry.success ? [{ id: row.id, date: row.date, entry: entry.data }] : [];
    }),
    sends: sends.map(trackedSend),
  };
}

export async function createCommunicationPlan(input: z.infer<typeof planInput>, actorId: string): Promise<PlannedCommunication> {
  const id = randomUUID();
  const settings = storedPlan.parse({ ...input, status: "pending" });
  await atomic(d => [
    d.insert(integrationSettings).values({ provider: prefix + id, settings, updatedBy: actorId }),
    d.insert(auditLog).values(finding(actorId, { kind: "planned", ...input }, id)),
  ]);
  return { id, ...settings };
}

export async function changeCommunicationPlan(id: string, status: "done" | "cancelled", actorId: string) {
  // A single SQL statement atomically logs only a successful transition,
  // including with the HTTP DB driver and simultaneous button clicks.
  const event = finding(actorId, { kind: "planUpdated", id, status }, id);
  const result = await db.execute(sql`
    with changed as (
      update ${integrationSettings}
      set settings = jsonb_set(settings, '{status}', to_jsonb(${status}::text)),
          updated_by = ${actorId}, updated_at = now()
      where provider = ${prefix + id} and settings->>'status' = 'pending'
        and (${status} = 'cancelled' or coalesce(settings->>'mode','manual') = 'manual')
      returning provider
    )
    insert into ${auditLog} (actor_id, action, entity, entity_id, after)
    select ${event.actorId}::uuid, ${event.action}, ${event.entity}, ${id},
           ${JSON.stringify(event.after)}::jsonb
    from changed returning id
  `);
  return result.rows.length === 1;
}

export async function communicationSchedulerEnabled() {
  const [row] = await db.select({ settings: integrationSettings.settings }).from(integrationSettings)
    .where(eq(integrationSettings.provider,schedulerKey)).limit(1);
  return row?.settings.enabled === "true";
}

export async function setCommunicationScheduler(enabled: boolean, actorId: string) {
  const settings = { enabled: enabled ? "true" : "false" };
  await atomic(d => [
    d.insert(integrationSettings).values({ provider:schedulerKey, settings, updatedBy:actorId })
      .onConflictDoUpdate({ target:integrationSettings.provider, set:{ settings, updatedAt:new Date(), updatedBy:actorId } }),
    d.insert(auditLog).values(finding(actorId,{kind:"schedulerSwitch",enabled})),
  ]);
}

export async function planCommunicationProbe(dueAt: string, actorId: string): Promise<PlannedCommunication | undefined> {
  const id = randomUUID();
  const settings = storedPlan.parse({ dueAt, locale:"en", model:"internalCheck", channel:"adminNotice",
    mode:"transport", status:"pending" });
  const result = await db.execute(sql`
    with enabled as (
      select provider from ${integrationSettings}
      where provider = ${schedulerKey} and settings->>'enabled' = 'true'
      for share
    ), created as (
      insert into ${integrationSettings} (provider, settings, updated_by)
      select ${prefix + id}, ${JSON.stringify(settings)}::jsonb, ${actorId}::uuid from enabled
      returning provider
    ), logged as (
      insert into ${auditLog} (actor_id, action, entity, entity_id, after)
      select ${actorId}::uuid, 'communication.probePlanned', ${entity}, ${id},
             ${JSON.stringify({kind:"probePlanned",dueAt})}::jsonb
      from created
    ) select provider from created
  `);
  return result.rows.length === 1 ? { id, ...settings } : undefined;
}

export async function claimCommunicationProbe(now: Date) {
  const iso = now.toISOString();
  const lower = new Date(now.getTime() - scheduleFreshness).toISOString();
  // A row lock and durable rate permit serialize selection across processes.
  // Never select a manual plan, an expired date or a disabled scheduler.
  const result = await db.execute(sql`
    with enabled as (
      select provider from ${integrationSettings}
      where provider = ${schedulerKey} and settings->>'enabled' = 'true'
      for share
    ), candidate as (
      select provider from ${integrationSettings}
      where provider like ${prefix + "%"} and exists (select 1 from enabled)
        and settings->>'mode' = 'transport' and settings->>'status' = 'pending'
        and settings->>'model' = 'internalCheck' and settings->>'channel' = 'adminNotice'
        and settings->>'dueAt' between ${lower} and ${iso}
      order by settings->>'dueAt', provider
      limit 1 for update skip locked
    ), permit as (
      insert into ${integrationSettings} (provider, updated_at)
      select ${guardKey}, now() from candidate
      on conflict (provider) do update set updated_at = excluded.updated_at
      where integration_settings.updated_at <= now() - (${schedulerWindow}::integer * interval '1 millisecond')
      returning provider
    ), claimed as (
      update ${integrationSettings} as plan
      set settings = jsonb_set(plan.settings, '{status}', '"running"'::jsonb),
        updated_at = ${iso}::timestamptz
      from candidate, permit where plan.provider = candidate.provider
      returning plan.provider
    ), logged as (
      insert into ${auditLog} (action, entity, entity_id, after)
      select 'communication.probeClaimed', ${entity}, substr(provider,${prefix.length+1}),
        '{"kind":"probeClaimed"}'::jsonb from claimed
    ) select provider from claimed
  `);
  const row = result.rows[0];
  const id = planStatusInput.shape.id.safeParse(typeof row?.provider === "string" ? row.provider.slice(prefix.length) : "");
  return id.success ? id.data : undefined;
}

export async function finishCommunicationProbe(id: string, event: Extract<CommunicationAudit,{kind:"probeFinished"}>) {
  const entry = finding(null,event,id);
  const status = event.results ? "probeComplete" : "probeInterrupted";
  await db.execute(sql`
    with changed as (
      update ${integrationSettings}
      set settings = jsonb_set(settings, '{status}', to_jsonb(${status}::text)),
          updated_at = now()
      where provider = ${prefix+id}
        and settings->>'mode' = 'transport' and settings->>'status' = 'running'
      returning provider
    )
    insert into ${auditLog} (action, entity, entity_id, after)
    select ${entry.action}, ${entry.entity}, ${id}, ${JSON.stringify(entry.after)}::jsonb from changed
  `);
}

// Separate owner-scoped namespace: scheduler claims only comm-plan:% + transport mode.
// There is no date, active status, text or recipient. Retain a reset tombstone so
// a stale tab cannot replace a restored/cleared draft using an old revision.
const processDraftKey = (ownerId: string) => "comm-process-draft:" + ownerId;
export async function readCommunicationProcessDraft(ownerId: string): Promise<ProcessDraftState> {
  const result = await db.execute(sql`
    select settings from ${integrationSettings}
    where provider = ${processDraftKey(ownerId)} and updated_by = ${ownerId}::uuid
  `);
  if (result.rows.length === 0) return { draft: null, revision: null };
  return storedProcessDraft.parse(result.rows[0].settings);
}

export async function changeCommunicationProcessDraft(
  ownerId: string, expected: string | null, draft: ProcessDraft | null,
): Promise<ProcessDraftState | null> {
  const next = storedProcessDraft.parse({ revision: randomUUID(), draft });
  const key = processDraftKey(ownerId);
  const result = expected === null ? await db.execute(sql`
    insert into ${integrationSettings} (provider, settings, updated_by)
    values (${key}, ${JSON.stringify(next)}::jsonb, ${ownerId}::uuid)
    on conflict (provider) do nothing returning provider
  `) : await db.execute(sql`
    update ${integrationSettings}
    set settings = ${JSON.stringify(next)}::jsonb, updated_at = now()
    where provider = ${key} and updated_by = ${ownerId}::uuid
      and settings->>'revision' = ${expected}
    returning provider
  `);
  return result.rows.length === 1 ? next : null;
}
