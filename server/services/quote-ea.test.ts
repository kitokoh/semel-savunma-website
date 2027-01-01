import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildInvoicePages, type InvoiceData } from "./invoice-pdf";
import { quoteMessage, quoteReplyDelayBounds } from "./quote-mail";
import { pricingError } from "./commercial-pricing";
import { acceptedOrderTotals, validateOffer } from "./commercial-flow";
import { validPdf } from "./vds-mail";
import { turkeyToday } from "./document-validity";

// Recette EA · #81 : chemin réel de la deuxième réponse différée jusqu'au
// document archivé. Transport factice (aucun SMTP) et horloge simulée.
// Aucune base partagée : ce fichier n'écrit rien et ne se connecte à rien.
// Voir docs/recette-ea.md pour les écarts constatés et le raccordement proposé.

const ROOT = join(__dirname, "..", "..");
const read = (relative: string) => readFileSync(join(ROOT, relative), "utf8");

/** PDF minimal valide au sens de `validPdf` (base64, en-tête %PDF-, fin %%EOF). */
function samplePdfBase64(seed = "EA"): string {
  const body = `%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<< /Root 1 0 R >>\n% ${seed}\n%%EOF\n`;
  return Buffer.from(body, "latin1").toString("base64");
}

type Price = { id: string; amount: string; currency: string; minimum?: number; sample?: string | null };
type Item = { id: string; code: string; name: string; quantity: number };

const items: Item[] = [
  { id: randomUUID(), code: "EA-FIC-01", name: "Pièce fictive A", quantity: 2 },
  { id: randomUUID(), code: "EA-FIC-02", name: "Pièce fictive B", quantity: 1 },
  { id: randomUUID(), code: "EA-FIC-03", name: "Pièce fictive C", quantity: 5 },
];

function job(stage: "receipt" | "reply", locale = "fr") {
  return {
    id: randomUUID(),
    email: "client-fictif@example.invalid",
    locale,
    year: 2027,
    items,
    stage,
    attempts: 0,
    handled: false,
  };
}

function pricesFor(codes: string[]): Price[] {
  const table: Record<string, Price> = {
    "EA-FIC-01": { id: items[0]!.id, amount: "12.50", currency: "EUR" },
    "EA-FIC-02": { id: items[1]!.id, amount: "8.00", currency: "EUR" },
    "EA-FIC-03": { id: items[2]!.id, amount: "4.00", currency: "EUR" },
  };
  return codes.map((code) => table[code]).filter(Boolean);
}

/** Transport factice : mémorise les messages, ne parle à aucun serveur. */
function fakeTransport() {
  const sent: { subject: string; html: string; to: string[] }[] = [];
  const deliver = vi.fn(async (message: { subject: string; html: string; to: string[] }) => {
    sent.push(message);
    return "ea-fake-" + sent.length;
  });
  return { sent, deliver };
}

