import { inflateRawSync, inflateSync } from "node:zlib";

/**
 * Lecture d'un CV (texte, PDF ou DOCX) et extraction d'un profil structuré.
 *
 * Aucune dépendance externe : le texte est extrait localement, puis un profil
 * (nom, titre, compétences, langues, expériences, formation) est déduit par
 * heuristiques. Le profil sert de contexte de rédaction ; il n'est jamais
 * envoyé tel quel à un fournisseur IA (seuls des champs bornés le sont).
 */

export const CV_MAX_BYTES = 4_000_000;
export const CV_MAX_CHARS = 20_000;

export type CvProfile = {
  name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  skills: string[];
  languages: string[];
  experienceYears: number | null;
  summary: string | null;
  sections: string[];
};

export type CvExtraction = { text: string; profile: CvProfile };

function cleanText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
    .slice(0, CV_MAX_CHARS);
}

/** Extrait le texte d'un PDF simple (flux FlateDecode, opérateurs Tj/TJ). */
export function extractPdfText(buffer: Buffer): string {
  const chunks: string[] = [];
  const source = buffer.toString("latin1");
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRe.exec(source))) {
    const raw = Buffer.from(match[1], "latin1");
    let content: string;
    try { content = inflateSync(raw).toString("latin1"); }
    catch { content = match[1]; }
    if (!/(?:Tj|TJ)/.test(content)) continue;
    // Chaînes littérales ( ... ) suivies de Tj, ou tableaux [ ... ] TJ.
    for (const literal of content.matchAll(/\((?:\\.|[^\\()])*\)/g)) {
      const value = literal[0].slice(1, -1)
        .replace(/\\([nrtbf()\\])/g, (_m, c: string) => ({ n: "\n", r: "\r", t: "\t", b: "", f: "", "(": "(", ")": ")", "\\": "\\" }[c] ?? c))
        .replace(/\\([0-7]{1,3})/g, (_m, oct: string) => String.fromCharCode(parseInt(oct, 8)));
      if (value.trim()) chunks.push(value);
    }
    chunks.push("\n");
  }
  return cleanText(chunks.join(" ").replace(/[ \t]{2,}/g, " "));
}

/** Extrait le texte de word/document.xml d'un DOCX (archive ZIP). */
export function extractDocxText(buffer: Buffer): string {
  const xml = readZipEntry(buffer, "word/document.xml");
  if (!xml) return "";
  const text = xml
    .replace(/<w:tab[^>]*\/>/g, "\t")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  return cleanText(text);
}

/** Lecteur ZIP minimal (entrées non chiffrées, méthode store ou deflate). */
export function readZipEntry(buffer: Buffer, name: string): string | null {
  // End of central directory : signature 0x06054b50, cherchée depuis la fin.
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const entries = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  for (let index = 0; index < entries; index += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) return null;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const entryName = buffer.toString("utf8", offset + 46, offset + 46 + nameLength);
    if (entryName === name) {
      if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) return null;
      const localName = buffer.readUInt16LE(localOffset + 26);
      const localExtra = buffer.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localName + localExtra;
      const data = buffer.subarray(start, start + compressedSize);
      if (method === 0) return data.toString("utf8");
      if (method === 8) return inflateRawSync(data).toString("utf8");
      return null;
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}

/** Extrait le texte d'un CV selon son type (txt/md, pdf, docx). */
export function extractCvText(fileName: string, buffer: Buffer): string {
  if (!buffer.length || buffer.length > CV_MAX_BYTES) throw new Error("CV_INVALID_SIZE");
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return extractPdfText(buffer);
  if (lower.endsWith(".docx")) return extractDocxText(buffer);
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return cleanText(buffer.toString("utf8"));
  throw new Error("CV_INVALID_FORMAT");
}

const SKILL_HINTS = [
  "javascript", "typescript", "react", "node", "python", "java", "go", "rust", "php", "laravel",
  "sql", "postgresql", "mysql", "mongodb", "docker", "kubernetes", "aws", "azure", "gcp", "linux",
  "git", "ci/cd", "devops", "terraform", "ansible", "flutter", "dart", "swift", "kotlin", "android",
  "ios", "figma", "ux", "ui", "seo", "marketing", "sales", "vente", "prospection", "crm",
  "excel", "power bi", "tableau", "sap", "erp", "logistique", "supply chain", "achats", "qualité",
  "iso 9001", "lean", "six sigma", "maintenance", "mécanique", "électrique", "hydraulique",
  "soudure", "usinage", "cnc", "autocad", "solidworks", "catia", "matlab", "simulink",
  "machine learning", "data analysis", "pandas", "numpy", "tensorflow", "pytorch", "llm",
  "cybersécurité", "réseau", "cisco", "vmware", "windows server", "active directory",
];

