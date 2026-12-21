let context: AudioContext | undefined;

export function supportsMailboxSound() {
  return typeof window !== "undefined" &&
    Boolean(window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
}

// Only invoked directly from the user's activation click, not from a check.
export async function unlockMailboxSound() {
  if (!supportsMailboxSound()) return false;
  try {
    const Ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    context ??= new Ctor();
    if (context.state !== "running") await context.resume();
    return context.state === "running";
  } catch {
    return false;
  }
}

export function mailboxSoundReady() { return context?.state === "running"; }

// Do not resume or queue any sound from an asynchronous notification if
// the browser has suspended audio; a fresh explicit gesture is required.
export function playMailboxSound(pattern: "mailbox" | "priority" = "mailbox") {
  const audio = context;
  if (!audio || audio.state !== "running" || document.visibilityState !== "visible") return false;
  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + 0.01;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(720, start);
    oscillator.frequency.setValueAtTime(950, start + 0.09);
    if (pattern === "priority") {
      oscillator.frequency.setValueAtTime(710, start);
      oscillator.frequency.setValueAtTime(920, start + 0.18);
      oscillator.frequency.setValueAtTime(810, start + 0.34);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(pattern === "priority" ? 0.24 : 0.12, start + (pattern === "priority" ? 0.025 : 0.02));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (pattern === "priority" ? 0.62 : 0.21));
    oscillator.connect(gain).connect(audio.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(start);
    oscillator.stop(start + (pattern === "priority" ? 0.64 : 0.22));
    return true;
  } catch {
    return false;
  }
}
