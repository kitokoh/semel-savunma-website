/** Statut de complétude des traductions et de publication d'une fiche produit. */

export type ProductTranslationFields = {
  nameTr?: string | null;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
  specTr?: string | null;
  specFr?: string | null;
  specEn?: string | null;
  specAr?: string | null;
  specRu?: string | null;
  specUk?: string | null;
};

export type LocaleCode = "tr" | "fr" | "en" | "ar" | "ru" | "uk";

export type PublishableInput = ProductTranslationFields & {
  code?: string | null;
  nsn?: string | null;
  imageKey?: string | null;
};

const LOCALES: LocaleCode[] = ["tr", "fr", "en", "ar", "ru", "uk"];

function valueOf(fields: ProductTranslationFields, locale: LocaleCode, kind: "name" | "spec"): string {
  const key = `${kind}${locale.charAt(0).toUpperCase()}${locale.slice(1)}` as keyof ProductTranslationFields;
  const value = fields[key];
  return typeof value === "string" ? value.trim() : "";
}

/** Renvoie, pour chaque langue, les champs manquants (nom, description). */
export function missingTranslations(fields: ProductTranslationFields): { locale: LocaleCode; fields: string[] }[] {
  const result: { locale: LocaleCode; fields: string[] }[] = [];
  for (const locale of LOCALES) {
    const missing: string[] = [];
    if (!valueOf(fields, locale, "name")) missing.push("name");
    if (!valueOf(fields, locale, "spec")) missing.push("spec");
    if (missing.length) result.push({ locale, fields: missing });
  }
  return result;
}

/** Vrai si toutes les langues ont au moins le nom. */
export function hasAllNames(fields: ProductTranslationFields): boolean {
  return LOCALES.every((locale) => Boolean(valueOf(fields, locale, "name")));
}

/** A missing photo is tracked separately by the image audit. The minimum
 * for activation is one reference and one usable name/description pair. */
export function canActivateProduct(input: PublishableInput): boolean {
  return Boolean(input.code?.trim() || input.nsn?.trim()) &&
    LOCALES.some(locale => Boolean(valueOf(input, locale, "name") && valueOf(input, locale, "spec")));
}

/** Completeness for the admin badge, independent of the active flag. */
export function catalogueCompleteness(input: PublishableInput): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!input.code?.trim()) missing.push("code");
  if (!input.nsn?.trim()) missing.push("nsn");
  if (!input.imageKey?.trim()) missing.push("image");
  for (const { locale, fields } of missingTranslations(input)) {
    for (const field of fields) missing.push(`${field}:${locale}`);
  }
  return { ok: missing.length === 0, missing };
}
