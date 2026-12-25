// GRAVETREAD arms: what every gun, passive arm and ability sounds like. Synthesised by the recipes below, nothing recorded.
// ARMS[key] = { fire, travel?, bounce?, hit?, load?, loop? } for GUNS, { work, ready } for PASSIVES, and procession, ram, slip, burrow, pair.
// A cue is { name, takes, vol, send, at?, grain? }: name is the baked sound (foley.js), at = seconds after the event.
import { SR, op, ring, hiss, sheet, steel, loose, noiseBody as body, stone, rip, blast, cannon, fall, swell, seam, shelve } from './foley.js';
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
const saw = (n, p = 1) => Array.from({ length: n }, (_, i) => (i + 1) ** -p);
/** The edge of a shot: a few milliseconds of bright noise. */
const snap = (d, at, r, f, a, tau = 0.004) => hiss(d, at, tau * 10, r, { type: 'hp', f, q: 0.8, a: fall(a, tau, 0.0002) });
/** One small link of chain or loose fitting. */
const link = loose;
/** A shell case on the floor plates: thin brass, a tube, so its first modes lie far apart; it bounces and rolls off. */
const brass = (d, at, r, f, a) => { for (const [t, g] of [[0, 1], [0.085, 0.6], [0.145, 0.4], [0.185, 0.25], [0.215, 0.16]]) { steel(d, at + t, r, { f, a: a * g, n: 11, tau: 0.045, top: 5200, aspect: 2.6 }); hiss(d, at + t, 0.02, r, { f: 1500, q: 1, a: fall(a * g * 0.5, 0.003, 0.0003) }); } };
const thump = (d, at, f0, f1, a, tau, drive = 1.6) => op(() => {
  let ph = 0; const i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(tau * 6 * SR));
  for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * 32)) / SR; d[i0 + i] += a * Math.tanh(drive * Math.sin(ph)) * Math.min(1, t / 0.0015) * Math.exp(-t / tau); }
});

