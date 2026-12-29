/** Suggest a change only when this locale starts with the entire recorded NSN. */
export function stripNsn(name: string, nsn: string | null): string | null {
  const stored = nsn?.trim() ?? "";
  if (!/^(?:\d{4}-\d{2}-\d{3}-\d{4}|\d{13})$/.test(stored)) return null;
  const match = name.match(/^\s*(?:NSN\s*:?\s*)?(\d{4}-\d{2}-\d{3}-\d{4}|\d{4}\s+\d{2}\s+\d{3}\s+\d{4}|\d{13})\s+(?:[–—-]\s+)?(.+)$/iu);
  if (!match || match[1].replace(/\D/g, "") !== stored.replaceAll("-", "")) return null;
  const proposed = match[2].trim();
  // Retain terse model codes, bare part numbers and names with no designation.
  if (/^(?:P\/N|NSN)\b/i.test(proposed) || !/(?:^|[^\p{L}\p{N}])\p{L}{3,}(?=$|[^\p{L}\p{N}])/u.test(proposed)) return null;
  return proposed;
}
