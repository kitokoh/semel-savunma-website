import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { integrationSettings } from "../drizzle/schema";
import { db } from "./_core/db";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import { readIntegration, saveIntegration } from "./services/integration-settings";
import {
  isPosthogHealthRegion, isPosthogProjectKey, makePosthogHeartbeat, posthogHealthMayRun,
  POSTHOG_HEALTH_CONSENT, sendPosthogHeartbeat,
  type PostHogHealthStatus, type PulseResult,
} from "./services/posthog-health";

const provider = "monitoring.posthog" as const;
// Separate state: rotation or removal of credentials never resets the budget.
const leaseProvider = "monitoring.posthog.heartbeat-lease";
const leaseRow = eq(integrationSettings.provider, leaseProvider);
const providerRow = eq(integrationSettings.provider, provider);
const settingsCol = integrationSettings.settings;
const utcSlot = sql`floor(extract(epoch from statement_timestamp()) / 3600)::bigint`;
const currentHourSettings = sql<Record<string, string>>`jsonb_build_object(
  'slot', (${utcSlot})::text, 'result', 'attempted',
  'at', to_char(statement_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))`;

async function claim(): Promise<string | undefined> {
  // A single Postgres row serializes instances/restarts. A malformed, future
  // or already occupied slot does not send, and slots are never backfilled.
  const [claimed] = await db.insert(integrationSettings)
    .values({ provider: leaseProvider, settings: currentHourSettings })
    .onConflictDoUpdate({
      target: integrationSettings.provider,
      set: { settings: currentHourSettings },
      setWhere: sql`case when (${settingsCol}->>'slot') ~ '^[0-9]{1,10}$'
         then (${settingsCol}->>'slot')::bigint < (${utcSlot}) else false end`,
    }).returning({ settings: integrationSettings.settings });
  return claimed?.settings.slot;
}

async function finish(slot: string, result: PulseResult) {
  await db.update(integrationSettings)
    .set({ settings: sql`${settingsCol} || jsonb_build_object('result', ${result}::text)` })
    .where(and(leaseRow, sql`${settingsCol}->>'slot' = ${slot}`));
}

const readConfig = () => readIntegration(provider, { tolerateInvalidSecret: true });

async function readEnabled() {
  const { settings, secret } = await readConfig();
  if (settings.enabled !== "true" || settings.consent !== POSTHOG_HEALTH_CONSENT ||
      !isPosthogHealthRegion(settings.region) || !z.uuid().safeParse(settings.revision).success || !isPosthogProjectKey(secret)) return undefined;
  return { region: settings.region, projectKey: secret };
}

export const runPosthogHealthWorker = makePosthogHeartbeat({
  permitted: posthogHealthMayRun,
  readEnabled, claim, finish, send: sendPosthogHeartbeat,
});

let timer: ReturnType<typeof setInterval> | undefined;
export function startPosthogHealthWorker() {
  if (timer || !posthogHealthMayRun()) return;
  timer = setInterval(() => void runPosthogHealthWorker(), 60_000);
  timer.unref();
}

const pulseStatus = z.enum(["attempted", "http_accepted", "not_confirmed", "cancelled"]);

async function status(): Promise<PostHogHealthStatus> {
  const config = await readConfig();
  const [lease] = await db.select({ settings: integrationSettings.settings })
    .from(integrationSettings).where(leaseRow).limit(1);
  const result = pulseStatus.safeParse(lease?.settings.result);
  const at = z.iso.datetime().safeParse(lease?.settings.at);
  const revision = z.uuid().safeParse(config.settings.revision);
  return {
    configured: isPosthogProjectKey(config.secret),
    enabled: config.settings.enabled === "true" && config.settings.consent === POSTHOG_HEALTH_CONSENT,
    permitted: posthogHealthMayRun(),
    region: isPosthogHealthRegion(config.settings.region) ? config.settings.region : "eu",
    revision: revision.success ? revision.data : null,
    last: result.success && at.success ? { at: at.data, result: result.data } : null,
  };
}

const configureInput = z.object({
  region: z.enum(["eu", "us"]),
  projectKey: z.string().trim().max(124).refine(isPosthogProjectKey).optional(),
  clearKey: z.boolean().optional(),
}).strict().refine(input => !(input.projectKey && input.clearKey));

const enableInput = z.discriminatedUnion("enabled", [
  z.object({ enabled: z.literal(false) }).strict(),
  z.object({ enabled: z.literal(true), revision: z.uuid(), confirmFreeWithoutBilling: z.literal(true), confirmDiscardIp: z.literal(true) }).strict(),
]);

function error(code: "PRECONDITION_FAILED" | "SERVICE_UNAVAILABLE" | "CONFLICT") {
  return new TRPCError({ code, message: "POSTHOG_HEALTH_" + code });
}

export const posthogMonitoringRouter = router({
  status: adminProcedure.query(async ({ ctx }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    try { return { ...(await status()), canManage: isSuperAdmin(ctx.user.id) }; }
    catch { throw error("SERVICE_UNAVAILABLE"); }
  }),
  configure: superAdminProcedure.input(configureInput).mutation(async ({ input, ctx }) => {
    try {
      await saveIntegration({
        provider, settings: { region: input.region, enabled: "false", revision: randomUUID() },
        updatedBy: ctx.user.id, secret: input.projectKey, clearSecret: input.clearKey,
      });
      return { saved: true as const, enabled: false as const };
    } catch { throw error("SERVICE_UNAVAILABLE"); }
  }),
  setEnabled: superAdminProcedure.input(enableInput).mutation(async ({ input, ctx }) => {
    if (!input.enabled) {
      try {
        await db.update(integrationSettings).set({
          settings: sql`(${settingsCol} - 'consent') || jsonb_build_object('enabled','false','revision',${randomUUID()}::text)`,
          updatedAt: new Date(), updatedBy: ctx.user.id,
        }).where(providerRow);
        return { enabled: false as const };
      } catch { throw error("SERVICE_UNAVAILABLE"); }
    }
    if (!posthogHealthMayRun()) throw error("PRECONDITION_FAILED");
    let config;
    try { config = await readConfig(); }
    catch { throw error("SERVICE_UNAVAILABLE"); }
    if (!isPosthogProjectKey(config.secret) || !isPosthogHealthRegion(config.settings.region))
      throw error("PRECONDITION_FAILED");
    if (config.settings.revision !== input.revision) throw error("CONFLICT");
    let edited;
    try {
      [edited] = await db.update(integrationSettings).set({
        // Rotate on every state change. Postgres timestamps are not safe CAS
        // tokens: their microsecond precision is truncated by JavaScript Date.
        settings: { region: config.settings.region, revision: randomUUID(), enabled: "true", consent: POSTHOG_HEALTH_CONSENT },
        updatedAt: new Date(), updatedBy: ctx.user.id,
      }).where(and(providerRow, sql`${settingsCol}->>'revision' = ${input.revision}`))
        .returning({ provider: integrationSettings.provider });
    } catch { throw error("SERVICE_UNAVAILABLE"); }
    if (!edited) throw error("CONFLICT");
    return { enabled: true as const };
  }),
});
