// Recette lot AO · Vérifier les colis et les reliquats (#162) — écarts
// restants laissés par la recette de départ (docs/recette-162.md) :
//   commande mixte fictive, DEUX dates (échéance de ligne révisée),
//   DEUX colis, une livraison partielle, reprise après incident du transport,
//   autorisation, ancien et nouveau délai, colisage sans prix.
//
// Le test est ignoré par défaut. Il exige SEMEL_AO_162=1 et une base
// jetable dont le nom est explicitement semel_162_test (jamais une base
// partagée). Voir docs/recette-AO-162.md pour les commandes.
import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../_core/db";
import { applyInventoryOperation } from "../db";
import { localReady } from "./vds-mail";
import {
  acceptOfferForCustomer,
  allocateStockForLine,
  carrierDelivery,
  changeLineTargetDate,
  createDossier,
  createShipmentWithLines,
  getDossier,
  markShipmentDelivered,
  publishOfferValidated,
  saveOfferDraft,
  sendCarrierPacking,
  shipmentDocument,
  validateOffer,
} from "./commercial-flow";

// Aucun courriel réel : la couche SMTP est remplacée par un espion local.
// submitLocal est pilotable pour simuler l'incident du transport.
vi.mock("./vds-mail", async (original) => {
  const actual = (await original()) as Record<string, unknown>;
  return {
    ...actual,
    localReady: () => true,
    submitLocal: vi.fn(async () => "test-message"),
  };
});
vi.mock("./fcm", () => ({
  sendPushToAdmins: vi.fn(async () => ({ sent: 0, failed: 0 })),
  sendPushToUser: vi.fn(async () => ({ sent: 0, failed: 0 })),
  orderStepPushContent: () => ({}),
}));

type ShipResult = Awaited<ReturnType<typeof createShipmentWithLines>>;

function refusal(result: ShipResult): string | null {
  return result.ok ? null : result.error;
}

const describeDb = process.env.SEMEL_AO_162 === "1" ? describe : describe.skip;

// Dates fictives du scénario : l'ancien délai annoncé au client, puis le
// délai révisé après l'incident du transport.
const OLD_DATE = "2099-03-10";
const NEW_DATE = "2099-04-22";

