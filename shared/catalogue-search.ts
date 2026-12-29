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

/**
 * Termes candidats pour une recherche de NSN.
 *
 * Un NSN s'écrit avec des tirets en base (`5945-00-768-7083`) mais se tape
 * aussi sans séparateurs, avec des espaces, ou partiellement (`5945 00 768`).
 * On ajoute donc la forme « chiffres seuls » dès que le terme contient un
 * groupement de chiffres. Sans cela, un NSN collé ne trouve rien.
 */
export function searchTerms(term: string): string[] {
  const cleaned = term.trim();
  if (!cleaned) return [];
  const terms = [cleaned];
  if (/\d/.test(cleaned)) {
    const digits = cleaned.replace(/[^0-9]/g, "");
    if (digits.length >= 4 && digits !== cleaned) terms.push(digits);
  }
  return terms;
}

/** Motif « commence par » pour chacun des termes candidats. */
export function prefixPatterns(term: string): string[] {
  return searchTerms(term).map(prefixPattern);
}
