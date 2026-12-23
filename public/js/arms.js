// GRAVETREAD arms: what every gun, passive arm and ability sounds like. Synthesised by the recipes below, nothing recorded.
// ARMS[key] = { fire, travel?, bounce?, hit?, load?, loop? } for GUNS, { work, ready } for PASSIVES, and procession, ram, slip, burrow, pair.
// A cue is { name, takes, vol, send, at?, grain? }: name is the baked sound (foley.js), at = seconds after the event.
import { SR, op, ring, hiss, sheet, stone, bubble, rip, blast, fall, swell, seam, shelve } from './foley.js';
import { GUNS, PASSIVES } from './items.js';

const TAU = Math.PI * 2;
// ------------------------------------------------------------------ further building blocks
/** A sounding pipe or string: harmonics `amps` of f (number or function of time), with its own envelope. */
function pipe(d, at, dur, f, amps, a, { vib = 0, hz = 5 } = {}) {
  const T = new Float32Array(1025); let m = 0; const F = typeof f === 'function' ? f : () => f;
  op(() => {
    for (let i = 0; i <= 1024; i++) { amps.forEach((h, k) => { T[i] += h * Math.sin(TAU * i / 1024 * (k + 1)); }); m = Math.max(m, Math.abs(T[i])); }
    const i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(dur * SR)); let ph = 0, w = 0, g = 0;
    for (let i = 0; i < n; i++) {
      if (i % 16 === 0) { const t = i / SR; w = F(t) * (1 + vib * Math.sin(TAU * hz * t)) / SR; g = a(t) / m; }
      ph += w; if (ph >= 1) ph -= 1;
      const x = ph * 1024, k = x | 0; d[i0 + i] += g * (T[k] + (T[k + 1] - T[k]) * (x - k));
    }
  });
}
const saw = (n, p = 1) => Array.from({ length: n }, (_, i) => (i + 1) ** -p), ORGAN = [1, 0.12, 0.6, 0.06, 0.34, 0.04, 0.2, 0, 0.1];
/** The edge of a shot: a few milliseconds of bright noise. */
const snap = (d, at, r, f, a, tau = 0.004) => hiss(d, at, tau * 10, r, { type: 'hp', f, q: 0.8, a: fall(a, tau, 0.0002) });
/** One small link of chain or loose fitting. */
const link = (d, at, r, f, a, tau = 0.018) => { ring(d, at, f, a, tau, 0.99); ring(d, at, f * 1.47, a * 0.7, tau * 0.7, 0.99); ring(d, at, f * 2.56, a * 0.45, tau * 0.5); hiss(d, at, 0.012, r, { f: f * 2, q: 1, a: fall(a * 0.8, 0.002, 0.0003) }); };
const thump = (d, at, f0, f1, a, tau, drive = 1.6) => op(() => {
  let ph = 0; const i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(tau * 6 * SR));
  for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * 32)) / SR; d[i0 + i] += a * Math.tanh(drive * Math.sin(ph)) * Math.min(1, t / 0.0015) * Math.exp(-t / tau); }
});
/** Bellows-blown choir: buzzing cords through two moving formants. */
function voices(d, at, dur, r, freqs, rise, env, [f1, f2]) {
  const x = new Float32Array(Math.floor(dur * SR));
  freqs.forEach((f, k) => pipe(x, 0, dur, t => f * (1 + (rise - 1) * (t / dur) ** 1.4), saw(9, 0.8), () => 0.5, { vib: 0.007, hz: 4.6 + k * 0.7 }));
  hiss(d, at, dur, r, { f: t => f1 * (1 + 0.35 * t / dur), q: 4, a: t => 4 * env(t), src: x }); hiss(d, at, dur, r, { f: f2, q: 6, a: t => 2.6 * env(t), src: x });
}

