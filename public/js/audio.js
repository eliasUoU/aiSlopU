import { SONGS } from './songs.js';
import { steel, noiseBody, cannon, foley, VARIANTS, warm, bakeOne, shelve, has, Sketch } from './foley.js';
import { WALLS, GROUND, MENU, SPOILS, steelOf } from './steel.js';
import { ARMS, BELOW, SKILLS, soundsOf, gunArms, passiveArms } from './arms.js';
import { ITEMS, GUNS as GUN_LIST, PASSIVES } from './items.js';
import { RAM } from './const.js';
// GRAVETREAD audio: every sound is synthesised here, and the score is original.
// buildEngine(ctx) works on any BaseAudioContext, so dev/audio-test can render offline.
// createAudio() wraps it for the game: unlock handling, clock, remembered requests.

const MAX_VOICES = 24;
const ARENA_W = 24;
const LOOKAHEAD = 0.3;            // seconds of music scheduled ahead
const TICK_MS = 70;
const WALK = /^(below-|shop$)/;    // scores of the Long Below

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ score
// The text format is described at the top of songs.js.

const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function noteToMidi(s) {
  const m = /^([a-g])([#b]?)(\d)$/.exec(s);
  if (!m) throw new Error('bad note ' + s);
  return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const parseBars = s => s.split('|').map(b => b.trim());
const stepBars = s => s.split('|').map(b => b.replace(/\s/g, ''));
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], sus4: [0, 5, 7], sus2: [0, 2, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m7b5: [0, 3, 6, 10] };
const pc = n => (noteToMidi(n.toLowerCase() + '4') % 12);

/** 'C#m7b5/E' -> pitch classes, and the bass note between E2 and D#3. */
function parseChord(txt) {
  const m = /^([A-G][#b]?)(m7b5|maj7|m7|m|dim|sus4|sus2|7)?(?:\/([A-G][#b]?))?$/.exec(txt);
  if (!m) throw new Error('bad chord ' + txt);
  const root = pc(m[1]), pcs = QUAL[m[2] || ''].map(i => (root + i) % 12), low = m[3] ? pc(m[3]) : root;
  return { pcs, slash: !!m[3], bass: 40 + (low - 40 % 12 + 12) % 12 };
}
/** Three upper voices near the previous three: common tones stay, the rest move by step. */
function voiceLead(ch, prev) {
  const need = ch.pcs.length > 3 ? ch.pcs.filter((_, i) => i !== 0) : ch.pcs;      // the bass has the root of a seventh chord
  let best = null, cost = 1e9;
  for (let a = 53; a < 63; a++) for (let b = a + 2; b < a + 10; b++) for (let c = b + 2; c < b + 10; c++) {
    if (c > 72 || !need.every(p => a % 12 === p || b % 12 === p || c % 12 === p)) continue;
    const move = prev ? Math.abs(a - prev[0]) + Math.abs(b - prev[1]) + Math.abs(c - prev[2]) : 0;
    const v = move + Math.abs(b - 62) * 0.35 + (b - a === 2 || c - b === 2 ? 1 : 0);
    if (v < cost) { cost = v; best = [a, b, c]; }
  }
  return best;
}
/** Scale degree above the chord's bass; 1 3 5 follow the chord, the others the scale bent to the chord. */
function degree(ch, scale, d) {
  if (d === 8) return ch.bass + 12;
  if (d === 1) return ch.bass;
  if (!ch.slash && (d === 3 || d === 5)) return ch.bass + (ch.pcs[(d - 1) / 2] - ch.pcs[0] + 12) % 12;
  const odd = ch.pcs.filter(p => !scale.includes(p)), low = ch.bass % 12;
  if (!scale.includes(low)) odd.push(low);
  const set = new Set([...scale.filter(p => ch.pcs.includes(p) || !odd.some(o => (o - p + 12) % 12 === 1 || (p - o + 12) % 12 === 1)), ...ch.pcs, low]);
  const up = d === 0 ? -1 : 1; let m = ch.bass, n = d === 0 ? 1 : d - 1;
  while (n > 0) { m += up; if (set.has((m + 120) % 12)) n--; }
  return m;
}

/** Turn a song's text into flat bars: { chords:[{at,len,held,ch,up}], mel:[{at,len,m}], bell:[...], thin, first, last, letter } */
export function compileSong(song) {
  const bars = [], seen = {}, scale = song.scale.split(' ').map(pc);
  let prev = null, open = null, was = null;
  song.form.split('').forEach((letter, si) => {
    const sec = song.sec[letter], nth = seen[letter] = (seen[letter] ?? -1) + 1, chords = parseBars(sec.ch);
    const line = (txt, i) => {
      if (!txt) return [];
      const bar = parseBars(txt)[i], out = [];
      if (bar === undefined) throw new Error(`line too short in ${letter}`);
      if (bar === '-') return out;
      let at = 0;
      for (const tok of bar.split(/\s+/)) {
        const [n, l] = tok.split('/'), len = +l;
        if (n !== '.') out.push({ at, len, m: noteToMidi(n) });
        at += len;
      }
      if (at !== song.steps) throw new Error(`bar ${letter}${i} has ${at} steps: ${bar}`);
      return out;
    };
    chords.forEach((c, i) => {
      const list = [];
      if (c === '%') open.len += song.steps;
      else c.split(/\s+/).forEach((txt, k, all) => {
        const len = song.steps / all.length, ch = parseChord(txt);
        ch.up = prev = voiceLead(ch, prev);
        ch.deg = Array.from({ length: 9 }, (_, d) => degree(ch, scale, d));
        list.push(open = { at: k * len, len, ch });
      });
      const mel = line(sec.mel, i), under = (m, { pcs }) => { let d = m - 3; while (!pcs.slice(0, 3).includes(d % 12)) d--; return d; };
      for (const e of mel) e.duo = under(e.m, (list.filter(c => c.at <= e.at).pop() || was).ch);      // the second player of a pair: a chord note a third or more below
      was = open;
      bars.push({ chords: list, start: list.length ? null : open, mel, bell: line(sec.bell, i), thin: !!sec.thin,
        si, nth, i, letter, first: i === 0, last: i === chords.length - 1 });
    });
  });
  return bars;
}
const compiled = {};
const getSong = mode => (compiled[mode] ||= compileSong(SONGS[mode]));
export { SONGS };

// ------------------------------------------------------------------ rendered samples
// Who holds the long notes. amp(h, Hz): strength of harmonic h; who: the players, in cents; vib: depth of their vibrato in cents at hz; air: breath or
// bow noise at `open` times the note; wide: how far apart they sit; foot: 0.5 adds the octave below.
const near = (hz, at, oct) => Math.exp(-Math.pow(Math.log2(hz / at) / oct, 2));      // a bump of the spectrum: a horn's bell, a mouth, a mute
const PIPES = { 1: 0.55, 2: 1, 3: 0.12, 4: 0.6, 6: 0.3, 8: 0.42, 12: 0.16, 16: 0.2, 24: 0.07 };                                                       // organ stops
const SECTIONS = {
  strings: { amp: h => h ** -1.35, who: [-9, -4, 3, 10], vib: 7, air: 0.05, open: 4, wide: 0.75 },
  choir: { amp: h => h ** -1.15, who: [-10, -5, 0, 6, 11], vib: 17, hz: 4.7, air: 0.06, open: 3, wide: 0.7 },
  viol: { amp: (h, f) => [0.7, 1, 1.1, 0.8, 1][h % 5] / h * (0.55 + 0.5 * near(f, 1900, 0.9)) / (1 + (f / 2900) ** 2), who: [-4, 4], vib: 9, air: 0.05, open: 5, wide: 0.4 },
  horn: { amp: (h, f) => h ** -0.9 * (0.6 + near(f, 700, 1.2)), who: [-6, 0, 5], vib: 4, air: 0.03 },
  mute: { amp: (h, f) => h ** -0.35 * (0.16 + near(f, 1500, 0.7)) / (1 + (f / 4000) ** 2), who: [-4, 4], vib: 8, hz: 5.8, air: 0.05, open: 4 },      // two trumpets with the mutes in
  bugle: { amp: (h, f) => h ** -0.8 * (0.5 + near(f, 1100, 0.9)), who: [0], vib: 6, hz: 5, air: 0.04, open: 3 },
  reed: { amp: (h, f) => h ** -0.75 * (h % 2 ? 1 : 0.7) * (0.35 + near(f, 900, 1.3)), who: [-6, 7], air: 0.02, open: 6, wide: 0.3 },   // two ranks of free reeds, beating
  organ: { amp: h => PIPES[h] || 0, who: [-2, 2], air: 0.05, open: 4, wide: 0.5, foot: 0.5, len: 1.1 },
  flute: { amp: h => [0, 1, 0.3, 0.16, 0.05, 0.03][h] || 0, who: [0], vib: 13, hz: 4.6, air: 0.34, open: 1.5 },
  ney: { amp: h => [0, 1, 0.6, 0.2, 0.14, 0.08, 0.04][h] || 0, who: [0], vib: 11, hz: 5.3, air: 0.48, open: 2.2 },      // a reed pipe blown across its rim: as much breath as note
};

function makeKit(ctx, seed) {
  let rnd = mulberry(seed);
  const sr = ctx.sampleRate;
  const cache = new Map();
  const memo = (key, fn) => {                    // every sample draws its own luck, whatever was baked before it
    let v = cache.get(key); if (v) return v;
    const was = rnd; let h = seed; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    rnd = mulberry(h); try { cache.set(key, v = fn()); } finally { rnd = was; }
    return v;
  };
  const buffer = (sec, fill, channels = 1) => {
    const n = Math.max(1, Math.floor(sec * sr));
    const b = ctx.createBuffer(channels, n, sr);
    for (let c = 0; c < channels; c++) fill(b.getChannelData(c), n, c);
    return b;
  };
  const finish = (d, n, peak) => {        // normalise, and fade the last 10 ms so nothing clicks
    let p = 1e-9;
    for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i]));
    const f = Math.min(n, Math.floor(sr * 0.01));
    for (let i = 0; i < n; i++) d[i] *= peak / p * Math.min(1, (n - i) / f);
  };

  // Decaying sines, [ratio, level, decay rate] each, by rotation instead of Math.sin.
  const partials = (d, n, f, list) => {
    for (const [r, a, k] of list) {
      const w = 2 * Math.PI * f * r / sr, e = Math.exp(-k / sr), c = Math.cos(w) * e, s = Math.sin(w) * e, p = rnd() * 6.28;
      let x = a * Math.cos(p), y = a * Math.sin(p); const end = Math.min(n, Math.ceil(12 / k * sr));          // -104 dB: gone
      for (let i = 0; i < end; i++) { d[i] += y; const t = x * c - y * s; y = x * s + y * c; x = t; }
    }
  };

  const kit = {
    get white() {
      return memo('white', () => buffer(2, (d, n) => { for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1; }));
    },
    get brown() {
      return memo('brown', () => buffer(3, (d, n) => {
        let y = 0;
        for (let i = 0; i < n; i++) { y = y * 0.985 + (rnd() * 2 - 1) * 0.15; d[i] = y; }
        const x = Math.floor(sr * 0.05);  // crossfade the seam
        for (let i = 0; i < x; i++) d[n - x + i] = d[n - x + i] * (1 - i / x) + d[i] * (i / x);
        let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i]));
        for (let i = 0; i < n; i++) d[i] /= p;
      }));
    },
    // Stone hall: early reflections, then a tail that darkens as it decays.
    get hall() {
      return memo('hall', () => buffer(1.9, (d, n, c) => {
        const pre = Math.floor(sr * 0.016);
        let y = 0, y2 = 0;
        for (let i = pre; i < n; i++) {
          const t = (i - pre) / sr;
          const k = clamp(1 - Math.exp(-2 * Math.PI * (4200 * Math.exp(-t * 2.2) + 420) / sr), 0, 1);
          y += k * ((rnd() * 2 - 1) - y);
          y2 += 0.02 * (y - y2);                       // remove low rumble from the tail
          d[i] = (y - y2) * Math.exp(-t * 2.5) * Math.min(1, t / 0.012) * (n - i) / n;
        }
        for (const [ms, g] of [[17, 0.5], [29, -0.36], [41, 0.3], [58, -0.24], [77, 0.18]]) {
          d[Math.floor(sr * (ms + c * 3.7) / 1000)] += g * 0.6;
        }
      }));
    },
    // Plucked string (Karplus-Strong), one buffer per three semitones.
    pluck(midi) {
      const base = Math.round(midi / 3) * 3;
      const s = memo('pl' + base, () => {
        const f = mtof(base), N = Math.max(4, Math.floor(sr / f + 0.5));
        const real = sr / (N - 0.5);                   // the two-point average leads by half a sample
        const loss = Math.pow(0.001, 1 / (f * clamp(3.4 - (base - 45) * 0.035, 1.3, 3.4)));
        const buf = buffer(2.4, (d, n) => {
          const line = new Float32Array(N);
          let lp = 0, lp2 = 0;
          for (let i = 0; i < N; i++) { lp += 0.2 * ((rnd() * 2 - 1) - lp); lp2 += 0.45 * (lp - lp2); line[i] = lp2; }
          let mean = 0; for (const v of line) mean += v / N;
          for (let i = 0; i < N; i++) line[i] -= mean;
          let p = 0;
          for (let i = 0; i < n; i++) {
            const q = p + 1 === N ? 0 : p + 1, v = line[p];
            line[p] = loss * 0.5 * (v + line[q]);
            d[i] = v * Math.min(1, i / (sr * 0.002));
            p = q;
          }
          finish(d, n, 0.8);
        });
        return { buf, real };
      });
      return { buf: s.buf, rate: mtof(midi) / s.real };
    },
    // Bell with a minor-third tierce. Strike note is the partial at ratio 1.
    bell(freq) {
      const F = 262;
      const buf = memo('bell', () => buffer(5, (d, n) => {
        const parts = [[0.5, 0.34, 4.6], [1, 1, 3.4], [1.19, 0.42, 2.6], [1.5, 0.2, 1.8], [2, 0.42, 1.7], [2.52, 0.16, 1.0],
          [2.67, 0.12, 0.9], [3.01, 0.12, 0.7], [4.13, 0.08, 0.45], [5.42, 0.04, 0.25]];
        partials(d, n, F, parts.flatMap(([r, a, dec]) => [[r, a * 0.7, 4.6 / dec], [r * 1.0016, a * 0.3, 4.6 / dec]]));
        for (let i = 0; i < sr * 0.003; i++) d[i] *= i / (sr * 0.003);
        finish(d, n, 0.8);
      }));
      return { buf, rate: freq / F };
    },
    /** Struck glass: a pure note, a few high inharmonic partials that die first, and a slow beat. */
    get glass() {
      return memo('glass', () => buffer(3.2, (d, n) => {
        partials(d, n, 523.25, [[1, 1, 1.7], [1.0025, 0.5, 1.5], [2.002, 0.16, 2.6], [2.76, 0.2, 5], [5.4, 0.07, 11], [0.5, 0.1, 1.3]]);
        for (let i = 0; i < sr * 0.004; i++) d[i] *= i / (sr * 0.004);
        finish(d, n, 0.8);
      }));
    },
    /** Bowed metal: partials that swell one after another and beat against each other. */
    get bow() {
      return memo('bow', () => buffer(5, (d, n, c) => {
        [[1, 1, 0.5], [1.004, 0.7, 0.9], [2.0, 0.4, 0.8], [2.007, 0.3, 1.2], [3.0, 0.2, 1.1], [4.16, 0.1, 1.5], [5.43, 0.05, 1.6]].forEach(([r, a, up], q) => {
          const w = 2 * Math.PI * 130.81 * r * (1 + (c ? 0.0012 : -0.0012)) / sr, C = Math.cos(w), S = Math.sin(w), ph = rnd() * 6.28, loud = t => a * Math.min(1, t / up) * Math.min(1, (5 - t) / 2.2) * (0.8 + 0.2 * Math.sin(t * (3 + q) + q));
          let x = Math.cos(ph), y = Math.sin(ph), g = loud(0);
          for (let i = 0; i < n;) { const to = Math.min(n, i + 128), dg = (loud(to / sr) - g) / 128; for (; i < to; i++) { d[i] += y * g; g += dg; const t = x * C - y * S; y = x * S + y * C; x = t; } }
        });
        finish(d, n, 0.7);
      }, 2));
    },
    /** Low strings, trombones and tuba: detuned saws through a moving filter, rendered once per two semitones. */
    tone(id, midi) {
      const base = Math.round(midi / 2) * 2;
      // [length, detunes, filter floor, filter top, open s, close rate, Q, drive, attack s, decay rate, noise, scoop cents]
      const [len, dets, lo, hi, open, close, q, drive, att, dec, hiss, scoop] = {
        chug: [0.7, [-7, 1, 8], 480, 4200, 0.018, 9, 0.9, 1.2, 0.009, 5.5, 0.22, 0],
        stab: [1.3, [-9, -3, 3, 9], 300, 3600, 0.055, 3.4, 1.1, 1.8, 0.022, 1.5, 0.03, -45],
        tuba: [0.9, [-3, 3], 150, 1050, 0.05, 2.6, 0.8, 1.5, 0.026, 1.7, 0.1, -40],
        acid: [0.42, [0], 170, 2900, 0.004, 15, 5.5, 1.9, 0.003, 4.5, 0, 0],                  // one saw through a filter that sings
        reese: [0.95, [-13, 0, 14], 260, 900, 0.03, 1.4, 0.9, 1.9, 0.006, 1.1, 0, 0],         // three saws that cannot agree
        syn: [0.4, [-8, 7], 500, 4600, 0.003, 13, 1.8, 1.3, 0.003, 7, 0, 0],                  // short and bright, for runs of sixteenths
      }[id];
      const buf = memo(id + base, () => buffer(len, (d, n, c) => {
        const f = mtof(base), ph = dets.map(() => rnd() * (id === 'chug' ? 0.12 : 1)), inc = dets.map(x => f * Math.pow(2, (x + (c ? 2.5 : -2.5)) / 1200) / sr);
        let s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0, nz = 0, bend = 1, out = 0;
        const kq = 1 / q, top = 1 - Math.exp(-2 * Math.PI * 5200 / sr), mk = 1 / Math.tanh(drive);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          if (i % 16 === 0) {
            g = Math.tan(Math.PI * Math.min(9000, lo + (hi - lo) * Math.min(1, t / open) * Math.exp(-close * Math.max(0, t - open))) / sr);
            a1 = 1 / (1 + g * (g + kq)); a2 = g * a1; a3 = g * a2; bend = Math.pow(2, scoop * Math.exp(-t * 45) / 1200);
          }
          let x = 0;
          for (let o = 0; o < ph.length; o++) {                 // saw with its corner rounded (polyBLEP)
            const dt = inc[o] * bend; let p = ph[o] + dt; if (p >= 1) p -= 1; ph[o] = p;
            let v = 2 * p - 1;
            if (p < dt) { const u = p / dt; v -= u + u - u * u - 1; } else if (p > 1 - dt) { const u = (p - 1) / dt; v -= u * u + u + u + 1; }
            x += v;
          }
          if (id === 'tuba') x += 0.9 * Math.sin(2 * Math.PI * ph[0]);
          nz += 0.3 * ((rnd() * 2 - 1) - nz);
          x = x / (ph.length + 0.4) + nz * hiss * 3 * (0.25 + Math.exp(-t * 28));
          const v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
          out += top * (Math.tanh(v2 * drive) * mk - out);
          d[i] = out * Math.min(1, t / att) * Math.exp(-dec * t);
        }
        finish(d, n, 0.8);
      }, 2));
      return { buf, rate: mtof(midi) / mtof(base) };
    },
    /** The plucked string again, stopped short and struck nearer the bridge. */
    dry(midi) {
      const base = Math.round(midi / 3) * 3;
      const s = memo('dry' + base, () => {
        const f = mtof(base), N = Math.max(4, Math.floor(sr / f + 0.5)), real = sr / (N - 0.5), loss = Math.pow(0.001, 1 / (f * 0.95));
        return { real, buf: buffer(0.9, (d, n) => {
          const raw = new Float32Array(N), line = new Float32Array(N), cut = Math.max(1, Math.round(N * 0.17));
          let lp = 0, body = 0, p = 0, mean = 0;
          for (let i = 0; i < N; i++) { lp += 0.4 * ((rnd() * 2 - 1) - lp); raw[i] = lp; }
          for (let i = 0; i < N; i++) { line[i] = raw[i] - 0.8 * raw[(i + N - cut) % N]; mean += line[i] / N; }
          for (let i = 0; i < N; i++) line[i] -= mean;
          for (let i = 0; i < n; i++) {
            const e = p + 1 === N ? 0 : p + 1, v = line[p], t = i / sr;
            line[p] = loss * 0.5 * (v + line[e]); p = e; body += 0.16 * (v - body);
            d[i] = (0.45 * v + 0.9 * body) * Math.min(1, t / 0.0015) + 0.05 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 40);
          }
          finish(d, n, 0.8);
        }) };
      });
      return { buf: s.buf, rate: mtof(midi) / s.real };
    },
    /** A short-necked lute: a pair of gut strings a hair apart, struck near the middle with a quill, over a round, deep belly. */
    oud(midi) {
      const base = Math.round(midi / 3) * 3;
      const s = memo('oud' + base, () => {
        const f = mtof(base), N = Math.max(4, Math.floor(sr / f + 0.5)), real = sr / (N - 0.5), loss = Math.pow(0.001, 1 / (f * clamp(1.9 - (base - 45) * 0.022, 1.05, 1.9)));
        return { real, buf: buffer(1.5, (d, n) => {
          for (const [late, amp] of [[0, 1], [0.0045, 0.75]]) {                      // the quill meets one string, then the other
            const raw = new Float32Array(N), line = new Float32Array(N), cut = Math.max(1, Math.round(N / 3)), o = Math.floor(late * sr); let lp = 0, lp2 = 0, mean = 0, p = 0, deep = 0;
            for (let i = 0; i < N * 2; i++) { lp += 0.42 * ((rnd() * 2 - 1) - lp); lp2 += 0.6 * (lp - lp2); raw[i % N] = lp2; }
            for (let i = 0; i < N; i++) { line[i] = raw[i] - 0.88 * raw[(i + N - cut) % N]; mean += line[i] / N; }
            for (let i = 0; i < N; i++) line[i] -= mean;
            for (let i = o; i < n; i++) { const e = p + 1 === N ? 0 : p + 1, v = line[p]; line[p] = loss * 0.5 * (v + line[e]); p = e; deep += 0.09 * (v - deep); d[i] += amp * (0.4 * v + 1.3 * deep) * Math.min(1, (i - o) / (sr * 0.0012)); }
          }
          let snap = 0;
          for (let i = 0; i < n; i++) { const t = i / sr; snap += 0.3 * ((rnd() * 2 - 1) - snap); d[i] += (0.07 * Math.sin(2 * Math.PI * 104 * t) + 0.05 * Math.sin(2 * Math.PI * 187 * t)) * Math.exp(-t * 26) + 0.11 * snap * Math.exp(-t * 210); }
          finish(d, n, 0.8);
        }) };
      });
      return { buf: s.buf, rate: mtof(midi) / s.real };
    },
    /** Strings of the score that the effects do not use. koto: long silk, plucked near the bridge with a snap. trem: a steel pair restruck
     *  a dozen times a second, down and up; it loops from `from` to `to` for as long as the note is held. */
    string(id, midi) {
      const base = Math.round(midi / 3) * 3, f = mtof(base), N = Math.max(4, Math.floor(sr / f + 0.5)), real = sr / (N - 0.5), trem = id === 'trem';
      const s = memo(id + base, () => {
        const stroke = Math.round(Math.round(real / 12.6) * (N - 0.5)), count = trem ? 12 : 1, n = trem ? stroke * count : Math.floor(sr * 1.9), cut = Math.max(1, Math.round(N * (trem ? 0.15 : 0.1)));
        const loss = Math.pow(0.001, 1 / (f * (trem ? 0.75 : clamp(2.6 - (base - 55) * 0.03, 1.8, 2.6)))), raw = new Float32Array(N), line = new Float32Array(N);
        const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0); let p = 0, body = 0, snap = 0, soft = 0;
        for (let i = 0, k = 0; i < n; i++) {
          if (i === k * stroke) {
            const push = k & 1 ? 0.72 : 1; let lp = 0, mean = 0; k++;
            for (let q = 0; q < N; q++) { lp += (trem ? 0.5 : 0.6) * ((rnd() * 2 - 1) - lp); raw[q] = k > 1 ? 0.92 * raw[q] + 0.25 * lp : lp; }      // much the same stroke again: the pitch holds
            for (let q = 0; q < N; q++) { const v = raw[q] - 0.85 * raw[(q + N - cut) % N]; mean += v / N; line[(p + q) % N] = 0.3 * line[(p + q) % N] + push * v; }
            for (let q = 0; q < N; q++) line[q] -= mean;
            snap = push * (trem ? 0.1 : 0.5);
          }
          const e = p + 1 === N ? 0 : p + 1, v = line[p]; line[p] = loss * 0.5 * (v + line[e]); p = e; body += 0.2 * (v - body);
          snap *= 0.985; soft += 0.35 * ((rnd() * 2 - 1) * snap - soft); d[i] = 0.55 * v + 0.8 * body + soft;
        }
        for (let i = 0; i < 60; i++) d[i] *= i / 60;
        if (trem) { let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= 0.8 / top; } else finish(d, n, 0.8);
        return { buf, from: 4 * stroke / sr, to: n / sr };
      });
      return { ...s, rate: mtof(midi) / real };
    },
    /** A section holding a note, as one seamless loop: several players, each a few cents and a vibrato of their own away from the others, and the air
     *  or bow hair around them. Every player fits a whole number of waves and of vibrato swings into the loop. One buffer source a note, however many play. */
    section(inst, midi) {
      const base = Math.round(midi / 3) * 3, SR = 22050;
      const s = memo('sec' + inst + base, () => {
        const { amp, who, vib = 0, hz = 5.2, air = 0, open = 2, wide = 0, foot = 1, len = 1.4 } = SECTIONS[inst], f = mtof(base) * foot;
        const n1 = Math.max(2, Math.round(f * len)), n = Math.round(n1 / f * SR), N = 2048, T = new Float32Array(N + 1), kc = Math.cos(2 * Math.PI / N), ks = Math.sin(2 * Math.PI / N);
        const amps = []; for (let h = 1; h <= 28 && f * h < 9500; h++) amps.push(amp(h, f * h));
        let p = 0, c = 1, q = 0;
        for (let i = 0; i <= N; i++) {                             // sin(h x) for every harmonic h by recurrence
          let a = 0, b = q; for (let h = 0; h < amps.length; h++) { T[i] += amps[h] * b; const next = 2 * c * b - a; a = b; b = next; }
          p = Math.max(p, Math.abs(T[i])); const c2 = c * kc - q * ks; q = q * kc + c * ks; c = c2;
        }
        const buf = ctx.createBuffer(wide ? 2 : 1, n, SR), L = buf.getChannelData(0), R = wide ? buf.getChannelData(1) : null, all = Math.sqrt(2 / who.length) / p, used = new Set(); let mean = 0;
        who.forEach((cents, k) => {
          let cyc = n1 + Math.round(n1 * (Math.pow(2, cents / 1200) - 1)); while (used.has(cyc)) cyc += cents < 0 ? -1 : 1; used.add(cyc); mean += cyc / who.length;
          const side = who.length > 1 ? wide * (k * 3 % who.length / (who.length - 1) * 2 - 1) : 0, x = (side + 1) / 4 * Math.PI, gl = (wide ? Math.cos(x) : 0.8) * all, gr = Math.sin(x) * all;
          const swing = Math.round((hz + (k % 3) * 0.7) * len), deep = f * (Math.pow(2, vib / 1200) - 1) * n / SR / (2 * Math.PI * swing) * N;      // phase swing in table steps
          const w = 2 * Math.PI * swing / n, C = Math.cos(w), S = Math.sin(w), step = cyc / n * N; let u = rnd() * N, a = rnd() * 6.28, y = Math.sin(a); a = Math.cos(a);
          for (let i = 0; i < n; i++) {
            const v = u + deep * y + N, w = v | 0, j = w & (N - 1), z = T[j] + (T[j + 1] - T[j]) * (v - w);
            L[i] += z * gl; if (R) R[i] += z * gr; u += step; if (u >= N) u -= N; const t = a * C - y * S; y = a * S + y * C; a = t;
          }
        });
        if (air) {                                                // noise around the note; the second time round the filter has met its own beginning
          const w = new Float32Array(n), g = Math.tan(Math.PI * Math.min(8000, f / foot * open) / SR), a1 = 1 / (1 + g * (g + 0.5)), a2 = g * a1, a3 = g * a2; let s1 = 0, s2 = 0;
          for (let i = 0; i < n; i++) w[i] = rnd() * 2 - 1;
          for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const v3 = w[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; if (r) { L[i] += air * v1; if (R) R[i] += air * v1; } }
        }
        return { buf, real: mean * SR / n / foot };
      });
      return { buf: s.buf, rate: mtof(midi) / s.real };
    },
    /** The scrape before a bowed note speaks, the puff before a blown one. */
    get chiff() {
      return memo('chiff', () => buffer(0.16, (d, n) => {
        let u = 0, v = 0; for (let i = 0; i < n; i++) { const t = i / sr; v += 0.3 * ((rnd() * 2 - 1) - v); u += 0.08 * (v - u); d[i] = (v - u) * Math.min(1, t / 0.012) * Math.exp(-t * 26); } finish(d, n, 0.5);
      }));
    },
    /** The run-out groove of a worn record: a few ticks, some dust, a breath of surface. One turn of a 78 is 0.77 s, so a scratch comes round. */
    get groove() {
      return memo('groove', () => buffer(3.08, (d, n) => {
        let y = 0; for (let i = 0; i < n; i++) { y += 0.5 * ((rnd() * 2 - 1) - y); d[i] = y * 0.05; }
        const tick = (at, a) => { const i0 = Math.floor(at * sr) % n; for (let i = 0; i < 90 && i0 + i < n; i++) d[i0 + i] += a * (rnd() * 2 - 1) * Math.exp(-i / 14); };
        for (let k = 0; k < 4; k++) { tick(0.31 + k * 0.77, 0.75); tick(0.36 + k * 0.77, 0.4); } for (let k = 0; k < 70; k++) tick(rnd() * 3.06, 0.1 + 0.5 * rnd() ** 4);
        finish(d, n, 0.5);
      }));
    },
    drum(id) {
      return memo('dr' + id, () => {
        // [length, start Hz, end Hz, pitch fall, body decay, noise level, noise decay, noise smoothing, drive, peak]
        const P = {
          B: [0.7, 190, 54, 36, 7.5, 0.6, 75, 0.45, 2.4, 0.95],  // great drum
          D: [0.55, 210, 92, 44, 9, 0.4, 80, 0.3, 1.4, 0.7],     // frame drum, centre
          T: [0.2, 440, 310, 60, 34, 0.9, 65, 0.45, 1, 0.42],    // frame drum, rim
          S: [0.09, 1250, 1050, 80, 85, 0.8, 90, 0.5, 1, 0.2],   // bone click
          L: [0.8, 165, 74, 26, 6.5, 0.35, 60, 0.25, 1.7, 0.85], // low tom
          M: [0.6, 240, 112, 28, 8.5, 0.35, 65, 0.3, 1.5, 0.75], // high tom
          U: [2, 95, 31, 9, 2.1, 0.5, 5, 0.03, 1.5, 0.9],        // the floor drops
          Y: [1.3, 128, 63, 30, 3.6, 0.7, 95, 0.5, 1.9, 0.95],   // a hollow drum as wide as a door
        }[id];
        if (P) {
          const [len, f0, f1, fall, dec, nl, nd, sm, drive, peak] = P;
          return buffer(len, (d, n) => {
            let ph = 0, y = 0;
            for (let i = 0; i < n; i++) {
              const t = i / sr;
              ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-fall * t)) / sr;
              y += sm * ((rnd() * 2 - 1) - y);
              d[i] = Math.tanh(drive * ((Math.sin(ph) + 0.2 * Math.sin(ph * 1.59)) * Math.exp(-dec * t) * Math.min(1, t / 0.0015) + y * nl * Math.exp(-nd * t)));
            }
            finish(d, n, peak);
          });
        }
        // noise between two one-pole corners, with its own decay
        const hiss = (d, n, lo, hi, amt, env) => {
          const a = 1 - Math.exp(-2 * Math.PI * lo / sr), b = 1 - Math.exp(-2 * Math.PI * hi / sr); let u = 0, v = 0, w = 0;
          for (let i = 0; i < n; i++) { v += b * ((rnd() * 2 - 1) - v); w += b * (v - w); u += a * (w - u); d[i] += amt * (w - u) * env(i / sr); }
        };
        const soft = (d, k) => { for (let i = 0; i < sr * k; i++) d[i] *= i / (sr * k); };
        const IRON = [[311, 1, 7], [313.4, 0.5, 6], [457, 0.7, 9], [733, 0.55, 12], [1129, 0.4, 17], [1741, 0.2, 26], [2390, 0.07, 40]];
        if (id === 'K') return buffer(0.9, (d, n) => { partials(d, n, 1, IRON); hiss(d, n, 500, 2600, 1.6, t => Math.exp(-120 * t)); soft(d, 0.0015); finish(d, n, 0.5); });   // anvil
        if (id === 'J') return buffer(0.8, (d, n) => {                                                             // steam hammer
          let ph = 0;
          for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (58 + 190 * Math.exp(-38 * t)) / sr; d[i] = 2.4 * Math.sin(ph) * Math.exp(-8 * t); }
          partials(d, n, 0.62, IRON.map(([f, a, k]) => [f, a * 0.55, k * 1.5])); hiss(d, n, 250, 2200, 3.2, t => Math.exp(-26 * t));
          for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 0.8); soft(d, 0.001); finish(d, n, 0.8);
        });
        if (id === 'E' || id === 'F') return buffer(id === 'E' ? 0.5 : 0.16, (d, n) => {                             // goblet drum of fired clay: the hollow stroke in the middle, the crack at the rim
          if (id === 'E') { let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (88 + 74 * Math.exp(-42 * t)) / sr; d[i] = 1.5 * (Math.sin(ph) + 0.22 * Math.sin(2.3 * ph) * Math.exp(-22 * t)) * Math.exp(-10 * t); } hiss(d, n, 200, 1600, 1.5, t => Math.exp(-85 * t)); }
          else { partials(d, n, 1, [[392, 0.5, 40], [735, 0.8, 46], [1130, 0.6, 55], [1690, 0.3, 70]]); hiss(d, n, 900, 5200, 2.4, t => Math.exp(-75 * t)); }
          for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i]); soft(d, 0.001); finish(d, n, id === 'E' ? 0.8 : 0.42);
        });
        if (id === 'V') return buffer(0.95, (d, n) => {                                                            // a wide frame drum with two gut snares buzzing under its skin
          let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (66 + 58 * Math.exp(-30 * t)) / sr; d[i] = 1.6 * (Math.sin(ph) + 0.25 * Math.sin(1.59 * ph)) * Math.exp(-5.6 * t); }
          hiss(d, n, 180, 1500, 1.5, t => Math.exp(-8 * t) * (0.5 + 0.5 * Math.sin(t * 830))); hiss(d, n, 200, 2400, 1.6, t => Math.exp(-60 * t)); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i]); soft(d, 0.0015); finish(d, n, 0.88);
        });
        if (id === 'Q') return buffer(0.22, (d, n) => {                                                            // small brass plates in the rim of a tambourine
          for (const [at, a] of [[0, 1], [0.017, 0.5], [0.038, 0.3]]) { const o = Math.floor(at * sr); partials(d.subarray(o), n - o, 1, [3180, 4070, 4730, 5660, 6890].map((f, i) => [f * (1 + rnd() * 0.03), a / (1 + i * 0.35), 26 + i * 5])); }
          hiss(d, n, 3500, 8000, 1.6, t => Math.exp(-36 * t)); soft(d, 0.0015); finish(d, n, 0.2);
        });
        if (id === 'N') return buffer(0.4, (d, n) => {                                                             // field snare
          partials(d, n, 1, [[196, 1, 24], [262, 0.6, 28], [331, 0.5, 34]]);
          hiss(d, n, 900, 5200, 2.2, t => Math.exp(-17 * t) * (0.75 + 0.25 * Math.sin(t * 780))); hiss(d, n, 300, 2600, 1.6, t => Math.exp(-70 * t)); soft(d, 0.001); finish(d, n, 0.6);
        });
        if (id === 'H' || id === 'O') return buffer(id === 'H' ? 0.12 : 0.7, (d, n) => {                         // a strip of sheet metal, shut and open
          const k = id === 'H' ? 48 : 7;
          partials(d, n, 1, [523, 784, 1177, 1531, 6210, 7090, 8370].map((f, i) => [f * 1.017, i > 3 ? 0.5 : 0.22, k * (i > 3 ? 1 : 1.4)]));
          hiss(d, n, 5500, 9500, 3.4, t => Math.exp(-k * t)); soft(d, 0.001); finish(d, n, id === 'H' ? 0.16 : 0.2);
        });
        if (id === 'A') return buffer(1, (d, n) => {                                                               // a band's bass drum, with the plate strapped on top
          let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (57 + 62 * Math.exp(-30 * t)) / sr; d[i] = 1.9 * (Math.sin(ph) + 0.3 * Math.sin(ph * 1.52 + 1) * Math.exp(-9 * t)) * Math.exp(-6.5 * t); }
          hiss(d, n, 60, 900, 2.6, t => Math.exp(-34 * t)); hiss(d, n, 3200, 8200, 1.5, t => Math.exp(-9 * t) * Math.min(1, t / 0.004)); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.1); soft(d, 0.0015); finish(d, n, 0.9);
        });
        if (id === 'W') return buffer(0.55, (d, n) => {                                                            // a drag on the field snare: two grace strokes and the blow
          for (const [at, a] of [[0, 0.32], [0.046, 0.42], [0.098, 1]]) { const o = Math.floor(at * sr), part = d.subarray(o), m = n - o; hiss(part, m, 900, 5200, 2.2 * a, t => Math.exp(-(a < 1 ? 34 : 16) * t)); partials(part, m, 1, [[196, a, 24], [262, 0.6 * a, 28]]); }
          soft(d, 0.001); finish(d, n, 0.6);
        });
        if (id === 'G') return buffer(0.6, (d, n) => {                                                             // a strap of iron bells
          for (const [at, a] of [[0, 1], [0.021, 0.6], [0.049, 0.45], [0.09, 0.3]]) { const o = Math.floor(at * sr); partials(d.subarray(o), n - o, 1, [1870, 2290, 2710, 3390, 4130, 5270].map((f, i) => [f * (1 + rnd() * 0.05), a / (1 + i * 0.5), 13 + i * 4])); }
          hiss(d, n, 2500, 7000, 1.2, t => Math.exp(-30 * t)); soft(d, 0.002); finish(d, n, 0.3);
        });
        if (id === 'P') return buffer(2, (d, n) => {                                                               // a hull leaning on its frames
          let ph = 0; const N = [[131, 0.9], [196, 0.6], [311, 0.45], [523, 0.22]], z = N.map(() => [0, 0]), k = N.map(([f]) => { const g = Math.tan(Math.PI * f / sr), a = 1 / (1 + g * (g + 0.05)); return [a, g * a, g * g * a]; });
          for (let i = 0; i < n; i++) {
            const t = i / sr, u = i / n; ph += (38 + 21 * Math.sin(u * 4.4) + 5 * Math.sin(t * 9)) / sr; const x = ph % 1 < 0.09 ? 1 - rnd() * 0.5 : 0; let o = 0;
            for (let q = 0; q < N.length; q++) { const s = z[q], v3 = x - s[1], v1 = k[q][0] * s[0] + k[q][1] * v3, v2 = s[1] + k[q][1] * s[0] + k[q][2] * v3; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1]; o += v1 * N[q][1]; }
            d[i] = o * Math.sin(Math.PI * u) ** 1.5;
          }
          finish(d, n, 0.4);
        });
        // The machine hall: a, b kicks (round, and one that has been through an amplifier too many), c clap, h i hats shut and half open, s a press coming down
        if (id === 'a' || id === 'b') return buffer(id === 'a' ? 0.3 : 0.34, (d, n) => {
          const hard = id === 'b'; let ph = 0, lp = 0;
          for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (hard ? 50 + 105 * Math.exp(-34 * t) + 190 * Math.exp(-160 * t) : 52 + 90 * Math.exp(-42 * t) + 240 * Math.exp(-190 * t)) / sr; const x = Math.tanh((hard ? 3.4 : 1.9) * Math.sin(ph) * Math.exp(-(hard ? 8 : 9.5) * t)); lp += (hard ? 0.24 : 0.3) * (x - lp); d[i] = lp * Math.min(1, t / 0.0008) * Math.min(1, (n - i) / (sr * 0.06)); }
          hiss(d, n, 700, 3200, hard ? 0.9 : 0.55, t => Math.exp(-230 * t)); finish(d, n, 0.9);
        });
        if (id === 'c') return buffer(0.26, (d, n) => {
          for (const [at, a] of [[0, 0.8], [0.011, 0.7], [0.023, 1]]) { const o = Math.floor(at * sr); hiss(d.subarray(o), n - o, 800, 2300, 3 * a, t => (a === 1 ? 0.7 * Math.exp(-95 * t) + 0.3 * Math.exp(-17 * t) : Math.exp(-150 * t))); }
          for (let i = 0; i < n; i++) d[i] = Math.tanh(1.3 * d[i]); soft(d, 0.0008); finish(d, n, 0.55);
        });
        if (id === 'h' || id === 'i') return buffer(id === 'h' ? 0.055 : 0.19, (d, n) => {
          const k = id === 'h' ? 75 : 16; hiss(d, n, 7200, 11000, 3, t => Math.exp(-k * t)); partials(d, n, 1, [6130, 7410, 8890, 10270].map(f => [f, 0.09, k * 1.2])); soft(d, 0.0008); finish(d, n, 0.36);
        });
        if (id === 's') return buffer(0.42, (d, n) => {
          let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (168 + 120 * Math.exp(-60 * t)) / sr; d[i] = 1.2 * Math.sin(ph) * Math.exp(-24 * t); }
          partials(d, n, 1.06, IRON.map(([f, a, k]) => [f, a * 0.32, k * 2.2])); hiss(d, n, 600, 3000, 2.4, t => Math.exp(-21 * t)); for (let i = 0; i < n; i++) d[i] = Math.tanh(1.5 * d[i]); soft(d, 0.0008); finish(d, n, 0.6);
        });
        if (id === 'C') return buffer(2.4, (d, n) => {                                                             // a plate falls
          partials(d, n, 1, Array.from({ length: 26 }, (_, i) => [230 * Math.pow(1.137, i) * (1 + rnd() * 0.06), 0.5 / (1 + i * 0.07), 1.6 + i * 0.16]));
          hiss(d, n, 700, 6500, 3.5, t => Math.exp(-3.2 * t)); soft(d, 0.003); finish(d, n, 0.42);
        }, 2);
        return buffer(2, (d, n) => {                                                                               // R: breath drawn in
          let s1 = 0, s2 = 0;
          for (let i = 0; i < n; i++) {
            const u = i / n, g = Math.tan(Math.PI * (160 + 1900 * u * u) / sr), a1 = 1 / (1 + g * (g + 0.6)), a2 = g * a1;
            const v3 = (rnd() * 2 - 1) - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + g * a2 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
            d[i] = v1 * u * u * u;
          }
          finish(d, n, 0.4);
        }, 2);
      });
    },
  };
  return kit;
}

