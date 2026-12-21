import { useEffect, useSyncExternalStore } from "react";
import { mailboxSoundReady, playMailboxSound, unlockMailboxSound } from "./mailbox-alerts-sound";

type SoundSetting = { wanted: boolean; armed: boolean };
const off: SoundSetting = { wanted: false, armed: false };
const settings = new Map<string, SoundSetting>();
const listeners = new Set<() => void>();
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function update(id: string, next: SoundSetting) {
  const old = settings.get(id) ?? off;
  if (old.wanted === next.wanted && old.armed === next.armed) return;
  settings.set(id, next);
  for (const listener of listeners) listener();
}
const soundKey = (id: string) => `semel.admin.agriculture-ted-alerts.${id}.sound`;
const heardKey = (id: string) => `semel.admin.agriculture-ted-alerts.${id}.heard`;

export function supportsTedAutoSound() {
  return typeof navigator !== "undefined" && typeof navigator.locks?.request === "function";
}

export function useTedSound(id: string) {
  const snapshot = useSyncExternalStore(subscribe, () => settings.get(id) ?? off, () => off);
  useEffect(() => {
    function sync() {
      try {
        const wanted = localStorage.getItem(soundKey(id)) === "on";
        update(id, { wanted, armed: wanted && (settings.get(id)?.armed ?? false) });
      } catch { /* no persistent preference in this browser context */ }
    }
    const onStorage = (event: StorageEvent) => { if (event.key === soundKey(id) || event.key === null) sync(); };
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [id]);
  return snapshot;
}

export async function armTedSound(id: string) {
  if (!supportsTedAutoSound() || !await unlockMailboxSound()) return false;
  try {
    localStorage.setItem(soundKey(id), "on");
    update(id, { wanted: true, armed: true });
    return true;
  } catch { return false; }
}
export function muteTedSound(id: string) {
  update(id, off);
  try { localStorage.removeItem(soundKey(id)); } catch { /* runtime is muted regardless */ }
}
export async function testTedSound() {
  return await unlockMailboxSound() && playMailboxSound("priority");
}

export function tedAlertAdvance(previous: number | undefined, count: number, latest: number) {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(latest) || latest < 0) return { previous, play: false };
  if (previous === undefined) return { previous: latest, play: false };
  return { previous: Math.max(previous, latest), play: count > 0 && latest > previous };
}

/** Shared browser lock + durable watermark: one chime per newly observed batch, not per tab. */
export async function playTedAlertOnce(id: string, latest: number) {
  if (!supportsTedAutoSound() || !Number.isSafeInteger(latest) || latest <= 0 ||
      !settings.get(id)?.armed || document.visibilityState !== "visible") return false;
  try {
    return await navigator.locks.request(heardKey(id), () => {
      if (!settings.get(id)?.armed || document.visibilityState !== "visible" || !mailboxSoundReady()) return false;
      const raw = localStorage.getItem(heardKey(id));
      if (raw !== null && (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw)) || latest <= Number(raw))) return false;
      // Claim before playing; no duplicate on audio failure or the next render.
      localStorage.setItem(heardKey(id), String(latest));
      return playMailboxSound("priority");
    });
  } catch { return false; }
}
