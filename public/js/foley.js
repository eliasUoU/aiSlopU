// GRAVETREAD foley: longer noises, computed once into buffers and shared by every context. Nothing here is recorded.
// foley(name, i) -> AudioBuffer (variant i, wrapped). warm(names) queues baking; bakeOne(ms) works on it for about that long.
// A recipe only writes down its steps (op); they run later, one after the other, so that even eleven seconds of wind never hold up a frame.
export const SR = 22050;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, f) => a + (b - a) * f;

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

let steps = null, loopBy = 0;
export const op = fn => { if (steps) steps.push(fn); else fn(); };

// ------------------------------------------------------------------ building blocks (d = samples, times in seconds)
/** A struck partial: decaying sine, tau = time to fall to 1/e. bend = frequency ratio at the end. */
export function ring(d, at, f, a, tau, bend = 1) { op(() => ringNow(d, at, f, a, tau, bend)); }
function ringNow(d, at, f, a, tau, bend) {
  let i = Math.floor(at * SR), ph = 0; const n = Math.min(d.length, i + Math.floor(tau * 6 * SR)), k = Math.exp(-1 / (tau * SR)), b = Math.pow(bend, 1 / (tau * 3 * SR));
  let g = a, w = TAU * f / SR;
  for (let j = 0; i < n; i++, j++) { d[i] += g * Math.sin(ph) * (j < 24 ? j / 24 : 1); ph += w; w *= b; g *= k; }
}
/** Filtered noise. f and a are functions of time since the start (or numbers); type lp | bp | hp. src replaces the noise. */
export function hiss(d, at, dur, r, { type = 'bp', f = 800, q = 1, a = 1, src = null }) {
  const i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(dur * SR)), F = typeof f === 'function' ? f : () => f, A = typeof a === 'function' ? a : () => a;
  const k = 1 / q, PIECE = 24000; let s1 = 0, s2 = 0, g = 0, h = 0, amp = 0;
  for (let from = 0; from < n; from += PIECE) op(() => {
    for (let i = from, to = Math.min(n, from + PIECE); i < to; i++) {
      if (i % 16 === 0) { const t = i / SR; g = Math.tan(Math.PI * clamp(F(t), 20, SR * 0.45) / SR); h = 1 / (1 + g * (g + k)); amp = A(t); }
      const x = src ? src[i] : r() * 2 - 1, v1 = h * (s1 + g * (x - s2)), v2 = s2 + g * v1;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      d[i0 + i] += amp * (type === 'lp' ? v2 : type === 'bp' ? v1 * k : x - k * v1 - v2);
    }
  });
}
export const fall = (a, tau, att = 0.002) => t => a * Math.min(1, t / att) * Math.exp(-t / tau);
export const swell = (a, top, end) => t => (t < top ? a * (t / top) ** 1.5 : a * Math.max(0, 1 - (t - top) / (end - top)) ** 1.5);
/** Dull stone: two short noise knocks and a low body. */
export function stone(d, at, r, f, a) { hiss(d, at, 0.16, r, { f, q: 3, a: fall(a * 1.6, 0.022) }); ring(d, at, f * 0.45, a * 0.6, 0.03, 0.7); }
/** Modes of a held plate (ratios to the lowest), denser and denser upwards; curve = how much the shell's bend lifts the lowest ones. */
const plates = new Map();
function modesOf(aspect, curve) {
  const key = aspect.toFixed(2) + '/' + curve; let L = plates.get(key); if (L) return L; L = [];
  for (let m = 1; m < 34; m++) for (let n = 1; n < 26; n++) { const q = m * m + (aspect * n) ** 2; L.push([Math.hypot(q, curve * 4 * m * m / q), m, n]); }
  L.sort((x, y) => x[0] - y[0]); const f0 = L[0][0]; for (const x of L) x[0] /= f0;
  plates.set(key, L); return L;
}
/** A struck steel plate. f = lowest mode Hz, n = how many modes, a = level, tau = decay of the lowest, top = Hz above which the contact is too soft to reach, x/y = where it is struck.
 *  Each mode is a resonator driven by the same few milliseconds of rough contact, so no two takes ring alike and there is no clean onset. */
