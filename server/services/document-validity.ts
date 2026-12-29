/** Turkish commercial documents stay valid through their printed expiry date. */
export function turkeyToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(now);
}

export function isPastDocumentValidity(validUntil: string | null | undefined, today = turkeyToday()): boolean {
  return Boolean(validUntil && validUntil < today);
}
