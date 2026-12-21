import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { AgricultureTedAlertBell } from "./AdminAgricultureTedAlerts";
import { armTedSound, muteTedSound, playTedAlertOnce, tedAlertAdvance, testTedSound } from "./agriculture-ted-alert-sound";

const audio = vi.hoisted(() => ({ unlock: vi.fn(async () => true), play: vi.fn(() => true), ready: vi.fn(() => true) }));
vi.mock("./mailbox-alerts-sound", () => ({
  unlockMailboxSound: audio.unlock, playMailboxSound: audio.play, mailboxSoundReady: audio.ready,
  supportsMailboxSound: () => true,
}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

test("only a strictly newer confirmed batch plays, not first render, repeat, zero, rollback or malformed", () => {
  expect(tedAlertAdvance(undefined, 3, 100)).toEqual({ previous: 100, play: false });
  expect(tedAlertAdvance(100, 3, 100)).toEqual({ previous: 100, play: false });
  expect(tedAlertAdvance(100, 2, 99)).toEqual({ previous: 100, play: false });
  expect(tedAlertAdvance(100, 0, 100)).toEqual({ previous: 100, play: false });
  expect(tedAlertAdvance(100, 2, 101)).toEqual({ previous: 101, play: true });
  expect(tedAlertAdvance(100, -1, 102)).toEqual({ previous: 100, play: false });
});

test("gesture arms sound; a locked watermark suppresses duplicate attempts; hidden and mute remain silent", async () => {
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
  });
  const doc = { visibilityState: "visible" };
  vi.stubGlobal("document", doc);
  let tail = Promise.resolve();
  vi.stubGlobal("navigator", { locks: { request: (_key: string, action: () => boolean) => {
    const claim = tail.then(action);
    tail = claim.then(() => {});
    return claim;
  } } });
  expect(await playTedAlertOnce("fixture", 100)).toBe(false);
  expect(audio.unlock).not.toHaveBeenCalled();
  expect(await armTedSound("fixture")).toBe(true);
  expect(await Promise.all([playTedAlertOnce("fixture", 101), playTedAlertOnce("fixture", 101)])).toEqual([true, false]);
  expect(audio.play).toHaveBeenCalledExactlyOnceWith("priority");
  doc.visibilityState = "hidden";
  expect(await playTedAlertOnce("fixture", 102)).toBe(false);
  doc.visibilityState = "visible";
  muteTedSound("fixture");
  expect(await playTedAlertOnce("fixture", 103)).toBe(false);
  expect(await testTedSound()).toBe(true);
  expect(audio.play).toHaveBeenCalledTimes(2);
});

test("the real toolbar entry keeps prior unacknowledged notices visible, and distinguishes quiet/failure", () => {
  const props = { adminId: "offline", markSeen: vi.fn() };
  const present = renderToStaticMarkup(<AgricultureTedAlertBell {...props} signal={{ count: 3, latest: 100 }}/>);
  expect(present).toContain("Alertes TED · agriculture civile");
  expect(present).toContain("Nouveaux avis TED à examiner : 3");
  expect(present).toContain("Marquer ces alertes comme lues");
  expect(present).toContain('href="/admin/integrations?tab=agriculture"');
  expect(present).not.toContain("mailto:");
  const empty = renderToStaticMarkup(<AgricultureTedAlertBell {...props} signal={{ count: 0, latest: 100 }}/>);
  expect(empty).toContain("Aucun nouvel avis TED à examiner.");
  expect(empty).not.toContain("Marquer ces alertes comme lues");
  const failed = renderToStaticMarkup(<AgricultureTedAlertBell {...props} signal={{ count: 3, latest: 100 }} failed/>);
  expect(failed).toContain("Impossible de vérifier les alertes.");
  expect(failed).not.toContain("Marquer ces alertes comme lues");
  expect(audio.play).not.toHaveBeenCalled();
});