export function steel(d, at, r, { f, n = 40, a = 1, tau = 0.2, top = 2500, aspect = 1.41, curve = 0.5, x = 0.23 + r() * 0.2, y = 0.2 + r() * 0.23 }) {
  const all = modesOf(aspect, curve), pick = [], lim = SR * 0.44; let sum = 0;
  for (let i = 0, step = 1; pick.length < n && i < all.length; i += step) {               // every low mode, then a thinning choice of the crowd above
    const [k, mm, nn] = all[i], hz = f * k * (0.985 + r() * 0.03); if (hz > lim) break; if (pick.length > n * 0.55) step = 1 + Math.floor(r() * 4);
    const w = (0.25 + Math.abs(Math.sin(Math.PI * mm * x) * Math.sin(Math.PI * nn * y))) * (0.7 + r() * 0.6) / (1 + (hz / top) ** 2) * Math.min(1, 0.3 + i * 0.1); sum += w * w;
    pick.push([hz, w * (r() < 0.5 ? -1 : 1), tau * (hz / f) ** -0.5 * (0.75 + r() * 0.5) * (i < 3 ? 0.55 + i * 0.12 : 1)]);
  }
  const g0 = a * 1.5 / Math.sqrt(sum), X = Float64Array.from({ length: 34 }, (_, i) => (i ? 0 : 1) + (r() * 2 - 1) * 0.55 * Math.exp(-i / 11)), i0 = Math.floor(at * SR);
  for (let p = 0; p < pick.length; p += 12) op(() => { for (const [hz, w, t] of pick.slice(p, p + 12)) {
    const W = TAU * hz / SR, k = Math.exp(-1 / (t * SR)), c1 = 2 * k * Math.cos(W), c2 = -k * k, g = g0 * w * Math.sin(W), end = Math.min(d.length, i0 + Math.floor(t * 6.5 * SR)); let y1 = 0, y2 = 0;
    for (let i = i0, j = 0; i < end; i++, j++) { const v = c1 * y1 + c2 * y2 + (j < 34 ? g * X[j] : 0); y2 = y1; y1 = v; d[i] += v; }
  } });
}
/** Struck sheet: a small plate with a hard edge. */
export function sheet(d, at, r, f, a, tau) { steel(d, at, r, { f: f * 0.72, a: a * 1.15, n: 22, tau, top: 2000, aspect: 1.25 + r() * 0.5 }); hiss(d, at, 0.04, r, { f: Math.min(3200, f * 4), q: 1, a: fall(a, 0.006, 0.0005) }); }
/** One loose fitting: a link, a bolt, a clip. */
export function loose(d, at, r, f, a, tau = 0.018) { steel(d, at, r, { f: f * 0.72, a: a * 0.85, n: 10, tau: tau * 1.3, top: 1900, aspect: 1.2 + r() * 0.9 }); hiss(d, at, 0.012, r, { f: Math.min(2200, f * 1.4), q: 1.2, a: fall(a * 0.6, 0.002, 0.0003) }); }
/** Weight without a note: a blow of low noise sinking a little, and a handful of quick, dead modes of the thing it lands on. */
export function noiseBody(d, at, r, { f = 100, a = 1, tau = 0.05 }) {
  hiss(d, at, tau * 7, r, { type: 'lp', f: t => f * (1.15 + 1.9 * Math.exp(-t / (tau * 0.6))), q: 0.62, a: fall(a * 2, tau * 0.9, 0.0012) });
  for (const m of [0.72, 0.98, 1.27, 1.62, 2.08]) ring(d, at, f * m * (0.94 + r() * 0.12), a * 0.42 * (0.75 + r() * 0.5), tau * 0.72 / m ** 0.6, 0.86);
}
/** Underwater or thick bubble: a sine that rises as it dies. */
export const bubble = (d, at, f, a, tau) => ring(d, at, f, a, tau, 1.9);
/** Stick and slip: uneven impulses into a set of resonances; the sound of iron being torn or a track dragged. */
export function rip(d, at, dur, r, { rate, bands, a }) {
  const n = Math.floor(dur * SR), x = new Float32Array(n); let next = 0;
  op(() => { for (let i = 0; i < n; i++) if (i >= next) { const v = (0.4 + r()) * (r() < 0.5 ? -1 : 1); x[i] = v * 9; if (i + 1 < n) x[i + 1] = -v * 5; next = i + SR / (rate(i / SR) * (0.55 + r() * 0.9)); } });
  for (const [f, q, g] of bands) hiss(d, at, dur, r, { f: t => f * (1 + 0.12 * Math.sin(t * 9 + f)), q, a: t => g * a(t), src: x });
}
export function blast(d, at, r, { f0 = 92, f1 = 26, tau = 0.32, a = 1, top = 1500 }) {
  const n = Math.min(d.length, Math.floor((at + tau * 5) * SR)); let ph = 0;
  op(() => { for (let i = Math.floor(at * SR), j = 0; i < n; i++, j++) { const t = j / SR; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * 11)) / SR; d[i] += a * Math.tanh(1.7 * Math.sin(ph)) * Math.min(1, t / 0.004) * Math.exp(-t / tau); } });
  hiss(d, at, tau * 4, r, { type: 'lp', f: t => 90 + top * Math.exp(-t / (tau * 0.45)), q: 0.8, a: fall(a * 1.5, tau * 0.75) });
}
/**
 * A big gun or a charge: a steep pressure front, a chest-deep push without a note, the roar behind it rolling off, and the shot coming back from the walls.
 * size 1 is a tank gun; larger is lower and longer. Everything is driven together into saturation, as a loud thing is in the ear.
 */
