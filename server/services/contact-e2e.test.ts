import { afterEach, describe, expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES } from "../../client/src/i18n/dictionary";
import { db } from "../_core/db";
import { sendQuoteNotification } from "./email";
import { deliverNextQuote, quoteMessage } from "./quote-mail";
import { prepareMail, validPdf, validXlsx } from "./vds-mail";

// Réglages de messagerie lus par mailPreferences/deliverNextQuote : aucun réglage
// stocké, on retombe sur les valeurs par défaut bornées. Le reste du module cms
// (LOCALES, listes de contenu) est laissé réel : routers.ts en dépend au chargement.
vi.mock("../cms", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return { ...actual, readStoredSettings: vi.fn(async () => ({})) };
});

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

afterEach(() => vi.restoreAllMocks());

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
  it("génère un Message-ID stable, donc un seul accusé pour une même demande", () => {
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
    const execute = vi.spyOn(db, "execute");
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
    const execute = vi.spyOn(db, "execute");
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
    const execute = vi.spyOn(db, "execute");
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
    // Sur cet hôte, VDS_MAIL_ENABLED/socket sont absents : localReady() est faux,
    // send() renvoie not_configured sans lever. La demande reste stockée côté
    // routers.submit (couvert par routers.test.ts) ; ici on vérifie que l'échec
    // de la remontée admin est exposé, jamais avalé silencieusement.
    const outcome = await sendQuoteNotification({
      fullName: "Client Anonyme", email: buyer,
      message: "Demande de devis anonymisée pour essais locaux.",
      locale: "fr", reference,
    });

    expect(outcome.sent).toBe(false);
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

  it("accepte un XLSX sûr et rejette nom douteux, base64 invalide ou hors ZIP", () => {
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
// Le rendu réel de la page est couvert par la recette navigateur ; ici on fige
// le socle qui ne doit jamais manquer à une locale, sans jsdom ni navigateur.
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

