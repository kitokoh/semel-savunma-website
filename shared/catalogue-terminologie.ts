/**
 * Terminologie du catalogue — moteur partagé client / serveur.
 *
 * Le catalogue d'origine a été constitué à partir de listes d'approvisionnement
 * en anglais abrégé (« HOSE ASSEM », « DİŞLİ, DÜZ », « NUT,PLAIN,H »). Les
 * noms français, arabes et russes de nombreuses fiches ont été repris tels
 * quels, ce qui donne une fiche française intitulée « CABLE ASSEM ».
 *
 * Ce module traduit un libellé **à partir d'une terminologie validée**, jamais
 * au hasard :
 *   1. le libellé entier s'il est dans le lexique (`CatalogueTerm`) ;
 *   2. sinon chaque mot connu du lexique, les mots inconnus restant tels quels,
 *      et la fiche est marquée « partielle » pour que l'admin la repère.
 *
 * Aucune donnée inventée : un libellé hors lexique ressort inchangé, avec son
 * indicateur de couverture.
 */

export type CatLocale = "tr" | "fr" | "en" | "ar" | "ru" | "uk";

export type TermEntry = {
  /** Libellé tel qu'il apparaît dans le catalogue. */
  source: string;
  sourceLang: "en" | "tr";
  typeCode?: string | null;
  nameTr?: string | null;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
};

export type PlatformEntry = {
  source: string;
  nameTr: string;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
};

export type TypeEntry = {
  code: string;
  nameTr: string;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
};

const FIELD: Record<CatLocale, keyof TermEntry> = {
  tr: "nameTr",
  fr: "nameFr",
  en: "nameEn",
  ar: "nameAr",
  ru: "nameRu",
  uk: "nameUk",
};

/**
 * Normalisation de rapprochement : minuscules, ponctuation réduite à un espace,
 * diacritiques turcs dépliés. « DİŞLİ, DÜZ » et « disli duz » se rencontrent.
 */