// ------------------------------------------------------------------ engine
export function buildEngine(ctx, { seed = 1 } = {}) {
  const rnd = mulberry(seed);
  const kit = makeKit(ctx, seed ^ 0x9e37);
  const now = () => ctx.currentTime;
  const gainNode = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, q = 0.7) => {
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b;
  };
  const panner = p => {
    if (!ctx.createStereoPanner) return gainNode(1);
    const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n;
  };

  // buses: [music -> duck] + [sfx] + hall -> compressor -> trim -> soft ceiling
  const mix = gainNode(1), master = gainNode(1);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -11; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.22;
  const trim = gainNode(0.69);
  const ceiling = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) {        // straight up to 0.7, then bends towards 0.95
    const x = i / 1024 - 1, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
  }
  ceiling.curve = curve;
  mix.connect(comp); comp.connect(trim); trim.connect(master); master.connect(ceiling); ceiling.connect(ctx.destination);

  const sfxBus = gainNode(1), musicBus = gainNode(1), duckGain = gainNode(1);
  sfxBus.connect(mix); duckGain.connect(musicBus); musicBus.connect(mix);
  const hall = ctx.createConvolver(); hall.channelCount = 1; hall.channelCountMode = 'explicit'; hall.buffer = kit.hall;
  const hallLow = filter('highpass', 140), hallOut = gainNode(1);
  // One reverb for both ears, then told apart: the right one hears it 11 ms later, and each through its own all-pass.
  const sides = ctx.createChannelMerger(2), late = ctx.createDelay(0.05), apL = filter('allpass', 420, 0.6), apR = filter('allpass', 1500, 0.6); late.delayTime.value = 0.011;
  hall.connect(hallLow); hallLow.connect(hallOut); hallOut.connect(apL); hallOut.connect(late); late.connect(apR); apL.connect(sides, 0, 0); apR.connect(sides, 0, 1); sides.connect(mix);
  const sfxSend = gainNode(1), musicSendDuck = gainNode(1), musicSend = gainNode(1);
  sfxSend.connect(hall); musicSendDuck.connect(musicSend); musicSend.connect(hall);

  // Tape for the score: soft saturation, a little weight below, the top rolled off.
  const tape = gainNode(1), tapeSat = ctx.createWaveShaper(), tapeLow = filter('lowshelf', 110), tapeTop = filter('highshelf', 7000);
  const tapeCurve = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; tapeCurve[i] = Math.tanh(1.5 * x + 0.06) / 1.5 - Math.tanh(0.06) / 1.5; }
  tapeSat.curve = tapeCurve; tapeLow.gain.value = -1.5; tapeTop.gain.value = 1;
  const tapeDc = filter('highpass', 38), tapeAir = filter('peaking', 1900, 0.5); tapeAir.gain.value = 3.5;
  tape.connect(tapeSat); tapeSat.connect(tapeDc); tapeDc.connect(tapeLow); tapeLow.connect(tapeAir); tapeAir.connect(tapeTop); tapeTop.connect(duckGain);

  const wave = amps => {
    const im = new Float32Array(amps.length + 1); im.set(amps, 1);
    return ctx.createPeriodicWave(new Float32Array(im.length), im);
  };
  const harm = (n, p) => Array.from({ length: n }, (_, i) => Math.pow(i + 1, -p));
  const WAVES = { choir: wave([1, 0.62, 0.42, 0.34, 0.2, 0.16, 0.1, 0.07, 0.05, 0.03]), cello: wave(harm(16, 1.1)), bass: wave([1, 0.6, 0.3, 0.16, 0.08]) };

  // ---------------- sfx voices
  const voices = new Set();
  const recent = new Map();
  let nodeCount = 0;

  // Eleven shared places from left to right instead of a panner for every sound.
  const seats = Array.from({ length: 11 }, (_, i) => { const p = panner(i / 5 - 1); p.connect(sfxBus); return p; }), seat = pan => seats[Math.round((clamp(pan, -1, 1) + 1) * 5)];

  class Voice {
    constructor(prio, pan, vol, send) {
      this.t = now(); this.end = this.t + 0.05; this.prio = prio; this.nodes = []; this.srcs = [];
      this.out = this.add(gainNode(vol)); this.out.connect(seat(pan));
      if (send > 0) { const s = this.add(gainNode(send)); this.out.connect(s); s.connect(sfxSend); }
    }
    add(n) { this.nodes.push(n); nodeCount++; return n; }
    env(peak, at, dur, attack = 0.002) {
      const g = this.add(ctx.createGain()), t = this.t + at;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setTargetAtTime(0, t + attack, Math.max(0.004, (dur - attack) / 5));
      g.connect(this.out);
      return g;
    }
    run(src, at, dur) {
      src.start(this.t + at); src.stop(this.t + at + dur + 0.02);
      this.srcs.push(src); this.end = Math.max(this.end, this.t + at + dur + 0.04);
    }
    /** Swept oscillator. o: {at, attack, type, wave, fall (sweep time), to (destination)} */
    tone(f0, f1, dur, peak, o = {}) {
      const at = o.at || 0, s = this.add(ctx.createOscillator()), t = this.t + at;
      if (o.wave) s.setPeriodicWave(WAVES[o.wave]); else s.type = o.type || 'sine';
      s.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(12, f1), t + (o.fall || dur));
      const g = this.env(peak, at, dur, o.attack);
      if (o.lp) { const f = this.add(filter('lowpass', o.lp, o.q || 0.7)); s.connect(f); f.connect(g); } else s.connect(g);
      this.run(s, at, dur);
      return s;
    }
    /** Filtered noise. type is a biquad type; f0 -> f1 sweep. */
    noise(type, f0, f1, q, dur, peak, o = {}) {
      const at = o.at || 0, s = this.add(ctx.createBufferSource()), t = this.t + at;
      s.buffer = o.brown ? kit.brown : kit.white; s.loop = true;
      const f = this.add(filter(type, f0, q));
      f.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
      s.connect(f); f.connect(this.env(peak, at, dur, o.attack));
      s.start(t, rnd() * 1.5); s.stop(t + dur + 0.02);
      this.srcs.push(s); this.end = Math.max(this.end, t + dur + 0.04);
    }
    sample({ buf, rate }, peak, dur, at = 0) {
      const s = this.add(ctx.createBufferSource());
      s.buffer = buf; s.playbackRate.value = rate;
      s.connect(this.env(peak, at, dur * 1.6, 0.002));
      this.run(s, at, dur);
    }
    /** A baked noise from foley.js. o: {at, rate, attack, dur, i (variant)}; the same variant never comes twice running. */
    play(name, peak, o = {}) {
      const at = o.at || 0, n = VARIANTS[name], buf = foley(name, o.i ?? fresh(name, n)), rate = o.rate || 1, dur = Math.min(o.dur || 99, buf.duration / rate);
      const s = this.add(ctx.createBufferSource()), g = this.add(gainNode(peak)), t = this.t + at;
      s.buffer = buf; s.playbackRate.value = rate;
      if (o.attack) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + o.attack); }
      if (o.dur) g.gain.setTargetAtTime(0, t + dur * 0.5, dur * 0.12);
      s.connect(g); g.connect(this.out); this.run(s, at, dur); return g.gain;
    }
    metal(f, parts, dur, peak, at = 0) {
      parts.forEach((r, i) => this.tone(f * r, f * r * 0.995, dur / (1 + i * 0.35), peak / (1 + i * 0.6), { at }));
    }
    breath(freqs, fall, dur, peak, at = 0) {       // a small choir gliding down through an open vowel
      const f1 = this.add(filter('bandpass', 620, 1.6)), f2 = this.add(filter('bandpass', 1050, 3)), g = this.env(peak, at, dur * 1.5, dur * 0.22);
      f1.connect(g); f2.connect(g);
      for (const f of freqs) {
        const s = this.add(ctx.createOscillator()), t = this.t + at;
        s.setPeriodicWave(WAVES.choir); s.detune.value = (rnd() - 0.5) * 22;
        s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(f * fall, t + dur);
        s.connect(f1); s.connect(f2); this.run(s, at, dur);
      }
    }
    /** Let go early, without a click: the same gun is already speaking again. */
    hush(tau) {
      const t = now(), end = Math.min(this.end, t + tau * 6);
      this.out.gain.setTargetAtTime(0, t, tau); for (const s of this.srcs) { try { s.stop(end); } catch { /* already stopped */ } }
      this.end = end + 0.02;
    }
    steal() {
      const t = now();
      this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, 0.006);
      for (const s of this.srcs) { try { s.stop(t + 0.04); } catch { /* already stopped */ } }
      this.end = t + 0.06; this.stolen = true;
    }
    release() { for (const n of this.nodes) n.disconnect(); nodeCount -= this.nodes.length; this.nodes.length = this.srcs.length = 0; }
  }

  // Which take of a baked noise comes next: any but the last one.
  const lastTake = {};
  function fresh(name, n) {
    let i = Math.floor(rnd() * n);
    if (n > 1 && i === lastTake[name]) i = (i + 1) % n;
    return (lastTake[name] = i);
  }

  /** Reserve a voice, or null when throttled or out-ranked. key + gap limits pile-ups of one sound. */
  function voice(key, prio, pan, vol, send, gap = 0.03, burst = 1) {
    const t = now(), r = recent.get(key);
    if (r && t - r.t < gap) { if (++r.n > burst) return null; vol *= 0.6; } else recent.set(key, { t, n: 1 });
    let live = 0, low = null;
    for (const v of voices) {
      if (v.end + 0.03 < t) { v.release(); voices.delete(v); continue; }
      if (v.stolen || v.end < t) continue;
      live++;
      if (!low || v.prio < low.prio || (v.prio === low.prio && v.t < low.t)) low = v;
    }
    if (live >= MAX_VOICES) { if (low.prio > prio) return null; low.steal(); }
    const v = new Voice(prio, pan, vol, send);
    voices.add(v);
    return v;
  }

  function duck(depth, hold) {
    const t = now();
    for (const p of [duckGain.gain, musicSendDuck.gain]) {
      p.cancelScheduledValues(t);
      p.setTargetAtTime(1 - depth, t, 0.02);
      p.setTargetAtTime(1, t + hold, 0.45);
    }
  }

  // Cannon voices: thump start/end Hz, length, muzzle noise Hz, level
  const GUNS = {
    p: 0, a: [118, 42, 0.36, 900, 0.72], b: [142, 48, 0.3, 1200, 0.7], c: [330, 78, 0.2, 2500, 0.62],
    d: [175, 58, 0.26, 1500, 0.68], e: [150, 50, 0.32, 1300, 0.72], f: [104, 34, 0.46, 850, 0.85], g: [255, 66, 0.24, 2100, 0.66],
    h: [128, 44, 0.38, 700, 0.6], i: [92, 36, 0.44, 800, 0.76], j: [200, 70, 0.2, 1400, 0.5],
    y: [110, 36, 0.5, 1000, 0.9], z: [98, 30, 0.55, 1300, 0.95],
    k: [96, 33, 0.5, 620, 0.82], l: [150, 60, 0.24, 900, 0.6], v: [100, 28, 0.6, 1100, 0.95], w: [112, 36, 0.48, 700, 0.9], u: [90, 30, 0.56, 800, 0.92],
  };
  // The army's own report, laid over the kind: [baked shot, level, pitch, length, muzzle noise]
  const ARMY = {
    trench: ['shot_trench', 0.75, 1.06, 0.8, 1.15], rime: ['shot_rime', 0.62, 0.84, 1.15, 0.6], tide: ['shot_tide', 0.55, 1.3, 0.68, 1.25],
    dune: ['shot_dune', 0.55, 0.88, 1.3, 0.75], pyre: ['shot_pyre', 0.6, 1, 1, 0.95],
  };
  const BOSS = 'vwyuz', HEAVY = 'fik', LIGHT = 'cgh';
  let biome = 'trench', gore = true, me = 0, cls = 0, bedOn = false, say = null, crew = null;
  const deaths = [], cries = [], fuses = new Map(); // the sound a Brander is making, by hull
  const hushFuse = id => { const v = fuses.get(id); if (v) { fuses.delete(id); if (!v.stolen && v.end > now()) v.steal(); } };
  const burning = (ev, v) => { hushFuse(ev.id); if (v) { if (fuses.size > 7) fuses.clear(); fuses.set(ev.id, v); } return v; };

  /** Once there are voices: they get a bus of their own, and everything else steps back in the speech band (two wide dips) while one speaks. */
  let stage = null, sfxGain = 1, lastWords = null;
  const DIP = [[620, 0.75, -6], [1750, 0.7, -6]], VOICE = 1.5;
  function openStage() {
    const dips = DIP.map(([f, q]) => { const d = filter('peaking', f, q); d.gain.value = 0; return d; }), voice = gainNode(VOICE * sfxGain);
    for (const n of [sfxBus, musicBus, sides]) { n.disconnect(); n.connect(dips[0]); }
    dips[0].connect(dips[1]); dips[1].connect(mix); voice.connect(mix);
    return { voice, under(from, until) { dips.forEach((d, i) => { d.gain.cancelScheduledValues(now()); d.gain.setTargetAtTime(DIP[i][2], Math.max(now(), from - 0.06), 0.03); d.gain.setTargetAtTime(0, until - 0.05, 0.12); }); } };
  }
  /** Voice lines, if any were handed over: the line's mood ('fire', 'hatch', ... 'any') when one is being said. */
  function speak(kind, pan, delay = 0, force = false, line) { // line: from the event, the same for the whole crew (0 = none this time); undefined = our own draw
    if (!say || line === 0) return false;
    try {
      if (say(biome, kind, { pan: pan * 0.8, muffle: 0.08, delay, force, line }) !== true) return false;
      const t = now(), s = crew.span?.() || { from: t + delay, until: t + delay + 1.2 }; stage?.under(s.from, s.until); return s.mood || 'any';
    } catch (err) { say = null; console.warn('voices:', err); return false; }
  }
  const TAKES = 3, BIGGEST = [0.055, 0.01, 0.01, 0.01];       // takes of a wordless cry per hull size; the loudest moment in each take of 'cook'
  const DEATHS = [
    [0.08, 0, 1, 0.8, 1, 0.24, 0.5, 1, 1], [0.105, 1, 0.95, 0.5, 0.9, 0.06, 0.72, 1.1, 0.94], [0.065, 2, 0.95, 0.6, 1.2, 0.3, 0.62, 0.9, 1.06],
    [0.118, 3, 0.9, 0.45, 0.8, 0.1, 0.38, 1.35, 0.9], [0.07, 0, 0.8, 1.25, 1, 0.34, 0.8, 0.9, 1.1], [0.095, 1, 1, 0.9, 0.7, 0.2, 0.56, 1.2, 0.84], [0.085, 3, 1, 0.7, 1.1, 0.42, 0.3, 1, 0.96],
  ];
  function allyDeath(pan) {                             // heard through your own armour
    const v = voice('dieally', 8, pan, 0.8, 0.35, 0.05, 2);
    if (!v) return;
    duck(0.35, 0.5);
    v.play('armor.off', 0.8, { rate: 0.8, dur: 0.6 }); v.play('cook', 0.8, { at: 0.09, rate: 0.75 }); v.play('debris', 0.26, { at: 0.3, rate: 0.62 }); v.play('clang', 0.24, { at: 0.55, rate: 0.7 });
    const i = fresh('cry', VARIANTS.cry);
    if (gore) v.play('cry', 0.3, { at: 0.26, i, rate: 0.86 });
  }
  function ownDeath(pan) {                              // the blast is close and short; then the score is gone, and one bell and the wind are left
    const v = voice('dieown', 10, pan * 0.5, 1, 0.6, 0.2);
    if (!v) return;
    duck(0.88, 2.6);
    v.play('armor.own', 1, { rate: 0.85 }); v.play('cook', 0.95, { at: 0.075, i: 0, rate: 0.8 }); v.tone(58, 24, 1.1, 0.5, { at: 0.075, fall: 0.8 });
    v.play('debris', 0.24, { at: 0.35, rate: 0.6 }); v.play('burn', 0.4, { at: 0.5, attack: 0.5, rate: 0.8 });
    if (gore) v.play('cry', 0.34, { at: 0.62, i: 7, rate: 0.84 });                     // a breath let go
    v.sample(kit.bell(98), 0.42, 2.2, 1.05);
    v.noise('bandpass', 380, 260, 3, 2.6, 0.5, { at: 0.7, attack: 0.9 });
    v.play('clang', 0.16, { at: 1.75, rate: 0.6 });
  }
  function bossDeath(k, pan, line) {                          // three seconds in stages: holed, coming apart, gone. Returns the mood of the line
    let mood;
    const v = voice('dieboss', 10, pan * 0.6, 1, 0.5, 0.2);
    if (!v) return gore && line ? speak(k, pan * 0.6, 0.4, true, line) : undefined;
    duck(0.6, 2.7);
    v.play('hit.boss', 1, { rate: 0.85 }); v.play('end_' + k, 0.72, { at: 0.07 });
    const last = { v: 2.2, w: 2.05, y: 1.95, u: 2.35, z: 2.1 }[k];
    v.play('cook', 0.55, { at: 0.09, rate: 0.7, i: 0 }); v.play('cook', 0.45, { at: 1.1, rate: 0.85, i: 3 });
    v.play('cook', 1, { at: last, rate: 0.6, i: 2, dur: 2 }); v.tone(64, 21, 1.3, 0.55, { at: last, fall: 0.8 });
    v.play('debris', 0.45, { at: last + 0.2, rate: 0.6, dur: 2 });
    const a = fresh('cry', TAKES);
    if (gore) { if (!(mood = speak(k, pan * 0.6, 0.4, true, line))) v.play('cry_' + biome, 0.5, { at: 0.38, i: 6 + a, rate: 0.9 }); v.play('cry_' + biome, 0.3, { at: last - 0.35, i: 6 + (a + 1) % TAKES, rate: 0.84 }); }
    if (k === 'y') v.sample(kit.bell(65.4), 0.5, 1.6, 0.05);
    if (k === 'w' || k === 'y') v.play(k === 'w' ? 'ice' : 'splash', 0.7, { at: last, rate: 0.55 });
    return mood;
  }
  // ---------------- the guns of the armies as single buffers: (sketch, rnd, army), two takes each
  const FX = {};
  /** A foe's gun: the kind's own weight and breech under the army's report. */
  const foeGun = k => [2, 'kvyzuw'.includes(k) ? 2 : 1.3, (v, r, b) => {
    const big = 'kvyzuw'.includes(k);
    const [f0, f1, len, nz] = GUNS[k], [shot, sl, ap, al, an] = ARMY[b], d = (1 + (r() - 0.5) * 0.08) * ap, l = len * al, low = Math.max(48, Math.sqrt(f0 * f1)) * d;
    noiseBody(v.d, 0, r, { f: low, a: 0.34, tau: l * 0.17 }); v.tone(Math.min(170, f0) * d, Math.max(26, f1 * d), l, 0.22, { fall: l * 0.45 });
    v.noise('lowpass', nz * an, 160, 0.8, l * 0.7, 0.4); v.noise('highpass', 900, 900, 0.7, 0.03, 0.3);
    steel(v.d, 0.003, r, { f: low * 1.5, a: 0.2, n: 30, tau: 0.07 + l * 0.12, top: 1500, aspect: 1.7, curve: 2 });      // barrel and breech
    v.play(shot, sl * (k === 'j' || k === 'l' ? 0.5 : 1), { rate: Math.pow(f0 / 142, 0.3) });
    if (k !== 'j') cannon(v.d, 0, r, { size: big ? 1.4 : 0.7, a: big ? 0.62 : 0.5, crack: 0.8, tail: 0.8 });
    if (k === 'c') v.noise('bandpass', 3000 * d, 900, 3, 0.3, 0.34, { at: 0.004 });      // the bolt tears the air
    if (k === 'g') steel(v.d, 0.05, r, { f: 340 * d, a: 0.16, n: 18, tau: 0.07, top: 2600, aspect: 2.6 });
    if (k === 'h') v.noise('bandpass', 900, 380, 1.5, 0.4, 0.2, { at: 0.02, attack: 0.08 });
    if (k === 'k') v.noise('lowpass', 480, 120, 0.7, 0.6, 0.5, { brown: true });
    if (k === 'v') steel(v.d, 0.02, r, { f: 58, a: 0.4, n: 60, tau: 0.3, top: 1100, curve: 3 });
    if (k === 'z') v.noise('lowpass', 700, 220, 0.7, 0.55, 0.4, { brown: true, attack: 0.05 });
  }];
  for (const k of Object.keys(GUNS)) if (GUNS[k]) FX['fire_' + k] = foeGun(k);
  /** Name of the baked effect here and now; it goes on the shelf the first time it is asked for. */
  const fx = id => { const b = biome, name = `fx_${id}_${b}`; if (!has(name)) { const [n, sec, draw] = FX[id]; shelve(name, [n, sec, { raw: 1 }, (d, r) => draw(new Sketch(d, r), r, b)]); } return name; };

  // ---------------- the crew's own arms: sounds from arms.js, one baked buffer each
  const PARTNER = 0.57, ARM_VOICES = 12;                 // the others' shots stand a little behind yours
  const kindled = new Map();                              // crate cell -> when it caught
  const tanks = new Map(), hoses = new Map();            // tank id -> its last gun voice; tank id -> a burning hose
  const slotOf = ev => { const m = /^p([0-3])$/.exec(ev.id); return Number.isInteger(ev.slot) && ev.slot >= 0 ? ev.slot : m ? +m[1] : -1; };
  const isCrew = ev => ev.k === 'p' || typeof ev.k === 'number' || slotOf(ev) >= 0;
  const did = new Map();                                 // what a tank just did, for events that tell one thing twice
  const again = (key, gap) => { const t = now(), last = did.get(key); if (did.size > 60) did.clear(); did.set(key, t); return last !== undefined && t - last < gap; };
  /** Plays a cue of ARMS. o: {key, prio, gap, at, rate, dur, grade, alone (cuts this tank's last one short)} */
  function arm(ev, pan, c, o = {}) {
    if (!c) return null;
    const slot = slotOf(ev), own = slot < 0 || slot === me, t = now();
    let near = 0, count = 0, oldest = null;
    for (const v of voices) if (v.arm && !v.stolen && v.end > t) { count++; if (t - v.t < 0.2) near++; if (!v.own && (!oldest || v.t < oldest.t)) oldest = v; }
    if (count >= ARM_VOICES) { if (oldest) oldest.steal(); else if (!own) return null; }
    const v = voice('arm' + c.name + slot, (o.prio ?? 5) + (own ? 0.5 : 0), own ? pan * 0.7 : pan, c.vol * (own ? 1 : PARTNER) / Math.sqrt(1 + 0.6 * near), c.send * (own ? 1 : 1.3), o.gap ?? 0.04);
    if (!v) return null;
    v.arm = true; v.own = own;
    if (o.alone) { const last = tanks.get(slot); if (last && last.end > t && !last.stolen) last.hush(0.16); tanks.set(slot, v); }       // the roar of the last shot runs into the next
    v.play(c.name, 1, { at: o.at, rate: (o.rate || 1) * (0.985 + rnd() * 0.03), dur: o.dur });
    return v;
  }
  const gradeOf = ev => clamp(num(ev.g, 0) | 0, 0, 3);
  function gild(v, g) { if (!v || !g) return; v.play('grade_weight', 0.35 + 0.2 * g); if (g > 1) v.play('grade_glimmer', g > 2 ? 1 : 0.55); }
  function hose(ev, pan, foe) {                          // one loop for as long as events keep coming, not a puff for each
    const t = now(), id = foe ? 'f' + ev.id : 'p' + slotOf(ev), own = !foe && (slotOf(ev) < 0 || slotOf(ev) === me), HOLD = 0.26;
    let h = hoses.get(id);
    if (!h || h.v.stolen || h.v.end < t) {
      if (foe && hoses.size > 5) return;
      const c = ARMS.ashhose.loop, v = voice('hose' + id, own ? 5.5 : 4, pan, c.vol * (own ? 1 : foe ? 1.15 : PARTNER), c.send, 0.02);
      if (!v) return;
      if (!foe) arm(ev, pan, ARMS.ashhose.fire, { gap: 0.3 }); else v.noise('bandpass', 1900, 1300, 1.2, 0.05, 0.4);
      const s = v.add(ctx.createBufferSource()), g = v.add(gainNode(0));
      s.buffer = foley('ashhose_loop', fresh('ashhose_loop', 2)); s.loop = true; s.playbackRate.value = foe ? 0.74 : own ? 1 : 0.92; s.connect(g); g.connect(v.out);
      g.gain.setValueAtTime(0, t); s.start(t, rnd() * 1.5); v.srcs.push(s);
      hoses.set(id, h = { v, s, g, foe, ev, pan });
    }
    h.t = t; h.v.end = t + HOLD + 0.45;
    h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(1, t, 0.03); h.g.gain.setTargetAtTime(0, t + HOLD, 0.07);
    h.s.stop(t + HOLD + 0.42);
  }
  function hoseSweep(t) { for (const [id, h] of hoses) if (t - h.t > 0.26) { hoses.delete(id); if (!h.foe) arm(h.ev, h.pan, ARMS.ashhose.load); } }
  function gunShot(ev, pan) {
    const w = Number.isInteger(ev.w) && gunArms(ev.w) ? ev.w : 0, A = gunArms(w), slot = slotOf(ev), own = slot < 0 || slot === me;
    if (A === ARMS.ashhose) return hose(ev, pan);
    if (A === ARMS.mortar && again('mortar' + Math.round(num(ev.x, 0)) + ',' + Math.round(num(ev.y, 0)), 0.12)) return;
    const v = arm(ev, pan, A.fire, { alone: true }); if (v && own) duck(0.22, 0.12);
    gild(v, gradeOf(ev));
    if (v && own && A.load && voices.size < 9) arm(ev, pan, A.load, { at: A.load.at, gap: A.load.gap, prio: 3 });
  }
  /** What a crew shell does on arrival; only when the event says whose gun it was. */
  const landing = (ev, pan, part) => { const A = isCrew(ev) && gunArms(ev.w); return A && A[part] ? arm(ev, pan, A[part], { prio: 3 }) : null; };

  // ---------------- steel (steel.js): what was hit, and how much of it is going on
  const HEAVYGUN = new Set([...'kvyzuw']), crowds = {}; let spent = { t: -9, x: 0, y: 0 };
  const armourOf = k => (BOSS.includes(k) ? 'hit.boss' : HEAVY.includes(k) ? 'hit.heavy' : 'hit.light');
  /** How many of a kind there were in the last `span` seconds, this one not counted. */
  const crowd = (key, span) => { const t = now(), q = (crowds[key] ||= []); while (q.length && t - q[0] > span) q.shift(); if (q.length < 7) q.push(t); else return 7; return q.length - 1; };
  /** A place's walls may be of two kinds; the same stretch of wall always answers alike. */
  const wallAt = ev => { const W = WALLS[biome]; return W[W.length < 2 ? 0 : (Math.floor(num(ev.x, 0) / 3) * 7 + Math.floor(num(ev.y, 0) / 3) * 13 & 0xffff) % W.length]; };

  const SFX = {
    fire(ev, pan) {
      const k = Object.hasOwn(GUNS, ev.k) ? ev.k : 'p';
      if (k === 'p') return gunShot(ev, pan);
      const v = voice('fire' + k, 4, pan, GUNS[k][4], 0.22, 0.05, 2);
      if (!v) return;
      v.play(fx('fire_' + k), 1, { rate: 0.97 + rnd() * 0.06 });
      if (k === 'y') v.sample(kit.bell(190 + rnd() * 12), 0.18, 0.7);
    },
    bounce(ev, pan) {                                    // off a wall: which one depends on where; in a hail of shells each says less, and none sings
      const n = crowd('bounce', 0.4); if (n > 6) return;
      const own = landing(ev, pan, 'bounce'), v = voice('bounce', 2, pan, (own ? 0.7 : 1) * 0.84 ** n, 0.3, 0.03, 2); if (!v) return;
      v.play(wallAt(ev), 1, { rate: (HEAVYGUN.has(ev.k) ? 0.86 : 1) * (0.94 + rnd() * 0.12), dur: n > 2 ? 0.14 : n ? 0.4 : undefined });
    },
    fizzle(ev, pan) {
      const t = now(), x = num(ev.x, 0), y = num(ev.y, 0), met = spent.t === t || t - spent.t < 0.02 ? Math.hypot(x - spent.x, y - spent.y) < 0.6 : false; spent = { t, x, y };
      if (met) { const v = voice('shells', 3, pan, 0.95, 0.3, 0.04, 2); if (v) v.play('shells', 1, { rate: 0.95 + rnd() * 0.1 }); return; }      // two at one spot in one moment have met in the air
      if (landing(ev, pan, 'hit')) return;
      const v = voice('fizzle', 1, pan, 0.95, 0.2, 0.04, 2); if (v) v.play(GROUND[biome], 1, { rate: 0.95 + rnd() * 0.1 });
    },
    mine(ev, pan) { const v = voice('mine', 3, pan, 0.95, 0.2, 0.05); if (v) v.play('mine', 1, { rate: 0.95 + rnd() * 0.1 }); },
    beep(ev, pan) { const v = voice('beep', 4, pan, 1, 0.12, 0.06); if (v) v.play('tick', 1); },
    boom(ev, pan) {
      const size = clamp(num(ev.r, 1.7) / 1.7, 0.5, 1.5), v = voice('boom', 8, pan, 1.05 * Math.sqrt(size), 0.45, 0.06, 2); if (!v) return;
      duck(0.4, 0.3); landing(ev, pan, 'hit');
      v.play('boom', 1, { rate: clamp(Math.pow(size, -0.7), 0.7, 1.4) * (0.96 + rnd() * 0.08) });     // larger is slower and lower
      const own = { rime: ['ice', 0.34, 0.05], tide: ['splash', 0.45, 0.04], dune: ['sand', 0.36, 0.12] }[biome]; if (own) v.play(own[0], own[1], { at: own[2], rate: 0.8 });
    },
    kindle(ev, pan) {                                    // a crate has caught: the low flame and its crackle, for as long as it stands
      const t = now(); for (const [i, at] of kindled) if (t - at > 3) kindled.delete(i); kindled.set(num(ev.i, -1), t);
      const v = voice('kindle', 3, pan, 0.8, 0.4, 0.08, 3); if (v) { v.play('burn', 0.7, { attack: 0.1, rate: 1 + rnd() * 0.12, dur: 1.5 }); v.play('burn', 0.35, { at: 0.12, attack: 0.2, rate: 1.4, dur: 1.2 }); }
    },
    squash(ev, pan) { const v = voice('squash', 4, pan, 0.7, 0.25, 0.08, 2); if (v) { v.tone(78, 40, 0.13, 0.55); v.play('wet', 0.42, { at: 0.02, rate: 0.72, dur: 0.3 }); v.play('debris', 0.16, { at: 0.03, rate: 1.5, dur: 0.16 }); } }, // short, dull, and the engine goes on
    splat(ev, pan) { const v = voice('splat', 3, pan, 0.6, 0.2, 0.06, 2); if (v) { v.tone(96, 52, 0.08, 0.4); v.play('wet', 0.4, { at: 0.005, rate: 0.95 + rnd() * 0.15, dur: 0.18 }); } }, // a wet thud, shorter still
    crate(ev, pan) {
      if (now() - (kindled.get(num(ev.i, -1)) ?? -9) < 3) { kindled.delete(ev.i); const v = voice('ash', 3, pan, 0.8, 0.3, 0.08, 2); if (v) { v.play('sand', 0.6, { rate: 0.8 }); v.play('debris', 0.3, { at: 0.03, rate: 0.7, dur: 0.5 }); } return; } // burnt through: it sags
      const v = voice('crate', 3, pan, 1, 0.25, 0.06, 3); if (v) v.play('crate', 1, { rate: 0.95 + rnd() * 0.1 });
    },
    /** A shell has struck a crate that holds something: boards, and iron moving behind them. */
    rattle(ev, pan) { const v = voice('rattle', 3, pan, 0.8, 0.25, 0.12, 2); if (v) { v.play('hatch', 0.5, { rate: 1.7, dur: 0.12 }); for (let k = 0; k < 3; k++) v.play('ui.move', 0.5 - k * 0.12, { at: 0.05 + k * 0.055 + rnd() * 0.02, rate: 1.25 + rnd() * 0.5 }); } },
    /** Such a crate has given way: under the boards the chain runs off and something heavy lands. */
    unbox(ev, pan) { const v = voice('unbox', 5, pan, 0.8, 0.25, 0.08, 2); if (v) v.play('loot.1', 0.75, { at: 0.07, rate: 0.95 + rnd() * 0.1 }); },
    hit(ev, pan) {                                       // it holds. By whose armour: your own from inside, a comrade's, a boss's casting, a thick hull or a thin one
      const slot = slotOf(ev), crewed = ev.k === 'p' || slot >= 0, own = crewed && (slot < 0 || slot === me), boss = BOSS.includes(ev.k), v = voice('hit' + (crewed ? slot : ''), own ? 7.5 : 6, own ? pan * 0.3 : pan, 1, own ? 0.12 : 0.3, 0.05); if (!v) return;
      if (own) duck(0.45, 0.35);
      v.play(own ? 'armor.own' : crewed ? 'armor.off' : armourOf(ev.k), 1, { rate: 0.95 + rnd() * 0.1 }); if (boss) v.play('debris', 0.16, { at: 0.12, rate: 0.7 });
    },
    clang(ev, pan) {                                     // turned away by a plate; plate 0: that was the last it could take
      const v = voice('clang', 5, pan, 1, 0.35, 0.04); if (v) v.play(ev.plate === 0 ? 'plate.off' : 'plate', 1, { rate: 0.95 + rnd() * 0.1 });
    },
    /** The Brander, by hull: hiss and creak while it winds up, a hard-driven engine in the run, a stutter where it lies stranded. A burst cuts it short. */
    fuse(ev, pan) {
      const T = clamp(num(ev.t, 0.8), 0.3, 2), v = burning(ev, voice('fuse', 8, pan, 1, 0.25, 0.05, 2)); if (!v) return;
      v.noise('bandpass', 1500, 5200, 1.4, T, 0.5, { attack: T * 0.85 }); v.noise('highpass', 5200, 7000, 0.8, T, 0.1, { attack: T * 0.6 });
      v.tone(46, 74, T, 0.42, { attack: T * 0.7, type: 'triangle' }); v.play('gear', 0.4, { at: 0.03, rate: 0.7 }); v.play('drive', 0.4, { i: 1, attack: T * 0.6, dur: T, rate: 0.9 });
    },
    die(ev, pan) {
      const slot = num(ev.slot, -1), k = typeof ev.k === 'string' ? ev.k : 'a';
      if (k === 'm' && slot < 0) { // nobody aboard: staves and hoops, no cry; the boom is the blast's own
        hushFuse(ev.id); const v = voice('die', 6, pan, 0.85, 0.3, 0.04, 6); if (v) { v.play('hit.light', 0.4, { rate: 0.8 }); v.play('debris', 0.5, { at: 0.03, rate: 0.9 }); v.play('gear', 0.35, { at: 0.06, rate: 0.75 }); } return;
      }
      if (slot >= 0) return slot === me ? ownDeath(pan) : allyDeath(pan);
      if (k.length === 1 && BOSS.includes(k)) return bossDeath(k, pan, ev.say);
      const t = now(), mite = k === 'j', heavy = HEAVY.includes(k), light = LIGHT.includes(k);
      while (deaths.length && t - deaths[0] > 0.7) deaths.shift();
      const crowd = deaths.length; const lone = () => gore && ev.say ? speak(k, pan, 0.4, false, ev.say) : undefined;   // its line is heard everywhere or nowhere
      if (crowd > 7) return lone();        // a wall of noise already
      const v = voice('die', 7, pan, (mite ? 0.75 : heavy ? 1.12 : 1) * Math.pow(0.86, crowd), 0.4, 0.04, 6);
      if (!v) return lone();
      deaths.push(t);
      const p = (heavy ? 0.82 : light ? 1.12 : 1) * (0.95 + rnd() * 0.1);
      if (mite) {                                                  // nobody in there
        v.play('hit.light', 0.4, { rate: 1.1 }); v.play('gear', 0.75, { at: 0.03, rate: p * 0.82 });
        v.play('cry_mite', 0.3, { at: 0.07, rate: 0.9 + rnd() * 0.25 }); v.tone(210, 58, 0.22, 0.6, { at: 0.05 }); v.noise('lowpass', 1700, 200, 0.8, 0.25, 0.5, { at: 0.05 });
        return;
      }
      duck(heavy ? 0.4 : 0.3, 0.45);
      let mood;
      // [beat, blast take, blast, tear, debris, cry after the beat, hatch after the beat, fire, blast pitch]
      const r = DEATHS[fresh('recipe', DEATHS.length)], at = r[0] + (rnd() - 0.5) * 0.012, full = crowd < 3;
      v.play(armourOf(k), heavy ? 0.7 : 0.95, { rate: 0.96 + (p - 1) * 0.4 });
      v.play('cook', 0.95 * r[2], { at, i: r[1], rate: p * r[8] });
      const [air, close] = [rnd(), rnd()];                         // drawn either way, so gore on and off stay in step
      const take = ev.say === undefined ? fresh('cry', TAKES) : (parseInt(String(ev.id).slice(1)) || 0) % TAKES, wet = fresh('wet', VARIANTS.wet), top = at + BIGGEST[r[1]] / (p * r[8]);           // when the loudest blast lands
      while (cries.length && t - cries[0] > 0.9) cries.shift();
      if (gore && k === 'h') v.play('cry_shade', 0.6, { at: at + 0.16, i: take, rate: 0.94 + close * 0.12 });
      else if (gore) {
        const when = top + 0.28 + 0.07 * air, spoken = mood = speak(k, pan, when, false, ev.say);        // a real line, or else the army's wordless cry
        let g = null; if (!spoken && cries.length < 2) { cries.push(t); g = v.play('cry_' + biome, 0.62 + air * 0.12, { at: at + r[5], i: (heavy ? 6 : light ? 0 : 3) + take, rate: 0.96 + close * 0.08 }); }
        lastWords = spoken || ev.say !== undefined ? null : { t, k, pan, when, g };
        if (full) v.play('wet', 0.3, { at: at + 0.03, i: wet });
      }
      v.play('debris', 0.42 * r[4], { at: at + 0.14, rate: p });
      if (!full) return mood;
      v.play('tear', 0.5 * r[3], { at: at + 0.05, rate: p });
      v.play('clang', 0.42, { at: at + r[6], rate: p });
      v.play('burn', 0.5 * r[7], { at: at + 0.12, attack: 0.15 });
      if (heavy) v.tone(70, 24, 0.9, 0.5, { at, fall: 0.5 });
      const own = { rime: ['ice', 0.34, 0.1], tide: ['splash', 0.42, 0.3], dune: ['sand', 0.3, 0.3], pyre: ['burn', 0.35, 0.02] }[biome];
      if (own) v.play(own[0], own[1], { at: at + own[2], rate: 0.85 });
      return mood;
    },
    // what is heard of a hull after it is dead: a lid thrown back, fists against one that will not open, the shells going at last
    lid(ev, pan) { const v = voice('lid', 3, pan, 0.6, 0.25, 0.08, 2); if (v) v.play('clang', 0.4, { rate: 0.85 + rnd() * 0.2 }); },
    thump(ev, pan) { const v = voice('thump', 3, pan, 0.8, 0.2, 0.06, 2); if (v) { v.play('clang', 0.3, { rate: 0.5 + rnd() * 0.06, dur: 0.22 }); v.tone(92, 48, 0.12, 0.4); } },
    cook(ev, pan) { const v = voice('cook', 7, pan, 1, 0.4, 0.06, 2); if (v) { v.play('cook', 0.95, { i: 0, rate: 0.85 }); v.play('debris', 0.4, { at: 0.14 }); } },
    toll(ev, pan) {
      const v = voice('toll', 9, pan * 0.5, 0.9, 0.6, 0.2);
      if (!v) return;
      duck(0.35, 0.6);
      const f = ev.k === 'z' ? 104 : 131;
      v.sample(kit.bell(f), 0.85, 3.2);
      v.sample(kit.bell(f * 1.007), 0.3, 2.6, 0.01);
      v.tone(f / 2, f / 2.1, 1.2, 0.4, { attack: 0.01 });
      v.noise('bandpass', 1200, 700, 1.5, 0.06, 0.3);
      if (ev.k === 'v') v.metal(65.4, [1, 1.5, 2, 3, 4], 2, 0.3);          // a breech chord
      if (ev.k === 'z') v.noise('lowpass', 500, 180, 0.7, 1.4, 0.6, { brown: true, attack: 0.25 });
    },
    phase(ev, pan) {
      const v = voice('phase', 9, pan * 0.5, 0.9, 0.6, 0.3);
      if (!v) return;
      duck(0.5, 1.0);
      v.breath([196, 208, 294, 311], 1.5, 1.3, 0.75);
      v.noise('bandpass', 220, 1300, 1.2, 1.1, 0.4, { attack: 0.8 });
      v.tone(120, 30, 1.0, 0.75, { at: 1.05, fall: 0.4 });
      v.noise('lowpass', 1800, 120, 0.8, 0.8, 0.5, { at: 1.05 });
      v.play('hit.boss', 0.5, { at: 1.05 });
    },
    mark(ev, pan) {                                      // a shell on its way down: lasts exactly until it lands
      const T = clamp(num(ev.t, 1.2), 0.3, 4), v = voice('mark', 6, pan, 0.8, 0.3, 0.05, 2);
      if (!v) return;
      const j = 0.92 + rnd() * 0.16, a = T * 0.9;
      v.play('shot_rime', 0.18, { rate: 0.9 });
      v.tone(1320 * j, 430 * j, T, 0.17, { attack: a, fall: T }); v.tone(1331 * j, 441 * j, T, 0.09, { attack: a, fall: T });
      v.noise('bandpass', 1500 * j, 620, 5, T, 0.55, { attack: a });
      v.tone(120, 62, T, 0.2, { attack: a, fall: T, type: 'triangle' });
    },
    flame(ev, pan) {
      hose(ev, pan, !isCrew(ev));
    },
    skill(ev, pan) {
      const c = num(ev.k, num(ev.cls, -1)), key = SKILLS[c];
      if (key && !again(key + slotOf(ev), 0.4)) arm(ev, pan, ARMS[key].fire, { prio: 7, gap: 0.1 });
    },
    pas(ev, pan) {
      const A = passiveArms(ev.k); if (!A) return;
      if (ev.ready) return void (slotOf(ev) === me && arm(ev, pan, A.ready, { prio: 3 }));
      gild(arm(ev, pan, A.work, { prio: 4, gap: 0.12 }), gradeOf(ev));
    },
    pair(ev, pan) { if (arm(ev, pan, ARMS.pair.fire, { prio: 9, gap: 0.5 })) duck(0.35, 1.2); },
    pull(ev, pan) { arm(ev, pan, ARMS.gaff.hit); arm(ev, pan, ARMS.gaff.travel, { at: 0.03, gap: 0.2, dur: clamp(Math.hypot(num(ev.x2, 0) - num(ev.x, 0), num(ev.y2, 0) - num(ev.y, 0)) / 7, 0.35, 1) }); },
    lob(ev, pan) {                                       // the whistle ends where the bomb does
      if (ev.k !== 'p') return;
      const T = clamp(num(ev.t, 1), 0.2, 4), c = ARMS.mortar.travel, rate = clamp(1.2 / T, 0.75, 1.5);
      gunShot({ ...ev, w: GUN_LIST.findIndex(g => g.key === 'mortar') }, pan);
      arm(ev, pan, c, { at: Math.max(0.02, T - 1.2 / rate), rate, gap: 0.05 });
    },
    pick(ev, pan) {
      const own = slotOf(ev) < 0 || slotOf(ev) === me, kind = { g: 'w', gun: 'w', weapon: 'w', passive: 'p', item: 'r' }[ev.kind] || ev.kind || 'r', q = { w: GUN_LIST, p: PASSIVES, r: ITEMS }[kind]?.[ev.i];
      if (ev.paid || num(ev.price, 0) > 0) SFX.buy(ev, pan);
      if (kind === 'scrap') {                              // the commonest sound down there, and small
        const v = voice('scrap', 2, pan * 0.7, own ? 0.8 : 0.5, 0.12, 0.04, 2); if (v) v.play('below_pick.scrap', 1, { rate: 0.94 + rnd() * 0.12 }); return;
      }
      if (['armor', 'spare', 'key', 'life'].includes(kind)) {
        const v = voice('pick' + kind, kind === 'life' ? 8 : 5, kind === 'life' ? 0 : pan * 0.7, own ? 0.95 : 0.55, kind === 'life' ? 0.4 : 0.2, 0.08); if (!v) return;
        v.play('below_pick.' + kind, 1); if (kind === 'life') duck(0.3, 1.1); return;
      }
      if (!q) return;
      const g = clamp(num(ev.g, q.rarity) | 0, 0, 3), v = voice('pick' + slotOf(ev), own ? 8 : 4, 0, own ? 0.62 : 0.3, 0.2, 0.1);
      if (!v) return;
      v.play('below_pick.' + kind, 0.9);
      UI[['common', 'rare', 'epic', 'legendary'][own ? g : Math.min(g, 1)]](v);
    },
    buy(ev, pan = 0) { const v = voice('buy', 6, pan * 0.5, 0.95, 0.2, 0.15); if (v) v.play('below_buy', 1); },
    /** i: 0 the bar comes up after a fight, 1 unlocked, 2 a cracked wall falls, 3 locked and no key. All doors of a room open as one. */
    door(ev, pan) {
      const i = num(ev.i, 0), name = ['open', 'unlock', 'wall', 'shut'][i]; if (!name) return;
      const v = voice('door' + i, i ? 7 : 5, i ? pan : pan * 0.3, [0.9, 1, 1.05, 0.85][i], 0.4, 0.2); if (!v) return;
      const p = { trench: 1, rime: 1.08, tide: 0.94, dune: 1.04, pyre: 0.86 }[biome];
      v.play('below_door.' + name, 1, { rate: p }); if (i === 1) v.play('below_door.open', 0.7, { at: 0.62, rate: p });
      const own = { rime: 'ice', tide: 'splash', dune: 'sand' }[biome]; if (own && !(i & 1)) v.play(own, 0.16 + i * 0.09, { at: 0.12, rate: 0.8, dur: 0.9 });
      if (i === 2) SFX.secret(ev, pan, 0.55);
    },
    /** Something was hidden here: stone grates aside, a chain runs out, and one low stroke in the key of the place. */
    secret(ev, pan = 0, at = 0.02) {
      const v = voice('secret', 9, pan * 0.3, 1, 0.5, 1); if (!v) return;
      duck(0.45, at + 1.3); v.play('found', 1, { at }); v.sample(kit.bell(mtof(TONIC[biome] - 12)), 0.4, 2.2, at + 1.2);
    },
    canary(ev, pan) { const own = slotOf(ev) < 0 || slotOf(ev) === me, v = voice('canary', 6, pan, own ? 1 : 0.6, 0.25, 1); if (v) { v.play('below_canary', 1); if (own) duck(0.25, 1.6); } },
    shaft(ev, pan) { const v = voice('shaft', 9, pan * 0.5, 1, 0.5, 0.5); if (v) { duck(0.3, 1.8); v.play('below_shaft', 1); } },
    lift(ev, pan) { const v = voice('lift', 9, pan * 0.5, 1, 0.4, 0.4); if (v) { duck(0.25, 0.8); v.play('below_lift.ride', 1); } },
    liftfree(ev, pan) { const v = voice('liftfree', 6, pan * 0.7, 0.85, 0.35, 0.4); if (v) v.play('below_lift.free', 1); },
    descend() { const v = voice('descend', 10, 0, 1, 0.5, 0.8); if (v) { duck(0.4, 2.2); v.play('below_descend', 1); } },
    charge(ev, pan) {
      if (isCrew(ev)) return SFX.skill({ ...ev, k: SKILLS.indexOf('ram') }, pan);
      if (ev.k === 'm') {
        const v = burning(ev, voice('run', 8, pan, 1, 0.3, 0.05, 2)), T = RAM.run; if (!v) return;
        v.play('drive', 0.85, { i: 1, attack: 0.12, dur: T, rate: 1.9 }); v.tone(62, 104, T, 0.36, { type: 'triangle', attack: T * 0.4, fall: 0.5 });
        v.noise('bandpass', 4200, 5600, 1.2, T, 0.26, { attack: T * 0.5 }); v.play('tear', 0.3, { rate: 0.8 }); return;
      }
      const v = voice('charge', 8, pan, 0.95, 0.4, 0.3);
      if (!v) return;
      duck(0.25, 0.7);
      v.tone(38, 88, 1.1, 0.6, { attack: 0.7 }); v.noise('lowpass', 160, 620, 0.8, 1.15, 1, { brown: true, attack: 0.75 }); v.play('drive', 0.7, { i: 1, attack: 0.4, dur: 1.2, rate: 1.7 });
      v.play(biome === 'rime' ? 'ice' : 'tear', 0.5, { at: 0.15, rate: 0.7 }); v.tone(118, 176, 1, 0.2, { type: 'triangle', attack: 0.6 });
    },
    burrow(ev, pan) {
      if (isCrew(ev)) return SFX.skill({ ...ev, k: SKILLS.indexOf('burrow') }, pan);
      const v = voice('burrow', 8, pan, 1, 0.35, 0.3);
      if (!v) return;
      v.play('sand', 0.9, { rate: 0.62 }); v.play('tear', 0.5, { rate: 0.5, dur: 1.2 }); v.tone(92, 30, 1.1, 0.6, { attack: 0.08 }); v.noise('lowpass', 520, 90, 0.8, 1.2, 0.9, { brown: true, attack: 0.1 });
    },
    surface(ev, pan) {
      if (isCrew(ev)) return void arm(ev, pan, ARMS.burrow.hit, { prio: 7 });
      const v = voice('surface', 8, pan, 1, 0.45, 0.3);
      if (!v) return;
      duck(0.35, 0.4);
      v.play('cook', 0.8, { rate: 0.75, i: 0 }); v.play(biome === 'tide' ? 'splash' : 'sand', 0.8, { at: 0.04, rate: 0.75 }); v.play('debris', 0.5, { at: 0.2, rate: 0.7 }); v.play('clang', 0.4, { at: 0.12, rate: 0.6 });
    },
    crack(ev, pan) {
      if (isCrew(ev)) return void arm(ev, pan, ARMS.ram.hit, { prio: 7, gap: 0.1 });
      if (ev.k === 'm') {
        const v = burning(ev, voice('aground', 7, pan, 1, 0.3, 0.05, 2)), T = RAM.strand; if (!v) return;
        v.play('clang', 0.55, { rate: 0.7 }); v.play('debris', 0.45, { at: 0.03, rate: 0.8 });
        for (let i = 0, t = 0.12; t < T - 0.03 && i < 9; t += 0.2 - i++ * 0.017) v.noise('bandpass', 3000 + i * 260, 4600 + i * 260, 2, 0.07, 0.5, { at: t }); return;
      }
      const v = voice('crack', 5, pan, 1, 0.45, 0.06, 2);
      if (v) v.play(biome === 'rime' || biome === 'trench' ? 'ice' : 'debris', 0.95, { rate: 0.85 + rnd() * 0.2 });
    },
    splash(ev, pan) {
      const v = voice('splash', 2, pan, 0.8, 0.25, 0.08, 2);
      if (v) v.play('splash', 0.8, { rate: 0.9 + rnd() * 0.25 });
    },
    hatch(ev, pan) { const v = voice('hatch', 4, pan, 1, 0.3, 0.08, 2); if (v) v.play('hatch', 1, { rate: 0.95 + rnd() * 0.1 }); },
    win() {
      const mood = lastWords && now() - lastWords.t < 0.12 && speak(lastWords.k, lastWords.pan, lastWords.when, true); if (mood && lastWords.g) lastWords.g.value = 0;     // the last foe never goes without words
      if (walking()) {                                     // a room, not a war: two soft bells in the place's own key, and the music goes on
        const v = voice('win', 8, 0, 0.6, 0.6, 1), k = TONIC[biome];
        if (v) { v.sample(kit.bell(mtof(k)), 0.3, 2.2, 0.1); v.sample(kit.bell(mtof(k + 7)), 0.2, 1.9, 0.34); }
        return mood;
      }
      const v = voice('win', 10, 0, 0.85, 0.6, 1);
      if (!v) return mood;
      duck(0.6, 1.8);
      v.play('ui.start', 0.9); [[50, 0.55, 0.1], [57, 0.4, 0.62], [50, 0.45, 1.14]].forEach(([m, g, t]) => v.sample(kit.bell(mtof(m)), g, 2.4, t));      // the gate falls, and the bell tolls for the others
      v.breath([146.8, 220, 293.7], 1.001, 1.9, 0.5, 0.45);
      v.tone(73.4, 73.4, 1.6, 0.4, { at: 0.5, attack: 0.05 });
      return mood;
    },
    lose() {
      const v = voice('lose', 10, 0, 0.95, 0.65, 1);
      if (!v) return;
      duck(0.7, 2.2);
      v.sample(kit.bell(146.8), 0.6, 2.8);
      v.sample(kit.bell(110), 0.45, 2.4, 0.75);
      v.breath([293.7, 349.2, 440], 0.5, 2.4, 0.8, 0.15);
      v.tone(73.4, 36.7, 2.2, 0.5, { attack: 0.03 });
    },
  };

  // The keys of the five scores, for cues that have to sit inside them; and whether we are in the Long Below.
  const TONIC = { trench: 64, rime: 59, tide: 60, dune: 55, pyre: 57 };
  const walking = () => !!current && WALK.test(current.mode);

  const UI = {
    move(v) { v.play('ui.move', 1); }, ok(v) { v.play('ui.ok', 1); }, back(v) { v.play('ui.back', 1); }, join(v) { v.play('ui.join', 1); }, start(v) { v.play('ui.start', 1); },
    common(v) { v.play('loot.0', 1); }, rare(v) { v.play('loot.1', 1); }, epic(v) { v.play('loot.2', 1); }, legendary(v) { v.play('loot.3', 1); v.sample(kit.bell(73.4), 0.3, 2, 0.41); },
    buy(v) { v.play('below_buy', 1.4); }, descend() { SFX.descend({}); }, secret() { SFX.secret({}); },
    countdown(v) { v.play('ui.countdown', 1); },
  };

  warm(MENU);

  // ---------------- treads and engine
  let eng = null;
  const E = { target: 0, seen: -9 };
  // By class: [idle rate, gain in rate at full speed, tone filter Hz, its travel, track take, track rate, track level, level]
  const HULLS = [[0.85, 0.85, 620, 900, 0, 1, 0.5, 1], [0.8, 0.7, 380, 520, 1, 0.85, 0.75, 1.15], [0.8, 1.1, 800, 1300, 0, 1.45, 0.35, 0.85], [0.8, 0.8, 560, 800, 1, 1.15, 0.65, 0.95]];
  function buildTreads() {
    const H = HULLS[cls], out = gainNode(0), lp = filter('lowpass', H[2], 0.8), motor = ctx.createBufferSource(), drone = ctx.createOscillator(), dg = gainNode(0.2);
    const track = ctx.createBufferSource(), tg = gainNode(0);
    motor.buffer = foley('drive', cls); motor.loop = true; motor.playbackRate.value = H[0];
    drone.setPeriodicWave(WAVES.cello); drone.frequency.value = 41 * H[0];
    track.buffer = foley('tracks', H[4]); track.loop = true; track.playbackRate.value = 0.5 * H[5];
    motor.connect(lp); drone.connect(dg); dg.connect(lp); lp.connect(out); track.connect(tg); tg.connect(out); out.connect(sfxBus);
    const srcs = [motor, drone, track], nodes = [...srcs, out, lp, dg, tg];
    for (const n of srcs) n.start();
    nodeCount += nodes.length;
    return { out, lp, motor, drone, track, tg, srcs, nodes, cls };
  }
  function engine(speed) {
    const t = now();
    if (speed == null || speed < 0 || Number.isNaN(+speed)) { E.seen = -9; return; }
    const s = clamp(+speed, 0, 1);
    if (eng && eng.cls !== cls) { E.seen = -9; return; }      // another hull: let this one die away first
    if (!eng) eng = buildTreads();
    const fresh = t - E.seen > 0.6;
    E.seen = t;
    if (!fresh && Math.abs(s - E.target) < 0.02) return;   // called every frame: skip no-op automation
    E.target = s; eng.off = 0;
    const H = HULLS[cls], go = (p, v, tau = 0.09) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
    go(eng.out.gain, (0.12 + 0.12 * s) * H[7]);
    go(eng.motor.playbackRate, H[0] + H[1] * s, 0.16); go(eng.drone.frequency, 41 * (H[0] + H[1] * s), 0.16);
    go(eng.lp.frequency, H[2] + H[3] * s); go(eng.tg.gain, H[6] * Math.sqrt(s)); go(eng.track.playbackRate, H[5] * (0.5 + 0.6 * s), 0.12);
  }
  function engineSweep(t) {
    if (!eng || t - E.seen < 0.6) return;
    if (!eng.off) { eng.off = t; eng.out.gain.cancelScheduledValues(t); eng.out.gain.setTargetAtTime(0, t, 0.12); }
    if (t - eng.off > 1) {
      for (const s of eng.srcs) s.stop();
      for (const n of eng.nodes) n.disconnect();
      nodeCount -= eng.nodes.length; eng = null;
    }
  }

  // ---------------- the place itself, under the score: two unequal readings of one loop
  let bed = null;
  const BEDS = { trench: 0.055, rime: 0.06, tide: 0.06, dune: 0.05, pyre: 0.05 };
  function bedSweep(t) {
    const field = bedOn && current && !/^(title|win|lose)$/.test(current.mode);
    if (bed && bed.off) { if (t > bed.off) { for (const s of bed.srcs) s.stop(); for (const n of bed.nodes) n.disconnect(); nodeCount -= bed.nodes.length; bed = null; } }
    else if (bed && (!field || bed.key !== biome)) { bed.off = t + 2; bed.out.gain.cancelScheduledValues(t); bed.out.gain.setTargetAtTime(0, t, 0.35); }
    if (bed || !field) return;
    const out = gainNode(0), srcs = [[-0.6, 1], [0.6, 0.93]].map(([p, rate], i) => { const s = ctx.createBufferSource(); s.buffer = foley('air_' + biome); s.loop = true; s.playbackRate.value = rate; s.pan = panner(p); s.connect(s.pan); s.pan.connect(out); s.start(t, i * 4.3); return s; });
    out.gain.setValueAtTime(0, t); out.gain.setTargetAtTime(BEDS[biome], t, 1); out.connect(sfxBus);
    bed = { key: biome, out, srcs, nodes: [out, ...srcs, ...srcs.map(s => s.pan)] }; nodeCount += bed.nodes.length;
  }
  function setBiome(key) {
    if (!Object.hasOwn(ARMY, key)) return;
    biome = key; bedOn = true; if (crew?.load) crew.load(key);
    const end = { trench: 'v', rime: 'w', tide: 'y', dune: 'u', pyre: 'z' }[key];
    warm(['shot_' + key, 'air_' + key, 'end_' + end, 'cook', 'cry_' + key, 'cry', 'cry_mite', 'cry_shade', 'debris', 'tear', 'clang', 'burn', 'wet', 'gear', 'ice', 'splash', 'sand', ...Object.keys(ARMS).flatMap(soundsOf), 'grade_weight', 'grade_glimmer',
      ...steelOf(key), ...[...'abcdefghikl', end].map(id => fx('fire_' + id))]);
  }

  // ---------------- music
  const decks = [];
  const layerOn = (at, I, to = 0) => (at <= 0 ? 1 : clamp((I - at) / 0.12 + 0.5, 0, 1)) * (to ? clamp((to - I) / 0.12 + 0.5, 0, 1) : 1);
  const LIVE = {        // sustained voices: [attack, release, level, slide into the note in cents]
    strings: [0.8, 0.7, 0.078, 0], choir: [0.26, 0.6, 0.12, -25], horn: [0.05, 0.22, 0.105, -40], viol: [0.09, 0.2, 0.1, -25], bass: [0.02, 0.18, 0.24, 0],
    mute: [0.03, 0.12, 0.1, -30], bugle: [0.04, 0.3, 0.1, -35], reed: [0.09, 0.16, 0.07, 0], organ: [0.05, 0.3, 0.07, 0], flute: [0.07, 0.24, 0.16, -110], ney: [0.06, 0.2, 0.17, -85],
  };
  const TONES = { chug: 0.5, stab: 0.42, tuba: 0.6, acid: 0.5, reese: 0.5, syn: 0.34 };                                       // rendered notes: level
  const AIRY = new Set(['viol', 'flute', 'ney']), FREE = new Set(['oud', 'ney', 'viol']);      // they swell and tremble; they have no frets and may bend a degree of the scale (song.bend)
  const BRASS = new Set(['horn', 'mute', 'bugle']), CHORDS = new Set(['strings', 'reed', 'organ', 'choir']);
  const DRUMS = { B: [0.72, 0], L: [0.75, -0.3], M: [0.75, 0.35], N: [2, 0.08], K: [1.8, -0.35], J: [0.85, 0.1], H: [2.6, 0.4], O: [2, 0.3],
    D: [0.9, -0.1], T: [1, 0.35], S: [2.2, -0.4],
    A: [0.75, 0], W: [2, 0.12], G: [1.5, 0.38], Y: [0.8, -0.05], P: [0.9, -0.45],
    E: [0.85, 0.05], F: [1.15, 0.32], V: [0.85, -0.22], Q: [2.2, 0.4],
    a: [0.95, 0], b: [0.95, 0], c: [1.25, 0.05], h: [3, 0.25], i: [3.4, -0.25], s: [1.1, -0.1] };                                      // level, side
  const PUMPED = new Set(['strings', 'bass', 'choir', 'chug', 'organ', 'reed', 'bow', 'acid', 'reese', 'syn', 'tuba', 'stab']);             // give way to the great drum
  const TOPS = { strings: [1000, 2400], chug: [1700, 5200], organ: [1300, 4200], stab: [1800, 4500], bow: [1200, 2600], acid: [260, 3000], reese: [220, 1500], syn: [500, 3800] };   // cutoff, calm to furious
  const SWEPT = new Set(['acid', 'reese', 'syn']);                    // these open and close with the drums (Deck.sweep)

  const held = (inst, midi) => kit.section(inst, midi);

  class Deck {
    constructor(mode, intensity, fadeIn, follows = false) {
      this.mode = mode; this.song = SONGS[mode]; this.bars = getSong(mode);
      this.rnd = mulberry(seed * 31 + mode.length * 977 + mode.charCodeAt(mode.length - 1));
      this.base = this.stepLen = 60 / this.song.bpm / 4;
      this.tones = new Set(`${this.song.scale} ${this.song.extra}`.trim().split(/\s+/).map(pc));
      this.bend = this.song.bend && Object.fromEntries(Object.entries(this.song.bend).map(([n, c]) => [pc(n), c / 100]));
      this.pos = 0; this.next = now() + 0.08; this.notes = []; this.I = intensity; this.fixed = []; this.kill = 0; this.bright = [];
      const S = this.song, fix = this.fix = n => { this.fixed.push(n); nodeCount++; return n; };
      const t = now();
      this.out = fix(gainNode(0)); this.send = fix(gainNode(0));
      this.fadeIn = fadeIn; this.ready = false; this.until = null; if (!follows) this.open();
      this.lev = [tape, musicSendDuck].map((to, i) => { const g = fix(gainNode(this.level(intensity))); [this.out, this.send][i].connect(g); g.connect(to); return g; });
      this.pump = fix(gainNode(1)); this.pump.connect(this.out);
      if (S.sift) { this.wide = this.openness(); this.sieve = [0.55, 1.1].map(q => fix(filter('lowpass', this.sifted(), q))); for (const f of this.sieve) f.frequency.automationRate = 'k-rate'; this.sieve[0].connect(this.sieve[1]); this.sieve[1].connect(this.out); }
      this.vibs = [[4.6, 7], [5.4, 6], [0.13, 120]].map(([hz, depth]) => {     // two shared vibratos, and a slow drift of the choir's vowel
        const o = fix(ctx.createOscillator()), g = fix(gainNode(depth)); o.frequency.value = hz; o.connect(g); o.start(); g.src = o; return g;
      });
      if (S.disc) this.press(S.disc);
      if (S.echo) {
        const [steps, back, who] = S.echo, d = fix(ctx.createDelay(2)), fb = fix(gainNode(back)), lp = fix(filter('lowpass', 1700)), side = fix(panner(0.45));
        d.delayTime.value = steps * this.base; d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(side); side.connect(this.out); lp.connect(this.send);
        this.echo = d; this.echoed = who.split(' ');
      }
      this.layers = {};
      const quiet = (S.hush || '').split(' '), still = (S.still || '').split(' ');
      for (const [name, [inst, at, gain, send, oct = 0, o = {}]] of Object.entries(S.layers)) {
        const on = layerOn(at, intensity, o.to), g = fix(gainNode(gain * on)), s = fix(gainNode(send));
        const into = inst === 'choir' ? this.voices(send) : null;
        if (into) g.connect(into); else { g.connect(PUMPED.has(inst) ? this.pump : inst === 'drums' && !o.raw && this.sieve ? this.sieve[0] : this.out); g.connect(s); s.connect(this.send); }
        if (this.echo && this.echoed.includes(name)) { const e = fix(gainNode(0.4)); g.connect(e); e.connect(this.echo); }
        const src = o.src || name;
        this.layers[name] = { name, inst, at, gain, g, oct, o, on, offAt: 0, input: null, hush: quiet.includes(name), still: still.includes(name),
          kit: S.kit && S.kit[src] && Object.entries(S.kit[src]).map(([id, list]) => [id, list.map(stepBars)]), pat: S.pat && S.pat[src] && S.pat[src].map(stepBars),
          line: !(S.pat && S.pat[src]) && inst !== 'drums' && (src === 'mel' || src === 'bell') ? src : null };
      }
      this.fill = S.kit && S.kit.fill && Object.entries(S.kit.fill).map(([id, list]) => [id, list.map(stepBars)]);
      const u = fix(gainNode(0.75)), us = fix(gainNode(0.3)); u.connect(this.out); u.connect(us); us.connect(this.send);
      this.util = { name: 'util', inst: 'drums', g: u, input: null };
      // Everything this score will ask the kit for, the layers that sound first at the front. The first beat waits until those are baked.
      const seen = new Set(), first = [], later = [];
      const want = (on, key, fn) => { if (!seen.has(key)) { seen.add(key); (on ? first : later).push(fn); } };
      const note = (L, m) => { const i = L.inst, on = L.on > 0;
        if (TONES[i]) want(on, i + Math.round(m / 2), () => kit.tone(i, m)); else if (i === 'dry' || i === 'pluck' || i === 'oud') want(on, i + Math.round(m / 3), () => kit[i](m)); else if (i === 'koto' || i === 'trem') want(on, i + Math.round(m / 3), () => kit.string(i, m));
        else if (i === 'bell') want(on, i, () => kit.bell(262)); else if (i === 'glass' || i === 'bow') want(on, i, () => kit[i]);
        else if (SECTIONS[i]) want(on, i + Math.round(m / 3), () => held(i, m)); };
      for (const L of Object.values(this.layers).sort((a, b) => (b.on > 0) - (a.on > 0))) {
        for (const [id] of L.kit || []) want(L.on > 0, id, () => kit.drum(id));
        if (L.kit) continue;
        const up = 12 * L.oct;
        if (L.line) for (const b of this.bars) for (const e of b[L.line]) { const low = L.inst === 'horn' && !L.oct && e.m > 79 || L.inst === 'stab' && e.m > 72 ? 12 : 0, m = e.m - low + up; note(L, m > 86 ? m - 12 : m); if (L.o.duo) note(L, e.duo - low + up); }
        else for (const b of this.bars) for (const { ch } of b.chords) {
          if (!L.pat) { for (const m of L.inst === 'choir' ? (L.oct < 0 ? [ch.bass + 24, ch.up[0] + 12] : L.oct ? ch.up : [...ch.up, ...ch.up.map(m => m + 12)]) : [ch.bass - up, ...ch.up.map(m => m - up)]) note(L, m + up); continue; }
          for (const c of new Set(L.pat.flat().join(''))) if (c !== '.') {
            const d = c >= 'A' ? c.charCodeAt(0) - 64 : +c, m = L.o.v ? (d === 0 ? ch.bass + 12 : d < 4 ? ch.up[d - 1] : ch.up[d - 4] + 12) : ch.deg[d];
            if (L.o.ch) for (const u of ch.up) note(L, u + up);
            else for (const add of L.o.pw ? [0, (ch.deg[5] - ch.bass + 12) % 12, 12] : [0]) note(L, m + up + add);
          }
        }
      }
      for (const [id] of this.fill || []) want(false, id, () => kit.drum(id));
      for (const id of 'CUR' + (S.roll || '')) want(false, id, () => kit.drum(id));
      this.warm = [...first, ...later]; this.wait = later.length; this.latest = t + 1.5;
    }
    /** The song's own trim over intensity, in dB at 0, 0.5 and 1: keeps all scores equally loud for the ear, and the calm from sinking away. */
    level(I) { const [a, b, c] = this.song.level || [0, 0, 0]; return Math.pow(10, (I < 0.5 ? a + (b - a) * I * 2 : b + (c - b) * (I * 2 - 1)) / 20); }
    /** How far the machine is open, 0..1: by intensity, shut in a breakdown and opened bar by bar in the build after it. */
    openness(bar) { const w = clamp((this.I - 0.24) / 0.38, 0, 1); return !bar || !bar.thin ? w : bar.i < 4 ? w * 0.35 : w * (0.35 + 0.65 * (bar.i - 3) / 4); }
    sifted() { const [lo, hi] = this.song.sift; return lo * Math.pow(hi / lo, this.wide); }
    sweep(t, tau) { const go = (p, v) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
      if (this.sieve) for (const f of this.sieve) go(f.frequency, this.sifted()); for (const [p, a, b, swept] of this.bright) if (swept && this.sieve) go(p, a * Math.pow(b / a, this.wide)); else if (tau === 0.6) go(p, a + (b - a) * this.I); }
    open() { const t = now(); for (const g of [this.out, this.send]) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(this.song.gain, t + this.fadeIn); } this.opened = true; }
    /** An old record of this score: narrow, a little uneven in its speed, dust in the groove. disc: [how worn 0..1, clean from this intensity on]. */
    press([worn, until]) {
      const fix = this.fix, lo = fix(filter('highpass', 30, 0.5)), hi = fix(filter('lowpass', 16000, 0.5)), wow = fix(ctx.createDelay(0.05)), dust = fix(gainNode(0));
      const src = fix(ctx.createBufferSource()), turn = fix(ctx.createOscillator()), depth = fix(gainNode(0)), t = now();
      wow.delayTime.value = 0.004; turn.frequency.value = 1.3; turn.connect(depth); depth.connect(wow.delayTime); turn.start(t); depth.src = turn; this.vibs.push(depth);
      src.buffer = kit.groove; src.loop = true; src.connect(dust); src.start(t); dust.src = src; this.vibs.push(dust);
      this.out.disconnect(); this.out.connect(lo); lo.connect(hi); hi.connect(wow); wow.connect(this.lev[0]); dust.connect(this.lev[0]);
      const set = (p, v, now) => { if (now) p.value = v; else { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, 0.8); } };
      this.wear = (I, now) => { const w = worn * clamp((until - I) / 0.15, 0, 1); set(lo.frequency, 30 + 190 * w, now); set(hi.frequency, 16000 * Math.pow(0.19, w), now); set(depth.gain, 0.0005 * w, now); set(dust.gain, 0.05 * w, now); };
      this.wear(this.I, true);
    }
    /** The choir's throat, shared by its layers: formants that drift between 'oh' and 'ah'. */
    voices(send) {
      if (this.throat) return this.throat;
      const fix = this.fix, into = this.throat = fix(gainNode(1)), out = fix(gainNode(1)), s = fix(gainNode(send));
      out.connect(this.pump); out.connect(s); s.connect(this.send);
      for (const [type, f, q, g, drift] of [['lowpass', 380, 0.6, 0.6], ['bandpass', 590, 3, 0.95, 0.8], ['bandpass', 980, 5, 0.6, 1], ['bandpass', 2600, 6, 0.34]]) {
        const b = fix(filter(type, f, q)), v = fix(gainNode(g)); into.connect(b); b.connect(v); v.connect(out);
        if (drift) { const d = fix(gainNode(drift)); b.frequency.automationRate = 'k-rate'; this.vibs[2].connect(d); d.connect(b.frequency); }
      }
      return into;
    }
    /** A layer's inputs, left, centre and right, through the instrument's shared body. */
    input(L, inst) {
      if (L.input) return L.input;
      const fix = this.fix, wide = 0.4, l = fix(panner(-wide)), r = fix(panner(wide)), c = fix(gainNode(1));
      const mid = fix(gainNode(1)); l.connect(mid); r.connect(mid); c.connect(mid);
      const chain = (...fs) => fs.reduce((from, [type, f, q, db]) => { const b = fix(filter(type, f, q)); if (db) b.gain.value = db; from.connect(b); return b; }, mid);
      if (inst === 'viol') chain(['peaking', 280, 1.4, 2], ['peaking', 540, 2, 1.5], ['peaking', 1150, 2, -2], ['lowpass', 3600, 0.8]).connect(L.g);
      else if (inst === 'horn') chain(['peaking', 420, 1, 3], ['lowpass', 4200, 0.6]).connect(L.g);
      else if (inst === 'bugle') chain(['highpass', 420, 0.6], ['lowpass', 2300, 0.6]).connect(L.g);              // a long way off
      else if (inst === 'trem') chain(['lowpass', L.o?.lp || 2700, 0.6]).connect(L.g);
      else if (inst === 'mute') chain(['highpass', 380, 0.6]).connect(L.g);
      else if (TOPS[inst]) {
        const last = inst === 'chug' ? chain(['peaking', 230, 1.6, 4], ['peaking', 480, 2, -2], ['peaking', 1250, 1.4, 3], ['lowpass', 1000, 0.7]) : inst === 'strings' ? chain(['peaking', 340, 0.8, -5], ['lowpass', 1000, 0.7]) : chain(['lowpass', 1000, 0.7]);
        last.connect(L.g); const [a, b] = L.o?.top || TOPS[inst], swept = SWEPT.has(inst); last.frequency.value = swept && this.sieve ? a * Math.pow(b / a, this.wide) : a + (b - a) * this.I;
        last.frequency.automationRate = 'k-rate'; this.bright.push([last.frequency, a, b, swept]);
      } else (L.o?.lp ? chain(['lowpass', L.o.lp, 0.6]) : mid).connect(L.g);
      return (L.input = { l, r, c });
    }
    keep(end, ...nodes) { nodeCount += nodes.length; this.notes.push({ end, nodes }); }

    sustain(L, inst, midi, t, len, vel) {
      const { c } = this.input(L, inst), f = mtof(midi), [att, rel, lev, slide] = LIVE[inst], a = Math.min(att, len * 0.5), end = t + len + rel;
      const loop = () => {
        const { buf, rate } = held(inst, midi), o = ctx.createBufferSource(), v = AIRY.has(inst) ? this.vibs[(this.turn = (this.turn | 0) + 1) & 1] : null;
        o.buffer = buf; o.loop = true; o.playbackRate.value = rate; if (v && len > 0.3) { v.connect(o.detune); o.vib = v; }
        if (slide) { o.detune.setValueAtTime(slide * (0.6 + 0.6 * this.rnd()), t); o.detune.linearRampToValueAtTime(0, t + Math.min(len * 0.4, inst === 'choir' ? 0.2 : 0.09)); }
        o.start(t, this.rnd() * buf.duration); o.stop(end); return o;      // no two entries alike
      };
      const env = (dest, amp) => {
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + a);
        if (inst === 'bass') g.gain.setTargetAtTime(amp * 0.62, t + a, 0.35);
        else if (AIRY.has(inst) && len > 0.5) g.gain.linearRampToValueAtTime(amp * 1.18, t + len * 0.55);       // the bow leans in
        g.gain.setTargetAtTime(0, t + Math.max(a, len), rel / 5); g.connect(dest); return g;
      };
      if (inst === 'bass') { const o = ctx.createOscillator(), g = env(c, lev * vel); o.setPeriodicWave(WAVES.bass); o.frequency.value = f; o.start(t); o.stop(end); o.connect(g); this.keep(end, o, g); return; }
      if (BRASS.has(inst)) {                                    // brass: the filter opens with the breath and settles
        const q = ctx.createBiquadFilter(), g = env(c, lev * vel * 1.5), o = loop(), p = q.frequency;
        q.Q.value = 0.9; p.automationRate = 'k-rate';
        p.setValueAtTime(f * 1.2, t); p.linearRampToValueAtTime(Math.min(4200, f * (4 + 2.5 * vel)), t + 0.07); p.setTargetAtTime(Math.min(2600, f * 3), t + 0.07, 0.16); p.setTargetAtTime(f, t + len, 0.08);
        o.connect(q); q.connect(g); this.keep(end, o, q, g); return;
      }
      const g = env(c, lev * vel), o = loop();
      o.connect(g); this.keep(end, o, g);
      if (AIRY.has(inst)) this.play(L, { buf: kit.chiff, rate: clamp(f / 420, 0.7, 2) }, t, (inst === 'ney' ? 0.1 : inst === 'flute' ? 0.075 : 0.03) * vel, 0.2, 0, inst);
    }
    play(L, s, t, vel, dur, side, inst, rel = 0.1) {
      const { l, r, c } = this.input(L, inst), src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = s.buf; src.playbackRate.value = s.rate; g.gain.setValueAtTime(vel, t); g.gain.setTargetAtTime(0, t + dur, rel);
      src.connect(g);
      if (!side) g.connect(c); else { const k = side < 0 ? l : r; g.connect(k); }
      if (s.from) {                                             // a tremolo leans into its note and lasts as long as it is asked to
        src.loop = true; src.loopStart = s.from; src.loopEnd = s.to; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(vel, t); g.gain.linearRampToValueAtTime(vel * 0.7, t + Math.min(0.12, dur * 0.4)); g.gain.linearRampToValueAtTime(vel * 1.05, t + dur * 0.8); g.gain.setTargetAtTime(0, t + dur, rel);
      }
      const end = s.from ? t + dur + rel * 6 : Math.min(t + dur + rel * 6, t + s.buf.duration / s.rate + 0.02);
      if (s.press) { src.detune.setValueAtTime(s.press, t); src.detune.linearRampToValueAtTime(0, t + 0.07); }
      src.start(t); src.stop(end);
      this.keep(end, src, g);
    }
    note(L, inst, midi, t, len, vel, side = 0) {
      if (this.bend && FREE.has(inst)) midi += this.bend[midi % 12] || 0;
      if (inst === 'pluck') this.play(L, kit.pluck(midi), t, 0.42 * vel, Math.max(0.5, len), side, inst);
      else if (inst === 'dry') this.play(L, kit.dry(midi), t, 0.5 * vel, Math.max(0.25, len), side, inst, 0.05);
      else if (inst === 'oud') {
        const s = { ...kit.oud(midi), press: -30 }, beat = this.stepLen; this.play(L, s, t, 0.5 * vel, Math.max(0.3, len), side, inst, 0.09);
        for (let k = 3; k < 9 && k * beat < len - beat; k++) this.play(L, kit.oud(midi), t + k * beat, (k & 1 ? 0.25 : 0.17) * vel * (0.8 + 0.06 * k), beat * 1.6, side, inst, 0.06);      // a long note is kept alive with the quill
      }
      else if (inst === 'koto') this.play(L, { ...kit.string('koto', midi), press: 25 }, t, 0.46 * vel, Math.max(0.6, len), side, inst);      // the string gives under the hand
      else if (inst === 'trem') this.play(L, kit.string('trem', midi), t, 0.34 * vel, Math.max(0.14, len), side, inst, 0.07);
      else if (inst === 'bell') this.play(L, kit.bell(mtof(midi)), t, 0.34 * vel, clamp(len, 1.2, 4), side, inst, 0.14);
      else if (inst === 'glass') this.play(L, { buf: kit.glass, rate: mtof(midi) / 523.25 }, t, 0.34 * vel, clamp(len, 0.7, 2.6), side, inst, 0.16);
      else if (inst === 'bow') this.play(L, { buf: kit.bow, rate: mtof(midi) / 130.81 }, t, 0.3 * vel, len, 0, inst, 0.4);
      else if (TONES[inst]) this.play(L, kit.tone(inst, midi), t, TONES[inst] * vel, len, side, inst, inst === 'stab' ? 0.07 : 0.035);
      else this.sustain(L, inst, midi, t, len, vel);
    }
    hit(L, id, t, vel) {
      const [lev, side] = DRUMS[id] || [1, 0], kick = id === 'a' || id === 'b', alt = kick ? 1 : 0.98 + this.rnd() * 0.04;
      this.play(L, { buf: kit.drum(id), rate: alt }, t, vel * lev * 0.62, 3, Math.abs(side) > 0.2 ? side : 0, 'drum');
      if (kick) {                                        // the machine breathes: everything low lets the kick through and swells back before the next
        const p = this.pump.gain; p.setTargetAtTime(0.3, t, 0.006); p.setTargetAtTime(1, t + 0.05, this.stepLen * 0.95);
      } else if (/[ABJVY]/.test(id) && vel > 0.7 && !this.sieve) {            // the low strings and pads duck under it
        const p = this.pump.gain; p.setTargetAtTime(0.62, t, 0.008); p.setTargetAtTime(1, t + 0.055, 0.075);
      }
    }
    step(t0) {
      const S = this.song, n = S.steps, barNo = Math.floor(this.pos / n), at = this.pos % n;
      const loop = Math.floor(barNo / this.bars.length), bar = this.bars[barNo % this.bars.length], R = this.rnd;
      if (at === 0) this.stepLen = S.push && this.I > 0.72 ? this.base / S.push : this.base;     // a furious boss leans on the tempo
      const sl = this.stepLen, turn = bar.nth + loop * 3;                 // a section comes back three times at most: the next round deals the patterns anew
      const cell = list => { const p = list[turn % list.length], b = p[bar.i % p.length]; return [b, b[at]]; };
      const loose = S.sift ? 0.35 : 1, late = (mid, w) => Math.max(t0, t0 + (mid + (R() + R() - 1) * w) * loose);                         // nobody lands exactly on the beat
      const arch = 0.9 + 0.14 * Math.sin(Math.PI * (bar.i + at / n) / 8) + (bar.letter === 'L' ? 0.06 : 0);   // phrases swell and settle
      for (const c of bar.chords) if (c.at === at) this.chord = c;
      const ch = this.chord.ch, fresh = this.chord.at === at && bar.chords.includes(this.chord);
      const thin = bar.thin && bar.i < 4, ahead = this.bars[(barNo + 1) % this.bars.length];
      const drop = S.sift && bar.last && (bar.thin ? at >= n / 2 : turn & 1 && at >= n * 0.75);           // the floor is taken away for a moment before the next section
      this.bar = bar;
      if (S.sift && at === 0 && (bar.thin || bar.i === 0)) { this.wide = this.openness(bar); this.sweep(t0, bar.i === 0 && !bar.thin ? 0.02 : n * sl / 3); }
      if (S.roll && bar.thin && !thin && this.I > 0.3 && at % [4, 4, 2, 1][bar.i - 4] === 0) this.hit(this.util, S.roll, t0, (0.2 + 0.5 * (bar.i - 4 + at / n) / 4) * (0.6 + 0.4 * this.I));

      if (at === 0) {
        const up = this.surge && barNo - (this.surged ?? -9) >= 4;
        if (up || (bar.first && this.pos && this.I > 0.3 && !bar.thin)) this.hit(this.util, 'C', t0, up ? 0.8 : 0.35 + 0.35 * this.I);
        if (up || (bar.first && this.pos && (bar.letter === 'L' || bar.thin) && this.I > 0.2)) this.hit(this.util, 'U', t0, up ? 0.9 : 0.7);
        if (up) this.surged = barNo;
        this.surge = false;
        if (bar.last && ahead.letter === 'L') {              // drawn in, ending on the downbeat
          const b = kit.drum('R'); this.play(this.util, { buf: b, rate: b.duration / (n * sl) }, t0, 0.35 + 0.3 * this.I, n * sl, 0, 'drum', 0.01);
        }
      }
      for (const L of Object.values(this.layers)) {
        if (!(L.on > 0 || t0 < L.offAt) || (bar.thin && (L.still || (L.hush && thin))) || (L.o.in && !L.o.in.includes(bar.letter)) || (drop && (L.kit || SWEPT.has(L.inst)))) continue;
        const inst = L.inst;
        if (L.kit) {
          for (const [id, list] of L.kit) {
            const [, c] = cell(list);
            if (!c || c === '.') continue;
            if (bar.last && this.fill && at >= n / 2 && !/[ABHPYEQVabhi]/.test(id)) continue;          // make room for the fill
            const snare = /[NKJW]/.test(id);
            this.hit(L, id, late(snare ? 0.004 : 0.001, 0.005), (c === 'X' ? 1 : c === 'x' ? 0.6 : 0.3) * arch * (0.88 + R() * 0.2));
          }
          continue;
        }
        if (L.line) {
          for (const e of bar[L.line]) if (e.at === at) {
            const low = inst === 'horn' && !L.oct && e.m > 79 ? 12 : inst === 'stab' && e.m > 72 ? 12 : 0, m = e.m - low + 12 * L.oct;
            this.note(L, inst, m > 86 ? m - 12 : m, late(0.003, 0.008), (L.o.len ? Math.min(L.o.len, e.len) : e.len) * sl * 0.97, arch * (0.92 + R() * 0.16) * (at === 0 ? 1.06 : 1));
            if (L.o.duo) this.note(L, inst, e.duo - low + 12 * L.oct, late(0.006, 0.01), e.len * sl * 0.95, arch * 0.72);
          }
          continue;
        }
        if (L.pat) {
          const [p, c] = cell(L.pat);
          if (!c || c === '.') continue;
          const loud = c >= 'A', d = loud ? c.charCodeAt(0) - 64 : +c;
          let m = L.o.v ? (d === 0 ? ch.bass + 12 : d < 4 ? ch.up[d - 1] : ch.up[d - 4] + 12) : ch.deg[d];
          m += 12 * L.oct;
          if (inst === 'bass') while (m > 46) m -= 12;
          let gap = 1; while (at + gap < n && p[at + gap] === '.') gap++;
          const len = Math.min(L.o.len || 16, inst === 'bass' ? 16 : L.o.len || (inst === 'chug' ? 1.6 : inst === 'tuba' ? 4 : inst === 'acid' ? 1.5 : 3), inst === 'chug' || inst === 'tuba' || inst === 'bass' || SWEPT.has(inst) ? gap : 99) * sl * 0.92;
          const plucked = inst === 'pluck' || inst === 'dry' || inst === 'glass' || inst === 'koto';
          if (plucked && at && !loud && R() < 0.05) continue;                                             // the player breathes
          const vel = (loud ? 1.08 : at % 4 === 0 ? 0.85 : 0.72) * arch * (0.9 + R() * 0.2), t = late(0.002, plucked ? 0.007 : 0.005);
          if (L.o.ch) { ch.up.forEach((u, i) => this.note(L, inst, u + 12 * L.oct, t + i * (plucked ? 0.011 : 0.004), len, vel * 0.7, plucked ? i - 1 : 0)); continue; }      // the whole chord at once
          this.note(L, inst, m, t, len, vel, plucked ? (at & 2 ? 1 : -1) : 0);
          if (L.o.pw) { const five = m + (ch.deg[5] - ch.bass + 12) % 12; if (this.tones.has(five % 12)) this.note(L, inst, five, t + 0.004, len, vel * 0.8, -1);      // no fifth that the scale does not have
            if (loud && this.I > 0.6) this.note(L, inst, m + 12, t + 0.007, len, vel * 0.6, 1); }
          continue;
        }
        // held chords; a layer that opens in mid-chord joins at the next bar
        const joins = at === 0 && L.wait && !fresh;
        if (fresh || joins) {
          const left = fresh ? this.chord.len : n; L.wait = false;
          if (CHORDS.has(inst) && inst !== 'choir') { if (!S.push || inst !== 'strings') this.note(L, inst, ch.bass, t0, left * sl, 0.9); for (const m of ch.up) this.note(L, inst, m, late(0.004, 0.02), left * sl, 0.95); }
          else if (inst === 'choir') for (const m of L.oct < 0 ? [ch.bass + 24, ch.up[0] + 12] : ch.up) this.note(L, inst, m + 12 * L.oct + (!L.oct && turn % 3 === 2 ? 12 : 0), late(0.008, 0.02), left * sl, (m > 64 ? 0.85 : 1) * arch);
        }
      }
      if (bar.last && this.fill && at >= n / 2 && this.I > 0.12 && !(bar.thin && this.I < 0.3)) for (const [id, list] of this.fill) {
        const [, c] = cell(list); if (c && c !== '.') this.hit(this.util, id, late(0.001, 0.005), (c === 'X' ? 1 : 0.65) * (0.45 + 0.5 * at / n) * (0.6 + 0.4 * this.I));
      }
    }
    setIntensity(I) {
      if (Math.abs(I - this.I) < 0.004) return;
      const t = now();
      if (I > 0.72 && this.I <= 0.72) this.surge = true;                                                 // answered on the next downbeat
      this.I = I; const S = this.song;
      if (this.song.level) for (const { gain: p } of this.lev) { p.cancelScheduledValues(t); p.setTargetAtTime(this.level(I), t, 0.6); }
      this.wear?.(I);
      if (S.sift) this.wide = this.openness(this.bar); this.sweep(t, 0.6);
      for (const L of Object.values(this.layers)) {
        const on = layerOn(L.at, I, L.o.to);
        if (on === L.on) continue;
        if (on === 0) L.offAt = t + 2;        // let notes fade under the closing layer
        if (L.on === 0) L.wait = true;
        L.on = on;
        L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(L.gain * on, t, on ? 0.45 : 0.5);
      }
    }
    fade(sec) {
      const t = now();
      this.kill = t + sec + 0.1;
      for (const g of [this.out, this.send]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 5); }
    }
    tick(t, horizon, bake = true) {
      if (this.warm.length && (bake || !this.ready)) {                            // small helpings, so that neither a beat nor a frame waits
        const a = performance.now(), waits = this.warm.length > this.wait;
        do this.warm.shift()(); while (this.warm.length > this.wait && performance.now() - a < (waits ? 9 : 4));
        if (waits && this.warm.length > this.wait && t < this.latest && this.next < 1e9) { this.next = t + 0.08; return; }
      }
      this.ready = true; if (!this.opened && !this.kill) this.open();
      if (this.next < t - 0.1) this.next = t + 0.05;        // the clock stalled: carry on from here
      while (!(this.kill && this.next > this.kill) && this.next < t + horizon) { this.step(this.next); this.pos++; this.next += this.stepLen; }
      let j = 0;
      for (const e of this.notes) { if (e.end + 0.03 < t) this.drop(e); else this.notes[j++] = e; }
      this.notes.length = j;
    }
    drop(e) {
      for (const n of e.nodes) {
        if (n.vib) { try { n.vib.disconnect(n.detune); } catch { /* was never connected */ } }
        n.disconnect();
      }
      nodeCount -= e.nodes.length;
    }
    destroy() {
      for (const e of this.notes) { for (const n of e.nodes) if (n.stop) { try { n.stop(); } catch { /* ended */ } } this.drop(e); }
      this.notes.length = 0; for (const v of this.vibs) v.src.stop();
      for (const n of this.fixed) n.disconnect();
      nodeCount -= this.fixed.length; this.fixed.length = 0;
    }
  }

  // The score answers kills by itself: each one lifts the intensity for a while, and a streak stacks.
  let shift = false;
  const places = new Map();                              // how far each walk had come
  let current = null, asked = 0.5, heat = 0, heatAt = 0;
  const cool = t => {
    const was = heat; heat = Math.max(0, heat - (t - heatAt) * 0.025); heatAt = t;
    if (current && (was || heat)) current.setIntensity(clamp(asked + heat, 0, 1));
  };
  const killHeat = () => { if (current && !/title|win|lose/.test(current.mode)) heat = Math.min(0.45, heat + 0.15); };
  function music(mode, intensity) {
    const I = asked = clamp(num(intensity, 0.5), 0, 1);
    if (!SONGS[mode]) mode = 'none';
    if (current && SONGS[mode] === current.song) { current.mode = mode; current.setIntensity(clamp(I + heat, 0, 1)); return; }
    const old = current, walk = WALK.test(mode); current = null; if (walk) warm([...BELOW, ...SPOILS]);
    if (old && WALK.test(old.mode)) places.set(old.song, old.pos);
    if (!walk && !mode.startsWith('boss')) places.clear();    // another run starts from the top
    heat = 0;
    if (mode === 'none') { if (old) old.fade(1.4); return; }
    while (decks.length > 2) decks.shift().destroy();        // someone is flicking through modes
    current = new Deck(mode, I, mode.startsWith('boss') ? 0.4 : walk ? 1 : 1.2, !!old);
    const sec = 8 * current.song.steps; if (places.has(current.song)) current.pos = Math.ceil(places.get(current.song) / sec) * sec;      // back from the cart: on with the next section
    if (old) { old.until = current; old.leave = walk && WALK.test(old.mode) ? 3.6 : 1.8; }      // the old score plays on until the new one has baked its first notes
    decks.push(current);
  }

  const setGain = (p, v) => { const t = now(); p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.03); };

  return {
    ctx, music, engine, kit, voices, decks, tap: mix, preCeiling: master, limiter: comp,
    takes: lastTake,
    event(ev, opts) {
      if (ev && ev.e === 'die' && !(num(ev.slot, -1) >= 0)) killHeat();
      if (!ev || !Object.hasOwn(SFX, ev.e)) return;
      const lx = num(opts && opts.listenerX, ARENA_W / 2), centre = ARENA_W / 2 + (lx - ARENA_W / 2) * 0.35;
      return SFX[ev.e](ev, clamp((num(ev.x, centre) - centre) / (ARENA_W / 2) * 0.8, -0.85, 0.85));
    },
    ui(name) {
      if (!Object.hasOwn(UI, name)) return;
      const v = voice('ui' + name, 9, 0, 0.62, 0.18, 0.02);
      if (v) UI[name](v);
    },
    volume(v) {
      const c = x => Math.pow(clamp(num(x, 1), 0, 1), 1.5);     // slider position to gain
      setGain(master.gain, c(v.master));
      setGain(musicBus.gain, c(v.music)); setGain(musicSend.gain, c(v.music));
      sfxGain = c(v.sfx); setGain(sfxBus.gain, sfxGain); if (stage) setGain(stage.voice.gain, VOICE * sfxGain); setGain(sfxSend.gain, c(v.sfx));
    },
    tick(horizon = LOOKAHEAD) {
      const t = now(), hungry = current && current.warm.length > 0; shift = !shift;      // the score and the effects bake in turns, never both in one tick
      for (const v of voices) if (v.end + 0.03 < t) { v.release(); voices.delete(v); }
      for (let i = decks.length - 1; i >= 0; i--) {
        const d = decks[i];
        if (d.until && d.until.ready) { d.fade(d.leave); d.until = null; }
        if (d.kill && t > d.kill) { d.destroy(); decks.splice(i, 1); } else d.tick(t, horizon, shift);
      }
      cool(t);
      engineSweep(t); bedSweep(t); hoseSweep(t); if (!hungry || (current.ready && !shift)) bakeOne(5);
    },
    setBiome, setGore(on) { gore = on !== false; },
    /** { say(biomeKey, kind, {pan, muffle, delay}) -> true when spoken } or a maker of one, (ctx, out) => {...}, such as createVoices. */
    setVoices(v) {
      stage ||= openStage(); try { if (typeof v === 'function') v = v(ctx, stage.voice); } catch (err) { v = null; console.warn('voices:', err); }
      crew = v; if (v?.load) v.load(biome); say = v && typeof v.say === 'function' ? (...a) => v.say(...a) : null;
    },
    setPlayer(o) {
      warm([o?.w, ...(Array.isArray(o?.p) ? o.p.map(i => PASSIVES[i]?.key) : [])].flatMap(q => soundsOf(typeof q === 'number' ? GUN_LIST[q]?.key : q)), true); if (Number.isInteger(o?.slot)) me = o.slot; if (Number.isInteger(o?.cls) && HULLS[o.cls]) cls = o.cls;
    },
    stats: () => ({ nodes: nodeCount, voices: voices.size, decks: decks.length, mode: current && current.mode,
      I: current && current.I, bar: current && Math.floor(current.pos / current.song.steps) }),
    // single notes, for the tuning test
    probe(inst, midi, len = 1.2) {
      const d = new Deck('dune', 1, 0.001), L = d.layers.drone;
      d.next = Infinity; d.bend = null; d.song = { ...d.song, solo: true }; decks.push(d);
      d.note(L, inst, midi, now() + 0.05, len, 1);
    },
  };
}

