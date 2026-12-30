/**
 * Échappement des motifs LIKE/ILIKE pour la recherche catalogue.
 *
 * PostgreSQL utilise `\` comme caractère d'échappement par défaut dans LIKE :
 * sans échappement, un terme contenant `%` ou `_` devient un joker et un
 * simple `%` retourne tout le catalogue. Les NSN, P/N et références fournisseur
 * pouvant contenir `_`, la recherche doit toujours être littérale.
 */
export function escapeLikeTerm(term: string): string {
  return term.trim().replace(/[\\%_]/g, "\\$&");
}

/** Motif ILIKE « contient le terme », avec jokers échappés. */
export function containsPattern(term: string): string {
  return `%${escapeLikeTerm(term)}%`;
}

/** Motif ILIKE « commence par le terme », avec jokers échappés. */
export function prefixPattern(term: string): string {
  return `${escapeLikeTerm(term)}%`;
}

/** Ne pas détacher les chiffres d'un P/N alphanumérique ni d'un motif littéral. */
export function searchTerms(term: string): string[] {
  const cleaned = term.trim();
  if (!cleaned) return [];
  if (!/^[0-9][0-9\s-]*$/.test(cleaned)) return [cleaned];
  const digits = cleaned.replace(/[-\s]/g, "");
  if (digits.length < 4 || digits.length > 13) return [cleaned];
  const grouped = [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 9), digits.slice(9)]
    .filter(Boolean).join("-");
  return [...new Set([cleaned, digits, grouped, grouped.replaceAll("-", " ")])];
}
