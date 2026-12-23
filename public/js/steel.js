// GRAVETREAD steel: what shells do to armour and walls. Struck plates as sums of their own modes, computed once into buffers (foley.js); nothing here is recorded.
// A plate rings on many partials that are in no harmonic order: f(m,n) = sqrt(bending^2 + curvature^2), bending ~ m^2 + (aspect n)^2 as for a thin plate held at its edges,
// curvature as for a shallow shell. A short noisy contact sets them going; high ones die first. Nothing is tuned and nothing glides up.
import { SR, hiss, fall, swell, shelve, rip, noiseBody, steel, stone, loose, cannon } from './foley.js';

/** The edge of a contact: a millisecond or two of noise, wider than any speaker. */
export const crack = (d, at, r, a, f = 1400, tau = 0.0028) => { hiss(d, at, tau * 9, r, { type: 'hp', f, q: 0.7, a: fall(a, tau, 0.0001) }); hiss(d, at, 0.03, r, { f: f * 0.8, q: 0.8, a: fall(a * 0.8, tau * 2.2, 0.0002) }); };
/** The dull weight under a blow on thick armour: 60 to 180 Hz, short, no note in it. */
export const body = noiseBody;
/** Flakes and bolts let loose inside a hull. */
function spall(d, at, r, n, len, a, f = 1300) { for (let k = 0; k < n; k++) { const t = at + len * (k / n) ** 1.5 + r() * 0.025, g = a * (1 - 0.75 * k / n) * (0.45 + r() * 0.55); if (r() < 0.6) loose(d, t, r, f * (0.6 + r() * 1.2), g, 0.012 + r() * 0.02); else hiss(d, t, 0.014, r, { f: f * (0.7 + r()), q: 1.6, a: fall(g * 1.3, 0.0025, 0.0002) }); } }
/** Chips of masonry, coming down. */
function chips(d, at, r, n, len, a, f = 900) { for (let k = 0; k < n; k++) { const t = at + len * (k / n) ** 1.4 + r() * 0.03; hiss(d, t, 0.03, r, { f: f * (0.6 + r() * 1.3), q: 2.2, a: fall(a * (1 - 0.7 * k / n) * (0.5 + r() * 0.5), 0.004 + r() * 0.004, 0.0003) }); } }
/** A tumbling shell going away: torn air, beaten by its own turning, always falling in pitch. No tone in it, only narrow noise. */
function whine(d, at, r, { f0, f1, len, a, turn = 46 }) {
  const f = t => f1 + (f0 - f1) * Math.exp(-t / (len * 0.42)), p = r() * 6, am = t => 0.55 + 0.45 * Math.sin(p + 6.2832 * turn * (t - 0.28 * t * t / len)), e = swell(a, len * 0.16, len);
  hiss(d, at, len, r, { f, q: 13, a: t => 3.2 * e(t) * am(t) }); hiss(d, at, len, r, { f: t => f(t) * 1.63, q: 11, a: t => 1.7 * e(t) * am(t + 0.004) }); hiss(d, at, len, r, { f: t => f(t) * 0.71, q: 7, a: t => 1.2 * e(t) });
}
/** Steel dragged over steel: many small slips across a few broad resonances. */
const grind = (d, at, len, r, f, a) => { rip(d, at, len, r, { rate: t => 230 - 120 * t / len, bands: [[f, 5, 1], [f * 1.37, 6, 0.9], [f * 2.13, 6, 0.8], [f * 3.4, 5, 0.5]], a: swell(a, len * 0.12, len) }); hiss(d, at, len, r, { f: t => f * 3 * Math.exp(-t * 1.5), q: 1.2, a: swell(a * 0.7, len * 0.1, len) }); };

