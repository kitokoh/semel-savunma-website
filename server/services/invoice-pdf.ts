// ── AGENT-OWNED: facture PDF dans les cinq langues ───────────────────────────
// La facture est un PDF A4 écrit ici, octet par octet : aucune dépendance, pas
// de Chromium côté serveur. Le texte est en WinAnsi (cp1252), la police
// standard Helvetica, ce qui couvre le turc, le français, l'anglais et le
// russe en translittération latine. L'arabe ne peut pas être rendu par une
// police standard sans substitution de glyphes : la facture arabe est donc
// écrite en arabe translittéré, et la ligne de langue l'indique au client.
//
// Les libellés viennent de `email-i18n.ts` : une seule source pour l'e-mail et
// la pièce jointe.

import { COMPANY } from "../../client/src/content/legal";
import {
  invoiceLabel,
  orderStatusLabel,
  returnKindLabel,
  toEmailLocale,
} from "./email-i18n";

export type InvoiceLine = {
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice?: string | null;
  lineTotal?: string | null;
};

export type InvoiceData = {
  reference: string;
  /** Date ISO (yyyy-mm-dd) ou objet Date. */
  date: string | Date;
  customerName: string | null;
  customerEmail: string | null;
  customerCompany?: string | null;
  customerAddress?: string | null;
  status?: string | null;
  note?: string | null;
  lines: InvoiceLine[];
  locale?: string | null;
  /** Devise affichée sur la facture (aucun montant n'est calculé sans prix). */
  currency?: string | null;
  totalAmount?: string | null;
};

// ── Encodage WinAnsi (cp1252) ────────────────────────────────────────────────
// Les 32 caractères que cp1252 place entre 0x80 et 0x9F, indexés par point de
// code (le seul index fiable).
const CP1252_CODES: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f,
};

/**
 * Échappe un caractère pour une chaîne littérale PDF. Les caractères non
 * latins sont translittérés au préalable : la police standard ne peut pas les
 * rendre, et un « ? » au milieu d'un nom de client se voit.
 */
function pdfString(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFC")) {
    const c = String.fromCodePoint(ch.codePointAt(0)!);
    const b = cp1252(c);
    if (b === undefined) {
      // Translittération lettre par lettre : « ı » ne doit pas emporter le mot.
      const latin = toLatin(c);
      const lb = cp1252(latin);
      if (lb === undefined) out += "?";
      else if (lb < 0x20 || lb > 0x7e) out += "\\" + lb.toString(8).padStart(3, "0");
      else out += latin;
      continue;
    }
    if (c === "(" || c === ")" || c === "\\") out += "\\" + c;
    else if (b < 0x20 || b > 0x7e) out += "\\" + b.toString(8).padStart(3, "0");
    else out += c;
  }
  return out;
}

/** Caractère → octet cp1252, ou `undefined` si la police standard ne peut pas le rendre. */
function cp1252(ch: string): number | undefined {
  const code = ch.codePointAt(0)!;
  if (code < 0x80) return code;
  if (code >= 0xa0 && code <= 0xff) return code;
  return CP1252_CODES[code];
}

// ── Lettres latines hors cp1252 ─────────────────────────────────────────────
// La police standard couvre cp1252, pas le latin étendu. Deux issues : une
// lettre proche qui existe dans la police (é, ç, ö…), ou le nom de la lettre
// en clair quand rien ne convient (ı, ş, ğ), pour qu'un nom turc reste lisible.
const LATIN_EXTRA: Record<string, string> = {
  // existent en cp1252 sous une autre forme
  ő: "ö", Ő: "Ö", ű: "ü", Ű: "Ü", ą: "a", Ą: "A", ę: "e", Ę: "E", ų: "u", Ų: "U",
  č: "c", Č: "C", ć: "c", Ć: "C", ń: "n", Ń: "N", ś: "s", Ś: "S", ź: "z", Ź: "Z",
  ż: "z", Ż: "Z", ř: "r", Ř: "R", ť: "t", Ť: "T", ď: "d", Ď: "D", ň: "n", Ň: "N",
  ů: "u", Ů: "U", ł: "l", Ł: "L", đ: "d", Đ: "D", ţ: "t", Ţ: "T", ť̌: "t",
  // rien d'équivalent : nom de la lettre, en clair
  ı: "i", İ: "I", ş: "s", Ş: "S", ğ: "g", Ğ: "G", ŀ: "l", Ŀ: "L",
};

