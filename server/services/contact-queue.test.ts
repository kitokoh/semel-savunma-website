import { afterEach, describe, expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES } from "../../client/src/i18n/dictionary";
import { db } from "../_core/db";
import { sendQuoteNotification } from "./email";
import { deliverNextQuote, quoteMessage } from "./quote-mail";
import { localReady, prepareMail, submitLocal, validPdf, validXlsx } from "./vds-mail";

// Réglages de messagerie lus par mailPreferences/deliverNextQuote : aucun réglage
// stocké, on retombe sur les valeurs par défaut bornées.
vi.mock("../cms", () => ({ readStoredSettings: vi.fn(async () => ({})) }));
// Même sur un poste relié à un serveur de messagerie, aucun envoi ni accès SQL.
vi.mock("../_core/db", () => ({ db: { execute: vi.fn() } }));
vi.mock("./vds-mail", async (importOriginal) => ({
  ...await importOriginal<typeof import("./vds-mail")>(),
  localReady: vi.fn(() => false),
  submitLocal: vi.fn(async () => { throw new Error("Transport réel interdit pendant la recette"); }),
}));

// Données anonymisées : aucune identité réelle, aucune donnée client.
const quoteId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const buyer = "client@example.test";
const year = 2026;
const reference = `DEV-${year}-AAAAAA`;

function receiptJob(locale: string, attempts = 1) {
  return {
    id: quoteId, email: buyer, locale, year, items: [], stage: "receipt" as const,
    attempts, handled: false,
  };
}

// Reconstruit le squelette SQL d'un template drizzle pour distinguer les UPDATE
// (reprise vs échec vs relance) sans exécuter PostgreSQL. Les StringChunk ont un
// `.value` en tableau ; les paramètres booléens sont des objets `Boolean` bruts.
function chunkText(c: unknown): string {
  if (typeof c === "string") return c;
  const value = (c as { value?: unknown })?.value;
  if (Array.isArray(value)) return value.map(chunkText).join("");
  const prim = (c as { valueOf?: () => unknown })?.valueOf?.();
  return prim != null && typeof prim !== "object" ? String(prim) : "";
}
function sqlText(arg: unknown): string {
  const chunks = (arg as { queryChunks?: unknown[] })?.queryChunks ?? [];
  return chunks.map(chunkText).join("");
}

const pdfRaw = "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
const pdfB64 = Buffer.from(pdfRaw).toString("base64");
const xlsxRaw = "PK\u0003\u0004devis-content";
const xlsxB64 = Buffer.from(xlsxRaw, "latin1").toString("base64");

afterEach(() => {
  vi.mocked(db.execute).mockReset();
  vi.clearAllMocks();
});

describe("accusé de réception localisé — six langues (#193)", () => {
  const cases: Array<[string, string, string, "ltr" | "rtl"]> = [
    ["fr", "Demande bien reçue", "Notre équipe va examiner votre demande", "ltr"],
    ["en", "Request received", "Our team will review your request", "ltr"],
    ["tr", "Talebinizi aldık", "Ekibimiz talebinizi inceleyip", "ltr"],
    ["ru", "Заявка получена", "Наша команда рассмотрит ваш запрос", "ltr"],
    ["uk", "Запит отримано", "Наша команда розгляне ваш запит", "ltr"],
    ["ar", "استلمنا طلبكم", "سيراجع فريقنا طلبك", "rtl"],
  ];

  it.each(cases)(
    "produit un accusé « received » en %s avec la référence et la bonne direction",
    (locale, heading, fragment, dir) => {
      const { result, message } = quoteMessage(receiptJob(locale), []);

      expect(result).toBe("received");
      expect(message.to).toEqual([buyer]);
      expect(message.subject).toContain(heading);
      expect(message.subject).toContain(reference);
      // Le fil de discussion rend l'accusé déterministe : un rejeu ne forge pas
      // un second accusé distinct.
      expect(message.quoteThread).toEqual({ id: quoteId, stage: "receipt" });
      expect(message.html).toContain(`lang="${locale}"`);
      expect(message.html).toContain(`dir="${dir}"`);
      expect(message.html).toContain(fragment);
      // Aucune donnée libre du formulaire n'est relayée dans l'accusé.
      expect(message.html).not.toContain(buyer);
    },
  );
});

describe("demande unique — accusé déterministe (#193)", () => {
  it("garde le même Message-ID pour deux préparations du même accusé", () => {
    const mail = quoteMessage(receiptJob("fr"), []).message;
    const first = prepareMail(mail);
    const second = prepareMail(mail);

    expect(first.id).toBe(`quote-${quoteId}-receipt@semelsavunma.com.tr`);
    expect(second.id).toBe(first.id);
    expect(first.from).toBe("contact@semelsavunma.com.tr");
    expect(first.to).toBe(buyer);
    expect(first.data).toContain(`Message-ID: <quote-${quoteId}-receipt@semelsavunma.com.tr>`);
    expect(first.data).toContain(`To: ${buyer}`);
  });
});

