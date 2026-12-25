import { describe, expect, it } from "vitest";
import { buildInvoicePdf } from "./invoice-pdf";
import { parseOrderPdfText, importOrderFromPdf } from "./order-pdf-import";
import { buildPackingListPdf, buildPackingListPages } from "./packing-list";
import { orderInvoicePushContent, orderPackingListPushContent, orderStepPushContent } from "./fcm";

describe("import depuis un PDF", () => {
  it("extrait référence, client, e-mail, VKN et lignes d'un PDF SEMEL", async () => {
    const pdf = buildInvoicePdf({
      reference: "CMD-2026-AB12CD",
      date: "2026-12-25",
      customerName: "Acme Defence Ltd",
      customerEmail: "buyer@acme.example",
      customerCompany: "Acme Defence Ltd",
      customerAddress: "12 Main Street, London",
      status: "INVOICE",
      currency: "EUR",
      locale: "en",
      lines: [
        { productCode: "SEM-100", productName: "Tactical radio", quantity: 3 },
        { productCode: "SEM-200", productName: "Field antenna", quantity: 2 },
      ],
    });
    const result = await importOrderFromPdf(pdf.toString("base64"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.reference).toBe("CMD-2026-AB12CD");
    expect(result.draft.customerEmail).toBe("buyer@acme.example");
    expect(result.draft.currency).toBe("EUR");
    expect(result.draft.lines.length).toBeGreaterThanOrEqual(2);
    expect(result.draft.lines[0]!.productCode).toBe("SEM-100");
    expect(result.draft.lines[0]!.quantity).toBe(3);
  });

  it("refuse un fichier qui n'est pas un PDF", async () => {
    const result = await importOrderFromPdf(Buffer.from("hello world").toString("base64"));
    expect(result.ok).toBe(false);
  });

  it("signale les champs manquants dans un texte incomplet", () => {
    const draft = parseOrderPdfText("Some random text without any order data");
    expect(draft.warnings.length).toBeGreaterThan(0);
    expect(draft.lines).toEqual([]);
  });
});

describe("packing list", () => {
  it("génère un PDF valide avec les informations du transitaire", () => {
    const pdf = buildPackingListPdf({
      number: "PL-2026-AB12CD",
      date: "2026-12-25",
      orderReference: "CMD-2026-AB12CD",
      customerName: "Acme Defence Ltd",
      customerCompany: "Acme Defence Ltd",
      customerAddress: "12 Main Street, London",
      customerCountry: "United Kingdom",
      currency: "EUR",
      lines: [{ productCode: "SEM-100", productName: "Tactical radio", quantity: 3 }],
      partnerType: "forwarder",
      partnerName: "Global Freight Ltd",
      partnerEmail: "ops@freight.example",
      partnerContact: "John Doe",
      partnerAddress: "Warehouse 4, Istanbul",
      trackingNumber: "TRK-998877",
      incoterm: "FOB",
      packages: 2,
      grossWeightKg: "18.50",
      netWeightKg: "16.00",
      notes: "Handle with care",
    });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.subarray(-1024).toString("latin1").trimEnd().endsWith("%%EOF")).toBe(true);
    const pages = buildPackingListPages({
      number: "PL-2026-AB12CD", date: "2026-12-25", orderReference: "CMD-2026-AB12CD",
      customerName: "Acme", currency: "EUR", lines: [], partnerType: "carrier",
      partnerName: "DHL", packages: 1,
    });
    const text = pages.flat().filter((b) => b.t === "text").map((b) => (b as { text: string }).text).join(" ");
    expect(text).toContain("PACKING LIST");
    expect(text).toContain("PL-2026-AB12CD");
  });
});

describe("notifications du parcours de commande", () => {
  it("le message de facture est complet (numéro, montant, ETTN, date, référence)", () => {
    const content = orderInvoicePushContent({
      reference: "CMD-2026-AB12CD", number: "FAC-2026-AB12CD", amount: "1250.00",
      currency: "EUR", uuid: "11111111-2222-3333-4444-555555555555",
      issueDate: "2026-12-25", locale: "fr", orderId: "order-1",
    });
    expect(content.title).toContain("facture");
    expect(content.body).toContain("FAC-2026-AB12CD");
    expect(content.body).toContain("1250.00 EUR");
    expect(content.body).toContain("11111111-2222-3333-4444-555555555555");
    expect(content.body).toContain("2026-12-25");
    expect(content.body).toContain("CMD-2026-AB12CD");
    expect(content.data?.kind).toBe("order_invoice");
    expect(content.data?.orderId).toBe("order-1");
  });

  it("les étapes et le packing list produisent un kind dédié", () => {
    expect(orderStepPushContent({ reference: "CMD-1", step: "offer", locale: "fr" }).data?.kind).toBe("order_step");
    expect(orderStepPushContent({ reference: "CMD-1", step: "accepted", locale: "fr", customerName: "Acme" }).body).toContain("Acme");
    const pl = orderPackingListPushContent({ reference: "CMD-1", number: "PL-1", partnerName: "DHL", locale: "fr" });
    expect(pl.data?.kind).toBe("order_packing_list");
    expect(pl.body).toContain("DHL");
  });
});
