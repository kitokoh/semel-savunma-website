// Règles partagées du changement d'adresse e-mail (client et serveur).
// Un seul endroit décide de ce qu'est une adresse valide : l'écran de
// l'admin et le service serveur appliquent la même normalisation.

export const EMAIL_CHANGE_MAX_LENGTH = 254;

const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalise une adresse saisie : espaces retirés, minuscules.
 * Renvoie `null` si l'adresse n'est pas exploitable.
 */
export function normalizeEmailChangeAddress(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > EMAIL_CHANGE_MAX_LENGTH) return null;
  if (!SIMPLE_EMAIL.test(trimmed)) return null;
  if (trimmed.includes("..") || trimmed.startsWith(".") || trimmed.includes("@.")) return null;
  return trimmed;
}

/** Les deux saisies désignent-elles la même adresse ? */
export function sameEmailChangeAddress(a: string, b: string): boolean {
  const left = normalizeEmailChangeAddress(a);
  const right = normalizeEmailChangeAddress(b);
  return left !== null && right !== null && left === right;
}
