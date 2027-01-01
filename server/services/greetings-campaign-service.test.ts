import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  defaultGreetingsCampaign,
  greetingsConfirmationPhrase,
  type GreetingsCandidate,
} from "@shared/greetings-campaign";
import { createGreetingsSendService, memoryLog, type GreetingsTransportLog } from "./greetings-campaign-service";
import type { GreetingsTransport, GreetingsTransportMessage } from "./greetings-campaign-transport";

/**
 * Campagne de vœux : jeu fictif (abonné, client consentant, doublon,
 * désinscrit, adresse invalide, contact sans accord). Transport simulé :
 * aucun réseau, aucune base, aucune clé.
 */

const NOW = new Date("2026-12-30T10:00:00.000Z");

const candidate = (over: Partial<GreetingsCandidate> & Pick<GreetingsCandidate, "email">): GreetingsCandidate => ({
  source: "optIn",
  locale: "fr",
  consentAt: "2026-12-01T10:00:00.000Z",
  consentSource: "form",
  subscribed: true,
  unsubscribedAt: null,
  refused: false,
  ...over,
});

const fixture: GreetingsCandidate[] = [
  candidate({ email: "abonne@example.test", source: "newsletter" }),
  candidate({ email: "client-consentant@example.test", source: "optIn", locale: "tr" }),
  candidate({ email: "abonne@example.test", source: "newsletter" }),
  candidate({ email: "desinscrit@example.test", unsubscribedAt: "2026-12-15T09:00:00.000Z" }),
  candidate({ email: "adresse-invalide", source: "manual" }),
  candidate({ email: "sans-accord@example.test", consentAt: null, consentSource: null, subscribed: false }),
];

const campaign = defaultGreetingsCampaign();

let sent: GreetingsTransportMessage[];

beforeEach(() => {
  sent = [];
});

/** Transport simulé : mémorise chaque remise, n'ouvre aucune connexion. */
const transport: GreetingsTransport = async (message) => {
  sent.push(message);
  return { sent: true, id: `sim-${sent.length}@capture.invalid` };
};

const service = (log?: GreetingsTransportLog) =>
  createGreetingsSendService({
    now: () => NOW,
    transport,
    log: log ?? memoryLog(),
    candidates: async () => fixture,
  });

describe("brouillon séparé de l'envoi", () => {
  test("le mode brouillon compte les éligibles sans rien remettre", async () => {
    const outcome = await service().send({ campaignId: "voeux-2027", ...campaign, mode: "draft" });

    expect(outcome).toEqual({ status: "draft", deliveries: [], recipients: 2 });
    expect(sent).toHaveLength(0);
  });

  test("les compteurs séparent éligibles, exclus et dédoublonnés", async () => {
    const recipients = await service().recipients("voeux-2027");

    expect(recipients.eligible.map((row) => row.email)).toEqual([
      "abonne@example.test", "client-consentant@example.test",
    ]);
    expect(recipients.excluded.map((row) => row.reason)).toEqual(["invalidAddress", "unsubscribed", "noConsent"]);
    expect(recipients.deduplicated).toBe(5);
    expect(recipients.duplicates).toBe(1);
  });
});

describe("test vers la boîte de capture locale", () => {
  test("un seul message part, vers l'adresse de capture, dans la langue choisie", async () => {
    const outcome = await service().send({
      campaignId: "voeux-2027", ...campaign, mode: "testCapture",
      captureTo: "capture@example.test", captureLocale: "tr",
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "capture@example.test", locale: "tr" });
    expect(sent[0].message.subject).toBe(campaign.messages.tr.subject);
    expect(outcome).toMatchObject({ status: "sent", sent: 1, failed: 0 });
  });

  test("sans adresse de capture, rien n'est remis", async () => {
    await expect(service().send({ campaignId: "voeux-2027", ...campaign, mode: "testCapture" }))
      .rejects.toMatchObject({ code: "GREETINGS_CAPTURE_REQUIRED" });
    expect(sent).toHaveLength(0);
  });
});

