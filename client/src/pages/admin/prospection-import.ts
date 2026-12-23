import Papa from "papaparse";

export type ImportRow = { email: string; ownerName: string | null; interest: string | null; qualification: string | null };

export type ParsedSheet = {
  headers: string[];
  rows: Record<string, string>[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
    email: find(/mail|courriel|e-?mail/i),
    owner: find(/propri|owner|nom|name|contact|soci[eé]t|company|entreprise|destinataire/i),
    interest: find(/domaine|domain|int[eé]r[eê]t|interest|secteur|sector|activit|besoin|need/i),
    qualification: find(/qualif|statut|status|client|customer|type|cat[eé]gorie|category/i),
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
    const email = (row[mapping.email] ?? "").trim().toLowerCase();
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
      qualification: mapping.qualification ? (row[mapping.qualification] ?? "").trim().slice(0, 80) || null : null,
    });
  }
  return { contacts, invalid, duplicates };
}
