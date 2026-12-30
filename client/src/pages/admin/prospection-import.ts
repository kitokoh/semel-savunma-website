import { parseQualification } from "../../../../shared/prospect-qualification";
import Papa from "papaparse";

export type ImportRow = { email: string; ownerName: string | null; interest: string | null; qualification: string | null };

export type ParsedSheet = {
  headers: string[];
  rows: Record<string, string>[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Minuscules stables pour l'import : le turc « İ » (I pointé) et « I »
 * deviennent « i », le point combinant produit par toLowerCase() est retiré.
 * Sans cela, « İBRAHİM@… » et « ibrahim@… » resteraient deux adresses distinctes.
 */
export function foldLower(value: string): string {
  return value.replace(/İ/g, "i").replace(/I/g, "i").toLowerCase().replace(/\u0307/g, "");
}

/** Lit un fichier Excel (.xlsx) ou CSV et renvoie les lignes en texte. */
export async function parseSpreadsheet(file: File): Promise<ParsedSheet> {
  if (!file.size || file.size > 2_000_000) throw new Error("INVALID_FILE_SIZE");
  let matrix: unknown[][];
  if (/\.xlsx$/i.test(file.name)) {
    const {readSheet} = await import("read-excel-file/browser");
    try {
      matrix = await readSheet(file);
    } catch {
      // Archive illisible, feuille absente, mauvais format : erreur de lecture claire.
      throw new Error("INVALID_XLSX");
    }
  } else if (/\.csv$/i.test(file.name)) {
    const text = (await file.text()).replace(/^\uFEFF/, "");
    // « sep=; » (Excel) impose le séparateur sur la première ligne.
    const forced = text.match(/^sep=(.)\r?\n/i)?.[1];
    const body = forced ? text.slice(text.indexOf("\n") + 1) : text;
    // Séparateur : celui imposé par « sep= », sinon « ; » si la ligne d'en-tête
    // en porte (exports Excel français), sinon la détection automatique de Papa.
    const firstLine = body.split(/\r?\n/).find((line) => line.trim()) ?? "";
    const delimiter = forced ?? (firstLine.includes(";") ? ";" : "");
    const parsed = Papa.parse<string[]>(body, { skipEmptyLines: "greedy", preview: 5002, ...(delimiter ? { delimiter } : {}) });
    if (parsed.errors.some((e) => e.type !== "Delimiter")) throw new Error("INVALID_CSV");
    matrix = parsed.data;
  } else throw new Error("INVALID_FORMAT");
  if (matrix.length > 5001 || matrix.some(row=>row.length>64)) throw new Error("IMPORT_LIMIT");
  if (!matrix.length) return { headers: [], rows: [] };
  const headers = (matrix[0] ?? []).map((cell, index) => String(cell ?? "").trim() || "Colonne " + (index + 1));
  if(new Set(headers).size !== headers.length) throw new Error("DUPLICATE_HEADERS");
  const rows = matrix.slice(1).map((line) => {
    const record: Record<string, string> = Object.create(null);
    headers.forEach((header, index) => { record[header] = String(line?.[index] ?? "").trim(); });
    return record;
  }).filter((record) => Object.values(record).some(Boolean));
  return { headers, rows };
}

/** Clé stable d'une ligne de feuille : sert d'identité de sélection dans l'aperçu. */
export function rowKey(row: Record<string, string>): string {
  return Object.values(row).join("\u0000");
}

/** Devine la colonne e-mail, propriétaire et domaine d'intérêt à partir des en-têtes. */
export function guessColumns(headers: string[]): { email: string; owner: string; interest: string; qualification: string } {
  const find = (pattern: RegExp) => headers.find((header) => pattern.test(foldLower(header))) ?? "";
  return {
    email: find(/mail|courriel|e-?mail|e-?posta|eposta/i),
    owner: find(/propri|owner|nom|name|contact|soci[eé]t|company|entreprise|destinataire|sahip|sahib|ad soyad|ki[sş]i|yetkili|firma|[sş]irket/i),
    interest: find(/domaine|domain|int[eé]r[eê]t|interest|secteur|sector|activit|besoin|need|ilgi|alan|sekt[oö]r|konu/i),
    qualification: find(/qualif|statut|status|client|customer|type|cat[eé]gorie|category|durum|stat[uü]|nitelik/i),
  };
}

/** Transforme les lignes mappées en contacts valides, dédupliqués par e-mail. */
export function mapRows(
  rows: Record<string, string>[],
  mapping: { email: string; owner: string; interest: string; qualification?: string },
): { contacts: ImportRow[]; invalid: number; duplicates: number } {
  const { contacts, invalid, duplicates } = validateRows(rows, mapping);
  return { contacts, invalid, duplicates };
}

export type ImportIssue = {
  /** Numéro de ligne dans le fichier (en-tête = ligne 1). */
  line: number;
  email: string;
  reason: "invalid_email" | "duplicate" | "conflicting_qualification";
};

export type ImportValidation = {
  contacts: ImportRow[];
  issues: ImportIssue[];
  invalid: number;
  duplicates: number;
  /** Index (0-based, hors en-tête) des lignes retenues, dans l'ordre de `contacts`. */
  kept: number[];
  /** Index des lignes écartées, parallèle à `issues`. */
  dropped: number[];
};

type RowMapping = { email: string; owner: string; interest: string; qualification?: string };

/** Valide chaque ligne et renvoie les contacts retenus + les lignes écartées avec leur motif. */
export function validateRows(rows: Record<string, string>[], mapping: RowMapping): ImportValidation {
  const seen = new Map<string, ImportRow>();
  const contacts: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  const kept: number[] = [];
  const dropped: number[] = [];
  let invalid = 0;
  let duplicates = 0;
  rows.forEach((row, index) => {
    const line = index + 2;
    const email = (row[mapping.email] ?? "").trim().toLowerCase();
    // Match Turkish header variants, but never turn a distinct mailbox into
    // another recipient. An ambiguous pair must be reconciled by a human.
    const key = foldLower(email);
    if (!EMAIL_RE.test(email) || email.length > 254) {
      invalid += 1;
      issues.push({ line, email, reason: "invalid_email" });
      dropped.push(index);
      return;
    }
    const rawQualification = mapping.qualification ? (row[mapping.qualification] ?? "").trim().slice(0, 80) : "";
    const qualification = parseQualification(rawQualification);
    if (rawQualification && !qualification) {
      invalid += 1;
      issues.push({ line, email, reason: "invalid_email" });
      dropped.push(index);
      return;
    }
    const previous = seen.get(key);
    if (previous) {
      duplicates += 1;
      // Un opt-out déclaré ne se perd jamais dans un doublon : seule une ligne
      // portant « ne pas contacter » bloque le contact, et l'emporte toujours.
      if (previous.email !== email || (qualification && previous.qualification !== qualification)) {
        previous.qualification = "do_not_contact";
        issues.push({ line, email, reason: "conflicting_qualification" });
      } else {
        issues.push({ line, email, reason: "duplicate" });
      }
      dropped.push(index);
      return;
    }
    const contact: ImportRow = {
      email,
      ownerName: (row[mapping.owner] ?? "").trim().slice(0, 160) || null,
      interest: (row[mapping.interest] ?? "").trim().slice(0, 200) || null,
      qualification,
    };
    seen.set(key, contact);
    contacts.push(contact);
    kept.push(index);
  });
  return { contacts, issues, invalid, duplicates, kept, dropped };
}

/**
 * Restreint la feuille aux lignes cochées dans l'aperçu (index 0-based, hors
 * en-tête), en conservant l'ordre du fichier. Les numéros de ligne du rapport
 * restent ceux du fichier d'origine. Sans sélection, la feuille est inchangée.
 */
export function selectRows(
  rows: Record<string, string>[],
  selected: readonly number[] | null | undefined,
): { rows: Record<string, string>[]; lineOf: (index: number) => number } {
  if (!selected) return { rows, lineOf: (index) => index + 2 };
  const wanted = new Set(selected);
  const picked: Record<string, string>[] = [];
  const lines: number[] = [];
  rows.forEach((row, index) => {
    if (!wanted.has(index)) return;
    picked.push(row);
    lines.push(index + 2);
  });
  return { rows: picked, lineOf: (index) => lines[index] ?? index + 2 };
}

/** Construit le rapport CSV des lignes écartées (RFC 4180). */
export function buildImportReportCsv(issues: ImportIssue[]): string {
  const cell = (value: string) => {
    // Spreadsheet apps may execute cells beginning with formula markers. Neutralize
    // them even when whitespace/control characters precede the marker.
    const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? `'${value}` : value;
    return (/[",\r\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe);
  };
  const lines = ["line,email,reason"];
  for (const issue of issues) lines.push([String(issue.line), cell(issue.email), issue.reason].join(","));
  return lines.join("\n") + "\n";
}

/** Nom de fichier du rapport (sans caractère hors ASCII, horodaté). */
export function importReportFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `prospection-rapport-import-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.csv`;
}
