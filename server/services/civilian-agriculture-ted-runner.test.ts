import { expect, it, vi } from "vitest";
import {
  DAY_MS, EMPTY_TED_STATE, makeCivilianTedRunner, nextTedRunAt, searchCivilAgricultureTed,
  tedHistory, type TedState, type TedStore,
} from "./civilian-agriculture-ted-runner";
const day = "2026-12-21";
const utc = Date.parse(day + "T06:00:00Z");
const buyers = [{ registryId: "000123456", country: "FRA" }];
const row = {
  "publication-number": "00123-2026", "buyer-identifier": ["000123456"], "buyer-country": "FRA",
  "classification-cpv": ["16810000"], "notice-type": "cn-standard",
  "deadline-receipt-tender-date-lot": ["2026-12-26+01:00"],
  "notice-title": { fra: ["Pièces détachées pour machines agricoles"] },
  "buyer-email": "must-not-persist@example.invalid", links: { html: "https://fixture.invalid" },
};
const fakeJson = (payload: unknown) => new Response(JSON.stringify(payload), { headers: { "content-type": "application/json" } });
const input = (notices: unknown[]) => ({ notices, totalNoticeCount: notices.length, timedOut: false });
const fixture = (...notices: unknown[]) => vi.fn<typeof fetch>(async () => fakeJson(input(notices)));
class MemoryStore implements TedStore {
  state: TedState;
  constructor(armed = true) { this.state = { ...EMPTY_TED_STATE, enabled: armed }; }
  async read() { return structuredClone(this.state); }
  async compareAndSet(expected: number, next: TedState) {
    if (this.state.version !== expected) return false;
    this.state = structuredClone(next);
    return true;
  }
}

it("fetches only fixed official metadata, with no credentials, redirect or raw external fields", async () => {
  const network = fixture(row);
  expect(await searchCivilAgricultureTed(day, buyers, network)).toEqual({
    status: "found", sourceCount: 1,
    notices: [{
      publicationNumber: "00123-2026", deadline: "2026-12-26",
      officialNoticeUrl: "https://ted.europa.eu/fr/notice/00123-2026/html",
    }],
  });
  expect(network).toHaveBeenCalledTimes(1);
  const [url, opts] = network.mock.calls[0];
  expect(url).toBe("https://api.ted.europa.eu/v3/notices/search");
  expect(opts).toMatchObject({ credentials: "omit", redirect: "error", method: "POST" });
  expect(JSON.parse(opts!.body as string)).toMatchObject({ scope: "ACTIVE", limit: 20, page: 1, paginationMode: "PAGE_NUMBER" });
  expect(opts!.body).not.toMatch(/buyer-email|buyer-name|buyer-contact/);
});

it("fails closed for off before reading store, unarmed setting, invalid recipients or time before 06:00 UTC", async () => {
  const store = new MemoryStore(false);
  const watch = vi.spyOn(store, "read");
  const request = fixture(row);
  const runner = (allowed: boolean, now: number, allowlist = buyers) =>
    makeCivilianTedRunner({ store, permitted: () => allowed, buyers: allowlist, now: () => now, request });
  expect(await runner(false, utc)()).toBe("skipped");
  expect(await runner(true, utc, [])()).toBe("skipped");
  expect(await runner(true, utc - 1)()).toBe("skipped");
  expect(watch).not.toHaveBeenCalled();
  expect(await runner(true, utc)()).toBe("skipped");
  expect(request).not.toHaveBeenCalled();
  expect(store.state.history).toEqual([]);
  expect(nextTedRunAt(store.state, utc - 1)).toBe(utc);
});

it("serializes replicas and restarts through CAS, and does not re-alert an ID on the next day", async () => {
  const store = new MemoryStore();
  const request = fixture(row);
  let now = utc;
  const worker = () => makeCivilianTedRunner({ store, permitted: () => true, buyers, now: () => now, request });
  await Promise.all(Array.from({ length: 16 }, () => worker()()));
  expect(request).toHaveBeenCalledTimes(1);
  expect(store.state.history).toMatchObject([{ day, status: "found", count: 1, sourceCount: 1, newCount: 1 }]);
  expect(nextTedRunAt(store.state, now)).toBe(utc + DAY_MS);
  expect(await worker()()).toBe("skipped");
  now += DAY_MS;
  expect(await worker()()).toBe("recorded");
  expect(store.state.history).toMatchObject([{ status: "found", newCount: 0 }, { status: "found", newCount: 1 }]);
  expect(store.state.opportunities[0].firstSeenAt).toBe(utc);
  expect(JSON.stringify(store.state)).not.toMatch(/example.invalid|fixture.invalid|Pièces/);
});

