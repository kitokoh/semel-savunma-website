// Recette lot L · Livraison partielle (#162) — scénario d'intégration sur une
// base temporaire locale, sur le code de production non modifié :
//   commande mixte (stock + fabrication), deux expéditions, quantité
//   excessive, deux validations simultanées, nouvelle tentative, reliquat,
//   mouvements de stock, colisage sans prix et accès de l'autre client.
//
// Le test est ignoré par défaut. Il exige SEMEL_PARTIAL_162=1 et une base
// jetable dont le nom est explicitement semel_162_test (jamais une base
// partagée). Voir docs/recette-162.md pour les commandes.
import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../_core/db";
import { applyInventoryOperation } from "../db";
import { localReady } from "./vds-mail";
import {
  acceptOfferForCustomer,
  allocateStockForLine,
  createDossier,
  createShipmentWithLines,
  getDossier,
  listDossiersForEmail,
  markShipmentDelivered,
  publishOfferValidated,
  saveOfferDraft,
  sendCarrierPacking,
  shipmentDocument,
  validateOffer,
} from "./commercial-flow";

// Aucun courriel réel : la couche SMTP est remplacée par un espion local.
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

// createShipmentWithLines renvoie une union de résultats ; on extrait l'erreur
// ou l'expédition selon le cas.
type ShipResult = Awaited<ReturnType<typeof createShipmentWithLines>>;
type OkShipment = Extract<ShipResult, { ok: true }>;

function refusal(result: ShipResult): string | null {
  return result.ok ? null : result.error;
}

const describeDb = process.env.SEMEL_PARTIAL_162 === "1" ? describe : describe.skip;

