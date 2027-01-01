import { describe, expect, it } from "vitest";
import { buildInvoicePages } from "./invoice-pdf";

describe("commercial document PDF pricing", () => {
  it("shows each unit price, line subtotal and document total", () => {
    const pages = buildInvoicePages({
      reference: "OFF-TEST-R1",
      date: "2026-12-26",
      customerName: "Test customer",
      customerEmail: "test@example.invalid",
      status: "OFFER",
      lines: [
        { productCode: "NSN-1", productName: "First part", quantity: 2, unitPrice: "12.50", lineTotal: "25.00" },
        { productCode: "NSN-2", productName: "Second part", quantity: 1, unitPrice: "4.00", lineTotal: "4.00" },
      ],
      locale: "en",
      currency: "EUR",
      totalAmount: "29.00",
    });
    const text = pages.flat().filter((block) => block.t === "text").map((block) => block.text);

    expect(text).toContain("Unit price");
    expect(text).toContain("Line total");
    expect(text).toContain("12.50");
    expect(text).toContain("25.00");
    expect(text.join(" ")).toContain("29.00 EUR");
  });

  it.each([["uk", "Кількість"], ["ru", "Количество"]] as const)(
    "keeps the %s quantity heading in one piece on a priced proforma", (locale, heading) => {
      const pages = buildInvoicePages({
        reference: "PF-DEMO-R1", date: "2027-01-01", status: "PROFORMA", locale,
        customerName: "Demo", customerEmail: "demo@example.invalid",
        lines: [{ productCode: "DEMO-1", productName: "Demo", quantity: 2, unitPrice: "10.00 EUR", lineTotal: "20.00 EUR" }],
      });
      expect(pages.flat().some(b => b.t === "text" && b.text === heading)).toBe(true);
    },
  );

  it("keeps old order-summary PDFs free of invented prices", () => {
    const pages = buildInvoicePages({
      reference: "ORDER-TEST",
      date: "2026-12-26",
      customerName: "Test customer",
      customerEmail: "test@example.invalid",
      lines: [{ productCode: "NSN-1", productName: "First part", quantity: 2 }],
      locale: "fr",
      currency: "EUR",
    });
    const text = pages.flat().filter((block) => block.t === "text").map((block) => block.text).join(" ");

    expect(text).toContain("Les prix figurent sur le devis et la facture");
    expect(text).not.toContain("Prix unitaire");
  });
});