it("rejects unexpected and ambiguous BT-131 offsets, mixed titles, other buyers, same-day and duplicate notices", async () => {
  for (const overrides of [
    { "deadline-receipt-tender-date-lot": ["2026-12-26+15:00"] },
    { "deadline-receipt-tender-date-lot": ["2026-12-26+01:00", "2026-12-26+02:00"] },
    { "deadline-receipt-tender-date-lot": ["2026-12-21-05:00"] },
    { "deadline-receipt-tender-date-lot": ["2026-12-26T18:00:00Z"] },
    { "buyer-identifier": ["999876543"] },
    { "notice-title": { fra: ["Pièces détachées pour machines agricoles / flotte mixte"] } },
    { "classification-cpv": ["16810000", "99999999"] },
  ]) {
    const response = await searchCivilAgricultureTed(day, buyers, fixture({ ...row, ...overrides }));
    expect(response).toEqual({ status: "empty", sourceCount: 1, notices: [] });
  }
  expect(await searchCivilAgricultureTed(day, buyers, fixture(row, row))).toEqual({ status: "empty", sourceCount: 2, notices: [] });
});

it("distinguishes true zero, malformed envelope, upstream failure and incomplete/truncated results", async () => {
  expect(await searchCivilAgricultureTed(day, buyers, fixture())).toEqual({ status: "empty", sourceCount: 0, notices: [] });
  expect(await searchCivilAgricultureTed(day, buyers, async () => fakeJson({
    ...input([row]), iterationNextToken: "ignored-when-page-is-complete",
  }))).toMatchObject({ status: "found", sourceCount: 1 });
  for (const payload of [{ notices: [] }, { ...input([]), timedOut: true }, { ...input([]), totalNoticeCount: null }, input([null])]) {
    expect(await searchCivilAgricultureTed(day, buyers, async () => fakeJson(payload))).toEqual({ status: "failed", failureCode: "invalid" });
  }
  expect(await searchCivilAgricultureTed(day, buyers, async () => fakeJson({ ...input([row]), totalNoticeCount: 21 })))
    .toEqual({ status: "failed", failureCode: "truncated" });
  expect(await searchCivilAgricultureTed(day, buyers, async () => new Response("ignored", { status: 429 })))
    .toEqual({ status: "failed", failureCode: "http" });
  expect(await searchCivilAgricultureTed(day, buyers, async () => { throw new Error("not logged"); }))
    .toEqual({ status: "failed", failureCode: "network" });
  expect(await searchCivilAgricultureTed(day, buyers, async () => fakeJson({ blob: "x".repeat(132_000) })))
    .toEqual({ status: "failed", failureCode: "invalid" });
});

it("a failed day is not a quiet success, retains seen watermark, and cannot retry during the day", async () => {
  const store = new MemoryStore();
  let now = utc;
  const request = fixture(row);
  const job = makeCivilianTedRunner({ store, permitted: () => true, buyers, now: () => now, request });
  await job();
  now += DAY_MS;
  request.mockImplementationOnce(async () => new Response("unavailable", { status: 503 }));
  expect(await job()).toBe("recorded");
  expect(store.state.history[0]).toMatchObject({ status: "failed", failureCode: "http", sourceCount: null });
  expect(store.state.opportunities).toEqual([]);
  expect(store.state.seen["00123-2026"].firstSeenAt).toBe(utc);
  expect(await job()).toBe("skipped");
  expect(request).toHaveBeenCalledTimes(2);
});

it("pause while reading discards results and a crashed slot shows interrupted without duplicate fetch or backfill", async () => {
  const store = new MemoryStore();
  let now = utc;
  const request = vi.fn<typeof fetch>(async () => {
    const before = await store.read();
    await store.compareAndSet(before.version, { ...before, enabled: false, version: before.version + 1 });
    return fakeJson(input([row]));
  });
  const job = makeCivilianTedRunner({ store, permitted: () => true, buyers, now: () => now, request });
  expect(await job()).toBe("recorded");
  expect(store.state.history[0]).toMatchObject({ status: "failed", failureCode: "paused" });
  expect(store.state.opportunities).toEqual([]);
  expect(store.state.seen).toEqual({});
  store.state = { ...store.state, enabled: true, history: [{ ...store.state.history[0], status: "running", finishedAt: null }] };
  now += 6 * 60_000;
  expect(tedHistory(store.state, now)[0]).toMatchObject({ status: "failed", failureCode: "interrupted" });
  expect(await job()).toBe("skipped");
  now += 3 * DAY_MS;
  expect(await job()).toBe("recorded");
  expect(request).toHaveBeenCalledTimes(2);
  expect(store.state.history).toHaveLength(2);
});
