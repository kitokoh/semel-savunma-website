import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../_core/db";
import { buildInvoicePages, type InvoiceData } from "./invoice-pdf";
import {
  acceptOfferByToken,
  acceptOfferForCustomer,
  getDossier,
  getOfferByToken,
  getOfferPdfForCustomer,
  listDossiersForEmail,
  publishOfferValidated,
  saveOfferDraft,
  validateOffer,
} from "./commercial-flow";
import { pricingError } from "./commercial-pricing";
import { submitLocal } from "./vds-mail";

// Recette AU · #158 : un devis à trois lignes dont une sans prix.
// Le transport e-mail est remplacé par un espion : aucun envoi réel, aucune
// connexion SMTP, aucune base partagée (voir docs/recette-AU.md).
vi.mock("./vds-mail", () => ({
  localReady: () => true,
  submitLocal: vi.fn(async () => "au-test-message"),
}));
vi.mock("./fcm", () => ({
  sendPushToAdmins: vi.fn(async () => ({ sent: 0, failed: 0, detail: null })),
  sendPushToUser: vi.fn(async () => ({ sent: 0, failed: 0, detail: null })),
  orderStepPushContent: vi.fn(() => ({ title: "t", body: "b", data: {} })),
}));

/** Texte des blocs d'un PDF d'offre, dans l'ordre d'impression. */
function pdfText(data: InvoiceData): string {
  return buildInvoicePages(data)
    .flat()
    .filter((block) => block.t === "text")
    .map((block) => block.text)
    .join(" ");
}

/**
 * Modèle de document d'une offre enregistrée : mêmes champs que ceux passés au
 * moteur par `offerPdf` (commercial-flow.ts), reconstruits depuis la base.
 */
function offerModel(offer: NonNullable<Awaited<ReturnType<typeof getDossier>>>["offers"][number]): InvoiceData {
  return {
    reference: offer.number,
    date: "2027-01-04",
    customerName: "SOCIÉTÉ FICTIVE AU",
    customerEmail: offer.sentTo ?? "",
    locale: "fr",
    currency: offer.currency,
    status: "OFFER",
    validUntil: offer.validUntil,
    subtotal: offer.subtotal,
    shippingAmount: offer.shippingAmount,
    taxAmount: offer.taxAmount,
    totalAmount: offer.total,
    lines: offer.lines.map((line) => ({
      productCode: line.productCode,
      productName: line.productName,
      nsn: line.nsn,
      partNumber: line.partNumber,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      targetDate: line.targetDate,
    })),
  };
}

describe("devis à trois lignes dont une sans prix (#158)", () => {
  it("refuse la validation et l'envoi tant qu'une ligne n'a pas de prix", () => {
    const lines = [
      { productCode: "AU-FIC-01", unitPrice: "12.50" },
      { productCode: "AU-FIC-02", unitPrice: "" },
      { productCode: "AU-FIC-03", unitPrice: "4.00" },
    ];
    expect(pricingError(lines)).toBe("Prix unitaire manquant ou invalide pour AU-FIC-02.");
    expect(pricingError(lines, "en")).toBe("Missing or invalid unit price for AU-FIC-02.");
    // Un prix nul ou illisible est traité comme un prix manquant.
    expect(pricingError([{ productCode: "AU-FIC-02", unitPrice: "0.00" }])).toContain("AU-FIC-02");
    expect(pricingError([{ productCode: "AU-FIC-02", unitPrice: "abc" }])).toContain("AU-FIC-02");
    // La même liste corrigée passe.
    expect(pricingError([{ ...lines[0]! }, { productCode: "AU-FIC-02", unitPrice: "8.00" }, { ...lines[2]! }])).toBeNull();
  });

  it("n'imprime aucune colonne de prix dans le modèle entièrement non chiffré", () => {
    const unpriced: InvoiceData = {
      reference: "OFF-AU-FICTIF-R1",
      date: "2027-01-04",
      customerName: "SOCIÉTÉ FICTIVE AU",
      customerEmail: "au-fictif@example.invalid",
      locale: "fr",
      currency: "EUR",
      status: "OFFER",
      subtotal: "0.00",
      totalAmount: "0.00",
      lines: [
        { productCode: "AU-FIC-01", productName: "Pièce fictive A", quantity: 2, unitPrice: null, lineTotal: null },
        { productCode: "AU-FIC-02", productName: "Pièce fictive B", quantity: 1, unitPrice: null, lineTotal: null },
        { productCode: "AU-FIC-03", productName: "Pièce fictive C", quantity: 5, unitPrice: null, lineTotal: null },
      ],
    };
    const text = buildInvoicePages(unpriced)
      .flat()
      .filter((block) => block.t === "text")
      .map((block) => block.text)
      .join(" ");
    // Les trois lignes sont bien listées, mais sans colonne ni montant.
    expect(text).toContain("AU-FIC-01");
    expect(text).toContain("AU-FIC-02");
    expect(text).toContain("AU-FIC-03");
    // Aucune colonne de prix, aucun montant de ligne : la devise et le
    // sous-total à 0.00 restent seuls imprimés.
    expect(text).not.toMatch(/12\.50|8\.00|4\.00/);
    expect(text).not.toMatch(/Prix unitaire|Sous-total de ligne/);
  });
});

