import { describe, expect, test } from "vitest";
import {
  bulletinDraft,
  bulletinOptIn,
  bulletinProductUrl,
  bulletinSchedule,
  bulletinSlotKey,
  bulletinSnapshot,
  filterBulletinRecipients,
  isBulletinRecipient,
  nextBulletinRun,
} from "@shared/stock-bulletin";

const consent = (email: string, overrides: Partial<Parameters<typeof bulletinOptIn.parse>[0]> = {}) =>
  bulletinOptIn.parse({
    email,
    locale: "fr",
    consentAt: "2026-12-01T10:00:00.000Z",
    consentSource: "form",
    ...overrides,
  });

describe("bulletin opt-in", () => {
  test("seuls les contacts consentants, non exclus et non désabonnés sont ciblés", () => {
    const records = [
      consent("a@example.test"),
      consent("b@example.test", { unsubscribedAt: "2026-12-10T10:00:00.000Z" }),
      consent("c@example.test", { excluded: true }),
      consent("A@EXAMPLE.TEST"),
    ];
    expect(isBulletinRecipient(records[0])).toBe(true);
    expect(isBulletinRecipient(records[1])).toBe(false);
    expect(isBulletinRecipient(records[2])).toBe(false);
    expect(filterBulletinRecipients(records).map((r) => r.email)).toEqual(["a@example.test"]);
  });

  test("le consentement est obligatoire et daté", () => {
    expect(() => bulletinOptIn.parse({ email: "x@example.test", locale: "fr", consentSource: "form" })).toThrow();
    expect(() => bulletinOptIn.parse({ email: "not-an-email", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z", consentSource: "form" })).toThrow();
  });
});

describe("bulletin schedule", () => {
  test("daily sends run strictly after now, including across the new year", () => {
    const daily = bulletinSchedule.parse({ frequency: "daily", hourUtc: 8 });
    expect(nextBulletinRun(daily, new Date("2027-12-31T07:59Z")).toISOString()).toBe("2027-12-31T08:00:00.000Z");
    expect(nextBulletinRun(daily, new Date("2027-12-31T08:00Z")).toISOString()).toBe("2028-01-01T08:00:00.000Z");
  });
  test("weekly : prochaine occurrence strictement après la date de référence", () => {
    const schedule = bulletinSchedule.parse({ frequency: "weekly", weekday: 0, hourUtc: 8 });
    // 2026-12-26 est un samedi ; le lundi suivant est le 28.
    const next = nextBulletinRun(schedule, new Date("2026-12-26T12:00:00.000Z"));
    expect(next.toISOString()).toBe("2026-12-28T08:00:00.000Z");
    // Le lundi même, avant l'heure : même jour.
    expect(nextBulletinRun(schedule, new Date("2026-12-28T07:00:00.000Z")).toISOString()).toBe("2026-12-28T08:00:00.000Z");
    // Le lundi même, après l'heure : semaine suivante.
    expect(nextBulletinRun(schedule, new Date("2026-12-28T09:00:00.000Z")).toISOString()).toBe("2027-01-04T08:00:00.000Z");
  });

  test("monthly : jour borné à 28 et mois suivant si l'échéance est passée", () => {
    const schedule = bulletinSchedule.parse({ frequency: "monthly", dayOfMonth: 15, hourUtc: 6 });
    expect(nextBulletinRun(schedule, new Date("2026-12-26T12:00:00.000Z")).toISOString()).toBe("2027-01-15T06:00:00.000Z");
    expect(nextBulletinRun(schedule, new Date("2026-12-01T00:00:00.000Z")).toISOString()).toBe("2026-12-15T06:00:00.000Z");
    expect(() => bulletinSchedule.parse({ frequency: "monthly", dayOfMonth: 31, hourUtc: 6 })).toThrow();
  });

  test("la clé de créneau empêche un double envoi sur la même échéance", () => {
    const schedule = bulletinSchedule.parse({ frequency: "weekly", weekday: 0, hourUtc: 8 });
    const run = new Date("2026-12-28T08:00:00.000Z");
    expect(bulletinSlotKey(schedule, run)).toBe(bulletinSlotKey(schedule, new Date("2026-12-28T08:30:00.000Z")));
    expect(bulletinSlotKey(schedule, run)).not.toBe(bulletinSlotKey(schedule, new Date("2027-01-04T08:00:00.000Z")));
  });
});

describe("bulletin snapshot and draft", () => {
  const snapshot = bulletinSnapshot.parse({
    generatedAt: "2026-12-26T12:00:00.000Z",
    rows: [
      { code: "STK-1", nsn: "2530-01-412-7788", name: "Filtre à huile", quantity: 12, url: bulletinProductUrl("https://semelsavunma.com", "fr", "STK-1") },
    ],
  });

  test("l'URL canonique utilise le domaine configuré et la locale", () => {
    expect(bulletinProductUrl("https://semelsavunma.com/", "fr", "STK-1")).toBe("https://semelsavunma.com/fr/urun/STK-1");
    expect(bulletinProductUrl("https://semelsavunma.com", "en", "A B")).toBe("https://semelsavunma.com/en/urun/A%20B");
  });

  test("le brouillon contient la date, la disponibilité, le lien et la ligne de désabonnement", () => {
    const draft = bulletinDraft("fr", snapshot, { categories: [], references: [], showQuantities: true });
    expect(draft.subject).toContain("Disponibilité");
    expect(draft.body).toContain("2026-12-26T12:00:00.000Z");
    expect(draft.body).toContain("STK-1 · 2530-01-412-7788");
    expect(draft.body).toContain("https://semelsavunma.com/fr/urun/STK-1");
    expect(draft.body).toContain("Disponibilité: 12");
    expect(draft.body).toContain("STOP");
  });

  test("sans quantités, le brouillon ne les affiche pas", () => {
    const draft = bulletinDraft("en", snapshot, { categories: [], references: [], showQuantities: false });
    expect(draft.body).not.toContain("Availability: 12");
    expect(draft.body).toContain("STOP");
  });

  test("aucun prix interne ne peut entrer dans l'instantané", () => {
    expect(bulletinSnapshot.safeParse({
      generatedAt: "2026-12-26T12:00:00.000Z",
      rows: [{ code: "STK-1", nsn: null, name: "Filtre", quantity: 1, url: "https://semelsavunma.com/fr/urun/STK-1", price: "99.00" }],
    }).success).toBe(false);
    expect(bulletinSnapshot.parse(snapshot).rows[0]).not.toHaveProperty("price");
  });
});
