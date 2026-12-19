/**
 * Types partagés des articles du blog écrits dans le dépôt.
 *
 * Un article est rédigé ici, relu et versionné avec le code, puis écrit dans la
 * même table que les articles saisis à la main (`blog_posts`) : il reste donc
 * modifiable depuis Admin → Blog.
 *
 * Règle de rédaction : aucun chiffre, aucun délai et aucune norme inventés.
 */

export const SEED_LANGS = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
export type SeedLang = (typeof SEED_LANGS)[number];

/** Un article dans une langue. */
export type SeedTranslation = { title: string; excerpt: string; body: string };

/** Article tel qu'il est écrit dans le dépôt, avant d'entrer en base. */
export type SeedArticle = {
  slug: string;
  category: string;
  cover: string;
  tags: string;
  readingMinutes: number;
} & Record<SeedLang, SeedTranslation>;

/** Contenu d'un article écrit à part (article de lancement). */
export type SeedTranslations = Record<SeedLang, SeedTranslation>;
