import { describe, expect, test } from "vitest";
import { inflateRawSync } from "node:zlib";
import {
  buildPriceListXlsx,
  buildSeoAuditXlsx,
  INTERNAL_PRICE_LIST_WARNING,
  neutralizeFormulaCell,
  priceListFilename,
  seoAuditFilename,
} from "./catalogue-xlsx";

async function readEntries(buffer: Buffer) {
  const files = new Map<string, string>();
  let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = buffer.subarray(nameStart, nameStart + nameLength).toString("utf8");
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    const content = method === 8 ? inflateRawSync(compressed) : compressed;
    files.set(name, content.toString("utf8"));
    offset = dataStart + compressedSize;
  }
  return files;
}

describe("internal price list xlsx", () => {
  test("is marked internal and contains prices, period and sample price", async () => {
    const buffer = buildPriceListXlsx([
      {
        code: "STK-1",
        nsn: "2530-01-412-7788",
        name: "Filtre & joint <spécial>",
        minOrderQty: 25,
        amount: "12.50",
        currency: "EUR",
        sampleAmount: "3.00",
        publicVisible: false,
        validFrom: "2026-12-01",
        validUntil: "2027-01-01",
        note: "Prix usine",
      },
    ]);
    expect(buffer.subarray(0, 2).toString("latin1")).toBe("PK");
    const files = await readEntries(buffer);
    expect(files.get("xl/workbook.xml")).toContain('sheet name="Tarifs internes"');
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain(INTERNAL_PRICE_LIST_WARNING);
    expect(sheet).toContain("DOCUMENT INTERNE");
    expect(sheet).toContain("STK-1");
    expect(sheet).toContain("2530-01-412-7788");
    expect(sheet).toContain("Filtre &amp; joint &lt;spécial&gt;");
    expect(sheet).toContain("Qté min.");
    expect(sheet).toContain(">25<");
    expect(sheet).toContain("<v>12.5</v>");
    expect(sheet).toContain("<v>3</v>");
    expect(sheet).toContain("2027-01-01");
    expect(sheet).toContain("<autoFilter ref=\"A2:K3\"/>");
  });

  test("filename is safe and clearly internal", () => {
    expect(priceListFilename("2026-12-28T09:30:00.000Z")).toBe("semel-tarifs-internes-202612280930.xlsx");
  });

  test("price-level minQty takes precedence over the product minimum (#186)", async () => {
    const buffer = buildPriceListXlsx([
      { code: "STK-9", name: "Joint", minOrderQty: 25, minQty: 5, amount: "2.00", currency: "TRY", publicVisible: false, validFrom: "2026-12-01" },
      { code: "STK-8", name: "Filtre", minOrderQty: 10, minQty: null, amount: "3.00", currency: "TRY", publicVisible: false, validFrom: "2026-12-01" },
    ]);
    const sheet = (await readEntries(buffer)).get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain(">5<");
    expect(sheet).toContain(">10<");
    expect(sheet).not.toContain(">25<");
  });

  test("a text cell starting with a formula sign is neutralized, never written as a live formula", async () => {
    const buffer = buildPriceListXlsx([
      {
        code: "=CMD|' /C calc'!A0",
        nsn: "+2530-01-412-7788",
        name: "@SUM(1+1)",
        amount: "12.50",
        currency: "EUR",
        publicVisible: false,
        validFrom: "2026-12-01",
        note: "-1+1",
      },
    ]);
    const sheet = (await readEntries(buffer)).get("xl/worksheets/sheet1.xml")!;
    // Le signe reste lisible dans la cellule, mais l'apostrophe le désarme :
    // Excel et LibreOffice lisent alors du texte, pas une formule.
    expect(sheet).toContain("&apos;=CMD|&apos; /C calc&apos;!A0");
    expect(sheet).toContain("&apos;+2530-01-412-7788");
    expect(sheet).toContain("&apos;@SUM(1+1)");
    expect(sheet).toContain("&apos;-1+1");
    expect(sheet).not.toMatch(/<f>/);
  });

  test("a plain value is left untouched by the formula guard", () => {
    expect(neutralizeFormulaCell("STK-1")).toBe("STK-1");
    expect(neutralizeFormulaCell("2530-01-412-7788")).toBe("2530-01-412-7788");
    expect(neutralizeFormulaCell("")).toBe("");
    expect(neutralizeFormulaCell("Filtre à huile")).toBe("Filtre à huile");
    expect(neutralizeFormulaCell("  =1+1")).toBe("'  =1+1");
  });

  test("minQty 1 and 2 are preserved (not treated as falsy) and default to 1 when absent (#186)", async () => {
    const buffer = buildPriceListXlsx([
      { code: "STK-1", name: "Pièce A", minOrderQty: 25, minQty: 1, amount: "1.00", currency: "EUR", publicVisible: false, validFrom: "2026-12-01" },
      { code: "STK-2", name: "Pièce B", minOrderQty: 25, minQty: 2, amount: "2.00", currency: "EUR", publicVisible: false, validFrom: "2026-12-01" },
      { code: "STK-3", name: "Pièce C", minOrderQty: null, minQty: null, amount: "3.00", currency: "EUR", publicVisible: false, validFrom: "2026-12-01" },
    ]);
    const sheet = (await readEntries(buffer)).get("xl/worksheets/sheet1.xml")!;
    // D is minimum quantity. Amounts in column F also contain 1 and 2.
    expect(sheet).toMatch(/<c r="D3"[^>]*><v>1<\/v><\/c>/);
    expect(sheet).toMatch(/<c r="D4"[^>]*><v>2<\/v><\/c>/);
    expect(sheet).toMatch(/<c r="D5"[^>]*><v>1<\/v><\/c>/);
    // product minOrderQty 25 must not leak when price minQty is 1/2
    expect(sheet).not.toContain(">25<");
  });
});

describe("SEO audit xlsx", () => {
  test("lists every affected product with readable missing fields", async () => {
    const buffer = buildSeoAuditXlsx({
      totalActive: 12,
      items: [
        { code: "STK-1", nsn: null, partNumber: "P-1", nameFr: "Filtre", issues: ["nameUk", "photo"] },
        { code: "STK-2", nsn: "2530-01-412-7788", partNumber: null, nameFr: "Joint", issues: ["description"] },
      ],
    });
    const files = await readEntries(buffer);
    expect(files.get("xl/workbook.xml")).toContain('sheet name="Audit SEO"');
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain("RAPPORT SEO INTERNE");
    expect(sheet).toContain("12 fiches actives");
    expect(sheet).toContain("2 fiches avec champ manquant");
    expect(sheet).toContain("Nom UK, Photo");
    expect(sheet).toContain("Description");
    expect(sheet).toContain("STK-2");
  });

  test("filename is safe", () => {
    expect(seoAuditFilename("2026-12-28T09:30:00.000Z")).toBe("semel-audit-seo-202612280930.xlsx");
  });
});
