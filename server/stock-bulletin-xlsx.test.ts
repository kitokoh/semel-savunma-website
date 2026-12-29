import { describe, expect, test } from "vitest";
import { inflateRawSync } from "node:zlib";
import { buildStockBulletinXlsx, crc32, stockBulletinFilename } from "./services/stock-bulletin-xlsx";
import { bulletinProductUrl, bulletinSnapshot } from "@shared/stock-bulletin";

const snapshot = bulletinSnapshot.parse({
  generatedAt: "2026-12-26T12:00:00.000Z",
  rows: [
    { code: "STK-1", nsn: "2530-01-412-7788", name: "Filtre à huile", quantity: 12, url: bulletinProductUrl("https://semelsavunma.com", "fr", "STK-1") },
    { code: "STK-2", nsn: null, name: "Joint & bague <spécial>", quantity: 0, url: bulletinProductUrl("https://semelsavunma.com", "fr", "STK-2") },
  ],
});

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

describe("stock bulletin xlsx", () => {
  test("les titres et la colonne masquée suivent le destinataire", async () => {
    const files = await readEntries(buildStockBulletinXlsx(snapshot, { locale: "uk", showQuantities: false }));
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain("Посилання на товар");
    expect(sheet).not.toContain("Наявність");
    expect(sheet).toContain('ref="D2"');
  });
  test("crc32 correspond à la valeur de référence", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });

  test("le classeur est un ZIP valide avec les parties OOXML attendues", async () => {
    const buffer = buildStockBulletinXlsx(snapshot);
    expect(buffer.subarray(0, 2).toString("latin1")).toBe("PK");
    const files = await readEntries(buffer);
    expect([...files.keys()].sort()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/_rels/sheet1.xml.rels",
      "xl/worksheets/sheet1.xml",
    ]);
    expect(files.get("xl/workbook.xml")).toContain("<sheet name=\"Stock\"");
  });

  test("la feuille contient les références, la disponibilité et les liens cliquables", async () => {
    const files = await readEntries(buildStockBulletinXlsx(snapshot));
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain(snapshot.generatedAt);
    expect(sheet).toContain("STK-1");
    expect(sheet).toContain("2530-01-412-7788");
    expect(sheet).toContain("Filtre à huile");
    expect(sheet).toContain("<v>12</v>");
    expect(sheet).toContain("Joint &amp; bague &lt;spécial&gt;");
    expect(sheet).toContain("<autoFilter ref=\"A1:E3\"/>");
    expect(sheet).toContain("<hyperlink ref=\"E2\" r:id=\"rId1\"/>");
    const rels = files.get("xl/worksheets/_rels/sheet1.xml.rels")!;
    expect(rels).toContain("https://semelsavunma.com/fr/urun/STK-1");
    expect(rels).toContain("TargetMode=\"External\"");
  });

  test("sans quantités, la colonne Disponibilité est absente", async () => {
    const files = await readEntries(buildStockBulletinXlsx(snapshot, { showQuantities: false }));
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).not.toContain("Disponibilité");
    expect(sheet).toContain("<autoFilter ref=\"A1:D3\"/>");
  });

  test("le nom de fichier est stable et sans caractère interdit", () => {
    expect(stockBulletinFilename("2026-12-26T12:00:00.000Z")).toBe("semel-stock-202612261200.xlsx");
  });

  test("protège contre les formules : les valeurs restent des chaînes inlineStr sans balise f", async () => {
    const hostile = bulletinSnapshot.parse({
      generatedAt: "2026-12-26T12:00:00.000Z",
      rows: [
        { code: "+1+1", nsn: null, name: "=HYPERLINK(\"http://exemple.test\",\"x\")", quantity: 0, url: bulletinProductUrl("https://semelsavunma.com", "fr", "=cmd") },
      ],
    });
    const files = await readEntries(buildStockBulletinXlsx(hostile));
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).not.toContain("<f>");
    expect(sheet).not.toContain("<f ");
    expect(sheet).toContain('<c r="A2" s="0" t="inlineStr"><is><t xml:space="preserve">+1+1</t></is></c>');
    expect(sheet).toContain('t="inlineStr"');
    expect(sheet).toContain("=HYPERLINK(");
    const rels = files.get("xl/worksheets/_rels/sheet1.xml.rels")!;
    expect(rels).toContain("TargetMode=\"External\"");
  });

  test("les liens du tableau, du brouillon et du classeur sont identiques et sans colonne de prix", async () => {
    const { bulletinDraft } = await import("@shared/stock-bulletin");
    const draft = bulletinDraft("fr", snapshot, { categories: [], references: [], showQuantities: true });
    for (const row of snapshot.rows) {
      expect(draft.body).toContain(row.url);
    }
    const files = await readEntries(buildStockBulletinXlsx(snapshot));
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    const rels = files.get("xl/worksheets/_rels/sheet1.xml.rels")!;
    const targets = [...rels.matchAll(/Target="([^"]+)"/g)].map((match) => match[1]);
    expect(targets).toEqual(snapshot.rows.map((row) => row.url));
    expect(sheet).toContain("<hyperlink ref=\"E2\" r:id=\"rId1\"/>");
    expect(sheet).toContain("<hyperlink ref=\"E3\" r:id=\"rId2\"/>");
    expect(sheet).not.toMatch(/prix|price|€|EUR/i);
    expect(draft.body).not.toMatch(/prix|price|€|EUR/i);
  });
});
