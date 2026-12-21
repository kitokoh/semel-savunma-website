// Only these manually approved sector directories can be tracked. There is
// deliberately no ingestion of their listings and no arbitrary input or URLs.
export const AGRICULTURAL_SOURCES = [
  { id: "tarmakbir", label: "TARMAKBİR", href: "https://tarmakbir.org/uyelerimiz/", kind: "association" },
  { id: "konya", label: "Konya Agriculture Fair", href: "https://www.konyaagriculture.com/exhibitor-list", kind: "tradeFair" },
  { id: "eima", label: "EIMA International", href: "https://www.eima.it/en/catalogo.php", kind: "tradeFair" },
] as const;

export type AgriculturalSourceId = typeof AGRICULTURAL_SOURCES[number]["id"];
export const AGRICULTURAL_REVIEW_STATES = ["pending", "reviewed", "followUp", "closed"] as const;
export type AgriculturalReviewState = typeof AGRICULTURAL_REVIEW_STATES[number];
export type AgriculturalProgress = Partial<Record<AgriculturalSourceId, Exclude<AgriculturalReviewState, "pending">>>;
type ReviewStorage = Pick<Storage, "getItem" | "setItem">;

const knownSource = (value: string): value is AgriculturalSourceId =>
  AGRICULTURAL_SOURCES.some((source) => source.id === value);
const knownState = (value: unknown): value is AgriculturalReviewState =>
  typeof value === "string" && AGRICULTURAL_REVIEW_STATES.some((state) => state === value);
const storageKey = (accountId: string) => "semel.admin.agricultural-research.v1:" + encodeURIComponent(accountId);

export function decodeAgriculturalProgress(raw: string | null): AgriculturalProgress {
  if (!raw || raw.length > 4096) return {};
  let decoded: unknown;
  try { decoded = JSON.parse(raw); } catch { return {}; }
  if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) return {};

  const value = decoded as Record<string, unknown>;
  const result: AgriculturalProgress = {};
  for (const { id } of AGRICULTURAL_SOURCES) {
    if (!Object.hasOwn(value, id)) continue;
    const state = value[id];
    if (knownState(state) && state !== "pending") result[id] = state;
  }
  return result;
}

export function readAgriculturalProgress(storage: ReviewStorage, accountId: string): AgriculturalProgress {
  return decodeAgriculturalProgress(storage.getItem(storageKey(accountId)));
}

export function setAgriculturalProgress(
  storage: ReviewStorage, accountId: string, source: string, state: string,
): AgriculturalProgress | null {
  if (!knownSource(source) || !knownState(state)) return null;

  const progress = readAgriculturalProgress(storage, accountId);
  if (state === "pending") delete progress[source];
  else progress[source] = state;
  storage.setItem(storageKey(accountId), JSON.stringify(progress));
  return progress;
}