describeDb("recette AO #162 — deux dates, deux colis, livraison partielle, reprise transport", () => {
  it("couvre autorisation, délai révisé, colisage sans prix et reprise après incident", async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(url.hostname).toBe("127.0.0.1");
    expect(url.pathname).toBe("/semel_162_test");

    const key = randomUUID().slice(0, 8);
    const suffix = "@example.invalid";
    const staff = await db
      .insert(schema.users)
      .values({ email: "qa-ao-162-admin-" + key + suffix, role: "admin" })
      .returning();
    const actorId = staff[0].id;
    const actorEmail = staff[0].email;
    const customer = await db
      .insert(schema.users)
      .values({ email: "qa-ao-162-client-" + key + suffix })
      .returning();
    const customerId = customer[0].id;
    const customerEmail = customer[0].email;
    const otherEmail = "qa-ao-162-other-" + key + suffix;

    // Produits fictifs : un sur stock, un en fabrication.
    const codeStock = "TAO-STOCK-" + key;
    const codeProd = "TAO-PROD-" + key;
    const stockProduct = await db
      .insert(schema.products)
      .values({
        code: codeStock,
        nsn: "9999-00-162-1001",
        partNumber: "TAO-PN-1",
        nameFr: "Article stock recette AO",
        nameTr: "Stok test AO",
        nameAr: "منتج اختبار",
        nameEn: "AO stock test item",
        category: "test",
        platform: "test",
      })
      .returning();
    await db
      .insert(schema.products)
      .values({
        code: codeProd,
        nsn: "9999-00-162-1002",
        partNumber: "TAO-PN-2",
        nameFr: "Article fabrication recette AO",
        nameTr: "Üretim test AO",
        nameAr: "منتج تصنيع",
        nameEn: "AO production test item",
        category: "test",
        platform: "test",
      })
      .returning();

    // Stock physique de départ : 10 unités, mouvement d'entrée tracé.
    const opening = await applyInventoryOperation(
      {
        operationId: randomUUID(),
        productId: stockProduct[0].id,
        action: "opening",
        quantity: 10,
        reference: "RECETTE-AO-162-" + key,
        note: "Stock initial de recette AO",
      },
      actorId,
    );
    expect(opening).toMatchObject({ duplicate: false });

    // Commande mixte fictive : 4 sur stock + 2 en fabrication.
    const dossier = await createDossier({
      customerName: "Client Recette AO 162",
      customerEmail,
      customerCompany: "Entité test AO",
      locale: "fr",
      currency: "EUR",
      lines: [
        { productCode: codeStock, productName: "Article stock recette AO", quantity: 4, fulfillmentPath: "stock" },
        { productCode: codeProd, productName: "Article fabrication recette AO", quantity: 2, fulfillmentPath: "production" },
      ],
      actorId,
      actorEmail,
    });

    // Offre : 4 × 10,00 € + 2 × 20,00 € = 80,00 €, frais de transport 5,00 €.
    const draft = await saveOfferDraft({
      dossierId: dossier.id,
      actorId,
      actorEmail,
      validUntil: "2099-01-01",
      shippingAmount: "5.00",
      lines: [
        { productCode: codeStock, productName: "Article stock recette AO", quantity: 4, unitPrice: "10.00", fulfillmentPath: "stock" },
        { productCode: codeProd, productName: "Article fabrication recette AO", quantity: 2, unitPrice: "20.00", fulfillmentPath: "production" },
      ],
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) throw new Error(draft.error);

    // ── Autorisation : seul un rôle habilité valide l'offre ─────────────────
    const forbidden = await validateOffer({
      offerId: draft.offerId,
      actorId,
      actorEmail,
      actorRole: "staff",
    });
    expect(forbidden).toMatchObject({ ok: false, error: "Rôle non habilité à valider une offre." });
    const validation = await validateOffer({ offerId: draft.offerId, actorId, actorEmail, actorRole: "admin" });
    expect(validation).toMatchObject({ ok: true });
    // Rejeu de la validation : état existant, aucun doublon.
    expect(await validateOffer({ offerId: draft.offerId, actorId, actorEmail, actorRole: "admin" }))
      .toMatchObject({ ok: true, already: true });

    const published = await publishOfferValidated({ offerId: draft.offerId, actorId, actorEmail });
    if (!published.ok) throw new Error("publication: " + published.error);
    expect(published).toMatchObject({ ok: true, sent: true });

    // Autorisation à l'acceptation : une autre adresse est refusée.
    const stranger = await acceptOfferForCustomer({
      offerId: draft.offerId,
      customerId,
      email: otherEmail,
      name: "Client Recette AO 162",
    });
    expect(stranger.ok).toBe(false);
    const accepted = await acceptOfferForCustomer({
      offerId: draft.offerId,
      customerId,
      email: customerEmail,
      name: "Client Recette AO 162",
    });
    if (!accepted.ok || !accepted.order) throw new Error("acceptation refusée");
    const orderId = accepted.order.id;

    const before = await getDossier(dossier.id);
    const stockLine = before!.order!.lines.find((line) => line.productCode === codeStock)!;
    const prodLine = before!.order!.lines.find((line) => line.productCode === codeProd)!;
    expect(before!.order!.status).toBe("confirmed");
    // Aucune date d'échéance au départ : le délai n'est pas encore annoncé.
    expect(stockLine.targetDate).toBeNull();
    expect(prodLine.targetDate).toBeNull();

    // ── Deux dates : ancien délai, puis délai révisé après incident ────────
    const announced = await changeLineTargetDate({
      lineId: prodLine.id,
      newDate: OLD_DATE,
      reasonInternal: "Délai de fabrication annoncé",
      customerMessage: "Livraison prévue le " + OLD_DATE,
      actorId,
      actorEmail,
    });
    expect(announced).toMatchObject({ ok: true, notified: true });
    if (!announced.ok) throw new Error("date initiale");
    expect(announced.change).toMatchObject({ previousDate: null, newDate: OLD_DATE });
    expect(
      (await db.select().from(schema.commercialOrderLines)
        .where(eq(schema.commercialOrderLines.id, prodLine.id)))[0].targetDate,
    ).toBe(OLD_DATE);

    // Sortie de stock des 4 unités : mouvement `issue` tracé, solde 10 → 6.
    const issueOnce = () => allocateStockForLine({
      lineId: stockLine.id,
      quantity: 4,
      actorId,
      actorEmail,
      note: "Sortie de stock ligne " + codeStock,
    });
    const issues = await Promise.all([issueOnce(), issueOnce()]);
    expect(issues.filter(i => i.ok)).toHaveLength(1);
    const movements = () => db.select().from(schema.inventoryMovements)
      .where(eq(schema.inventoryMovements.productId,stockProduct[0].id));
    expect((await movements()).filter(m=>m.action==="issue")).toHaveLength(1);
    const balances = await db
      .select()
      .from(schema.inventoryBalances)
      .where(eq(schema.inventoryBalances.productId, stockProduct[0].id));
    expect(balances.reduce((sum, row) => sum + row.quantity, 0)).toBe(6);

    // ── Colis 1 : les 4 unités de stock ─────────────────────────────────────
    const first = await createShipmentWithLines({
      orderId,
      actorId,
      actorEmail,
      carrier: "Transporteur test AO",
      trackingNumber: "TR-AO-1",
      packages: 1,
      grossWeightKg: "1.500",
      netWeightKg: "1.200",
      lines: [{ orderLineId: stockLine.id, quantity: 4 }],
    });
    if (!first.ok) throw new Error(first.error);
    expect(first.shipment.status).toBe("in_transit");

    // ── Reliquat après colis 1 : stock soldé, fabrication 0/2 ───────────────
    const afterFirst = await getDossier(dossier.id);
    const stockAfter = afterFirst!.order!.lines.find((line) => line.id === stockLine.id)!;
    const prodAfter = afterFirst!.order!.lines.find((line) => line.id === prodLine.id)!;
    expect(stockAfter).toMatchObject({ shippedQuantity: 4, deliveredQuantity: 0 });
    expect(stockAfter.quantity - stockAfter.shippedQuantity).toBe(0);
    expect(prodAfter).toMatchObject({ shippedQuantity: 0, deliveredQuantity: 0, status: "pending" });
    expect(prodAfter.quantity - prodAfter.shippedQuantity).toBe(2);
    expect(afterFirst!.order!.status).toBe("partially_shipped");

    // La ligne de fabrication n'est pas encore prête : colis refusé.
    const tooEarly = await createShipmentWithLines({
      orderId,
      actorId,
      actorEmail,
      carrier: "Transporteur test AO",
      lines: [{ orderLineId: prodLine.id, quantity: 2 }],
    });
    expect(refusal(tooEarly)).toBe("Vérifiez les lignes disponibles, les quantités et les colis déjà expédiés.");

    // Fabrication prête, puis expédition du colis 2.
    for (const status of ["in_production", "qc", "ready"] as const) {
      const moved = await db
        .update(schema.commercialOrderLines)
        .set({ status })
        .where(eq(schema.commercialOrderLines.id, prodLine.id))
        .returning();
      expect(moved[0].status).toBe(status);
    }
    const second = await createShipmentWithLines({
      orderId,
      actorId,
      actorEmail,
      carrier: "Transporteur test AO",
      trackingNumber: "TR-AO-2",
      packages: 1,
      lines: [{ orderLineId: prodLine.id, quantity: 2 }],
    });
    if (!second.ok) throw new Error(second.error);
    expect(second.sent).toBe(true);
    const afterSecond = await getDossier(dossier.id);
    expect(afterSecond!.order!.status).toBe("shipped");
    expect(afterSecond!.order!.shipments).toHaveLength(2);

    // ── Incident du transport : colis 1 livré, colis 2 perdu puis retrouvé ──
    // Livraison partielle : seul le colis 1 est remis, avec preuve.
    const receive = () => markShipmentDelivered({shipmentId:first.shipment.id, actorId, proofReference:"POD-AO-1"});
    await db.update(schema.commercialOrders).set({status:"cancelled"}).where(eq(schema.commercialOrders.id,orderId));
    const beforeCancel = await getDossier(dossier.id);
    expect(await receive()).toMatchObject({ok:false,error:"Commande annulée."});
    const refused = await getDossier(dossier.id);
    expect(refused!.order!.lines).toEqual(beforeCancel!.order!.lines);
    expect(refused!.order!.events).toEqual(beforeCancel!.order!.events);
    expect(refused!.order!.shipments).toEqual(beforeCancel!.order!.shipments);
    await db.update(schema.commercialOrders).set({status:"shipped"}).where(eq(schema.commercialOrders.id,orderId));
    const receipts = await Promise.all([receive(),receive()]);
    expect(receipts).toEqual(expect.arrayContaining([
      expect.objectContaining({ok:true,already:true}),expect.objectContaining({ok:true,already:false}),
    ]));
    const partial = await getDossier(dossier.id);
    expect(partial!.order!.events.filter(e=>e.type==="shipment" && e.status==="delivered")).toHaveLength(1);
    expect(partial!.order!.status).toBe("partially_delivered");
    expect(partial!.order!.lines.find((line) => line.id === stockLine.id))
      .toMatchObject({ shippedQuantity: 4, deliveredQuantity: 4 });
    expect(partial!.order!.lines.find((line) => line.id === prodLine.id))
      .toMatchObject({ shippedQuantity: 2, deliveredQuantity: 0 });

    // Incident transporteur : le colis 2 passe en `exception`.
    const [incident] = await db
      .update(schema.commercialShipments)
      .set({ status: "exception", note: "Incident transporteur simulé (fictif)", updatedAt: new Date() })
      .where(eq(schema.commercialShipments.id, second.shipment.id))
      .returning();
    expect(incident.status).toBe("exception");
    // La commande n'est pas close par l'incident : le reliquat reste ouvert.
    expect((await getDossier(dossier.id))!.order!.status).toBe("partially_delivered");

    // Reprise : le colis 2 est marqué livré après enquête (preuve).
    const resumed = await markShipmentDelivered({
      shipmentId: second.shipment.id,
      actorId,
      proofReference: "POD-AO-2",
    });
    expect(resumed).toMatchObject({ ok: true, already: false });
    // Rejeu de la reprise : aucun doublon, aucune seconde livraison.
    expect(await markShipmentDelivered({ shipmentId: second.shipment.id, actorId }))
      .toMatchObject({ ok: true, already: true });
    expect((await movements()).filter(m => m.action === "issue")).toHaveLength(1);
    const remaining = await db.select().from(schema.inventoryBalances)
      .where(eq(schema.inventoryBalances.productId,stockProduct[0].id));
    expect(remaining.reduce((sum,row)=>sum+row.quantity,0)).toBe(6);
    const final = await getDossier(dossier.id);
    expect(final!.order!.status).toBe("delivered");
    expect(final!.order!.lines.map((line) => [line.shippedQuantity, line.deliveredQuantity])).toEqual([
      [4, 4],
      [2, 2],
    ]);

    // ── Délai révisé après incident : ancienne et nouvelle date conservées ──
    const revised = await changeLineTargetDate({
      lineId: prodLine.id,
      newDate: NEW_DATE,
      reasonInternal: "Incident transporteur sur le colis 2",
      customerMessage: "Nouveau délai proposé : " + NEW_DATE,
      actorId,
      actorEmail,
    });
    expect(revised).toMatchObject({ ok: true, notified: true });
    if (!revised.ok) throw new Error("date révisée");
    expect(revised.change).toMatchObject({ previousDate: OLD_DATE, newDate: NEW_DATE });

    const dates = await db
      .select()
      .from(schema.commercialDateChanges)
      .where(eq(schema.commercialDateChanges.orderId, orderId));
    expect(dates).toHaveLength(2);
    expect(dates.map((row) => [row.previousDate, row.newDate])).toEqual(
      expect.arrayContaining([
        [null, OLD_DATE],
        [OLD_DATE, NEW_DATE],
      ]),
    );
    const events = await db
      .select()
      .from(schema.commercialOrderEvents)
      .where(eq(schema.commercialOrderEvents.orderId, orderId));
    expect(events.filter((row) => row.type === "date_change").map((row) => row.note)).toEqual(
      expect.arrayContaining([`— → ${OLD_DATE}`, `${OLD_DATE} → ${NEW_DATE}`]),
    );
    // La ligne porte le nouveau délai, l'ancien reste dans l'historique.
    const lineAfterDate = (await getDossier(dossier.id))!.order!.lines.find((line) => line.id === prodLine.id)!;
    expect(lineAfterDate.targetDate).toBe(NEW_DATE);

    // ── Colisage sans prix, et accès de l'autre client ──────────────────────
    const own = await shipmentDocument(first.shipment.id, { customerEmail });
    expect(own?.number).toMatch(/^PL-/);
    expect(own?.pdf.startsWith("JVBERi0")).toBe(true);
    expect(await shipmentDocument(first.shipment.id, { customerEmail: otherEmail })).toBeNull();
    expect(await shipmentDocument(first.shipment.id, { customerEmail: otherEmail.toUpperCase() })).toBeNull();

    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.load(Buffer.from(own!.pdf, "base64"));
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: Buffer.from(own!.pdf, "base64") });
    const extracted = await parser.getText();
    await parser.destroy();
    const documentText = extracted.text.replace(/\s+/g, " ");
    expect(documentText).toContain("TR-AO-1");
    expect(documentText).toContain(codeStock);
    // Ni prix unitaire, ni total, ni frais de transport, ni devise.
    for (const forbiddenAmount of ["10.00", "20.00", "80.00", "5.00", "EUR"]) {
      expect(documentText).not.toContain(forbiddenAmount);
    }

    // ── Envoi transporteur : un seul destinataire, reprise après échec ──────
    const submitLocal = (await import("./vds-mail")).submitLocal as unknown as
      ReturnType<typeof vi.fn>;
    const carrier = {
      shipmentId: first.shipment.id,
      recipient: "logistique-ao-162-" + key + suffix,
      carrier: "Transporteur test AO",
      confirmed: true as const,
      actorId,
    };
    // Destinataire = adresse du client : refusé, aucun envoi.
    expect((await sendCarrierPacking({ ...carrier, recipient: customerEmail })).outcome).toBe("invalid");
    // Transporteur différent de celui du colisage : refusé.
    expect((await sendCarrierPacking({ ...carrier, carrier: "Autre transporteur" })).outcome).toBe("invalid");

    // Incident du transport : l'envoi échoue, la trace reste en `failed`.
    submitLocal.mockRejectedValueOnce(new Error("SMTP indisponible (fictif)"));
    expect((await sendCarrierPacking(carrier)).outcome).toBe("failed");
    expect(await carrierDelivery(first.shipment.id)).toMatchObject({ status: "failed", recipient: carrier.recipient });

    // Reprise : le même destinataire peut être relancé, et passe en `sent`.
    expect((await sendCarrierPacking(carrier)).outcome).toBe("sent");
    expect(await carrierDelivery(first.shipment.id)).toMatchObject({ status: "sent", recipient: carrier.recipient });

    // Un autre destinataire ne peut pas détourner un colisage déjà tracé.
    expect((await sendCarrierPacking({ ...carrier, recipient: "autre-" + carrier.recipient })).outcome).toBe("locked");
    // Le colisage n'est jamais servi au transporteur par l'accès client.
    expect(await shipmentDocument(first.shipment.id, { customerEmail: carrier.recipient })).toBeNull();
    expect(localReady()).toBe(true);
  }, 180000);
});
