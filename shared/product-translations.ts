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
  imageStatus?: string | null;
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

/** Vérifie si une fiche peut être publiée (désignation, description, code/NSN, image). */
export function isPublishable(input: PublishableInput): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!input.code?.trim() && !input.nsn?.trim()) missing.push("code");
  if (!input.imageKey?.trim() && !input.imageStatus?.trim()) missing.push("image");
  const hasName = LOCALES.some((locale) => Boolean(valueOf(input, locale, "name")));
  const hasSpec = LOCALES.some((locale) => Boolean(valueOf(input, locale, "spec")));
  if (!hasName) missing.push("name");
  if (!hasSpec) missing.push("spec");
  return { ok: missing.length === 0, missing };
}