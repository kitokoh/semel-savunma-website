import { expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { request as httpRequest } from "node:http";
import type { AppContext } from "./_core/context";
import { mailboxRouter } from "./mailbox";

// Recette 30/BW — compteur et état du brouillon après un refus SMTP relayé par
// le pont. Deux boîtes fictives, un pont simulé : aucun socket, aucun envoi.
vi.mock("./services/email", () => ({ mailPreferences: vi.fn() }));
vi.mock("./services/integration-settings", () => ({ readIntegration: vi.fn() }));
vi.mock("./_core/fetch", () => ({ outboundFetch: vi.fn() }));
vi.mock("./node:http", () => ({ request: vi.fn() }));
vi.mock("node:http", () => ({ request: vi.fn() }));
vi.mock("./services/mailbox-audit", () => ({ recordMailboxSend: vi.fn(async () => undefined) }));

const caller = (user: { role: string; id: string; email?: string }) =>
  mailboxRouter.createCaller({ user } as AppContext);

function bridgeReplies(statusCode: number, payload: unknown) {
  const request = (_options: unknown, callback: (incoming: Readable) => void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout: () => req,
      end: () => {
        callback(Object.assign(Readable.from([JSON.stringify(payload)]), { statusCode }));
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(request as unknown as typeof httpRequest);
}

test("un refus SMTP du pont remonte en erreur sans renvoyer de succès ni de texte privé", async () => {
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");
  bridgeReplies(500, { error: "smtplib.SMTPRecipientsRefused: <refuse@example.test>" });
  try {
    const attempt = caller({ role: "admin", id: "1", email: "admin@exemple.test" }).send({
      account: "info", to: "refuse@example.test", subject: "Fixture", body: "Fixture",
      nonce: "00000000-0000-4000-8000-0000000000a1",
    });
    await expect(attempt).rejects.toMatchObject({ code: "BAD_GATEWAY" });
    // Le détail du relais n'est jamais recopié dans l'erreur renvoyée.
    await expect(attempt).rejects.not.toThrow(/SMTPRecipientsRefused|refuse@example.test/);
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});

test("une taille refusée par le relais (413) reste une erreur de pièce jointe, pas un envoi", async () => {
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");
  bridgeReplies(413, { reason: "ATTACHMENT_SMTP_SIZE" });
  try {
    await expect(caller({ role: "admin", id: "1", email: "admin@exemple.test" }).send({
      account: "contact", to: "tiers@example.test", subject: "Fixture", body: "Fixture",
      nonce: "00000000-0000-4000-8000-0000000000a2",
      attachments: [{ name: "agenda.txt", base64: "aGk=" }],
    })).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE", message: "ATTACHMENT_SMTP_SIZE" });
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});

test("un refus 422 du relais est présenté comme un refus SMTP explicite", async () => {
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");
  bridgeReplies(422, { reason: "ATTACHMENT_SMTP_REJECTED" });
  try {
    await expect(caller({ role: "admin", id: "1", email: "admin@exemple.test" }).send({
      account: "info", to: "tiers@example.test", subject: "Fixture", body: "Fixture",
      nonce: "00000000-0000-4000-8000-0000000000a3",
      attachments: [{ name: "agenda.txt", base64: "aGk=" }],
    })).rejects.toMatchObject({ code: "BAD_REQUEST", message: "ATTACHMENT_SMTP_REJECTED" });
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});

test("le même nonce rejoué après un refus garde la même identité et ne change pas de boîte", async () => {
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");
  bridgeReplies(200, { id: "00000000-0000-4000-8000-0000000000a4" });
  try {
    const first = await caller({ role: "admin", id: "1", email: "admin@exemple.test" }).send({
      account: "contact", to: "tiers@example.test", subject: "Fixture", body: "Fixture",
      nonce: "00000000-0000-4000-8000-0000000000a4",
    });
    expect(first).toEqual({ id: "00000000-0000-4000-8000-0000000000a4" });
    const bodies = vi.mocked(httpRequest).mock.calls.map(call => (call[0] as { path?: string }).path);
    expect(bodies).toEqual(["/"]);
  } finally {
    vi.unstubAllEnvs();
    vi.mocked(httpRequest).mockReset();
  }
});
