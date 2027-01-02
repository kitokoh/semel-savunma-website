// Miroir de `agricultural-prospecting.ts` pour les pièces détachées de défense.
// Seuls des annuaires et portails officiels approuvés à la main peuvent être
// suivis. Aucune ingestion de leurs listes, aucune saisie libre, aucune URL
// arbitraire : le suivi reste dans ce navigateur, pour ce compte.
export const DEFENSE_PARTS_SOURCES = [
  { id: "sipri", label: "SIPRI · Base des transferts d’armes", href: "https://www.sipri.org/databases/armstransfers", kind: "officialDatabase" },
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

export function readDefensePartsProgress(storage: ReviewStorage, accountId: string | null | undefined): DefensePartsProgress {
  const account = defensePartsAccountKey(accountId);
  if (!account) return {};
  return decodeDefensePartsProgress(storage.getItem(storageKey(account)));
}

export function setDefensePartsProgress(
  storage: ReviewStorage, accountId: string | null | undefined, source: string, state: string,
): DefensePartsProgress | null {
  const account = defensePartsAccountKey(accountId);
  if (!account || !knownSource(source) || !knownState(state)) return null;
  const progress = readDefensePartsProgress(storage, account);
  if (state === "pending") delete progress[source];
  else progress[source] = state;
  storage.setItem(storageKey(account), JSON.stringify(progress));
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

/** Exemple fictif de démonstration : aucun envoi, aucune écriture, aucune décision. */
export const DEFENSE_PARTS_DEMO = {
  requested: "0000-00-000-0123",
  found: "0000000000123",
} as const;

/** Groupes NSN/FSC du catalogue : la qualification reste manuelle. */
export const DEFENSE_PARTS_HINTS = "NSN 2530-01-412-7788 · FSC 2530 · FSC 5945 · CPV 35000000" as const;

/** Décision humaine sur une référence : validée, rejetée ou mise en attente. */
export const DEFENSE_DECISIONS = ["validated", "rejected", "on_hold"] as const;
export type DefenseDecision = typeof DEFENSE_DECISIONS[number];

/** Compare two manually transcribed references, never compatibility or availability. */
export function compareDefenseReferences(requested: string, candidate: string) {
  const target = normalizeDefenseNsn(requested);
  const found = normalizeDefenseNsn(candidate);
  if (!target || !found) return null;
  return { target, found, match: target === found };
}

export type DefenseDecisionEntry = Readonly<{
  requestedNsn?: string;
  nsn: string;
  sourceId: DefensePartsSourceId;
  decision: DefenseDecision;
  at: string;
}>;

const historyKey = (accountId: string) => "semel.admin.defense-parts-decisions.v1:" + encodeURIComponent(accountId);
const MAX_HISTORY = 100;

/** Clé de stockage du suivi du compte courant (lisible par les tests). */
export function defensePartsStorageKey(accountId: string): string {
  return storageKey(accountId);
}
/** Clé de stockage de l’historique des décisions du compte courant. */
export function defensePartsHistoryKey(accountId: string): string {
  return historyKey(accountId);
}

/**
 * Identifiant de compte utilisable comme clé locale. `null` quand la session
 * est absente : aucune donnée n’est alors lue ni écrite, pour qu’une
 * déconnexion ne laisse pas le tableau du compte précédent à l’écran.
 */
export function defensePartsAccountKey(accountId: string | null | undefined): string | null {
  const value = typeof accountId === "string" ? accountId.trim() : "";
  return value ? value : null;
}

/** Lit l'historique des décisions humaines (borné, validé champ par champ). */
export function readDefenseDecisions(storage: ReviewStorage, accountId: string | null | undefined): DefenseDecisionEntry[] {
  const account = defensePartsAccountKey(accountId);
  if (!account) return [];
  const raw = storage.getItem(historyKey(account));
  if (!raw || raw.length > 20000) return [];
  let decoded: unknown;
  try { decoded = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(decoded)) return [];
  const result: DefenseDecisionEntry[] = [];
  for (const item of decoded.slice(0, MAX_HISTORY)) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    if (typeof entry.nsn !== "string" || !normalizeDefenseNsn(entry.nsn)) continue;
    if (typeof entry.sourceId !== "string" || !knownSource(entry.sourceId)) continue;
    const target = typeof entry.requestedNsn === "string" ? normalizeDefenseNsn(entry.requestedNsn) : null;
    if (entry.requestedNsn !== undefined && !target) continue;
    if (target && entry.decision === "validated" && normalizeDefenseNsn(entry.nsn) !== target) continue;
    if (!DEFENSE_DECISIONS.includes(entry.decision as DefenseDecision)) continue;
    if (typeof entry.at !== "string" || Number.isNaN(Date.parse(entry.at))) continue;
    result.push({
      nsn: normalizeDefenseNsn(entry.nsn)!, sourceId: entry.sourceId,
      ...(target ? { requestedNsn: target } : {}),
      decision: entry.decision as DefenseDecision, at: entry.at,
    });
  }
  return result;
}

/** Ajoute une décision humaine à l'historique local (aucune écriture catalogue). */
export function appendDefenseDecision(
  storage: ReviewStorage, accountId: string | null | undefined, input: { nsn: string; requestedNsn?: string; sourceId: string; decision: string },
  now: Date = new Date(),
): DefenseDecisionEntry[] | null {
  const account = defensePartsAccountKey(accountId);
  const nsn = normalizeDefenseNsn(input.nsn);
  if (!account || !nsn || !knownSource(input.sourceId) || !DEFENSE_DECISIONS.includes(input.decision as DefenseDecision)) return null;
  const target = input.requestedNsn === undefined ? null : normalizeDefenseNsn(input.requestedNsn);
  if (input.requestedNsn !== undefined && !target) return null;
  if (target && target !== nsn && input.decision === "validated") return null;
  const entry: DefenseDecisionEntry = {
    ...(target ? { requestedNsn: target } : {}),
    nsn, sourceId: input.sourceId, decision: input.decision as DefenseDecision, at: now.toISOString(),
  };
  const next = [entry, ...readDefenseDecisions(storage, account)].slice(0, MAX_HISTORY);
  storage.setItem(historyKey(account), JSON.stringify(next));
  return next;
}

export type SourceLabelLocale = "fr" | "en" | "tr" | "ar" | "ru" | "uk";

/** Les sigles officiels sont conservés, les descriptions suivent la langue de travail. */
export const DEFENSE_PARTS_SOURCE_LABELS: Record<SourceLabelLocale, Record<DefensePartsSourceId, string>> = {
  fr: { sipri: "SIPRI · Base des transferts d’armes", eda: "Agence européenne de défense (EDA)", nspa: "NSPA · Otan (achats)" },
  en: { sipri: "SIPRI Arms Transfers Database", eda: "European Defence Agency (EDA)", nspa: "NSPA · NATO (procurement)" },
  tr: { sipri: "SIPRI · Silah transferleri veri tabanı", eda: "Avrupa Savunma Ajansı (EDA)", nspa: "NSPA · NATO (satın alma)" },
  ar: { sipri: "SIPRI · قاعدة بيانات نقل الأسلحة", eda: "وكالة الدفاع الأوروبية (EDA)", nspa: "NSPA · حلف الناتو (المشتريات)" },
  ru: { sipri: "SIPRI · База данных о поставках вооружений", eda: "Европейское оборонное агентство (EDA)", nspa: "NSPA · НАТО (закупки)" },
  uk: { sipri: "SIPRI · База даних про постачання озброєнь", eda: "Європейське оборонне агентство (EDA)", nspa: "NSPA · НАТО (закупівлі)" },
};

export const DEFENSE_PARTS_REVIEW_LABELS: Record<SourceLabelLocale, Record<DefensePartsReviewState, string>> = {
  fr: { pending: "À consulter", reviewed: "Consultée", followUp: "À revoir", closed: "Classée sans suite" },
  en: { pending: "To review", reviewed: "Reviewed", followUp: "Revisit", closed: "Closed without follow-up" },
  tr: { pending: "İncelenecek", reviewed: "İncelendi", followUp: "Tekrar incelenecek", closed: "Takip kapatıldı" },
  ar: { pending: "بانتظار المراجعة", reviewed: "تمت المراجعة", followUp: "إعادة المراجعة", closed: "مغلق دون متابعة" },
  ru: { pending: "К проверке", reviewed: "Проверено", followUp: "Проверить повторно", closed: "Закрыто без дальнейших действий" },
  uk: { pending: "Очікує перевірки", reviewed: "Перевірено", followUp: "Перевірити ще раз", closed: "Закрито без подальших дій" },
};

export const DEFENSE_PARTS_DECISION_LABELS: Record<SourceLabelLocale, Record<DefenseDecision, string>> = {
  fr: { validated: "Validée", rejected: "Rejetée", on_hold: "En attente" },
  en: { validated: "Validated", rejected: "Rejected", on_hold: "On hold" },
  tr: { validated: "Onaylandı", rejected: "Reddedildi", on_hold: "Beklemede" },
  ar: { validated: "موافق عليه", rejected: "مرفوض", on_hold: "في الانتظار" },
  ru: { validated: "Утверждено", rejected: "Отклонено", on_hold: "Отложено" },
  uk: { validated: "Затверджено", rejected: "Відхилено", on_hold: "Відкладено" },
};

const DEFENSE_PARTS_DATE_TAGS: Record<SourceLabelLocale, string> = {
  fr: "fr-FR", en: "en-GB", tr: "tr-TR", ar: "ar", ru: "ru-RU", uk: "uk-UA",
};

export function defensePartsSourceLabel(sourceId: DefensePartsSourceId, locale: SourceLabelLocale): string {
  return DEFENSE_PARTS_SOURCE_LABELS[locale]?.[sourceId] ?? sourceId;
}

export function defensePartsStateLabel(state: DefensePartsReviewState, locale: SourceLabelLocale): string {
  return DEFENSE_PARTS_REVIEW_LABELS[locale]?.[state] ?? state;
}

export function defensePartsDecisionLabel(decision: DefenseDecision, locale: SourceLabelLocale): string {
  return DEFENSE_PARTS_DECISION_LABELS[locale]?.[decision] ?? decision;
}

/** Date et heure locales dans la langue de l’interface (étiquette Intl par langue). */
export function defensePartsDateLabel(at: string, locale: SourceLabelLocale): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "—";
  const tag = DEFENSE_PARTS_DATE_TAGS[locale] ?? "fr-FR";
  return date.toLocaleString(tag, { dateStyle: "medium", timeStyle: "short" });
}
