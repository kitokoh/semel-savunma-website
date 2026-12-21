import {
  buildCivilianAgricultureTedRequest, reduceCivilianAgricultureTedResponse,
  type VerifiedAgricultureBuyer,
} from "./civilian-agriculture-ted";

export const DAILY_HOUR_UTC = 6;
export const DAY_MS = 86_400_000;
export const RUN_TIMEOUT_MS = 8_000;
const RUN_STALE_MS = 5 * 60_000;
const MAX_BYTES = 128 * 1024;
const MAX_ALERT_IDS = 2_000;
export const MAX_RUNS = 14;
export const MAX_NOTICES = 20;

export const TED_PILOT_BUYERS: readonly VerifiedAgricultureBuyer[] = Object.freeze([
  Object.freeze({ registryId: "180070039", country: "FRA" }), // INRAE
  Object.freeze({ registryId: "20022754", country: "IRL" }), // Teagasc
]);

export type TedOpportunity = Readonly<{
  publicationNumber: string; officialNoticeUrl: string; deadline: string; firstSeenAt: number;
}>;
export type TedFailure = "network" | "http" | "invalid" | "truncated" | "interrupted" | "paused" | "capacity";
export type TedRun = Readonly<{
  day: string; startedAt: number; finishedAt: number | null;
  status: "running" | "found" | "empty" | "failed";
  count: number; sourceCount: number | null; newCount: number; failureCode: TedFailure | null;
}>;
export type TedState = Readonly<{
  enabled: boolean; version: number; history: readonly TedRun[];
  opportunities: readonly TedOpportunity[];
  seen: Readonly<Record<string, { firstSeenAt: number; deadline: string }>>;
}>;
export const EMPTY_TED_STATE: TedState = Object.freeze({
  enabled: false, version: 0, history: Object.freeze([]), opportunities: Object.freeze([]), seen: Object.freeze({}),
});
export interface TedStore {
  read(): Promise<TedState>;
  compareAndSet(expectedVersion: number, update: TedState): Promise<boolean>;
}
type TedSearchResult =
  | { status: "failed"; failureCode: TedFailure }
  | { status: "found" | "empty"; sourceCount: number; notices: Omit<TedOpportunity, "firstSeenAt">[] };
const failure = (failureCode: TedFailure): TedSearchResult => ({ status: "failed", failureCode });
const DEADLINE_FIELD = "deadline-receipt-tender-date-lot";
function withCalendarDeadline(row: Record<string, unknown>) {
  const original = row[DEADLINE_FIELD];
  const values = typeof original === "string" ? [original] : original;
  if (!Array.isArray(values) || !values.length || values.length > 30
      || typeof values[0] !== "string" || !values.every(value => value === values[0])) return row;
  // BT-131 date may include an ISO offset, not a time of day. Preserve only the
  // source calendar day; offset/lot ambiguity is rejected, and today is excluded.
  const offset = /^(20\d{2}-\d{2}-\d{2})(?:Z|[+-](?:(?:0[0-9]|1[0-3]):[0-5][0-9]|14:00))$/.exec(values[0]);
  return offset ? { ...row, [DEADLINE_FIELD]: offset[1] } : row;
}

export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const openTime = (ms: number) => Math.floor(ms / DAY_MS) * DAY_MS + DAILY_HOUR_UTC * 3_600_000;

export function tedHistory(state: TedState, now: number): readonly TedRun[] {
  return state.history.map(run => run.status === "running" && now - run.startedAt >= RUN_STALE_MS
    ? { ...run, status: "failed", finishedAt: run.startedAt + RUN_STALE_MS, failureCode: "interrupted" }
    : run);
}

export function nextTedRunAt(state: TedState, now: number): number {
  const today = dayOf(now);
  const due = openTime(now);
  if (state.history[0]?.day >= today) return due + DAY_MS;
  return Math.max(now, due);
}