// ------------------------------------------------------------------ the recipes: [takes, seconds, loudness, fill(d, rnd, take)]
const R = {
  // 75 mm Gun: a tank gun. The blast, the push in the chest, the roll of it over the field, and the barrel sliding home.
  'mourner.fire': [4, 2.1, 0.23, (d, r, i) => { const m = [1, 0.95, 1.05, 0.98][i];
    cannon(d, 0, r, { size: 1.6 / m, a: 2, crack: 2.4, tail: 1.15, drive: 1.9 }); steel(d, 0.004, r, { f: 104 * m, a: 0.35, n: 30, tau: 0.07, top: 1500, aspect: 1.7, curve: 3 }); body(d, 0.15 + i * 0.006, r, { f: 120, a: 0.4, tau: 0.025 }); steel(d, 0.15 + i * 0.006, r, { f: 230 * m, a: 0.16, n: 18, tau: 0.035, top: 1700 }); }],
  // the breech thrown open, and the case on the floor: only in your own hull
  'mourner.load': [4, 0.75, 0.06, (d, r, i) => { const m = [1, 0.94, 1.06, 0.98][i]; steel(d, 0, r, { f: 240 * m, a: 0.8, n: 24, tau: 0.04, top: 2200, curve: 2 }); body(d, 0, r, { f: 130, a: 0.6, tau: 0.02 }); rip(d, 0.02, 0.06, r, { rate: () => 190, bands: [[900, 5, 0.6], [1500, 5, 0.4]], a: swell(0.5, 0.04, 0.06) }); brass(d, 0.13, r, 880 * m, 0.6); body(d, 0.47, r, { f: 118, a: 0.9, tau: 0.025 }); steel(d, 0.47, r, { f: 205 * m, a: 0.8, n: 26, tau: 0.05, top: 1900, curve: 2 }); }],
  // 57 mm Long Gun: a small bore at high velocity. A hard crack, hardly any belly, the barrel home at once.
  'nail.fire': [4, 0.7, 0.17, (d, r, i) => { const m = [1, 1.05, 0.95, 1.02][i];
    snap(d, 0, r, 1500, 1.7, 0.003); hiss(d, 0, 0.09, r, { f: t => 2600 * m * Math.exp(-t * 26) + 500, q: 0.8, a: fall(1.5, 0.011, 0.0002) }); body(d, 0, r, { f: 170 * m, a: 1, tau: 0.02 }); hiss(d, 0.02, 0.6, r, { type: 'lp', f: 900, q: 0.7, a: fall(0.3, 0.12, 0.02) }); steel(d, 0.07, r, { f: 420 * m, a: 0.2, n: 14, tau: 0.03, top: 2600 }); }],
  'nail.hit': [4, 0.22, 0.09, (d, r, i) => { const m = [1, 1.1, 0.9, 1.05][i]; snap(d, 0, r, 1400, 1, 0.002); body(d, 0, r, { f: 170, a: 0.5, tau: 0.014 }); steel(d, 0, r, { f: 340 * m, a: 0.8, n: 30, tau: 0.026, top: 4600, aspect: 1.45 }); }],
  // Canister Gun: three ragged slaps and a handful of shot rolling out of the pan.
  'scatter.fire': [4, 0.55, 0.17, (d, r, i) => {
    [0, 0.024 + i * 0.002, 0.055 + r() * 0.006].forEach((t, k) => { hiss(d, t, 0.12, r, { f: 1050 - k * 170, q: 0.7, a: fall([2.1, 1.2, 0.8][k], 0.016, 0.0004) }); body(d, t, r, { f: 130 - k * 12, a: [1.3, 0.6, 0.4][k], tau: 0.022 }); });
    for (let k = 0; k < 15; k++) { const t = 0.09 + 0.36 * (k / 15) ** 1.3 + r() * 0.02; loose(d, t, r, 1010 + r() * 860, 0.4 * (1 - k / 19), 0.007 + r() * 0.005); } }],
  'scatter.load': [2, 0.5, 0.06, (d, r, i) => { for (const [t, f] of [[0, 330], [0.15, 270]]) { rip(d, t, 0.07, r, { rate: () => 210, bands: [[1000, 5, 0.6], [1700, 5, 0.4]], a: swell(0.6, 0.05, 0.07) }); steel(d, t + 0.07, r, { f: f + i * 16, a: 0.9, n: 20, tau: 0.035, top: 2600 }); body(d, t + 0.07, r, { f: 140, a: 0.5, tau: 0.018 }); } brass(d, 0.24, r, 1150, 0.3); }],
  'scatter.hit': [2, 0.25, 0.08, (d, r) => { for (let k = 0; k < 6; k++) link(d, k * 0.018 + r() * 0.02, r, 1300 + r() * 900, 0.5 - k * 0.06, 0.01); }],
  // Round-Nose Shot: a leaf of truck spring let go against its stop: a flat slap, and it buzzes itself to rest, slower and slower.
  'skipper.fire': [4, 0.75, 0.15, (d, r, i) => { const m = [1, 1.05, 0.95, 1.02][i];
    hiss(d, 0, 0.05, r, { f: 900, q: 1.2, a: fall(1.9, 0.007, 0.0004) }); body(d, 0, r, { f: 160 * m, a: 0.5, tau: 0.022 }); steel(d, 0, r, { f: 290 * m, a: 0.8, n: 12, tau: 0.05, top: 900, aspect: 3, x: 0.3, y: 0.3 });
    rip(d, 0.012, 0.6, r, { rate: t => 150 * m - 110 * t, bands: [[330 * m, 5, 1], [560 * m, 6, 0.8], [900 * m, 6, 0.12]], a: fall(1.5, 0.13, 0.004) }); steel(d, 0.012, r, { f: 118 * m, a: 0.5, n: 16, tau: 0.17, top: 700, aspect: 3.4, x: 0.3, y: 0.3 }); }],
  'skipper.bounce': [4, 0.4, 0.1, (d, r, i) => { const m = [1, 1.1, 0.9, 1.05][i]; snap(d, 0, r, 900, 0.9, 0.003); body(d, 0, r, { f: 140 * m, a: 1, tau: 0.025 }); steel(d, 0, r, { f: 210 * m, a: 0.9, n: 26, tau: 0.08, top: 2400, aspect: 2.8 }); rip(d, 0.004, 0.22, r, { rate: t => 120 - 260 * t, bands: [[640 * m, 5, 0.8], [1100 * m, 6, 0.5]], a: fall(0.7, 0.05) }); }],
  // 95 mm Howitzer: a dull chug, no attack to speak of, and the loose gear rattling after it.
  'censer.fire': [4, 1.15, 0.15, (d, r, i) => {
    thump(d, 0.012, 92, 54, 1.1, 0.12, 1.1); hiss(d, 0, 0.5, r, { type: 'lp', f: t => 330 - 260 * Math.min(1, t * 2.4), q: 1.3, a: fall(2.4, 0.1, 0.035) }); hiss(d, 0.03, 0.4, r, { f: 520, q: 1.3, a: fall(0.5, 0.09, 0.03) });
    let t = 0.1; for (let k = 0; k < 17; k++) { link(d, t, r, [870, 1010, 940, 1130][k % 4] * (0.95 + r() * 0.1), 0.34 * Math.sin(Math.PI * (k + 2) / 20) + 0.06, 0.02); t += 0.034 + 0.0025 * k + r() * 0.016 + (k % 5 === 4 ? 0.02 : 0); } }],
  'censer.hit': [3, 1.2, 0.17, (d, r, i) => { const m = [1, 0.85, 1.16][i]; blast(d, 0, r, { f0: 100 * m, f1: 38, tau: 0.13 / m, a: 0.8, top: 700 * m }); body(d, 0, r, { f: 95 * m, a: 1.2, tau: 0.06 }); hiss(d, 0.03, 1.1, r, { f: t => 900 * m * Math.exp(-t * 1.6) + 300, q: 0.8, a: fall(0.8, 0.22 / m, 0.05) }); for (let k = 0; k < 16; k++) hiss(d, 0.08 + r() * 0.9, 0.02, r, { f: 900 + r() * 1300, q: 2, a: fall(0.8 * r() + 0.2, 0.004, 0.0004) }); steel(d, 0.005, r, { f: 210 * m, a: 0.55, n: 30, tau: 0.1, top: 2000, curve: 2 }); }],
  // Twin 37 mm: two long barrels, one after the other, and the gas leaving the tubes.
  'psalm.fire': [4, 1.1, 0.15, (d, r, i) => { const f = [148, 139, 157, 144][i], [a, b] = i === 3 ? [1.36, 1] : [1, 1.36];
    [[0, a, 0.6], [0.15, b, 1]].forEach(([t, m, v], k) => { snap(d, t, r, 1200, 0.9 * v, 0.003); hiss(d, t, 0.05, r, { f: 1500, q: 1.1, a: fall(0.8 * v, 0.008, 0.0005) }); body(d, t, r, { f: 105 * m, a: 1.1 * v, tau: 0.035 }); steel(d, t, r, { f: 390 * m, a: 0.35 * v, n: 16, tau: 0.06, top: 2400, aspect: 2.8 });
      [[2, 2.8], [4.1, 2.2], [6.3, 0.8], [8.7, 0.35]].forEach(([h, g], q) => hiss(d, t + 0.004, 0.9, r, { f: u => f * m * h * (1 - 0.05 * u), q: 19 - q * 2, a: u => v * g * Math.min(1, u / 0.01) * (u < 0.2 ? 1 : Math.exp(-(u - 0.2) / 0.2)) })); }); }],
  'psalm.load': [2, 0.6, 0.06, (d, r, i) => { for (const [t, f] of [[0, 300], [0.2, 235], [0.27, 260]]) { steel(d, t, r, { f: f + i * 14, a: 0.7, n: 22, tau: 0.04, top: 2200, curve: 2 }); body(d, t, r, { f: 125, a: 0.5, tau: 0.02 }); } brass(d, 0.09, r, 980, 0.3); }],
  'psalm.bounce': [4, 0.4, 0.08, (d, r, i) => { const m = [1, 0.92, 1.08, 1.03][i]; snap(d, 0, r, 1000, 0.9, 0.003); for (const [t, k] of [[0, 1], [0.03, 1.2]]) { steel(d, t, r, { f: 260 * m * k, a: 0.7, n: 20, tau: 0.06, top: 2800, aspect: 2.8 }); body(d, t, r, { f: 135, a: 0.6, tau: 0.02 }); } }],
  // 88 mm Long Gun: a whip crack, then nothing, then the far wall, then the wall behind that.
  'vigil.fire': [3, 2.6, 0.17, (d, r, i) => {
    snap(d, 0, r, 1100, 2.6, 0.0035); hiss(d, 0, 0.09, r, { f: t => 2400 * Math.exp(-t * 30) + 500, q: 0.8, a: fall(1.8, 0.012, 0.0002) }); ring(d, 0, 2900, 0.6, 0.012, 0.35); thump(d, 0.001, 205, 62, 0.8, 0.05);
    [[0.21, 0.42, 1500], [0.3, 0.2, 1100], [0.52, 0.27, 1050], [0.83, 0.17, 760], [1.24, 0.1, 560]].forEach(([t, a, f], k) => { const at = t * (1 + (i - 1) * 0.07) + k * 0.004; hiss(d, at, 0.5, r, { f, q: 0.9, a: fall(a * 1.5, 0.035 + k * 0.022, 0.004 + k * 0.004) }); ring(d, at, 150 - k * 9, a * 0.6, 0.07, 0.8); });
    hiss(d, 0.05, 2.5, r, { type: 'lp', f: t => 900 * Math.exp(-t * 1.1) + 130, q: 0.7, a: fall(0.2, 0.62, 0.1) }); }],
  'vigil.load': [2, 0.62, 0.07, (d, r, i) => { link(d, 0, r, 980, 0.7, 0.02); rip(d, 0.06, 0.13, r, { rate: () => 170, bands: [[1250, 7, 0.7], [2100, 8, 0.5]], a: swell(0.6, 0.09, 0.13) }); link(d, 0.24, r, 760, 0.8, 0.025); link(d, 0.33 + i * 0.02, r, 1500, 0.35, 0.05); stone(d, 0.47, r, 520, 0.8); link(d, 0.47, r, 640, 0.6, 0.03); }],
  // Flamethrower. `loop` breathes for as long as the trigger is held, `fire` lights it, `load` is the breath let go.
  'ashhose.fire': [2, 0.6, 0.13, (d, r) => { link(d, 0, r, 1700, 0.5, 0.01); hiss(d, 0.03, 0.55, r, { type: 'lp', f: t => 260 + 1500 * Math.exp(-((t - 0.07) ** 2) * 160), q: 1, a: swell(1.7, 0.09, 0.55) }); thump(d, 0.05, 70, 95, 0.5, 0.07, 1); }],
  'ashhose_loop': [2, 2.3, 0.14, (d, r, i) => { const lick = t => 0.72 + 0.28 * Math.sin(TAU * 3.5 * t + 1.6 * Math.sin(TAU * (1.5 + i * 0.5) * t));
    hiss(d, 0, 2.3, r, { type: 'lp', f: t => 380 + 260 * lick(t), q: 1.2, a: t => 1.5 * lick(t) }); hiss(d, 0, 2.3, r, { f: t => 900 + 380 * lick(t + 0.1), q: 1, a: t => 0.62 * lick(t) }); hiss(d, 0, 2.3, r, { f: 92, q: 5, a: 1.6 });
    for (let k = 0; k < 40; k++) hiss(d, r() * 2.25, 0.015, r, { f: 1300 + r() * 1700, q: 1.6, a: fall(0.4 + r() * 0.9, 0.0026, 0.0003) }); seam(d, 0.3); }],
  'ashhose.load': [2, 0.55, 0.07, (d, r) => { hiss(d, 0, 0.5, r, { f: t => 1500 * Math.exp(-t * 5) + 300, q: 1, a: fall(1, 0.11, 0.01) }); for (let k = 0; k < 7; k++) hiss(d, 0.1 + r() * 0.35, 0.012, r, { f: 1800, q: 2, a: fall(0.7, 0.003, 0.0003) }); }],
  // Bomb Mortar: the hollow cough of a long pipe standing on the ground. Two tube notes, no crack.
  'mortar.fire': [3, 0.95, 0.15, (d, r, i) => { const f = [98, 92.5, 103.8][i];
    ring(d, 0.004, f, 1.5, 0.19, 0.96); ring(d, 0.004, f * 3.02, 1.05, 0.12, 0.97); ring(d, 0.006, f * 5.05, 0.5, 0.075, 0.98); hiss(d, 0, 0.3, r, { f: f * 3, q: 3.5, a: fall(1.6, 0.05, 0.012) }); hiss(d, 0.05, 0.8, r, { type: 'lp', f: 260, q: 0.7, a: fall(0.4, 0.2, 0.05) }); stone(d, 0.21, r, 210, 0.3); }],
  'mortar.travel': [2, 1.2, 0.06, (d, r, i) => { const f = t => (i ? 1180 : 1050) * (1 - 0.52 * (t / 1.2) ** 1.6); pipe(d, 0, 1.19, f, [1, 0.12], swell(0.5, 1.12, 1.2), { vib: 0.012, hz: 9 }); hiss(d, 0, 1.19, r, { f, q: 7, a: swell(1.2, 1.12, 1.2) }); }],
  'mortar.load': [3, 0.7, 0.07, (d, r, i) => { const m = [1, 0.93, 1.06][i]; rip(d, 0, 0.3, r, { rate: t => 90 - 120 * t, bands: [[420 * m, 4, 0.8], [900 * m, 4, 0.5]], a: swell(0.7, 0.2, 0.3) }); body(d, 0.31, r, { f: 92 * m, a: 1.3, tau: 0.045 }); steel(d, 0.31, r, { f: 128 * m, a: 0.8, n: 30, tau: 0.09, top: 1600, aspect: 2.6, curve: 2 }); link(d, 0.31, r, 700, 0.3, 0.02); }],
  // Segment Shell: a thin scored shell that rattles in the bore and flutters as it goes. The bounce is where it breaks.
  'splitbell.fire': [3, 1.3, 0.15, (d, r, i) => { const m = [1, 0.93, 1.07][i];
    body(d, 0, r, { f: 118 * m, a: 1.3, tau: 0.045 }); snap(d, 0, r, 1200, 1.1, 0.003); hiss(d, 0, 0.3, r, { f: 900 * m, q: 0.8, a: fall(1.3, 0.035, 0.0005) }); steel(d, 0.003, r, { f: 214 * m, a: 0.4, n: 20, tau: 0.09, top: 1700, curve: 2 });
    rip(d, 0.02, 0.6, r, { rate: t => 150 - 120 * t, bands: [[900 * m, 5, 0.5], [1500 * m, 5, 0.4]], a: fall(0.8, 0.12, 0.01) }); hiss(d, 0.05, 1.2, r, { type: 'lp', f: 420, q: 0.7, a: fall(0.4, 0.25, 0.04) }); }],
  'splitbell.bounce': [4, 0.95, 0.12, (d, r, i) => { const m = [1, 0.9, 1.1, 0.96][i]; snap(d, 0, r, 1500, 1.2, 0.003); body(d, 0, r, { f: 135, a: 0.8, tau: 0.025 }); [[0, 1.3], [0.032, 1.12], [0.071, 1]].forEach(([t, k]) => steel(d, t, r, { f: 330 * m * k, a: 0.7, n: 26, tau: 0.12, top: 3600, aspect: 1.3 + r() * 0.4 })); for (let k = 0; k < 7; k++) link(d, 0.13 + 0.35 * (k / 7) ** 1.3 + r() * 0.04, r, 1300 + r() * 900, 0.2, 0.014); }],
  // Hook Gun: a small charge, the hook sliding out, cable burning over the reel.
  'gaff.fire': [3, 0.95, 0.15, (d, r, i) => { const f = [73.4, 69.3, 77.8][i];
    pipe(d, 0, 0.4, t => f * (1 + 0.22 * Math.exp(-t * 30)), saw(24, 0.35), fall(0.8, 0.06, 0.001)); stone(d, 0, r, 640, 0.8);
    hiss(d, 0.02, 0.3, r, { f: t => 1100 + 8000 * t, q: 6, a: swell(1.6, 0.13, 0.3) }); rip(d, 0.09, 0.8, r, { rate: t => 74 - 62 * t, bands: [[960, 5, 0.8], [1720, 6, 0.8], [2900, 5, 0.4]], a: t => 0.8 * Math.min(1, t / 0.04) * Math.max(0, 1 - t / 0.8) }); }],
  'gaff.hit': [4, 0.45, 0.13, (d, r, i) => { const m = [1, 0.9, 1.1, 0.96][i]; snap(d, 0, r, 1000, 1, 0.003); body(d, 0, r, { f: 118 * m, a: 1.3, tau: 0.035 }); steel(d, 0, r, { f: 185 * m, a: 0.9, n: 34, tau: 0.08, top: 2400, curve: 2 }); rip(d, 0.01, 0.2, r, { rate: () => 130, bands: [[840 * m, 5, 0.8], [1500 * m, 5, 0.4]], a: fall(0.8, 0.05) }); }],
  'gaff.travel': [2, 1, 0.12, (d, r, i) => { for (let k = 0; k < 13; k++) { const t = k * (0.074 - i * 0.004) - 0.0011 * k * k; link(d, t, r, k % 2 ? 540 : 620, 0.6, 0.022); stone(d, t, r, 330, 0.5); } rip(d, 0, 0.9, r, { rate: () => 34, bands: [[210, 8, 0.8], [350, 9, 0.6]], a: swell(0.7, 0.3, 0.9) }); }],
  // Homing Rockets: three motors catch with a hiss, leave the rack one after the other, and draw away with a torn, sinking roar.
  'wicks.fire': [3, 1.5, 0.12, (d, r, i) => { const m = [1, 0.93, 1.07][i];
    [0, 0.13, 0.26].forEach((t, k) => { steel(d, t, r, { f: 420 * m * (1 - k * 0.07), a: 0.07, n: 14, tau: 0.03, top: 2400, aspect: 2.6 }); hiss(d, t, 0.4, r, { f: 2500 - k * 300, q: 1.4, a: swell(0.5, 0.05, 0.4) });
      const T = 1.15, f = u => (1750 - k * 170) * m * Math.exp(-u * 0.85); hiss(d, t + 0.03, T, r, { f, q: 2.6, a: u => swell(1.2, 0.34, T)(u) * (0.75 + 0.25 * Math.sin(u * (170 - k * 23) - 40 * u * u)) }); hiss(d, t + 0.03, T, r, { type: 'lp', f: u => f(u) * 0.3, q: 1.2, a: swell(0.5, 0.34, T) }); }); }],
  'wicks.hit': [3, 0.5, 0.1, (d, r, i) => { const m = [1, 1.12, 0.88][i]; snap(d, 0, r, 900, 0.9, 0.003); hiss(d, 0, 0.3, r, { f: 1500 * m, q: 0.9, a: fall(1.1, 0.04, 0.002) }); body(d, 0, r, { f: 115 * m, a: 1.1, tau: 0.035 }); steel(d, 0.004, r, { f: 260 * m, a: 0.6, n: 26, tau: 0.06, top: 2600 }); }],

  // Rocket Wheel: a steel wheel spun up on its axle and let slip. On the wall it grinds.
  'gutter.fire': [3, 0.9, 0.15, (d, r, i) => { const m = [1, 0.94, 1.07][i]; rip(d, 0, 0.75, r, { rate: t => 95 * m + 210 * Math.exp(-t * 5), bands: [[1900 * m, 6, 0.8], [3100 * m, 7, 0.5]], a: swell(1.1, 0.12, 0.75) }); steel(d, 0.004, r, { f: 560 * m, a: 0.9, n: 26, tau: 0.2, top: 5200, aspect: 1.05, curve: 0 }); snap(d, 0, r, 1600, 0.8, 0.002); }],
  'gutter.bounce': [3, 0.8, 0.11, (d, r, i) => { const m = [1, 0.92, 1.1][i]; snap(d, 0, r, 1500, 1, 0.003); rip(d, 0, 0.7, r, { rate: t => 260 * m - 120 * t, bands: [[1500 * m, 4, 0.8], [2700 * m, 5, 0.6]], a: fall(1.1, 0.2, 0.01) }); for (let k = 0; k < 14; k++) hiss(d, r() * 0.6, 0.015, r, { f: 2600 + r() * 1400, q: 2, a: fall(0.8, 0.003, 0.0003) }); }],
  'gutter.hit': [3, 0.5, 0.11, (d, r, i) => { const m = [1, 0.9, 1.1][i]; snap(d, 0, r, 1300, 1.1, 0.003); steel(d, 0, r, { f: 520 * m, a: 0.8, n: 30, tau: 0.12, top: 5000, aspect: 1.05 }); body(d, 0, r, { f: 130, a: 0.7, tau: 0.025 }); rip(d, 0.01, 0.22, r, { rate: () => 300, bands: [[2100 * m, 5, 0.7]], a: fall(0.8, 0.06) }); }],
  'gutter.load': [2, 0.45, 0.06, (d, r, i) => { steel(d, 0, r, { f: 610 + i * 40, a: 0.7, n: 20, tau: 0.09, top: 4200, aspect: 1.05 }); link(d, 0.14, r, 900, 0.7, 0.02); link(d, 0.26, r, 760, 0.8, 0.02); }],
  // Chain Shot: two short guns touched off together, and four yards of chain paid out between them.
  'shackle.fire': [3, 1.1, 0.16, (d, r, i) => { const m = [1, 0.93, 1.06][i]; for (const t of [0, 0.022]) { body(d, t, r, { f: 128 * m, a: 1.1, tau: 0.035 }); snap(d, t, r, 1100, 0.8, 0.003); } let t = 0.04; for (let k = 0; k < 24; k++) { link(d, t, r, [980, 1240, 1090, 1370][k % 4] * m * (0.95 + r() * 0.1), 0.75 * (1 - k / 30), 0.018); t += 0.019 + 0.0014 * k + r() * 0.008; } }],
  'shackle.bounce': [3, 0.5, 0.1, (d, r, i) => { const m = [1, 0.92, 1.09][i]; snap(d, 0, r, 1200, 1, 0.003); steel(d, 0, r, { f: 430 * m, a: 0.8, n: 18, tau: 0.06, top: 3600 }); for (let k = 0; k < 7; k++) link(d, 0.05 + k * 0.04 + r() * 0.02, r, 1050 + r() * 600, 0.5 - k * 0.05, 0.016); }],
  'shackle.hit': [3, 0.5, 0.11, (d, r, i) => { const m = [1, 0.9, 1.1][i]; body(d, 0, r, { f: 120 * m, a: 1.1, tau: 0.035 }); snap(d, 0, r, 1000, 0.9, 0.003); for (let k = 0; k < 6; k++) link(d, k * 0.032, r, 860 * m + k * 70, 0.7 - k * 0.09, 0.02); }],
  'shackle.load': [2, 0.55, 0.06, (d, r, i) => { for (let k = 0; k < 7; k++) link(d, k * 0.05, r, 900 + i * 50 + (k % 3) * 120, 0.5, 0.016); body(d, 0.4, r, { f: 125, a: 0.8, tau: 0.02 }); steel(d, 0.4, r, { f: 250, a: 0.7, n: 20, tau: 0.04, top: 2200 }); }],
  // High-Pressure Gun: the valve knocked open on a full bottle. Low, heavy, final.
  'winch.fire': [3, 1.3, 0.17, (d, r, i) => { const f = [55, 51.900, 58.300][i]; pipe(d, 0, 0.9, t => f * (1 + 0.35 * Math.exp(-t * 26)), saw(16, 0.7), fall(1.3, 0.16, 0.001)); stone(d, 0, r, 300, 1.2); body(d, 0.004, r, { f: 88, a: 1.6, tau: 0.06 }); rip(d, 0.03, 0.5, r, { rate: t => 60 - 90 * t, bands: [[520, 5, 0.7], [1000, 6, 0.4]], a: fall(1, 0.14, 0.01) }); }],
  'winch.bounce': [3, 0.45, 0.1, (d, r, i) => { const m = [1, 0.9, 1.1][i]; body(d, 0, r, { f: 100 * m, a: 1.4, tau: 0.045 }); steel(d, 0, r, { f: 170 * m, a: 0.8, n: 24, tau: 0.08, top: 1700 }); snap(d, 0, r, 800, 0.6, 0.004); }],
  'winch.hit': [3, 0.9, 0.14, (d, r, i) => { const m = [1, 0.9, 1.1][i]; body(d, 0, r, { f: 82 * m, a: 1.8, tau: 0.07 }); steel(d, 0, r, { f: 140 * m, a: 1, n: 34, tau: 0.14, top: 1900, curve: 2 }); for (let k = 0; k < 6; k++) stone(d, 0.06 + r() * 0.4, r, 260 + r() * 400, 0.35); }],
  'winch.load': [2, 0.75, 0.065, (d, r, i) => { for (let k = 0; k < 9; k++) { const t = k * (0.085 - k * 0.002); link(d, t, r, 520 + k * 22 + i * 20, 0.7, 0.018); stone(d, t, r, 300, 0.4); } }],
  // Cable Shot: a dull charge, then steel cable running off the drum.
  'revenant.fire': [3, 1.4, 0.16, (d, r, i) => { const m = [1, 0.94, 1.06][i]; body(d, 0, r, { f: 96 * m, a: 1.5, tau: 0.05 }); snap(d, 0, r, 900, 0.8, 0.004); hiss(d, 0, 0.5, r, { f: 700, q: 1, a: fall(1, 0.05, 0.002) });
    rip(d, 0.06, 1.25, r, { rate: t => 210 * m - 110 * t, bands: [[620 * m, 6, 0.8], [1350 * m, 7, 0.6]], a: swell(0.9, 0.25, 1.25) }); hiss(d, 0.06, 1.2, r, { f: t => 2300 * m - 900 * t, q: 5, a: swell(0.5, 0.2, 1.2) }); }],
  'revenant.bounce': [3, 0.6, 0.09, (d, r, i) => { const m = [1, 0.93, 1.08][i]; body(d, 0, r, { f: 130 * m, a: 0.9, tau: 0.03 }); steel(d, 0, r, { f: 300 * m, a: 0.6, n: 18, tau: 0.05, top: 2400 }); rip(d, 0.03, 0.5, r, { rate: t => 120 * m + 160 * t, bands: [[700 * m, 6, 0.7], [1500 * m, 7, 0.4]], a: swell(0.8, 0.1, 0.5) }); }],
  'revenant.hit': [3, 0.7, 0.11, (d, r, i) => { const m = [1, 0.9, 1.1][i]; body(d, 0, r, { f: 105 * m, a: 1.2, tau: 0.04 }); snap(d, 0, r, 1000, 0.8, 0.003); hiss(d, 0.02, 0.6, r, { f: t => 1300 * m * Math.exp(-t * 3) + 200, q: 5, a: fall(1.2, 0.12, 0.02) }); }],
  'revenant.load': [2, 0.4, 0.06, (d, r, i) => { body(d, 0, r, { f: 120, a: 0.9, tau: 0.03 }); steel(d, 0, r, { f: 230 + i * 15, a: 0.7, n: 24, tau: 0.05, top: 2100, curve: 2 }); link(d, 0.16, r, 700, 0.5, 0.02); }],
  // Splinter Shells: three light rounds in one breath; each bursts into slivers that sing off the wall.
  'glass.fire': [3, 0.9, 0.14, (d, r, i) => { const m = [1, 0.93, 1.08][i]; for (const t of [0, 0.03, 0.064]) { snap(d, t, r, 1500, 1.1, 0.0028); body(d, t, r, { f: 165 * m, a: 0.8, tau: 0.02 }); hiss(d, t, 0.1, r, { f: 1700 * m, q: 0.8, a: fall(1, 0.014, 0.0004) }); } hiss(d, 0.07, 0.8, r, { type: 'lp', f: 760, q: 0.7, a: fall(0.35, 0.14, 0.02) }); }],
  'glass.bounce': [4, 0.7, 0.1, (d, r, i) => { const m = [1, 0.9, 1.1, 1.04][i]; snap(d, 0, r, 2600, 1.4, 0.003); for (let k = 0; k < 15; k++) ring(d, 0.4 * (k / 15) ** 1.6 + r() * 0.015, (2300 + r() * 3300) * m, 0.5 * (1 - k / 18), 0.025); }],
  'glass.hit': [3, 0.45, 0.1, (d, r, i) => { const m = [1, 0.9, 1.1][i]; snap(d, 0, r, 2000, 1.2, 0.003); body(d, 0, r, { f: 150, a: 0.8, tau: 0.02 }); for (let k = 0; k < 9; k++) ring(d, k * 0.025 + r() * 0.01, (2000 + r() * 2800) * m, 0.4, 0.02); }],
  'glass.load': [2, 0.4, 0.05, (d, r, i) => { for (const t of [0, 0.12, 0.24]) { steel(d, t, r, { f: 520 + i * 40 + t * 200, a: 0.6, n: 16, tau: 0.03, top: 3200 }); body(d, t, r, { f: 170, a: 0.4, tau: 0.014 }); link(d, t + 0.03, r, 1100, 0.3, 0.012); } }],

  // ---------------- passive arms
  // Light Rocket Rack: two small rockets off the rail, one behind the other.
  'hive.work': [3, 0.75, 0.13, (d, r, i) => { const m = [1, 0.93, 1.07][i]; snap(d, 0, r, 1700, 2.6, 0.006); body(d, 0, r, { f: 150 * m, a: 0.7, tau: 0.02 }); for (const [t, k] of [[0, 1], [0.09, 1.12]]) hiss(d, t, 0.62, r, { f: u => 3400 * m * k * Math.exp(-u * 1.8) + 500, q: 1.1, a: u => fall(t ? 1 : 1.6, 0.11, 0.003)(u) * (0.8 + 0.2 * Math.sin(u * 190 * k)) }); }],
  // Concussion Thrower: a grenade that is all pressure and no iron.
  'toller.work': [3, 1.2, 0.16, (d, r, i) => { const m = [1, 0.93, 1.07][i]; blast(d, 0, r, { f0: 120 * m, f1: 40, tau: 0.1, a: 1.1, top: 900 }); snap(d, 0, r, 1000, 1.5, 0.005); hiss(d, 0, 0.35, r, { f: t => 1700 * Math.exp(-t * 14) + 300, q: 0.7, a: fall(1.4, 0.035, 0.0005) }); hiss(d, 0.04, 1.1, r, { type: 'lp', f: 300, q: 0.7, a: fall(0.6, 0.22, 0.03) }); }],
  // Cargo Crane: something heavy hits the rack, and the pawl clicks the hook home.
  'magpie.work': [3, 0.62, 0.11, (d, r, i) => { const m = [1, 0.96, 1.04][i]; body(d, 0, r, { f: 170 * m, a: 1.6, tau: 0.03 }); steel(d, 0, r, { f: 330 * m, a: 1.1, n: 18, tau: 0.06, top: 2400, aspect: 2 }); snap(d, 0, r, 900, 0.8, 0.003); for (let k = 0; k < 7; k++) link(d, 0.1 + k * 0.066, r, (640 + (k % 2) * 90) * m, 0.5, 0.012); }],
  // Tracked Charge: two electric motors wind up and the little tracks clatter off.
  'hound.work': [2, 0.6, 0.11, (d, r, i) => { pipe(d, 0, 0.58, t => (330 + i * 8) * (1 + 0.9 * Math.min(1, t / 0.4)), [1, 0.5, 0.7, 0.2, 0.3], swell(0.9, 0.12, 0.58)); hiss(d, 0, 0.58, r, { f: 1500, q: 3, a: swell(0.25, 0.12, 0.58) }); for (let k = 0; k < 11; k++) link(d, 0.05 + k * 0.045, r, 780 + (k % 3) * 130, 0.22, 0.01); }],
  // Wire Plane: a small two-stroke at full throttle, past and gone.
  'spindle.work': [3, 1.1, 0.11, (d, r, i) => { const m = [1, 0.93, 1.06][i], x = new Float32Array(Math.floor(1.05 * SR)); pipe(x, 0, 1.05, t => 205 * m * (1 + 0.22 * Math.sin(Math.PI * t / 1.05)), saw(20, 0.3), () => 1); hiss(d, 0, 1.05, r, { f: 1500 * m, q: 1.4, a: swell(1.7, 0.45, 1.05), src: x }); hiss(d, 0.1, 0.8, r, { f: t => 3300 * m - 1200 * t, q: 2, a: swell(0.5, 0.35, 0.8) }); body(d, 0.42, r, { f: 190, a: 0.6, tau: 0.02 }); }],
  // Swinging Shield: a plate swung into a shell's way.
  'warden.work': [3, 0.55, 0.14, (d, r, i) => { const m = [1, 0.92, 1.08][i]; body(d, 0, r, { f: 74 * m, a: 2, tau: 0.05 }); steel(d, 0, r, { f: 112 * m, a: 0.9, n: 22, tau: 0.09, top: 820, aspect: 1.1, curve: 3 }); hiss(d, 0, 0.12, r, { type: 'lp', f: 420, q: 0.8, a: fall(1.4, 0.022, 0.0006) }); }],
  // Roof Machine Gun: one short burst.
  'rattle.work': [4, 0.36, 0.13, (d, r, i) => { const n = 6 + i % 2; for (let k = 0; k < n; k++) { const t = k * 0.041 + r() * 0.004; snap(d, t, r, 1000, 0.8, 0.0022); ring(d, t, 1080 + (k % 2) * 90, 0.45, 0.008); thump(d, t, 260, 170, 0.45, 0.01); } link(d, n * 0.041 + 0.02, r, 1900, 0.2, 0.01); }],
  // Chain Flail: four turns, each one louder as it passes.
  'flail.work': [2, 2.1, 0.12, (d, r, i) => { for (let k = 0; k < 4; k++) { const t = k * 0.48 + 0.02; hiss(d, t, 0.5, r, { f: u => 170 + 270 * Math.sin(Math.min(1, u / 0.5) * Math.PI), q: 1.5, a: swell(3, 0.26, 0.5) }); hiss(d, t, 0.5, r, { type: 'lp', f: 170, q: 1, a: swell(1.2, 0.26, 0.5) }); for (let j = 0; j < 3; j++) link(d, t + 0.17 + j * 0.055 + r() * 0.02, r, 780 + r() * 260 + i * 40, 0.24, 0.02); } }],
  // Radio Plane: a little engine that climbs and drones away over the field.
  'crow.work': [3, 1.9, 0.12, (d, r, i) => { const m = [1, 0.95, 1.05][i], x = new Float32Array(Math.floor(1.85 * SR)); pipe(x, 0, 1.85, t => 84 * m * (1 + 0.3 * Math.min(1, t / 0.9) - 0.2 * Math.max(0, t - 1.1)), saw(22, 0.6), () => 1);
    hiss(d, 0.02, 1.85, r, { type: 'lp', f: 520 * m, q: 1, a: swell(1.8, 0.95, 1.85), src: x }); hiss(d, 0.02, 1.85, r, { f: 900 * m, q: 1.6, a: swell(0.7, 0.95, 1.85), src: x }); }],
  // Blast Charges: four dischargers a hair apart, then earth coming down.
  'bellows.work': [3, 1.25, 0.16, (d, r, i) => { const m = [1, 0.94, 1.06][i]; for (const [t, a] of [[0, 1], [0.018, 0.8], [0.041, 0.9], [0.06, 0.6]]) { blast(d, t, r, { f0: 140 * m, f1: 48, tau: 0.07, a: 0.6 * a, top: 1100 }); snap(d, t, r, 1100, 0.9 * a, 0.004); } hiss(d, 0.03, 0.9, r, { f: t => 900 * Math.exp(-t * 3) + 240, q: 0.7, a: fall(1, 0.16, 0.03) }); for (let k = 0; k < 10; k++) stone(d, 0.2 + r() * 0.7, r, 380 + r() * 500, 0.25); }],
  // Searchlight: a searchlight's shutter, then its carbon arc.
  'lamp.work': [3, 1.3, 0.09, (d, r, i) => { const m = [1, 0.94, 1.06][i]; link(d, 0, r, 820, 0.09, 0.014); link(d, 0.06, r, 700, 0.07, 0.014);      // a shutter, and the arc behind it: mains hum torn into a frying hiss
    rip(d, 0.07, 1.2, r, { rate: () => 100 * m, bands: [[1250 * m, 9, 0.7], [2300 * m, 10, 0.7], [3350, 9, 0.4]], a: swell(0.7, 0.12, 1.2) }); hiss(d, 0.07, 1.15, r, { f: 2900 * m, q: 1.6, a: swell(0.3, 0.1, 1.15) }); pipe(d, 0.07, 1.1, 100 * m, [1, 0.5, 0.8, 0.3, 0.5], swell(0.12, 0.2, 1.1)); }],
  // Sticky Bombs: a glass flask of glue in its sock, slapped down, and the fuse starts.
  'dripper.work': [3, 0.75, 0.12, (d, r, i) => { const m = [1, 0.92, 1.08][i], glug = (t, f, a, tau) => { hiss(d, t, tau * 6, r, { type: 'lp', f: u => f * (0.8 + 1.8 * Math.exp(-u / tau)), q: 3.5, a: fall(a, tau, 0.004) }); };
    glug(0, 115 * m, 1.8, 0.05); glug(0.085, 185 * m, 1.2, 0.03); steel(d, 0.15, r, { f: 250 * m, a: 0.35, n: 20, tau: 0.04, top: 1500 }); for (let k = 0; k < 9; k++) glug(0.2 + k * 0.034 + r() * 0.03, 260 + r() * 240, 0.5 - k * 0.04, 0.012); }],
  // Rear Deflector: one hard stroke on a sloped plate, and the shell scrapes off it.
  'mirror.work': [3, 1.4, 0.12, (d, r, i) => { const m = [1, 0.93, 1.07][i]; snap(d, 0, r, 1800, 1, 0.0025); body(d, 0, r, { f: 125, a: 0.6, tau: 0.03 }); steel(d, 0, r, { f: 390 * m, a: 1, n: 40, tau: 0.34, top: 4200, aspect: 1.18, curve: 0 }); rip(d, 0.004, 0.14, r, { rate: () => 240, bands: [[1900 * m, 4, 0.7], [3000 * m, 5, 0.4]], a: swell(0.5, 0.02, 0.14) }); }],
  // Field Welder: three short beads, the arc spitting at mains pitch.
  'stitcher.work': [2, 1.55, 0.13, (d, r, i) => { for (const [t, l] of [[0.04, 0.42], [0.58, 0.34], [1.04, 0.44]]) { snap(d, t, r, 1800, 0.6, 0.003); rip(d, t, l, r, { rate: () => 100 + i * 6, bands: [[1700, 4, 0.7], [3200, 5, 0.7]], a: swell(0.9, 0.03, l) }); hiss(d, t, l, r, { f: 3600, q: 1.1, a: swell(0.5, 0.03, l) }); for (let k = 0; k < 9; k++) hiss(d, t + r() * l, 0.014, r, { f: 2200 + r() * 2200, q: 2, a: fall(0.8, 0.003, 0.0003) }); } }],
  // ready again: the same material, one small gesture
  'rattle.ready': [1, 0.16, 0.05, (d, r) => { link(d, 0, r, 1500, 0.6, 0.01); link(d, 0.06, r, 1900, 0.6, 0.01); }],
  'flail.ready': [1, 0.4, 0.05, (d, r) => { for (let k = 0; k < 4; k++) link(d, k * 0.06, r, 860 + k * 60, 0.5 - k * 0.09, 0.022); }],
  'crow.ready': [1, 0.3, 0.05, (d, r) => { for (let k = 0; k < 4; k++) { body(d, k * 0.065, r, { f: 150 + k * 12, a: 0.6, tau: 0.012 }); hiss(d, k * 0.065, 0.05, r, { f: 900, q: 1.2, a: fall(0.6, 0.012, 0.001) }); } }],
  'bellows.ready': [1, 0.35, 0.05, (d, r) => { for (const t of [0, 0.09, 0.18]) { stone(d, t, r, 340, 0.4); steel(d, t, r, { f: 290, a: 0.5, n: 14, tau: 0.03, top: 1600 }); } }],
  'lamp.ready': [1, 0.4, 0.045, (d, r) => { link(d, 0, r, 820, 0.6, 0.014); link(d, 0.07, r, 690, 0.6, 0.02); }],
  'dripper.ready': [1, 0.25, 0.05, (d, r) => { for (const [t, f] of [[0, 190], [0.08, 150]]) hiss(d, t, 0.12, r, { type: 'lp', f: u => f * (1 + 2 * Math.exp(-u / 0.02)), q: 3, a: fall(1, 0.025, 0.003) }); link(d, 0.08, r, 700, 0.3, 0.012); }],
  'mirror.ready': [1, 0.5, 0.045, (d, r) => { hiss(d, 0, 0.16, r, { f: t => 2800 - 4000 * t, q: 2, a: swell(0.5, 0.08, 0.16) }); steel(d, 0.12, r, { f: 520, a: 0.7, n: 20, tau: 0.06, top: 3800, aspect: 1.18 }); }],
  'stitcher.ready': [1, 0.3, 0.05, (d, r) => { link(d, 0, r, 900, 0.5, 0.014); hiss(d, 0.08, 0.2, r, { f: 2600, q: 1.4, a: swell(0.7, 0.05, 0.2) }); }],

  'hive.ready': [1, 0.3, 0.05, (d, r) => { const x = new Float32Array(Math.floor(0.25 * SR)); pipe(x, 0, 0.25, () => 240, saw(18, 0.3), () => 1); hiss(d, 0, 0.25, r, { f: 2200, q: 1.5, a: t => 1.2 * swell(1, 0.1, 0.25)(t), src: x }); link(d, 0.22, r, 700, 0.4, 0.014); }],
  'toller.ready': [1, 0.3, 0.05, (d, r) => { stone(d, 0, r, 420, 0.4); steel(d, 0.08, r, { f: 310, a: 0.7, n: 16, tau: 0.04, top: 1800 }); body(d, 0.08, r, { f: 140, a: 0.6, tau: 0.02 }); }],
  'magpie.ready': [1, 0.25, 0.05, (d, r) => { for (let k = 0; k < 3; k++) link(d, k * 0.06, r, 660 + k * 40, 0.6, 0.014); }],
  'hound.ready': [1, 0.35, 0.05, (d, r) => { for (let k = 0; k < 7; k++) link(d, k * 0.04, r, 1000 + k * 60, 0.5, 0.009); }],
  'spindle.ready': [1, 0.45, 0.045, (d, r) => { const x = new Float32Array(Math.floor(0.42 * SR)); pipe(x, 0, 0.42, t => 60 + 260 * t, saw(18, 0.3), () => 1); hiss(d, 0, 0.42, r, { f: 1300, q: 1.4, a: swell(1.2, 0.3, 0.42), src: x }); }],
  'warden.ready': [1, 0.3, 0.05, (d, r) => { body(d, 0, r, { f: 130, a: 0.8, tau: 0.02 }); steel(d, 0, r, { f: 240, a: 0.7, n: 16, tau: 0.05, top: 1300, aspect: 1.1 }); }],

  // ---------------- class abilities
  'procession.fire': [2, 1.9, 0.15, (d, r, i) => { const m = i ? 0.94 : 1; for (let k = 0; k < 4; k++) { const t = 0.02 + k * 0.42; link(d, t, r, 760 * m, 0.6, 0.02); rip(d, t + 0.04, 0.12, r, { rate: () => 190, bands: [[1000 * m, 5, 0.7], [1700 * m, 5, 0.4]], a: swell(0.6, 0.08, 0.12) }); body(d, t + 0.17, r, { f: 118 * m, a: 1.1, tau: 0.03 }); steel(d, t + 0.17, r, { f: (225 + k * 12) * m, a: 0.8, n: 24, tau: 0.05, top: 2200, curve: 2 }); }
    pipe(d, 0, 1.85, t => 62 * m + 14 * t, saw(12, 0.8), swell(0.35, 0.5, 1.85)); }],
  'ram.fire': [2, 1.2, 0.17, (d, r, i) => { pipe(d, 0, 0.95, t => 46 + 62 * t, saw(18, 0.7), swell(1.1, 0.7, 0.95)); hiss(d, 0, 0.95, r, { type: 'lp', f: t => 240 + 700 * t, q: 1, a: swell(1.7, 0.75, 0.95) }); for (let k = 0; k < 13; k++) link(d, 0.02 + 0.8 * (k / 13) ** 0.8, r, 420 + k * 16 + i * 20, 0.3, 0.02); rip(d, 0.1, 0.8, r, { rate: t => 60 + 110 * t, bands: [[330, 8, 0.8], [700, 9, 0.5]], a: swell(0.8, 0.6, 0.8) }); }],
  'ram.hit': [2, 0.9, 0.18, (d, r, i) => { snap(d, 0, r, 600, 1, 0.006); thump(d, 0, 130, 38, 1.7, 0.12, 2.4); sheet(d, 0, r, 172 + i * 12, 0.8, 0.13); for (let k = 0; k < 9; k++) stone(d, 0.08 + r() * 0.5, r, 300 + r() * 500, 0.3); }],
  'slip.fire': [3, 0.62, 0.14, (d, r, i) => { thump(d, 0, 210, 70, 0.6, 0.03); hiss(d, 0, 0.55, r, { f: t => 420 + 1150 * Math.sin(Math.min(1, t / 0.42) * Math.PI * 0.62) ** 2, q: 1.4, a: swell(1.6, 0.16, 0.55) }); pipe(d, 0.01, 0.42, t => (150 + i * 12) * (1 + 1.9 * t / 0.42), saw(8, 1.1), swell(0.4, 0.2, 0.42)); for (let k = 0; k < 5; k++) hiss(d, 0.05 + k * 0.05, 0.03, r, { f: 1900, q: 1.5, a: fall(0.5, 0.006, 0.001) }); }],
  'burrow.fire': [2, 1.5, 0.16, (d, r, i) => { for (let k = 0; k < 5; k++) { const t = k * 0.15; hiss(d, t, 0.16, r, { f: 780 - k * 90, q: 1.1, a: fall(1, 0.035, 0.01) }); stone(d, t, r, 260, 0.5); } hiss(d, 0.1, 1.35, r, { type: 'lp', f: t => 620 * Math.exp(-t * 1.6) + 70, q: 0.9, a: swell(2.6, 0.45, 1.35) }); pipe(d, 0, 1.3, t => 88 - 40 * t, saw(10, 0.8), swell(0.6, 0.3, 1.3)); for (let k = 0; k < 10; k++) stone(d, 0.6 + r() * 0.8, r, 180 + r() * 300, 0.25); link(d, 0.05, r, 900 + i * 60, 0.3, 0.02); }],
  'burrow.hit': [2, 1.1, 0.17, (d, r, i) => { thump(d, 0.02, 120 - i * 22, 45, 0.8, 0.1, 2); body(d, 0.01, r, { f: 80 + i * 16, a: 1.4, tau: 0.07 + i * 0.02 }); hiss(d, 0, 0.8, r, { f: t => 1100 * Math.exp(-t * 3) + 260, q: 0.8, a: fall(1.7, 0.12, 0.02) }); for (let k = 0; k < 16; k++) stone(d, 0.08 + 0.8 * (k / 16) ** 1.2, r, 300 + r() * 700, 0.4 * (1 - k / 22)); sheet(d, 0.05, r, 240, 0.3, 0.08); }],
  'pair.fire': [1, 1.3, 0.12, (d, r) => { rip(d, 0, 0.3, r, { rate: t => 90 + 120 * t, bands: [[900, 5, 0.6], [1500, 6, 0.4]], a: swell(0.6, 0.24, 0.3) }); for (const [t, f, a] of [[0.32, 610, 0.7], [0.5, 520, 0.6]]) { link(d, t, r, f, a, 0.03); thump(d, t, 130, 58, 0.8 * a, 0.07); steel(d, t, r, { f: f * 0.45, a: 0.7 * a, n: 24, tau: 0.1, top: 2400, curve: 2 }); } hiss(d, 0.55, 0.7, r, { type: 'lp', f: t => 900 - 700 * t, q: 0.8, a: fall(0.5, 0.18, 0.03) }); }],
  // what a better grade adds: weight below at 1, finer fittings that ring along at 2 and 3
  'grade_weight': [2, 0.4, 0.1, (d, r, i) => thump(d, 0, 96 + i * 8, 41, 1, 0.09, 1.3)],
  'grade_glimmer': [4, 0.5, 0.035, (d, r, i) => { steel(d, 0.012, r, { f: [420, 370, 470, 395][i], a: 0.7, n: 34, tau: 0.09, top: 4600, aspect: 1.6 }); for (let k = 0; k < 3; k++) link(d, 0.05 + k * 0.045 + r() * 0.015, r, 1500 + r() * 700, 0.3, 0.012); }],
};
/** Powder behind the other guns: [size, share, seconds, loudness, options]. Each keeps its own voice on top of it; the hose and the wicks burn no charge. */
const POWDER = {
  nail: [0.22, 0.16, 0.3, 0.165, { tail: 0.3 }], scatter: [0.7, 0.8, 1.3, 0.2, { crack: 2.2, tail: 0.7 }], skipper: [0.8, 0.3, 1, 0.175, { tail: 0.5 }], censer: [1.3, 0.55, 1.6, 0.17, { crack: 0.3 }], psalm: [1.1, 0.2, 1.4, 0.17, { tail: 0.6 }],
  vigil: [3, 1.1, 3.2, 0.23, { tail: 1.3, crack: 1.4 }], mortar: [2.2, 0.9, 2.2, 0.2, { crack: 0.1, tail: 0.6 }], splitbell: [0.9, 0.35, 1.5, 0.145], gaff: [1, 0.25, 1.2, 0.17, { tail: 0.4 }],
  gutter: [0.7, 0.3, 1.1, 0.17, { tail: 0.4 }], shackle: [0.95, 0.4, 1.4, 0.175, { crack: 1.4, tail: 0.5 }], winch: [1.9, 0.6, 1.9, 0.19, { crack: 0.3, tail: 0.8 }], revenant: [1.2, 0.35, 1.7, 0.165, { crack: 0.6, tail: 0.5 }], glass: [0.5, 0.35, 1.1, 0.165, { crack: 1.2, tail: 0.3 }],
};
for (const [k, [size, a, sec, lu, o]] of Object.entries(POWDER)) { const c = R[k + '.fire'], own = c[3]; R[k + '.fire'] = [c[0], Math.max(c[1], sec), lu, (d, r, i) => { cannon(d, 0, r, { size: size * [1, 1.07, 0.94, 1.03][i], a, ...o }); own(d, r, i); }]; }