// ── Translittération des écritures non latines ───────────────────────────────
// Cyrillique → latin (ISO 9 simplifié, lisible), arabe → latin (translittération
// usuelle des noms et des termes administratifs).
const CYRILLIC: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y",
  ь: "", э: "e", ю: "yu", я: "ya",
  // majuscules
  А: "A", Б: "B", В: "V", Г: "G", Д: "D", Е: "E", Ё: "Yo", Ж: "Zh", З: "Z", И: "I",
  Й: "Y", К: "K", Л: "L", М: "M", Н: "N", О: "O", П: "P", Р: "R", С: "S", Т: "T",
  У: "U", Ф: "F", Х: "Kh", Ц: "Ts", Ч: "Ch", Ш: "Sh", Щ: "Shch", Ы: "Y", Э: "E",
  Ю: "Yu", Я: "Ya",
};
const ARABIC: Record<string, string> = {
  ا: "a", أ: "a", إ: "i", آ: "aa", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh",
  د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z",
  ع: "'", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w",
  ي: "y", ى: "a", ة: "a", ء: "'", ئ: "y", ؤ: "w", "٠": "0", "١": "1", "٢": "2",
  "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "،": ",",
  "؛": ";", "؟": "?",
  // voyelles longues et diacritiques usuels
  "َ": "a", "ُ": "u", "ِ": "i", "ً": "an", "ٌ": "un", "ٍ": "in", "ْ": "", "ّ": "",
  "ٱ": "a", "ﻻ": "la",
};

function transliterate(text: string): string {
  let out = "";
  for (const ch of text) {
    const lower = ch.toLowerCase();
    if (CYRILLIC[ch] !== undefined) {
      out += CYRILLIC[ch];
    } else if (CYRILLIC[lower] !== undefined) {
      const latin = CYRILLIC[lower];
      out += latin.charAt(0).toUpperCase() + latin.slice(1);
    } else if (ARABIC[ch] !== undefined) {
      out += ARABIC[ch];
    } else if (LATIN_EXTRA[ch] !== undefined) {
      out += LATIN_EXTRA[ch];
    } else {
      out += ch;
    }
  }
  return out.normalize("NFC");
}

/** Texte sûr pour la police standard : translittéré puis filtré. */
function toLatin(text: string): string {
  return transliterate(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064b-\u0652]/g, "");
}

// ── Mesure et découpe du texte ───────────────────────────────────────────────
// Largeurs Helvetica (unités/1000) pour les caractères ASCII imprimables.
const HELVETICA_WIDTHS: Record<string, number> = {
  " ": 278, "!": 278, '"': 355, "#": 556, $: 556, "%": 889, "&": 667, "'": 191,
  "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333, ".": 278, "/": 278,
  "0": 556, "1": 556, "2": 556, "3": 556, "4": 556, "5": 556, "6": 556, "7": 556,
  "8": 556, "9": 556, ":": 278, ";": 278, "<": 584, "=": 584, ">": 584, "?": 556,
  "@": 1015, A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722,
  I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
  S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, "[": 278,
  "\\": 278, "]": 278, "^": 469, _: 556, "`": 333, a: 556, b: 556, c: 500,
  d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222,
  m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556,
  v: 500, w: 722, x: 500, y: 500, z: 500, "{": 334, "|": 260, "}": 334, "~": 584,
};

function widthOf(text: string, size: number, bold = false): number {
  let w = 0;
  for (const ch of text) {
    const ascii = ch.codePointAt(0)! < 0x80 ? ch : toLatin(ch);
    w += HELVETICA_WIDTHS[ascii] ?? 556;
  }
  return (w / 1000) * size * (bold ? 1.06 : 1);
}

/** Coupe un texte en lignes qui tiennent dans `maxWidth`. */
function wrap(text: string, size: number, maxWidth: number, bold = false): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (widthOf(next, size, bold) <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

// ── Rédaction du contenu ─────────────────────────────────────────────────────
export type Block =
  | { t: "text"; x: number; y: number; size: number; text: string; bold?: boolean; gray?: number }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; gray?: number };

const PAGE_W = 595.28; // A4
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

