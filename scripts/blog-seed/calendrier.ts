/**
 * Calendrier de publication des douze articles écrits dans le dépôt.
 *
 * ── Pourquoi ce fichier existe ─────────────────────────────────────────────
 *
 * Les cinq scripts `seed-blog-*.ts` posaient `publishedAt: new Date()` : un
 * article prenait la date du jour où le script tournait, pas sa date
 * éditoriale. C'est ce qui a produit l'écart constaté le 17/12/2026 — les douze
 * articles existaient dans la base de développement, jamais en production, et
 * un nouveau passage les aurait tous datés « maintenant », devant les articles
 * réellement plus anciens.
 *
 * Ce fichier sépare les deux choses : le **contenu** (dans `scripts/blog-seed/`)
 * et la **date de mise en ligne** (ici). Les dates sont donc lisibles, relues et
 * versionnées, et le seed peut être relancé autant de fois qu'on veut sans rien
 * déplacer.
 *
 * ── Règle de date ─────────────────────────────────────────────────────────
 *
 * Une seule date est « réelle » : celle des trois articles de la migration
 * `0052_blog.sql`, qui sont effectivement en ligne depuis décembre. Les douze
 * autres n'ont jamais été publiés : leur date est un **choix éditorial**, pas
 * une mesure. Elles sont proposées ici échelonnées, en ordre croissant, sans
 * jamais passer devant un article déjà en ligne.
 *
 * À valider ou à corriger avant toute publication : voir
 * `docs/publication-blog-calendrier.md`.
 */

import type { SeedLang } from "./types";

/** Date ISO (UTC) d'un article, par slug. */
export type BlogCalendar = Record<string, Record<SeedLang, string>>;

/**
 * Dates proposées. Format `AAAA-MM-JJ` : l'heure est fixée à 09:00 UTC
 * (12:00 à Istanbul) pour que la journée affichée soit la même partout.
 *
 * Les trois articles de `0052_blog.sql` gardent la date que la migration leur a
 * donnée : on ne les touche pas.
 */
export const PROPOSED_CALENDAR: Record<string, string> = {
  // ── À publier — dates proposées, à valider ─────────────────────────────
  "blog-lansmani-neden-yaziyoruz": "2026-12-18",
  "nsn-nasil-okunur": "2026-12-19",
  "teklif-istegi-nasil-hazirlanir": "2026-12-20",
  "yanlis-referansin-maliyeti": "2026-12-23",
  "olcu-raporu-nasil-okunur": "2026-12-27",
  "malzeme-sertifikasi-ve-izlenebilirlik": "2026-12-30",
  "tedarik-zincirinde-izlenebilirlik": "2027-01-03",
  "muadil-parca-ne-zaman-uygun": "2027-01-07",
  "ithalatta-gumruk-ve-belge-kontrolu": "2027-01-10",
  "yedek-parca-uygunluk-belgesi": "2027-01-14",
  "tersine-muhendislik-ne-zaman-gerekli": "2027-01-17",
  "prototipten-seriya-uretime": "2027-01-21",
  "kritik-parca-stogu-nasil-kurulur": "2027-01-24",
};

/** Heure de publication, en UTC, pour une date du calendrier. */
const PUBLISH_HOUR_UTC = 9;

/**
 * Date de publication effective d'un article.
 *
 * @param slug    slug de l'article
 * @param day     date du calendrier (`AAAA-MM-JJ`), ou `null`
 * @param today   date du jour, injectable pour les tests
 * @returns la date à écrire en base, ou `null` si elle est dans le futur
 *          (l'article reste alors en brouillon : on ne publie pas d'avance)
 */
export function publicationDate(
  slug: string,
  day: string | null | undefined,
  today: Date = new Date(),
): Date | null {
  if (!day) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!match) {
    throw new Error(`Date invalide pour « ${slug} » : « ${day} » (attendu AAAA-MM-JJ)`);
  }
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), PUBLISH_HOUR_UTC, 0, 0));
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Date invalide pour « ${slug} » : « ${day} »`);
  }
  // Un article daté dans le futur n'est pas publié : il attend son jour.
  return date.getTime() > today.getTime() ? null : date;
}

/** Vrai si le calendrier couvre tous les slugs donnés, ni plus ni moins. */
export function calendarCovers(slugs: string[], calendar: Record<string, string> = PROPOSED_CALENDAR): string[] {
  const missing = slugs.filter((s) => !calendar[s]);
  const extra = Object.keys(calendar).filter((s) => !slugs.includes(s));
  return [...missing.map((s) => `manquant : ${s}`), ...extra.map((s) => `en trop : ${s}`)];
}