export function normalizeTerm(raw: string): string {
  return raw
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .replace(/ı/g, "i")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,;:!?()"'’`´]/g, " ")
    .replace(/[-_/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Un « mot » de libellé : on ne traduit ni les références ni les nombres. */
function isTranslatableToken(token: string): boolean {
  if (!token) return false;
  if (/\d/.test(token)) return false; // NSN, P/N, cote, ampérage
  if (token.length < 2) return false;
  // Le catalogue source est écrit en capitales : un mot entièrement en
  // majuscules est un mot comme un autre (« FREN », « KÜRESEL »), pas une
  // référence. Seul compte le fait qu'il porte des lettres.
  return /[a-zçğıöşü]/i.test(token);
}


export type TranslateResult = {
  text: string;
  /** `full` : libellé du lexique · `partial` : traduit mot à mot · `none`. */
  coverage: "full" | "partial" | "none";
  /** Mots restés en langue source (pour l'écran admin). */
  untranslated: string[];
};

/**
 * Traduit un libellé dans une langue cible à partir du lexique.
 *
 * `target === "tr"` renvoie la source (langue de référence du catalogue).
 */
export function translateTerm(
  raw: string,
  target: CatLocale,
  entries: Map<string, TermEntry>,
): TranslateResult {
  const text = raw.trim();
  if (!text) return { text: "", coverage: "none", untranslated: [] };
  if (target === "tr") return { text, coverage: "full", untranslated: [] };

  // 1. Libellé entier.
  const whole = entries.get(normalizeTerm(text));
  if (whole) {
    const value = whole[FIELD[target]];
    if (typeof value === "string" && value.trim()) {
      return { text: value.trim(), coverage: "full", untranslated: [] };
    }
  }

  // 2. Mot à mot, dans l'ordre du libellé source.
  const tokens = text.split(/(\s+|,|\/|-)/).filter((t) => t !== "");
  const untranslated: string[] = [];
  let replaced = 0;
  const out = tokens.map((token) => {
    if (!isTranslatableToken(token)) return token;
    const hit = entries.get(normalizeTerm(token));
    const value = hit ? hit[FIELD[target]] : null;
    if (typeof value === "string" && value.trim()) {
      replaced++;
      return value.trim();
    }
    untranslated.push(token);
    return token;
  });

  // Ponctuation du libellé source : « GOVERNOR,DIESEL ENGINE » garde sa
  // virgule collée au mot. Un mot traduit en français ne doit pas hériter de
  // cette soudure (« Régulateur,Diesel ») : on rétablit une espace après la
  // virgule quand elle suit une lettre, et une seule espace avant.
  const result = out
    .join("")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/([\p{L}]),([\p{L}])/gu, "$1, $2")
    .trim();
  if (replaced === 0) return { text, coverage: "none", untranslated };
  return { text: result, coverage: "partial", untranslated };
}

/** Nom de plateforme localisé ; la valeur brute si elle n'est pas référencée. */
export function platformLabel(raw: string | null | undefined, target: CatLocale, platforms: PlatformEntry[]): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  const hit = platforms.find((p) => p.source === value || normalizeTerm(p.source) === normalizeTerm(value));
  if (!hit) return value;
  const field = target === "tr" ? "nameTr" : (`name${target.charAt(0).toUpperCase()}${target.slice(1)}` as keyof PlatformEntry);
  const label = hit[field];
  return typeof label === "string" && label.trim() ? label.trim() : value;
}

/** Nom de famille de pièce localisé. */
export function familyLabel(code: string | null | undefined, target: CatLocale, types: TypeEntry[]): string {
  const value = (code ?? "").trim();
  if (!value) return "";
  const hit = types.find((t) => t.code === value);
  if (!hit) return value;
  const field = target === "tr" ? "nameTr" : (`name${target.charAt(0).toUpperCase()}${target.slice(1)}` as keyof TypeEntry);
  const label = hit[field];
  return typeof label === "string" && label.trim() ? label.trim() : value;
}

/** Libellés techniques de la fiche d'origine (tableau `attributes`). */
const ATTRIBUTE_LABELS: Record<string, Record<CatLocale, string>> = {
  fsg: {
    tr: "Tedarik Grubu (FSG)",
    fr: "Classe d’approvisionnement (FSG)",
    en: "Federal Supply Group (FSG)",
    ar: "مجموعة التوريد الفيدرالية (FSG)",
    ru: "Группа снабжения (FSG)",
    uk: "Група постачання (FSG)",
  },
  nsnAssigned: {
    tr: "NSN atama tarihi",
    fr: "Date d’attribution du NSN",
    en: "NSN assignment date",
    ar: "تاريخ إسناد NSN",
    ru: "Дата присвоения NSN",
    uk: "Дата присвоєння NSN",
  },
  niin: {
    tr: "NIIN",
    fr: "NIIN",
    en: "NIIN",
    ar: "NIIN",
    ru: "NIIN",
    uk: "NIIN",
  },
  inc: {
    tr: "Kod Ürün Adı (INC)",
    fr: "Code de désignation (INC)",
    en: "Item Name Code (INC)",
    ar: "رمز اسم الصنف (INC)",
    ru: "Код наименования (INC)",
    uk: "Код найменування (INC)",
  },
  cage: {
    tr: "Kafes kodu (CAGE)",
    fr: "Code CAGE",
    en: "CAGE code",
    ar: "رمز CAGE",
    ru: "Код CAGE",
    uk: "Код CAGE",
  },
  manufacturer: {
    tr: "Üretici",
    fr: "Fabricant",
    en: "Manufacturer",
    ar: "المُصنِّع",
    ru: "Изготовитель",
    uk: "Виробник",
  },
  partNumber: {
    tr: "Parça numarası",
    fr: "Numéro de pièce",
    en: "Part number",
    ar: "رقم القطعة",
    ru: "Номер детали",
    uk: "Номер деталі",
  },
};

export type AttributeKey = keyof typeof ATTRIBUTE_LABELS;

/**
 * Clé normalisée d'un libellé d'attribut du catalogue d'origine, ou `null`.
 * Les libellés d'origine sont turcs et parfois tronqués (« edarik Grubu »).
 */
export function attributeKey(raw: string): AttributeKey | null {
  const key = normalizeTerm(raw);
  if (!key) return null;
  if (key.includes("fsg") || key.startsWith("tedarik grubu") || key.startsWith("edarik grubu")) return "fsg";
  if (key.startsWith("nsn atama")) return "nsnAssigned";
  if (key.startsWith("niin")) return "niin";
  if (key.includes("(inc)") || key.includes("urun adi kodu") || key.includes("oge adi kodu")) return "inc";
  if (key.startsWith("kafes kodu") || key === "cage" || key.startsWith("cage ")) return "cage";
  if (key.startsWith("uretici")) return "manufacturer";
  if (key.startsWith("parca numarasi")) return "partNumber";
  return null;
}

/** Libellé d'attribut traduit ; le libellé brut quand il n'est pas référencé. */
export function attributeLabel(raw: string, target: CatLocale): string {
  const key = attributeKey(raw);
  return key ? ATTRIBUTE_LABELS[key][target] : raw;
}

export const ATTRIBUTE_LABEL_TABLE = ATTRIBUTE_LABELS;

// ── Descriptions factuelles ────────────────────────────────────────────────

const DESCRIPTION_TEMPLATE: Record<CatLocale, { type: string; platform: string; ref: string; footer: string }> = {
  tr: {
    type: "Tedarik grubu",
    platform: "Kullanım",
    ref: "Referans",
    footer: "Semel Savunma — Konya. Teknik özellikler ve uygunluk talebe göre teyit edilir.",
  },
  fr: {
    type: "Famille",
    platform: "Plateforme",
    ref: "Référence",
    footer: "Semel Savunma — Konya. Caractéristiques techniques et compatibilité confirmées sur demande.",
  },
  en: {
    type: "Family",
    platform: "Platform",
    ref: "Reference",
    footer: "Semel Savunma — Konya. Technical characteristics and compatibility confirmed on request.",
  },
  ar: {
    type: "العائلة",
    platform: "المنصة",
    ref: "المرجع",
    footer: "سيميل سافونما — قونية. تُؤكَّد المواصفات الفنية والتوافق عند الطلب.",
  },
  ru: {
    type: "Семейство",
    platform: "Платформа",
    ref: "Обозначение",
    footer: "Semel Savunma — Конья. Технические характеристики и совместимость подтверждаются по запросу.",
  },
  uk: {
    type: "Група виробів",
    platform: "Платформа",
    ref: "Позначення",
    footer: "Semel Savunma — Конья. Технічні характеристики й сумісність підтверджуються на запит.",
  },
};

/**
 * Description factuelle d'une fiche, composée uniquement de données présentes
 * dans le catalogue : famille, plateforme, référence. Aucune performance, aucune
 * norme et aucune durée de vie n'est affirmée.
 */
export function buildDescription(
  input: {
    name: string;
    family: string;
    platform: string;
    reference: string;
  },
  target: CatLocale,
): string {
  const t = DESCRIPTION_TEMPLATE[target];
  const parts = [
    input.name,
    input.family ? `${t.type} : ${input.family}` : "",
    input.platform ? `${t.platform} : ${input.platform}` : "",
    input.reference ? `${t.ref} : ${input.reference}` : "",
    t.footer,
  ].filter((p) => Boolean(p && p.trim()));
  return parts.join(" · ");
}

/** Only explicit identifiers backed by this product can be enriched. */
export function isReferenceOnly(
  value: string,
  row: { nsn: string | null; part_number: string | null },
): boolean {
  const text = value.trim();
  const nsn = /^NSN\s+(\d{4}-\d{2}-\d{3}-\d{4}|\d{13})$/i.exec(text);
  if (nsn) {
    const recorded = row.nsn?.trim() ?? "";
    return /^(?:\d{4}-\d{2}-\d{3}-\d{4}|\d{13})$/.test(recorded)
      && nsn[1].replaceAll("-", "") === recorded.replaceAll("-", "");
  }
  const pn = /^P\/N\s+([A-Z0-9][A-Z0-9./-]*)$/i.exec(text);
  if (!pn || !/\d/.test(pn[1])) return false;
  return (row.part_number ?? "").split(",").some(part => part.trim() === pn[1]);
}
