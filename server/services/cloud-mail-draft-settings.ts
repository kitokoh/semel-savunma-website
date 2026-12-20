import { z } from "zod";
import { cloudDraftKeyIsValid, cloudDraftProviders, envCloudDraftKey, type CloudDraftProvider } from "./cloud-mail-draft";
import { cloudflareAccountId, ibmInstanceCrn, ibmProjectId, readCloudDraftRouting, type CloudDraftRouting } from "./cloud-mail-draft-routes";
import { readIntegration, saveIntegration, type IntegrationConfig, type MailDraftIntegrationProvider } from "./integration-settings";

const provider = z.enum(cloudDraftProviders);
export const updateCloudDraftSettingsInput = z.discriminatedUnion("action", [
  z.strictObject({
    provider, action: z.literal("enable"), key: z.string().trim().max(256).optional(),
    freeOnly: z.literal(true), zeroRetention: z.literal(true),
    accountId: cloudflareAccountId.optional(),
    projectId: ibmProjectId.optional(),
    instanceCrn: ibmInstanceCrn.optional(),
  }),
  z.strictObject({ provider, action: z.literal("disable") }),
  z.strictObject({ provider, action: z.literal("remove") }),
]).refine(input => input.action !== "enable" || !!readCloudDraftRouting(input.provider, input),
  "Invalid provider routing.");
type Update = z.infer<typeof updateCloudDraftSettingsInput>;

const ids: Record<CloudDraftProvider, MailDraftIntegrationProvider> = {
  openrouter: "maildraft.openrouter", groq: "maildraft.groq", cloudflare: "maildraft.cloudflare", ibm: "maildraft.ibm",
};
type SettingsStatus = {
  enabled: boolean;
  configured: boolean;
  source: "admin" | "environment" | "none";
};

type SettingsStorage = { read: typeof readIntegration; save: typeof saveIntegration };
const storage: SettingsStorage = { read: readIntegration, save: saveIntegration };

export class CloudDraftConfigurationError extends Error {
  constructor() { super("A dedicated provider key is required."); }
}

export function resolveCloudDraftConfiguration(
  key: CloudDraftProvider, row: IntegrationConfig, env: NodeJS.ProcessEnv = process.env,
): { status: SettingsStatus; key: string | null; routing: CloudDraftRouting } {
  if (row.updatedAt === null) {
    const value = envCloudDraftKey(key, env);
    return { key: value ?? null, routing: {}, status: { enabled: !!value, configured: !!value, source: value ? "environment" : "none" } };
  }
  const configured = cloudDraftKeyIsValid(key, row.secret);
  const routing = readCloudDraftRouting(key, row.settings);
  const enabled = routing !== null && configured && row.settings.enabled === "true" && row.settings.freeOnly === "true" && row.settings.zeroRetention === "true";
  return {
    status: { enabled, configured, source: "admin" },
    key: enabled ? row.secret : null,
    routing: routing ?? {},
  };
}

export async function cloudDraftSettingsStatus(store = storage, env: NodeJS.ProcessEnv = process.env) {
  const get = async (provider: CloudDraftProvider) => {
    const row = await store.read(ids[provider], { tolerateInvalidSecret: true });
    return resolveCloudDraftConfiguration(provider, row, env).status;
  };
  const [openrouter, groq, cloudflare, ibm] = await Promise.all(cloudDraftProviders.map(get));
  return { openrouter, groq, cloudflare, ibm };
}

export async function activeCloudDraftRoute(provider: CloudDraftProvider, store = storage, env: NodeJS.ProcessEnv = process.env) {
  const row = await store.read(ids[provider], { tolerateInvalidSecret: true });
  const { key, routing } = resolveCloudDraftConfiguration(provider, row, env);
  return key ? { key, routing } : null;
}

export async function activeCloudDraftKey(provider: CloudDraftProvider, store = storage, env: NodeJS.ProcessEnv = process.env) {
  return (await activeCloudDraftRoute(provider, store, env))?.key ?? null;
}

export async function updateCloudDraftSettings(
  input: Update, updatedBy: string, store = storage, env: NodeJS.ProcessEnv = process.env,
): Promise<SettingsStatus> {
  const provider = ids[input.provider];
  if (input.action === "enable") {
    const routing = readCloudDraftRouting(input.provider, input);
    if (!routing) throw new CloudDraftConfigurationError();
    // Do not copy or revive an environment credential into the database.
    // Re-enabling without a new key is possible only for a retained DB key.
    const secret = input.key?.trim() || undefined;
    if (secret ? !cloudDraftKeyIsValid(input.provider, secret) : !cloudDraftKeyIsValid(
      input.provider, (await store.read(provider, { tolerateInvalidSecret: true })).secret,
    )) throw new CloudDraftConfigurationError();
    await store.save({
      provider, secret, settings: { ...routing, enabled: "true", freeOnly: "true", zeroRetention: "true" }, updatedBy,
    });
  } else {
    await store.save({ provider, clearSecret: input.action === "remove", settings: { enabled: "false" }, updatedBy });
  }
  const row = await store.read(provider, { tolerateInvalidSecret: true });
  return resolveCloudDraftConfiguration(input.provider, row, env).status;
}