const LANGUAGE_HINTS: Record<string, RegExp> = {
  français: /\b(?:français|french|francais)\b/i,
  anglais: /\b(?:anglais|english|anglais courant|fluent english)\b/i,
  turc: /\b(?:turc|turkish|türkçe)\b/i,
  arabe: /\b(?:arabe|arabic|العربية)\b/i,
  russe: /\b(?:russe|russian|русский)\b/i,
  ukrainien: /\b(?:ukrainien|ukrainian|українська)\b/i,
  allemand: /\b(?:allemand|german|deutsch)\b/i,
  espagnol: /\b(?:espagnol|spanish|español)\b/i,
};

const SECTION_HINTS = [
  "expérience", "experience", "formation", "education", "compétences", "competences", "skills",
  "langues", "languages", "projets", "projects", "certifications", "summary", "profil", "profile",
];

/** Déduit un profil structuré à partir du texte du CV. */
export function buildCvProfile(text: string): CvProfile {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null;
  const phone = text.match(/(?:\+|00)\d[\d\s().-]{7,18}\d/)?.[0]?.trim() ?? null;
  const lower = text.toLowerCase();
  const skills = SKILL_HINTS.filter((skill) => lower.includes(skill));
  const languages = Object.entries(LANGUAGE_HINTS).filter(([, re]) => re.test(text)).map(([name]) => name);
  const sections = SECTION_HINTS.filter((hint) => lines.some((line) => line.toLowerCase().replace(/[^a-zà-ÿ]/g, "").startsWith(hint.replace(/[^a-zà-ÿ]/g, ""))));
  const years = [...text.matchAll(/(\d{1,2})\s*(?:\+)?\s*(?:ans|years?|yıl|лет|років)/gi)]
    .map((m) => Number(m[1])).filter((n) => n > 0 && n < 50);
  const experienceYears = years.length ? Math.max(...years) : null;
  const name = lines.find((line) => /^[A-ZÀ-Ý][\p{L}'-]+(?:\s+[A-ZÀ-Ý][\p{L}'-]+){1,3}$/u.test(line) && line.length <= 60) ?? null;
  const title = lines.find((line) => /(?:engineer|developer|manager|ingénieur|développeur|responsable|directeur|consultant|technicien|analyst|specialist|spécialiste|chef)/i.test(line) && line.length <= 90) ?? null;
  const location = lines.find((line) => /(?:istanbul|ankara|izmir|paris|lyon|marseille|tunis|alger|casablanca|dubai|kyiv|kiev|moscow|berlin|madrid|bruxelles|bruxelles|genève)/i.test(line) && line.length <= 80) ?? null;
  const summary = lines.slice(0, 6).join(" ").slice(0, 400) || null;
  return { name, title, email, phone, location, skills: skills.slice(0, 30), languages, experienceYears, summary, sections };
}

export function extractCv(fileName: string, buffer: Buffer): CvExtraction {
  const text = extractCvText(fileName, buffer);
  if (text.length < 40) throw new Error("CV_EMPTY");
  return { text, profile: buildCvProfile(text) };
}

/** Résumé borné du CV pour le prompt (jamais d'e-mail ni de téléphone). */
export function cvPromptContext(profile: CvProfile | null | undefined, text: string | null | undefined): string {
  if (!profile && !text) return "";
  const parts: string[] = [];
  if (profile?.title) parts.push("Titre: " + profile.title);
  if (profile?.experienceYears) parts.push("Expérience: " + profile.experienceYears + " ans");
  if (profile?.skills?.length) parts.push("Compétences: " + profile.skills.slice(0, 15).join(", "));
  if (profile?.languages?.length) parts.push("Langues: " + profile.languages.join(", "));
  if (profile?.location) parts.push("Localisation: " + profile.location);
  if (!parts.length && text) parts.push(text.slice(0, 600));
  return parts.join(" | ").slice(0, 900);
}