export function cannon(d, at, r, { size = 1, a = 1, crack = 1, tail = 1, drive = 1.5 } = {}) {
  const n = Math.min(d.length - Math.floor(at * SR), Math.floor((0.35 + 1.25 * size * tail) * SR)); if (n < 1) return; const x = new Float32Array(n), z = Math.sqrt(size), dur = n / SR; let ph = 0, slow = 0;
  hiss(x, 0, 0.08, r, { type: 'hp', f: 1100 / z, q: 0.7, a: fall(1.7 * crack, 0.006 * z, 0.0001) });                              // the front
  hiss(x, 0, 0.5 * z, r, { type: 'lp', f: t => 320 / z + 4600 / z * Math.exp(-t * 20 / z), q: 0.6, a: fall(7, 0.055 * z, 0.0004) });    // muzzle blast
  hiss(x, 0, 0.4 * z, r, { f: t => 210 / z + 420 / z * Math.exp(-t * 14), q: 0.7, a: fall(5, 0.07 * z, 0.001) });                         // what small speakers can still give of its weight
  op(() => { for (let i = 0; i < n; i++) {                                                                                        // the push: a falling sub, its pitch shaken so that it never becomes a drum
    const t = i / SR; slow += 0.02 * ((r() * 2 - 1) - slow); ph += TAU * (34 + 78 * Math.exp(-t * 19)) / z * (1 + 1.6 * slow) / SR;
    x[i] += 1.15 * Math.tanh(2.4 * Math.sin(ph)) * Math.min(1, t / 0.0025) * Math.exp(-t / (0.12 * z));
  } });
  hiss(x, 0.02, dur, r, { type: 'lp', f: t => 170 / z + 900 / z * Math.exp(-t * 4.2 / z), q: 0.6, a: fall(2.6 * tail, 0.24 * z, 0.03) });     // the roar
  for (const [t, g, f] of [[0.085, 0.7, 1100], [0.17, 0.45, 760], [0.31, 0.28, 480]]) hiss(x, t * z, 0.3, r, { type: 'lp', f, q: 0.6, a: fall(g * tail * 1.9, 0.045 * z, 0.008) });
  op(() => { const i0 = Math.floor(at * SR); for (let i = 0; i < n; i++) d[i0 + i] += a * 1.6 * Math.tanh(drive * x[i] / 1.6); });
}
/** The same small vocabulary as a live Voice in audio.js (tone, noise, metal, play), written into a buffer instead of a graph. */
export class Sketch {
  constructor(d, r) { this.d = d; this.r = r; }
  env(peak, dur, attack = 0.002) { const tau = Math.max(0.004, (dur - attack) / 5); return t => (t < attack ? peak * t / attack : peak * Math.exp(-(t - attack) / tau)); }
  tone(f0, f1, dur, peak, { at = 0, attack, type = 'sine', fall: over } = {}) {
    const d = this.d, e = this.env(peak, dur, attack), i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(dur * SR)), T = over || dur, k = Math.log(Math.max(12, f1) / f0);
    op(() => { let ph = 0, w = 0, g = 0, dg = 0; for (let i = 0; i < n; i++) { if (i % 16 === 0) { const t = i / SR; w = f0 * Math.exp(k * Math.min(1, t / T)) / SR; g = e(t); dg = (e(t + 16 / SR) - g) / 16; } ph += w; if (ph >= 1) ph -= 1; d[i0 + i] += g * (type === 'sine' ? Math.sin(TAU * ph) : ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4); g += dg; } });
  }
  noise(type, f0, f1, q, dur, peak, { at = 0, attack, brown } = {}) {
    let src = null; const n = Math.floor(dur * SR), k = Math.log(f1 / f0) / (dur * 0.8);
    if (brown) { src = new Float32Array(n); op(() => { let y = 0; for (let i = 0; i < n; i++) { y = y * 0.97 + (this.r() * 2 - 1) * 0.16; src[i] = y; } }); }
    const kind = { lowpass: 'lp', bandpass: 'bp', highpass: 'hp' }[type];
    hiss(this.d, at, dur, this.r, { type: kind, f: t => f0 * Math.exp(k * Math.min(t, dur * 0.8)), q: kind === 'bp' ? q : 10 ** (q / 20), a: this.env(peak, dur, attack), src });
  }
  metal(f, parts, dur, peak, at = 0) { parts.forEach((r, i) => this.tone(f * r, f * r * 0.995, dur / (1 + i * 0.35), peak / (1 + i * 0.6), { at })); }
  play(name, peak, { at = 0, rate = 1, i = Math.floor(this.r() * SHELF[name][0]), dur = 99 } = {}) {
    const d = this.d; op(() => { const b = foley(name, i).getChannelData(0), i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(b.length / rate) - 1, dur * SR); for (let k = 0; k < n; k++) { const x = k * rate, j = x | 0; d[i0 + k] += peak * (b[j] + (b[j + 1] - b[j]) * (x - j)) * (dur < 99 ? Math.min(1, 2 * (1 - k / n)) : 1); } });
  }
}
/** Wordless voice: glottal pulses through moving formants, then through the hull. */
const VOWEL = { a: [760, 1180, 2450], o: [560, 860, 2380], u: [620, 1180, 2380], e: [540, 1700, 2450], w: [380, 760, 2250] };
function cry(d, r, [f0, peak, f1, dur, from, to, rough, air, cut]) {
  const n = Math.floor(dur * SR), g = new Float32Array(n), v = new Float32Array(d.length); let ph = 0, jit = 0, last = 0, pulse = 0, sh = 1;
  op(() => { for (let i = 0; i < n; i++) {
    const t = i / n, f = t < 0.22 ? mix(f0, peak, Math.sin(t / 0.22 * Math.PI / 2)) : mix(peak, f1, ((t - 0.22) / 0.78) ** 1.3);
    if (i % 90 === 0) jit = jit * 0.7 + (r() - 0.5) * 0.045;
    ph += f * (1 + jit) / SR; if (ph >= 1) { ph -= 1; pulse++; sh = (0.82 + r() * 0.36) * (pulse & 1 ? 1 - rough : 1); }
    const p = ph < 0.62 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.62 * 1.55) : 0, dg = (p - last) * 11; last = p;            // derivative of the glottal flow
    const env = Math.min(1, t / 0.1) * (cut ? Math.min(1, (1 - t) / 0.05) : Math.min(1, (1 - t) / 0.55)) ** 0.8;
    g[i] = env * (dg * sh + (r() * 2 - 1) * air * (0.4 + p));
  } });
  const A = VOWEL[from], B = VOWEL[to];
  [[1, 5.5], [0.62, 8], [0.22, 9]].forEach(([a, q], k) => hiss(v, 0, dur, r, { f: t => mix(A[k], B[k], clamp(t / dur * 1.3 - 0.2, 0, 1)), q, a: a * q * 0.5, src: g }));
  // the box: two short reflections, plate resonances, and nothing left above the slits
  op(() => { for (const [ms, k] of [[5.3, 0.42], [8.9, -0.3]]) { const D = Math.floor(ms * SR / 1000); for (let i = D; i < v.length; i++) v[i] += k * v[i - D]; } });
  const len = d.length / SR;
  hiss(d, 0, len, r, { type: 'lp', f: 1250, q: 0.7, a: 0.7, src: v }); hiss(d, 0, len, r, { f: 430, q: 5, a: 0.9, src: v }); hiss(d, 0, len, r, { f: 790, q: 6, a: 0.7, src: v });
}
/** Wordless cries of the armies, for when no spoken line is at hand. Each has its own mouth, melody and length, each hull size its own crowd.
 *  head: size of the skull (>1 = smaller). tune: [part of the length, pitch ratio] ... mouth: vowels passed through. parts: syllables (gaps between).
 *  crowd: [pitch ratio, seconds late, level] of further voices; in: breath drawn before; cough: after. lp: how open the place is. */
