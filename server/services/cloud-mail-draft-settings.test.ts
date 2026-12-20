import { describe, expect, it, vi } from "vitest";
import { cloudMailDraftInput, generateCloudMailDraft } from "./cloud-mail-draft";
import { activeCloudDraftKey, activeCloudDraftRoute, cloudDraftSettingsStatus, updateCloudDraftSettings, updateCloudDraftSettingsInput } from "./cloud-mail-draft-settings";
import type { IntegrationConfig, IntegrationProvider, saveIntegration } from "./integration-settings";

vi.mock("./integration-settings", () => ({ readIntegration: vi.fn(), saveIntegration: vi.fn() }));

const env = { SEMEL_MAIL_DRAFT_OPENROUTER_FREE_ZDR: "true", SEMEL_MAIL_DRAFT_OPENROUTER_KEY: "sk-or-fake_only_environment" };
const currentKey = "sk-or-fake_only_database";
const replacementKey = "sk-or-fake_only_replacement";

function storage() {
  const rows = new Map<IntegrationProvider, IntegrationConfig>();
  return {
    rows,
    read: vi.fn(async (provider: IntegrationProvider): Promise<IntegrationConfig> =>
      rows.get(provider) ?? { provider, settings: {}, secret: null, updatedAt: null }),
    save: vi.fn(async (input: Parameters<typeof saveIntegration>[0]) => {
      const existing = rows.get(input.provider);
      const secret = input.clearSecret ? null : input.secret ?? existing?.secret ?? null;
      const row = { provider: input.provider, settings: input.settings, secret, updatedAt: new Date(0) };
      rows.set(input.provider, row);
      return { provider: row.provider, settings: row.settings, configured: Boolean(secret), updatedAt: row.updatedAt };
    }),
  };
}

const configured = { provider: "openrouter", action: "enable", key: currentKey, freeOnly: true, zeroRetention: true } as const;

describe("dedicated draft credential configuration", () => {
  it("requires both provider-side attestations and rejects arbitrary settings", () => {
    expect(updateCloudDraftSettingsInput.safeParse(configured).success).toBe(true);
    for (const value of [{ freeOnly: false }, { zeroRetention: false }, { provider: "openrouter/other" }, { key: "x".repeat(257) }, { url: "https://example.invalid/" }]) {
      expect(updateCloudDraftSettingsInput.safeParse({ ...configured, ...value }).success).toBe(false);
    }
  });

  it("uses environment credentials only until a dedicated dashboard row exists", async () => {
    const store = storage();
    expect(await activeCloudDraftKey("openrouter", store, env)).toBe(env.SEMEL_MAIL_DRAFT_OPENROUTER_KEY);
    expect((await cloudDraftSettingsStatus(store, env)).openrouter)
      .toEqual({ enabled: true, configured: true, source: "environment" });
    await updateCloudDraftSettings({ provider: "openrouter", action: "disable" }, "owner", store, env);
    expect(await activeCloudDraftKey("openrouter", store, env)).toBeNull();
    expect((await cloudDraftSettingsStatus(store, env)).openrouter)
      .toEqual({ enabled: false, configured: false, source: "admin" });
    await expect(updateCloudDraftSettings({ ...configured, key: undefined }, "owner", store, env)).rejects.toThrow("A dedicated provider key is required.");
    const transport = vi.fn<typeof fetch>();
    const draft = cloudMailDraftInput.parse({ provider: "openrouter", locale: "fr", notes: "Confirmer la réception.", externalConsent: true });
    await expect(generateCloudMailDraft(draft, env, transport, () => 50_000, null)).rejects.toMatchObject({ code: "disabled" });
    expect(transport).not.toHaveBeenCalled();
  });

  it("validates replacement keys, retains a disabled DB key and makes explicit removal durable", async () => {
    const store = storage();
    await expect(updateCloudDraftSettings({ ...configured, key: "gsk_fake_only_wrong_vendor" }, "owner", store, env)).rejects.toThrow();
    expect(store.save).not.toHaveBeenCalled();
    expect(await updateCloudDraftSettings(configured, "owner", store, env))
      .toEqual({ enabled: true, configured: true, source: "admin" });
    await updateCloudDraftSettings({ provider: "openrouter", action: "disable" }, "owner", store, env);
    expect((await cloudDraftSettingsStatus(store, env)).openrouter)
      .toEqual({ enabled: false, configured: true, source: "admin" });
    await updateCloudDraftSettings({ ...configured, key: undefined }, "owner", store, env);
    expect(await activeCloudDraftKey("openrouter", store, env)).toBe(currentKey);
    await updateCloudDraftSettings({ ...configured, key: replacementKey }, "owner", store, env);
    expect(await activeCloudDraftKey("openrouter", store, env)).toBe(replacementKey);
    const state = await updateCloudDraftSettings({ provider: "openrouter", action: "remove" }, "owner", store, env);
    expect(state).toEqual({ enabled: false, configured: false, source: "admin" });
    expect(await activeCloudDraftKey("openrouter", store, env)).toBeNull();
  });

  it("disables an unreadable record without reading or propagating its key", async () => {
    const store = storage();
    store.read.mockRejectedValueOnce(new Error("must not read existing invalid key before write"));
    // The first read is the status refresh, strictly after setting the override.
    await expect(updateCloudDraftSettings({ provider: "openrouter", action: "disable" }, "owner", store, env)).rejects.toThrow();
    expect(store.save).toHaveBeenCalledOnce();
    expect(store.save.mock.invocationCallOrder[0]).toBeLessThan(store.read.mock.invocationCallOrder[0]);
    expect(await activeCloudDraftKey("openrouter", store, env)).toBeNull();
  });
});

