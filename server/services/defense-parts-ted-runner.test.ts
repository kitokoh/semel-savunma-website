import { describe, expect, it } from "vitest";
import {
  EMPTY_DEFENSE_STATE, makeDefenseTedRunner, nextDefenseRunAt, defenseHistory,
  type DefenseState, type DefenseStore,
} from "./defense-parts-ted-runner";
import type { VerifiedDefenseBuyer } from "./defense-parts-ted";

const BUYERS: readonly VerifiedDefenseBuyer[] = [{ registryId: "123456789", country: "FRA" }];
// Lundi 21 décembre 2026, 05:00 heure d'Istanbul (02:00 UTC).
const MONDAY_0500 = Date.UTC(2026, 11, 21, 2, 0, 0);
const TUESDAY_0400 = Date.UTC(2026, 11, 22, 1, 0, 0);

function memoryStore(initial: DefenseState = EMPTY_DEFENSE_STATE) {
  let state = initial;
  const store: DefenseStore = {
    async read() { return state; },
    async compareAndSet(expectedVersion, update) {
      if (state.version !== expectedVersion) return false;
      state = update;
      return true;
    },
  };
  return { store, get: () => state };
}

const response = (notices: unknown[]) => new Response(
  JSON.stringify({ totalNoticeCount: notices.length, notices, timedOut: false }),
  { status: 200, headers: { "content-type": "application/json" } },
);

const notice = (over: Record<string, unknown> = {}) => ({
  "publication-number": "123456-2026",
  "buyer-identifier": "123456789",
  "buyer-country": "FRA",
  "classification-cpv": ["35000000"],
  "notice-type": "cn-standard",
  "deadline-receipt-tender-date-lot": "2027-01-15",
  "notice-title": { en: "Defense spare parts" },
  nsn: ["2530-01-412-7788"],
  ...over,
});

describe("makeDefenseTedRunner", () => {
  it("reste inerte sans acheteur vérifié", async () => {
    const { store } = memoryStore();
    const run = makeDefenseTedRunner({ store, permitted: () => true, now: () => MONDAY_0500, buyers: [] });
    expect(await run()).toBe("skipped");
  });

  it("ne démarre pas avant 05:00 heure d'Istanbul", async () => {
    const { store } = memoryStore({ ...EMPTY_DEFENSE_STATE, enabled: true });
    const run = makeDefenseTedRunner({ store, permitted: () => true, now: () => TUESDAY_0400, buyers: BUYERS });
    expect(await run()).toBe("skipped");
  });

  it("enregistre les avis retenus avec leur NSN", async () => {
    const { store, get } = memoryStore({ ...EMPTY_DEFENSE_STATE, enabled: true });
    const run = makeDefenseTedRunner({
      store, permitted: () => true, now: () => MONDAY_0500, buyers: BUYERS,
      request: (async () => response([notice()])) as unknown as typeof fetch,
    });
    expect(await run()).toBe("recorded");
    expect(get().history[0]).toMatchObject({ status: "found", count: 1, newCount: 1 });
    expect(get().opportunities[0]).toMatchObject({ publicationNumber: "123456-2026", nsn: ["2530-01-412-7788"] });
  });

  it("ne rejoue pas le même jour et respecte le plafond de 20 avis", async () => {
    const { store } = memoryStore({ ...EMPTY_DEFENSE_STATE, enabled: true });
    const run = makeDefenseTedRunner({
      store, permitted: () => true, now: () => MONDAY_0500, buyers: BUYERS,
      request: (async () => response([notice()])) as unknown as typeof fetch,
    });
    expect(await run()).toBe("recorded");
    expect(await run()).toBe("skipped");
    const tooMany = Array.from({ length: 21 }, (_, i) => notice({ "publication-number": (100000 + i) + "-2026" }));
    const { store: s2, get: g2 } = memoryStore({ ...EMPTY_DEFENSE_STATE, enabled: true });
    const run2 = makeDefenseTedRunner({
      store: s2, permitted: () => true, now: () => MONDAY_0500, buyers: BUYERS,
      request: (async () => response(tooMany)) as unknown as typeof fetch,
    });
    expect(await run2()).toBe("recorded");
    expect(g2().history[0]).toMatchObject({ status: "failed", failureCode: "truncated" });
  });

  it("annule la publication si le réglage est coupé pendant la requête", async () => {
    const { store, get } = memoryStore({ ...EMPTY_DEFENSE_STATE, enabled: true });
    const run = makeDefenseTedRunner({
      store, permitted: () => true, now: () => MONDAY_0500, buyers: BUYERS,
      request: (async () => {
        await store.compareAndSet(get().version, { ...get(), enabled: false, version: get().version + 1 });
        return response([notice()]);
      }) as unknown as typeof fetch,
    });
    expect(await run()).toBe("recorded");
    expect(get().history[0]).toMatchObject({ status: "failed", failureCode: "paused" });
  });

  it("calcule le prochain passage sur un jour ouvré", () => {
    const next = nextDefenseRunAt({ ...EMPTY_DEFENSE_STATE, enabled: true }, MONDAY_0500);
    expect(next).not.toBeNull();
    expect(new Date(next!).getUTCDay()).toBeGreaterThanOrEqual(1);
    expect(new Date(next!).getUTCDay()).toBeLessThanOrEqual(5);
  });

  it("marque une exécution interrompue comme échec", () => {
    const state: DefenseState = {
      ...EMPTY_DEFENSE_STATE,
      history: [{ day: "2026-12-21", startedAt: 1000, finishedAt: null, status: "running",
        count: 0, sourceCount: null, newCount: 0, failureCode: null }],
    };
    expect(defenseHistory(state, 1000 + 10 * 60_000)[0]).toMatchObject({ status: "failed", failureCode: "interrupted" });
  });
});