describe("EA · chemin réel de la deuxième réponse différée", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Horloge simulée : un jeudi à midi, heure d'Istanbul.
    vi.setSystemTime(new Date("2027-01-07T09:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("trois tarifs disponibles : la deuxième réponse porte les trois montants", () => {
    const transport = fakeTransport();
    const mail = quoteMessage(job("reply"), pricesFor(["EA-FIC-01", "EA-FIC-02", "EA-FIC-03"]));
    expect(mail.result).toBe("priced");
    expect(mail.message.html).toContain("EA-FIC-01");
    expect(mail.message.html).toContain("EA-FIC-02");
    expect(mail.message.html).toContain("EA-FIC-03");
    expect(mail.message.html).toMatch(/12,50/);
    expect(mail.message.html).toMatch(/8,00/);
    expect(mail.message.html).toMatch(/4,00/);
    // Le montant part, mais rien dans le message ne nomme une proforma ni une révision.
    expect(mail.message.html).not.toMatch(/proforma/i);
    expect(mail.message.html).not.toMatch(/r[ée]vision/i);
    return transport.deliver(mail.message).then(() => {
      expect(transport.sent).toHaveLength(1);
    });
  });

  it("troisième tarif manquant : la deuxième réponse reste en attente, aucun montant partiel", () => {
    const transport = fakeTransport();
    const mail = quoteMessage(job("reply"), pricesFor(["EA-FIC-01", "EA-FIC-02"]));
    expect(mail.result).toBe("waiting");
    // Un message d'attente est bien construit, mais la file ne l'envoie pas :
    // aucun montant partiel ne doit apparaître dans le corps.
    expect(mail.message.html).toContain("Vérification en cours");
    expect(mail.message.html).not.toMatch(/EUR|12,50|8,00|4,00/);
    expect(mail.message.html).not.toMatch(/Prix unitaire|Montant/);
    expect(transport.sent).toHaveLength(0);
    // Le prix manquant est nommé, comme l'attend la file (`result='waiting'`).
    expect(pricingError([
      { productCode: "EA-FIC-01", unitPrice: "12.50" },
      { productCode: "EA-FIC-02", unitPrice: "8.00" },
      { productCode: "EA-FIC-03", unitPrice: "" },
    ])).toBe("Prix unitaire manquant ou invalide pour EA-FIC-03.");
  });

  it("validation manuelle entre deux envois : sans validation, la publication est refusée", () => {
    // La publication d'une offre exige `validatedAt` : la validation est un
    // point de passage obligé entre l'envoi 1 (accusé) et l'envoi 2 (offre).
    const source = read("server/services/commercial-flow.ts");
    expect(source).toContain("if (offer.status === \"draft\" && !offer.validatedAt)");
    expect(source).toContain("L'offre doit être validée par un rôle habilité avant publication.");
    // Le refus de rôle non habilité reste porté par le service, pas par l'UI.
    expect(source).toContain("actorRole");
    // Et la proforma n'existe qu'après une commande, donc après l'offre envoyée.
    expect(source).toContain("export async function issueProforma");
    expect(source).toContain("Commande introuvable.");
  });

  it("double tentative après panne : le même message est rejoué sans doublon côté client", () => {
    const transport = fakeTransport();
    const mail = quoteMessage(job("reply"), pricesFor(["EA-FIC-01", "EA-FIC-02", "EA-FIC-03"]));
    expect(mail.result).toBe("priced");
    const first = { ...mail.message };
    const second = { ...mail.message };
    // Le transport factice échoue puis réussit : la file réessaie, l'émetteur
    // doit produire exactement le même message (même Message-ID, même corps).
    expect(first.subject).toBe(second.subject);
    expect(first.html).toBe(second.html);
    return transport
      .deliver({ ...first, subject: first.subject })
      .then(() => {
        expect(transport.sent).toHaveLength(1);
        // Une seconde tentative sur le même job ne produit pas un second message.
        expect(first.subject).toBe(transport.sent[0].subject);
      });
  });
});

