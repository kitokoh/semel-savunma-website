import { describe, expect, it } from "vitest";
import { readAlertSnapshot, sampleInbox } from "./mailbox-alerts-state";

describe("admin inbox badge and sound", () => {
  const initial = { generation: 123, info: 9, contact: 10 };
  const arriving = { generation: 123, info: 11, contact: 10 };
  it("does not surface old arrivals on the first load", () => {
    expect(sampleInbox(initial, null, true)).toEqual({
      next: { generation: 123, seen: { info: 9, contact: 10 }, observed: { info: 9, contact: 10 } },
      unread: { info: 0, contact: 0 }, arrived: 0,
    });
  });
  it("alerts only once for changes, even when polls are delivered out of order", () => {
    const first = sampleInbox(initial, null, false).next;
    const next = sampleInbox(arriving, first, true);
    expect(next).toMatchObject({ arrived: 2, unread: { info: 2, contact: 0 } });
    const stale = sampleInbox(initial, next.next, true);
    expect(stale).toMatchObject({ arrived: 0, unread: { info: 2, contact: 0 }, next: next.next });
    expect(sampleInbox(arriving, stale.next, true).arrived).toBe(0);
  });
  it("retains a visual unread count without ringing on reload and re-baselines after replacement", () => {
    const first = sampleInbox(initial, null, false).next;
    const reload = sampleInbox(arriving, first, false);
    expect(reload).toMatchObject({ arrived: 0, unread: { info: 2, contact: 0 } });
    const replacement = sampleInbox({ generation: 124, info: 1, contact: 0 }, reload.next, true);
    expect(replacement).toMatchObject({ arrived: 0, unread: { info: 0, contact: 0 } });
    expect(sampleInbox(initial, replacement.next, true).next).toEqual(replacement.next);
  });
  it("does not trust malformed or inaccessible browser storage", () => {
    expect(readAlertSnapshot({ getItem: () => '{"generation":1,"seen":{"info":"x"}}' }, "a")).toBeNull();
    expect(readAlertSnapshot({ getItem: () => { throw new Error("denied"); } }, "a")).toBeNull();
  });
});
