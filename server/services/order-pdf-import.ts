// ── Import depuis un PDF (commande / facture) ────────────────────────────────
// Extrait les données d'un PDF (commande, offre, proforma, facture) et renvoie
// un BROUILLON que l'admin relit et confirme avant création. Aucune commande
// n'est créée automatiquement : l'import ne fait que pré-remplir le formulaire.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export type ImportedLine = {
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: string;
};

export type PdfImportDraft = {
  reference: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerCompany: string | null;
  customerAddress: string | null;
  customerCountry: string | null;
  customerTaxId: string | null;
  customerTaxOffice: string | null;
  currency: string | null;
  total: string | null;
  lines: ImportedLine[];
  warnings: string[];
  textPreview: string;
};

const MAX_PDF_BYTES = 4 * 1024 * 1024;

async function extractText(buffer: Buffer): Promise<string> {
  // pdf-parse 1.1.1 : on charge le module interne pour éviter son bloc de debug
  // qui lit un fichier de test quand le module est importé directement.
  const pdfParse = require("pdf-parse/lib/pdf-parse.js") as (b: Buffer) => Promise<{ text: string }>;
  const result = await pdfParse(buffer);
  return result.text ?? "";
}

function clean(value: string | undefined | null): string | null {
  const v = (value ?? "").replace(/\s+/g, " ").trim();
  return v ? v : null;
}

function money(value: string | undefined | null): string | null {
  if (!value) return null;
  const normalized = value.replace(/\s/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n.toFixed(2) : null;
}

/**
 * Analyse le texte d'un PDF et renvoie un brouillon de commande.
 * Les motifs couvrent les documents émis par SEMEL (offre, proforma, facture)
 * ainsi que les PDF de commande usuels (référence, client, lignes, total).
 */
export function parseOrderPdfText(text: string): PdfImportDraft {
  const warnings: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const joined = lines.join("\n");

  const reference =
    clean(joined.match(/(CMD-\d{4}-[A-Z0-9]{4,8}?)(?=Date\b|[^A-Z0-9]|$)/)?.[1]) ??
    clean(joined.match(/(?:Order\s*no\.?|Commande|Sipariş|Reference|Référence)\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{3,30})/i)?.[1]);

  const emails = joined.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? [];
  const email = clean(emails.find((e) => !/@semelsavunma\.com\.tr$/i.test(e)) ?? emails[0]);

  const taxId =
    clean(joined.match(/\b(?:VKN|TCKN|Tax\s*(?:ID|No)|Vergi\s*(?:No|Kimlik))\s*[:#]?\s*(\d{10,11})\b/i)?.[1]) ??
    clean(joined.match(/\b(\d{10,11})\b/)?.[1]);

  const taxOffice = clean(joined.match(/\b(?:Tax\s*Office|Vergi\s*Dairesi|Bureau des imp[oô]ts)\s*[:#]?\s*([^\n|]{2,60})/i)?.[1]);

  const currency = clean(joined.match(/\b(EUR|USD|TRY|GBP)\b/)?.[1]);

  const total = money(
    joined.match(/\b(?:Total|Grand\s*Total|Toplam|Montant\s*TTC|Payable)\s*[:#]?\s*([\d.,]+)/i)?.[1],
  );

  // Client : ligne suivant le libellé « Client / Customer / Müşteri / Consignee ».
  let customerName: string | null = null;
  let customerCompany: string | null = null;
  let customerAddress: string | null = null;
  const customerIdx = lines.findIndex((l) => /^(client|customer|müşteri|musteri|consignee|bill\s*to|alıcı)\b/i.test(l));
  if (customerIdx >= 0) {
    const after = lines.slice(customerIdx + 1, customerIdx + 5);
    customerName = clean(after[0]?.replace(/^(name|nom|ad)\s*[:#]?\s*/i, ""));
    customerCompany = clean(after.find((l) => /(ltd|şti|sti|a\.?ş|inc|gmbh|sarl|sas|llc|company|société)/i.test(l)));
    customerAddress = clean(after.find((l) => /(street|sokak|mahalle|cadde|avenue|road|address|adres)/i.test(l)));
  }
  if (!customerName) {
    const m = joined.match(/\b(?:Customer|Client|Müşteri)\s*[:#]\s*([^\n]{2,80})/i);
    if (m) customerName = clean(m[1]);
  }
  if (!customerName) warnings.push("Nom du client non détecté : à compléter.");
  if (!email) warnings.push("E-mail du client non détecté : à compléter.");

  // Lignes : « CODE  Désignation  Qté  [P.U.] » — on repère les lignes qui
  // commencent par un code produit et contiennent une quantité numérique.
  const imported: ImportedLine[] = [];
  for (const line of lines) {
    // Le texte extrait d'un PDF colle souvent les colonnes : « SEM-100Tactical radio3 ».
    const m = line.match(/^([A-Z0-9][A-Z0-9._/-]{1,30}?)(?=[A-Z][a-z]|\s)([A-Za-z][^\n]*?)(\d{1,4})(?:\s*([\d.,]+))?$/);
    if (!m) continue;
    const code = m[1]!;
    if (/^(CMD|OFF|PRO|FAC|PL)-/i.test(code)) continue;
    if (/^(total|date|reference|page|tel|email|vkn|tckn|part|description|quantity)$/i.test(code)) continue;
    const name = m[2]!.trim();
    if (name.length < 2) continue;
    imported.push({
      productCode: code,
      productName: name,
      quantity: Math.max(1, Number(m[3]) || 1),
      unitPrice: money(m[4]) ?? "0.00",
    });
  }
  if (!imported.length) warnings.push("Aucune ligne produit détectée : ajoutez les lignes manuellement.");

  return {
    reference,
    customerName,
    customerEmail: email,
    customerCompany,
    customerAddress,
    customerCountry: null,
    customerTaxId: taxId,
    customerTaxOffice: taxOffice,
    currency,
    total,
    lines: imported,
    warnings,
    textPreview: text.slice(0, 1200),
  };
}

/** Point d'entrée : décode le PDF (base64) et renvoie le brouillon. */
export async function importOrderFromPdf(base64: string): Promise<{ ok: true; draft: PdfImportDraft } | { ok: false; error: string }> {
  if (!base64 || typeof base64 !== "string") return { ok: false, error: "Fichier PDF manquant." };
  const cleaned = base64.replace(/^data:application\/pdf;base64,/, "").trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) return { ok: false, error: "Encodage PDF invalide." };
  const buffer = Buffer.from(cleaned, "base64");
  if (buffer.length > MAX_PDF_BYTES) return { ok: false, error: "PDF trop volumineux (4 Mo maximum)." };
  if (buffer.subarray(0, 5).toString() !== "%PDF-") return { ok: false, error: "Le fichier n'est pas un PDF valide." };
  try {
    const text = await extractText(buffer);
    if (!text.trim()) return { ok: false, error: "Aucun texte extractible : le PDF est peut-être une image scannée." };
    return { ok: true, draft: parseOrderPdfText(text) };
  } catch (error) {
    return { ok: false, error: "Lecture du PDF impossible : " + (error instanceof Error ? error.message : "erreur") };
  }
}
