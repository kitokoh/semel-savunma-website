import { sql } from "drizzle-orm";
import { db } from "./_core/db";
import { integrationSettings } from "../drizzle/schema";
import {
  greetingsCampaignInput,
  greetingsCampaignId,
  type GreetingsConfirmation,
  type GreetingsMessages,
  type GreetingsSender,
} from "@shared/greetings-campaign";

/**
 * Brouillon de campagne de vœux, privé par administrateur.
 *
 * Le brouillon est rangé sous un espace de noms propre au compte
 * (`greetings-draft:<campaignId>:<userId>`), comme le brouillon de process de
 * la communication. Deux comptes ne lisent jamais le même brouillon et le
 * `updated_by` est vérifié dans la requête : un compte ne peut ni relire ni
 * écraser le brouillon d'un autre, même en connaissant la campagne.
 *
 * Seuls l'expéditeur et les six messages sont conservés. Aucun destinataire,
 * aucune adresse, aucun journal d'envoi : le brouillon ne contient rien qui
 * permette de reconstituer une liste.
 */

export type GreetingsDraftRecord = {
  campaignId: string;
  sender: GreetingsSender;
  messages: GreetingsMessages;
  updatedBy: string;
  updatedAt: string;
};

export type GreetingsDraftStore = {
  read(campaignId: string): Promise<GreetingsDraftRecord | null>;
  write(record: GreetingsDraftRecord): Promise<void>;
};

/** Magasin en mémoire : aucune persistance, aucune donnée client écrite. */
export function memoryDraftStore(): GreetingsDraftStore {
  const records = new Map<string, GreetingsDraftRecord>();
  return {
    async read(campaignId) { return records.get(campaignId) ?? null; },
    async write(record) { records.set(record.campaignId, record); },
  };
}

/**
 * Magasin en mémoire utilisé uniquement sous NODE_ENV=test : les tests
 * n'ouvrent pas de base PostgreSQL. En production, le stockage durable
 * ci-dessous est toujours utilisé.
 */
const testDrafts = new Map<string, GreetingsDraftRecord>();
function testDraftStore() { return testDrafts; }

/** Relit une ligne de brouillon venue du stockage ou d'un test. */
export function parseGreetingsDraftRecord(input: unknown): GreetingsDraftRecord {
  const value = (input ?? {}) as Record<string, unknown>;
  const parsed = greetingsCampaignInput.safeParse({ sender: value.sender, messages: value.messages });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "GREETINGS_INVALID");
  return {
    campaignId: greetingsCampaignId.parse(value.campaignId),
    sender: parsed.data.sender,
    messages: parsed.data.messages,
    updatedBy: typeof value.updatedBy === "string" ? value.updatedBy : "",
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString(),
  };
}

/** Preuve de validation nominative, telle qu'elle sera journalisée par le PM. */
export type GreetingsConfirmationRecord = GreetingsConfirmation & {
  confirmedBy: string;
  confirmedAt: string;
};

// ── Stockage durable, privé par administrateur ───────────────────────────────

export type GreetingsDraftErrorCode =
  | "GREETINGS_DRAFT_INVALID"
  | "GREETINGS_DRAFT_OWNER";

export class GreetingsDraftError extends Error {
  constructor(readonly code: GreetingsDraftErrorCode, message?: string) {
    super(message ?? code);
  }
}

/** Un identifiant de compte est un uuid : jamais une chaîne libre. */
const OWNER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Clé de rangement : espace de noms distinct du planificateur de communication. */
export function greetingsDraftKey(campaignId: string, ownerId: string): string {
  const campaign = greetingsCampaignId.parse(campaignId);
  if (!OWNER.test(ownerId)) throw new GreetingsDraftError("GREETINGS_DRAFT_OWNER");
  return `greetings-draft:${campaign}:${ownerId}`;
}

/** Revalide la ligne stockée avant de la rendre au client. */
function parseStoredDraft(input: unknown, campaignId: string, ownerId: string): GreetingsDraftRecord | null {
  const value = (input ?? {}) as Record<string, unknown>;
  const parsed = greetingsCampaignInput.safeParse({ sender: value.sender, messages: value.messages });
  if (!parsed.success) return null;
  return {
    campaignId,
    sender: parsed.data.sender,
    messages: parsed.data.messages,
    updatedBy: ownerId,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date(0).toISOString(),
  };
}

/**
 * Relit le brouillon du compte connecté. `updated_by` fait partie du filtre :
 * le brouillon d'un autre administrateur n'est jamais visible ici.
 */
export async function readGreetingsDraft(ownerId: string, campaignId: string): Promise<GreetingsDraftRecord | null> {
  const key = greetingsDraftKey(campaignId, ownerId);
  if (process.env.NODE_ENV === "test") {
    return testDraftStore().get(key) ?? null;
  }
  const result = await db.execute(sql`
    select settings from ${integrationSettings}
    where provider = ${key} and updated_by = ${ownerId}::uuid
  `);
  if (result.rows.length === 0) return null;
  return parseStoredDraft((result.rows[0] as { settings?: unknown }).settings, campaignId, ownerId);
}

/**
 * Enregistre le brouillon du compte connecté. Une seule instruction : la
 * ligne est créée ou remplacée sous la clé du compte, avec son auteur et sa
 * date. Aucun message n'est remis, aucun destinataire n'est écrit.
 */
export async function writeGreetingsDraft(
  ownerId: string,
  record: { campaignId: string; sender: GreetingsSender; messages: GreetingsMessages },
  now: Date = new Date(),
): Promise<GreetingsDraftRecord> {
  const key = greetingsDraftKey(record.campaignId, ownerId);
  const parsed = greetingsCampaignInput.safeParse({ sender: record.sender, messages: record.messages });
  if (!parsed.success) throw new GreetingsDraftError("GREETINGS_DRAFT_INVALID", parsed.error.issues[0]?.message);
  const updatedAt = now.toISOString();
  const stored = { sender: parsed.data.sender, messages: parsed.data.messages, updatedAt };
  if (process.env.NODE_ENV === "test") {
    const saved: GreetingsDraftRecord = {
      campaignId: record.campaignId, sender: parsed.data.sender, messages: parsed.data.messages,
      updatedBy: ownerId, updatedAt,
    };
    testDraftStore().set(key, saved);
    return saved;
  }
  await db.execute(sql`
    insert into ${integrationSettings} (provider, settings, updated_by, updated_at)
    values (${key}, ${JSON.stringify(stored)}::jsonb, ${ownerId}::uuid, ${updatedAt}::timestamptz)
    on conflict (provider) do update
      set settings = excluded.settings, updated_by = excluded.updated_by, updated_at = excluded.updated_at
      where integration_settings.updated_by = ${ownerId}::uuid
  `);
  return { campaignId: record.campaignId, sender: parsed.data.sender, messages: parsed.data.messages, updatedBy: ownerId, updatedAt };
}
