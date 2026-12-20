import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMock = vi.hoisted(() => ({
  values: vi.fn(),
  update: vi.fn(),
  returning: vi.fn(),
  limit: vi.fn(),
}));
vi.mock("../_core/env", () => ({ env: { jwtSecret: "SYNTHETIC_TEST_ONLY_INTEGRATION_ENCRYPTION_KEY" } }));
vi.mock("../_core/db", () => ({ db: {
  select: () => ({ from: () => ({ where: () => ({ limit: dbMock.limit }) }) }),
  insert: () => ({ values: dbMock.values }),
} }));

import { readIntegration, saveIntegration } from "./integration-settings";

const provider = "maildraft.groq" as const;
const key = "gsk_synthetic_only_storage_test";
const state = { provider, settings: { enabled: "true" }, configured: true, updatedAt: new Date(0) };

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.values.mockReturnValue({ onConflictDoUpdate: dbMock.update });
  dbMock.update.mockReturnValue({ returning: dbMock.returning });
  dbMock.returning.mockResolvedValue([state]);
});

describe("encrypted integration storage", () => {
  it("encrypts a dedicated key before any DB parameter and never returns it", async () => {
    const result = await saveIntegration({ provider, secret: key, settings: state.settings, updatedBy: "owner" });
    expect(result).toEqual(state);
    const row = dbMock.values.mock.calls[0][0];
    expect(row.secretCiphertext).toEqual(expect.any(String));
    expect(row.secretIv).toEqual(expect.any(String));
    expect(row.secretTag).toEqual(expect.any(String));
    expect(JSON.stringify(row)).not.toContain(key);
    expect(JSON.stringify(dbMock.update.mock.calls[0][0].set)).not.toContain(key);
    dbMock.limit.mockResolvedValueOnce([{ ...row, updatedAt: new Date(0) }]);
    expect((await readIntegration(provider)).secret).toBe(key);
  });

  it("keeps existing encryption fields on pause and clears them on removal without reading damaged data", async () => {
    await saveIntegration({ provider, settings: { enabled: "false" }, updatedBy: "owner" });
    expect(dbMock.update.mock.calls[0][0].set).not.toHaveProperty("secretCiphertext");
    await saveIntegration({ provider, settings: { enabled: "false" }, clearSecret: true, updatedBy: "owner" });
    expect(dbMock.update.mock.calls[1][0].set).toMatchObject({ secretCiphertext: null, secretIv: null, secretTag: null });
    expect(dbMock.limit).not.toHaveBeenCalled();
  });

  it("reports corrupted encrypted data as absent only on the dedicated tolerant read", async () => {
    const broken = { provider, settings: { enabled: "true" }, updatedAt: new Date(0), secretCiphertext: "x", secretIv: "x", secretTag: "x" };
    dbMock.limit.mockResolvedValue([broken]);
    await expect(readIntegration(provider)).rejects.toThrow();
    await expect(readIntegration(provider, { tolerateInvalidSecret: true })).resolves.toMatchObject({ updatedAt: broken.updatedAt, secret: null });
  });
});