const MOUTH = { a: [790, 1250, 2600], o: [520, 880, 2400], u: [370, 760, 2250], e: [530, 1780, 2550], i: [340, 2150, 2900] };
const CRY = {
  trench: { f: 196, len: 0.46, head: 0.96, tune: [[0, 0.95], [0.12, 1.3], [0.6, 1.2], [1, 1.05]], mouth: ['ea', 'ea', 'ae'], parts: 2, rough: 0.35, air: 0.35, crowd: [], cough: 1, lp: 3200, body: 2000 },                 // two hoarse barks, cut off
  rime: { f: 104, len: 0.92, head: 0.84, tune: [[0, 0.8], [0.3, 1.25], [0.55, 1.2], [1, 0.72]], mouth: ['ou', 'uu', 'ou'], parts: 1, rough: 0.2, air: 0.3, in: 1, crowd: [], lp: 900, body: 330 },                         // one long bellow from the chest
  tide: { f: 345, len: 0.62, head: 1.18, tune: [[0, 0.8], [0.7, 1.25], [1, 1.35]], mouth: ['ia', 'ei', 'ii'], parts: 3, rough: 0, air: 1.1, in: 1, crowd: [], lp: 3600, body: 2600 },                                      // three gasps, each higher
  dune: { f: 236, len: 0.95, head: 1.02, tune: [[0, 0.85], [0.18, 1.55], [0.4, 1.4], [1, 0.62]], mouth: ['ao', 'aa', 'aa'], parts: 1, rough: 0.05, air: 0.25, vib: 0.05, crowd: [], lp: 2300, body: 950 },              // an open cry that falls more than an octave
  pyre: { f: 146, len: 1.0, head: 0.92, tune: [[0, 0.98], [0.2, 1.06], [0.7, 1.04], [1, 0.94]], mouth: ['oa', 'ao', 'oa'], parts: 1, rough: 0.1, air: 0.2, crowd: [[1.5, 0.03, 0.6], [0.5, 0.05, 0.7]], lp: 1500, body: 640 },   // a chord of throats
};
const SIZE = [[1.14, 0.72, []], [1, 1, []], [0.87, 1.12, [[0.93, 0.15, 0.55]]]];         // light: young and short; middle: one voice, coughing; heavy: low, and a second one behind it
function throat(d, r, c, { f, len, mouth, take }) {
  const n = Math.floor(len * SR), g = new Float32Array(n); let ph = 0, jit = 0, last = 0, pulse = 0, sh = 1;
  const tune = x => { const T = c.tune; let k = 1; while (k < T.length - 1 && x > T[k][0]) k++; const [a, p] = T[k - 1], [b, q] = T[k], u = clamp((x - a) / (b - a), 0, 1); return mix(p, q, u * u * (3 - 2 * u)); };
  op(() => { for (let i = 0; i < n; i++) {
    const t = i / n, u = t * c.parts, part = Math.floor(u), w = u - part, climb = c.parts > 1 ? 1 + 0.1 * part : 1;
    if (i % 90 === 0) jit = jit * 0.7 + (r() - 0.5) * 0.04;
    ph += f * tune(c.parts > 1 ? w : t) * climb * (1 + jit + (c.vib || 0) * Math.sin(i / SR * TAU * 5.8)) / SR; if (ph >= 1) { ph -= 1; pulse++; sh = (0.85 + r() * 0.3) * (pulse & 1 ? 1 - c.rough : 1); }
    const p = ph < 0.6 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.6 * 1.55) : 0, dg = (p - last) * 11; last = p;
    const env = c.parts > 1 ? Math.min(1, w / 0.08) * Math.min(1, (1 - w) / 0.2) * (w > 0.86 ? 0 : 1) : Math.min(1, t / 0.08) * Math.min(1, (1 - t) / 0.4) ** 0.8;
    g[i] = env * (dg * sh + (r() * 2 - 1) * c.air * (0.35 + p));
  } });
  const A = MOUTH[mouth[0]], B = MOUTH[mouth[1]];
  [[1, 6], [0.75, 9], [0.4, 10]].forEach(([a, q], k) => hiss(d.v, d.at, len, r, { f: t => c.head * mix(A[k], B[k], clamp(t / len * 1.5 - 0.25, 0, 1)), q, a: a * q * 0.45 * d.a, src: g }));
}
function armyCry(d, r, i, key) {
  const c = CRY[key], size = Math.floor(i / 3), take = i % 3, [up, long, more] = SIZE[size], v = new Float32Array(d.length), start = c.in ? 0.13 : 0, len = c.len * long, f = c.f * up * [1, 1.07, 0.94][take];
  if (c.in) hiss(v, 0, 0.13, r, { f: t => c.head * (900 + 6000 * t), q: 2, a: swell(0.5, 0.09, 0.13) });
  for (const [m, late, a] of [[1, 0, 1], ...c.crowd, ...more]) throat({ v, at: start + late, a }, r, c, { f: f * m, len, mouth: c.mouth[take] });
  if (c.cough && size) for (const t of [0, 0.11]) hiss(v, start + len + 0.05 + t, 0.09, r, { f: 900 - t * 2000, q: 1.6, a: fall(1.7, 0.02, 0.004) });
  hiss(d, 0, d.length / SR, r, { type: 'lp', f: t => c.lp * Math.min(1, 0.3 + t * 9), q: 0.7, a: 0.8, src: v }); hiss(d, 0, d.length / SR, r, { f: c.body, q: 1.5, a: 0.6, src: v });
}
/** Loops: overlap the last `x` seconds onto the start. */
export function seam(d, x) { loopBy = x; }
function overlap(d, x) { const n = d.length, m = Math.floor(x * SR), keep = n - m, o = d.slice(0, keep); for (let i = 0; i < m; i++) { const f = i / m; o[i] = d[i] * Math.sqrt(f) + d[keep + i] * Math.sqrt(1 - f); } return o; }

// ------------------------------------------------------------------ the shelf: name -> [variants, seconds, peak, fill(d, rnd, i)]
//            start  peak  end   sec   vowels   rough air  cut short
const CRIES = [[150, 262, 176, 0.46, 'a', 'o', 0.34, 0.5, 0], [176, 318, 240, 0.30, 'a', 'u', 0.46, 0.6, 1], [118, 188, 121, 0.52, 'o', 'w', 0.3, 0.75, 0], [196, 296, 205, 0.40, 'e', 'a', 0.38, 0.5, 0],
  [132, 214, 168, 0.26, 'u', 'u', 0.5, 0.8, 1], [165, 246, 150, 0.58, 'a', 'w', 0.42, 0.7, 0], [214, 352, 282, 0.34, 'a', 'a', 0.44, 0.55, 1], [104, 158, 98, 0.44, 'u', 'o', 0.4, 1, 0], [184, 268, 214, 0.36, 'o', 'a', 0.36, 0.6, 1]];
