import type { BulletinLocale, BulletinRow, BulletinSnapshot } from "@shared/stock-bulletin";
import { columnName, crc32, escapeXml, zipEntries } from "./xlsx";

export { crc32 };

/**
 * Générateur XLSX minimal (OOXML) sans dépendance : un classeur à une feuille,
 * en-tête figé, filtres automatiques et liens cliquables vers les fiches
 * publiques. Aucun prix n'est écrit.
 */

const HEADERS = {
  fr: ["Référence", "NSN", "Désignation", "Disponibilité", "Lien fiche"],
  en: ["Reference", "NSN", "Name", "Availability", "Product link"],
  tr: ["Referans", "NSN", "Ürün adı", "Mevcut stok", "Ürün bağlantısı"],
  ar: ["المرجع", "NSN", "اسم المنتج", "المتاح", "رابط المنتج"],
  ru: ["Артикул", "NSN", "Наименование", "В наличии", "Ссылка на товар"],
  uk: ["Артикул", "NSN", "Назва", "Наявність", "Посилання на товар"],
} satisfies Record<BulletinLocale, string[]>;

export type StockBulletinXlsxOptions = {
  locale?: BulletinLocale;
  /** Afficher la colonne Disponibilité. */
  showQuantities?: boolean;
  /** Libellé de la feuille. */
  sheetName?: string;
};

/** Construit le classeur XLSX du bulletin à partir d'un instantané horodaté. */
export function buildStockBulletinXlsx(snapshot: BulletinSnapshot, options: StockBulletinXlsxOptions = {}): Buffer {
  const showQuantities = options.showQuantities !== false;
  const headers = HEADERS[options.locale ?? "fr"].filter((_, index) => showQuantities || index !== 3);
  const rows = snapshot.rows;
  const lastColumn = columnName(headers.length - 1);
  const lastRow = rows.length + 1;

  const cell = (ref: string, value: string | number, style = 0) =>
    typeof value === "number"
      ? `<c r="${ref}" s="${style}"><v>${value}</v></c>`
      : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;

  const sheetRows: string[] = [];
  sheetRows.push(
    `<row r="1">${headers.map((h, i) => cell(`${columnName(i)}1`, h, 1)).join("")}</row>`,
  );
  const links: { ref: string; target: string }[] = [];
  rows.forEach((row: BulletinRow, index) => {
    const r = index + 2;
    const values: (string | number)[] = [row.code, row.nsn ?? "", row.name];
    if (showQuantities) values.push(row.quantity);
    values.push(row.url);
    const cells = values.map((value, i) => cell(`${columnName(i)}${r}`, value, i === values.length - 1 ? 2 : 0));
    links.push({ ref: `${columnName(values.length - 1)}${r}`, target: row.url });
    sheetRows.push(`<row r="${r}">${cells.join("")}</row>`);
  });

  // The UTC snapshot is readable even when the file is separated from the email.
  const footer = lastRow + 2;
  sheetRows.push('<row r="' + footer + '">' + cell("C" + footer, "UTC · " + snapshot.generatedAt, 1) + "</row>");

  const hyperlinks = links.length
    ? `<hyperlinks>${links.map((link, i) => `<hyperlink ref="${link.ref}" r:id="rId${i + 1}"/>`).join("")}</hyperlinks>`
    : "";

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="22" customWidth="1"/><col min="3" max="3" width="48" customWidth="1"/><col min="4" max="4" width="14" customWidth="1"/><col min="5" max="5" width="60" customWidth="1"/></cols>
<sheetData>${sheetRows.join("")}</sheetData>
<autoFilter ref="A1:${lastColumn}${lastRow}"/>
${hyperlinks}
</worksheet>`;

  const sheetRels = links.length
    ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links
      .map((link, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(link.target)}" TargetMode="External"/>`)
      .join("")}</Relationships>`
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${escapeXml(options.sheetName ?? "Stock")}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="3">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs>
</styleSheet>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  return zipEntries([
    { name: "[Content_Types].xml", data: Buffer.from(contentTypes, "utf8") },
    { name: "_rels/.rels", data: Buffer.from(rootRels, "utf8") },
    { name: "xl/workbook.xml", data: Buffer.from(workbook, "utf8") },
    { name: "xl/_rels/workbook.xml.rels", data: Buffer.from(workbookRels, "utf8") },
    { name: "xl/styles.xml", data: Buffer.from(styles, "utf8") },
    { name: "xl/worksheets/sheet1.xml", data: Buffer.from(sheet, "utf8") },
    { name: "xl/worksheets/_rels/sheet1.xml.rels", data: Buffer.from(sheetRels, "utf8") },
  ]);
}

/** Nom de fichier stable et sans caractère interdit. */
export function stockBulletinFilename(generatedAt: string): string {
  const stamp = generatedAt.replace(/[^0-9]/g, "").slice(0, 12);
  return `semel-stock-${stamp || "bulletin"}.xlsx`;
}
