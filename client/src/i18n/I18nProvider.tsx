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

const STORAGE_KEY = "mes.locale";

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
  /**
   * Réglages saisis dans Admin → Réglages (`site_settings`). Le code les lit
   * avec un repli : une valeur absente laisse la constante compilée en place,
   * donc un réglage vide ne casse jamais une page.
   */
  settings: Record<string, string>;
};

const I18nContext = createContext<I18nValue | null>(null);

/** Langue portée par le préfixe d'URL (`/en/urunler` → `en`), sinon null. */
function localeFromPath(): Locale | null {
  if (typeof window === "undefined") return null;
  const seg = window.location.pathname.split("/")[1] ?? "";
  return (LOCALES as readonly string[]).includes(seg) ? (seg as Locale) : null;
}

/** Langue du navigateur, restreinte aux langues publiées. */
function browserLocale(): Locale | null {
  if (typeof navigator === "undefined") return null;
  // `navigator.languages` donne l'ordre de préférence complet : un visiteur
  // dont le navigateur est en russe avec l'anglais en second obtient le russe.
  const list = [navigator.language, ...(navigator.languages ?? [])];
  for (const raw of list) {
    const short = raw?.slice(0, 2).toLowerCase();
    if (short && (LOCALES as readonly string[]).includes(short)) return short as Locale;
  }
  return null;
}

/**
 * Langue de départ du visiteur.
 *
 * Règle : un visiteur n'entre JAMAIS dans une langue qui n'est pas la sienne.
 * - Une URL préfixée (`/fr/...`) fait foi : c'est elle qui porte le canonical.
 * - Sinon, la langue du navigateur : un francophone qui tape l'adresse du site
 *   sans préfixe voit le français, un russophone voit le russe.
 * - Le choix mémorisé ne sert que si le navigateur n'impose rien : il ne doit
 *   pas ramener en turc un visiteur dont la langue n'est pas proposée.
 * - Repli : le turc, langue d'origine du site (et sa version la plus complète).
 */
function detectInitial(): Locale {
  if (typeof window === "undefined") return "tr";
  const fromPath = localeFromPath();
  if (fromPath) return fromPath;

  const nav = browserLocale();
  if (nav) return nav;

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored && (LOCALES as readonly string[]).includes(stored)) return stored as Locale;
  return "tr";
}

/** Remplace le préfixe de langue de l'URL courante par `l`. */
function pathWithLocale(l: Locale): string {
  const parts = window.location.pathname.split("/").filter(Boolean);
  if ((LOCALES as readonly string[]).includes(parts[0] ?? "")) parts.shift();
  return `/${l}${parts.length ? "/" + parts.join("/") : ""}${window.location.search}${window.location.hash}`;
}

export function I18nProvider({
  children,
  content = {},
  settings = {},
}: {
  children: ReactNode;
  content?: ContentMap;
  settings?: Record<string, string>;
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

  // Si l'URL n'a pas de préfixe (lien ancien, arrivée sur `/`), on la réécrit
  // vers la langue courante sans recharger : l'URL reste canonique.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localeFromPath()) {
      window.history.replaceState(null, "", pathWithLocale(locale));
    }
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* private mode — the choice just won't persist */
    }
    // Navigation réelle vers l'URL de la langue : le canonical et le hreflang
    // restent cohérents avec ce que l'utilisateur voit.
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", pathWithLocale(l));
      window.dispatchEvent(new PopStateEvent("popstate"));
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
      settings,
    };
  }, [locale, setLocale, content, settings]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within <I18nProvider>");
  return ctx;
}

/**
 * Étiquette de langue pour `toLocaleDateString` / `toLocaleString` : une date
 * s'affiche dans la langue du visiteur, pas dans celle du navigateur (un
 * visiteur arabophone voyait ses dates en anglais).
 */
export function localeTagOf(locale: Locale): string {
  return locale === "uk" ? "uk-UA" : locale === "tr" ? "tr-TR" : locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : locale === "en" ? "en-GB" : "fr-FR";
}

/**
 * Réglages de société éditables depuis Admin → Réglages.
 *
 * `useCompany()` renvoie les valeurs saisies en base et, pour chaque champ non
 * renseigné, la constante de `content/legal.ts` : les pages ne peuvent pas
 * afficher un blanc parce qu'un réglage a été vidé. Les clés suivent celles de
 * `site_settings` (`company.legal`, `contact.tax_number`, …).
 */
export function useCompany() {
  const { settings } = useI18n();
  const read = (key: string, fallback: string) => {
    const v = settings[key];
    return typeof v === "string" && v.trim() ? v.trim() : fallback;
  };
  return { read, settings };
}

/** Picks the right column of a multilingual record (product names, specs…). */
export function pickLocalized<T extends Record<string, unknown>>(
  row: T,
  base: string,
  locale: Locale,
): string {
  const suffix = locale === "uk" ? "Uk" : locale === "fr" ? "Fr" : locale === "ar" ? "Ar" : locale === "en" ? "En" : locale === "ru" ? "Ru" : "Tr";
  const value = row[`${base}${suffix}`];
  if (typeof value === "string" && value.trim()) return value;
  // Repli : anglais, turc (langue de référence du catalogue), puis arabe.
  // L'arabe en dernier évite qu'une fiche sans traduction affiche un blanc.
  // Le russe est essayé avant l'arabe : une fiche traduite seulement en russe
  // affichait de l'arabe à un visiteur russophone.
  for (const key of [`${base}En`, `${base}Tr`, `${base}Ru`, `${base}Ar`]) {
    const v = row[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  return "";
}
