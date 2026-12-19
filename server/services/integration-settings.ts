import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { integrationSettings } from "../../drizzle/schema";
import { db } from "../_core/db";
import { env } from "../_core/env";

/**
 * Un fournisseur de messagerie (Resend, WhatsApp) — ou un fournisseur
 * d identité, préfixé par « oauth. » (oauth.google, oauth.facebook…).
 */
export type MessagingProvider = "resend" | "whatsapp" | "firebase";
export type IntegrationProvider = MessagingProvider | `oauth.${string}`;
export type IntegrationConfig = { provider: IntegrationProvider; settings: Record<string, string>; secret: string | null; updatedAt: Date | null };

function encryptionKey() {
  return createHash("sha256").update("semel-integration-secrets-v1:").update(env.jwtSecret).digest();
}

function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return { secretCiphertext: ciphertext.toString("base64"), secretIv: iv.toString("base64"), secretTag: cipher.getAuthTag().toString("base64") };
}

function decryptSecret(row: typeof integrationSettings.$inferSelect): string | null {
  if (!row.secretCiphertext || !row.secretIv || !row.secretTag) return null;
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(row.secretIv, "base64"));
  decipher.setAuthTag(Buffer.from(row.secretTag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(row.secretCiphertext, "base64")), decipher.final()]).toString("utf8");
}

export async function readIntegration(provider: IntegrationProvider): Promise<IntegrationConfig> {
  const [row] = await db.select().from(integrationSettings).where(eq(integrationSettings.provider, provider)).limit(1);
  if (!row) return { provider, settings: {}, secret: null, updatedAt: null };
  return { provider, settings: row.settings ?? {}, secret: decryptSecret(row), updatedAt: row.updatedAt };
}

export async function saveIntegration(input: { provider: IntegrationProvider; secret?: string; clearSecret?: boolean; settings: Record<string, string>; updatedBy: string }) {
  const current = await readIntegration(input.provider);
  const encrypted = input.clearSecret ? { secretCiphertext: null, secretIv: null, secretTag: null }
    : input.secret?.trim() ? encryptSecret(input.secret.trim())
    : current.secret ? undefined : { secretCiphertext: null, secretIv: null, secretTag: null };
  const [row] = await db.insert(integrationSettings).values({
    provider: input.provider, settings: input.settings, updatedBy: input.updatedBy,
    ...(encrypted ?? { secretCiphertext: undefined, secretIv: undefined, secretTag: undefined }),
  }).onConflictDoUpdate({
    target: integrationSettings.provider,
    set: { settings: input.settings, updatedBy: input.updatedBy, updatedAt: new Date(), ...(encrypted ?? {}) },
  }).returning();
  return { provider: row.provider as IntegrationProvider, settings: row.settings ?? {}, configured: Boolean(row.secretCiphertext), updatedAt: row.updatedAt };
}

export async function listIntegrationStatuses() {
  const providers: IntegrationProvider[] = ["resend", "whatsapp", "firebase"];
  const rows = await db.select().from(integrationSettings);
  return providers.map((provider) => {
    const row = rows.find((item) => item.provider === provider);
    return { provider, configured: Boolean(row?.secretCiphertext), settings: row?.settings ?? {}, updatedAt: row?.updatedAt ?? null };
  });
}
