/**
 * Rendu localisé d'une fiche produit pour le serveur (SSR, SEO, sitemap).
 *
 * Le catalogue d'origine mélange quatre langues : noms anglais abrégés
 * (« CABLE ASSEM »), noms turcs (« DİŞLİ, DÜZ »), plateformes turques et
 * attributs turcs. Ce module applique la terminologie validée
 * (`shared/catalogue-terminologie.ts`) sur ces valeurs au moment du rendu :
 * la base n'est pas réécrite, la fiche s'affiche correctement dans les six
 * langues, et ce qui n'est pas référencé reste en langue source plutôt que
 * d'être deviné.
 */
import { loadCatalogueLexicon } from "./catalogue-terminologie";
import {
  buildDescription,
  familyLabel,
  platformLabel,
  translateTerm,
  type CatLocale,
  type TranslateResult,
} from "../shared/catalogue-terminologie";
type ProductRow = {
  code: string;
  nsn: string | null;
  category: string | null;
  platform: string | null;
  nameFr: string | null;
  nameTr: string | null;
  nameEn: string | null;
  nameAr: string | null;
  nameRu: string | null;
  nameUk: string | null;
  specFr: string | null;
  specTr: string | null;
  specEn: string | null;
  specAr: string | null;
  specRu: string | null;
  specUk: string | null;
  partNumber: string | null;
  stockCode: string | null;
};

export type LocalizedField = TranslateResult;

export type LocalizedProduct = {
  name: string;
  nameCoverage: TranslateResult["coverage"];
  spec: string;
  platform: string;
  family: string;
  description: string;
};

function toCamelRow(row: ProductRow | Record<string, unknown>): ProductRow {
  const r = row as Record<string, unknown>;
  if (r.nameTr !== undefined) return row as ProductRow;
  const pick = (key: string) => (r[key] === undefined ? undefined : r[key]);
  return {
    code: String(pick("code") ?? ""),
    nsn: (pick("nsn") as string) ?? null,
    category: (pick("category") as string) ?? null,
    platform: (pick("platform") as string) ?? null,
    nameFr: (pick("name_fr") as string) ?? null,
    nameTr: (pick("name_tr") as string) ?? null,
    nameEn: (pick("name_en") as string) ?? null,
    nameAr: (pick("name_ar") as string) ?? null,
    nameRu: (pick("name_ru") as string) ?? null,
    nameUk: (pick("name_uk") as string) ?? null,
    specFr: (pick("spec_fr") as string) ?? null,
    specTr: (pick("spec_tr") as string) ?? null,
    specEn: (pick("spec_en") as string) ?? null,
    specAr: (pick("spec_ar") as string) ?? null,
    specRu: (pick("spec_ru") as string) ?? null,
    specUk: (pick("spec_uk") as string) ?? null,
    partNumber: (pick("part_number") as string) ?? null,
    stockCode: (pick("stock_code") as string) ?? null,
  };
}

type CacheEntry = { at: number; value: LocalizedProduct };

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60_000;
const CACHE_MAX = 5_000;

function cacheKey(product: ProductRow, locale: CatLocale): string {
  return [
    locale,
    product.code,
    product.nameTr,
    product.nameFr,
    product.nameEn,
    product.nameAr,
    product.nameRu,
    product.nameUk,
    product.specTr,
    product.specFr,
    product.specEn,
    product.specAr,
    product.specRu,
    product.specUk,
    product.platform,
    product.category,
    product.nsn,
    product.partNumber,
  ].join("|");
}

