import { beforeEach, describe, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { createGreetingsRouter } from "./greetings-campaign-router";
import { defaultGreetingsCampaign, greetingsConfirmationPhrase, type GreetingsCandidate } from "@shared/greetings-campaign";

/**
 * Routeur des campagnes de vœux : accès par rôle, brouillon séparé de
 * l'envoi, sources simulées. Aucune base, aucun réseau.
 */

const transport = vi.hoisted(() => ({ submitLocal: vi.fn(), localReady: vi.fn() }));

vi.mock("./services/vds-mail", () => ({
  submitLocal: transport.submitLocal,
  localReady: transport.localReady,
}));


const candidate = (over: Partial<GreetingsCandidate> & Pick<GreetingsCandidate, "email">): GreetingsCandidate => ({
  source: "optIn", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form",
  subscribed: true, unsubscribedAt: null, refused: false, ...over,
});

const fixture: GreetingsCandidate[] = [
  candidate({ email: "abonne@example.test", source: "newsletter" }),
  candidate({ email: "client-consentant@example.test", source: "optIn", locale: "tr" }),
  candidate({ email: "abonne@example.test", source: "newsletter" }),
  candidate({ email: "desinscrit@example.test", unsubscribedAt: "2026-12-15T09:00:00.000Z" }),
  candidate({ email: "adresse-invalide", source: "manual" }),
  candidate({ email: "sans-accord@example.test", consentAt: null, consentSource: null, subscribed: false }),
];

const adminId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const router = createGreetingsRouter(async () => fixture);
const caller = (user: null | { id: string; role: string }) => router.createCaller({ user } as AppContext);
const superAdmin = () => caller({ id: adminId, role: "admin" });
const readOnlyAdmin = () => caller({ id: "someone-else", role: "admin" });
const campaign = defaultGreetingsCampaign();
const campaignId = "voeux-2027";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", adminId);
  transport.localReady.mockReturnValue(true);
  transport.submitLocal.mockResolvedValue("sim-capture-1@capture.invalid");
});