describe("panne puis reprise SMTP — file durable (#193)", () => {
  it("panne : la remise échoue, le job est relancé (non perdu, non terminé)", async () => {
    const execute = vi.mocked(db.execute);
    execute
      .mockResolvedValueOnce({ rows: [receiptJob("fr", 1)] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);
    const deliver = vi.fn().mockRejectedValue(new Error("SMTP")) as unknown as typeof import("./vds-mail").submitLocal;

    await expect(deliverNextQuote(quoteId, deliver)).resolves.toBe(true);

    expect(deliver).toHaveBeenCalledOnce();
    const update = sqlText(execute.mock.calls[1]?.[0]);
    expect(update).toContain("error_stage=stage");
    // attempts < 7 → completed_at reste nul : la demande sera rejouée.
    expect(update).toContain("WHEN false THEN");
  });

  it("reprise : la même demande remet l'accusé localisé une fois puis se termine", async () => {
    const execute = vi.mocked(db.execute);
    execute
      .mockResolvedValueOnce({ rows: [receiptJob("fr", 2)] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);
    const deliver = vi.fn().mockResolvedValue("msg-id") as unknown as typeof import("./vds-mail").submitLocal;

    await expect(deliverNextQuote(quoteId, deliver)).resolves.toBe(true);

    expect(deliver).toHaveBeenCalledOnce();
    const message = (deliver as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(message.subject).toContain(reference);
    expect(message.html).toContain("Notre équipe va examiner votre demande");
    const update = sqlText(execute.mock.calls[1]?.[0]);
    expect(update).toContain("receipt_at=now()");
    expect(update).toContain("completed_at=now()");
  });

  it("borne les relances : après 7 échecs le job passe en échec définitif", async () => {
    const execute = vi.mocked(db.execute);
    execute
      .mockResolvedValueOnce({ rows: [receiptJob("fr", 7)] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);
    const deliver = vi.fn().mockRejectedValue(new Error("SMTP")) as unknown as typeof import("./vds-mail").submitLocal;

    await expect(deliverNextQuote(quoteId, deliver)).resolves.toBe(true);

    const update = sqlText(execute.mock.calls[1]?.[0]);
    expect(update).toContain("error_stage=stage");
    // attempts >= 7 → completed_at=now() et result='failed' : fin des relances.
    expect(update).toContain("WHEN true THEN");
  });
});

describe("remontée admin pendant la panne (#193)", () => {
  it("tente la notification admin et remonte un échec honnête quand le SMTP factice est absent", async () => {
    // Le transport est explicitement désactivé, quels que soient les réglages du poste.
    const outcome = await sendQuoteNotification({
      fullName: "Client Anonyme", email: buyer,
      message: "Demande de devis anonymisée pour essais locaux.",
      locale: "fr", reference,
    });

    expect(outcome.sent).toBe(false);
    expect(localReady).toHaveBeenCalled();
    expect(submitLocal).not.toHaveBeenCalled();
    if (!outcome.sent) expect(outcome.reason).toBe("not_configured");
  });
});

describe("validation des pièces jointes (#193)", () => {
  it("accepte un PDF canonique et rejette tout le reste", () => {
    expect(validPdf(pdfB64)).toBe(true);
    expect(validPdf("")).toBe(false);
    expect(validPdf("pas-du-base64!")).toBe(false);
    expect(validPdf(Buffer.from("texte sans en-tête PDF").toString("base64"))).toBe(false);
  });

  it("vérifie le nom, le base64 et la signature ZIP du fichier XLSX", () => {
    expect(validXlsx({ filename: "devis.xlsx", base64: xlsxB64 })).toBe(true);
    expect(validXlsx({ filename: "devis.pdf", base64: xlsxB64 })).toBe(false);
    expect(validXlsx({ filename: "../evil.xlsx", base64: xlsxB64 })).toBe(false);
    expect(validXlsx({ filename: "devis.xlsx", base64: "!!!" })).toBe(false);
    expect(validXlsx({ filename: "devis.xlsx", base64: Buffer.from("pas un zip").toString("base64") })).toBe(false);
  });

  it("refuse un PDF incorrect au moment de préparer le courrier", () => {
    expect(() => prepareMail({ to: [buyer], subject: "Objet", html: "<p>x</p>", sales: true, pdf: "mauvais" }))
      .toThrow("PDF incorrect");
  });
});

// ── Formulaire Contact : libellés des six langues et consentement ────────────
// Ces assertions portent sur les dictionnaires. Le rendu doit être testé séparément.
describe("libellés du formulaire Contact — six langues (#193)", () => {
  const formKeys = [
    "con.submit", "con.sending", "con.reset", "con.required", "con.errorGeneric",
    "con.successBody", "con.successRef", "con.successStored", "con.successMailed",
    "con.name", "con.email", "con.message", "con.productCode", "con.quantity",
    "con.country", "con.company", "con.phone",
  ] as const;

  it.each(LOCALES)("complète les 17 libellés du formulaire en %s", (locale) => {
    const dictionary = DICTIONARIES[locale] as Record<string, string>;
    for (const key of formKeys) {
      expect(dictionary[key], `${locale} · ${key}`).toBeTruthy();
      expect(dictionary[key].trim().length, `${locale} · ${key}`).toBeGreaterThan(0);
    }
  });

  it("n'écrit jamais le français par défaut dans une autre locale", () => {
    const french = DICTIONARIES.fr as Record<string, string>;
    // « con.email » s'écrit « E-mail » en français comme en anglais et en russe :
    // l'identité de ces langues est légitime, toute autre ne l'est pas.
    const identicalByDesign: Array<[string, string]> = [
      ["en", "con.email"],
      ["ru", "con.email"],
    ];
    for (const locale of LOCALES.filter((l) => l !== "fr")) {
      const dictionary = DICTIONARIES[locale] as Record<string, string>;
      const copied = formKeys.filter(
        (k) => dictionary[k] === french[k] && !identicalByDesign.some(([l, key]) => l === locale && key === k),
      );
      expect(copied, `${locale} recopie le français`).toEqual([]);
    }
  });
});
