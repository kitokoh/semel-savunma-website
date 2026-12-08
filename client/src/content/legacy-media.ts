/**
 * Médias publiés par la société sur son site d'origine, repris tels quels.
 *
 * - `CERTIFICATES` : les 10 certificats scannés de `/sayfa/iso-belgelerimiz`
 *   (organisme BELCERT, numéros relevés sur les documents).
 * - `REFERENCES` : les 10 logos de `/sayfa/referanslarimiz`.
 *
 * Les fichiers ont été récupérés depuis messavunma.com puis convertis en WebP
 * (voir `client/public/images/legacy/`). Aucun logo n'est renommé : le site
 * d'origine ne publie pas de légende, on n'en invente pas.
 *
 * À savoir : les 10 certificats portent le nom que la société avait en 2014
 * (« MES SAVUNMA », raison sociale MES ARGE SAVUNMA…), et les 10 « références »
 * sont des logos d'organismes (armées et ministères turcs et américains,
 * Aselsan, TAI, EDA, SAM.gov…) — ce ne sont pas des clients ni des fournisseurs.
 * Les galeries l'indiquent en légende (`galleryNote`) et l'image est agrandie
 * au clic : le document reste lisible, sans réécrire un scan.
 */
export type LegacyMedia = { src: string; caption: string };

export const CERTIFICATES: LegacyMedia[] = [
  { src: "/images/legacy/iso-5.webp", caption: "ISO 9001:2015 · A1573174" },
  { src: "/images/legacy/iso-7.webp", caption: "ISO 14001:2015 · A1573176" },
  { src: "/images/legacy/iso-8.webp", caption: "ISO 45001:2018 · A1573184" },
  { src: "/images/legacy/iso-9.webp", caption: "AS/EN 9120 · A1573237" },
  { src: "/images/legacy/iso-1.webp", caption: "ISO 22301:2019 · A1573240" },
  { src: "/images/legacy/iso-10.webp", caption: "IATF 16949:2016 · A1573238" },
  { src: "/images/legacy/iso-4.webp", caption: "TS 10075 · A1573185" },
  { src: "/images/legacy/iso-3.webp", caption: "AS9100D · A1573236" },
  { src: "/images/legacy/iso-6.webp", caption: "ISO 10002:2018 · A1573241" },
  { src: "/images/legacy/iso-2.webp", caption: "ISO 31000:2018 · A1573239" },
];

export const REFERENCES: LegacyMedia[] = Array.from({ length: 10 }, (_, i) => ({
  src: `/images/legacy/brand-${i + 1}.webp`,
  caption: `Referans ${String(i + 1).padStart(2, "0")}`,
}));
