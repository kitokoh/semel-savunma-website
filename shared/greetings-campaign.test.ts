import { describe, expect, test } from "vitest";
import {
  defaultGreetingsCampaign,
  defaultGreetingsMessages,
  greetingsConfirmationMatches,
  greetingsConfirmationPhrase,
  greetingsLocales,
  planGreetingsRecipients,
  renderGreetingsMessage,
  renderGreetingsPreview,
  type GreetingsCandidate,
} from "./greetings-campaign";

/**
 * Jeu fictif : abonné, client ayant consenti, doublon, désinscrit, adresse
 * invalide, contact sans accord. Toutes les adresses sont en `@example.test`.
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
  candidate({ email: "ABONNE@example.test", source: "newsletter" }),
  candidate({ email: "desinscrit@example.test", unsubscribedAt: "2026-12-15T09:00:00.000Z" }),
  candidate({ email: "adresse-invalide", source: "manual", consentSource: "form" }),
  candidate({ email: "sans-accord@example.test", consentAt: null, consentSource: null, subscribed: false }),
];

describe("planGreetingsRecipients", () => {
  test("une langue inconnue ne casse pas le rendu et un refus prime dans les deux ordres", () => {
    const contact = candidate({email:"test@example.test",locale:"xx" as GreetingsCandidate["locale"]});
    const refused = {...contact,refused:true};
    expect(planGreetingsRecipients([contact], NOW).eligible[0].locale).toBe("fr");
    for (const list of [[contact,refused],[refused,contact]]) {
      const plan = planGreetingsRecipients(list, NOW);
      expect(plan.eligible).toHaveLength(0);
      expect(plan.excluded).toMatchObject([{reason:"refused"}]);
      expect(plan.duplicates + plan.deduplicated).toBe(list.length);
    }
  });

  test("un abonné et un client consentant sont éligibles, le doublon n'ajoute rien", () => {
    const plan = planGreetingsRecipients(fixture, NOW);

    expect(plan.eligible.map((row) => row.email)).toEqual([
      "abonne@example.test",
      "client-consentant@example.test",
    ]);
    expect(plan.eligible[1]).toMatchObject({ locale: "tr", consentSource: "form" });
    expect(plan.duplicates).toBe(1);
    expect(plan.deduplicated).toBe(5);
  });

  test("désinscrit, adresse invalide et contact sans accord sont exclus, avec leur motif", () => {
    const plan = planGreetingsRecipients(fixture, NOW);

    expect(plan.excluded).toEqual([
      { email: "adresse-invalide", reason: "invalidAddress", source: "manual" },
      { email: "desinscrit@example.test", reason: "unsubscribed", source: "optIn" },
      { email: "sans-accord@example.test", reason: "noConsent", source: "optIn" },
    ]);
  });

  test("un correspondant de la boîte n'est jamais assimilé à un abonné", () => {
    const plan = planGreetingsRecipients([
      candidate({ email: "correspondant@example.test", source: "mailboxCorrespondent", consentAt: null, consentSource: null, subscribed: false }),
    ], NOW);

    expect(plan.eligible).toHaveLength(0);
    expect(plan.excluded[0]).toMatchObject({ reason: "mailboxCorrespondent" });
  });

  test("un refus explicite l'emporte sur un consentement déjà donné", () => {
    const plan = planGreetingsRecipients([candidate({ email: "refus@example.test", refused: true })], NOW);

    expect(plan.eligible).toHaveLength(0);
    expect(plan.excluded[0].reason).toBe("refused");
  });

  test("une désinscription et une ligne éligible sur la même adresse : l'exclusion gagne", () => {
    const plan = planGreetingsRecipients([
      candidate({ email: "mixte@example.test" }),
      candidate({ email: "mixte@example.test", unsubscribedAt: "2026-12-20T08:00:00.000Z" }),
    ], NOW);

    expect(plan.eligible).toHaveLength(0);
    expect(plan.excluded[0]).toMatchObject({ email: "mixte@example.test", reason: "unsubscribed" });
  });

  test("une désinscription datée dans le futur ne coupe pas un envoi en cours", () => {
    const plan = planGreetingsRecipients([
      candidate({ email: "futur@example.test", unsubscribedAt: "2027-01-05T08:00:00.000Z" }),
    ], NOW);

    expect(plan.eligible.map((row) => row.email)).toEqual(["futur@example.test"]);
  });

  test("un consentement daté dans le futur n'est pas encore un accord", () => {
    const plan = planGreetingsRecipients([
      candidate({ email: "demain@example.test", consentAt: "2027-01-01T00:00:00.000Z" }),
    ], NOW);

    expect(plan.excluded[0].reason).toBe("noConsent");
  });

  test("un consentement sans source n'est pas un consentement explicite", () => {
    const plan = planGreetingsRecipients([candidate({ email: "flou@example.test", consentSource: null })], NOW);

    expect(plan.excluded[0].reason).toBe("noConsent");
  });

  test("un consentement déjà donné est obligatoire : un simple échange ne suffit pas", () => {
    const plan = planGreetingsRecipients([
      candidate({ email: "echange@example.test", consentAt: null, subscribed: false }),
    ], NOW);

    expect(plan.eligible).toHaveLength(0);
    expect(plan.excluded[0].reason).toBe("noConsent");
  });
});

describe("renderGreetingsPreview", () => {
  test("les six langues produisent un objet, un corps et une direction d'écriture", () => {
    const preview = renderGreetingsPreview(defaultGreetingsMessages());

    expect(preview.map((entry) => entry.locale)).toEqual([...greetingsLocales]);
    for (const entry of preview) {
      expect(entry.subject.length).toBeGreaterThan(0);
      expect(entry.body.length).toBeGreaterThan(0);
      expect(entry.html).toContain(`dir="${entry.locale === "ar" ? "rtl" : "ltr"}"`);
    }
  });

  test("le contenu saisi est échappé et ne peut pas injecter de HTML", () => {
    const rendered = renderGreetingsMessage("fr", {
      subject: "Bonne année",
      body: "Bonjour <script>alert(1)</script> & merci",
    });

    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("&amp; merci");
  });

  test("la mention de désinscription est toujours ajoutée, quelle que soit la saisie", () => {
    const rendered = renderGreetingsMessage("fr", { subject: "Vœux", body: "Merci." });

    expect(rendered.text).toContain("STOP");
    expect(rendered.html).toContain("STOP");
  });

  test("l'expéditeur par défaut est une boîte de service du domaine Semel", () => {
    expect(defaultGreetingsCampaign().sender).toEqual({
      name: "Semel Savunma",
      address: "no-reply@semelsavunma.com.tr",
    });
  });
});

describe("confirmation nominative", () => {
  test("la phrase nomme la campagne et le volume, et se compare sans dépendre des espaces", () => {
    const phrase = greetingsConfirmationPhrase("voeux-2027", 2);

    expect(phrase).toBe("Je confirme l’envoi de la campagne voeux-2027 à 2 destinataires");
    expect(greetingsConfirmationMatches(phrase, "voeux-2027", 2)).toBe(true);
    expect(greetingsConfirmationMatches("  Je confirme   l’envoi de la campagne voeux-2027 à 2 destinataires ", "voeux-2027", 2)).toBe(true);
    expect(greetingsConfirmationMatches(phrase, "voeux-2028", 2)).toBe(false);
    expect(greetingsConfirmationMatches(phrase, "voeux-2027", 3)).toBe(false);
    expect(greetingsConfirmationMatches("oui", "voeux-2027", 2)).toBe(false);
  });

  test("le singulier est accordé pour un seul destinataire", () => {
    expect(greetingsConfirmationPhrase("voeux-2027", 1)).toBe("Je confirme l’envoi de la campagne voeux-2027 à 1 destinataire");
  });
});
