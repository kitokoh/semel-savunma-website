import { describe, expect, test } from "vitest";
import {
  CONTACT_COOLDOWN_DAYS, FOLLOW_UP_DELAYS_DAYS, isSendable, nextFollowUpDate,
  parseQualification, qualifyContact, sequenceStepFor,
} from "./services/prospection-qualification";

const now = new Date("2026-12-22T10:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

describe("prospection — qualification", () => {
  test("normalise les qualifications libres de la liste importée", () => {
    expect(parseQualification("Client")).toBe("client");
    expect(parseQualification("client existant")).toBe("client");
    expect(parseQualification("En cours")).toBe("in_progress");
    expect(parseQualification("devis")).toBe("in_progress");
    expect(parseQualification("Prospect")).toBe("prospect");
    expect(parseQualification("ne pas contacter")).toBe("do_not_contact");
    expect(parseQualification("müşteri")).toBe("client");
    expect(parseQualification("")).toBeNull();
    expect(parseQualification("autre chose")).toBeNull();
  });

  test("un client déclaré ou existant est bloqué", () => {
    expect(qualifyContact({ email: "a@x.com", declared: "client", now }).blocked).toBe(true);
    const existing = qualifyContact({ email: "a@x.com", isCustomer: true, now });
    expect(existing).toMatchObject({ qualification: "client", reason: "existing_customer", blocked: true });
  });

  test("un contact en cours de conversion ou avec un devis ouvert est bloqué", () => {
    expect(qualifyContact({ email: "a@x.com", declared: "en cours", now })).toMatchObject({
      qualification: "in_progress", blocked: true,
    });
    expect(qualifyContact({ email: "a@x.com", hasOpenBusiness: true, now }).blocked).toBe(true);
  });

  test("un désinscrit ou une adresse supprimée est bloqué", () => {
    expect(qualifyContact({ email: "a@x.com", suppressed: true, now }).qualification).toBe("do_not_contact");
    expect(qualifyContact({ email: "a@x.com", unsubscribedAt: daysAgo(1), now }).blocked).toBe(true);
  });

  test("un contact déjà joint récemment n'est pas renvoyé", () => {
    const recent = qualifyContact({ email: "a@x.com", lastContactedAt: daysAgo(3), now });
    expect(recent).toMatchObject({ reason: "recently_contacted", blocked: true, followUpDue: false });
    const old = qualifyContact({ email: "a@x.com", lastContactedAt: daysAgo(CONTACT_COOLDOWN_DAYS + 1), now });
    expect(old).toMatchObject({ reason: "follow_up_due", blocked: false, followUpDue: true });
  });

  test("une réponse reçue arrête les relances", () => {
    expect(qualifyContact({ email: "a@x.com", repliedAt: daysAgo(1), replyOutcome: "interested", now }).blocked).toBe(true);
    expect(qualifyContact({ email: "a@x.com", repliedAt: daysAgo(1), replyOutcome: "not_interested", now }).blocked).toBe(true);
  });

  test("un nouveau contact est envoyable", () => {
    expect(qualifyContact({ email: "a@x.com", now })).toMatchObject({
      qualification: "prospect", reason: "new_contact", blocked: false, followUpDue: false,
    });
  });
});

describe("prospection — planification et relances", () => {
  test("isSendable respecte la date planifiée et les garde-fous", () => {
    const base = { status: "approved", qualification: "prospect", scheduledAt: null, unsubscribedAt: null, repliedAt: null };
    expect(isSendable(base, now)).toBe(true);
    expect(isSendable({ ...base, scheduledAt: new Date(now.getTime() + 3_600_000) }, now)).toBe(false);
    expect(isSendable({ ...base, scheduledAt: new Date(now.getTime() - 60_000) }, now)).toBe(true);
    expect(isSendable({ ...base, status: "drafted" }, now)).toBe(false);
    expect(isSendable({ ...base, qualification: "client" }, now)).toBe(false);
    expect(isSendable({ ...base, qualification: "in_progress" }, now)).toBe(false);
    expect(isSendable({ ...base, qualification: "do_not_contact" }, now)).toBe(false);
    expect(isSendable({ ...base, repliedAt: daysAgo(1) }, now)).toBe(false);
    expect(isSendable({ ...base, unsubscribedAt: daysAgo(1) }, now)).toBe(false);
  });

  test("les relances suivent des délais croissants puis s'arrêtent", () => {
    const sentAt = new Date("2026-12-01T09:00:00Z");
    const first = nextFollowUpDate(sentAt, 0)!;
    expect(first.getTime() - sentAt.getTime()).toBe(FOLLOW_UP_DELAYS_DAYS[0] * 86_400_000);
    const second = nextFollowUpDate(sentAt, 1)!;
    expect(second.getTime()).toBeGreaterThan(first.getTime());
    expect(nextFollowUpDate(sentAt, FOLLOW_UP_DELAYS_DAYS.length)).toBeNull();
  });

  test("l'étape de séquence change le type de message", () => {
    expect(sequenceStepFor({ lastContactedAt: null, followUpCount: 0 })).toBe(0);
    expect(sequenceStepFor({ lastContactedAt: daysAgo(5), followUpCount: 0 })).toBe(1);
    expect(sequenceStepFor({ lastContactedAt: daysAgo(12), followUpCount: 1 })).toBe(2);
    expect(sequenceStepFor({ lastContactedAt: daysAgo(30), followUpCount: 9 })).toBe(FOLLOW_UP_DELAYS_DAYS.length);
  });
});