// ------------------------------------------------------------------ the recipes: [takes, seconds, loudness, fill(d, rnd, take)]
const R = {
  // Mourner: iron, heavy, dry. A door slammed under water and the breech falling to.
  'mourner.fire': [4, 0.5, 0.17, (d, r, i) => { const m = [1, 0.95, 1.05, 0.98][i];
    snap(d, 0, r, 700, 1.2, 0.004); thump(d, 0, 172 * m, 49 * m, 1.3, 0.085, 3); hiss(d, 0, 0.2, r, { type: 'lp', f: t => 1700 * Math.exp(-t * 24) + 200, q: 0.8, a: fall(2.6, 0.034) }); hiss(d, 0, 0.12, r, { f: 760, q: 1, a: fall(1.4, 0.018, 0.0006) });
    ring(d, 0.002, 233 * m, 0.7, 0.042, 0.9); ring(d, 0.002, 367 * m, 0.6, 0.032, 0.92); ring(d, 0.002, 588 * m, 0.4, 0.022, 0.95); stone(d, 0.125 + i * 0.006, r, 330 * m, 0.24); }],
  // Nail: a riveter. Hammer on pin, no body at all, and a spit of compressed air.
  'nail.fire': [4, 0.2, 0.17, (d, r, i) => { const m = [1, 1.06, 0.95, 1.02][i];
    snap(d, 0, r, 800, 0.55, 0.0022); ring(d, 0, 1590 * m, 1.1, 0.011, 0.97); ring(d, 0, 2380 * m, 0.33, 0.008); ring(d, 0, 690 * m, 1.1, 0.008, 0.6);
    snap(d, 0.027, r, 1000, 0.4, 0.0018); ring(d, 0.027, 1420 * m, 0.45, 0.008); hiss(d, 0.034, 0.12, r, { f: 1900 - i * 100, q: 1.8, a: fall(0.18, 0.024, 0.006) }); }],
  'nail.hit': [2, 0.18, 0.1, (d, r, i) => { snap(d, 0, r, 1400, 1, 0.002); ring(d, 0, 2150 + i * 160, 0.7, 0.03, 0.995); ring(d, 0, 3380, 0.25, 0.02); stone(d, 0.004, r, 700, 0.5); }],
  // Scatter: three ragged slaps and a handful of shot rolling out of the pan.
  'scatter.fire': [4, 0.55, 0.17, (d, r, i) => {
    [0, 0.024 + i * 0.002, 0.055 + r() * 0.006].forEach((t, k) => { hiss(d, t, 0.12, r, { f: 1050 - k * 170, q: 0.7, a: fall(1.9 - k * 0.25, 0.016, 0.0004) }); thump(d, t, 230 - k * 20, 105, 0.45, 0.026); });
    for (let k = 0; k < 15; k++) { const t = 0.09 + 0.36 * (k / 15) ** 1.3 + r() * 0.02; ring(d, t, 1300 + r() * 1500, 0.3 * (1 - k / 19), 0.007 + r() * 0.006); hiss(d, t, 0.01, r, { f: 2100, q: 1.4, a: fall(0.4 * (1 - k / 19), 0.002, 0.0003) }); } }],
  'scatter.hit': [2, 0.25, 0.08, (d, r) => { for (let k = 0; k < 6; k++) link(d, k * 0.018 + r() * 0.02, r, 1300 + r() * 900, 0.5 - k * 0.06, 0.01); }],
  // Skipper: a leaf spring let go. The pitch climbs and wobbles; wood behind it.
  'skipper.fire': [4, 0.75, 0.15, (d, r, i) => { const m = [1, 1.07, 0.94, 1.12][i], wob = t => 1 + 0.17 * Math.exp(-t * 5) * Math.sin(TAU * (19 + i) * t);
    pipe(d, 0.004, 0.73, t => 208 * m * (1 + 0.75 * (1 - Math.exp(-t * 6))) * wob(t), [1, 0.25, 0.5, 0.08, 0.12], fall(1.1, 0.15, 0.006)); ring(d, 0, 430 * m, 0.9, 0.02, 0.8); ring(d, 0, 640 * m, 0.45, 0.014, 0.8); hiss(d, 0, 0.05, r, { f: 900, q: 1.2, a: fall(0.4, 0.006, 0.0004) }); }],
  'skipper.bounce': [4, 0.34, 0.1, (d, r, i) => { const m = [1, 1.12, 1.25, 0.9][i]; pipe(d, 0, 0.32, t => 330 * m * (1 + 0.5 * (1 - Math.exp(-t * 14))) * (1 + 0.1 * Math.exp(-t * 9) * Math.sin(TAU * 26 * t)), [1, 0.4, 0.6, 0.1, 0.2], fall(0.8, 0.07)); ring(d, 0, 780 * m, 0.6, 0.015, 0.8); snap(d, 0, r, 900, 0.4, 0.003); }],
  // Censer: a dull chug from a full pot, no attack to speak of, and its chain running after it.
  'censer.fire': [4, 1.15, 0.15, (d, r, i) => {
    thump(d, 0.012, 92, 54, 1.1, 0.12, 1.1); hiss(d, 0, 0.5, r, { type: 'lp', f: t => 330 - 260 * Math.min(1, t * 2.4), q: 1.3, a: fall(2.4, 0.1, 0.035) }); hiss(d, 0.03, 0.4, r, { f: 520, q: 1.3, a: fall(0.5, 0.09, 0.03) });
    let t = 0.1; for (let k = 0; k < 17; k++) { link(d, t, r, [870, 1010, 940, 1130][k % 4] * (0.95 + r() * 0.1), 0.34 * Math.sin(Math.PI * (k + 2) / 20) + 0.06, 0.02); t += 0.034 + 0.0025 * k + r() * 0.016 + (k % 5 === 4 ? 0.02 : 0); } }],
  'censer.hit': [3, 1.2, 0.17, (d, r, i) => { blast(d, 0, r, { f0: 110, f1: 40, tau: 0.13, a: 1, top: 700 }); hiss(d, 0.03, 1.1, r, { f: t => 900 * Math.exp(-t * 1.6) + 300, q: 0.8, a: fall(0.8, 0.22, 0.05) }); for (let k = 0; k < 16; k++) hiss(d, 0.08 + r() * 0.9, 0.02, r, { f: 900 + r() * 1300, q: 2, a: fall(0.8 * r() + 0.2, 0.004, 0.0004) }); sheet(d, 0.01, r, 380 + i * 25, 0.3, 0.06); }],
  // Twin Psalm: two organ pipes a fifth apart, each kicked open by its own barrel.
  'psalm.fire': [4, 1.15, 0.15, (d, r, i) => { const f = [146.8, 138.6, 155.6, 146.8][i], [a, b] = i === 3 ? [1.5, 1] : [1, 1.5];
    [[0, a], [0.085, b]].forEach(([t, m], k) => { hiss(d, t, 0.05, r, { f: 1500, q: 1.1, a: fall(0.6, 0.007, 0.0005) }); thump(d, t, 150, 74, 0.7, 0.035);
      pipe(d, t, 1, 2 * f * m, ORGAN, t2 => 0.55 * Math.min(1, t2 / 0.012) * (t2 < 0.24 ? 1 : Math.exp(-(t2 - 0.24) / 0.15)), { vib: 0.004, hz: 6 + k }); pipe(d, t, 1, 4.01 * f * m, [1, 0.1, 0.4], fall(0.22, 0.14, 0.01)); }); }],
  'psalm.bounce': [2, 0.4, 0.08, (d, r, i) => { for (const m of [1, 1.5]) pipe(d, 0, 0.36, 587 * m * (i ? 1 : 0.94), [1, 0.1, 0.4], fall(0.5, 0.07, 0.003)); snap(d, 0, r, 1000, 0.4, 0.003); }],
  // Long Vigil: a whip crack, then nothing, then the far wall, then the wall behind that.
  'vigil.fire': [3, 2.6, 0.17, (d, r, i) => {
    snap(d, 0, r, 1100, 2.6, 0.0035); hiss(d, 0, 0.09, r, { f: t => 2400 * Math.exp(-t * 30) + 500, q: 0.8, a: fall(1.8, 0.012, 0.0002) }); ring(d, 0, 2900, 0.6, 0.012, 0.35); thump(d, 0.001, 205, 62, 0.8, 0.05);
    [[0.21, 0.42, 1500], [0.3, 0.2, 1100], [0.52, 0.27, 1050], [0.83, 0.17, 760], [1.24, 0.1, 560]].forEach(([t, a, f], k) => { const at = t * (1 + (i - 1) * 0.07) + k * 0.004; hiss(d, at, 0.5, r, { f, q: 0.9, a: fall(a * 1.5, 0.035 + k * 0.022, 0.004 + k * 0.004) }); ring(d, at, 150 - k * 9, a * 0.6, 0.07, 0.8); });
    hiss(d, 0.05, 2.5, r, { type: 'lp', f: t => 900 * Math.exp(-t * 1.1) + 130, q: 0.7, a: fall(0.2, 0.62, 0.1) }); }],
  'vigil.load': [2, 0.62, 0.07, (d, r, i) => { link(d, 0, r, 980, 0.7, 0.02); rip(d, 0.06, 0.13, r, { rate: () => 170, bands: [[1250, 7, 0.7], [2100, 8, 0.5]], a: swell(0.6, 0.09, 0.13) }); link(d, 0.24, r, 760, 0.8, 0.025); link(d, 0.33 + i * 0.02, r, 1500, 0.35, 0.05); stone(d, 0.47, r, 520, 0.8); link(d, 0.47, r, 640, 0.6, 0.03); }],
  // Ash Hose: a lit throat. `loop` breathes for as long as the trigger is held, `fire` lights it, `load` is the breath let go.
  'ashhose.fire': [2, 0.6, 0.13, (d, r) => { link(d, 0, r, 1700, 0.5, 0.01); hiss(d, 0.03, 0.55, r, { type: 'lp', f: t => 260 + 1500 * Math.exp(-((t - 0.07) ** 2) * 160), q: 1, a: swell(1.7, 0.09, 0.55) }); thump(d, 0.05, 70, 95, 0.5, 0.07, 1); }],
  'ashhose_loop': [2, 2.3, 0.14, (d, r, i) => { const lick = t => 0.72 + 0.28 * Math.sin(TAU * 3.5 * t + 1.6 * Math.sin(TAU * (1.5 + i * 0.5) * t));
    hiss(d, 0, 2.3, r, { type: 'lp', f: t => 380 + 260 * lick(t), q: 1.2, a: t => 1.5 * lick(t) }); hiss(d, 0, 2.3, r, { f: t => 900 + 380 * lick(t + 0.1), q: 1, a: t => 0.62 * lick(t) }); hiss(d, 0, 2.3, r, { f: 92, q: 5, a: 1.6 });
    for (let k = 0; k < 40; k++) hiss(d, r() * 2.25, 0.015, r, { f: 1300 + r() * 1700, q: 1.6, a: fall(0.4 + r() * 0.9, 0.0026, 0.0003) }); seam(d, 0.3); }],
  'ashhose.load': [2, 0.55, 0.07, (d, r) => { hiss(d, 0, 0.5, r, { f: t => 1500 * Math.exp(-t * 5) + 300, q: 1, a: fall(1, 0.11, 0.01) }); for (let k = 0; k < 7; k++) hiss(d, 0.1 + r() * 0.35, 0.012, r, { f: 1800, q: 2, a: fall(0.7, 0.003, 0.0003) }); }],
  // Grave Mortar: the hollow cough of a long pipe standing on the ground. Two tube notes, no crack.
  'mortar.fire': [3, 0.95, 0.15, (d, r, i) => { const f = [98, 92.5, 103.8][i];
    ring(d, 0.004, f, 1.5, 0.19, 0.96); ring(d, 0.004, f * 3.02, 1.05, 0.12, 0.97); ring(d, 0.006, f * 5.05, 0.5, 0.075, 0.98); hiss(d, 0, 0.3, r, { f: f * 3, q: 3.5, a: fall(1.6, 0.05, 0.012) }); hiss(d, 0.05, 0.8, r, { type: 'lp', f: 260, q: 0.7, a: fall(0.4, 0.2, 0.05) }); stone(d, 0.21, r, 210, 0.3); }],
  'mortar.travel': [2, 1.2, 0.06, (d, r, i) => { const f = t => (i ? 1180 : 1050) * (1 - 0.52 * (t / 1.2) ** 1.6); pipe(d, 0, 1.19, f, [1, 0.12], swell(0.5, 1.12, 1.2), { vib: 0.012, hz: 9 }); hiss(d, 0, 1.19, r, { f, q: 7, a: swell(1.2, 1.12, 1.2) }); }],
  'mortar.load': [2, 0.6, 0.07, (d, r, i) => { hiss(d, 0, 0.3, r, { f: t => 380 + 900 * t, q: 4, a: swell(0.9, 0.24, 0.3) }); ring(d, 0.31, 98 + i * 6, 1, 0.07, 0.97); ring(d, 0.31, 296, 0.5, 0.05); link(d, 0.31, r, 700, 0.3, 0.02); }],
  // Splitbell: a cracked hand bell struck by its own shell; its partials quarrel. The bounce is where it goes to pieces.
  'splitbell.fire': [3, 1.5, 0.14, (d, r, i) => { const f = [554, 523, 587][i];
    thump(d, 0, 170, 80, 0.7, 0.03); snap(d, 0, r, 1300, 0.5, 0.003); [[0.5, 0.5, 0.42], [1, 1, 0.36], [1.021, 0.8, 0.3], [1.19, 0.5, 0.26], [1.53, 0.42, 0.2], [2.03, 0.8, 0.2], [2.09, 0.65, 0.18], [2.74, 0.55, 0.12], [3.7, 0.45, 0.08], [5.1, 0.3, 0.05]].forEach(([m, a, t]) => ring(d, 0.003, f * m, a * 0.6, t, 0.998));
    rip(d, 0.003, 0.32, r, { rate: () => f / 2, bands: [[f * 4.1, 7, 0.24]], a: fall(1, 0.07) }); }],
  'splitbell.bounce': [3, 0.95, 0.12, (d, r, i) => { snap(d, 0, r, 1500, 1.2, 0.003); [[0, 1], [0.032, 1.26], [0.071, 1.5]].forEach(([t, m]) => { for (const [q, a, u] of [[1, 0.8, 0.13], [1.03, 0.5, 0.11], [1.52, 0.4, 0.07], [2.1, 0.35, 0.05]]) ring(d, t, (700 + i * 40) * m * q, a * 0.5, u, 0.99); link(d, t, r, 1900 * m, 0.25, 0.012); }); for (let k = 0; k < 6; k++) link(d, 0.15 + r() * 0.35, r, 1500 + r() * 1200, 0.12, 0.012); }],
  // Gaff: a crossbow's cable, the shaft sliding out, rope burning over the reel.
  'gaff.fire': [3, 0.95, 0.15, (d, r, i) => { const f = [73.4, 69.3, 77.8][i];
    pipe(d, 0, 0.4, t => f * (1 + 0.22 * Math.exp(-t * 30)), saw(24, 0.35), fall(0.8, 0.06, 0.001)); stone(d, 0, r, 640, 0.8);
    hiss(d, 0.02, 0.3, r, { f: t => 1100 + 8000 * t, q: 6, a: swell(1.6, 0.13, 0.3) }); rip(d, 0.09, 0.8, r, { rate: t => 74 - 62 * t, bands: [[960, 5, 0.8], [1720, 6, 0.8], [2900, 5, 0.4]], a: t => 0.8 * Math.min(1, t / 0.04) * Math.max(0, 1 - t / 0.8) }); }],
  'gaff.hit': [2, 0.3, 0.13, (d, r, i) => { stone(d, 0, r, 380, 1.2); thump(d, 0, 140, 60, 0.9, 0.04); ring(d, 0.004, 505 + i * 30, 0.4, 0.05); rip(d, 0.01, 0.16, r, { rate: () => 130, bands: [[840, 9, 0.8]], a: fall(0.7, 0.05) }); }],
  'gaff.travel': [2, 1, 0.12, (d, r, i) => { for (let k = 0; k < 13; k++) { const t = k * (0.074 - i * 0.004) - 0.0011 * k * k; link(d, t, r, k % 2 ? 540 : 620, 0.6, 0.022); stone(d, t, r, 330, 0.5); } rip(d, 0, 0.9, r, { rate: () => 34, bands: [[210, 8, 0.8], [350, 9, 0.6]], a: swell(0.7, 0.3, 0.9) }); }],
  // Swarm of Wicks: three wicks catch with a hiss and rise like boys' voices from the far end of a nave.
  'wicks.fire': [3, 1.5, 0.12, (d, r, i) => { const f = [294, 277, 311][i];
    [0, 0.09, 0.18].forEach((t, k) => hiss(d, t, 0.5, r, { f: 2300 + k * 350, q: 1.6, a: swell(0.34, 0.05, 0.45) }));
    voices(d, 0, 1.45, r, [f, f * 1.189, f * 1.5], 1.5, swell(0.8, 0.42, 1.45), [700, 1250]); hiss(d, 0, 1.4, r, { f: t => 1500 + 1500 * t, q: 2.5, a: swell(0.22, 0.4, 1.4) }); }],
  'wicks.hit': [3, 0.5, 0.1, (d, r, i) => { hiss(d, 0, 0.3, r, { f: 1700, q: 1, a: fall(1, 0.04, 0.003) }); ring(d, 0, 587 * [1, 1.19, 0.89][i], 0.5, 0.1); ring(d, 0, 1177, 0.2, 0.05); thump(d, 0, 170, 80, 0.7, 0.03); }],

  // ---------------- passive arms
  // Rattle: a toy of a gun on the roof, seven dry ticks.
  'rattle.work': [4, 0.36, 0.13, (d, r, i) => { const n = 6 + i % 2; for (let k = 0; k < n; k++) { const t = k * 0.041 + r() * 0.004; snap(d, t, r, 1000, 0.8, 0.0022); ring(d, t, 1080 + (k % 2) * 90, 0.45, 0.008); thump(d, t, 260, 170, 0.45, 0.01); } link(d, n * 0.041 + 0.02, r, 1900, 0.2, 0.01); }],
  // Censer Chain: a fire on a chain, four slow turns, each one louder as it passes.
  'flail.work': [2, 2.1, 0.12, (d, r, i) => { for (let k = 0; k < 4; k++) { const t = k * 0.48 + 0.02; hiss(d, t, 0.5, r, { f: u => 260 + 520 * Math.sin(Math.min(1, u / 0.5) * Math.PI), q: 1.5, a: swell(1.7, 0.26, 0.5) }); hiss(d, t, 0.5, r, { type: 'lp', f: 170, q: 1, a: swell(1.2, 0.26, 0.5) }); for (let j = 0; j < 3; j++) link(d, t + 0.17 + j * 0.055 + r() * 0.02, r, 780 + r() * 260 + i * 40, 0.24, 0.02); } }],
  // Tin Crow: clapping sheet-metal wings and a rusty caw.
  'crow.work': [3, 1, 0.12, (d, r, i) => { const m = [1, 0.9, 1.1][i];
    for (let k = 0; k < 6; k++) { const t = k * 0.082; hiss(d, t, 0.07, r, { f: 1150, q: 1.4, a: fall(0.6, 0.015, 0.006) }); sheet(d, t, r, 460, 0.16, 0.02); }
    for (const [t, l] of [[0.3, 0.24], [0.62, 0.3]]) { const x = new Float32Array(Math.floor(l * SR)); pipe(x, 0, l, u => 410 * m * (1 + 0.22 * Math.sin(Math.PI * u / l)) * (1 + 0.08 * Math.sin(TAU * 71 * u)), saw(14, 0.4), () => 1); hiss(d, t, l, r, { f: 1250 * m, q: 3, a: u => 2.6 * swell(1, l * 0.3, l)(u), src: x }); hiss(d, t, l, r, { f: 2350 * m, q: 4, a: u => 1.8 * swell(1, l * 0.3, l)(u), src: x }); } }],
  // Church Bellows: a leather gasp and every low pipe speaking at once, flat.
  'bellows.work': [3, 1.25, 0.14, (d, r, i) => { const f = [110, 104, 116.5][i]; hiss(d, 0, 0.7, r, { f: t => 420 + 1000 * Math.exp(-t * 7), q: 0.7, a: swell(1.3, 0.07, 0.7) }); hiss(d, 0, 0.5, r, { type: 'lp', f: 150, q: 1, a: swell(2, 0.06, 0.5) });
    [1, 1.189, 1.498, 2, 2.03].forEach((m, k) => pipe(d, 0.03 + k * 0.012, 1.15, t => f * m * (1 - 0.13 * Math.max(0, t - 0.35)), ORGAN, swell(0.3, 0.14, 1.15), { vib: 0.006, hz: 5.5 + k * 0.4 })); }],
  // Watch Lamp: a shutter, then the thin steady ring of hot glass.
  'lamp.work': [3, 1.3, 0.09, (d, r, i) => { const f = [1319, 1245, 1397][i]; link(d, 0, r, 820, 0.5, 0.014); link(d, 0.06, r, 700, 0.35, 0.014); [[1, 0.5], [1.003, 0.45], [2.0, 0.1]].forEach(([m, a]) => pipe(d, 0.07, 1.2, f * m, [1], swell(a, 0.14, 1.2))); pipe(d, 0.07, 1.1, 110, [1, 0, 0.5, 0, 0.3], swell(0.12, 0.2, 1.1)); }],
  // Dripper: a fat drop of tar, a lid, and it starts to cook.
  'dripper.work': [3, 0.75, 0.12, (d, r, i) => { bubble(d, 0, 118 + i * 9, 1.4, 0.05); bubble(d, 0.085, 190 + i * 14, 0.9, 0.03); hiss(d, 0, 0.1, r, { type: 'lp', f: 420, q: 1.3, a: fall(1.2, 0.02, 0.004) }); for (let k = 0; k < 7; k++) bubble(d, 0.2 + k * 0.06 + r() * 0.03, 240 + r() * 260, 0.24 - k * 0.02, 0.016); }],
  // Back Mirror: one clean stroke on polished steel, sung out long.
  'mirror.work': [3, 1.7, 0.12, (d, r, i) => { const f = [784, 740, 831][i]; snap(d, 0, r, 1800, 0.8, 0.0025); [[1, 0.9, 0.42], [2.76, 0.75, 0.24], [2.767, 0.5, 0.22], [5.4, 0.35, 0.1]].forEach(([m, a, t]) => ring(d, 0, f * m, a, t)); pipe(d, 0.01, 0.5, t => f * (1.5 + 2.2 * t), [1, 0.3], swell(0.22, 0.05, 0.5)); }],
  // Stitcher: four rivets, pressed, hammered, each a little higher as the plate tightens.
  'stitcher.work': [2, 1.55, 0.14, (d, r, i) => { for (let k = 0; k < 4; k++) { const t = 0.03 + k * 0.36; hiss(d, t, 0.13, r, { f: 1700, q: 2, a: swell(0.4, 0.11, 0.13) }); for (const [u, a] of [[0.14, 1], [0.2, 0.7]]) { sheet(d, t + u, r, (250 + i * 14) * (1 + k * 0.07), a * 0.6, 0.045); thump(d, t + u, 190, 90, a * 0.8, 0.025); snap(d, t + u, r, 900, a * 0.5, 0.003); } } }],
  // ready again: the same material, one small gesture
  'rattle.ready': [1, 0.16, 0.05, (d, r) => { link(d, 0, r, 1500, 0.6, 0.01); link(d, 0.06, r, 1900, 0.6, 0.01); }],
  'flail.ready': [1, 0.4, 0.05, (d, r) => { for (let k = 0; k < 4; k++) link(d, k * 0.06, r, 860 + k * 60, 0.5 - k * 0.09, 0.022); }],
  'crow.ready': [1, 0.3, 0.05, (d, r) => { for (let k = 0; k < 3; k++) { hiss(d, k * 0.07, 0.05, r, { f: 1250, q: 1.6, a: fall(0.6, 0.012, 0.004) }); sheet(d, k * 0.07, r, 520, 0.2, 0.016); } }],
  'bellows.ready': [1, 0.55, 0.05, (d, r) => { hiss(d, 0, 0.5, r, { f: t => 300 + 900 * t, q: 1.4, a: swell(1, 0.4, 0.5) }); stone(d, 0.43, r, 300, 0.4); }],
  'lamp.ready': [1, 0.5, 0.045, (d, r) => { link(d, 0, r, 820, 0.4, 0.014); ring(d, 0.03, 1319, 0.5, 0.09); }],
  'dripper.ready': [1, 0.25, 0.05, d => { bubble(d, 0, 170, 1, 0.03); bubble(d, 0.07, 260, 0.6, 0.02); }],
  'mirror.ready': [1, 0.6, 0.045, (d, r) => { hiss(d, 0, 0.2, r, { f: 2600, q: 2, a: swell(0.4, 0.1, 0.2) }); ring(d, 0.12, 1568, 0.6, 0.1); ring(d, 0.12, 4327, 0.2, 0.05); }],
  'stitcher.ready': [1, 0.3, 0.05, (d, r) => { hiss(d, 0, 0.12, r, { f: 1700, q: 2, a: swell(0.6, 0.1, 0.12) }); sheet(d, 0.13, r, 270, 0.6, 0.03); }],

  // ---------------- class abilities
  'procession.fire': [2, 2.3, 0.16, (d, r, i) => { sheet(d, 0, r, 190, 0.6, 0.12); thump(d, 0, 120, 52, 1.2, 0.1); const f = i ? 138.6 : 146.8;      // the lid shuts, a bell, and the mourners hum in step
    [[0.5, 0.5, 0.7], [1, 0.8, 0.55], [1.19, 0.4, 0.4], [2, 0.35, 0.3], [2.67, 0.16, 0.16]].forEach(([m, a, t]) => ring(d, 0.12, f * 2 * m, a * 0.6, t)); for (let k = 0; k < 4; k++) { thump(d, 0.12 + k * 0.5, 100, 62, 0.75, 0.06, 1.2); stone(d, 0.13 + k * 0.5, r, 260, 0.3); }
    voices(d, 0.12, 2.1, r, [f, f * 1.189, f * 1.498], 1, swell(0.6, 0.35, 2.1), [420, 900]); }],
  'ram.fire': [2, 1.2, 0.17, (d, r, i) => { pipe(d, 0, 0.95, t => 46 + 62 * t, saw(18, 0.7), swell(1.1, 0.7, 0.95)); hiss(d, 0, 0.95, r, { type: 'lp', f: t => 240 + 700 * t, q: 1, a: swell(1.7, 0.75, 0.95) }); for (let k = 0; k < 13; k++) link(d, 0.02 + 0.8 * (k / 13) ** 0.8, r, 420 + k * 16 + i * 20, 0.3, 0.02); rip(d, 0.1, 0.8, r, { rate: t => 60 + 110 * t, bands: [[330, 8, 0.8], [700, 9, 0.5]], a: swell(0.8, 0.6, 0.8) }); }],
  'ram.hit': [2, 0.9, 0.18, (d, r, i) => { snap(d, 0, r, 600, 1, 0.006); thump(d, 0, 130, 38, 1.7, 0.12, 2.4); sheet(d, 0, r, 172 + i * 12, 0.8, 0.13); for (let k = 0; k < 9; k++) stone(d, 0.08 + r() * 0.5, r, 300 + r() * 500, 0.3); }],
  'slip.fire': [3, 0.62, 0.14, (d, r, i) => { thump(d, 0, 210, 70, 0.6, 0.03); hiss(d, 0, 0.55, r, { f: t => 420 + 1150 * Math.sin(Math.min(1, t / 0.42) * Math.PI * 0.62) ** 2, q: 1.4, a: swell(1.6, 0.16, 0.55) }); pipe(d, 0.01, 0.42, t => (150 + i * 12) * (1 + 1.9 * t / 0.42), saw(8, 1.1), swell(0.4, 0.2, 0.42)); for (let k = 0; k < 5; k++) hiss(d, 0.05 + k * 0.05, 0.03, r, { f: 1900, q: 1.5, a: fall(0.5, 0.006, 0.001) }); }],
  'burrow.fire': [2, 1.5, 0.16, (d, r, i) => { for (let k = 0; k < 5; k++) { const t = k * 0.15; hiss(d, t, 0.16, r, { f: 780 - k * 90, q: 1.1, a: fall(1, 0.035, 0.01) }); stone(d, t, r, 260, 0.5); } hiss(d, 0.1, 1.35, r, { type: 'lp', f: t => 620 * Math.exp(-t * 1.6) + 70, q: 0.9, a: swell(2.6, 0.45, 1.35) }); pipe(d, 0, 1.3, t => 88 - 40 * t, saw(10, 0.8), swell(0.6, 0.3, 1.3)); for (let k = 0; k < 10; k++) stone(d, 0.6 + r() * 0.8, r, 180 + r() * 300, 0.25); link(d, 0.05, r, 900 + i * 60, 0.3, 0.02); }],
  'burrow.hit': [2, 1.1, 0.17, (d, r) => { thump(d, 0.02, 120, 45, 1.3, 0.12, 2); hiss(d, 0, 0.8, r, { f: t => 1100 * Math.exp(-t * 3) + 260, q: 0.8, a: fall(1.7, 0.12, 0.02) }); for (let k = 0; k < 16; k++) stone(d, 0.08 + 0.8 * (k / 16) ** 1.2, r, 300 + r() * 700, 0.4 * (1 - k / 22)); sheet(d, 0.05, r, 240, 0.3, 0.08); }],
  'pair.fire': [1, 2.6, 0.12, (d, r) => { hiss(d, 0, 0.4, r, { f: t => 500 + 3000 * t, q: 2, a: swell(0.5, 0.36, 0.4) }); link(d, 0.36, r, 610, 0.7, 0.04); thump(d, 0.36, 130, 58, 0.9, 0.08);      // two halves close, and something answers from below
    [[73.4, 0], [110, 0.04], [146.8, 0.1], [174.6, 0.18], [220, 0.28]].forEach(([f, t]) => pipe(d, 0.4 + t, 2.1 - t, f, ORGAN, u => 0.3 * Math.min(1, u / 0.06) * Math.exp(-u / 0.6), { vib: 0.004, hz: 5 })); [[587, 0.5], [880, 0.62], [1175, 0.74]].forEach(([f, t]) => { ring(d, t, f, 0.32, 0.36); ring(d, t, f * 2.76, 0.12, 0.12); }); }],
  // what a better grade adds: weight below at 1, a second skin at 2, a glimmer at 3
  'grade_weight': [2, 0.4, 0.1, (d, r, i) => thump(d, 0, 96 + i * 8, 41, 1, 0.09, 1.3)],
  'grade_glimmer': [3, 0.9, 0.035, (d, r, i) => { const f = [1175, 1319, 1047][i]; for (const [m, a, t] of [[1, 0.5, 0.2], [1.5, 0.4, 0.17], [2.01, 0.25, 0.1]]) ring(d, 0.012, f * m, a, t); }],
};
for (const [name, [n, sec, lu, fill]] of Object.entries(R)) shelve(name, [n, sec, { lu }, fill]);

