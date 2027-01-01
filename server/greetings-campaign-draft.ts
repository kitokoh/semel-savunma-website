import {
  greetingsCampaignInput,
  greetingsCampaignId,
  type GreetingsConfirmation,
  type GreetingsMessages,
  type GreetingsSender,
} from "@shared/greetings-campaign";

/**
 * Consigne de raccordement — PM.
 *
 * Ce fichier ne contient AUCUN accès au réseau ni à la base : il définit la
 * forme du magasin de brouillons attendu par le routeur tRPC `greetings`
 * (server/greetings-campaign-router.ts) et un magasin en mémoire pour les
 * tests. Le raccordement à une table Drizzle et l'autorisation d'envoi réel
 * restent réservés au PM.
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