// ------------------------------------------------------------------ game-facing wrapper
export function createAudio() {
  let ctx = null, E = null, timer = 0, dead = false, paused = false;
  let want = { mode: 'none', I: 0.5 };
  const vol = { master: 1, music: 1, sfx: 1 }, scene = { biome: null, gore: true, who: {} };      // remembered until the first gesture
  const running = () => E && ctx.state === 'running' && !paused;
  const guard = fn => (...a) => { try { return fn(...a); } catch (err) { if (!guard.told) { guard.told = true; console.warn('audio:', err); } } };

  const resume = () => { if (ctx && !paused && ctx.state !== 'running' && ctx.state !== 'closed') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } };
  const tick = guard(() => {
    if (!running()) return;
    // Hidden tabs only get about one timer a second, so schedule further ahead.
    E.tick(typeof document !== 'undefined' && document.hidden ? 1.6 : LOOKAHEAD);
  });

  return {
    unlock: guard(() => {
      if (dead) return;
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) { dead = true; return; }
        try { ctx = new AC({ latencyHint: 'interactive' }); E = buildEngine(ctx, { seed: (Math.random() * 1e9) | 0 }); }
        catch (err) { dead = true; if (ctx && ctx.close) ctx.close().catch(() => {}); ctx = E = null; console.warn('audio unavailable:', err); return; }
        if (scene.biome) E.setBiome(scene.biome); E.setGore(scene.gore); E.setPlayer(scene.who); if (scene.voices) E.setVoices(scene.voices);
        E.volume(vol); E.music(want.mode, want.I);
        timer = setInterval(tick, TICK_MS);
      }
      resume();
    }),
    event: guard((ev, opts) => running() ? E.event(ev, opts) : undefined),           // a death returns the mood of its line, if one is spoken
    engine: guard(speed => { if (running()) E.engine(speed); }),
    ui: guard(name => { if (E && !paused) E.ui(name); }),        // the unlocking click may ring too
    music: guard((mode, intensity) => {
      want = { mode, I: num(intensity, mode === want.mode ? want.I : 0.5) };
      if (E) E.music(want.mode, want.I);
    }),
    setVoices: guard(v => { scene.voices = v; if (E) E.setVoices(v); }),
    setBiome: guard(key => { scene.biome = key; if (E) E.setBiome(key); }),
    setGore: guard(on => { scene.gore = on !== false; if (E) E.setGore(scene.gore); }),
    /** {slot, cls, w, p}: which tank is yours (its death differs), the hull you drive (its engine), your gun and passives (baked first). */
    setPlayer: guard(o => { Object.assign(scene.who, o); if (E) E.setPlayer(scene.who); }),
    setVolume: guard(v => {
      for (const k of ['master', 'music', 'sfx']) if (v && Number.isFinite(v[k])) vol[k] = clamp(v[k], 0, 1);
      if (E) E.volume(vol);
    }),
    suspend: guard(on => {
      paused = !!on;
      if (!ctx || ctx.state === 'closed') return;
      if (paused) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else resume();
    }),
    dispose: guard(() => { clearInterval(timer); if (ctx) ctx.close().catch(() => {}); dead = true; ctx = E = null; }),
    stats: () => (E ? { ...E.stats(), state: ctx.state } : { state: dead ? 'unavailable' : 'locked', want }),
  };
}
