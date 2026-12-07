// Every sound in the app, made on the fly with Web Audio: chiptune square-wave notes to match the
// pixel art. Nothing to download.

// One AudioContext, opened on a tap (browsers only allow sound after one) and reused.
// With `open: false` it only hands back a context that already exists: for sounds that play
// without a tap (Santa skiing), which would otherwise open one the browser keeps muted.
let audio = null;
export function audioContext({ open = true } = {}) {
  if (!audio && !open) return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    audio ??= new AudioCtx();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  } catch { return null; }
  return audio;
}

const SOUND_KEY = "fitness-advent-sound";
export function readSound() {
  try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; }
}
export function writeSound(on) {
  try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* private mode: just this session */ }
}

// One note: `at` seconds from now, `length` long, fading out over its last part.
function note(ctx, freq, { at = 0, length = 0.12, volume = 0.07, type = "square" } = {}) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.setValueAtTime(volume, t + length * 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.01);
}

// Beeps: "tick" is the wheel's click as it spins past a slice; "count" ticks off the last three
// seconds before a move starts (loud, the phone is usually on the floor); "go" is the rising pair
// when it does.
export function beep(kind) {
  const ctx = audioContext();
  if (!ctx) return;
  if (kind === "go") {
    note(ctx, 660, { length: 0.16, volume: 0.22 });
    note(ctx, 990, { at: 0.14, length: 0.22, volume: 0.22 });
  } else if (kind === "count") {
    note(ctx, 440, { length: 0.2, volume: 0.22 });
  } else {
    note(ctx, 440);
  }
}
