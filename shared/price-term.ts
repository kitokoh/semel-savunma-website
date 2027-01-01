/**
 * Terme de recherche pour le sélecteur de référence de l'éditeur de tarif.
 *
 * Un NSN se tape indifféremment avec des tirets, des espaces ou d'un seul
 * tenant : `2530-01-412-7788`, `2530 01 412 7788`, `2530014127788`. La
 * recherche des tarifs compare le terme aux colonnes de la fiche
 * (`code`, `stockCode`, `nsn`, `partNumber`) ; sans normalisation, la forme
 * compacte ne trouve pas un NSN stocké avec tirets. On envoie donc la forme
 * groupée, qui est celle du catalogue, et qui reste aussi la forme tapée.
 */
export function priceSearchTerm(raw: string): string {
  const cleaned = raw.trim();
  if (!/^\d{13}$/.test(cleaned)) return cleaned;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}-${cleaned.slice(6, 9)}-${cleaned.slice(9)}`;
}

/** Compare the raw input with the debounce snapshot before formatting the NSN. */
export function priceSearchState(raw: string, debounced: string) {
  return { queryTerm: priceSearchTerm(debounced), settled: raw.trim() === debounced };
}

/** Libellé accessible d'une référence proposée : le code, plus le NSN ou le P/N qui la distingue. */
export function priceReferenceLabel(row: {
  code: string;
  nsn?: string | null;
  partNumber?: string | null;
  name?: string | null;
}): string {
  return [row.code, row.nsn, row.partNumber, row.name].filter(Boolean).join(" · ");
}