describe("Cloudflare and IBM configuration privacy", () => {
  it("requires matching fields, never exposes route IDs or keys in status, and remains off until enabled", async () => {
    const store = storage();
    const accountId = "0".repeat(32);
    const projectId = "1b6beed4-5200-4b70-9c1c-e9158abf69c0";
    const instanceCrn = "crn:v1:bluemix:public:pm-20:eu-de:a/" + accountId + ":5df183e4-7c0c-490b-999e-543227be0df1::";
    const fakeKey = "fake_to_verify_config_without_credentials";
    const groqKey = "gsk_already_saved_fixture_key";
    await updateCloudDraftSettings({ ...configured, provider: "groq", key: groqKey }, "owner", store, env);
    const fresh = await cloudDraftSettingsStatus(store, env);
    expect(fresh.cloudflare).toEqual({ configured: false, enabled: false, source: "none" });
    expect(fresh.ibm).toEqual({ configured: false, enabled: false, source: "none" });
    const cf = { provider: "cloudflare", action: "enable", key: fakeKey, freeOnly: true, zeroRetention: true, accountId } as const;
    const ibm = { ...cf, provider: "ibm", accountId: undefined, projectId, instanceCrn } as const;
    for (const expectedInvalid of [
      { ...cf, accountId: undefined }, { ...cf, endpoint: "https://bad.invalid" },
      { ...cf, projectId }, { ...ibm, instanceCrn: undefined }, { ...ibm, accountId },
      { ...ibm, instanceCrn: instanceCrn.replace("eu-de", "us-south") },
    ]) expect(updateCloudDraftSettingsInput.safeParse(expectedInvalid).success).toBe(false);
    const saved = { enabled: true, configured: true, source: "admin" };
    expect(await updateCloudDraftSettings(updateCloudDraftSettingsInput.parse(cf), "owner", store, env)).toEqual(saved);
    expect(await updateCloudDraftSettings(updateCloudDraftSettingsInput.parse(ibm), "owner", store, env)).toEqual(saved);
    expect(await activeCloudDraftRoute("ibm", store, env)).toEqual({ key: fakeKey, routing: { projectId, instanceCrn } });
    expect(await cloudDraftSettingsStatus(store, env)).toEqual({ ...fresh, cloudflare: saved, ibm: saved });
    await updateCloudDraftSettings({ provider: "ibm", action: "disable" }, "owner", store, env);
    expect(await activeCloudDraftRoute("ibm", store, env)).toBeNull();
    expect(await activeCloudDraftRoute("cloudflare", store, env)).toEqual({ key: fakeKey, routing: { accountId } });
    await updateCloudDraftSettings({ provider: "cloudflare", action: "remove" }, "owner", store, env);
    expect(await activeCloudDraftRoute("cloudflare", store, env)).toBeNull();
    expect(await activeCloudDraftRoute("groq", store, env)).toEqual({ key: groqKey, routing: {} });
    expect(await activeCloudDraftRoute("openrouter", store, env)).toEqual({ key: env.SEMEL_MAIL_DRAFT_OPENROUTER_KEY, routing: {} });
  });
});
