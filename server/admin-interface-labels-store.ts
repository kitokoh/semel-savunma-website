import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { auditLog, integrationSettings } from "../drizzle/schema";
import { db } from "./_core/db";
import { parseAdminLabelSettings, type AdminLabelChange, type AdminLabelLocale, type AdminLabelRestore } from "@shared/admin-interface-labels";

const namespace = (locale: AdminLabelLocale) => "admin.ui-labels:" + locale;
const entity = "admin.interface_label";
export async function readAdminInterfaceLabels(locale: AdminLabelLocale) {
  // Configuration for this namespace is first-party text only, not provider credentials.
  const [row] = await db.select({ settings: integrationSettings.settings })
    .from(integrationSettings).where(eq(integrationSettings.provider, namespace(locale))).limit(1);
  return parseAdminLabelSettings(row?.settings);
}

export async function saveAdminInterfaceLabel(input: AdminLabelChange, actorId: string) {
  const provider = namespace(input.locale);
  const revision = randomUUID();
  const entityId = input.locale + ":" + input.key;
  // Compare opaque revisions, not JavaScript-truncated SQL timestamps. Upsert
  // and audit are one statement: a stale confirmation cannot save or audit.
  const result = await db.execute(sql`
    with changed as (
      insert into ${integrationSettings} (provider, settings, updated_by, updated_at)
      select ${provider}, jsonb_build_object('revision', ${revision}::text, ${input.key}::text, ${input.value}::text),
        ${actorId}::uuid, now()
      where ${input.revision}::text is null or exists (
        select 1 from ${integrationSettings} where provider = ${provider}
      )
      on conflict (provider) do update
      set settings = integration_settings.settings || excluded.settings,
          updated_by = excluded.updated_by, updated_at = excluded.updated_at
      where integration_settings.settings->>'revision' is not distinct from ${input.revision}::text
      returning settings
    ), audited as (
      insert into ${auditLog} (actor_id, action, entity, entity_id)
      select ${actorId}::uuid, 'admin.interface_label.saved', ${entity}, ${entityId} from changed
    ) select settings from changed
  `);
  return result.rows.length === 1 ? parseAdminLabelSettings(result.rows[0].settings) : null;
}

export async function restoreAdminInterfaceLabel(input: AdminLabelRestore, actorId: string) {
  const revision = randomUUID();
  const entityId = input.locale + ":" + input.key;
  const result = await db.execute(sql`
    with changed as (
      update ${integrationSettings}
      set settings = (settings - ${input.key}::text) || jsonb_build_object('revision', ${revision}::text),
          updated_by = ${actorId}::uuid, updated_at = now()
      where provider = ${namespace(input.locale)} and settings->>'revision' = ${input.revision}
        and settings ? ${input.key}::text
      returning settings
    ), audited as (
      insert into ${auditLog} (actor_id, action, entity, entity_id)
      select ${actorId}::uuid, 'admin.interface_label.restored', ${entity}, ${entityId} from changed
    ) select settings from changed
  `);
  return result.rows.length === 1 ? parseAdminLabelSettings(result.rows[0].settings) : null;
}
