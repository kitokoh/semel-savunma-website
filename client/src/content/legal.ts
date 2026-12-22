/**
 * Pages légales turques obligatoires.
 *
 * Le contenu est repris du site public messavunma.com (relevé le 2026-12-05,
 * `/sayfa/mesafeli-satis-sozlesmesi`, `/sayfa/kisisel-veriler-politikasi`,
 * `/sayfa/gizlilik-ve-guvenlik`, `/sayfa/iptal-ve-iade-sartlari`) : les clauses,
 * les articles et les données d'entreprise sont celles publiées par la société.
 *
 * Structure : un bloc = un paragraphe, un item = une puce. `heading` ouvre une
 * nouvelle section. Les identifiants reprennent les adresses d'origine.
 */
export type LegalBlock =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "list"; items: string[] };

export type LegalDoc = {
  /** Segment d'URL : /yasal/<slug> */
  slug: string;
  /** Numéro d'article affiché à côté du titre de section. */
  eyebrow: string;
  titleFr: string;
  titleTr: string;
  titleAr: string;
  /** Version anglaise : rédigée à la reprise du site d'origine (issue #10). */
  titleEn: string;
  /** Version russe : traduction du texte turc (`legal-*.ru.ts`). */
  titleRu: string;
  /** Version ukrainienne : traduction du texte turc (`legal-*.uk.ts`). */
  titleUk: string;
  introFr: string;
  introTr: string;
  introAr: string;
  introEn: string;
  introRu: string;
  introUk: string;
  bodyFr: LegalBlock[];
  bodyTr: LegalBlock[];
  bodyAr: LegalBlock[];
  bodyEn: LegalBlock[];
  bodyRu: LegalBlock[];
  bodyUk: LegalBlock[];
};

/** Données d'entreprise reprises telles quelles du site d'origine. */
export const COMPANY = {
  legalName: "SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ",
  address: "Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye",
  addressShort: "Tatlıcak Mah., Mesnevi-1 Sk., A Blok No: 43 B, Karatay / Konya",
  phone: "+90 532 345 18 74",
  phoneHref: "+905323451874",
  email: "info@semelsavunma.com.tr",
  taxOffice: "Selçuk (Konya)",
  taxNumber: "6191302258",
  // NCAGE TN127 (fiche NCAGE du 20.11.2025) — pas TL832, qui était le code de
  // l'ancienne société.
  ncage: "TN127",
  // Identifiants de la plaque fiscale du 28.11.2024. MERSİS et sicil ont été
  // confirmés par la société le 22.12.2026 (migration 0064) ; ils restent des
  // réglages éditables depuis Admin → Réglages, ceci est la valeur de repli.
  mersis: "0619118706600001",
  sicil: "64584",
} as const;

// Only the legacy public inbox moved. Never rewrite user IDs or archived records.
export function publicContactEmail(value?: string | null): string {
  const email = value?.trim();
  return !email || email.toLowerCase() === "info@semelsavunma.com" ? COMPANY.email : email;
}

// Keep the original translations intact. Render the current contact in both HTML and React.
export function legalContact(block: LegalBlock, email: string): LegalBlock {
  const contact = publicContactEmail(email);
  const update = (text: string) =>
    text.replace(/\binfo@semelsavunma\.com(?:\.tr)?\b(?!\.[a-z0-9-])/gi, () => contact);
  return block.kind === "list"
    ? { ...block, items: block.items.map(update) }
    : { ...block, text: update(block.text) };
}