function formatDate(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}.${month}.${d.getUTCFullYear()}`;
}

/** Construit le contenu texte de la facture, page par page. */
export function buildInvoicePages(data: InvoiceData): Block[][] {
  const locale = toEmailLocale(data.locale);
  const L = (key: Parameters<typeof invoiceLabel>[1]) => invoiceLabel(locale, key);
  const pages: Block[][] = [];
  let page: Block[] = [];
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    pages.push(page);
    page = [];
    y = PAGE_H - MARGIN;
  };

  const push = (block: Block) => {
    if (block.t === "text" && block.y < MARGIN + 24) {
      newPage();
      // la ligne est replacée en haut de la nouvelle page
      page.push({ ...block, y: PAGE_H - MARGIN });
      y = PAGE_H - MARGIN - 18;
      return;
    }
    page.push(block);
  };

  const text = (str: string, opts: { size?: number; bold?: boolean; gray?: number; indent?: number; width?: number } = {}) => {
    const size = opts.size ?? 9.5;
    const width = opts.width ?? CONTENT_W - (opts.indent ?? 0);
    for (const line of wrap(str, size, width, opts.bold)) {
      push({ t: "text", x: MARGIN + (opts.indent ?? 0), y, size, text: line, bold: opts.bold, gray: opts.gray });
      y -= size + 3.2;
    }
  };

  const gap = (n = 8) => {
    y -= n;
  };

  const rule = () => {
    push({ t: "line", x1: MARGIN, y1: y + 4, x2: PAGE_W - MARGIN, y2: y + 4, gray: 0.75 });
    y -= 6;
  };

  // ── En-tête : société ──
  push({ t: "text", x: MARGIN, y, size: 15, text: "SEMEL SAVUNMA", bold: true });
  y -= 18;
  text("TEKNOLOJI SANAYI VE TICARET LIMITED SIRKETI", { size: 8.5, gray: 0.35 });
  text("Tatlicak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Turkiye", { size: 8.5, gray: 0.35 });
  text(`Tel: ${COMPANY.phone} · E-mail: ${COMPANY.email} · NCAGE: ${COMPANY.ncage}`, { size: 8.5, gray: 0.35 });
  gap(10);
  rule();

  // ── Titre et numéro ──
  push({ t: "text", x: MARGIN, y, size: 17, text: L("title"), bold: true });
  y -= 22;
  push({ t: "text", x: MARGIN, y, size: 10, text: `${L("reference")}: ${data.reference}`, bold: true });
  push({
    t: "text",
    x: MARGIN + 260,
    y,
    size: 9.5,
    text: `${L("date")}: ${formatDate(data.date)}`,
    gray: 0.2,
  });
  y -= 16;
  if (data.status) {
    text(`${L("status")}: ${orderStatusLabel(locale, data.status)}`, { size: 9.5, gray: 0.2 });
  }
  gap(8);
  rule();

  // ── Client ──
  text(L("customer"), { size: 8, bold: true, gray: 0.4 });
  if (data.customerName) text(data.customerName, { size: 10.5, bold: true });
  if (data.customerCompany) text(data.customerCompany, { size: 9.5 });
  if (data.customerAddress) text(data.customerAddress, { size: 9.5, gray: 0.25 });
  if (data.customerEmail) text(data.customerEmail, { size: 9.5, gray: 0.25 });
  gap(10);

  // ── Tableau des lignes ──
  // Les colonnes sont posées à droite de leur libellé réel : « Quantité » est
  // plus large que « Adet », et un libellé qui chevauche le suivant se voit.
  const colCode = MARGIN;
  const colName = MARGIN + Math.max(78, widthOf(L("code"), 8.5, true) + 16);
  const hasPricing = data.lines.some((line) => line.unitPrice != null || line.lineTotal != null);
  const colQtyWidth = Math.max(40, widthOf(L("quantity"), 8.5, true) + 4);
  const colQty = hasPricing ? PAGE_W - MARGIN - 228 : PAGE_W - MARGIN - colQtyWidth;
  const colUnit = colQty + 46;
  const colLineTotal = colQty + 128;
  const nameWidth = (hasPricing ? colQty - colName - 58 : colQty - colName - 12);

  const header = () => {
    push({ t: "text", x: colCode, y, size: 8.5, text: L("code"), bold: true, gray: 0.3 });
    push({ t: "text", x: colName, y, size: 8.5, text: L("designation"), bold: true, gray: 0.3 });
    push({ t: "text", x: colQty, y, size: 8.5, text: L("quantity"), bold: true, gray: 0.3 });
    if (hasPricing) {
      push({ t: "text", x: colUnit, y, size: 7.5, text: L("unitPrice"), bold: true, gray: 0.3 });
      push({ t: "text", x: colLineTotal, y, size: 7.5, text: L("lineTotal"), bold: true, gray: 0.3 });
    }
    y -= 6;
    rule();
  };
  header();

  let totalQty = 0;
  for (const line of data.lines) {
    totalQty += line.quantity;
    const nameLines = wrap(line.productName, 9, nameWidth);
    if (y - nameLines.length * 12 < MARGIN + 40) {
      newPage();
      header();
    }
    push({ t: "text", x: colCode, y, size: 9, text: line.productCode });
    nameLines.forEach((n, i) => {
      push({ t: "text", x: colName, y: y - i * 12, size: 9, text: n });
    });
    push({ t: "text", x: colQty, y, size: 9, text: String(line.quantity) });
    if (hasPricing) {
      if (line.unitPrice != null) push({ t: "text", x: colUnit, y, size: 8.5, text: line.unitPrice });
      if (line.lineTotal != null) push({ t: "text", x: colLineTotal, y, size: 8.5, text: line.lineTotal });
    }
    y -= Math.max(1, nameLines.length) * 12 + 3;
  }
  rule();
  push({ t: "text", x: colCode, y, size: 9.5, text: L("totalItems"), bold: true });
  push({ t: "text", x: colQty, y, size: 9.5, text: String(totalQty), bold: true });
  y -= 16;

  if (data.totalAmount != null) {
    text(`${L("total")}: ${data.totalAmount}${data.currency ? ` ${data.currency}` : ""}`, { size: 11, bold: true });
    gap(5);
  }

  // ── Prix : jamais inventés ──
  gap(4);
  if (!hasPricing && data.totalAmount == null) text(L("priceNote"), { size: 8.5, gray: 0.4 });
  if (data.currency) text(`${L("currency")}: ${data.currency}`, { size: 8.5, gray: 0.4 });
  gap(10);

  // ── Note du client ──
  if (data.note) {
    text(L("note"), { size: 8, bold: true, gray: 0.4 });
    text(data.note, { size: 9 });
    gap(10);
  }

  // ── Mentions ──
  rule();
  text(L("taxLine"), { size: 8.5, gray: 0.35 });
  text(L("footer"), { size: 8.5, gray: 0.35 });

  pages.push(page);
  return pages;
}

// ── Sérialisation PDF ────────────────────────────────────────────────────────
/**
 * Assemble les objets PDF. Le décalage de la table xref est calculé sur les
 * octets réels : les chaînes du contenu contiennent des échappements octaux,
 * jamais d'UTF-8, donc un octet = un caractère ici.
 */
export function renderPdf(pages: Block[][]): Buffer {
  const objects: string[] = [];

  const contentOf = (blocks: Block[]) =>
    blocks
      .map((b) => {
        if (b.t === "line") {
          const g = b.gray ?? 0.5;
          return `${g} ${g} ${g} RG 0.7 w ${b.x1.toFixed(2)} ${b.y1.toFixed(2)} m ${b.x2.toFixed(2)} ${b.y2.toFixed(2)} l S`;
        }
        const g = b.gray ?? 0;
        const font = b.bold ? "/F2" : "/F1";
        return `BT ${g} ${g} ${g} rg ${font} ${b.size} Tf ${b.x.toFixed(2)} ${b.y.toFixed(2)} Td (${pdfString(
          b.text,
        )}) Tj ET`;
      })
      .join("\n");

  // 1 catalogue, 2 arbre des pages, 3 et 4 polices, puis pages et contenus
  const pageIds: number[] = [];
  const contentIds: number[] = [];
  let nextId = 5;
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(nextId++);
    contentIds.push(nextId++);
  }

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

  pages.forEach((blocks, i) => {
    const content = contentOf(blocks);
    objects[pageIds[i]] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[i]} 0 R >>`;
    objects[contentIds[i]] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    if (!objects[id]) continue;
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  const count = objects.length;
  pdf += `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let id = 1; id < count; id++) {
    const off = offsets[id] ?? 0;
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}

/** Facture complète, prête à joindre. */
export function buildInvoicePdf(data: InvoiceData): Buffer {
  return renderPdf(buildInvoicePages(data));
}

/** Nom de fichier proposé dans la pièce jointe. */
export function invoiceFilename(reference: string): string {
  return `facture-${reference.replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
}

export { returnKindLabel };