/** Valeur stockée pour la langue demandée, sinon chaîne vide. */
function stored(product: ProductRow, locale: CatLocale, field: "name" | "spec"): string {
  const columns: Record<CatLocale, keyof ProductRow> =
    field === "name"
      ? { tr: "nameTr", fr: "nameFr", en: "nameEn", ar: "nameAr", ru: "nameRu", uk: "nameUk" }
      : { tr: "specTr", fr: "specFr", en: "specEn", ar: "specAr", ru: "specRu", uk: "specUk" };
  const value = product[columns[locale]];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Une valeur stockée n'est utilisée que si elle est réellement dans la langue
 * demandée : les fiches dont le nom français recopie le libellé anglais
 * (« CABLE ASSEM ») passent par la terminologie.
 */
function isForeignForStoredValue(value: string, locale: CatLocale): boolean {
  if (!value) return true;
  // Le turc est la langue de référence : une valeur turque dans une colonne
  // française est le signe d'un catalogue non traduit.
  const turkishOnly = /[çğıöşüÇĞİÖŞÜ]/;
  if (locale !== "tr" && turkishOnly.test(value)) return true;
  // Les libellés d'approvisionnement anglais abrégés (« CABLE ASSEM »,
  // « NUT,PLAIN,H ») ont été recopiés dans toutes les colonnes : ce n'est pas
  // une traduction, la fiche doit passer par la terminologie.
  if (locale !== "en" && /^[A-Z0-9][A-Z0-9 ,.\/-]{2,}$/.test(value)) return true;
  return false;
}

export async function localizeProduct(input: ProductRow, locale: CatLocale): Promise<LocalizedProduct> {
  // Les lignes brutes de `db.execute` portent les colonnes en snake_case : on
  // les ramène aux noms du schéma pour que le même code serve partout.
  const product = toCamelRow(input);
  const key = cacheKey(product, locale);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;

  const lexicon = await loadCatalogueLexicon();

  // Nom : la colonne de la langue si elle est réellement traduite, sinon le
  // libellé source passé dans la terminologie.
  const storedName = stored(product, locale, "name");
  let name: string;
  let nameCoverage: TranslateResult["coverage"];

  if (locale === "tr") {
    name = storedName || (product.nameTr ?? "") || product.code;
    nameCoverage = "full";
  } else if (storedName && !isForeignForStoredValue(storedName, locale)) {
    name = storedName;
    nameCoverage = "full";
  } else {
    // Le libellé de référence est le turc du catalogue, à défaut l'anglais.
    const source = (product.nameTr || "").trim() || (product.nameEn || "").trim() || product.code;
    const translated = translateTerm(source, locale, lexicon.terms);
    if (translated.coverage !== "none") {
      name = translated.text;
      nameCoverage = translated.coverage;
    } else if (storedName) {
      name = storedName;
      nameCoverage = "none";
    } else {
      name = source;
      nameCoverage = "none";
    }
  }

  const spec = stored(product, locale, "spec") || stored(product, "tr", "spec") || stored(product, "en", "spec");
  const platform = platformLabel(product.platform ?? "", locale, lexicon.platforms);
  const family = familyLabel(product.category ?? "", locale, lexicon.types);

  const reference = product.nsn
    ? `NSN ${product.nsn}`
    : product.partNumber
      ? `P/N ${product.partNumber}`
      : (product.stockCode ?? "") || product.code;

  const description = spec
    ? [name, spec, platform, reference, footer(locale)].filter(Boolean).join(" · ")
    : buildDescription({ name, family, platform, reference }, locale);

  const value: LocalizedProduct = { name, nameCoverage, spec, platform, family, description };
  if (cache.size > CACHE_MAX) cache.clear();
  cache.set(key, { at: Date.now(), value });
  return value;
}

function footer(locale: CatLocale): string {
  switch (locale) {
    case "tr":
      return "Semel Savunma — Konya. Teknik özellikler ve uygunluk talebe göre teyit edilir.";
    case "en":
      return "Semel Savunma — Konya. Technical characteristics and compatibility confirmed on request.";
    case "ar":
      return "سيميل سافونما — قونية. تُؤكَّد المواصفات الفنية والتوافق عند الطلب.";
    case "ru":
      return "Semel Savunma — Конья. Технические характеристики и совместимость подтверждаются по запросу.";
    case "uk":
      return "Semel Savunma — Конья. Технічні характеристики й сумісність підтверджуються на запит.";
    default:
      return "Semel Savunma — Konya. Caractéristiques techniques et compatibilité confirmées sur demande.";
  }
}
