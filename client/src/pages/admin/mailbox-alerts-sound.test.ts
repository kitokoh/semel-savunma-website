import { afterEach, expect, test, vi } from "vitest";

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

test("never starts the audio engine without an activation gesture or plays in a hidden tab", async () => {
  const start = vi.fn();
  const disconnect = vi.fn();
  const ramp = vi.fn();
  const connect = vi.fn();
  class Audio {
    static instances = 0;
    static resumes = 0;
    state = "suspended";
    currentTime = 0;
    destination = {};
    constructor() { Audio.instances++; }
    async resume() { Audio.resumes++; this.state = "running"; }
    createOscillator() {
      return { type: "", frequency: { setValueAtTime: vi.fn() }, connect, start, stop: vi.fn(), disconnect };
    }
    createGain() {
      return { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: ramp }, connect, disconnect };
    }
  }
  connect.mockImplementation(() => ({ connect }));
  const view = { visibilityState: "visible" };
  vi.stubGlobal("window", { AudioContext: Audio });
  vi.stubGlobal("document", view);
  const { mailboxSoundReady, unlockMailboxSound, playMailboxSound } = await import("./mailbox-alerts-sound");
  expect(playMailboxSound()).toBe(false);
  expect(Audio.instances).toBe(0);
  expect(await unlockMailboxSound()).toBe(true);
  expect(mailboxSoundReady()).toBe(true);
  expect(Audio.resumes).toBe(1);
  view.visibilityState = "hidden";
  expect(playMailboxSound()).toBe(false);
  expect(start).not.toHaveBeenCalled();
  view.visibilityState = "visible";
  expect(playMailboxSound()).toBe(true);
  expect(start).toHaveBeenCalledOnce();
  expect(Audio.resumes).toBe(1);
});
