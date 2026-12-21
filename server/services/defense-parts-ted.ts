// Offline proof only: this module does not fetch, persist or dispatch anything.
// The caller may pass only independently verified registry IDs of legal entities.
//
// Miroir de `civilian-agriculture-ted.ts` pour le second pilote : pièces
// détachées de défense identifiées par leur NSN (Stock Number). Mêmes règles
// de sûreté : aucune donnée de contact, aucun lien arbitraire, aucune prose
// brute conservée, échec fermé sur preuve manquante ou ambiguë.
export type VerifiedDefenseBuyer = Readonly<{
  registryId: string;
  country: string;
}>;
const DEFAULT_BUYERS: readonly VerifiedDefenseBuyer[] = Object.freeze([]);
/**
 * CPV défense / pièces détachées : 35 (matériel de transport et pièces),
 * 44 (matériel de construction), 30 (machines et équipements). Le filtrage
 * final reste le NSN, jamais le seul code CPV.
 */
const CPV = ["35000000", "44000000", "30000000"] as const;
type DefenseCpv = (typeof CPV)[number];
const FIELDS = [
  "publication-number",
  "buyer-identifier",
  "buyer-country",
  "classification-cpv",
  "notice-type",
  "deadline-receipt-tender-date-lot",
  "notice-title",
] as const;
/** Libellés exacts acceptés pour un avis de pièces détachées de défense. */
const EXACT_DEFENSE_TITLES = new Set([
  "defense spare parts",
  "defence spare parts",
  "military spare parts",
  "spare parts for military equipment",
  "pièces détachées de défense",
  "pièces de rechange militaires",
  "pièces détachées militaires",
  "pièces de rechange pour matériel militaire",
]);
/**
 * NSN normalisé `NNNN-NN-NNN-NNNN` (ex. 2530-01-412-7788) ou sans tirets.
 * Le format est volontairement strict : un NSN mal formé est rejeté, pas corrigé.
 */
const NSN = /^(?:[0-9]{4}-[0-9]{2}-[0-9]{3}-[0-9]{4}|[0-9]{13})$/;
const MAX_NSN_PER_NOTICE = 12;
const RESPONSE_LIMIT = 20;
const SEARCH_URL = "https://api.ted.europa.eu/v3/notices/search";
const NOTICE_ORIGIN = "https://ted.europa.eu";

function verifiedPairs(buyers: readonly VerifiedDefenseBuyer[]): Map<string, string> | null {
  if (!Array.isArray(buyers) || buyers.length === 0 || buyers.length > 20) return null;
  const byId = new Map<string, string>();
  for (const buyer of buyers) {
    if (!buyer || typeof buyer.registryId !== "string" || !/^[0-9]{8,20}$/.test(buyer.registryId) ||
      !/[1-9]/.test(buyer.registryId) || typeof buyer.country !== "string" || !/^[A-Z]{3}$/.test(buyer.country)) return null;
    const previous = byId.get(buyer.registryId);
    if (previous && previous !== buyer.country) return null;
    byId.set(buyer.registryId, buyer.country);
  }
  return byId;
}

/** Normalise un NSN sans tirets vers la forme lisible `NNNN-NN-NNN-NNNN`. */
export function normalizeNsn(value: string): string | null {
  const digits = value.replace(/[^0-9]/g, "");
  if (digits.length !== 13 || !NSN.test(value.trim())) return null;
  return digits.slice(0, 4) + "-" + digits.slice(4, 6) + "-" + digits.slice(6, 9) + "-" + digits.slice(9);
}

function strings(value: unknown): string[] | null {
  const values = typeof value === "string" ? [value] : value;
  if (!Array.isArray(values) || values.length === 0 || values.length > 30 ||
      !values.every((entry) => typeof entry === "string" && entry.length < 200)) return null;
  return [...new Set(values as string[])];
}

function one(value: unknown): string | null {
  const values = strings(value);
  return values?.length === 1 ? values[0] : null;
}

function validDate(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const iso = new Date(value + "T00:00:00Z");
  return Number.isFinite(iso.valueOf()) && iso.toISOString().slice(0, 10) === value;
}

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

/**
 * Un titre est accepté s'il est exactement l'un des libellés de pièces
 * détachées de défense, ou s'il porte un NSN explicitement lisible.
 */
