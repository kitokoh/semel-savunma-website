import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DICTIONARIES, LOCALES, LOCALE_META, type Locale, type TranslationKey } from "./dictionary";

const STORAGE_KEY = "semel.locale";

/** Contenu éditorial chargé depuis la base : `locale` → `clé` → valeur. */
export type ContentMap = Partial<Record<Locale, Record<string, string>>>;

type I18nValue = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  /** Traduit une clé : base d'abord, dictionnaire compilé en repli. */
  t: (key: TranslationKey | string) => string;
  /** Vrai si la clé a une valeur enregistrée en base pour la langue courante. */
  hasOverride: (key: string) => boolean;
  dir: "ltr" | "rtl";
  isRtl: boolean;
  /** Contenu éditorial brut (utile aux écrans d'administration). */
  content: ContentMap;
};

const I18nContext = createContext<I18nValue | null>(null);

function detectInitial(): Locale {
  if (typeof window === "undefined") return "fr";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored && (LOCALES as readonly string[]).includes(stored)) return stored as Locale;
  const nav = window.navigator.language?.slice(0, 2).toLowerCase();
  if (nav && (LOCALES as readonly string[]).includes(nav)) return nav as Locale;
  return "fr";
}

export function I18nProvider({
  children,
  content = {},
}: {
  children: ReactNode;
  content?: ContentMap;
}) {
  const [locale, setLocaleState] = useState<Locale>(detectInitial);

  // Keep <html lang/dir> in sync: this is what makes the Arabic layout mirror
  // and what screen readers and the browser's font fallback key off.
  useEffect(() => {
    const meta = LOCALE_META[locale];
    document.documentElement.lang = meta.htmlLang;
    document.documentElement.dir = meta.dir;
    document.documentElement.dataset.locale = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* private mode — the choice just won't persist */
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const dict = DICTIONARIES[locale] as Record<string, string>;
    const overrides = content[locale] ?? {};
    const frOverrides = content.fr ?? {};
    const frDict = DICTIONARIES.fr as Record<string, string>;

    const t = (key: TranslationKey | string): string => {
      const own = overrides[key];
      if (typeof own === "string" && own.trim() !== "") return own;
      const fallbackOverride = frOverrides[key];
      if (typeof fallbackOverride === "string" && fallbackOverride.trim() !== "") return fallbackOverride;
      return dict[key] ?? frDict[key] ?? String(key);
    };

    return {
      locale,
      setLocale,
      t,
      hasOverride: (key: string) => {
        const v = overrides[key];
        return typeof v === "string" && v.trim() !== "";
      },
      dir: LOCALE_META[locale].dir,
      isRtl: LOCALE_META[locale].dir === "rtl",
      content,
    };
  }, [locale, setLocale, content]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within <I18nProvider>");
  return ctx;
}

/** Picks the right column of a multilingual record (product names, specs…). */
export function pickLocalized<T extends Record<string, unknown>>(
  row: T,
  base: string,
  locale: Locale,
): string {
  const suffix =
    locale === "fr"
      ? "Fr"
      : locale === "en"
        ? "En"
        : locale === "ar"
          ? "Ar"
          : locale === "tr"
            ? "Tr"
            : locale === "ru"
              ? "Ru"
              : "Uk";
  const value = row[`${base}${suffix}`];
  if (typeof value === "string" && value.trim()) return value;
  const fallback = row[`${base}Fr`];
  return typeof fallback === "string" ? fallback : "";
}