// ------------------------------------------------------------------ the Long Below: doors, things on the floor, the cart and the way down
const coin = (d, at, r, f, a) => { ring(d, at, f, a, 0.05); ring(d, at, f * 1.52, a * 0.6, 0.035); ring(d, at, f * 2.31, a * 0.25, 0.02); hiss(d, at, 0.01, r, { f: 2200, q: 1, a: fall(a * 0.7, 0.002, 0.0003) }); };
const B = {
  // The bar comes up, the leaf drags over the sill, and it stops against the stone.
  'door.open': [2, 1.25, 0.12, (d, r, i) => { sheet(d, 0, r, 232 + i * 14, 0.6, 0.06); thump(d, 0, 140, 60, 0.8, 0.05); link(d, 0.1, r, 640, 0.3);
    rip(d, 0.16, 0.85, r, { rate: t => 26 + 34 * t, bands: [[240 + i * 20, 9, 0.8], [610, 12, 0.35]], a: swell(0.8, 0.3, 0.85) }); hiss(d, 0.16, 0.85, r, { type: 'lp', f: 330, q: 1, a: swell(1.6, 0.5, 0.85) }); thump(d, 0.98, 95, 42, 1.3, 0.07, 2); stone(d, 0.98, r, 260, 0.5); }],
  // Key in, two wards, and the bolt shot back.
  'door.unlock': [2, 0.95, 0.13, (d, r, i) => { hiss(d, 0, 0.09, r, { f: 1700, q: 3, a: swell(0.5, 0.05, 0.09) }); link(d, 0.1, r, 1500 + i * 90, 0.4, 0.012); link(d, 0.24, r, 1180, 0.6, 0.014); link(d, 0.36, r, 980, 0.8, 0.016);
    hiss(d, 0.4, 0.14, r, { f: 800, q: 1.6, a: swell(0.9, 0.1, 0.14) }); sheet(d, 0.54, r, 196, 1, 0.1); thump(d, 0.54, 160, 58, 1.2, 0.07, 2); }],
  // The wall was only one brick thick.
  'door.wall': [2, 1.7, 0.16, (d, r, i) => { thump(d, 0, 130, 40, 1.3, 0.12, 2); hiss(d, 0, 0.5, r, { type: 'lp', f: t => 1500 * Math.exp(-t * 7) + 160, q: 0.8, a: fall(2.2, 0.09) });
    for (let k = 0; k < 20; k++) stone(d, 0.05 + 1.2 * (k / 20) ** 1.5 + r() * 0.03, r, 260 + r() * 620, 0.65 * (1 - k / 25)); hiss(d, 0.3, 1.3, r, { f: 900, q: 0.8, a: swell(0.28, 0.35, 1.3) }); }],
  // Shouldered, and it does not give: the lock jumps in its hasp.
  'door.shut': [2, 0.55, 0.11, (d, r, i) => { for (const [t, a] of [[0, 1], [0.15, 0.7]]) { thump(d, t, 125, 70, a, 0.045, 1.8); link(d, t + 0.012, r, 520 + i * 30, 0.6 * a, 0.03); link(d, t + 0.05, r, 610, 0.35 * a, 0.024); } }],
  // A tin bird on a spring: it pecks, peeps, slows, and the last tick has no answer.
  'canary': [2, 1.75, 0.05, (d, r, i) => { [0, 0.13, 0.27, 0.43, 0.63, 0.9, 1.3].forEach((t, k) => { ring(d, t, 1580 - k * 38 + i * 50, 0.5 - k * 0.05, 0.011); ring(d, t, 2330, 0.12, 0.006); hiss(d, t, 0.006, r, { f: 1700, q: 1, a: 0.25 });
    if (k < 4) { ring(d, t + 0.03, 1360 - k * 80, 0.5 - k * 0.1, 0.02, 1.5); ring(d, t + 0.075, 1610 - k * 110, 0.4 - k * 0.09, 0.016, 0.75); } }); ring(d, 1.3, 742, 0.16, 0.06, 0.96); }],
  // Things picked up. Three seats for arms, the rest by what they are made of.
  'pick.w': [2, 0.5, 0.1, (d, r, i) => { hiss(d, 0, 0.12, r, { f: 640, q: 1.6, a: swell(1, 0.09, 0.12) }); sheet(d, 0.12, r, 262 + i * 14, 0.8, 0.05); thump(d, 0.12, 150, 62, 1, 0.05); link(d, 0.24, r, 880, 0.5); }],
  'pick.p': [2, 0.45, 0.085, (d, r, i) => { for (let k = 0; k < 5; k++) link(d, k * 0.045, r, 700 + k * 70 + i * 25, 0.4 + k * 0.05, 0.01); stone(d, 0.25, r, 420, 0.7); }],
  'pick.r': [2, 0.4, 0.075, (d, r, i) => { hiss(d, 0, 0.2, r, { f: t => 900 + 1400 * t, q: 1.2, a: swell(0.8, 0.08, 0.2) }); stone(d, 0.1, r, 560 + i * 40, 0.6); }],
  'pick.armor': [2, 0.7, 0.13, (d, r, i) => { sheet(d, 0, r, 168 + i * 9, 1, 0.12); thump(d, 0, 130, 56, 0.9, 0.06); for (const t of [0.2, 0.33]) { sheet(d, t, r, 410, 0.55, 0.025); thump(d, t, 200, 90, 0.4, 0.025); } }],
  'pick.spare': [2, 0.5, 0.11, (d, r, i) => { for (const [t, f] of [[0, 512], [0.13, 575]]) { ring(d, t, f + i * 18, 0.7, 0.055); ring(d, t, (f + i * 18) * 2.74, 0.3, 0.025); stone(d, t, r, 300, 0.5); } hiss(d, 0.2, 0.18, r, { f: 520, q: 2, a: swell(0.4, 0.06, 0.18) }); }],
  'pick.scrap': [4, 0.28, 0.085, (d, r, i) => { const f = [980, 1070, 905, 1150][i]; coin(d, 0, r, f, 0.6); coin(d, 0.045 + r() * 0.02, r, f * 1.18, 0.4); ring(d, 0, 330, 0.25, 0.02); }],
  'pick.key': [2, 0.75, 0.09, (d, r, i) => { [0, 0.07, 0.12, 0.21, 0.3].forEach((t, k) => link(d, t, r, [1240, 1460, 1130, 1590, 1310][k] + i * 40, 0.6 - k * 0.08, 0.03)); ring(d, 0.3, 880, 0.35, 0.14); }],
  // One more life: a heart that starts again under a hand on the chest.
  'pick.life': [1, 2, 0.13, (d, r) => { for (const t of [0, 0.62, 1.2]) { thump(d, t, 88, 46, 1.2, 0.06, 1.8); thump(d, t + 0.17, 74, 42, 0.8, 0.06, 1.5); } voices(d, 0.1, 1.8, r, [220, 329.6, 440], 1.0, swell(0.5, 0.7, 1.8), [480, 950]); ring(d, 0.62, 659.3, 0.3, 0.3); ring(d, 0.62, 880, 0.2, 0.25); }],
  // Paid: scrap counted out on a coffin lid, and the lid shut on it.
  'buy': [2, 0.95, 0.12, (d, r, i) => { [0, 0.1, 0.19, 0.27, 0.34].forEach((t, k) => { coin(d, t, r, [940, 1060, 880, 1150, 1010][k] + i * 30, 0.55); ring(d, t, 285, 0.3, 0.02); }); thump(d, 0.52, 170, 74, 1.1, 0.06, 1.8); stone(d, 0.52, r, 340, 0.8); ring(d, 0.56, 523.3, 0.2, 0.12); }],
  // The floor over the shaft slides away and the cold comes up.
  'shaft': [1, 2.8, 0.14, (d, r) => { thump(d, 0, 110, 38, 1.2, 0.14, 2); rip(d, 0.1, 1.7, r, { rate: t => 14 + 16 * t, bands: [[150, 7, 1], [340, 9, 0.5]], a: swell(1, 0.6, 1.7) }); hiss(d, 0.1, 1.8, r, { type: 'lp', f: 210, q: 1, a: swell(2.4, 0.9, 1.8) });
    thump(d, 1.75, 85, 34, 1.3, 0.13, 2); hiss(d, 1.1, 1.65, r, { f: t => 300 + 160 * Math.sin(t * 2.1), q: 5, a: swell(1.5, 0.8, 1.65) }); }],
  // Down on the chain: the brake lets go, links run, everything sinks a fifth, and the last thud is far below.
  'descend': [1, 3.1, 0.15, (d, r) => { sheet(d, 0, r, 210, 0.7, 0.08); let t = 0.12; for (let k = 0; k < 30 && t < 2.3; k++) { link(d, t, r, 700 - k * 12, 0.42 * (1 - k / 36), 0.02); t += 0.15 - 0.075 * Math.sin(Math.PI * Math.min(1, k / 27)); }
    pipe(d, 0.1, 2.5, t => 92 * 2 ** (-0.62 * t / 2.5), saw(12, 1), swell(0.7, 0.5, 2.5), { vib: 0.006, hz: 3 }); hiss(d, 0.1, 2.5, r, { type: 'lp', f: t => 700 * Math.exp(-t * 0.8) + 90, q: 0.9, a: swell(1.5, 0.7, 2.5) }); thump(d, 2.45, 78, 31, 1.3, 0.11, 2); }],
};
for (const [name, [n, sec, lu, fill]] of Object.entries(B)) shelve('below_' + name, [n, sec, { lu }, fill]);
/** Names of the baked sounds that only the Long Below needs, the ones wanted without warning first. */
export const BELOW = Object.keys(B).map(k => 'below_' + k);

