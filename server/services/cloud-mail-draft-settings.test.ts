import { describe, expect, it, vi } from "vitest";
import { cloudMailDraftInput, generateCloudMailDraft } from "./cloud-mail-draft";
import { activeCloudDraftKey, cloudDraftSettingsStatus, updateCloudDraftSettings, updateCloudDraftSettingsInput } from "./cloud-mail-draft-settings";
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
