import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { integrationSettings } from "../../drizzle/schema";
import { db } from "../_core/db";
import { env } from "../_core/env";
import { normalizeMailboxSignature, type MailboxSignatureAccount, type MailboxSignatureRecord } from "@shared/mailboxSignatures";

/**
 * Un fournisseur de messagerie (Resend, WhatsApp) — ou un fournisseur
 * d identité, préfixé par « oauth. » (oauth.google, oauth.facebook…).
 */
export type MessagingProvider = "resend" | "whatsapp" | "firebase";
export type MailDraftIntegrationProvider = "maildraft.openrouter" | "maildraft.groq" | "maildraft.cloudflare" | "maildraft.ibm" | "maildraft.editorial";
export type IntegrationProvider = MessagingProvider | MailDraftIntegrationProvider | "catalogue.openai" | "openrouter" | "monitoring.sentry" | "monitoring.posthog" | "efatura" | `oauth.${string}` | "trade.company" | `trade.signer.${string}`;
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

export async function readIntegration(provider: IntegrationProvider, options?: { tolerateInvalidSecret: boolean }): Promise<IntegrationConfig> {
  const [row] = await db.select().from(integrationSettings).where(eq(integrationSettings.provider, provider)).limit(1);
  if (!row) return { provider, settings: {}, secret: null, updatedAt: null };
  let secret: string | null = null;
  try { secret = decryptSecret(row); }
  catch (error) { if (!options?.tolerateInvalidSecret) throw error; }
  return { provider, settings: row.settings ?? {}, secret, updatedAt: row.updatedAt };
}

export async function saveIntegration(input: { provider: IntegrationProvider; secret?: string; clearSecret?: boolean; settings: Record<string, string>; updatedBy: string }) {
  // Omission leaves the encrypted columns untouched on conflict; a new
  // record defaults to null. Disabling/removing a damaged key never decrypts it.
  const encrypted = input.clearSecret ? { secretCiphertext: null, secretIv: null, secretTag: null }
    : input.secret?.trim() ? encryptSecret(input.secret.trim()) : undefined;
  const [row] = await db.insert(integrationSettings).values({
    provider: input.provider, settings: input.settings, updatedBy: input.updatedBy,
    ...(encrypted ?? {}),
  }).onConflictDoUpdate({
    target: integrationSettings.provider,
    set: { settings: input.settings, updatedBy: input.updatedBy, updatedAt: new Date(), ...(encrypted ?? {}) },
  }).returning({
    provider: integrationSettings.provider,
    settings: integrationSettings.settings,
    configured: sql<boolean>`${integrationSettings.secretCiphertext} is not null`,
    updatedAt: integrationSettings.updatedAt,
  });
  return { provider: row.provider as IntegrationProvider, settings: row.settings ?? {}, configured: row.configured, updatedAt: row.updatedAt };
}

export async function listIntegrationStatuses() {
  const providers: IntegrationProvider[] = ["resend", "whatsapp", "firebase", "openrouter", "efatura"];
  const rows = await db.select().from(integrationSettings);
  return providers.map((provider) => {
    const row = rows.find((item) => item.provider === provider);
    return { provider, configured: Boolean(row?.secretCiphertext), settings: row?.settings ?? {}, updatedAt: row?.updatedAt ?? null };
  });
}

// Private preferences are deliberately outside the generic provider registry.
function mailboxSignatureOwner(ownerId: string, account: MailboxSignatureAccount) {
  return and(
    eq(integrationSettings.provider, `mailbox.signature.${ownerId}.${account}`),
    eq(integrationSettings.updatedBy, ownerId),
  );
}

export async function readMailboxSignature(ownerId: string, account: MailboxSignatureAccount): Promise<MailboxSignatureRecord> {
  const [row] = await db.select().from(integrationSettings).where(mailboxSignatureOwner(ownerId, account)).limit(1);
  if (!row) return { text: "", revision: null };
  const revision = row.settings.revision;
  const hasText = row.settings.hasText;
  if (!revision || (hasText !== "true" && hasText !== "false")) throw new Error("MAILBOX_SIGNATURE_CORRUPT");
  const decrypted = hasText === "true" ? decryptSecret(row) : "";
  const text = typeof decrypted === "string" ? normalizeMailboxSignature(decrypted) : undefined;
  if (text === undefined || (hasText === "true" && !text)) throw new Error("MAILBOX_SIGNATURE_CORRUPT");
  return { text, revision };
}

export async function saveMailboxSignature(
  ownerId: string, account: MailboxSignatureAccount, input: string, expectedRevision: string | null,
): Promise<MailboxSignatureRecord | undefined> {
  const text = normalizeMailboxSignature(input);
  if (text === undefined) throw new Error("MAILBOX_SIGNATURE_INVALID");
  const revision = randomUUID();
  const values = {
    settings: { revision, hasText: String(!!text) },
    ...(text ? encryptSecret(text) : { secretCiphertext: null, secretIv: null, secretTag: null }),
  };
  // A blank saved signature leaves a revision tombstone so a second device
  // cannot accidentally replace it by importing an old browser-only copy.
  const rows = expectedRevision === null
    ? await db.insert(integrationSettings).values({
        provider: `mailbox.signature.${ownerId}.${account}`, updatedBy: ownerId, ...values,
      }).onConflictDoNothing({ target: integrationSettings.provider })
        .returning({ provider: integrationSettings.provider })
    : await db.update(integrationSettings).set({ ...values, updatedAt: new Date() })
      .where(and(mailboxSignatureOwner(ownerId, account),
        sql`${integrationSettings.settings}->>'revision' = ${expectedRevision}`))
      .returning({ provider: integrationSettings.provider });
  return rows.length === 1 ? { text, revision } : undefined;
}
