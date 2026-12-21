// Miroir de `agricultural-prospecting.ts` pour les pièces détachées de défense.
// Seuls des annuaires et portails officiels approuvés à la main peuvent être
// suivis. Aucune ingestion de leurs listes, aucune saisie libre, aucune URL
// arbitraire : le suivi reste dans ce navigateur, pour ce compte.
export const DEFENSE_PARTS_SOURCES = [
  { id: "sipri", label: "SIPRI Arms Transfers Database", href: "https://www.sipri.org/databases/armstransfers", kind: "officialDatabase" },
  { id: "eda", label: "Agence européenne de défense (EDA)", href: "https://eda.europa.eu/", kind: "officialAgency" },
  { id: "nspa", label: "NSPA · Otan (achats)", href: "https://www.nspa.nato.int/", kind: "officialAgency" },
] as const;

export type DefensePartsSourceId = typeof DEFENSE_PARTS_SOURCES[number]["id"];
export const DEFENSE_PARTS_REVIEW_STATES = ["pending", "reviewed", "followUp", "closed"] as const;
export type DefensePartsReviewState = typeof DEFENSE_PARTS_REVIEW_STATES[number];
export type DefensePartsProgress = Partial<Record<DefensePartsSourceId, Exclude<DefensePartsReviewState, "pending">>>;
type ReviewStorage = Pick<Storage, "getItem" | "setItem">;

const knownSource = (value: string): value is DefensePartsSourceId =>
  DEFENSE_PARTS_SOURCES.some((source) => source.id === value);
const knownState = (value: unknown): value is DefensePartsReviewState =>
  typeof value === "string" && DEFENSE_PARTS_REVIEW_STATES.some((state) => state === value);
const storageKey = (accountId: string) => "semel.admin.defense-parts-research.v1:" + encodeURIComponent(accountId);

export function decodeDefensePartsProgress(raw: string | null): DefensePartsProgress {
  if (!raw || raw.length > 4096) return {};
  let decoded: unknown;
  try { decoded = JSON.parse(raw); } catch { return {}; }
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) return {};
  const value = decoded as Record<string, unknown>;
  const result: DefensePartsProgress = {};
  for (const { id } of DEFENSE_PARTS_SOURCES) {
    if (!Object.hasOwn(value, id)) continue;
    const state = value[id];
    if (knownState(state) && state !== "pending") result[id] = state;
  }
  return result;
}

export function readDefensePartsProgress(storage: ReviewStorage, accountId: string): DefensePartsProgress {
  return decodeDefensePartsProgress(storage.getItem(storageKey(accountId)));
}

export function setDefensePartsProgress(
  storage: ReviewStorage, accountId: string, source: string, state: string,
): DefensePartsProgress | null {
  if (!knownSource(source) || !knownState(state)) return null;
  const progress = readDefensePartsProgress(storage, accountId);
  if (state === "pending") delete progress[source];
  else progress[source] = state;
  storage.setItem(storageKey(accountId), JSON.stringify(progress));
  return progress;
}

/** NSN normalisé `NNNN-NN-NNN-NNNN` ou 13 chiffres, comme côté serveur. */
export function normalizeDefenseNsn(value: string): string | null {
  const trimmed = value.trim();
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (digits.length !== 13) return null;
  if (!/^(?:[0-9]{4}-[0-9]{2}-[0-9]{3}-[0-9]{4}|[0-9]{13})$/.test(trimmed)) return null;
  return digits.slice(0, 4) + "-" + digits.slice(4, 6) + "-" + digits.slice(6, 9) + "-" + digits.slice(9);
}

export type DefenseNsnCheck = Readonly<{ state: "valid"; nsn: string } | { state: "invalid" }>;

/** Contrôle local d'un NSN saisi à la main ; rien n'est enregistré ni envoyé. */
export function checkDefenseNsn(value: string): DefenseNsnCheck {
  const nsn = normalizeDefenseNsn(value);
  return nsn ? { state: "valid", nsn } : { state: "invalid" };
}

/** Groupes NSN/FSC du catalogue : la qualification reste manuelle. */
export const DEFENSE_PARTS_HINTS = "NSN 2530-01-412-7788 · FSC 2530 (véhicules) · FSC 5945 (relais) · CPV 35000000" as const;