// ------------------------------------------------------------------ the table the engine (and dev/gear-test) reads
const cue = (name, vol = 1, send = 0.2, o = {}) => ({ name, takes: R[name][0], vol, send, ...o });
export const ARMS = {
  mourner: { fire: cue('mourner.fire', 1, 0.1) },
  nail: { fire: cue('nail.fire', 0.95, 0.12), hit: cue('nail.hit') },
  scatter: { fire: cue('scatter.fire', 0.95, 0.16), hit: cue('scatter.hit') },
  skipper: { fire: cue('skipper.fire', 1, 0.2), bounce: cue('skipper.bounce', 1, 0.3) },
  censer: { fire: cue('censer.fire', 1, 0.2), hit: cue('censer.hit', 0.6, 0.35) },
  psalm: { fire: cue('psalm.fire', 1, 0.35), bounce: cue('psalm.bounce', 1, 0.4) },
  vigil: { fire: cue('vigil.fire', 1.1, 0.5), load: cue('vigil.load', 1, 0.1, { at: 0.62 }) },
  ashhose: { fire: cue('ashhose.fire', 1, 0.15), loop: cue('ashhose_loop', 0.9, 0.12), load: cue('ashhose.load', 1, 0.2) },
  mortar: { fire: cue('mortar.fire', 1.1, 0.3), travel: cue('mortar.travel', 1, 0.3), load: cue('mortar.load', 1, 0.1, { at: 0.55 }) },
  splitbell: { fire: cue('splitbell.fire', 1, 0.35), bounce: cue('splitbell.bounce', 1, 0.4) },
  gaff: { fire: cue('gaff.fire', 1, 0.16), travel: cue('gaff.travel', 1, 0.2), hit: cue('gaff.hit', 1, 0.2) },
  wicks: { fire: cue('wicks.fire', 1.1, 0.5), hit: cue('wicks.hit', 1, 0.35) },
  ...Object.fromEntries(PASSIVES.map(p => [p.key, { work: cue(p.key + '.work', 0.8, { mirror: 0.45, bellows: 0.4, lamp: 0.35, stitcher: 0.2, crow: 0.3 }[p.key] || 0.15), ready: cue(p.key + '.ready', 0.8, 0.1) }])),
  procession: { fire: cue('procession.fire', 1, 0.45) }, ram: { fire: cue('ram.fire', 1, 0.2), hit: cue('ram.hit', 1, 0.3) },
  slip: { fire: cue('slip.fire', 1, 0.25) }, burrow: { fire: cue('burrow.fire', 1, 0.25), hit: cue('burrow.hit', 1, 0.35) },
  pair: { fire: cue('pair.fire', 1, 0.5) },
};
export const SKILLS = ['procession', 'ram', 'slip', 'burrow'];
/** Baked sounds of one gun, passive or ability, for warming. */
export const soundsOf = key => (ARMS[key] ? Object.values(ARMS[key]).map(c => c.name) : []);
export const gunArms = i => (Number.isInteger(i) && GUNS[i] ? ARMS[GUNS[i].key] : null);
export const passiveArms = i => (Number.isInteger(i) && PASSIVES[i] ? ARMS[PASSIVES[i].key] : null);
