// What belongs to a boss and stands there before the first step: gun cars and pillboxes. Apart from bosses.js, so that sim.js can call it without the minds.
import { FOES } from './const.js';
import { canSee, spawnFoe } from './sim.js';

const { hypot, max, min, abs } = Math;
export const HEAD = 2.8, TAIL = 4.7, COUPLED = [1.9, -1.9, -3.8]; // the train from its engine's middle: one car before, two behind
export const SHELL = 100; // hp a gun car keeps once it is knocked out: it stays on the rails as a hulk
const open = (g, x, y, r) => { if (x < r || y < r || x > g.w - r || y > g.h - r) return false; for (let v = Math.floor(y - r); v <= Math.floor(y + r); v++) for (let u = Math.floor(x - r); u <= Math.floor(x + r); u++) if ('#HxWoDC'.includes(g.tiles[v * g.w + u])) return false; return true; };

/** What belongs to a boss, set up before the first step: the train on its line, the pillboxes round their battery. createGame calls it. */
export function muster(g, t) {
  const seen = g.events.length, k = { n: 'q', r: 's' }[t.k]; if (!k) return;
  const add = (x, y, n) => { const q = spawnFoe(g, k, x, y); if (!q) return; q.x = x; q.y = y; q.ai.mother = t.id; q.ai.n = n; q.a = q.ta = 0; q.hp = q.maxHp = max(2, Math.round(FOES[k].hp * t.maxHp / FOES[t.k].hp)) + (k === 'q' ? SHELL : 0); };
  if (k === 'q') {
    const crew = g.tanks.filter((q) => q.k === 'p'), from7 = (x, y) => min(99, ...crew.flatMap((q) => [HEAD - 1, 0, ...COUPLED].map((d) => hypot(q.x - x - d, q.y - y)))); // how near the train comes to the crew
    /** Where on its line it waits: where the map says, or else at the end that keeps its distance. */
    const wait = (l) => from7(t.x, l.y) >= 7.5 && t.x >= l.lo && t.x <= l.hi ? t.x : from7(l.lo, l.y) > from7(l.hi, l.y) ? l.lo : l.hi;
    let best = null; const clear = (x, y) => !'#HWoDC'.includes(g.tiles[y * g.w + x] ?? '#');
    for (let y = 1; y < g.h - 1; y++) for (let x = 0, from = 0; x <= g.w; x++) if (x === g.w || !clear(x, y)) { let score = min(24, x - from) * 2 - abs(y + 0.5 - t.y), l = { y: y + 0.5, lo: from + TAIL, hi: x - HEAD }; if (l.hi < l.lo) l.lo = l.hi = (l.hi + l.lo) / 2; if (from7(wait(l), l.y) < 7.5) score -= 30; for (let u = from; u < x; u++) score += (clear(u, y - 1) + clear(u, y + 1)) * 0.1; if (!best || score > best.score) best = { score, ...l }; from = x + 1; }
    for (let x = Math.floor(best.lo - TAIL); x < best.hi + HEAD; x++) { const i = Math.floor(best.y) * g.w + x; if (g.tiles[i] === 'x') g.tiles[i] = '.'; }
    t.x = wait(best); t.y = best.y; t.a = t.ta = 0; t.ai.lo = best.lo; t.ai.hi = best.hi; COUPLED.forEach((d, n) => add(t.x + d, t.y, n));
  } else {
    const crew = g.tanks.filter((q) => q.k === 'p'), put = [t], fits = [];
    for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) { const u = x + 0.5, v = y + 0.5; if (open(g, u, v, 0.55) && crew.every((q) => hypot(q.x - u, q.y - v) >= 8) && g.tanks.every((q) => hypot(q.x - u, q.y - v) > q.r + 1.4)) fits.push({ x: u, y: v, wide: (open(g, u, v, 1.3) ? 2 : 0) - (crew.some((q) => canSee(g, q.x, q.y, u, v)) ? 9 : 0) }); }
    for (let n = 0; n < 3 && fits.length; n++) { const near = (q) => min(7, ...put.map((o) => hypot(o.x - q.x, o.y - q.y))) + q.wide - hypot(q.x - t.x, q.y - t.y) * 0.12; fits.sort((a, c) => near(c) - near(a)); const q = fits.shift(); if (min(...put.map((o) => hypot(o.x - q.x, o.y - q.y))) < 2) break; put.push(q); add(q.x, q.y, n); }
  }
  g.events.length = seen;
}
