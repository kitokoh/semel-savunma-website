import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { integrationSettings } from "../drizzle/schema";
import { db } from "./_core/db";
import { readIntegration, saveIntegration } from "./services/integration-settings";
import { parseSentryDsn } from "./sentry-monitoring-envelope";

const provider = "monitoring.sentry";
const guard = "monitoring.sentry.budget";
export const sentryDailyCap = 30;
const cooldownMs = 5 * 60_000;

export async function sentryConfig() {
  const config = await readIntegration(provider, { tolerateInvalidSecret: true });
  return {
    enabled: config.settings.enabled === "true",
    revision: config.settings.revision,
    destination: config.secret ? parseSentryDsn(config.secret) : undefined,
  };
}

export async function saveSentryDsn(actorId: string, dsn: string | null) {
  // Replacing/clearing the destination always disarms delivery. The DSN is
  // encrypted using the existing vault and never returns from this function.
  await saveIntegration({
    provider, updatedBy: actorId, settings: { enabled: "false", revision: randomUUID() },
    ...(dsn === null ? { clearSecret: true } : { secret: dsn }),
  });
}

export async function setSentryEnabled(actorId: string, enabled: boolean) {
  if (!enabled) {
    await db.update(integrationSettings).set({
      settings: sql`jsonb_set(${integrationSettings.settings},'{enabled}','"false"'::jsonb)`, updatedAt: new Date(), updatedBy: actorId,
    }).where(eq(integrationSettings.provider, provider));
    return true;
  }
  const current = await sentryConfig();
  if (!current.destination || !current.revision) return false;
  const result = await db.execute(sql`
    update ${integrationSettings} set settings = jsonb_set(settings, '{enabled}', '"true"'::jsonb),
      updated_at = now(), updated_by = ${actorId}::uuid
    where provider = ${provider} and settings->>'revision' = ${current.revision}
    returning provider
  `);
  return result.rows.length === 1;
}

export async function takeSentryPermit(revision: string) {
  // One globally shared, atomic quota row, across workers and simultaneous
  // automatic/test paths. The quota is counted BEFORE transport, even if
  // HTTPS times out. Current config must still match the validated DSN.
  const permit = await db.execute(sql`
    with enabled as (
      select provider from ${integrationSettings}
      where provider = ${provider} and settings->>'enabled' = 'true'
        and settings->>'revision' = ${revision} and secret_ciphertext is not null
      for share
    ), utc as (
      select to_char(now() at time zone 'UTC', 'YYYY-MM-DD') as day
    )
    insert into ${integrationSettings} (provider, settings, updated_at)
    select ${guard}, jsonb_build_object('day',utc.day,'used','1'), now() from enabled, utc where true
    on conflict (provider) do update set
      settings = jsonb_build_object(
        'day',excluded.settings->>'day',
        'used',(case when integration_settings.settings->>'day' = excluded.settings->>'day'
          then (integration_settings.settings->>'used')::integer + 1 else 1 end)::text),
      updated_at = now()
    where integration_settings.updated_at <= now() - (${cooldownMs}::integer * interval '1 millisecond')
      and coalesce((integration_settings.settings->>'pauseUntil')::bigint,0) <= floor(extract(epoch from now()) * 1000)
      and (integration_settings.settings->>'day' <> excluded.settings->>'day'
        or (integration_settings.settings->>'used')::integer < ${sentryDailyCap})
    returning provider
  `);
  return permit.rows.length === 1;
}

export async function pauseSentryFor(milliseconds: number) {
  if (milliseconds <= 0) return;
  await db.execute(sql`
    update ${integrationSettings} set settings = jsonb_set(settings, '{pauseUntil}', to_jsonb(greatest(
      coalesce((settings->>'pauseUntil')::bigint,0),
      floor(extract(epoch from now()) * 1000)::bigint + ${milliseconds}::bigint)::text))
    where provider = ${guard}
  `);
}
