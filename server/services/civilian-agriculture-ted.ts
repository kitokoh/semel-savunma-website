// Offline proof only: this module does not fetch, persist or dispatch anything.
// The caller may pass only independently verified registry IDs of legal entities.
export type VerifiedAgricultureBuyer = Readonly<{
  registryId: string;
  country: string;
}>;
const DEFAULT_BUYERS: readonly VerifiedAgricultureBuyer[] = Object.freeze([]);
const CPV = ["16810000", "16000000"] as const;
type AgriculturalCpv = (typeof CPV)[number];
const FIELDS = [
  "publication-number",
  "buyer-identifier",
  "buyer-country",
  "classification-cpv",
  "notice-type",
  "deadline-receipt-tender-date-lot",
  "notice-title",
] as const;
const EXACT_CIVIL_TITLES = new Set([
  "agricultural machinery",
  "agricultural machinery spare parts",
  "spare parts for agricultural machinery",
  "farm tractor spare parts",
  "machines agricoles",
  "pièces détachées pour machines agricoles",
  "pièces de rechange pour machines agricoles",
  "pièces de rechange pour tracteurs agricoles",
]);
const RESPONSE_LIMIT = 20;
const SEARCH_URL = "https://api.ted.europa.eu/v3/notices/search";
const NOTICE_ORIGIN = "https://ted.europa.eu";

function verifiedPairs(buyers: readonly VerifiedAgricultureBuyer[]): Map<string, string> | null {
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

/** Builds data only, not an HTTP client. No query or organization input from a browser. */
export function buildCivilianAgricultureTedRequest(
  approvedBuyers: readonly VerifiedAgricultureBuyer[] = DEFAULT_BUYERS,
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
        + ' AND (notice-title ~ "agricultural machinery" OR notice-title ~ "farm tractor spare parts"'
        + ' OR notice-title ~ "machines agricoles" OR notice-title ~ "tracteurs agricoles")',
      fields: [...FIELDS],
      scope: "ACTIVE" as const,
      page: 1,
      limit: RESPONSE_LIMIT,
    },
  };
}

export type CivilianAgricultureCandidate = Readonly<{
  source: "TED";
  publicationNumber: string;
  officialNoticeUrl: string;
  buyerRegistryId: string;
  buyerCountry: string;
  cpv: readonly AgriculturalCpv[];
  deadline: string;
  state: "requires-civilian-review";
}>;

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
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

function exactCivilTitle(value: unknown): boolean {
  const localized = object(value);
  const groups = localized ? Object.entries(localized) : [["", value] as const];
  if (!groups.length || groups.length > 8) return false;
  return groups.every(([locale, group]) => {
    if (locale && !/^(?:en|eng|fr|fra)$/.test(locale)) return false;
    return strings(group)?.every((title) =>
      EXACT_CIVIL_TITLES.has(title.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ")),
    ) === true;
  });
}

function allowedCode(value: string): value is AgriculturalCpv {
  return (CPV as readonly string[]).includes(value);
}

/** Fail closed on missing/ambiguous evidence. Never map contact data, links or raw prose. */
export function reduceCivilianAgricultureTedResponse(
  payload: unknown,
  today: string,
  approvedBuyers: readonly VerifiedAgricultureBuyer[] = DEFAULT_BUYERS,
): CivilianAgricultureCandidate[] {
  const allowed = verifiedPairs(approvedBuyers);
  const notices = object(payload)?.notices;
  if (!allowed || !validDate(today) || !Array.isArray(notices) || notices.length > RESPONSE_LIMIT) return [];
  const candidates = new Map<string, CivilianAgricultureCandidate>();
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
        !exactCivilTitle(row["notice-title"])) continue;
    candidates.set(publicationNumber, {
      source: "TED",
      publicationNumber,
      officialNoticeUrl: NOTICE_ORIGIN + "/fr/notice/" + publicationNumber + "/html",
      buyerRegistryId: registryId,
      buyerCountry: country,
      cpv,
      deadline,
      state: "requires-civilian-review",
    });
  }
  return [...candidates.values()];
}