export async function searchCivilAgricultureTed(
  today: string, buyers: readonly VerifiedAgricultureBuyer[], request: typeof fetch = fetch,
): Promise<TedSearchResult> {
  const input = buildCivilianAgricultureTedRequest(buyers);
  if (!input || !/^20\d{2}-\d{2}-\d{2}$/.test(today)
      || !Number.isFinite(Date.parse(today + "T00:00:00Z"))
      || dayOf(Date.parse(today + "T00:00:00Z")) !== today) return failure("invalid");
  let res: Response;
  try {
    res = await request(input.url, {
      method: input.method, redirect: "error", credentials: "omit", cache: "no-store",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ ...input.body, paginationMode: "PAGE_NUMBER" }),
      signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
    });
  } catch {
    return failure("network");
  }
  if (!res.ok) { await res.body?.cancel().catch(() => undefined); return failure("http"); }
  const declared = res.headers.get("content-length");
  if (!res.body || (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES))
      || !/^application\/json\b/i.test(res.headers.get("content-type") ?? "")) {
    await res.body?.cancel().catch(() => undefined);
    return failure("invalid");
  }
  const reader = res.body.getReader();
  let parsed: unknown;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let json = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) { await reader.cancel().catch(() => undefined); return failure("invalid"); }
      json += decoder.decode(value, { stream: true });
    }
    parsed = JSON.parse(json + decoder.decode());
  } catch {
    return failure("invalid");
  } finally {
    reader.releaseLock();
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return failure("invalid");
  const data = parsed as Record<string, unknown>;
  const count = data.totalNoticeCount;
  if (!Array.isArray(data.notices) || data.timedOut !== false || typeof count !== "number"
      || !Number.isSafeInteger(count) || count < 0 || data.notices.some(row => !row || typeof row !== "object" || Array.isArray(row))) {
    return failure("invalid");
  }
  if (count > MAX_NOTICES || count > data.notices.length) return failure("truncated");
  if (count !== data.notices.length) return failure("invalid");
  const horizon = dayOf(Date.parse(today + "T00:00:00Z") + 90 * DAY_MS);
  const notices = reduceCivilianAgricultureTedResponse({ notices: data.notices.map(withCalendarDeadline) }, today, buyers)
    .filter(row => row.deadline <= horizon)
    .map(({ publicationNumber, officialNoticeUrl, deadline }) => ({ publicationNumber, officialNoticeUrl, deadline }));
  return { status: notices.length ? "found" : "empty", sourceCount: count, notices };
}

export function makeCivilianTedRunner(args: {
  store: TedStore; permitted: () => boolean; now: () => number;
  buyers: readonly VerifiedAgricultureBuyer[]; request?: typeof fetch;
}) {
  return async (): Promise<"skipped" | "busy" | "recorded" | "storage_failure"> => {
    try {
      if (!args.permitted() || !buildCivilianAgricultureTedRequest(args.buyers)) return "skipped";
      const now = args.now();
      const day = dayOf(now);
      if (now < openTime(now)) return "skipped";
      const previous = await args.store.read();
      if (!previous.enabled || (previous.history[0] && previous.history[0].day >= day)) return "skipped";
      const run: TedRun = {
        day, startedAt: now, finishedAt: null, status: "running",
        count: 0, sourceCount: null, newCount: 0, failureCode: null,
      };
      const claim: TedState = {
        ...previous, version: previous.version + 1,
        history: [run, ...tedHistory(previous, now)].slice(0, MAX_RUNS),
        opportunities: [],
      };
      if (!await args.store.compareAndSet(previous.version, claim)) return "busy";
      const current = await args.store.read();
      let result = args.permitted() && current.enabled && current.version === claim.version
        ? await searchCivilAgricultureTed(day, args.buyers, args.request)
        : failure("paused");
      // A concurrent pause/change cancels publication. Do not re-run today's request.
      const finish = await args.store.read();
      if (finish.history[0]?.day !== day || finish.history[0].status !== "running") return "busy";
      if (!args.permitted() || !finish.enabled || finish.version !== claim.version) result = failure("paused");
      const completed = Math.max(now, args.now());
      const seen: Record<string, { firstSeenAt: number; deadline: string }> = Object.assign(Object.create(null),
        Object.fromEntries(Object.entries(finish.seen).filter(([, value]) => value.deadline >= day)));
      let newCount = 0;
      const opportunities = result.status !== "failed" ? result.notices.map(notice => {
        const old = seen[notice.publicationNumber];
        const firstSeenAt = old?.firstSeenAt ?? completed;
        if (!old) newCount++;
        seen[notice.publicationNumber] = { firstSeenAt, deadline: notice.deadline };
        return { ...notice, firstSeenAt };
      }) : [];
      if (Object.keys(seen).length > MAX_ALERT_IDS) result = failure("capacity");
      const settled: TedRun = {
        ...run, finishedAt: completed, status: result.status,
        failureCode: result.status === "failed" ? result.failureCode : null,
        sourceCount: result.status === "failed" ? null : result.sourceCount,
        count: result.status === "failed" ? 0 : opportunities.length,
        newCount: result.status === "failed" ? 0 : newCount,
      };
      return await args.store.compareAndSet(finish.version, {
        ...finish, version: finish.version + 1,
        history: [settled, ...finish.history.slice(1)],
        opportunities: result.status === "failed" ? [] : opportunities,
        seen: result.status === "failed" ? finish.seen : seen,
      }) ? "recorded" : "busy";
    } catch {
      // Never log raw responses, database data, or request details.
      return "storage_failure";
    }
  };
}