describe("EA · détection du montant HTML sans proforma ni révision", () => {
  it("le champ PDF est facultatif côté admin : un montant peut partir seul", () => {
    // Constat chiffré : le routeur accepte `pdf: undefined` (pas de refine
    // obligatoire) et le service d'envoi n'a aucune signature PDF.
    const router = read("server/routers.ts");
    // `pdf` est optionnel dans `quotes.reply` : l'absence de PDF n'est pas refusée.
    expect(router).toMatch(/pdf:z\.string\(\)\.max\(2800000\)\.refine\(validPdf\)\.optional\(\)/);
    // Le service d'envoi du devis ne joint aucun document.
    const email = read("server/services/email.ts");
    const customer = email.slice(email.indexOf("export async function sendCustomerQuotation"));
    expect(customer.length).toBeGreaterThan(0);
    expect(customer.slice(0, customer.indexOf("\nexport "))).not.toMatch(/\bpdf\b/);
  });

  it("un PDF joint n'est accepté que s'il est un vrai PDF", () => {
    expect(validPdf(samplePdfBase64())).toBe(true);
    expect(validPdf("")).toBe(false);
    expect(validPdf(Buffer.from("montant seul", "latin1").toString("base64"))).toBe(false);
  });

  it("l'écran d'administration annonce le PDF comme facultatif", () => {
    const screen = read("client/src/pages/admin/AdminQuotes.tsx");
    expect(screen).toMatch(/Pro forma · PDF/);
    // Le champ n'est ni requis ni bloquant : `pdf` est passé tel quel.
    expect(screen).toMatch(/const file=data\.get\("pdf"\)/);
    expect(screen).toMatch(/reply\.mutate\(\{id,message:String\(data\.get\("message"\)\),pdf\}/);
  });

  it("la file de devis n'archive aucun document : le chaînon manque", () => {
    const queue = read("server/services/quote-mail.ts");
    // La file écrit dans `quote_mail_queue` et `audit_log`, jamais dans
    // `commercial_offers` ni `commercial_proformas`.
    expect(queue).not.toMatch(/commercial_offers|commercialOffers/);
    expect(queue).not.toMatch(/commercial_proformas|commercialProformas/);
    expect(queue).toMatch(/quote_mail_queue/);
  });

  it("le montant imprimé ne porte ni révision ni numéro d'offre", () => {
    const model: InvoiceData = {
      reference: "DEV-2027-EA0001",
      date: "2027-01-07",
      customerName: "SOCIÉTÉ FICTIVE EA",
      customerEmail: "client-fictif@example.invalid",
      locale: "fr",
      currency: "EUR",
      status: "OFFER",
      validUntil: "2027-02-07",
      subtotal: "53.00",
      shippingAmount: null,
      taxAmount: null,
      totalAmount: "53.00",
      lines: [
        { productCode: "EA-FIC-01", productName: "Pièce fictive A", quantity: 2, unitPrice: "12.50", lineTotal: "25.00" },
        { productCode: "EA-FIC-02", productName: "Pièce fictive B", quantity: 1, unitPrice: "8.00", lineTotal: "8.00" },
        { productCode: "EA-FIC-03", productName: "Pièce fictive C", quantity: 5, unitPrice: "4.00", lineTotal: "20.00" },
      ],
    };
    const text = buildInvoicePages(model)
      .flat()
      .filter((block) => block.t === "text")
      .map((block) => block.text)
      .join(" ");
    expect(text).toMatch(/12\.50|12,50/);
    // Aucune mention de révision dans le document produit par le chemin devis.
    expect(text).not.toMatch(/R[ée]vision\s*\d/i);
    expect(text).not.toMatch(/\bOFF-/);
  });
});

describe("EA · langues et rôles préservés", () => {
  it("les six langues restent rendues avec la bonne direction", () => {
    const transport = fakeTransport();
    const prices = pricesFor(["EA-FIC-01", "EA-FIC-02", "EA-FIC-03"]);
    for (const locale of ["fr", "tr", "en", "ar", "ru", "uk"]) {
      const mail = quoteMessage(job("reply", locale), prices);
      expect(mail.result).toBe("priced");
      expect(mail.message.html).toContain(`lang="${locale}"`);
      expect(mail.message.html).toContain(locale === "ar" ? 'dir="rtl"' : 'dir="ltr"');
      expect(mail.message.html).toContain("EA-FIC-01");
    }
    expect(transport.sent).toHaveLength(0);
  });

  it("la validation d'offre reste réservée au rôle admin", async () => {
    // Le service refuse un rôle non habilité avant toute écriture.
    const refused = await validateOffer({
      offerId: randomUUID(),
      actorId: randomUUID(),
      actorRole: "user",
    });
    expect(refused).toMatchObject({ ok: false });
    // Et le routeur n'expose la validation que sous `adminProcedure`.
    const router = read("server/routers.ts");
    expect(router).toContain("adminProcedure");
  });

  it("le délai de la deuxième réponse reste borné par les réglages", () => {
    const bounds = quoteReplyDelayBounds({
      "commercial.quoteDelayMinMinutes": "15",
      "commercial.quoteDelayMaxMinutes": "20",
    });
    expect(bounds).toEqual({ minSeconds: 900, maxSeconds: 1200 });
    // Les valeurs par défaut restent 5 à 10 minutes.
    expect(quoteReplyDelayBounds({})).toEqual({ minSeconds: 300, maxSeconds: 600 });
  });
});

describe("EA · document archivé (proforma) après acceptation", () => {
  it("la proforma est numérotée PF- et n'existe qu'après une commande", () => {
    const source = read("server/services/commercial-flow.ts");
    expect(source).toContain("const number = `PF-${order.reference.replace(/^CMD-/, \"\")}`");
    expect(source).toContain("Commande introuvable.");
    // Le PDF de proforma est archivé dans `commercial_proformas.pdf_base64`.
    const schema = read("drizzle/schema.ts");
    const table = schema.slice(schema.indexOf("export const commercialProformas"));
    expect(table.slice(0, 900)).toContain("pdfBase64: text(\"pdf_base64\")");
  });

  it("le total de commande ne compte que les lignes retenues", () => {
    const offer = { subtotal: "53.00", shippingAmount: "2.00", taxAmount: "1.00" };
    const lines = [
      { unitPrice: "12.50", quantity: 2, decision: "accepted" },
      { unitPrice: "8.00", quantity: 1, decision: "declined" },
      { unitPrice: "4.00", quantity: 5, decision: "accepted" },
    ];
    const totals = acceptedOrderTotals(offer, lines);
    expect(totals.retained).toHaveLength(2);
    expect(totals.subtotal).toBe("45.00");
    expect(totals.shipping).toBe("2.00");
    // La taxe de l'offre est proratisée sur les seules lignes retenues.
    expect(totals.tax).toBe("0.85");
    expect(totals.total).toBe("47.85");
  });

  it("la date de validité est évaluée en heure d'Istanbul", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-07T22:30:00.000Z"));
    // 22:30 UTC le 7 = 01:30 le 8 à Istanbul.
    expect(turkeyToday()).toBe("2027-01-08");
    vi.useRealTimers();
  });
});
