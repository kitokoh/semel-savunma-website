import {
  buildCivilianAgricultureTedRequest, reduceCivilianAgricultureTedResponse,
  type VerifiedAgricultureBuyer,
} from "./civilian-agriculture-ted";

const ISTANBUL_HOUR = 5;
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
// UTC is still the durable lease key. Only the eligibility window uses Istanbul.
const istanbulClock = new Intl.DateTimeFormat("en-GB-u-ca-gregory-nu-latn", {
  timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
function istanbulWallClock(ms: number): number {
  const parts = Object.fromEntries(istanbulClock.formatToParts(ms).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}
function weekday(day: number): boolean {
  const weekday = new Date(day).getUTCDay(); // day is an Istanbul civil calendar date, encoded at UTC midnight
  return weekday >= 1 && weekday <= 5;
}
function istanbulOpen(day: number): number | null {
  const wallClockTarget = day + ISTANBUL_HOUR * 3_600_000;
  let actual = wallClockTarget;
  // Resolve the locale date to an instant without using host timezone or a fixed UTC offset.
  // If a timezone change ever skips 05:00 itself, do not run for that civil day.
  for (let attempt = 0; attempt < 4; attempt++) {
    const difference = wallClockTarget - istanbulWallClock(actual);
    if (difference === 0) return actual;
    actual += difference;
  }
  return null;
}
const istanbulDay = (now: number) => Math.floor(istanbulWallClock(now) / DAY_MS) * DAY_MS;

export function tedHistory(state: TedState, now: number): readonly TedRun[] {
  return state.history.map(run => run.status === "running" && now - run.startedAt >= RUN_STALE_MS
    ? { ...run, status: "failed", finishedAt: run.startedAt + RUN_STALE_MS, failureCode: "interrupted" }
    : run);
}

export function nextTedRunAt(state: TedState, now: number): number | null {
  const today = istanbulDay(now);
  const recorded = state.history[0];
  const lastClaimedDay = recorded ? Date.parse(recorded.day + "T00:00:00Z") : NaN;
  const lastLocalDay = recorded && recorded.startedAt > 0 && recorded.startedAt < 8.64e15
    ? istanbulDay(recorded.startedAt) : NaN;
  const firstDay = Math.max(today, Number.isFinite(lastClaimedDay) ? lastClaimedDay + DAY_MS : today,
    Number.isFinite(lastLocalDay) ? lastLocalDay + DAY_MS : today);
  for (let offset = 0; offset < 7; offset++) {
    const day = firstDay + offset * DAY_MS;
    if (!weekday(day)) continue;
    const due = istanbulOpen(day);
    if (due !== null && (!recorded || dayOf(due) > recorded.day)) return Math.max(now, due);
  }
  return null;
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
      const localDay = istanbulDay(now);
      if (!weekday(localDay)) return "skipped";
      const due = istanbulOpen(localDay);
      if (due === null || now < due) return "skipped";
      const day = dayOf(now); // Preserve the format/key of attempts made before this schedule change.
      const previous = await args.store.read();
      const last = previous.history[0];
      // A legacy UTC-day slot could already have run between Istanbul midnight
      // and 05:00 under the previous schedule. Keep that local day's check too.
      if (!previous.enabled || (last && (last.day >= day || istanbulDay(last.startedAt) >= localDay))
          || istanbulDay(args.now()) !== localDay) return "skipped";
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
      const beforeFetch = args.now();
      let result = args.permitted() && current.enabled && current.version === claim.version && beforeFetch >= due
        && istanbulDay(beforeFetch) === localDay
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
