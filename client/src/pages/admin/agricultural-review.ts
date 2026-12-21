// Local review only. Imported rows have no authority and never feed drafts.
export const AGRICULTURAL_CSV_MAX_BYTES = 24 * 1024;
export const AGRICULTURAL_CSV_MAX_ROWS = 25;
const HEADER = ["organization", "email", "evidence_url"] as const;
export type QuarantineRow = Readonly<{ organization: string; email: string; evidenceUrl: string }>;
export type QuarantineResult =
  | Readonly<{ state: "quarantined"; rows: readonly QuarantineRow[] }>
  | Readonly<{ state: "rejected"; reason: "size" | "format" | "header" | "rows" | "fields" | "duplicate"; row?: number }>;

function readRecords(text: string): string[][] | null {
  const records: string[][] = [];
  let row: string[] = [], value = "", mode: "start" | "plain" | "quoted" | "after" = "start";
  const field = () => { row.push(value.trim()); value = ""; mode = "start"; };
  const record = () => { field(); records.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (mode === "quoted") {
      if (ch === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (ch === '"') mode = "after";
      else if (ch === "\n" || ch === "\r") return null; // intentionally single-line fields
      else value += ch;
    } else if (ch === ",") field();
    else if (ch === "\n" || (ch === "\r" && text[i + 1] === "\n")) {
      if (ch === "\r") i++;
      record();
    } else if (mode === "after" || ch === "\r") return null;
    else if (ch === '"') {
      if (mode !== "start") return null;
      mode = "quoted";
    } else { value += ch; mode = "plain"; }
  }
  if (mode === "quoted") return null;
  if (row.length || value || mode !== "start") record();
  return records;
}

export function previewAgriculturalCsv(text: string): QuarantineResult {
  if (text.length > AGRICULTURAL_CSV_MAX_BYTES || new TextEncoder().encode(text).length > AGRICULTURAL_CSV_MAX_BYTES)
    return { state: "rejected", reason: "size" };
  const records = readRecords(text.replace(/^\uFEFF/, ""));
  if (!records) return { state: "rejected", reason: "format" };
  const [header, ...data] = records;
  if (!header || header.length !== HEADER.length || HEADER.some((field, i) => header[i] !== field))
    return { state: "rejected", reason: "header" };
  if (!data.length || data.length > AGRICULTURAL_CSV_MAX_ROWS)
    return { state: "rejected", reason: "rows" };

  const rows: QuarantineRow[] = [];
  const seen = new Set<string>();
  for (const [index, fields] of data.entries()) {
    const [organization, email, evidenceUrl] = fields;
    const row = index + 2;
    let url: URL | undefined;
    try { url = new URL(evidenceUrl); } catch { /* invalid evidence */ }
    const control = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
    if (fields.length !== HEADER.length || !organization || organization.length > 120 ||
        /^[=+\-@]/.test(organization) || control.test(organization) ||
        email.length > 180 || !/^[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ||
        evidenceUrl.length > 360 || control.test(evidenceUrl) || /\s|\\/.test(evidenceUrl) || !/^https:\/\//i.test(evidenceUrl) ||
        !url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !url.hostname.includes("."))
      return { state: "rejected", reason: "fields", row };
    const normalized = email.toLowerCase();
    if (seen.has(normalized)) return { state: "rejected", reason: "duplicate", row };
    seen.add(normalized);
    rows.push(Object.freeze({ organization, email, evidenceUrl }));
  }
  return { state: "quarantined", rows: Object.freeze(rows) };
}

// Reserved examples cannot be used as real recipients. No function accepts a
// recipient string or a quarantined row when generating a draft.
export const DEMO_FIRMS = Object.freeze([
  Object.freeze({ id: "atelier-demo", name: "Atelier agricole fictif A", email: "atelier-a@example.invalid" }),
  Object.freeze({ id: "cooperative-demo", name: "Coopérative agricole fictive B", email: "cooperative-b@example.invalid" }),
] as const);
export type DemoId = typeof DEMO_FIRMS[number]["id"];
export type DemoMode = "common" | "personalized";
export type DemoInput = Readonly<{
  mode: DemoMode;
  subject: string;
  message: string;
  signature: string;
  comments: Readonly<Partial<Record<DemoId, string>>>;
}>;
export type DemoDraft = Readonly<{ id: DemoId; to: string; subject: string; body: string }>;
export const DEMO_LIMITS = Object.freeze({ subject: 120, message: 1200, signature: 240, comment: 420 });
const invisible = /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
const bounded = (value: string, max: number) => value.length <= max && !invisible.test(value);

export function createAgriculturalDemoDraft(input: DemoInput, id: string): DemoDraft | null {
  const firm = DEMO_FIRMS.find((entry) => entry.id === id);
  if (!firm || (input.mode !== "common" && input.mode !== "personalized")) return null;
  const { message, subject, signature } = input;
  const comment = input.comments[firm.id] ?? "";
  if (!subject.trim() || !message.trim() || !signature.trim() || /[\r\n\t]/.test(subject) ||
      !bounded(subject, DEMO_LIMITS.subject) || !bounded(message, DEMO_LIMITS.message) ||
      !bounded(signature, DEMO_LIMITS.signature) || !bounded(comment, DEMO_LIMITS.comment)) return null;

  const context = input.mode === "personalized" ? [firm.name, comment.trim()].filter(Boolean) : [];
  return Object.freeze({
    id: firm.id,
    to: firm.email,
    subject: subject.trim(),
    body: [...context, message.trim(), signature.trim()].join("\n\n"),
  });
}

export function isSameAgriculturalDemoDraft(a: DemoDraft | undefined, b: DemoDraft | null): boolean {
  return !!a && !!b && a.id === b.id && a.to === b.to && a.subject === b.subject && a.body === b.body;
}
