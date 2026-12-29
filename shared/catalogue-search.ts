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
