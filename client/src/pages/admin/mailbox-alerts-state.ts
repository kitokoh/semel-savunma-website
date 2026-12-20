export type InboxCounts = { info: number; contact: number };
export type InboxSignal = { generation: number } & InboxCounts;
type Snapshot = { generation: number; seen: InboxCounts; observed: InboxCounts };
const boxes = ["info", "contact"] as const;

function isCounts(value: unknown): value is InboxCounts {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return boxes.every(box => Number.isSafeInteger(record[box]) && Number(record[box]) >= 0);
}

export function readAlertSnapshot(storage: Pick<Storage, "getItem">, key: string): Snapshot | null {
  try {
    const result = JSON.parse(storage.getItem(key) ?? "null");
    if (result && Number.isSafeInteger(result.generation) && result.generation >= 0 && isCounts(result.seen) && isCounts(result.observed)
      && boxes.every(box => result.observed[box] >= result.seen[box])) return result;
  } catch {
    // Storage can be disabled or an old preference may be malformed.
  }
  return null;
}

export function writeAlertSnapshot(storage: Pick<Storage, "setItem">, key: string, snapshot: Snapshot) {
  try { storage.setItem(key, JSON.stringify(snapshot)); } catch { /* optional local persistence */ }
}

// Silence initial loads and re-baseline if the bridge's backing volume is
// reset. Multiple arrivals in one sample form a single notification batch.
export function sampleInbox(current: InboxSignal, previous: Snapshot | null, listen: boolean) {
  const { generation, info, contact } = current;
  const next: Snapshot = { generation, seen: { info, contact }, observed: { info, contact } };
  const unread: InboxCounts = { info: 0, contact: 0 };
  let arrived = 0;
  if (previous && previous.generation > generation) {
    // Another tab has already sampled the successor to the restored bridge.
    return { next: previous, unread: { info: previous.observed.info - previous.seen.info,
      contact: previous.observed.contact - previous.seen.contact }, arrived: 0 };
  }
  if (previous && previous.generation === generation) for (const box of boxes) {
    const before = Math.max(previous.observed[box], previous.seen[box]);
    next.observed[box] = Math.max(current[box], before);
    next.seen[box] = previous.seen[box];
    unread[box] = next.observed[box] - next.seen[box];
    if (listen) arrived += next.observed[box] - before;
  }
  return { next, unread, arrived };
}