const SHELF = {
  cook: [4, 2, { lu: 0.168 }, (d, r, i) => {        // petrol: the hull bursts (a front too steep to have a pitch), the vapour catches with a soft roar behind it, and the box itself is left ringing
    const at = [[0], [0, 0.17], [0, 0.11, 0.29, 0.38], [0, 0.31]][i], g = [[1], [0.7, 1], [0.7, 0.8, 0.9, 0.5], [1, 0.6]][i];
    at.forEach((t, j) => { blast(d, t, r, { a: g[j] * 1.15, f0: 98 - j * 7, f1: 25 + i, tau: 0.27 + g[j] * 0.09, top: 1700 + r() * 500 }); noiseBody(d, t, r, { f: 78 - j * 5, a: g[j] * 0.7, tau: 0.06 }); hiss(d, t, 0.05, r, { type: 'hp', f: 600, q: 0.7, a: fall(g[j] * 1.1, 0.006, 0.0001) }); steel(d, t + 0.004, r, { f: 63 + j * 9, a: g[j] * 0.4, n: 44, tau: 0.22, top: 900, curve: 2 }); });
    const flick = 6 + r() * 3; hiss(d, 0.05, 1.8, r, { type: 'lp', f: t => 420 * Math.exp(-t * 1.6) + 70, q: 0.7, a: t => swell(1.5, 0.2, 1.7)(t) * Math.exp(-t * 1.3) * (0.8 + 0.2 * Math.sin(t * flick * 6 + 2 * Math.sin(t * 11))) }); }],
  tear: [4, 0.95, 0.75, (d, r, i) => {
    const m = [1, 0.8, 1.2, 0.68][i], dur = [0.7, 0.85, 0.5, 0.9][i];
    rip(d, 0, dur, r, { rate: t => 45 + (i & 1 ? 150 * (1 - t / dur) : 170 * t / dur), bands: [[340 * m, 9, 1.4], [560 * m, 13, 1.5], [905 * m, 16, 1.2], [1430 * m, 14, 0.7]], a: swell(1, dur * 0.25, dur) }); }],
  debris: [4, 1.5, 0.7, (d, r, i) => { const n = 17 + i * 3; for (let k = 0; k < n; k++) { const t = 1.25 * (k / n) ** 1.5 + r() * 0.05, a = (0.35 + r() * 0.65) * (1 - 0.6 * k / n);
    r() < 0.42 ? stone(d, t, r, 260 + r() * 500, a) : sheet(d, t, r, 330 + r() * 780, a * 0.4, 0.025 + r() * 0.05); } }],
  clang: [4, 1.5, { lu: 0.15 }, (d, r, i) => {      // tons of turret come down on their ring, rock twice, and settle
    const f = [84, 72, 95, 78][i], late = [0.3, 0.36, 0.25, 0.33][i], tilt = 1.3 + r() * 0.5; rip(d, 0, 0.12, r, { rate: () => 90, bands: [[620, 6, 1], [1340, 7, 0.7]], a: swell(0.4, 0.08, 0.12) });
    for (const [t, a] of [[0, 1], [late, 0.42], [late * 1.55, 0.24], [late * 1.85, 0.12]]) { noiseBody(d, 0.12 + t, r, { f: 82, a: a * 1.9, tau: 0.055 }); steel(d, 0.12 + t, r, { f, a: a * 1.1, n: 60, tau: 0.3 * (0.35 + 0.65 * a), top: 1500 + 500 * a, aspect: tilt, curve: 2 }); hiss(d, 0.12 + t, 0.05, r, { f: 1300, q: 0.8, a: fall(a * 0.8, 0.006, 0.0003) }); } }],
  cry: [CRIES.length, 0.68, 0.8, (d, r, i) => cry(d, r, CRIES[i])],
  ...Object.fromEntries(Object.keys(CRY).map(k => ['cry_' + k, [9, 1.35, 0.8, (d, r, i) => armyCry(d, r, i, k)]])),       // three takes for light hulls, three for middling, three for heavy
  // nobody human: a mite's jaws and wings, and whatever it is that sits in a Shade
  cry_mite: [3, 0.5, 0.7, (d, r, i) => { for (let k = 0, t = 0; k < 11; k++) { const f = [1150, 1400, 980][i] * (1 - k * 0.045) * (0.95 + r() * 0.1); ring(d, t, f, 0.6, 0.009, 1.3); ring(d, t + 0.004, f * 1.414, 0.45, 0.007, 0.8); hiss(d, t, 0.02, r, { f: f * 1.2, q: 4, a: fall(0.6, 0.004) }); t += 0.016 + k * 0.0045; } }],
  cry_shade: [3, 1.2, 0.7, (d, r, i) => { const x = new Float32Array(d.length); hiss(x, 0, 1.2, r, { f: t => [700, 520, 900][i] * (1 + 1.6 * t * t), q: 7, a: t => 2.2 * (t < 0.85 ? (t / 0.85) ** 2.2 : Math.max(0, 1 - (t - 0.85) / 0.05)) });      // breath running backwards, torn off, on a tone no throat makes
    op(() => { for (let k = 0; k < x.length; k++) { const t = k / SR; d[k] += x[k] * (0.45 + 0.55 * Math.sin(TAU * 83 * t)) * (0.6 + 0.4 * Math.sin(TAU * (31 - 18 * t) * t)); } }); hiss(d, 0, 1.2, r, { f: t => 2700 - 1200 * t, q: 9, a: 0.9, src: x }); for (const m of [1, 1.06, 1.414]) ring(d, 0.05, 311 * m, 0.1, 0.24, 1.35); }],
  wet: [3, 0.42, 0.7, (d, r) => { hiss(d, 0, 0.3, r, { type: 'lp', f: t => 900 * Math.exp(-t * 14) + 160, q: 1.4, a: fall(1.4, 0.05) }); for (let k = 0; k < 7; k++) hiss(d, 0.03 + k * 0.035 + r() * 0.02, 0.07, r, { f: 320 + r() * 460, q: 5, a: fall(0.9 - k * 0.1, 0.014, 0.004) }); }],
  burn: [2, 2.4, 0.6, (d, r) => {          // crackle over a low flame, and a hiss that runs out of breath
    hiss(d, 0, 2.4, r, { type: 'lp', f: t => 330 - 60 * t, q: 0.7, a: t => 1.1 * Math.min(1, t / 0.12) * Math.exp(-t / 0.75) * (0.8 + 0.2 * Math.sin(t * 31 + 2 * Math.sin(t * 13))) });
    hiss(d, 0.1, 2.2, r, { f: t => 2300 * Math.exp(-t * 0.55), q: 1.1, a: t => 0.34 * Math.min(1, t / 0.2) * Math.exp(-t / 0.62) });
    for (let k = 0; k < 46; k++) hiss(d, 2.2 * r() ** 1.4, 0.02, r, { f: 700 + r() * 1700, q: 2, a: fall(0.4 + r() * 1.1, 0.0035, 0.0004) }); }],
  gear: [3, 0.8, 0.7, (d, r, i) => {       // small machine coming apart: spring, cogs, no crew
    for (let k = 0; k < 9; k++) sheet(d, 0.02 + 0.5 * (k / 9) ** 1.4 + r() * 0.02, r, 520 + r() * 900, 0.5 - k * 0.04, 0.02 + r() * 0.03);
    rip(d, 0, 0.36, r, { rate: t => [160, 210, 130][i] * Math.exp(-t * 4) + 18, bands: [[760, 12, 1.3], [1310, 14, 0.9]], a: fall(0.8, 0.13, 0.01) }); }],
  ice: [4, 1.1, 0.85, (d, r, i) => {       // a crack that runs away across the lake: many short falling chirps
    hiss(d, 0, 0.05, r, { type: 'hp', f: 700, q: 0.7, a: fall(1, 0.006, 0.0003) }); ring(d, 0, 130, 0.8, 0.07, 0.6);
    for (let k = 0; k < 7 + i; k++) { const t = k ? 0.03 + 0.5 * r() ** 1.8 : 0, a = (k ? 0.45 * (1 - t) : 1); ring(d, t, 1500 + r() * 900, a * 0.4, 0.02 + r() * 0.02, 0.12); ring(d, t, 520 + r() * 380, a * 0.4, 0.05 + r() * 0.06, 0.55); hiss(d, t, 0.03, r, { f: 1700, q: 1.3, a: fall(a * 0.8, 0.005, 0.0004) }); } }],
  splash: [3, 1.1, 0.8, (d, r) => { hiss(d, 0, 0.6, r, { f: t => 1000 * Math.exp(-t * 6) + 300, q: 0.9, a: fall(1.6, 0.11, 0.008) }); hiss(d, 0, 0.3, r, { type: 'lp', f: 240, q: 1, a: fall(1.6, 0.06) });
    for (let k = 0; k < 13; k++) { const t = 0.12 + r() * 0.8; bubble(d, t, 260 + r() * 640, 0.3 * (1.1 - t), 0.02 + r() * 0.025); } }],
  sand: [2, 1, 0.7, (d, r) => { hiss(d, 0, 0.95, r, { f: t => 1500 - 700 * t, q: 0.8, a: t => fall(0.8, 0.26, 0.02)(t) * (0.6 + 0.4 * Math.abs(Math.sin(t * 57) * Math.sin(t * 23))) }); }],
  // how each army's guns speak: laid over the kind's own thump
  shot_trench: [2, 0.7, 0.9, (d, r, i) => { hiss(d, 0, 0.04, r, { f: 1900, q: 0.6, a: fall(1.7, 0.007, 0.0002) }); hiss(d, 0, 0.18, r, { f: 1050, q: 0.9, a: fall(1.2, 0.024) }); for (const t of [0.075, 0.13 + i * 0.02]) hiss(d, t, 0.2, r, { f: 900, q: 1, a: fall(0.36, 0.035, 0.004) }); }],
  shot_rime: [2, 0.9, 0.9, (d, r) => { blast(d, 0, r, { f0: 88, f1: 33, tau: 0.15, a: 1, top: 420 }); hiss(d, 0.02, 0.8, r, { type: 'lp', f: 210, q: 0.8, a: fall(0.9, 0.2, 0.03) }); }],
  shot_tide: [2, 0.4, 0.9, (d, r, i) => { hiss(d, 0, 0.12, r, { f: 1900 - i * 200, q: 0.8, a: fall(1.4, 0.012, 0.0004) }); noiseBody(d, 0, r, { f: 150, a: 0.8, tau: 0.03 }); sheet(d, 0.055, r, 720 + i * 60, 0.16, 0.03); }],
  shot_dune: [2, 1.6, 0.9, (d, r) => { blast(d, 0, r, { f0: 74, f1: 29, tau: 0.26, a: 1, top: 800 }); hiss(d, 0.12, 1.4, r, { type: 'lp', f: t => 420 * Math.exp(-t * 1.6) + 70, q: 0.7, a: fall(0.8, 0.36, 0.12) }); }],
  shot_pyre: [2, 0.9, 0.9, (d, r, i) => { blast(d, 0, r, { f0: 120, f1: 40, tau: 0.13, a: 0.9, top: 1500 }); sheet(d, 0.004, r, 196 + i * 21, 0.42, 0.11); hiss(d, 0.03, 0.6, r, { f: t => 700 * Math.exp(-t * 3) + 180, q: 0.8, a: fall(0.8, 0.12, 0.03) }); }],
  // three seconds of something huge giving way; the blasts themselves are added live
  end_v: [1, 3.7, 0.9, (d, r) => {         // pipes sag as the bellows burst, vaults come down
    [58.3, 87.3, 116.5, 138.6, 174.6].forEach((f, k) => { let ph = 0; const n = Math.floor(2.9 * SR), h = 0.24 / (1 + k * 0.3), off = 0.08 * k; const x = new Float32Array(n);
      op(() => { for (let i = 0; i < n; i++) { const t = i / SR; ph += f * (1 - 0.33 * (t / 2.9) ** (1.4 + k * 0.3)) * (1 + 0.012 * Math.sin(t * (19 + k * 3) * (1 + t))) / SR; ph %= 1; x[i] = (ph * 2 - 1 + 0.5 * Math.sign(ph - 0.3)) * Math.min(1, t / 0.12) * Math.max(0, 1 - t / 2.8) ** 0.8 * (0.8 + 0.2 * Math.sin(t * 23 + k)); } });
      hiss(d, off, 2.8, r, { type: 'lp', f: t => 900 - 230 * t, q: 1.6, a: h, src: x }); });
    for (let k = 0; k < 44; k++) { const t = 0.25 + 2.7 * (k / 44) ** 0.75; stone(d, t + r() * 0.05, r, 150 + r() * 480, (0.3 + r() * 0.5) * (t < 2.3 ? 0.5 + t * 0.35 : 1.2 - (t - 2.3))); }
    hiss(d, 0.4, 3.2, r, { type: 'lp', f: 190, q: 0.8, a: swell(1.7, 1.9, 3.2) }); }],
  end_w: [1, 3.7, 0.9, (d, r) => {
    for (let k = 0; k < 30; k++) { const t = 2.5 * (k / 30) ** 0.8 + r() * 0.05, a = 0.3 + r() * 0.5; ring(d, t, 1300 + r() * 900, a * 0.35, 0.02 + r() * 0.02, 0.12); ring(d, t, 300 + r() * 420, a * 0.6, 0.06 + r() * 0.07, 0.5); hiss(d, t, 0.04, r, { f: 1400, q: 1, a: fall(a, 0.007, 0.0004) }); }
    hiss(d, 0.3, 3.3, r, { f: t => 1900 - 380 * t, q: 0.8, a: swell(0.5, 0.8, 3.3) }); hiss(d, 0, 3.4, r, { type: 'lp', f: 130, q: 0.9, a: swell(2.2, 2.1, 3.3) });
    rip(d, 0.5, 1.5, r, { rate: t => 26 + 14 * t, bands: [[185, 12, 1.6], [297, 12, 1.2]], a: swell(1, 0.7, 1.5) }); }],
  end_y: [1, 3.7, 0.9, (d, r) => {         // one stroke, then the wall splits: the partials part company
    const x = new Float32Array(d.length); [[0.5, 0.5, 1.5], [1, 1, 1.1], [1.19, 0.5, 0.9], [1.5, 0.25, 0.6], [2, 0.45, 0.5], [2.67, 0.16, 0.3]].forEach(([m, a, tau]) => { ring(x, 0, 131 * m, a, tau, 0.96); ring(x, 0.7, 131 * m * (0.91 + r() * 0.06), a * 0.8, tau * 0.7, 0.8); ring(x, 0.7, 131 * m * 1.07, a * 0.5, tau * 0.5, 0.7); });
    hiss(d, 0, 3.6, r, { type: 'lp', f: t => (t < 0.7 ? 2200 : 340 + 1200 * Math.exp(-(t - 0.7) * 2.2)), q: 0.8, a: 0.8, src: x });
    rip(d, 0.68, 0.55, r, { rate: t => 110 - 120 * t, bands: [[410, 10, 1.3], [690, 12, 1.1], [1120, 12, 0.6]], a: fall(1, 0.17, 0.004) });
    for (let k = 0; k < 60; k++) { const t = 0.85 + 2.6 * (k / 60); bubble(d, t + r() * 0.05, 110 + r() * 420, (0.1 + r() * 0.24) * (1.2 - t / 3.4), 0.025 + r() * 0.045); }
    hiss(d, 0.8, 2.8, r, { type: 'lp', f: 210, q: 1, a: swell(1.7, 0.9, 2.7) }); }],
  end_u: [1, 3.7, 0.9, (d, r) => {
    let g = 0.5; const w = [13, 17, 29]; hiss(d, 0, 3.2, r, { f: t => 620 + 260 * Math.sin(t * 5), q: 1.3, a: t => { g = g * 0.93 + r() * 0.07; return 3.2 * swell(1, 1.3, 3.1)(t) * g * (0.35 + 0.65 * Math.abs(Math.sin(t * w[0]) * Math.sin(t * w[1]))); } });
    rip(d, 0.2, 2.2, r, { rate: t => 38 - 9 * t, bands: [[150, 14, 1.8], [242, 16, 1.4], [418, 14, 0.7]], a: swell(1, 1, 2.2) });
    for (const [t, a] of [[0, 0.7], [0.95, 0.75], [1.75, 0.85], [2.35, 1.1]]) for (const [f, k] of [[58, 1], [93, 0.7], [139, 0.35]]) ring(d, t, f, a * k, 0.24, 0.94);
    hiss(d, 1.9, 1.7, r, { f: t => 1300 - 400 * t, q: 0.7, a: swell(0.5, 0.5, 1.7) }); }],
  end_z: [1, 3.7, 0.9, (d, r) => {         // the draught roars, chokes, and the plates fall in
    hiss(d, 0, 3.2, r, { type: 'lp', f: t => (t < 1.8 ? 350 + 520 * t / 1.8 : Math.max(70, 870 * Math.exp(-(t - 1.8) * 3))), q: 1.1, a: t => 1.5 * swell(1, 1.75, 3.2)(t) * (0.72 + 0.28 * Math.sin(t * 61 + 4 * Math.sin(t * 17))) });
    hiss(d, 0, 2.4, r, { f: t => 170 + 60 * t, q: 5, a: swell(1.8, 1.7, 2.3) });
    for (let k = 0; k < 16; k++) { const t = 0.5 + 2.4 * (k / 16) ** 0.8 + r() * 0.06; sheet(d, t, r, 120 + r() * 260, 0.16 + r() * 0.24, 0.07 + r() * 0.1); }
    rip(d, 1.7, 1.2, r, { rate: t => 90 - 50 * t, bands: [[230, 10, 1.4], [390, 12, 1.2], [640, 12, 0.7]], a: swell(0.9, 0.3, 1.2) }); }],
  // loops
  drive: [4, 1.5, 0.8, (d, r, i) => {      // one engine per class: [cylinders firing a second, body Hz, limp, tick level, rattle]
    const [cyl, f, limp, tick, rat] = [[8, 62, 0.3, 0.35, 0.3], [5.333, 44, 0.2, 0.2, 0.12], [13.333, 92, 0.12, 0.5, 0.15], [8, 70, 0.5, 0.3, 0.8]][i], n = Math.round(cyl * 1.5), g = Array.from({ length: 4 }, (_, k) => (k === 2 ? 1 - limp : 0.9 + r() * 0.2));
    const put = (t, fn) => { fn(t); if (t > 1.0) fn(t - 1.5); };       // tails wrap, so the loop has no seam
    const at = (t, freq, a, tau) => put(t, u => { const s = Math.max(0, -u), k = Math.exp(-s / tau); if (u >= 0) ring(d, u, freq, a, tau, 0.8); else if (s < tau * 5) { let ph = TAU * freq * s; for (let j = 0; j < tau * 5 * SR && j < d.length; j++) { d[j] += a * k * Math.sin(ph) * Math.exp(-j / tau / SR); ph += TAU * freq * 0.85 / SR; } } });
    for (let k = 0; k < n; k++) { const t = k / cyl + (k % 4 === 2 ? 0.006 * limp * 4 : 0), a = g[k % 4]; at(t, f, a, 0.045); at(t, f * 2.1, a * 0.6, 0.025); at(t + 0.004, f * 4.7, a * 0.3, 0.014);
      hiss(d, t, 0.03, r, { f: 1100 + i * 180, q: 2.5, a: fall(tick * 0.8, 0.005, 0.0008) }); if (r() < rat) sheet(d, Math.min(1.3, t + 0.05), r, 430 + r() * 90, 0.07, 0.03); } }],
  tracks: [2, 1.5, 0.8, (d, r, i) => {     // links over a sprocket, one of them bent
    const n = i ? 12 : 18; for (let k = 0; k < n; k++) { const t = k * 1.5 / n, a = k % 6 === 4 ? 1 : 0.6 + r() * 0.15; sheet(d, t, r, (i ? 240 : 330) * (k % 2 ? 1.12 : 1), a * 0.35, 0.018); hiss(d, t, 0.06, r, { f: 520, q: 1.5, a: fall(a, 0.014, 0.002) }); }
    if (!i) return; rip(d, 0.3, 0.3, r, { rate: () => 120, bands: [[820, 18, 0.9]], a: swell(0.5, 0.15, 0.3) }); }],
  air_trench: [1, 9, 0.8, (d, r) => { gusts(d, r, 330, 0.9); hiss(d, 0, 9, r, { type: 'lp', f: 150, q: 0.7, a: 0.7 }); for (const t of [2.1, 6.3]) sheet(d, t, r, 390, 0.05, 0.2); seam(d, 1); }],
  air_rime: [1, 11, 0.8, (d, r) => { gusts(d, r, 560, 0.8); hiss(d, 0, 11, r, { f: 1150, q: 3, a: t => 0.09 + 0.07 * Math.sin(t * 1.1) });
    for (const [t, m] of [[1.6, 1], [4.4, 0.7], [7.7, 1.25]]) { rip(d, t, 0.9, r, { rate: u => 17 + 22 * u, bands: [[196 * m, 18, 0.9], [331 * m, 20, 0.7]], a: swell(0.55, 0.4, 0.9) }); ring(d, t + 1, 900 * m, 0.07, 0.09, 0.4); } seam(d, 1); }],
  air_tide: [1, 10, 0.8, (d, r) => { hiss(d, 0, 10, r, { type: 'lp', f: 210, q: 0.7, a: 0.6 }); for (let k = 0; k < 7; k++) { const t = k * 1.35 + r() * 0.3; hiss(d, t, 1.3, r, { f: u => 340 + 330 * Math.sin(u * 2.4), q: 1.5, a: swell(0.75 + r() * 0.3, 0.45, 1.3) }); for (let j = 0; j < 4; j++) bubble(d, t + 0.5 + r() * 0.6, 330 + r() * 420, 0.09, 0.03); }
    rip(d, 5, 0.8, r, { rate: () => 24, bands: [[260, 16, 0.7]], a: swell(0.35, 0.4, 0.8) }); seam(d, 1); }],
  air_dune: [1, 10, 0.8, (d, r) => { gusts(d, r, 420, 1); hiss(d, 0, 10, r, { f: 1150, q: 1.4, a: t => 0.16 * (0.5 + 0.5 * Math.sin(t * 1.3)) ** 2 }); seam(d, 1); }],
  air_pyre: [1, 9, 0.8, (d, r) => { hiss(d, 0, 9, r, { type: 'lp', f: 190, q: 1.2, a: t => 1.3 + 0.35 * Math.sin(t * 7 + 2 * Math.sin(t * 2.3)) }); hiss(d, 0, 9, r, { f: 118, q: 7, a: 1.1 });
    for (let k = 0; k < 40; k++) hiss(d, r() * 8.8, 0.02, r, { f: 800 + r() * 1000, q: 2, a: fall(0.25 + r() * 0.4, 0.004, 0.0005) }); for (const t of [2.6, 6.9]) sheet(d, t, r, 172, 0.11, 0.3); seam(d, 1); }],
};
function gusts(d, r, f, a) { const p = r() * 6; hiss(d, 0, d.length / SR, r, { f: t => f * (1 + 0.35 * Math.sin(t * 0.9 + p) + 0.15 * Math.sin(t * 2.3)), q: 3.2, a: t => a * (0.55 + 0.3 * Math.sin(t * 0.9 + p) + 0.15 * Math.sin(t * 1.7 + 1)) }); }

