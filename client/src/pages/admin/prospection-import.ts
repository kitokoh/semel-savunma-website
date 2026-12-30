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
    matrix = await readSheet(file);
  } else if (/\.csv$/i.test(file.name)) {
    const parsed = Papa.parse<string[]>(await file.text(), {skipEmptyLines:"greedy",preview:5002});
    if (parsed.errors.some(e=>e.type!=="Delimiter")) throw new Error("INVALID_CSV");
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

/** Devine la colonne e-mail, propriétaire et domaine d'intérêt à partir des en-têtes. */
export function guessColumns(headers: string[]): { email: string; owner: string; interest: string; qualification: string } {
  const find = (pattern: RegExp) => headers.find((header) => pattern.test(header)) ?? "";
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
  const seen = new Set<string>();
  const contacts: ImportRow[] = [];
  let invalid = 0;
  let duplicates = 0;
  for (const row of rows) {
    const email = foldLower((row[mapping.email] ?? "").trim());
    if (!EMAIL_RE.test(email) || email.length > 254) { invalid += 1; continue; }
    if (seen.has(email)) {
      const previous = contacts.find(c=>c.email===email);
      const value = mapping.qualification ? row[mapping.qualification]?.trim() : "";
      if (previous && value && previous.qualification !== value) previous.qualification = "do_not_contact";
      duplicates += 1;
      continue;
    }
    seen.add(email);
    contacts.push({
      email,
      ownerName: (row[mapping.owner] ?? "").trim().slice(0, 160) || null,
      interest: (row[mapping.interest] ?? "").trim().slice(0, 200) || null,
      qualification: mapping.qualification ? knownQualification(row[mapping.qualification]) : null,
    });
  }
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
};

const KNOWN_QUALIFICATIONS = new Set(["client", "in_progress", "prospect", "do_not_contact"]);

/** Orthographes équivalentes d'une qualification connue (tr/de), ramenées à la valeur canonique. */
const QUALIFICATION_ALIASES: Record<string, string> = {
  "müşteri": "client",
  "musteri": "client",
  "çıkma": "do_not_contact",
  "çikma": "do_not_contact",
  "cikma": "do_not_contact",
  "aday": "prospect",
  "prospekt": "prospect",
  "teklif": "in_progress",
};

/** Qualification connue, insensible à la casse (turc compris) ; null sinon. */
function knownQualification(raw: string | null | undefined): ImportRow["qualification"] {
  const value = foldLower((raw ?? "").trim());
  const canonical = QUALIFICATION_ALIASES[value] ?? value;
  return KNOWN_QUALIFICATIONS.has(canonical) ? canonical : null;
}

/** Valide chaque ligne et renvoie les contacts retenus + les lignes écartées avec leur motif. */
export function validateRows(
  rows: Record<string, string>[],
  mapping: { email: string; owner: string; interest: string; qualification?: string },
): ImportValidation {
  const seen = new Map<string, ImportRow>();
  const contacts: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  let invalid = 0;
  let duplicates = 0;
  rows.forEach((row, index) => {
    const line = index + 2;
    const email = foldLower((row[mapping.email] ?? "").trim());
    if (!EMAIL_RE.test(email) || email.length > 254) {
      invalid += 1;
      issues.push({ line, email, reason: "invalid_email" });
      return;
    }
    const rawQualification = mapping.qualification ? (row[mapping.qualification] ?? "").trim().slice(0, 80) : "";
    const qualification = rawQualification ? knownQualification(rawQualification) ?? rawQualification : null;
    if (qualification && !KNOWN_QUALIFICATIONS.has(qualification)) {
      invalid += 1;
      issues.push({ line, email, reason: "invalid_email" });
      return;
    }
    const previous = seen.get(email);
    if (previous) {
      duplicates += 1;
      if (qualification && previous.qualification !== qualification) {
        previous.qualification = "do_not_contact";
        issues.push({ line, email, reason: "conflicting_qualification" });
      } else {
        issues.push({ line, email, reason: "duplicate" });
      }
      return;
    }
    const contact: ImportRow = {
      email,
      ownerName: (row[mapping.owner] ?? "").trim().slice(0, 160) || null,
      interest: (row[mapping.interest] ?? "").trim().slice(0, 200) || null,
      qualification,
    };
    seen.set(email, contact);
    contacts.push(contact);
  });
  return { contacts, issues, invalid, duplicates };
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
