import { describe, expect, it } from "vitest";
import { orderPhotoPushContent, orderPushContent, orderStepPushContent, quotationReadyPushContent, supportReplyContent } from "./fcm";

describe("instant push content", () => {
  it("keeps commercial dossier targets separate from order targets", () => {
    const offer = { reference: "QA-01", step: "offer", locale: "fr" } as const;
    const common = { kind: "order_step", step: offer.step, reference: offer.reference };
    expect(orderStepPushContent({ ...offer, dossierId: "shared-id" }).data)
      .toEqual({ ...common, dossierId: "shared-id" });
    expect(orderStepPushContent({ ...offer, orderId: "shared-id" }).data)
      .toEqual({ ...common, orderId: "shared-id" });
    expect(orderStepPushContent(offer).data).toEqual(common);
    expect(orderStepPushContent({...offer,customerOrderId:"shared-id"}).data)
      .toEqual({...common,customerOrderId:"shared-id"});
  });
  it("sends a generic notice and only the opaque order line identifier", () => {
    expect(supportReplyContent("line-id","fr")).toEqual({
      title:"Semel",
      body:"Une réponse est disponible dans le détail de votre commande.",
      data:{kind:"support_reply",itemId:"line-id"},
    });
  });
  it("uses the customer's locale and translated order status", () => {
    expect(orderPushContent({ reference: "SS-2026-0012", status: "shipped", locale: "fr" })).toEqual({
      title: "Suivi de commande",
      body: "La commande SS-2026-0012 est maintenant : Expédiée.",
      data: { kind: "order_status", reference: "SS-2026-0012" },
    });
    expect(orderPushContent({ reference: "SS-2026-0012", status: "delivered", locale: "tr" }).body)
      .toContain("Teslim edildi");
  });

  it("falls back to French for unsupported customer locales", () => {
    expect(orderPushContent({ reference: "SS-2026-0012", locale: "de" }).title)
      .toBe("Suivi de commande");
  });

  it("announces quotation availability without exposing its price on the lock screen", () => {
    const message = quotationReadyPushContent({
      productCode: "SEM-42",
      quoteId: "quote-id",
      locale: "en",
    });
    expect(message.title).toBe("Your quotation is ready");
    expect(message.body).toContain("SEM-42");
    expect(message.body).not.toMatch(/\d+[.,]?\d*\s*(TRY|EUR|USD)/i);
    expect(message.data).toEqual({ kind: "quotation_ready", quoteId: "quote-id" });
  });

  it("localizes shipment-photo notifications", () => {
    expect(orderPhotoPushContent({ reference: "SS-2026-0012", title: "Packaging", locale: "tr" })).toEqual({
      title: "Siparişinize fotoğraf eklendi",
      body: "SS-2026-0012 siparişinde yeni bir gönderi fotoğrafı var: Packaging",
      data: { kind: "order_photo", reference: "SS-2026-0012" },
    });
  });
});