describe("envoi confirmé", () => {
  const confirmation = (volume: number) => ({
    campaignId: "voeux-2027", volume, confirmNamed: true as const,
  });

  test("deux messages distincts seulement : un par éligible, dans sa langue", async () => {
    const outcome = await service().send({
      campaignId: "voeux-2027", ...campaign, mode: "send",
      confirmation: confirmation(2), idempotencyKey: "clic-1",
    });

    expect(outcome).toMatchObject({ status: "sent", sent: 2, failed: 0 });
    expect(sent.map((message) => message.to)).toEqual(["abonne@example.test", "client-consentant@example.test"]);
    expect(sent[0].message.subject).toBe(campaign.messages.fr.subject);
    expect(sent[1].message.subject).toBe(campaign.messages.tr.subject);
    expect(sent[0].message.subject).not.toBe(sent[1].message.subject);
  });

  test("sans validation nominative, rien ne part", async () => {
    await expect(service().send({ campaignId: "voeux-2027", ...campaign, mode: "send" }))
      .rejects.toMatchObject({ code: "GREETINGS_CONFIRMATION_REQUIRED" });
    expect(sent).toHaveLength(0);
  });

  test("un volume qui ne correspond plus au décompte bloque l'envoi", async () => {
    await expect(service().send({
      campaignId: "voeux-2027", ...campaign, mode: "send", confirmation: confirmation(3),
    })).rejects.toMatchObject({ code: "GREETINGS_VOLUME_CHANGED" });
    expect(sent).toHaveLength(0);
  });

  test("une validation nominative d'une autre campagne est refusée", async () => {
    await expect(service().send({
      campaignId: "voeux-2027", ...campaign, mode: "send",
      confirmation: { campaignId: "voeux-2028", volume: 2, confirmNamed: true },
    })).rejects.toMatchObject({ code: "GREETINGS_CONFIRMATION_REQUIRED" });
    expect(sent).toHaveLength(0);
  });

  test("une double validation ne renvoie rien", async () => {
    const svc = service();
    const request = {
      campaignId: "voeux-2027", ...campaign, mode: "send" as const,
      confirmation: confirmation(2), idempotencyKey: "clic-1",
    };
    const first = await svc.send(request);
    const second = await svc.send(request);

    expect(first).toMatchObject({ status: "sent", sent: 2 });
    expect(second).toEqual({ status: "duplicate", deliveries: [], sent: 0 });
    expect(sent).toHaveLength(2);
  });

  test("une seconde validation de la campagne, même sans clé, ne renvoie rien", async () => {
    const svc = service();
    await svc.send({ campaignId: "voeux-2027", ...campaign, mode: "send", confirmation: confirmation(2) });
    const again = await svc.send({ campaignId: "voeux-2027", ...campaign, mode: "send", confirmation: confirmation(2) });

    expect(again).toEqual({ status: "duplicate", deliveries: [], sent: 0 });
    expect(sent).toHaveLength(2);
  });

  test("les désinscriptions sont relues juste avant l'envoi et coupent l'adresse", async () => {
    const log: GreetingsTransportLog = {
      ...memoryLog(),
      exclusions: async () => new Set(["client-consentant@example.test"]),
    };
    const outcome = await service(log).send({
      campaignId: "voeux-2027", ...campaign, mode: "send", confirmation: confirmation(2),
    });

    expect(outcome).toMatchObject({ status: "sent", sent: 1 });
    expect(sent.map((message) => message.to)).toEqual(["abonne@example.test"]);
  });

  test("une liste d'éligibles vide bloque l'envoi", async () => {
    const empty = createGreetingsSendService({
      now: () => NOW, transport, log: memoryLog(), candidates: async () => [],
    });
    await expect(empty.send({
      campaignId: "voeux-2027", ...campaign, mode: "send",
      confirmation: { campaignId: "voeux-2027", volume: 0, confirmNamed: true },
    })).rejects.toMatchObject({ code: "GREETINGS_NO_RECIPIENT" });
    expect(sent).toHaveLength(0);
  });

  test("un transport indisponible n'est jamais contourné", async () => {
    const down: GreetingsTransport = vi.fn(async () => ({ sent: false as const, reason: "not_configured" as const }));
    const svc = createGreetingsSendService({
      now: () => NOW, transport: down, log: memoryLog(), candidates: async () => fixture,
    });
    await expect(svc.send({
      campaignId: "voeux-2027", ...campaign, mode: "send", confirmation: confirmation(2),
    })).rejects.toMatchObject({ code: "GREETINGS_TRANSPORT_NOT_CONFIGURED" });
    expect(down).toHaveBeenCalledTimes(1);
  });
});

describe("contrôle de la phrase de confirmation", () => {
  test("la phrase attendue nomme la campagne et le volume éligible", () => {
    expect(greetingsConfirmationPhrase("voeux-2027", 2)).toContain("voeux-2027");
    expect(greetingsConfirmationPhrase("voeux-2027", 2)).toContain("2");
  });
});