const one = (i, ...v) => v[i % v.length];
const R = {
  // ---------------- a solid shot into armour. Thud of the mass, crack of the contact, clangour of the plate, then what comes loose inside.
  // thin sides, small box: higher, shorter, more rattle
  'hit.light': [5, 0.95, 0.2, (d, r, i) => { const m = one(i, 1, 0.9, 1.12, 0.95, 1.06);
    crack(d, 0, r, 1.4, 1200); body(d, 0, r, { f: 116 * m, a: 3.4, tau: 0.05 }); steel(d, 0.0008, r, { f: 148 * m, a: 1.1, n: 46, tau: 0.25, top: 2300, aspect: one(i, 1.37, 1.6, 1.24, 1.5, 1.7), curve: 1.2 });
    steel(d, 0.004, r, { f: 390 * m, a: 0.4, n: 26, tau: 0.075, top: 3000, aspect: 1.3 }); spall(d, 0.05, r, 13, 0.5, 0.3, 1200); }],
  // thick front, long hull: the thud leads, the plate answers slowly
  'hit.heavy': [5, 1.3, 0.22, (d, r, i) => { const m = one(i, 1, 0.93, 1.08, 0.97, 1.04);
    crack(d, 0, r, 1.5, 1000, 0.0035); body(d, 0, r, { f: 104 * m, a: 4.2, tau: 0.042 }); steel(d, 0.001, r, { f: 88 * m, a: 1.2, n: 60, tau: 0.32, top: 1500, aspect: one(i, 1.55, 1.3, 1.7, 1.42, 1.22), curve: 2 });
    steel(d, 0.006, r, { f: 265 * m, a: 0.32, n: 24, tau: 0.12, top: 3200, aspect: 1.44 }); spall(d, 0.07, r, 15, 0.8, 0.24, 950); }],
  // a casting the size of a house: struck, it hardly notices, and goes on groaning
  'hit.boss': [4, 1.9, 0.24, (d, r, i) => { const m = one(i, 1, 0.92, 1.07, 0.96);
    crack(d, 0, r, 1.4, 800, 0.004); body(d, 0, r, { f: 90 * m, a: 2.3, tau: 0.08 }); steel(d, 0.001, r, { f: 44 * m, a: 1.4, n: 84, tau: 0.42, top: 1000, aspect: one(i, 1.5, 1.33, 1.66, 1.21), curve: 3 });
    steel(d, 0.012, r, { f: 190 * m, a: 0.3, n: 26, tau: 0.2, top: 2400, aspect: 1.6 }); spall(d, 0.1, r, 17, 1.2, 0.2, 720); hiss(d, 0.02, 0.9, r, { type: 'lp', f: 150, q: 0.8, a: fall(0.8, 0.16, 0.03) }); }],
  // the Bulwark's plate: a slanting blow that slides off, screeching, and goes on its way
  'plate': [5, 1.0, 0.19, (d, r, i) => { const m = one(i, 1, 0.91, 1.09, 0.96, 1.05);
    crack(d, 0, r, 1.3, 1700, 0.002); body(d, 0, r, { f: 112 * m, a: 1.1, tau: 0.04 }); steel(d, 0.0008, r, { f: 118 * m, a: 1, n: 58, tau: 0.24, top: 3000, aspect: one(i, 1.62, 1.28, 1.47, 1.8, 1.38) });
    grind(d, 0.004, 0.17 + r() * 0.06, r, 940 * m, 0.55); whine(d, 0.07, r, { f0: 2350 * m, f1: 900, len: 0.55 + r() * 0.15, a: 0.55, turn: one(i, 52, 41, 63, 36, 47) }); }],
  // and at the third blow its bolts shear: it tears, falls on its edge, rocks and lies still
  'plate.off': [3, 1.9, 0.21, (d, r, i) => { const m = one(i, 1, 0.92, 1.07);
    crack(d, 0, r, 1.5, 1200); body(d, 0, r, { f: 96, a: 1.7, tau: 0.055 }); steel(d, 0.001, r, { f: 118 * m, a: 1, n: 52, tau: 0.24, top: 2600, aspect: 1.45 }); grind(d, 0.05, 0.34, r, 560 * m, 0.6);
    for (const [t, a] of [[0.5, 1], [0.76, 0.6], [0.92, 0.42], [1.03, 0.3], [1.11, 0.2], [1.17, 0.14]]) { const u = t + i * 0.03; body(d, u, r, { f: 105, a: a * 1.2, tau: 0.035 }); steel(d, u, r, { f: 131 * m, a: a * 0.85, n: 40, tau: 0.2 * (0.4 + 0.6 * a), top: 2300, aspect: 1.45 }); hiss(d, u, 0.05, r, { f: 1500, q: 1, a: fall(a * 0.5, 0.006, 0.0004) }); } }],
  // a plate of armour gone from a comrade's hull
  'armor.off': [4, 1.35, 0.2, (d, r, i) => { const m = one(i, 1, 0.92, 1.08, 1.03);
    crack(d, 0, r, 1.5, 1300); body(d, 0, r, { f: 108, a: 2.8, tau: 0.055 }); steel(d, 0.001, r, { f: 112 * m, a: 1, n: 48, tau: 0.2, top: 2300, aspect: one(i, 1.4, 1.6, 1.25, 1.52), curve: 1.5 }); grind(d, 0.03, 0.13, r, 700 * m, 0.4);
    for (const [t, a] of [[0.34, 0.6], [0.53, 0.36], [0.64, 0.2]]) { const u = t + i * 0.025; body(d, u, r, { f: 120, a: a, tau: 0.03 }); steel(d, u, r, { f: 176 * m, a, n: 34, tau: 0.13, top: 2600, aspect: 1.38 }); } }],
  // the same from inside your own: the box shuts on your ears, the plate goes, small things rain down, and the ears hiss for a moment
  'armor.own': [4, 1.45, 0.25, (d, r, i) => { const m = one(i, 1, 0.93, 1.07, 0.97), x = new Float32Array(d.length);
    crack(x, 0, r, 1.6, 700, 0.005); body(d, 0, r, { f: 88 * m, a: 3.6, tau: 0.075 }); steel(x, 0.001, r, { f: 74 * m, a: 1.5, n: 60, tau: 0.24, top: 1500, aspect: one(i, 1.33, 1.52, 1.24, 1.64), curve: 2.5 }); grind(x, 0.05, 0.16, r, 480 * m, 0.5);
    for (const [t, a] of [[0.36, 0.6], [0.56, 0.32]]) { body(x, t, r, { f: 100, a, tau: 0.03 }); steel(x, t + i * 0.02, r, { f: 160 * m, a, n: 30, tau: 0.13, top: 1700, aspect: 1.38 }); }
    hiss(d, 0, d.length / SR, r, { type: 'lp', f: t => 700 + 900 * Math.exp(-t * 20), q: 0.8, a: 1, src: x }); spall(d, 0.09, r, 14, 0.7, 0.24, 1500); hiss(d, 0.03, 1.2, r, { f: 3150, q: 16, a: fall(0.34, 0.24, 0.05) }); }],

  // ---------------- a shell off a wall: [crack of the wall, what flies off, the shell going away]
  'ric.stone': [6, 0.8, 0.13, (d, r, i) => { const m = one(i, 1, 0.88, 1.13, 0.95, 1.07, 0.82);
    crack(d, 0, r, 1.1, 1000, 0.0024); body(d, 0, r, { f: 155 * m, a: 1.4, tau: 0.026 }); hiss(d, 0, 0.09, r, { f: 620 * m, q: 1.6, a: fall(1.3, 0.013, 0.0004) }); steel(d, 0, r, { f: 610 * m, a: 0.32, n: 18, tau: 0.035, top: 2800 });
    chips(d, 0.02, r, 9, 0.38, 0.6, 1000); whine(d, 0.022, r, { f0: 1950 * m, f1: 680 * m, len: one(i, 0.55, 0.42, 0.62, 0.36, 0.5, 0.7), a: one(i, 0.5, 0.36, 0.44, 0.3, 0.5, 0.4), turn: one(i, 44, 58, 33, 66, 50, 38) }); }],
  'ric.bags': [4, 0.6, 0.12, (d, r, i) => { const m = one(i, 1, 0.86, 1.1, 0.94);
    body(d, 0, r, { f: 118 * m, a: 1.9, tau: 0.04 }); hiss(d, 0, 0.12, r, { type: 'lp', f: 620 * m, q: 0.8, a: fall(1.8, 0.018, 0.0008) }); hiss(d, 0.004, 0.5, r, { f: t => 2100 * Math.exp(-t * 2) + 500, q: 0.8, a: fall(0.55, 0.07, 0.01) }); chips(d, 0.05, r, 10, 0.35, 0.2, 1900); whine(d, 0.03, r, { f0: 1300 * m, f1: 620, len: 0.3, a: 0.16, turn: 40 }); }],
  'ric.ice': [6, 0.75, 0.125, (d, r, i) => { const m = one(i, 1, 0.87, 1.12, 0.94, 1.06, 0.8);      // hard frost over logs: a bright split, a dull trunk, crumbs
    crack(d, 0, r, 1.4, 1900, 0.002); hiss(d, 0, 0.06, r, { f: 1500 * m, q: 1.2, a: fall(1.1, 0.008, 0.0003) }); body(d, 0, r, { f: 150 * m, a: 1.2, tau: 0.03 }); hiss(d, 0.006, 0.16, r, { type: 'lp', f: 480, q: 1, a: fall(1, 0.028, 0.002) });
    chips(d, 0.012, r, 15, 0.42, 0.55, 2100); whine(d, 0.025, r, { f0: 1900 * m, f1: 700 * m, len: one(i, 0.45, 0.34, 0.52, 0.3, 0.4, 0.58), a: 0.3, turn: one(i, 47, 60, 36, 55, 41, 52) }); }],
  'ric.ship': [6, 1.0, 0.135, (d, r, i) => { const m = one(i, 1, 0.86, 1.14, 0.93, 1.07, 0.79);      // a ship's side: thin, wide, hollow behind
    crack(d, 0, r, 1.3, 1500, 0.002); body(d, 0, r, { f: 125 * m, a: 1.0, tau: 0.045 }); steel(d, 0.0006, r, { f: 74 * m, a: 1, n: 72, tau: 0.26, top: 2300, aspect: one(i, 1.7, 1.42, 1.9, 1.3, 1.55, 1.25), curve: 1 }); grind(d, 0.003, 0.07, r, 1150 * m, 0.3);
    whine(d, 0.04, r, { f0: 2000 * m, f1: 720 * m, len: one(i, 0.5, 0.4, 0.58, 0.34, 0.46, 0.62), a: 0.34, turn: one(i, 43, 57, 35, 62, 49, 39) }); }],
  'ric.sand': [6, 0.75, 0.125, (d, r, i) => { const m = one(i, 1, 0.87, 1.12, 0.95, 1.06, 0.82);     // soft stone, and what runs out of it
    crack(d, 0, r, 0.9, 900, 0.003); body(d, 0, r, { f: 138 * m, a: 1.5, tau: 0.03 }); hiss(d, 0, 0.1, r, { f: 480 * m, q: 1.3, a: fall(1.5, 0.017, 0.0006) }); hiss(d, 0.01, 0.65, r, { f: t => 1900 - 1100 * t, q: 0.8, a: t => fall(0.42, 0.13, 0.03)(t) * (0.6 + 0.4 * Math.abs(Math.sin(t * 61))) });
    chips(d, 0.03, r, 8, 0.35, 0.4, 700); whine(d, 0.03, r, { f0: 1700 * m, f1: 640 * m, len: one(i, 0.46, 0.36, 0.54, 0.3, 0.42, 0.6), a: 0.27, turn: one(i, 40, 54, 34, 59, 46, 37) }); }],
  'ric.iron': [6, 1.0, 0.135, (d, r, i) => { const m = one(i, 1, 0.88, 1.12, 0.94, 1.06, 0.83);      // furnace plate, cast thick and bricked behind: short, black, with scale flaking off
    crack(d, 0, r, 1.4, 1200, 0.0028); body(d, 0, r, { f: 108 * m, a: 1.5, tau: 0.045 }); steel(d, 0.0008, r, { f: 156 * m, a: 1, n: 50, tau: 0.12, top: 2100, aspect: one(i, 1.3, 1.55, 1.42, 1.7, 1.2, 1.6), curve: 2 }); spall(d, 0.03, r, 9, 0.35, 0.24, 1700);
    whine(d, 0.03, r, { f0: 2100 * m, f1: 800 * m, len: one(i, 0.46, 0.36, 0.54, 0.32, 0.42, 0.58), a: 0.32, turn: one(i, 48, 61, 37, 55, 42, 51) }); }],

  // ---------------- a shell with nothing left in it: it buries itself or breaks. By the ground it does so in
  'spent.stone': [4, 0.42, 0.075, (d, r, i) => { const m = one(i, 1, 0.88, 1.12, 0.95); crack(d, 0, r, 0.7, 1000); body(d, 0, r, { f: 140 * m, a: 1.3, tau: 0.03 }); hiss(d, 0, 0.12, r, { f: 540 * m, q: 1.3, a: fall(1.2, 0.016, 0.0006) }); steel(d, 0, r, { f: 430 * m, a: 0.35, n: 14, tau: 0.03, top: 3000 }); chips(d, 0.02, r, 10, 0.28, 0.5, 850); }],
  'spent.ice': [4, 0.42, 0.075, (d, r, i) => { const m = one(i, 1, 0.88, 1.12, 0.95); body(d, 0, r, { f: 120 * m, a: 1.4, tau: 0.032 }); hiss(d, 0, 0.14, r, { f: 1300 * m, q: 0.9, a: fall(0.9, 0.02, 0.0008) }); chips(d, 0.01, r, 14, 0.3, 0.5, 1900); }],
  'spent.water': [4, 0.5, 0.075, (d, r, i) => { const m = one(i, 1, 0.88, 1.12, 0.95); body(d, 0, r, { f: 105 * m, a: 1.4, tau: 0.035 }); steel(d, 0, r, { f: 240 * m, a: 0.5, n: 24, tau: 0.05, top: 1800 }); hiss(d, 0.006, 0.45, r, { f: t => 1500 * Math.exp(-t * 6) + 350, q: 0.8, a: fall(1, 0.075, 0.008) }); }],
  'spent.sand': [4, 0.5, 0.075, (d, r, i) => { const m = one(i, 1, 0.88, 1.12, 0.95); body(d, 0, r, { f: 112 * m, a: 1.8, tau: 0.035 }); hiss(d, 0, 0.1, r, { type: 'lp', f: 560, q: 0.8, a: fall(1.4, 0.016, 0.001) }); hiss(d, 0.01, 0.45, r, { f: t => 1700 - 1500 * t, q: 0.8, a: fall(0.5, 0.1, 0.02) }); }],
  'spent.iron': [4, 0.5, 0.08, (d, r, i) => { const m = one(i, 1, 0.88, 1.12, 0.95); crack(d, 0, r, 0.8, 1200); body(d, 0, r, { f: 118 * m, a: 1.3, tau: 0.03 }); steel(d, 0, r, { f: 205 * m, a: 0.8, n: 34, tau: 0.065, top: 2200, aspect: 1.5 }); spall(d, 0.02, r, 7, 0.26, 0.24, 1700); }],
  // two shells meet in the air: two hard small bodies, no plate, and halves going both ways
  'shells': [5, 0.7, 0.13, (d, r, i) => { const m = one(i, 1, 0.88, 1.13, 0.94, 1.06); crack(d, 0, r, 1.8, 2000, 0.0022); body(d, 0, r, { f: 160 * m, a: 0.9, tau: 0.02 }); steel(d, 0, r, { f: 520 * m, a: 0.75, n: 28, tau: 0.045, top: 3600, aspect: 1.5 }); steel(d, 0.0015, r, { f: 610 * m, a: 0.6, n: 26, tau: 0.04, top: 3600, aspect: 1.75 });
    whine(d, 0.012, r, { f0: 2700 * m, f1: 900, len: 0.4, a: 0.32, turn: 71 }); whine(d, 0.02, r, { f0: 1800 * m, f1: 620, len: 0.52, a: 0.3, turn: 43 }); spall(d, 0.03, r, 6, 0.3, 0.2, 2000); }],

  // ---------------- other iron
  'crate': [4, 0.65, 0.12, (d, r, i) => { const m = one(i, 1, 0.9, 1.1, 0.96); body(d, 0, r, { f: 135 * m, a: 1.4, tau: 0.035 });      // boards crack, the bands spring off
    for (let k = 0; k < 6; k++) { const t = k * 0.022 + r() * 0.02; hiss(d, t, 0.06, r, { f: (420 + r() * 900) * m, q: 2.4, a: fall(1.3 * (1 - k * 0.12), 0.009, 0.0004) }); crack(d, t, r, 0.5 * (1 - k * 0.12), 1300, 0.0015); } steel(d, 0.03, r, { f: 330 * m, a: 0.4, n: 18, tau: 0.06, top: 2600, aspect: 2.4 }); spall(d, 0.1, r, 7, 0.35, 0.28, 1100); }],
  'mine': [3, 0.5, 0.1, (d, r, i) => { const m = one(i, 1, 0.92, 1.07); body(d, 0, r, { f: 95 * m, a: 1.7, tau: 0.045 }); hiss(d, 0, 0.16, r, { type: 'lp', f: 700, q: 0.8, a: fall(1, 0.025, 0.003) }); steel(d, 0.012, r, { f: 240 * m, a: 0.6, n: 28, tau: 0.055, top: 2000, curve: 2 });      // a pan set down in dirt, and the pin drawn
    loose(d, 0.23, r, 1100 * m, 0.7, 0.02); loose(d, 0.245, r, 1500 * m, 0.4, 0.014); }],
  // the fuse of a mine: an escapement of iron, two teeth, meant to be heard through anything
  'tick': [3, 0.2, 0.15, (d, r, i) => { const m = one(i, 1, 0.94, 1.05); for (const [t, a, f] of [[0, 1, 1250], [0.062, 0.8, 1010]]) { crack(d, t, r, a * 0.25, 800, 0.0018); steel(d, t, r, { f: f * 0.42 * m, a: a * 1.2, n: 26, tau: 0.024, top: 1200, aspect: 1.4 }); hiss(d, t, 0.04, r, { f: 520, q: 2, a: fall(a, 0.007, 0.0005) }); } }],
  // a hatch thrown open: dog, hinge, and the lid falls back on its stop
  'hatch': [3, 0.75, 0.14, (d, r, i) => { const m = one(i, 1, 0.92, 1.08); loose(d, 0, r, 820 * m, 0.7, 0.02); body(d, 0, r, { f: 150, a: 0.6, tau: 0.02 }); grind(d, 0.05, 0.17, r, 420 * m, 0.55); body(d, 0.25, r, { f: 110, a: 1.5, tau: 0.04 }); steel(d, 0.25, r, { f: 172 * m, a: 0.95, n: 40, tau: 0.12, top: 2300, curve: 2 }); steel(d, 0.35, r, { f: 172 * m, a: 0.3, n: 26, tau: 0.08, top: 1900, curve: 2 }); }],
  // a charge going off, by the ground it stands on; the ground's own voice is laid on in audio.js
  'boom': [4, 2.6, 0.225, (d, r, i) => { const m = one(i, 1, 0.92, 1.08, 0.96); cannon(d, 0, r, { size: 1.9 / m, a: 2.6, crack: 1.2, tail: 1.15, drive: 2 });
    chips(d, 0.22, r, 16, 1.2, 0.36, 620); steel(d, 0.45 + r() * 0.2, r, { f: 230, a: 0.16, n: 24, tau: 0.09, top: 2200 }); }],

  // ---------------- the interface: bolts, stamps, chain. No tune in any of them
  'ui.move': [4, 0.12, 0.05, (d, r, i) => { loose(d, 0, r, one(i, 760, 700, 830, 730), 0.7, 0.01); hiss(d, 0, 0.03, r, { f: 480, q: 1.2, a: fall(1.2, 0.006, 0.0004) }); }],
  'ui.ok': [3, 0.42, 0.1, (d, r, i) => { const m = one(i, 1, 0.94, 1.05); loose(d, 0, r, 900 * m, 0.45, 0.012); body(d, 0.045, r, { f: 115, a: 1.4, tau: 0.03 }); crack(d, 0.045, r, 0.5, 900, 0.002); steel(d, 0.045, r, { f: 190 * m, a: 0.8, n: 34, tau: 0.06, top: 1900, curve: 2 }); }],      // a bolt goes home
  'ui.back': [3, 0.36, 0.09, (d, r, i) => { const m = one(i, 1, 0.94, 1.05); grind(d, 0, 0.09, r, 560 * m, 0.4); body(d, 0.09, r, { f: 95, a: 1.1, tau: 0.03 }); steel(d, 0.09, r, { f: 150 * m, a: 0.6, n: 28, tau: 0.045, top: 1200, curve: 2 }); }],      // and is drawn
  'ui.join': [2, 0.9, 0.1, (d, r, i) => { for (let k = 0; k < 7; k++) loose(d, k * 0.055 + r() * 0.012, r, 620 + r() * 380, 0.35 + k * 0.03, 0.022); body(d, 0.42, r, { f: 100, a: 1.4, tau: 0.04 }); steel(d, 0.42, r, { f: 128 + i * 9, a: 0.85, n: 40, tau: 0.12, top: 1700, curve: 2 }); }],      // chain run through a ring, and hooked
  'ui.start': [2, 1.9, 0.15, (d, r, i) => { crack(d, 0, r, 0.8, 700, 0.004); body(d, 0, r, { f: 64, a: 2.6, tau: 0.12 }); steel(d, 0.001, r, { f: 61 + i * 3, a: 1.1, n: 70, tau: 0.36, top: 1100, aspect: 1.5, curve: 3 }); for (let k = 0; k < 9; k++) loose(d, 0.3 + k * 0.05 + r() * 0.02, r, 560 + r() * 300, 0.2, 0.02); }],      // a gate falls into its bed
  'ui.countdown': [3, 0.5, 0.11, (d, r, i) => { crack(d, 0, r, 0.7, 800, 0.003); body(d, 0, r, { f: 92, a: 2, tau: 0.05 }); steel(d, 0, r, { f: 118 * one(i, 1, 0.96, 1.04), a: 0.8, n: 40, tau: 0.09, top: 1300, curve: 2 }); }],      // a drop hammer
  // spoils, by worth: one stamp, a stamp and its chain, a press, and a great press with the hall answering
  'loot.0': [3, 0.4, 0.09, (d, r, i) => { body(d, 0, r, { f: 125, a: 1.2, tau: 0.03 }); steel(d, 0, r, { f: 215 * one(i, 1, 0.94, 1.06), a: 0.7, n: 30, tau: 0.05, top: 1900 }); }],
  'loot.1': [2, 0.75, 0.11, (d, r, i) => { body(d, 0, r, { f: 108, a: 1.6, tau: 0.04 }); steel(d, 0, r, { f: 168 + i * 9, a: 0.85, n: 38, tau: 0.1, top: 2100 }); for (let k = 0; k < 6; k++) loose(d, 0.13 + k * 0.05 + r() * 0.015, r, 900 + r() * 500, 0.3 - k * 0.03, 0.02); }],
  'loot.2': [2, 1.2, 0.13, (d, r, i) => { grind(d, 0, 0.14, r, 420, 0.35); crack(d, 0.15, r, 0.9, 900); body(d, 0.15, r, { f: 86, a: 2.1, tau: 0.07 }); steel(d, 0.15, r, { f: 104 + i * 6, a: 1, n: 54, tau: 0.2, top: 1900, curve: 2 }); for (let k = 0; k < 7; k++) loose(d, 0.36 + k * 0.05 + r() * 0.015, r, 760 + r() * 600, 0.26, 0.02); }],
  'loot.3': [2, 2.3, 0.15, (d, r, i) => { for (let k = 0; k < 8; k++) loose(d, k * 0.045, r, 700 + r() * 300, 0.2 + k * 0.03, 0.02); crack(d, 0.4, r, 1.2, 700, 0.004); body(d, 0.4, r, { f: 62, a: 3, tau: 0.12 }); steel(d, 0.4, r, { f: 55 + i * 3, a: 1.2, n: 84, tau: 0.44, top: 1500, aspect: 1.55, curve: 3 }); hiss(d, 0.45, 1.6, r, { type: 'lp', f: 260, q: 0.8, a: fall(1, 0.35, 0.08) }); body(d, 0.95, r, { f: 70, a: 1, tau: 0.08 }); steel(d, 0.95, r, { f: 55 + i * 3, a: 0.3, n: 50, tau: 0.3, top: 700, aspect: 1.55, curve: 3 }); }],
  // something walled in is found: stone grates aside and a chain runs out
  'found': [2, 1.8, 0.15, (d, r, i) => { stone(d, 0, r, 260, 0.8); body(d, 0, r, { f: 80, a: 1.6, tau: 0.07 }); rip(d, 0.08, 0.7, r, { rate: t => 60 - 34 * t, bands: [[230, 6, 1], [390, 6, 0.8], [640, 6, 0.5]], a: swell(0.8, 0.2, 0.7) }); let t = 0.5; for (let k = 0; k < 13; k++) { loose(d, t, r, 900 - k * 32 + r() * 160, 0.4 - k * 0.018, 0.022); t += 0.045 + r() * 0.018; } body(d, 1.2, r, { f: 72, a: 2.2, tau: 0.09 }); steel(d, 1.2, r, { f: 77 + i * 5, a: 0.8, n: 60, tau: 0.2, top: 1100, curve: 3 }); }],
};
// a shell carries a charge: every arrival has a blast in it, under the voice of whatever it struck. [size, share, seconds, loudness]
for (const [k, [size, a, sec, lu]] of Object.entries({ 'hit.light': [0.7, 1.5, 1.1, 0.22], 'hit.heavy': [0.95, 1.7, 1.4, 0.24], 'hit.boss': [1.3, 1.9, 1.9, 0.26], 'spent.stone': [0.5, 1.1, 0.8, 0.12], 'spent.ice': [0.5, 1.1, 0.8, 0.12], 'spent.water': [0.55, 1.1, 0.8, 0.12], 'spent.sand': [0.55, 1.2, 0.8, 0.12], 'spent.iron': [0.5, 1.1, 0.8, 0.125] })) {
  const c = R[k], own = c[3]; R[k] = [c[0], Math.max(c[1], sec), lu, (d, r, i) => { cannon(d, 0, r, { size: size * [1, 1.08, 0.93, 1.04, 0.97][i], a, crack: 0.7, tail: 0.8 }); own(d, r, i); }];
}
export const STEEL = Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v[0]]));
for (const [name, [n, sec, lu, fill]] of Object.entries(R)) shelve(name, [n, sec, { lu }, fill]);

/** What the walls of a place are made of, and what a spent shell falls into there. */
export const WALLS = { trench: ['ric.stone', 'ric.bags'], rime: ['ric.ice'], tide: ['ric.ship'], dune: ['ric.sand'], pyre: ['ric.iron'] };
export const GROUND = { trench: 'spent.stone', rime: 'spent.ice', tide: 'spent.water', dune: 'spent.sand', pyre: 'spent.iron' };
/** Everything an arena can ask for without warning. */
export const steelOf = key => [...WALLS[key], GROUND[key], ...Object.keys(R).filter(k => !/^(ric|spent|ui|loot|found)/.test(k))];
/** What menus ask for, and what a run underground does. */
export const MENU = Object.keys(R).filter(k => /^ui/.test(k)), SPOILS = Object.keys(R).filter(k => /^(loot|found)/.test(k));
