export const FAMILY_VISUALS = [
  "mecanique",
  "hydraulique",
  "electromecanique",
  "electronique",
  "structure",
  "moteur",
  "logiciel",
  "transmission",
] as const;
export const FAMILY_PREFIX = "/images/products/categorie-";

export function familyVisualKey(category: string | null | undefined): string | null {
  return category && (FAMILY_VISUALS as readonly string[]).includes(category)
    ? FAMILY_PREFIX + category + ".jpg"
    : null;
}

export function isFamilyVisual(key: string | null | undefined): boolean {
  const value = key?.trim() ?? "";
  return (FAMILY_VISUALS as readonly string[]).some((family) => value === FAMILY_PREFIX + family + ".jpg");
}