describeDb("recette #162 — commande mixte, deux expéditions", () => {
  it("contrôle le reliquat, les mouvements, le colisage sans prix et l'accès de l'autre client", async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(url.hostname).toBe("127.0.0.1");
    expect(url.pathname).toBe("/semel_162_test");

    const key = randomUUID().slice(0, 8);
    const suffix = "@example.invalid";
    const staff = await db
      .insert(schema.users)
      .values({ email: "qa-162-admin-" + key + suffix, role: "admin" })
      .returning();
    const actorId = staff[0].id;
    const customer = await db
      .insert(schema.users)
      .values({ email: "qa-162-client-" + key + suffix })
      .returning();
    const customerId = customer[0].id;
    const customerEmail = customer[0].email;
    const otherEmail = "qa-162-other-" + key + suffix;

    // Produits de test : un sur stock, un en fabrication.
    const codeStock = "T162-STOCK-" + key;
    const codeProd = "T162-PROD-" + key;
    const stockProduct = await db
      .insert(schema.products)
      .values({
        code: codeStock,
        nsn: "9999-00-162-0001",
        partNumber: "T162-PN-1",
        nameFr: "Article stock test",
        nameTr: "Stok test",
        nameAr: "منتج اختبار",
        nameEn: "Stock test item",
        category: "test",
        platform: "test",
      })
      .returning();
    await db
      .insert(schema.products)
      .values({
        code: codeProd,
        nsn: "9999-00-162-0002",
        partNumber: "T162-PN-2",
        nameFr: "Article fabrication test",
        nameTr: "Üretim test",
        nameAr: "منتج تصنيع",
        nameEn: "Production test item",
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
        reference: "RECETTE-162-" + key,
        note: "Stock initial de recette",
      },
      actorId,
    );
    expect(opening).toMatchObject({ duplicate: false });
    expect(typeof opening.movementId).toBe("string");

    // Dossier mixte : 5 sur stock + 3 en fabrication.
    const dossier = await createDossier({
      customerName: "Client Recette 162",
      customerEmail,
      customerCompany: "Entité test",
      locale: "fr",
      currency: "EUR",
      lines: [
        { productCode: codeStock, productName: "Article stock test", quantity: 5, fulfillmentPath: "stock" },
        { productCode: codeProd, productName: "Article fabrication test", quantity: 3, fulfillmentPath: "production" },
      ],
      actorId,
      actorEmail: staff[0].email,
    });

    // Offre : 5 × 10,00 € + 3 × 20,00 € = 110,00 €.
    const draft = await saveOfferDraft({
      dossierId: dossier.id,
      actorId,
      actorEmail: staff[0].email,
      validUntil: "2099-01-01",
      lines: [
        { productCode: codeStock, productName: "Article stock test", quantity: 5, unitPrice: "10.00", fulfillmentPath: "stock" },
        { productCode: codeProd, productName: "Article fabrication test", quantity: 3, unitPrice: "20.00", fulfillmentPath: "production" },
      ],
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) throw new Error(draft.error);

    // Deux validations simultanées par le même rôle habilité : une seule passe,
    // la seconde ne fait qu'accuser la validation déjà enregistrée.
    const validations = await Promise.all([
      validateOffer({ offerId: draft.offerId, actorId, actorEmail: staff[0].email, actorRole: "admin" }),
      validateOffer({ offerId: draft.offerId, actorId, actorEmail: staff[0].email, actorRole: "admin" }),
    ]);
    expect(validations.every((result) => result.ok)).toBe(true);
    expect(
      validations.filter((result) => result.ok && !("already" in result && result.already)),
    ).toHaveLength(1);
    expect(
      validations.filter((result) => result.ok && "already" in result && result.already),
    ).toHaveLength(1);
    // Un rôle non habilité ne peut pas valider.
    expect(
      await validateOffer({ offerId: draft.offerId, actorId, actorEmail: staff[0].email, actorRole: "staff" }),
    ).toMatchObject({ ok: false });

    // Publication et acceptation : une seule commande, même en double clic.
    const published = await publishOfferValidated({
      offerId: draft.offerId,
      actorId,
      actorEmail: staff[0].email,
    });
    if (!published.ok) throw new Error("publication: " + published.error);
    expect(published).toMatchObject({ ok: true, sent: true });
    const acceptances = await Promise.all([
      acceptOfferForCustomer({ offerId: draft.offerId, customerId, email: customerEmail, name: "Client Recette 162" }),
      acceptOfferForCustomer({ offerId: draft.offerId, customerId, email: customerEmail, name: "Client Recette 162" }),
    ]);
    expect(acceptances.every((result) => result.ok)).toBe(true);
    const orderIds = new Set(
      acceptances.flatMap((result) => (result.ok && result.order ? [result.order.id] : [])),
    );
    expect(orderIds.size).toBe(1);
    const orderId = [...orderIds][0];

    const before = await getDossier(dossier.id);
    const stockLine = before!.order!.lines.find((line) => line.productCode === codeStock)!;
    const prodLine = before!.order!.lines.find((line) => line.productCode === codeProd)!;
    expect(before!.order!.status).toBe("confirmed");

    // ── 1. Quantité excessive ────────────────────────────────────────────────
    const excessive = await allocateStockForLine({
      lineId: stockLine.id,
      quantity: 6,
      actorId,
      actorEmail: staff[0].email,
    });
    expect(excessive).toMatchObject({ ok: false, error: "Quantité à sortir invalide (reste 5)." });
    expect((await allocateStockForLine({ lineId: prodLine.id, quantity: 1, actorId })).ok).toBe(false);

    const overShip = await createShipmentWithLines({
      orderId,
      actorId,
      carrier: "Transporteur test",
      lines: [{ orderLineId: stockLine.id, quantity: 6 }],
    });
    expect(refusal(overShip)).toBe("Vérifiez les lignes disponibles, les quantités et les colis déjà expédiés.");

    // Ligne fabrication pas encore prête : rien à expédier.
    const tooEarly = await createShipmentWithLines({
      orderId,
      actorId,
      carrier: "Transporteur test",
      lines: [{ orderLineId: prodLine.id, quantity: 1 }],
    });
    expect(refusal(tooEarly)).toBe("Vérifiez les lignes disponibles, les quantités et les colis déjà expédiés.");

    // ── 2. Sortie de stock : 5 unités, mouvement tracé ──────────────────────
    const issued = await allocateStockForLine({
      lineId: stockLine.id,
      quantity: 5,
      actorId,
      actorEmail: staff[0].email,
      note: "Sortie de stock ligne " + codeStock,
    });
    expect(issued.ok).toBe(true);
    async function checkCustomerShipment(qty: number, status: string) {
      const mine = (await listDossiersForEmail(customerEmail)).find(item => item.id === dossier.id);
      expect(mine?.order?.status).toBe(status);
      expect(mine?.order?.lines.find(item => item.id === stockLine.id))
        .toMatchObject({ shippedQuantity: qty, status: qty < 5 ? "allocated" : "shipped" });
    }
    await checkCustomerShipment(0, "in_progress");
    const movements = await db
      .select()
      .from(schema.inventoryMovements)
      .where(eq(schema.inventoryMovements.productId, stockProduct[0].id));
    const issues = movements.filter((row) => row.action === "issue");
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ quantity: 5, actorId });
    const balances = await db
      .select()
      .from(schema.inventoryBalances)
      .where(eq(schema.inventoryBalances.productId, stockProduct[0].id));
    expect(balances.reduce((sum, row) => sum + row.quantity, 0)).toBe(5);

    // ── 3. Première expédition : colis stock de 3 sur les 5 sortis ───────────
    const first = await createShipmentWithLines({
      orderId,
      actorId,
      actorEmail: staff[0].email,
      carrier: "Transporteur test",
      trackingNumber: "TR-162-A",
      packages: 1,
      grossWeightKg: "1.500",
      netWeightKg: "1.200",
      lines: [{ orderLineId: stockLine.id, quantity: 3 }],
    });
    if (!first.ok) throw new Error(first.error);
    expect(first.shipment.status).toBe("in_transit");
    await checkCustomerShipment(3, "partially_shipped");

    // ── 4. Deux validations simultanées du même colis : une seule passe ──────
    const race = await Promise.all([
      createShipmentWithLines({
        orderId,
        actorId,
        carrier: "Transporteur test",
        trackingNumber: "TR-162-RACE-1",
        lines: [{ orderLineId: stockLine.id, quantity: 2 }],
      }),
      createShipmentWithLines({
        orderId,
        actorId,
        carrier: "Transporteur test",
        trackingNumber: "TR-162-RACE-2",
        lines: [{ orderLineId: stockLine.id, quantity: 2 }],
      }),
    ]);
    const winners = race.filter((result): result is OkShipment => result.ok);
    expect(winners).toHaveLength(1);
    const loser = race.find((result) => !result.ok);
    expect(loser && !loser.ok ? loser.error : null).toBe("Commande modifiée. Actualisez les quantités.");

    // ── 5. Nouvelle tentative du colis perdant : plus rien à expédier ────────
    const retry = await createShipmentWithLines({
      orderId,
      actorId,
      carrier: "Transporteur test",
      trackingNumber: "TR-162-RACE-1",
      lines: [{ orderLineId: stockLine.id, quantity: 2 }],
    });
    expect(refusal(retry)).toBe("Vérifiez les lignes disponibles, les quantités et les colis déjà expédiés.");

    // ── 6. Reliquat par ligne ───────────────────────────────────────────────
    await checkCustomerShipment(5, "partially_shipped");
    const afterStock = await getDossier(dossier.id);
    const stockAfter = afterStock!.order!.lines.find((line) => line.id === stockLine.id)!;
    const prodAfter = afterStock!.order!.lines.find((line) => line.id === prodLine.id)!;
    expect(stockAfter).toMatchObject({ shippedQuantity: 5, deliveredQuantity: 0 });
    expect(stockAfter.quantity - stockAfter.shippedQuantity).toBe(0);
    expect(prodAfter).toMatchObject({ shippedQuantity: 0, deliveredQuantity: 0, status: "pending" });
    expect(prodAfter.quantity - prodAfter.shippedQuantity).toBe(3);
    expect(afterStock!.order!.status).toBe("partially_shipped");

    // La fabrication avance jusqu'à « prêt logistique ».
    for (const status of ["in_production", "qc", "ready"] as const) {
      const moved = await db
        .update(schema.commercialOrderLines)
        .set({ status })
        .where(eq(schema.commercialOrderLines.id, prodLine.id))
        .returning();
      expect(moved[0].status).toBe(status);
    }

    // ── 7. Deuxième expédition : reliquat fabrication (3) ───────────────────
    const second = await createShipmentWithLines({
      orderId,
      actorId,
      actorEmail: staff[0].email,
      carrier: "Transporteur test",
      trackingNumber: "TR-162-B",
      packages: 1,
      lines: [{ orderLineId: prodLine.id, quantity: 3 }],
    });
    if (!second.ok) throw new Error(second.error);
    expect(second.sent).toBe(true);

    // ── 8. Livraison du colis 1 puis du colis 2 : statut global cohérent ────
    // Les trois colis du lot A (3 + 2) puis le colis B (3) sont remis au client.
    const deliveredFirst = await markShipmentDelivered({
      shipmentId: first.shipment.id,
      actorId,
      proofReference: "POD-162-A",
    });
    expect(deliveredFirst).toMatchObject({ ok: true, already: false });
    const deliveredRace = await markShipmentDelivered({
      shipmentId: winners[0].shipment.id,
      actorId,
      proofReference: "POD-162-A2",
    });
    expect(deliveredRace).toMatchObject({ ok: true, already: false });
    const deliveredSecond = await markShipmentDelivered({
      shipmentId: second.shipment.id,
      actorId,
      proofReference: "POD-162-B",
    });
    expect(deliveredSecond).toMatchObject({ ok: true, already: false });
    const final = await getDossier(dossier.id);
    expect(final!.order!.status).toBe("delivered");
    expect(final!.order!.lines.map((line) => [line.shippedQuantity, line.deliveredQuantity])).toEqual([
      [5, 5],
      [3, 3],
    ]);

    // ── 9. Colisage sans prix et accès de l'autre client ────────────────────
    const own = await shipmentDocument(first.shipment.id, { customerEmail });
    expect(own?.number).toMatch(/^PL-/);
    expect(own?.pdf.startsWith("JVBERi0")).toBe(true);
    expect(await shipmentDocument(first.shipment.id, { customerEmail: otherEmail })).toBeNull();
    expect(await shipmentDocument(first.shipment.id, { customerEmail: otherEmail.toUpperCase() })).toBeNull();
    expect(await shipmentDocument(first.shipment.id, { customerEmail: " " + customerEmail })).not.toBeNull();

    // Le colisage n'emporte ni prix ni montant : les lignes du document
    // archivé portent la quantité, jamais le prix unitaire.
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.load(Buffer.from(own!.pdf, "base64"));
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: Buffer.from(own!.pdf, "base64") });
    const extracted = await parser.getText();
    await parser.destroy();
    const documentText = extracted.text.replace(/\s+/g, " ");
    expect(documentText).toContain("TR-162-A");
    expect(documentText).toContain(codeStock);
    expect(documentText).not.toContain("10.00");
    expect(documentText).not.toContain("110.00");
    expect(documentText).not.toContain("20.00");

    // Le transporteur ne reçoit que le colisage archivé, jamais une autre adresse.
    const carrier = await sendCarrierPacking({
      shipmentId: first.shipment.id,
      recipient: "logistique-162-" + key + suffix,
      carrier: "Transporteur test",
      confirmed: true,
      actorId,
    });
    expect(carrier.outcome).toBe("sent");

    // ── 10. Rejeu : la livraison déjà enregistrée ne double rien ────────────
    const replay = await markShipmentDelivered({ shipmentId: first.shipment.id, actorId });
    expect(replay).toMatchObject({ ok: true, already: true });
    const afterReplay = await getDossier(dossier.id);
    expect(afterReplay!.order!.lines.find((line) => line.id === stockLine.id)).toMatchObject({
      shippedQuantity: 5,
      deliveredQuantity: 5,
    });
    expect(localReady()).toBe(true);
  }, 120000);
});