const LOOPS = /^(drive|tracks|air_)|_loop$/, done = new Map(), queue = [];
{ const own = SHELF.cook[3]; SHELF.cook = [SHELF.cook[0], 2.4, { lu: 0.2 }, (d, r, i) => { cannon(d, 0, r, { size: 1.8, a: 1.6, crack: 0.35, tail: 1.1, drive: 1.6 }); own(d, r, i); }]; }      // a hull going up has its ammunition in it
export const VARIANTS = Object.fromEntries(Object.entries(SHELF).map(([k, v]) => [k, v[0]]));
/** Adds a sound from another module: [variants, seconds, level, fill]. A level given as { lu } is loudness (what the ear gets in its loudest tenth of a second), { raw } a plain factor, a number the peak. */
export function shelve(name, entry) { SHELF[name] = entry; VARIANTS[name] = entry[0]; }

const lowCut = d => { let y = 0; for (let j = 0; j < d.length; j++) { y += 0.004 * (d[j] - y); d[j] -= y; } };                                 // no rumble below hearing
/** RMS of the loudest 100 ms, with the bass counted less, as ears do. */
export function loudness(d, sr = SR) {
  const k = 1 - Math.exp(-TAU * 180 / sr), w = Math.floor(sr * 0.02), sums = []; let lp = 0, e = 0, best = 0;
  for (let i = 0; i < d.length; i++) { lp += k * (d[i] - lp); const x = d[i] - 0.75 * lp; e += x * x; if (i % w === w - 1 || i === d.length - 1) { sums.push(e); e = 0; } }
  for (let i = 0; i < sums.length; i++) { let s = 0; for (let j = i; j < i + 5 && j < sums.length; j++) s += sums[j]; best = Math.max(best, s); }
  return Math.sqrt(best / (w * 5));
}
let job = null;
function begin(name, v) {
  const key = name + v, [, sec, level, fill] = SHELF[name], loop = LOOPS.test(name);
  let seed = 77 + v * 7919; for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  let d = new Float32Array(Math.floor(sec * SR)); const list = [];
  const outer = steps, was = loopBy; steps = list; loopBy = 0;            // a Sketch may call for another sound half way through
  try { fill(d, rng(seed), v); } finally { steps = outer; }
  const by = loopBy; loopBy = was;
  list.push(() => { if (by) d = overlap(d, by); }, () => lowCut(d), () => {
    let m = 0; for (const x of d) m = Math.max(m, Math.abs(x));
    const gain = level.lu ? level.lu / (loudness(d) || 1) : level.raw || level / (m || 1), tail = SR * 0.03 | 0;
    for (let j = 0; j < d.length; j++) { let x = d[j] * gain; const a = Math.abs(x); if (level.lu && a > 0.6) x = Math.sign(x) * (0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); d[j] = x * (loop ? 1 : Math.min(1, (d.length - j) / tail)); }
  }, () => { const b = new AudioBuffer({ length: d.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(d, 0); done.set(key, b); });
  return { key, list, at: 0 };
}
export function foley(name, i = 0) {
  const v = i % SHELF[name][0], key = name + v;
  if (done.has(key)) return done.get(key);
  const j = job && job.key === key ? job : begin(name, v);
  while (j.at < j.list.length) j.list[j.at++]();
  if (j === job) job = null;
  return done.get(key);
}
export const has = name => Object.hasOwn(SHELF, name);
/** Queue every take of these sounds; `first` puts them at the head of the line. */
export const warm = (names, first = false) => { const add = []; for (const n of names) if (SHELF[n]) for (let i = 0; i < SHELF[n][0]; i++) if (!done.has(n + i)) add.push([n, i]); if (first) queue.unshift(...add); else queue.push(...add); };
export function bakeOne(ms = 5) {
  const t0 = performance.now();
  do {
    while (!job && queue.length) { const [n, i] = queue.shift(); if (!done.has(n + i)) job = begin(n, i); }
    if (!job) return;
    job.list[job.at++](); if (job.at === job.list.length) job = null;
  } while (performance.now() - t0 < ms);
}
