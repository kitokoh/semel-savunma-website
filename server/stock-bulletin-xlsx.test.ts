import { describe, expect, test } from "vitest";
import { Open } from "unzipper-esm";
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
  const directory = await Open.buffer(buffer);
  const files = new Map<string, string>();
  for (const file of directory.files) {
    if (file.type === "Directory") continue;
    const content = await file.buffer();
    files.set(file.path, content.toString("utf8"));
  }
  return files;
}

describe("stock bulletin xlsx", () => {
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
});