for (const [name, [n, sec, lu, fill]] of Object.entries(R)) shelve(name, [n, sec, { lu }, fill]);

// ------------------------------------------------------------------ the Long Below: doors, things on the floor, the cart and the way down
const coin = (d, at, r, f, a) => loose(d, at, r, f, a * 1.2, 0.02);      // scrap, not money: bent bits of plate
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
  'pick.spare': [2, 0.55, 0.11, (d, r, i) => { for (const [t, f] of [[0, 215], [0.15, 190]]) { body(d, t, r, { f: 120, a: 1.1, tau: 0.03 }); steel(d, t, r, { f: f + i * 9, a: 0.75, n: 24, tau: 0.06, top: 2000, aspect: 2.6, curve: 2 }); } hiss(d, 0.22, 0.18, r, { f: 520, q: 2, a: swell(0.4, 0.06, 0.18) }); }],
  'pick.scrap': [6, 0.3, 0.085, (d, r, i) => { const f = [620, 700, 560, 760, 660, 590][i]; steel(d, 0, r, { f: f * 0.5, a: 1, n: 24, tau: 0.026, top: 1500, aspect: 1.6 }); coin(d, 0.035 + r() * 0.025, r, f * (0.9 + r() * 0.4), 0.35); hiss(d, 0, 0.05, r, { f: 480, q: 1.5, a: fall(0.7, 0.008, 0.0006) }); }],
  'pick.key': [2, 0.65, 0.09, (d, r, i) => { [0, 0.07, 0.12, 0.21, 0.3].forEach((t, k) => link(d, t, r, [560, 670, 490, 630, 520][k] + i * 30, 0.6 - k * 0.08, 0.024)); body(d, 0.3, r, { f: 130, a: 0.6, tau: 0.02 }); }],
  // The ambulance bag: buckles, a dressing torn open, the hatch, and the engine turns over again.
  'pick.life': [1, 1.6, 0.11, (d, r) => { link(d, 0, r, 700, 0.5, 0.02); link(d, 0.09, r, 860, 0.4, 0.018); hiss(d, 0.2, 0.3, r, { f: t => 1400 + 2200 * t, q: 1.1, a: swell(0.9, 0.2, 0.3) }); for (const t of [0.62, 0.86]) { body(d, t, r, { f: 110, a: 1, tau: 0.03 }); steel(d, t, r, { f: 230, a: 0.6, n: 22, tau: 0.05, top: 2000, curve: 2 }); }
    pipe(d, 0.9, 0.7, t => 44 + 40 * t, saw(14, 0.8), swell(0.6, 0.3, 0.7)); hiss(d, 0.9, 0.7, r, { type: 'lp', f: 320, q: 0.9, a: swell(1, 0.3, 0.7) }); }],
  // Paid: scrap counted out into an ammunition box, and the lid shut on it.
  'buy': [2, 0.95, 0.12, (d, r, i) => { [0, 0.1, 0.19, 0.27, 0.34].forEach((t, k) => { coin(d, t, r, [940, 1060, 880, 1150, 1010][k] + i * 30, 0.55); hiss(d, t, 0.04, r, { f: 420, q: 1.6, a: fall(0.5, 0.007, 0.0006) }); }); body(d, 0.52, r, { f: 98, a: 1.9, tau: 0.05 }); steel(d, 0.52, r, { f: 160 + i * 8, a: 0.7, n: 34, tau: 0.09, top: 1700, curve: 2 }); }],
  // The floor over the shaft slides away and the cold comes up.
  'shaft': [1, 2.8, 0.14, (d, r) => { thump(d, 0, 110, 38, 1.2, 0.14, 2); rip(d, 0.1, 1.7, r, { rate: t => 14 + 16 * t, bands: [[150, 7, 1], [340, 9, 0.5]], a: swell(1, 0.6, 1.7) }); hiss(d, 0.1, 1.8, r, { type: 'lp', f: 210, q: 1, a: swell(2.4, 0.9, 1.8) });
    thump(d, 1.75, 85, 34, 1.3, 0.13, 2); hiss(d, 1.1, 1.65, r, { f: t => 300 + 160 * Math.sin(t * 2.1), q: 5, a: swell(1.5, 0.8, 1.65) }); }],
  // Down on the chain: the brake lets go, links run, everything sinks a fifth, and the last thud is far below.
  'descend': [1, 3.1, 0.15, (d, r) => { sheet(d, 0, r, 210, 0.7, 0.08); let t = 0.12; for (let k = 0; k < 30 && t < 2.3; k++) { link(d, t, r, 700 - k * 12, 0.42 * (1 - k / 36), 0.02); t += 0.15 - 0.075 * Math.sin(Math.PI * Math.min(1, k / 27)); }
    pipe(d, 0.1, 2.5, t => 92 * 2 ** (-0.62 * t / 2.5), saw(12, 1), swell(0.7, 0.5, 2.5), { vib: 0.006, hz: 3 }); hiss(d, 0.1, 2.5, r, { type: 'lp', f: t => 700 * Math.exp(-t * 0.8) + 90, q: 0.9, a: swell(1.5, 0.7, 2.5) }); thump(d, 2.45, 78, 31, 1.3, 0.11, 2); }],
  // The freight lift: its chains let go and pour down the shaft.
  'lift.free': [1, 1.1, 0.12, (d, r) => { link(d, 0, r, 1180, 0.7, 0.02); sheet(d, 0.05, r, 230, 0.5, 0.05); for (let k = 0; k < 15; k++) link(d, 0.08 + 0.6 * (k / 15) ** 0.8, r, 880 - k * 26, 0.5 * (1 - k / 20), 0.018); thump(d, 0.74, 105, 48, 0.9, 0.07, 2); }],
  // Winch and chain on the way down, quick; the lid meets the other floor.
  'lift.ride': [1, 1.25, 0.14, (d, r) => { thump(d, 0, 120, 60, 0.8, 0.05); link(d, 0.02, r, 760, 0.6, 0.02); for (let k = 0; k < 11; k++) link(d, 0.07 + k * 0.047, r, 720 - k * 24, 0.42 - k * 0.015, 0.016); pipe(d, 0.03, 0.66, t => 104 * 2 ** (-0.7 * t / 0.66), saw(12, 1), swell(0.6, 0.2, 0.66), { vib: 0.006, hz: 4 }); hiss(d, 0.03, 0.68, r, { type: 'lp', f: 420, q: 0.9, a: swell(1.2, 0.3, 0.68) });
    thump(d, 0.7, 92, 38, 1.4, 0.1, 2); sheet(d, 0.7, r, 190, 0.6, 0.09); link(d, 0.8, r, 620, 0.3, 0.024); }],
};
for (const [name, [n, sec, lu, fill]] of Object.entries(B)) shelve('below_' + name, [n, sec, { lu }, fill]);
/** Names of the baked sounds that only the Long Below needs, the ones wanted without warning first. */
export const BELOW = Object.keys(B).map(k => 'below_' + k);