function exactDefenseTitle(value: unknown): boolean {
  const localized = object(value);
  const groups = localized ? Object.entries(localized) : [["", value] as const];
  if (!groups.length || groups.length > 8) return false;
  return groups.every(([locale, group]) => {
    if (locale && !/^(?:en|eng|fr|fra)$/.test(locale)) return false;
    return strings(group)?.every((title) => {
      const normalized = title.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
      if (EXACT_DEFENSE_TITLES.has(normalized)) return true;
      return [...normalized.matchAll(/[0-9]{4}-[0-9]{2}-[0-9]{3}-[0-9]{4}/g)].length > 0;
    }) === true;
  });
}

function allowedCode(value: string): value is DefenseCpv {
  return (CPV as readonly string[]).includes(value);
}

/** Extrait les NSN exacts d'un champ dédié, s'il existe, sans jamais deviner. */
function noticeNsns(row: Record<string, unknown>): string[] {
  const raw = strings(row["nsn"]) ?? strings(row["nsn-code"]);
  if (!raw) return [];
  const out: string[] = [];
  for (const value of raw) {
    const normalized = normalizeNsn(value);
    if (!normalized) return [];
    if (!out.includes(normalized)) out.push(normalized);
    if (out.length > MAX_NSN_PER_NOTICE) return [];
  }
  return out;
}

/** Fail closed on missing/ambiguous evidence. Never map contact data, links or raw prose. */
export function reduceDefensePartsTedResponse(
  payload: unknown,
  today: string,
  approvedBuyers: readonly VerifiedDefenseBuyer[] = DEFAULT_BUYERS,
): DefensePartsCandidate[] {
  const allowed = verifiedPairs(approvedBuyers);
  const notices = object(payload)?.notices;
  if (!allowed || !validDate(today) || !Array.isArray(notices) || notices.length > RESPONSE_LIMIT) return [];
  const candidates = new Map<string, DefensePartsCandidate>();
  const seen = new Set<string>();
  for (const raw of notices) {
    const row = object(raw);
    if (!row) continue;
    const publicationNumber = one(row["publication-number"]);
    if (!publicationNumber || !/^(?!0+-)[0-9]{1,8}-20[0-9]{2}$/.test(publicationNumber)) continue;
    if (seen.has(publicationNumber)) {
      candidates.delete(publicationNumber);
      continue;
    }
    seen.add(publicationNumber);
    const registryId = one(row["buyer-identifier"]);
    const country = one(row["buyer-country"]);
    const cpv = strings(row["classification-cpv"]);
    const deadline = one(row["deadline-receipt-tender-date-lot"]);
    if (!registryId || !country || allowed.get(registryId) !== country || !cpv?.every(allowedCode) ||
        one(row["notice-type"]) !== "cn-standard" || !deadline || !validDate(deadline) || deadline <= today ||
        !exactDefenseTitle(row["notice-title"])) continue;
    candidates.set(publicationNumber, {
      source: "TED",
      publicationNumber,
      officialNoticeUrl: NOTICE_ORIGIN + "/fr/notice/" + publicationNumber + "/html",
      buyerRegistryId: registryId,
      buyerCountry: country,
      cpv,
      nsn: noticeNsns(row),
      deadline,
      state: "requires-defense-review",
    });
  }
  return [...candidates.values()];
}

/** Builds data only, not an HTTP client. No query or organization input from a browser. */
export function buildDefensePartsTedRequest(
  approvedBuyers: readonly VerifiedDefenseBuyer[] = DEFAULT_BUYERS,
) {
  const allowed = verifiedPairs(approvedBuyers);
  if (!allowed) return null;
  const buyer = [...allowed.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([id, country]) => "(buyer-identifier = " + id + " AND buyer-country = " + country + ")")
    .join(" OR ");
  return {
    url: SEARCH_URL,
    method: "POST" as const,
    body: {
      query: "notice-type = cn-standard AND classification-cpv IN (" + CPV.join(" ") + ") AND (" + buyer + ")"
        + ' AND (notice-title ~ "defense spare parts" OR notice-title ~ "military spare parts"'
        + ' OR notice-title ~ "pièces détachées militaires" OR notice-title ~ "pièces de rechange militaires")',
      fields: [...FIELDS],
      scope: "ACTIVE" as const,
      page: 1,
      limit: RESPONSE_LIMIT,
    },
  };
}

export type DefensePartsCandidate = Readonly<{
  source: "TED";
  publicationNumber: string;
  officialNoticeUrl: string;
  buyerRegistryId: string;
  buyerCountry: string;
  cpv: readonly DefenseCpv[];
  /** NSN exacts déclarés par l'avis ; vide = à qualifier à la main. */
  nsn: readonly string[];
  deadline: string;
  state: "requires-defense-review";
}>;
