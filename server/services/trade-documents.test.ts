import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { PDFDocument } from "pdf-lib";
import jpeg from "jpeg-js";
import { eq } from "drizzle-orm";
import { db, schema } from "../_core/db";
import { buildInvoicePdf, buildInvoicePages, acceptedCopy, type InvoiceData } from "./invoice-pdf";
import { validPdf, prepareMail, submitLocal } from "./vds-mail";
import { normalizeMarks, selectMarks, readOwnSigner, saveOwnSigner } from "./trade-profile";
import {
  acceptOfferForCustomer,
  ensureOrderForAcceptedOffer,
  createShipmentWithLines,
  deliverShipmentDocument,
  getDossier,
  issueProforma,
  markShipmentDelivered,
  parcelContents,
  publishOfferValidated, publishOfferBatch, validateOffer, saveOfferDraft, resendOffer,
  shipmentDocument, sendCarrierPacking, carrierDelivery,
  getOfferPdfForCustomer,
} from "./commercial-flow";
vi.mock("./vds-mail", async (original) => ({
  ...(await original<typeof import("./vds-mail")>()),
  localReady: () => true,
  submitLocal: vi.fn(async () => "test-message"),
}));
vi.mock("./fcm", () => ({ sendPushToAdmins: vi.fn(), sendPushToUser: vi.fn(), orderStepPushContent: () => ({}) }));
const logo =
  "data:image/jpeg;base64," +
  jpeg.encode({ width: 12, height: 8, data: Buffer.alloc(12 * 8 * 4, 180) }).data.toString("base64");
const profile = {
  name: "Signatory",
  position: "Export",
  signature: logo,
  stamp: logo,
  defaults: { signature: true, stamp: false, request: true },
};
const line = {
  id: "1",
  productCode: "DEMO-1",
  productName: "Test",
  quantity: 10,
  fulfillmentPath: "stock" as const,
  shippedQuantity: 7,
  status: "allocated",
};
const base: InvoiceData = {
  reference: "PF-DEMO",
  date: "2026-12-29",
  customerName: "Équipe тест",
  customerEmail: "test@example.invalid",
  lines: [{ ...line, unitPrice: "122.71", lineTotal: "1227.10" }],
  currency: "EUR",
  totalAmount: "1227.10",
  status: "PROFORMA",
};
describe("trade documents", () => {
  it("keeps identity private and allows independent overrides", () => {
    expect(selectMarks(profile).signatory?.stamp).toBeUndefined();
    expect(selectMarks(profile, { stamp: false, signature: false, request: false })).toEqual({
      request: false,
      signatory: undefined,
    });
    expect(selectMarks(profile, { stamp: true, signature: false, request: true }).signatory?.stamp).toBe(logo);
    expect(() => normalizeMarks({ signature: "data:image/jpeg;base64,ZmFrZQ==" })).toThrow();
    expect(normalizeMarks(profile).stamp).toMatch(/^data:image\/jpeg/);
  });
  it("résout le cachet et la signature par type de document (#200)", () => {
    const typed = { ...profile, byType: {
      packing: { signature: false, stamp: false, request: false },
      quotation: { signature: false, stamp: true, request: true },
    } };
    // Le défaut du type remplace le défaut global (profile.defaults.stamp=false).
    expect(selectMarks(typed, undefined, "quotation").signatory?.stamp).toBe(logo);
    expect(selectMarks(typed, undefined, "quotation").signatory?.signature).toBeUndefined();
    // Un type sans réglage retombe sur le défaut global.
    expect(selectMarks(typed, undefined, "invoice").signatory?.signature).toBe(logo);
    expect(selectMarks(typed, undefined, "invoice").signatory?.stamp).toBeUndefined();
    // Désactivation complète par type.
    expect(selectMarks(typed, undefined, "packing").signatory).toBeUndefined();
    expect(selectMarks(typed, undefined, "packing").request).toBe(false);
    // Le choix explicite à l'émission prime sur le défaut du type.
    expect(selectMarks(typed, { signature: true, stamp: false, request: false }, "packing").signatory?.signature).toBe(logo);
    // Sans type : comportement global inchangé.
    expect(selectMarks(typed).signatory?.signature).toBe(logo);
  });
  it("checks cumulative quantities, repeated and mixed-up lines", () => {
    const packed = new Map([["1", 5]]);
    const pair = { orderLineId: "1", quantity: 2 };
    expect(parcelContents([line], packed, [pair])).toEqual([
      { productCode: "DEMO-1", productName: "Test", quantity: 2 },
    ]);
    for (const invalid of [
      [pair, pair],
      [{ ...pair, quantity: 3 }],
      [{ ...pair, quantity: 0 }],
      [{ ...pair, orderLineId: "other" }],
    ]) {
      expect(parcelContents([line], packed, invalid)).toBeNull();
    }
    expect(
      parcelContents(
        [{ ...line, fulfillmentPath: "production", status: "in_production", shippedQuantity: 0 }],
        packed,
        [pair],
      ),
    ).toBeNull();
  });
  it.each(["tr", "en", "fr", "ar", "ru", "uk"])("renders a price-free packing list in %s", (locale) => {
    const data = {
      ...base,
      locale,
      lines: base.lines.map(l=>({...l,nsn:"9999-00-000-0001",partNumber:"TEST-42"})),
      packing: { partnerType: "carrier" as const, partnerName: "Delivery", trackingNumber: "TR-987", packages: 2 },
    };
    const pages = buildInvoicePages(data);
    const text = pages
      .flat()
      .filter((b) => b.t === "text")
      .map((b) => b.text)
      .join(" ");
    expect(text).toContain("TR-987");
    expect(text).toContain("NSN 9999-00-000-0001");
    expect(text).toContain("P/N TEST-42");
    expect(text).not.toMatch(/122\.71|1227\.10|EUR/);
    expect(validPdf(buildInvoicePdf(data).toString("base64"))).toBe(true);
  });
  it("preserves the original, appends an acceptance page and prevents MIME injection", async () => {
    const original = buildInvoicePdf({
      ...base,
      signatory: profile,
      lines: Array(58).fill(base.lines[0]),
    }).toString("base64");
    const signed = await acceptedCopy(original, {
      date: new Date(),
      locale: "fr",
      name: "Client",
      images: { stamp: logo },
      number: "TEST",
      lines: [line],
    });
    const count = async (pdf: string) => (await PDFDocument.load(Buffer.from(pdf, "base64"))).getPageCount();
    expect(await count(original)).toBeGreaterThan(1);
    expect(await count(signed)).toBe(1 + (await count(original)));
    const mail = { to: ["test@example.invalid"], subject: "Example", html: "Example", sales: true, pdf: signed };
    expect(JSON.stringify(prepareMail({ ...mail, pdfFilename: "packing-list-EX.pdf" }))).toContain(
      "packing-list-EX.pdf",
    );
    expect(() => prepareMail({ ...mail, pdfFilename: "evil.pdf\r\ncc: other" })).toThrow();
  });
});

