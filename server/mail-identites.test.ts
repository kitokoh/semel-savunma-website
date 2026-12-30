// Recette 83 — identité des courriels (lot K).
// Deux boîtes fictives sur un pont simulé : aucun vrai courriel, aucun réglage
// DNS, aucune boîte réelle, aucun identifiant.
import { afterEach, expect, test, vi } from "vitest";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";
import type { AppContext } from "./_core/context";
import { mailboxRouter } from "./mailbox";

vi.mock("./services/email", () => ({ mailPreferences: async () => ({ apiKey: "test", from: "info@example.com" }) }));
vi.mock("./services/integration-settings", () => ({ readIntegration: vi.fn(async () => ({ secret: "test" })) }));
vi.mock("./services/mailbox-audit", () => ({ recordMailboxSend: vi.fn(async () => undefined) }));
vi.mock("./_core/fetch", () => ({ outboundFetch: vi.fn() }));
vi.mock("node:http", () => ({ request: vi.fn() }));

type Envoyé = {
  action: string;
  account: string;
  to?: string;
  subject?: string;
  body?: string;
  messageId?: string;
  attachments?: { name: string; base64: string }[];
};

const boite = (from: string) => ({
  id: randomUUID(),
  from,
  to: ["client-fictif@example.test"],
  subject: "Demande de devis",
  created_at: new Date("2026-12-20T09:00:00.000Z").toISOString(),
  message_id: "<" + randomUUID() + "@example.test>",
  text: "Bonjour, merci de nous confirmer le délai.",
  reply_to: [from],
});

const pont = (envoyés: Envoyé[], boîtes: Record<string, ReturnType<typeof boite>>) => {
  const enregistrer = (_options: unknown, callback: (incoming: Readable) => void) => {
    const req = Object.assign(new EventEmitter(), {
      setTimeout: () => req,
      end: (raw: string) => {
        const data = JSON.parse(raw) as Envoyé;
        envoyés.push(data);
        let resultat: unknown = {};
        if (data.action === "list") {
          const mail = boîtes[data.account];
          resultat = { data: mail ? [mail] : [], has_more: false };
        } else if (data.action === "read") {
          const mail = boîtes[data.account];
          resultat = mail ?? {};
        } else if (data.action === "send") {
          resultat = { id: randomUUID() };
        } else if (data.action === "attachmentCapability") {
          resultat = { version: 1 };
        }
        const incoming = Object.assign(Readable.from([JSON.stringify(resultat)]), { statusCode: 200 });
        callback(incoming);
      },
    });
    return req;
  };
  vi.mocked(httpRequest).mockImplementation(enregistrer as unknown as typeof httpRequest);
};

const admin = mailboxRouter.createCaller({ user: { role: "admin", id: "staff", email: "staff@example.test" } } as AppContext);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.mocked(httpRequest).mockReset();
});

test("deux boîtes fictives : chacune garde son identité en rédaction, réponse et transfert", async () => {
  const envoyés: Envoyé[] = [];
  const boîtes = {
    info: boite("info@example.test"),
    contact: boite("contact@example.test"),
  };
  pont(envoyés, boîtes);
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");

  // 1. Rédaction : la boîte sélectionnée est celle qui envoie.
  await admin.send({
    account: "info",
    to: "client-fictif@example.test",
    subject: "Réponse commerciale",
    body: "Bonjour, voici notre réponse.",
    nonce: randomUUID(),
  });
  const redaction = envoyés.at(-1)!;
  expect(redaction.action).toBe("send");
  expect(redaction.account).toBe("info");

  // 2. Réponse : depuis l'autre boîte, avec l'en-tête de fil du message reçu.
  const lu = await admin.read({ account: "contact", folder: "inbox", id: boîtes.contact.id });
  expect(lu.reply).toBe("contact@example.test");
  await admin.send({
    account: "contact",
    to: lu.reply,
    subject: "Re: Demande de devis",
    body: "Bonjour, voici le délai.",
    nonce: randomUUID(),
    messageId: lu.messageId ?? undefined,
  });
  const reponse = envoyés.at(-1)!;
  expect(reponse.account).toBe("contact");
  expect(reponse.to).toBe("contact@example.test");
  expect(reponse.messageId).toBe(boîtes.contact.message_id);

  // 3. Transfert : depuis la boîte info, vers un tiers fictif, avec le fil d'origine.
  await admin.send({
    account: "info",
    to: "tiers-fictif@example.test",
    subject: "Tr: Demande de devis",
    body: "Transfert pour information.",
    nonce: randomUUID(),
    messageId: boîtes.info.message_id,
  });
  const transfert = envoyés.at(-1)!;
  expect(transfert.account).toBe("info");
  expect(transfert.to).toBe("tiers-fictif@example.test");
  expect(transfert.messageId).toBe(boîtes.info.message_id);

  // Chaque envoi porte le compte sélectionné, jamais celui de l'autre boîte.
  const comptes = envoyés.filter((e) => e.action === "send").map((e) => e.account);
  expect(comptes).toEqual(["info", "contact", "info"]);
});

test("un message de la boîte info ne propose jamais la boîte contact comme expéditeur", async () => {
  const envoyés: Envoyé[] = [];
  const boîtes = { info: boite("info@example.test"), contact: boite("contact@example.test") };
  pont(envoyés, boîtes);
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");

  const listeInfo = await admin.list({ account: "info", folder: "inbox" });
  expect(listeInfo.data).toHaveLength(1);
  expect(listeInfo.data[0].from).toBe("info@example.test");
  const listeContact = await admin.list({ account: "contact", folder: "inbox" });
  expect(listeContact.data[0].from).toBe("contact@example.test");
  // La liste ne mélange pas les deux boîtes.
  expect(listeInfo.data[0].id).not.toBe(listeContact.data[0].id);
});

test("pièce jointe : le compte sélectionné la reçoit, l'autre non", async () => {
  const envoyés: Envoyé[] = [];
  pont(envoyés, { info: boite("info@example.test"), contact: boite("contact@example.test") });
  vi.stubEnv("SEMEL_MAIL_BRIDGE", "/run/semel-mail/test-only.sock");

  const contenu = Buffer.from("Pièce jointe fictive").toString("base64");
  await admin.send({
    account: "info",
    to: "client-fictif@example.test",
    subject: "Devis",
    body: "Veuillez trouver le devis.",
    nonce: randomUUID(),
    attachments: [{ name: "devis.pdf", base64: contenu }],
  });
  const envoi = envoyés.at(-1)!;
  expect(envoi.account).toBe("info");
  expect(envoi.attachments).toHaveLength(1);
  expect(envoi.attachments?.[0].name).toBe("devis.pdf");
});
