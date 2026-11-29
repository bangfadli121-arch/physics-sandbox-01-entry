// audio.js — tiny WebAudio sound effects, synthesised on the fly.
// No audio files are shipped: every thud, clack, boom and chime is an
// oscillator / noise burst built here, so the game stays fully offline.

/** makeSoundEngine — lazily creates the AudioContext on first user gesture. */
export function makeSoundEngine() {
  return {
    ctx: null,
    enabled: true,
    master: 0.5,
  };
}

function ensureContext(engine) {
  if (engine.ctx) return engine.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    engine.ctx = new Ctx();
  } catch {
    return null;
  }
  return engine.ctx;
}

/** unlockAudio — call from a pointer/key gesture so the browser allows sound. */
export function unlockAudio(engine) {
  const ctx = ensureContext(engine);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** playThud — a low filtered thump for a hard impact; `speed` sets volume. */
export function playThud(engine, speed) {
  if (!engine.enabled) return;
  const ctx = ensureContext(engine);
  if (!ctx) return;
  const volume = Math.min(0.6, speed / 900);
  if (volume < 0.05) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120 + Math.random() * 40, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
  gain.gain.setValueAtTime(volume * engine.master, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.18);
  playNoiseBurst(engine, t, volume * 0.5, 900);
}

function playNoiseBurst(engine, t, volume, cutoff) {
  const ctx = engine.ctx;
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * 0.08);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume * engine.master, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

/** playClack — a short wooden knock for light plank contacts. */
export function playClack(engine) {
  if (!engine.enabled) return;
  const ctx = ensureContext(engine);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520 + Math.random() * 160, t);
  osc.frequency.exponentialRampToValueAtTime(220, t + 0.06);
  gain.gain.setValueAtTime(0.12 * engine.master, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.08);
}

/** playBoom — the deep blast of a bomb, with a noise tail. */
export function playBoom(engine) {
  if (!engine.enabled) return;
  const ctx = ensureContext(engine);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160, t);
  osc.frequency.exponentialRampToValueAtTime(32, t + 0.5);
  gain.gain.setValueAtTime(0.7 * engine.master, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.6);
  playNoiseBurst(engine, t, 0.5, 500);
}

/** playPop — a soft pop when a part is spawned or a rope is cut. */
export function playPop(engine) {
  if (!engine.enabled) return;
  const ctx = ensureContext(engine);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, t);
  osc.frequency.exponentialRampToValueAtTime(660, t + 0.07);
  gain.gain.setValueAtTime(0.15 * engine.master, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.1);
}

/** playChime — a bright two-note chime when a challenge is cleared. */
export function playChime(engine) {
  if (!engine.enabled) return;
  const ctx = ensureContext(engine);
  if (!ctx) return;
  const t = ctx.currentTime;
  [523, 784].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const start = t + i * 0.12;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25 * engine.master, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(start + 0.55);
  });
}
