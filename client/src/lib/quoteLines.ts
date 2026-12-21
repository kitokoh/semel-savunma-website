// Lecture des lignes d'une sélection dans le message d'une demande de devis.
//
// Une demande partie du catalogue (sans compte) n'a pas de colonne par ligne :
// `quotes.submit` ajoute la sélection au message, une ligne par référence,
// sous la forme « CODE x N » (voir `server/routers.ts`). L'administration les
// relit ici pour afficher la liste et ouvrir la fiche de chaque pièce, au lieu
// de laisser la sélection noyée dans le texte libre.

export type QuoteLine = { productCode: string; quantity: number };

/** Ligne « CODE x N » telle qu'écrite dans le message. */
const LINE = /^([A-Za-z0-9][A-Za-z0-9._\-/]{0,79})\s+x\s+(\d{1,4})$/;

/**
 * Lignes de la sélection, dans l'ordre du message. Vide quand la demande ne
 * vient pas d'une sélection (formulaire de contact, une seule référence déjà
 * rangée dans ses colonnes).
 */
export function quoteLines(message: string): QuoteLine[] {
  const out: QuoteLine[] = [];
  for (const raw of message.split(/\r?\n/)) {
    const m = LINE.exec(raw.trim());
    if (!m) continue;
    const quantity = Number(m[2]);
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    out.push({ productCode: m[1], quantity });
  }
  return out;
}

/** Texte de la demande sans le bloc de sélection ajouté à l'envoi. */
export function quoteMessageBody(message: string): string {
  const kept: string[] = [];
  for (const raw of message.split(/\r?\n/)) {
    if (LINE.test(raw.trim())) continue;
    kept.push(raw);
  }
  return kept.join("\n").trim();
}