// ------------------------------------------------------------------ the table the engine (and dev/gear-test) reads
const cue = (name, vol = 1, send = 0.2, o = {}) => ({ name, takes: R[name][0], vol, send, ...o });
export const ARMS = {
  mourner: { fire: cue('mourner.fire', 0.84, 0.1), load: cue('mourner.load', 1, 0.08, { at: 0.2, gap: 0.45 }) },
  nail: { fire: cue('nail.fire', 0.95, 0.12), hit: cue('nail.hit') },
  scatter: { fire: cue('scatter.fire', 0.95, 0.16), load: cue('scatter.load', 1, 0.08, { at: 0.38, gap: 0.6 }), hit: cue('scatter.hit') },
  skipper: { fire: cue('skipper.fire', 1, 0.2), bounce: cue('skipper.bounce', 1, 0.3) },
  censer: { fire: cue('censer.fire', 1, 0.2), hit: cue('censer.hit', 0.6, 0.35) },
  psalm: { fire: cue('psalm.fire', 1, 0.35), load: cue('psalm.load', 1, 0.08, { at: 0.42, gap: 0.6 }), bounce: cue('psalm.bounce', 1, 0.4) },
  vigil: { fire: cue('vigil.fire', 1.1, 0.5), load: cue('vigil.load', 1, 0.1, { at: 0.62 }) },
  ashhose: { fire: cue('ashhose.fire', 1, 0.15), loop: cue('ashhose_loop', 0.9, 0.12), load: cue('ashhose.load', 1, 0.2) },
  mortar: { fire: cue('mortar.fire', 1.1, 0.3), travel: cue('mortar.travel', 1, 0.3), load: cue('mortar.load', 1, 0.1, { at: 0.55 }) },
  splitbell: { fire: cue('splitbell.fire', 1, 0.35), bounce: cue('splitbell.bounce', 1, 0.4) },
  gaff: { fire: cue('gaff.fire', 1, 0.16), travel: cue('gaff.travel', 1, 0.2), hit: cue('gaff.hit', 1, 0.2) },
  wicks: { fire: cue('wicks.fire', 1.1, 0.5), hit: cue('wicks.hit', 1, 0.35) },
  gutter: { fire: cue('gutter.fire', 1, 0.2), bounce: cue('gutter.bounce', 1, 0.3), hit: cue('gutter.hit'), load: cue('gutter.load', 1, 0.08, { at: 0.35, gap: 0.6 }) },
  shackle: { fire: cue('shackle.fire', 1, 0.2), bounce: cue('shackle.bounce', 1, 0.3), hit: cue('shackle.hit'), load: cue('shackle.load', 1, 0.08, { at: 0.35, gap: 0.7 }) },
  winch: { fire: cue('winch.fire', 1.05, 0.25), bounce: cue('winch.bounce', 1, 0.3), hit: cue('winch.hit', 1, 0.3), load: cue('winch.load', 1, 0.08, { at: 0.4, gap: 0.6 }) },
  revenant: { fire: cue('revenant.fire', 1, 0.4), bounce: cue('revenant.bounce', 1, 0.35), hit: cue('revenant.hit', 1, 0.3), load: cue('revenant.load', 1, 0.08, { at: 0.5, gap: 0.7 }) },
  glass: { fire: cue('glass.fire', 1, 0.25), bounce: cue('glass.bounce', 1, 0.35), hit: cue('glass.hit'), load: cue('glass.load', 1, 0.08, { at: 0.4, gap: 0.6 }) },
  ...Object.fromEntries(PASSIVES.map(p => [p.key, { work: cue(p.key + '.work', 0.8, { mirror: 0.45, bellows: 0.4, lamp: 0.35, stitcher: 0.2, crow: 0.3, toller: 0.45, hive: 0.2, spindle: 0.25, warden: 0.25 }[p.key] || 0.15), ready: cue(p.key + '.ready', 0.8, 0.1) }])),
  procession: { fire: cue('procession.fire', 1, 0.45) }, ram: { fire: cue('ram.fire', 1, 0.2), hit: cue('ram.hit', 1, 0.3) },
  slip: { fire: cue('slip.fire', 1, 0.25) }, burrow: { fire: cue('burrow.fire', 1, 0.25), hit: cue('burrow.hit', 1, 0.35) },
  pair: { fire: cue('pair.fire', 1, 0.5) },
};
export const SKILLS = ['procession', 'ram', 'slip', 'burrow'];
/** Baked sounds of one gun, passive or ability, for warming. */
export const soundsOf = key => (ARMS[key] ? Object.values(ARMS[key]).map(c => c.name) : []);
export const gunArms = i => (Number.isInteger(i) && GUNS[i] ? ARMS[GUNS[i].key] : null);
export const passiveArms = i => (Number.isInteger(i) && PASSIVES[i] ? ARMS[PASSIVES[i].key] : null);
