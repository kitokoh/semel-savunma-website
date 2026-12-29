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
  createShipmentWithLines,
  deliverShipmentDocument,
  getDossier,
  issueProforma,
  markShipmentDelivered,
  parcelContents,
  publishOffer,
  shipmentDocument,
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
      packing: { partnerType: "carrier" as const, partnerName: "Delivery", trackingNumber: "TR-987", packages: 2 },
    };
    const pages = buildInvoicePages(data);
    const text = pages
      .flat()
      .filter((b) => b.t === "text")
      .map((b) => b.text)
      .join(" ");
    expect(text).toContain("TR-987");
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
    const published = await publishOffer({ offerId: offer.id, actorId });
    expect(published.ok).toBe(true);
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