// Run only with the explicit flag and a disposable local database.
it.skipIf(process.env.SEMEL_TRADE_TEST !== "1")(
  "PostgreSQL: signed acceptance, partial dispatch, SMTP retry and concurrent requests",
  async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(url.hostname).toBe("127.0.0.1");
    expect(url.pathname).toBe("/semel_docs_test");
    const key = randomUUID().slice(0, 8);
    const email = key + "@example.invalid";
    const [user] = await db.insert(schema.users).values({ email }).returning();
    const actorId = user.id;
    await saveOwnSigner(actorId, profile);
    expect((await readOwnSigner(randomUUID())).stamp).toBeUndefined();
    const [dossier] = await db
      .insert(schema.commercialDossiers)
      .values({ reference: "DS-" + key, customerName: "Example", customerEmail: email, locale: "fr" })
      .returning();
    const [offer] = await db
      .insert(schema.commercialOffers)
      .values({ dossierId: dossier.id, number: "OFF-" + key, subtotal: "25.00", total: "25.00" })
      .returning();
    await db
      .insert(schema.commercialOfferLines)
      .values({
        offerId: offer.id,
        productCode: "T1",
        productName: "Test",
        unitPrice: "5.00",
        quantity: 5,
        lineTotal: "25.00",
        fulfillmentPath: "production",
      });
    const publish = () => publishOfferValidated({ offerId: offer.id, actorId });
    const batch = () => publishOfferBatch({ offerIds: [offer.id], actorId });
    const validate = () => validateOffer({ offerId: offer.id, actorId, actorRole: "admin" });
    expect((await publish()).ok).toBe(false);
    expect((await batch()).sent).toBe(0);
    expect((await validate()).ok).toBe(true);
    const code = "DEMO-" + key;
    await db.insert(schema.products).values({code, nsn:"9999-00-000-0001", partNumber:"ORIGINAL",
      nameFr:"Article", nameTr:"Ürün", nameAr:"منتج", category:"test", platform:"test"});
    const edit = await saveOfferDraft({
      dossierId: dossier.id, actorId,
      lines: [{ productCode: code, productName: "Test", quantity: 5, unitPrice: "6.00", fulfillmentPath: "production" }],
    });
    expect(edit.ok).toBe(true);
    await db.update(schema.products).set({partNumber:"CHANGED"}).where(eq(schema.products.code,code));
    expect((await batch()).sent).toBe(0);
    expect((await publish()).ok).toBe(false);
    expect(submitLocal).not.toHaveBeenCalled();
    expect((await validate()).ok).toBe(true);
    expect((await publishOfferValidated({offerId:offer.id,actorId,validUntil:"2099-01-01"})).ok).toBe(false);
    vi.mocked(submitLocal).mockRejectedValueOnce(Error("SMTP down"));
    const attempts = await Promise.all([publish(), publish()]);
    expect(attempts.filter(r => "sent" in r)).toHaveLength(1);
    expect(submitLocal).toHaveBeenCalledTimes(1);
    const failed = (await getDossier(dossier.id))!.offers[0];
    expect(failed.status).toBe("published");
    expect(failed.deliveryStatus).toBe("failed");
    expect(failed.total).toBe("30.00");
    expect(failed.lines[0]).toMatchObject({unitPrice:"6.00",nsn:"9999-00-000-0001",partNumber:"ORIGINAL"});
    const retry = () => resendOffer({offerId:offer.id,actorId});
    expect((await Promise.all([retry(), retry()])).filter(r=>r.ok)).toHaveLength(1);
    expect((await retry()).ok).toBe(false);
    expect(submitLocal).toHaveBeenCalledTimes(2);
    expect(vi.mocked(submitLocal).mock.calls[1][0].pdf).toEqual(failed.pdfBase64);
    const accept = await acceptOfferForCustomer({
      offerId: offer.id,
      customerId: user.id,
      email,
      name: "Customer",
      images: { stamp: logo },
    });
    if (!accept.ok || !accept.order) throw Error("Acceptance failed");
    const signed = await getOfferPdfForCustomer({ offerId: offer.id, email, accepted: true });
    expect(signed?.pdf).toBeTruthy();
    expect(vi.mocked(submitLocal).mock.calls.at(-1)?.[0]).toMatchObject({
      to: [email],
      pdf: signed?.pdf,
      pdfFilename: "accepted-" + offer.number + ".pdf",
    });
    expect(
      await getOfferPdfForCustomer({ offerId: offer.id, email: "other@example.invalid", accepted: true }),
    ).toBeNull();
    expect((await getOfferPdfForCustomer({ offerId: offer.id, email }))?.pdf).not.toEqual(signed?.pdf);
    const orderId = accept.order.id;
    const pf = await issueProforma({ orderId, actorId });
    expect(pf).toMatchObject({ ok: true, sent: true });
    expect((await issueProforma({ orderId, actorId })).ok).toBe(false);
    const [ol] = await db
      .update(schema.commercialOrderLines)
      .set({ status: "ready" })
      .where(eq(schema.commercialOrderLines.orderId, orderId))
      .returning();
    const create = (quantity: number) =>
      createShipmentWithLines({ orderId, actorId, carrier: "Test", lines: [{ orderLineId: ol.id, quantity }] });
    vi.mocked(submitLocal).mockRejectedValueOnce(Error("SMTP down"));
    const first = await create(2);
    if (!first.ok) throw Error(first.error);
    expect(first.sent).toBe(false);
    const shipmentId = first.shipment.id;
    expect(await shipmentDocument(shipmentId, { customerEmail: "other@example.invalid" })).toBeNull();
    const customer = await shipmentDocument(shipmentId, { customerEmail: email });
    expect(customer?.fileName).toMatch(/^packing-list-PL-/);
    const sentBefore = vi.mocked(submitLocal).mock.calls.length;
    expect(await deliverShipmentDocument(shipmentId)).toBe(true);
    await markShipmentDelivered({ shipmentId, actorId });
    expect(vi.mocked(submitLocal).mock.calls.length).toBe(sentBefore + 1);
    expect(vi.mocked(submitLocal).mock.calls.at(-1)?.[0]).toMatchObject({
      to: [email],
      pdf: customer?.pdf,
      pdfFilename: customer?.fileName,
    });
    const carrier = { actorId, shipmentId, confirmed: true as const, carrier: "Test", recipient: "logistics@example.invalid" };
    const toCarrier = () => sendCarrierPacking(carrier);
    const beforeCarrier = vi.mocked(submitLocal).mock.calls.length;
    expect(await carrierDelivery(shipmentId)).toBeNull();
    expect((await sendCarrierPacking({ ...carrier, recipient: email.toUpperCase() })).outcome).toBe("invalid");
    expect((await sendCarrierPacking({ ...carrier, carrier: "Stale" })).outcome).toBe("invalid");
    expect(vi.mocked(submitLocal).mock.calls).toHaveLength(beforeCarrier);
    vi.mocked(submitLocal).mockRejectedValueOnce(Error("Offline"));
    expect((await toCarrier()).outcome).toBe("failed");
    expect((await sendCarrierPacking({ ...carrier, recipient: "other@example.invalid" })).outcome).toBe("locked");
    await Promise.all([toCarrier(), toCarrier()]);
    expect(await carrierDelivery(shipmentId)).toMatchObject({ status: "sent", recipient: carrier.recipient });
    expect((await toCarrier()).outcome).toBe("sent");
    expect(await deliverShipmentDocument(shipmentId)).toBe(true);
    expect(vi.mocked(submitLocal).mock.calls).toHaveLength(beforeCarrier + 2);
    expect(vi.mocked(submitLocal).mock.calls.at(-1)?.[0]).toMatchObject({
      to: [carrier.recipient], pdf: customer?.pdf, pdfFilename: customer?.fileName,
    });
    expect(await shipmentDocument(shipmentId, { customerEmail: carrier.recipient })).toBeNull();
    const concurrent = await Promise.all([create(3), create(3)]);
    expect(concurrent.filter((s) => s.ok)).toHaveLength(1);
    const second = concurrent.find((s) => s.ok)!;
    await markShipmentDelivered({ shipmentId: second.shipment.id, actorId });
    const d = await getDossier(dossier.id);
    expect(d?.order?.status).toEqual("delivered");
    expect(d?.order?.lines[0]).toMatchObject({ deliveredQuantity: 5, shippedQuantity: 5, packedQuantity: 5 });
    expect(d?.order?.shipments).toHaveLength(2);
  },
  30000,
);

