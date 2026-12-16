/**
 * Retours sonores de l'interface.
 *
 * Pourquoi des sons synthétisés et pas des fichiers : un site de défense doit
 * rester léger et sans dépendance réseau sur des postes parfois isolés. Trois
 * tonalités courtes, dessinées en Web Audio, suffisent — et le timbre peut
 * suivre la charte (aigus pour l'action, grave pour l'avertissement).
 *
 * Où ils sonnent (choix éditorial, pas décoratif) :
 *   • `tap`   — navigation : changement de page, ouverture d'un menu, filtre
 *               appliqué. Un clic discret, très court, qui confirme le geste.
 *   • `ok`    — réussite : formulaire envoyé, copie d'un lien, article publié
 *               depuis l'admin. Deux notes montantes.
 *   • `error` — échec : champ invalide, envoi refusé. Une note descendante.
 *   • `toggle`— préférence changée (sons, langue, favori).
 *
 * Le son n'est JAMAIS activé par défaut : la politique de consentement du site
 * (bannière cookies) interdit de déclencher de l'audio sans accord. La
 * préférence est donc une clé `localStorage` que le visiteur active depuis le
 * pied de page, et `prefers-reduced-motion` n'a pas d'effet ici (le son n'est
 * pas un mouvement).
 */

const STORAGE_KEY = "mes.sound";
const VOLUME = 0.16;

export type SoundName = "tap" | "ok" | "error" | "toggle";

/** Notes de chaque retour : [fréquence Hz, durée s, type d'onde]. */
const RECIPES: Record<SoundName, [number, number, OscillatorType][]> = {
  tap: [[880, 0.045, "triangle"]],
  ok: [
    [660, 0.07, "sine"],
    [990, 0.09, "sine"],
  ],
  error: [
    [330, 0.09, "sawtooth"],
    [220, 0.12, "sawtooth"],
  ],
  toggle: [[520, 0.05, "triangle"]],
};

let enabled = false;
let ctx: AudioContext | null = null;
const listeners = new Set<(on: boolean) => void>();

function read(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

enabled = read();

/** Vrai si le visiteur a activé les sons. */
export function soundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* mode privé : la préférence ne persiste pas, le son reste ponctuel */
  }
  if (on) play("toggle");
  for (const l of listeners) l(on);
}

export function onSoundChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Contexte audio partagé, créé au premier son (les navigateurs l'exigent). */
function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Joue un retour sonore. Ne fait rien si le visiteur ne les a pas activés, ou
 * si le navigateur refuse le contexte audio (autoplay, appareil muet) : un son
 * manquant ne doit jamais casser une action.
 */
export function play(name: SoundName) {
  if (!enabled) return;
  const audio = context();
  if (!audio) return;
  // Un contexte suspendu (onglet en arrière-plan) se relance au geste.
  if (audio.state === "suspended") void audio.resume();
  let start = audio.currentTime + 0.01;
  for (const [freq, duration, type] of RECIPES[name]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    // Enveloppe courte : attaque douce, extinction nette — sans « clic ».
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(VOLUME, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
    start += duration;
  }
}

/** Retour de navigation, branché une fois sur les clics de lien. */
export function installNavigationSounds(): () => void {
  if (typeof document === "undefined") return () => {};
  const onClick = (event: MouseEvent) => {
    if (!enabled) return;
    const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!target) return;
    const href = target.getAttribute("href") ?? "";
    if (!href || href.startsWith("#") || target.getAttribute("download") !== null) return;
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
    play("tap");
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
