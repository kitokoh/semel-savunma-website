import type { Locale } from "@/i18n/dictionary";

/** Libellés locaux iOS (6 langues), sans modifier le dictionnaire global. */
export type MobileIosCopy = {
  appStore: string;
  testFlight: string;
  unavailable: string;
};

export const MOBILE_IOS_COPY: Record<Locale, MobileIosCopy> = {
  fr: {
    appStore: "Télécharger sur l’App Store",
    testFlight: "Rejoindre TestFlight",
    unavailable: "Version iOS indisponible : aucun lien approuvé.",
  },
  tr: {
    appStore: "App Store’dan indir",
    testFlight: "TestFlight’a katıl",
    unavailable: "iOS sürümü kullanılamıyor: onaylı bağlantı yok.",
  },
  en: {
    appStore: "Download on the App Store",
    testFlight: "Join TestFlight",
    unavailable: "iOS version unavailable: no approved link.",
  },
  ar: {
    appStore: "التنزيل من App Store",
    testFlight: "انضم إلى TestFlight",
    unavailable: "إصدار iOS غير متاح: لا يوجد رابط معتمد.",
  },
  ru: {
    appStore: "Скачать в App Store",
    testFlight: "Присоединиться к TestFlight",
    unavailable: "Версия для iOS недоступна: нет утверждённой ссылки.",
  },
  uk: {
    appStore: "Завантажити в App Store",
    testFlight: "Приєднатися до TestFlight",
    unavailable: "Версія для iOS недоступна: немає затвердженого посилання.",
  },
};

export function mobileIosCopy(locale: Locale): MobileIosCopy {
  return MOBILE_IOS_COPY[locale] ?? MOBILE_IOS_COPY.fr;
}