it.skipIf(process.env.SEMEL_TRADE_TEST !== "1")(
  "PostgreSQL: a revised mixed offer produces one order, even with two acceptances and a replay",
  async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect([url.hostname, url.pathname, process.env.VDS_MAIL_ENABLED]).toEqual(["127.0.0.1", "/semel_docs_test", "false"]);
    const key = randomUUID().slice(0, 8);
    const email = key + "@example.invalid";
    const [customer, operator] = await db.insert(schema.users)
      .values([{ email }, { email: "admin-" + email, role: "admin" }]).returning();
    const actorId = operator.id;
    const [dossier] = await db.insert(schema.commercialDossiers)
      .values({ reference: "DS-" + key, customerName: "Sample", customerEmail: email, locale: "en" }).returning();
    const accept = (offerId: string, address = email) => acceptOfferForCustomer({
      offerId, customerId: customer.id, email: address, name: "Example customer",
    });
    const publishRevision = async (price: string) => {
      const draft = await saveOfferDraft({
        dossierId: dossier.id, actorId, currency: "EUR", shippingAmount: "2.00", taxAmount: "1.00",
        internalNote: "PRIVATE-ADMIN-NOTE",
        lines: [
          { productCode: "STOCK-" + key, productName: "Part A", quantity: 2, unitPrice: price, fulfillmentPath: "stock" },
          { productCode: "PROD-" + key, productName: "Part B", quantity: 3, unitPrice: "4.00", fulfillmentPath: "production" },
        ],
      });
      if (!draft.ok) throw Error(draft.error);
      const offerId = draft.offerId;
      expect((await accept(offerId)).ok).toBe(false);
      expect((await validateOffer({ offerId, actorId: customer.id, actorRole: "user" })).ok).toBe(false);
      expect((await validateOffer({ offerId, actorId, actorRole: "admin" })).ok).toBe(true);
      expect((await publishOfferValidated({ offerId, actorId })).ok).toBe(true);
      return offerId;
    };
    const first = await publishRevision("5.00");
    const original = await getOfferPdfForCustomer({ offerId: first, email });
    expect(original?.pdf).toBeTruthy();
    const latest = await publishRevision("7.00");
    expect(latest).not.toBe(first);
    expect((await getOfferPdfForCustomer({ offerId: first, email }))?.pdf).toBe(original!.pdf);
    expect((await accept(first)).ok).toBe(false);
    expect((await accept(latest, "another@example.invalid")).ok).toBe(false);
    const [published] = await db.select().from(schema.commercialOffers).where(eq(schema.commercialOffers.id, latest));
    await expect(ensureOrderForAcceptedOffer(published, dossier)).rejects.toThrow();
    const orders = () => db.select().from(schema.commercialOrders).where(eq(schema.commercialOrders.dossierId, dossier.id));
    expect(await orders()).toHaveLength(0);
    const decisions = await Promise.all([accept(latest), accept(latest)]);
    decisions.push(await accept(latest));
    expect(decisions.filter(d => d.ok && !d.already)).toHaveLength(1);
    const created = await orders();
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ offerId: latest, currency: "EUR", total: "29.00" });
    expect(decisions.every(d => d.ok && d.order?.id === created[0].id)).toBe(true);
    const lines = await db.select().from(schema.commercialOrderLines).where(eq(schema.commercialOrderLines.orderId, created[0].id));
    expect(lines.map(line => line.fulfillmentPath).sort()).toEqual(["production", "stock"]);
    expect((await getDossier(dossier.id))?.offers).toHaveLength(2);
  },
  30000,
);
