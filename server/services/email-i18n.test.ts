import { describe, expect, it } from "vitest";
import {
  customerStatusBody,
  customerStatusGreeting,
  customerStatusSubject,
  dirOf,
  emailLabel,
  EMAIL_LOCALES,
  orderStatusLabel,
  returnKindLabel,
  toEmailLocale,
} from "./email-i18n";

// The site publishes in six languages; an e-mail that reaches a customer in
// another one is the gap these tests lock shut.
const SAMPLE = /[\u0600-\u06FF]/; // arabe
const CYRILLIC = /[\u0400-\u04FF]/; // russe

describe("toEmailLocale", () => {
  it("keeps each of the six languages", () => {
    for (const l of EMAIL_LOCALES) expect(toEmailLocale(l)).toBe(l);
  });

  it("falls back to French for an unknown or empty language", () => {
    expect(toEmailLocale("de")).toBe("fr");
    expect(toEmailLocale(null)).toBe("fr");
    expect(toEmailLocale(undefined)).toBe("fr");
    expect(toEmailLocale("")).toBe("fr");
  });

  it("ignores case and stray spaces", () => {
    expect(toEmailLocale(" AR ")).toBe("ar");
    expect(toEmailLocale("Ru")).toBe("ru");
  });
});

describe("dirOf", () => {
  it("writes Arabic right to left and the rest left to right", () => {
    expect(dirOf("ar")).toBe("rtl");
    for (const l of ["tr", "fr", "en", "ru"] as const) expect(dirOf(l)).toBe("ltr");
  });
});

describe("emailLabel", () => {
  it("translates every label in every language, with nothing left empty", () => {
    const keys = [
      "quoteTitle",
      "returnTitle",
      "newOrderTitle",
      "statusTitle",
      "replyHint",
      "message",
      "fullName",
      "company",
      "email",
      "phone",
      "country",
      "productCode",
      "quantity",
      "formLocale",
      "file",
      "orderNumber",
      "requestKind",
      "customer",
    ] as const;
    for (const key of keys) {
      const values = EMAIL_LOCALES.map((l) => emailLabel(l, key));
      for (const v of values) expect(v.trim().length).toBeGreaterThan(0);
      // Une même clé ne doit pas être identique partout (copie non traduite).
      expect(new Set(values).size).toBeGreaterThan(1);
    }
  });

  it("uses the right alphabet for Arabic and Russian", () => {
    expect(SAMPLE.test(emailLabel("ar", "quoteTitle"))).toBe(true);
    expect(CYRILLIC.test(emailLabel("ru", "quoteTitle"))).toBe(true);
    expect(CYRILLIC.test(emailLabel("ru", "replyHint"))).toBe(true);
  });
});

describe("returnKindLabel / orderStatusLabel", () => {
  it("translates the three request kinds in the six languages", () => {
    for (const kind of ["panne", "iade", "iptal"]) {
      const values = EMAIL_LOCALES.map((l) => returnKindLabel(l, kind));
      for (const v of values) expect(v.trim().length).toBeGreaterThan(0);
      expect(new Set(values).size).toBe(EMAIL_LOCALES.length);
    }
  });

  it("translates every order status", () => {
    for (const status of ["submitted", "review", "production", "shipped", "delivered", "cancelled"]) {
      for (const l of EMAIL_LOCALES) {
        expect(orderStatusLabel(l, status)).not.toBe(status);
      }
    }
  });

  it("passes through an unknown code rather than printing nothing", () => {
    expect(orderStatusLabel("fr", "mystery")).toBe("mystery");
    expect(returnKindLabel("fr", "autre")).toBe("autre");
  });
});

describe("customer status e-mail", () => {
  it("writes the subject and body in the customer's language", () => {
    const fr = customerStatusSubject("fr", "SS-2026-0001", orderStatusLabel("fr", "shipped"));
    const en = customerStatusSubject("en", "SS-2026-0001", orderStatusLabel("en", "shipped"));
    expect(fr).toContain("Commande SS-2026-0001");
    expect(en).toContain("Order SS-2026-0001");
    expect(en).toContain("Shipped");
    expect(customerStatusBody("ar", orderStatusLabel("ar", "shipped"))).toMatch(SAMPLE);
    expect(customerStatusBody("ru", orderStatusLabel("ru", "shipped"))).toMatch(CYRILLIC);
  });

  it("greets the customer by name, and without a name when there is none", () => {
    expect(customerStatusGreeting("fr", "Ali")).toContain("Ali");
    expect(customerStatusGreeting("en", "Ali")).toContain("Ali");
    expect(customerStatusGreeting("ru", "Али")).toContain("Али");
    // Nom vide → formule sans nom, jamais « Bonjour , ».
    for (const l of EMAIL_LOCALES) {
      const g = customerStatusGreeting(l, null);
      expect(g.trim().length).toBeGreaterThan(0);
      expect(g).not.toContain("{name}");
    }
  });
});

describe("aperçu des e-mails sortants", () => {
  it("produit les quatre e-mails dans les six langues", async () => {
    const { buildEmailPreview, EMAIL_KINDS } = await import("./email-preview");
    const previews = buildEmailPreview();
    expect(previews).toHaveLength(EMAIL_KINDS.length * EMAIL_LOCALES.length);
    for (const kind of EMAIL_KINDS) {
      const locales = previews.filter((p) => p.kind === kind).map((p) => p.locale);
      expect(locales.sort()).toEqual([...EMAIL_LOCALES].sort());
    }
  });

  it("n'expédie aucun texte français dans les versions étrangères", async () => {
    const { findFrenchLeaks } = await import("./email-preview");
    expect(findFrenchLeaks()).toEqual([]);
  });

  it("marque l'arabe comme écriture de droite à gauche", async () => {
    const { buildEmailPreview } = await import("./email-preview");
    const ar = buildEmailPreview().filter((p) => p.locale === "ar");
    expect(ar.every((p) => p.dir === "rtl")).toBe(true);
    // L'objet est un texte rédigé : il doit être en arabe, sauf pour les deux
    // notifications internes dont l'objet commence par un marqueur de dossier
    // latin ([Devis], [Retour], [Commande]) suivi de données du client.
    const statusSubjects = ar.filter((p) => p.kind === "orderStatus");
    expect(statusSubjects.length).toBeGreaterThan(0);
    expect(statusSubjects.every((p) => SAMPLE.test(p.subject))).toBe(true);
  });
});
