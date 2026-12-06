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
  introFr: string;
  introTr: string;
  introAr: string;
  bodyFr: LegalBlock[];
  bodyTr: LegalBlock[];
  bodyAr: LegalBlock[];
};

/** Données d'entreprise reprises telles quelles du site d'origine. */
export const COMPANY = {
  legalName: "MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ",
  address: "Fevziçakmak Mahallesi, 10560 Sokak, No: 5, Karatay / Konya, Türkiye",
  addressShort: "Fevziçakmak Mah., 10560 Sk., No: 5, Karatay / Konya",
  phone: "+90 516 167 23 10",
  phoneHref: "+905161672310",
  email: "info@messavunma.com",
  mersis: "0619118706600001",
  tradeRegistry: "64584",
  taxOffice: "Meram",
  taxNumber: "6191187066",
  ncage: "TL832",
} as const;