describe("accès par rôle", () => {
  test("un visiteur non connecté et un simple utilisateur sont refusés", async () => {
    await expect(caller(null).overview({ campaignId })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller({ id: adminId, role: "user" }).overview({ campaignId })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  test("un administrateur lit les compteurs et l'aperçu", async () => {
    const overview = await readOnlyAdmin().overview({ campaignId });
    expect(overview.eligible).toBe(2);
    expect(overview.excluded.map((row) => row.reason)).toEqual(["invalidAddress", "unsubscribed", "noConsent"]);
    expect(overview.confirmationPhrase).toBe(greetingsConfirmationPhrase(campaignId, 2));
    // Compteurs seulement : aucune adresse éligible ne quitte le serveur.
    expect(Object.keys(overview)).not.toContain("recipients");
    expect(JSON.stringify(overview)).not.toContain("abonne@example.test");

    const preview = await readOnlyAdmin().preview({ ...campaign });
    expect(preview.messages.map((entry) => entry.locale)).toEqual(["fr", "tr", "en", "ar", "ru", "uk"]);
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });

  test("le test de capture est réservé au super-administrateur", async () => {
    await expect(readOnlyAdmin().testCapture({ campaignId, ...campaign, captureTo: "capture@example.test" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });
});

describe("brouillon séparé de l'envoi", () => {
  test("le brouillon ne remet rien et rend le compte des éligibles", async () => {
    const outcome = await readOnlyAdmin().saveDraft({ campaignId, ...campaign });

    expect(outcome).toMatchObject({ status: "draft", recipients: 2 });
    expect(outcome).not.toHaveProperty("deliveries");
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });

  test("la confirmation nominative est contrôlée sans rien envoyer", async () => {
    const good = await readOnlyAdmin().confirm({
      campaignId, volume: 2, typed: greetingsConfirmationPhrase(campaignId, 2),
    });
    expect(good).toMatchObject({ matched: true, volume: 2, sent: 0 });

    const wrong = await readOnlyAdmin().confirm({ campaignId, volume: 2, typed: "je confirme" });
    expect(wrong).toMatchObject({ matched: false, sent: 0 });

    const staleVolume = await readOnlyAdmin().confirm({
      campaignId, volume: 3, typed: greetingsConfirmationPhrase(campaignId, 3),
    });
    expect(staleVolume).toMatchObject({ matched: false, volume: 2, sent: 0 });
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });
});

describe("test vers la boîte de capture locale", () => {
  test("un seul message part vers l'adresse de capture", async () => {
    const outcome = await superAdmin().testCapture({
      campaignId, ...campaign, captureTo: "capture@example.test",
    });

    expect(transport.submitLocal).toHaveBeenCalledTimes(1);
    expect(transport.submitLocal.mock.calls[0][0]).toMatchObject({ to: ["capture@example.test"] });
    expect(outcome).toMatchObject({ status: "sent", sent: 1 });
  });

  test("une capture locale indisponible bloque le test", async () => {
    transport.localReady.mockReturnValue(false);
    await expect(superAdmin().testCapture({ campaignId, ...campaign, captureTo: "capture@example.test" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });

  test("une adresse externe est refusée avant toute remise", async () => {
    for (const external of ["cliente@semelsavunma.com.tr", "inconnu@gmail.com", "quelquun@example.org"]) {
      await expect(superAdmin().testCapture({ campaignId, ...campaign, captureTo: external }))
        .rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });

  test("la réponse du test ne rend que des compteurs", async () => {
    const outcome = await superAdmin().testCapture({
      campaignId, ...campaign, captureTo: "capture@example.test", captureLocale: "tr",
    });

    expect(outcome).toEqual({ status: "sent", sent: 1, failed: 0 });
    expect(JSON.stringify(outcome)).not.toContain("capture@example.test");
    expect(transport.submitLocal.mock.calls[0][0]).toMatchObject({ to: ["capture@example.test"] });
  });
});

describe("brouillon privé par administrateur", () => {
  const otherAdminId = "9a0c5d3e-2f4b-4c1a-8e6d-7b9f0a1c2d3e";

  test("le brouillon est relu après fermeture du panneau", async () => {
    const stored = await superAdmin().storeDraft({ campaignId, ...campaign });
    expect(stored).toMatchObject({ campaignId, updatedBy: adminId });

    const reread = await superAdmin().readDraft({ campaignId });
    expect(reread).toMatchObject({ campaignId, updatedBy: adminId });
    expect(reread?.messages.fr.subject).toBe(campaign.messages.fr.subject);
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });

  test("deux comptes ne partagent jamais le même brouillon", async () => {
    const other = caller({ id: otherAdminId, role: "admin" });
    await superAdmin().storeDraft({ campaignId, ...campaign });

    // Le second administrateur ne voit rien du brouillon du premier…
    expect(await other.readDraft({ campaignId })).toBeNull();

    // …et son propre enregistrement reste distinct.
    const otherCampaign = defaultGreetingsCampaign();
    otherCampaign.messages.fr.subject = "Vœux du second compte";
    await other.storeDraft({ campaignId, ...otherCampaign });

    expect((await superAdmin().readDraft({ campaignId }))?.messages.fr.subject)
      .toBe(campaign.messages.fr.subject);
    expect((await other.readDraft({ campaignId }))?.messages.fr.subject)
      .toBe("Vœux du second compte");
    expect(transport.submitLocal).not.toHaveBeenCalled();
  });
});

describe("garde-fous du contrat", () => {
  test("un expéditeur hors domaine Semel est refusé", async () => {
    await expect(superAdmin().saveDraft({
      campaignId,
      ...campaign,
      sender: { name: "Semel Savunma", address: "contact@example.test" },
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  test("une campagne sans les six langues est refusée", async () => {
    const { uk: _uk, ...partial } = campaign.messages;
    await expect(superAdmin().saveDraft({ campaignId, sender: campaign.sender, messages: partial as typeof campaign.messages }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  test("un identifiant de campagne non technique est refusé", async () => {
    await expect(superAdmin().readDraft({ campaignId: "Vœux 2027 !" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
