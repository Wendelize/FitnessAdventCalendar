// Every sound in the app, made on the fly with Web Audio: chiptune square-wave notes to match the
// pixel art, and filtered noise for snow. Nothing to download.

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

// A second of white noise, made once and looped where more is needed.
let noise = null;
function noiseBuffer(ctx) {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return noise;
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

// Shuffling the order: a scramble of random notes, landing on a high one.
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
export function shuffleSound() {
  const ctx = audioContext();
  if (!ctx) return;
  let last = -1;
  for (let i = 0; i < 9; i += 1) {
    const pick = (last + 1 + Math.floor(Math.random() * (SCALE.length - 1))) % SCALE.length; // never the same twice running
    last = pick;
    note(ctx, SCALE[pick], { at: i * 0.04, length: 0.05, volume: 0.06 });
  }
  note(ctx, 1568, { at: 0.38, length: 0.16, volume: 0.07 });
}

// Back in calendar order: the same notes, now in order, up the scale.
export function sortSound() {
  const ctx = audioContext();
  if (!ctx) return;
  SCALE.forEach((freq, i) => note(ctx, freq, { at: i * 0.04, length: 0.06, volume: 0.06 }));
}

// A move put down in a new place: a quick high-low "plip-plop".
export function placeSound() {
  const ctx = audioContext();
  if (!ctx) return;
  note(ctx, 988, { length: 0.06, volume: 0.07 });
  note(ctx, 659, { at: 0.07, length: 0.1, volume: 0.07 });
}

// Workout done: a rising fanfare onto a held chord, with a bass under it.
export function fanfare() {
  const ctx = audioContext();
  if (!ctx) return;
  const melody = [[392, 0], [523, 0.1], [659, 0.2], [784, 0.3], [659, 0.45], [784, 0.55]];
  melody.forEach(([freq, at]) => note(ctx, freq, { at, length: 0.12, volume: 0.08 }));
  [1047, 1319, 1568].forEach((freq) => note(ctx, freq, { at: 0.7, length: 0.9, volume: 0.05 }));
  [[131, 0], [196, 0.3], [262, 0.7]].forEach(([freq, at]) => note(ctx, freq, { at, length: at < 0.7 ? 0.28 : 0.9, volume: 0.18, type: "triangle" }));
}

// Santa skiing down to the next gift, `ms` long: a whoosh of snow that swells as he picks up speed
// and fades as he slows (his speed rises and falls in a straight line, see Santa.jsx), carving
// left and right, with a shake of sleigh bells as he sets off. Plays only if the audio is already
// open (from the workout just done). Gives back a function that stops it early.
export function skiSound(ms) {
  const ctx = audioContext({ open: false });
  if (!ctx || ctx.state !== "running") return () => {};
  const t = ctx.currentTime, mid = t + ms / 2000, end = t + ms / 1000;

  const snow = ctx.createBufferSource();
  snow.buffer = noiseBuffer(ctx);
  snow.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.linearRampToValueAtTime(1500, mid);
  filter.frequency.linearRampToValueAtTime(500, end);
  const carve = ctx.createOscillator(), carveDepth = ctx.createGain();
  carve.frequency.value = 1.5;
  carveDepth.gain.value = 250;
  carve.connect(carveDepth).connect(filter.frequency);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.16, mid);
  gain.gain.linearRampToValueAtTime(0.0001, end);
  snow.connect(filter).connect(gain).connect(ctx.destination);
  snow.start(t);
  carve.start(t);
  snow.stop(end + 0.05);
  carve.stop(end + 0.05);

  for (let i = 0; i < 8; i += 1) {
    note(ctx, 2300 + Math.random() * 900, { at: (i < 4 ? 0 : 0.22) + (i % 4) * 0.03 + Math.random() * 0.015, length: 0.09, volume: 0.025, type: "triangle" });
  }

  return () => {
    try {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.1);
      snow.stop(now + 0.12);
      carve.stop(now + 0.12);
    } catch { /* already over */ }
  };
}
