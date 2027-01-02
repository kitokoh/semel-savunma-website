import type { Locale } from "@/i18n/dictionary";

/** Libellés locaux du catalogue admin (6 langues), sans modifier le dictionnaire global. */
export type CatalogueAdminCopy = {
  more: string;
  info: string;
  hidePriceForm: string;
};

export const CATALOGUE_ADMIN_COPY: Record<Locale, CatalogueAdminCopy> = {
  fr: { more: "Plus d’options", info: "Informations", hidePriceForm: "Masquer le formulaire" },
  tr: { more: "Diğer seçenekler", info: "Bilgiler", hidePriceForm: "Formu gizle" },
  en: { more: "More options", info: "Information", hidePriceForm: "Hide form" },
  ar: { more: "خيارات إضافية", info: "معلومات", hidePriceForm: "إخفاء النموذج" },
  ru: { more: "Дополнительные параметры", info: "Сведения", hidePriceForm: "Скрыть форму" },
  uk: { more: "Додаткові параметри", info: "Відомості", hidePriceForm: "Приховати форму" },
};

export function catalogueAdminCopy(locale: Locale): CatalogueAdminCopy {
  return CATALOGUE_ADMIN_COPY[locale] ?? CATALOGUE_ADMIN_COPY.fr;
}