// Scénario PostgreSQL : uniquement avec le drapeau explicite, sur une base
// jetable semel_docs_test en 127.0.0.1, messagerie VDS désactivée.
it.skipIf(process.env.SEMEL_AU_TEST !== "1")(
  "PostgreSQL: trois lignes dont une sans prix, correction, nouvelle révision, ancienne refusée, une seule commande",
  async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect([url.hostname, url.pathname, process.env.VDS_MAIL_ENABLED]).toEqual([
      "127.0.0.1",
      "/semel_docs_test",
      "false",
    ]);
    const key = randomUUID().slice(0, 8);
    const email = key + "@example.invalid";
    const [customer, operator] = await db
      .insert(schema.users)
      .values([{ email }, { email: "admin-" + email, role: "admin" }])
      .returning();
    const actorId = operator.id;
    const [dossier] = await db
      .insert(schema.commercialDossiers)
      .values({ reference: "DS-AU-" + key, customerName: "SOCIÉTÉ FICTIVE AU", customerEmail: email, locale: "fr" })
      .returning();

    const threeLines = (third: string) => [
      { productCode: "AU-FIC-01", productName: "Pièce fictive A", quantity: 2, unitPrice: "12.50", fulfillmentPath: "stock" as const },
      { productCode: "AU-FIC-02", productName: "Pièce fictive B", quantity: 1, unitPrice: "8.00", fulfillmentPath: "stock" as const },
      { productCode: "AU-FIC-03", productName: "Pièce fictive C", quantity: 5, unitPrice: third, fulfillmentPath: "production" as const },
    ];

    // 1. Trois lignes, la troisième à 0.00 (aucun tarif exploitable, cf.
    //    pricingError et offerPriceState côté atelier) : le brouillon
    //    s'enregistre, la validation et l'envoi sont refusés.
    const incomplete = await saveOfferDraft({ dossierId: dossier.id, actorId, currency: "EUR", lines: threeLines("0.00") });
    if (!incomplete.ok) throw Error(incomplete.error);
    const first = incomplete.offerId;
    const refused = await validateOffer({ offerId: first, actorId, actorRole: "admin" });
    expect(refused).toMatchObject({ ok: false });
    expect(refused.ok === false && refused.error).toContain("AU-FIC-03");
    expect(await publishOfferValidated({ offerId: first, actorId })).toMatchObject({ ok: false });
    const beforeFix = await getDossier(dossier.id);
    expect(beforeFix?.offers[0]).toMatchObject({ id: first, status: "draft", validatedAt: null });
    expect(beforeFix?.offers[0]?.lines).toHaveLength(3);
    expect(beforeFix?.offers[0]?.lines.map((line) => line.unitPrice)).toEqual(["12.50", "8.00", "0.00"]);
    expect(beforeFix?.order).toBeNull();
    // Rien n'est publié ni lisible côté client tant que le prix manque.
    expect(await getOfferPdfForCustomer({ offerId: first, email })).toBeNull();
    const clientDossiers = await listDossiersForEmail(email);
    expect(clientDossiers.map((row) => row.offers)).toEqual([[]]);

    // 2. Le prix manquant est saisi sur la même révision.
    const fixed = await saveOfferDraft({
      dossierId: dossier.id, actorId, currency: "EUR", shippingAmount: "2.00", taxAmount: "1.00",
      lines: threeLines("4.00"),
    });
    expect(fixed).toMatchObject({ ok: true, offerId: first, revision: 1 });
    const afterFix = await getDossier(dossier.id);
    expect(afterFix?.offers[0]).toMatchObject({ id: first, status: "draft", subtotal: "53.00", total: "56.00" });
    expect(afterFix?.offers[0]?.lines.map((line) => line.unitPrice)).toEqual(["12.50", "8.00", "4.00"]);

    // 3. Validation par un rôle habilité, puis publication de la révision 1.
    expect(await validateOffer({ offerId: first, actorId: customer.id, actorRole: "user" })).toMatchObject({ ok: false });
    expect(await validateOffer({ offerId: first, actorId, actorRole: "admin" })).toMatchObject({ ok: true, already: false });
    const published = await publishOfferValidated({ offerId: first, actorId });
    expect(published).toMatchObject({ ok: true, sent: true, revision: 1 });
    if (!("link" in published) || !published.link) throw Error("Lien public absent de la première offre");
    const firstToken = published.link.split("/").pop()!;
    expect((await getOfferByToken(firstToken))?.offer.id).toBe(first);
    const revision1 = await getOfferPdfForCustomer({ offerId: first, email });
    expect(revision1?.pdf).toBeTruthy();
    expect(Buffer.from(revision1!.pdf, "base64").subarray(0, 5).toString()).toBe("%PDF-");
    const text1 = pdfText(offerModel(afterFix!.offers[0]!));
    expect(text1).toContain("AU-FIC-01");
    expect(text1).toContain("AU-FIC-03");
    expect(text1).toMatch(/12\.50/);
    expect(text1).toMatch(/8\.00/);
    expect(text1).toMatch(/4\.00/);

    // 4. Une correction après publication crée une nouvelle révision ; la
    //    révision 1 est remplacée et ne peut plus être acceptée.
    const second = await saveOfferDraft({
      dossierId: dossier.id, actorId, currency: "EUR", shippingAmount: "2.00", taxAmount: "1.00",
      lines: threeLines("6.00"),
    });
    if (!second.ok) throw Error(second.error);
    expect(second.revision).toBe(2);
    expect(second.offerId).not.toBe(first);
    expect(await validateOffer({ offerId: second.offerId, actorId, actorRole: "admin" })).toMatchObject({ ok: true });
    const revised = await publishOfferValidated({ offerId: second.offerId, actorId });
    expect(revised).toMatchObject({ ok: true, sent: true, revision: 2 });
    if (!("link" in revised) || !revised.link) throw Error("Lien public absent de la seconde offre");
    const secondToken = revised.link.split("/").pop()!;
    // Cas du lot W sur la vraie base. L'ancien lien public est révoqué alors
    // que le PDF historique reste consultable dans l'espace authentifié.
    expect(await getOfferByToken(firstToken)).toBeNull();
    expect(await acceptOfferByToken({ token: firstToken, name: "Client fictif AU" })).toMatchObject({ ok: false });
    expect((await getOfferByToken(secondToken))?.offer.id).toBe(second.offerId);

    const revision2 = await getOfferPdfForCustomer({ offerId: second.offerId, email });
    expect(revision2?.pdf).toBeTruthy();
    const afterRevision = await getDossier(dossier.id);
    const revision2Row = afterRevision!.offers.find((offer) => offer.id === second.offerId)!;
    expect(pdfText(offerModel(revision2Row))).toMatch(/6\.00/);
    // Le PDF de la révision 1 est conservé tel quel, sans le nouveau prix.
    expect((await getOfferPdfForCustomer({ offerId: first, email }))?.pdf).toBe(revision1!.pdf);

    const accept = (offerId: string, address = email) =>
      acceptOfferForCustomer({ offerId, customerId: customer.id, email: address, name: "Client fictif AU" });
    const stale = await accept(first);
    expect(stale).toMatchObject({ ok: false });
    expect(stale.ok === false && stale.error).toContain("remplacée");
    expect(await accept(second.offerId, "intrus-" + email)).toMatchObject({ ok: false });

    const state = await getDossier(dossier.id);
    expect(state?.offers.map((offer) => offer.status).sort()).toEqual(["published", "superseded"]);
    expect(state?.order).toBeNull();

    // 5. Double acceptation concurrente + rejeu : une seule commande, avec les
    //    trois lignes corrigées.
    const decisions = await Promise.all([
      accept(second.offerId), accept(second.offerId),
      acceptOfferByToken({ token: secondToken, name: "Client fictif AU" }),
    ]);
    decisions.push(await accept(second.offerId));
    expect(decisions.every((decision) => decision.ok)).toBe(true);
    expect(decisions.filter((decision) => decision.ok && !decision.already)).toHaveLength(1);
    // Une seule création d'offre et une seule création de commande dans l'audit.
    const audits = await db.select().from(schema.auditLog)
      .where(eq(schema.auditLog.entityId, second.offerId));
    const created = await db.select().from(schema.auditLog)
      .where(eq(schema.auditLog.action, "commercial_order.created"));
    expect(audits.filter((row) => row.action === "commercial_offer.accepted")).toHaveLength(1);
    expect(created.filter((row) =>
      (row.after as { offerId?: string } | null)?.offerId === second.offerId)).toHaveLength(1);
    const orders = await db.select().from(schema.commercialOrders)
      .where(eq(schema.commercialOrders.dossierId, dossier.id));
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      offerId: second.offerId, idempotencyKey: "offer:" + second.offerId,
      currency: "EUR", total: "66.00", status: "confirmed",
    });
    expect(decisions.every((decision) => decision.ok && decision.order?.id === orders[0]!.id)).toBe(true);
    const orderLines = await db.select().from(schema.commercialOrderLines)
      .where(eq(schema.commercialOrderLines.orderId, orders[0]!.id));
    expect(orderLines.map((line) => line.unitPrice).sort()).toEqual(["12.50", "6.00", "8.00"]);
    expect(orderLines.map((line) => line.fulfillmentPath).sort()).toEqual(["production", "stock", "stock"]);
    for (const line of orderLines) {
      expect(line).toMatchObject({ status: "pending", shippedQuantity: 0, deliveredQuantity: 0 });
    }
    expect((await getDossier(dossier.id))?.order?.shipments).toEqual([]);

    // 6. Côté client, seule la dernière révision porte une commande.
    //    L'espion a reçu un seul message « offre acceptée » pour la révision 2.
    const acceptedMails = vi.mocked(submitLocal).mock.calls
      .map(([payload]) => payload.subject)
      .filter((subject) => subject.startsWith("Offre acceptée"));
    expect(acceptedMails).toHaveLength(1);
    const clientView = (await listDossiersForEmail(email)).find((row) => row.id === dossier.id);
    expect(clientView?.status).toBe("ordered");
    expect(clientView?.order).toMatchObject({ id: orders[0]!.id, total: "66.00" });
    expect(clientView?.order?.lines).toHaveLength(3);
    expect(clientView?.offers.find((offer) => offer.id === second.offerId)?.status).toBe("accepted");
  },
  30000,
);
