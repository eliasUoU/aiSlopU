// Foe minds. think(g, tank, dt) is called once per living foe per step and returns
// { mx, my, aim, fire, mine }. Fans, rings, volleys and summons are done here through sim exports.
import { FOES, TICK, BLAST_R, SHELL_R, MINE_FUSE, RAM } from './const.js';
import { castShell, canSee, spawnFoe, addShell, lob, flame, burst, HULL_TURN } from './sim.js';
import { bosses } from './bosses.js';

const LANE = 0.2; // half the width a Brander wants free before it: a shoulder may scrape past a corner
const STAND = 2; // seconds at the start of a fight
const PI = Math.PI, TAU = PI * 2;
export const wrap = (a) => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
export const lerp = (a, b, u) => a + (b - a) * u;

// react: seconds of sight before the first shot. err: aim error (rad). lead: share of target motion predicted.
// dodge: chance of noticing a given shell.
const MIND = {
  a: { react: 1.1,  err: 0.16, lead: 0,    dodge: 0 },
  b: { react: 0.7,  err: 0.15, lead: 0.1,  dodge: 0.3 },
  c: { react: 0.65, err: 0.07, lead: 0.75, dodge: 0.5 },
  d: { react: 0.5,  err: 0.16, lead: 0.35, dodge: 0.6 },
  e: { react: 0.5,  err: 0.09, lead: 0.4,  dodge: 0.5 },
  f: { react: 0.85, err: 0.17,  lead: 0.4,  dodge: 0 },
  g: { react: 0.45, err: 0.05, lead: 0.5,  dodge: 0 },
  h: { react: 0.5,  err: 0.12, lead: 0.5,  dodge: 0.8 },
  i: { react: 0.8,  err: 0.14, lead: 0.2,  dodge: 0.2 },
  j: { react: 0,    err: 0,    lead: 0,    dodge: 0.35 },
  k: { react: 0.8,  err: 0,    lead: 0.35, dodge: 0.2 },
  l: { react: 0.2,  err: 0,    lead: 0,    dodge: 0.45 },
  m: { react: 0.15, err: 0,    lead: 0,    dodge: 0.5 },
  v: { react: 0,    err: 0.05, lead: 0.5,  dodge: 0 },
  w: { react: 0,    err: 0.1,  lead: 0.4,  dodge: 0 },
  y: { react: 0,    err: 0.1,  lead: 0.3,  dodge: 0 },
  u: { react: 0,    err: 0.1,  lead: 0.4,  dodge: 0 },
  z: { react: 0.4,  err: 0.06, lead: 0.6,  dodge: 0.55 },
  n: { react: 0,    err: 0.1,  lead: 0.4,  dodge: 0 },
  q: { react: 0,    err: 0.09, lead: 0.4,  dodge: 0 },
  r: { react: 0,    err: 0.05, lead: 0.5,  dodge: 0 },
  s: { react: 0,    err: 0.09, lead: 0.4,  dodge: 0 },
  t: { react: 0,    err: 0.06, lead: 0.5,  dodge: 0.5 },
};

// ───────── shared per-game scratch ─────────
const CTX = new WeakMap();
/** Floor underfoot: '~' slows, 'i' slides. */
const kind = (g, i) => g.tiles[i];
const solid = (c) => c === '#' || c === 'H' || c === 'x' || c === 'o' || c === 'W' || c === 'D' || c === 'C';

function context(g) {
  let c = CTX.get(g);
  if (!c) CTX.set(g, c = { t: -1, rev: -1, players: [], marks: [], ghosts: {}, foes: [], fields: new Map(), last: 0, noise: null, casts: 0, hard: 0.65, rams: {} });
  if (c.rev !== g.tileRev) {
    c.rev = g.tileRev; c.fields.clear();
    c.free = grid(g, false); c.wide = grid(g, true);
    c.comp = label(g, c.free); c.compWide = label(g, c.wide);
  }
  if (c.t !== g.t) {
    c.t = g.t; c.casts = 14; c.hard = 1.3 * (g.depth ?? 0.5) + 0.25 * (1 + (g.depth ?? 0.5)) * ((g.crew ?? 1) - 1) + (g.wits ?? 0); // g.depth 0..1: how far down the campaign is
    c.players.length = c.foes.length = c.marks.length = 0;
    for (const t of g.tanks) {
      if (t.k !== 'p') { if (t.alive) c.foes.push(t); continue; }
      // Under a shroud or under the ground: foes hunt the place where the hull was last seen.
      const old = c.ghosts[t.id];
      if (t.alive && (t.cloak > 0.6 || t.under > 0.3)) c.marks.push(c.ghosts[t.id] ??= { id: t.id, k: 'p', x: t.x, y: t.y, vx: 0, vy: 0, ta: t.ta, r: t.r, alive: true, ghost: true });
      else { if (old) { old.alive = false; delete c.ghosts[t.id]; } if (t.alive) { c.players.push(t); c.marks.push(t); } }
    }
    let top = c.last;
    for (const s of g.shells) if (s.id > c.last) { // a new shell is a sound someone made
      if (s.id > top) top = s.id;
      if (s.owner[0] === 'p') c.noise = { x: s.x, y: s.y, t: g.t };
    }
    c.last = top;
  }
  return c;
}
/** 1 where a hull centre may stand; `wide` leaves room for a boss. */
function grid(g, wide) {
  const { w, h, tiles } = g, f = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let ok = !solid(tiles[y * w + x]);
    if (ok && wide) for (let v = y - 1; v <= y + 1 && ok; v++) for (let u = x - 1; u <= x + 1; u++)
      if (u < 0 || v < 0 || u >= w || v >= h || solid(tiles[v * w + u])) { ok = false; break; }
    f[y * w + x] = ok ? 1 : 0;
  }
  return f;
}
const Q = new Int16Array(1024);
function spread(g, free, from, out, d) { // plain flood fill
  const { w, h } = g; let a = 0, b = 0;
  Q[b++] = from; out[from] = d;
  while (a < b) {
    const i = Q[a++], x = i % w, y = (i / w) | 0;
    if (x > 0 && free[i - 1] && out[i - 1] < 0) { out[i - 1] = d; Q[b++] = i - 1; }
    if (x < w - 1 && free[i + 1] && out[i + 1] < 0) { out[i + 1] = d; Q[b++] = i + 1; }
    if (y > 0 && free[i - w] && out[i - w] < 0) { out[i - w] = d; Q[b++] = i - w; }
    if (y < h - 1 && free[i + w] && out[i + w] < 0) { out[i + w] = d; Q[b++] = i + w; }
  }
}
/** Route lengths to one cell; a cell of water, mud or snow counts double, so a short way round on dry ground wins. */
function drive(g, free, from, out) {
  const { w, h } = g, rings = [[from]]; out[from] = 0;
  for (let d = 0; d < rings.length; d++) for (const i of rings[d] ?? []) {
    if (out[i] !== d) continue;
    const x = i % w, y = (i / w) | 0;
    const go = (j) => { const n = d + (kind(g, j) === '~' ? 2 : 1); if (free[j] && (out[j] < 0 || out[j] > n)) { out[j] = n; (rings[n] ??= []).push(j); } };
    if (x > 0) go(i - 1); if (x < w - 1) go(i + 1); if (y > 0) go(i - w); if (y < h - 1) go(i + w);
  }
}
function label(g, free) {
  const out = new Int16Array(free.length).fill(-1); let n = 0;
  for (let i = 0; i < free.length; i++) if (free[i] && out[i] < 0) spread(g, free, i, out, n++);
  return out;
}
function field(c, g, cell, wide) {
  const key = wide ? cell + 1000 : cell;
  let f = c.fields.get(key);
  if (!f) {
    if (c.fields.size > 40) c.fields.delete(c.fields.keys().next().value);
    f = new Int16Array(g.w * g.h).fill(-1);
    drive(g, wide ? c.wide : c.free, cell, f);
    c.fields.set(key, f);
  }
  return f;
}
const cellAt = (g, x, y) => Math.max(0, Math.min(g.h - 1, y | 0)) * g.w + Math.max(0, Math.min(g.w - 1, x | 0));
/** Nearest usable cell to (x,y), optionally within one connected region. */
export function snap(c, g, x, y, wide, region = -1) {
  const free = wide ? c.wide : c.free, comp = wide ? c.compWide : c.comp;
  let i = cellAt(g, x, y);
  if (free[i] && (region < 0 || comp[i] === region)) return i;
  let best = -1, bd = 1e9;
  for (i = 0; i < free.length; i++) if (free[i] && (region < 0 || comp[i] === region)) {
    const d = (i % g.w + 0.5 - x) ** 2 + (((i / g.w) | 0) + 0.5 - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
export function open(g, x, y, r) { // can a hull of radius r stand here?
  if (x < r || y < r || x > g.w - r || y > g.h - r) return false;
  for (let cy = (y - r) | 0; cy <= ((y + r) | 0); cy++) for (let cx = (x - r) | 0; cx <= ((x + r) | 0); cx++)
    if (solid(g.tiles[cy * g.w + cx])) return false;
  return true;
}
export function roomy(g, x0, y0, x1, y1, r) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.3);
  for (let i = 1; i <= n; i++) if (!open(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r)) return false;
  return true;
}
/** Would a straight line cut across water that both of its ends are clear of? */
function wades(g, x0, y0, x1, y1) {
  if (kind(g, cellAt(g, x0, y0)) === '~' || kind(g, cellAt(g, x1, y1)) === '~') return false;
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5);
  for (let i = 1; i < n; i++) if (kind(g, cellAt(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) === '~') return true;
  return false;
}

// ───────── driving ─────────
export const go = { x: 0, y: 0 };
/** Unit direction along the shortest route to (gx,gy) into `go`; returns remaining route length, 0 when there, -1 if none. */
export function route(c, g, t, gx, gy) {
  const m = t.ai, wide = t.r > 0.6;
  go.x = go.y = 0;
  const here = snap(c, g, t.x, t.y, wide);
  if (here < 0) return -1;
  const comp = wide ? c.compWide : c.comp, goal = snap(c, g, gx, gy, wide, comp[here]);
  if (goal < 0) return -1;
  const f = field(c, g, goal, wide), w = g.w, left = f[here];
  if (left <= 0) {
    const dx = goal % w + 0.5 - t.x, dy = ((goal / w) | 0) + 0.5 - t.y, d = Math.hypot(dx, dy);
    if (d > 0.15) { go.x = dx / d; go.y = dy / d; }
    return 0;
  }
  if (m.wg !== goal || !(m.wt > g.t) || Math.hypot(m.wx - t.x, m.wy - t.y) < 0.2) {
    let i = here, bx = here % w + 0.5, by = ((here / w) | 0) + 0.5;
    const r = Math.min(t.r + 0.03, 0.88);
    for (let n = 0; n < 5 && f[i] > 0; n++) { // walk downhill, keep the farthest point in a clear straight line
      let nx = i;
      for (const k of m.flip ? [w, -w, 1, -1] : [1, -1, w, -w]) {
        const j = i + k;
        if (j < 0 || j >= f.length || (k === 1 && j % w === 0) || (k === -1 && i % w === 0)) continue;
        if (f[j] >= 0 && f[j] < f[nx]) nx = j;
      }
      i = nx;
      const x = i % w + 0.5, y = ((i / w) | 0) + 0.5;
      if (n > 0 && (!roomy(g, t.x, t.y, x, y, r) || wades(g, t.x, t.y, x, y))) break;
      if (n === 0 && !roomy(g, t.x, t.y, x, y, r)) break; // recentre on the current cell first
      bx = x; by = y;
    }
    m.wx = bx; m.wy = by; m.wg = goal; m.wt = g.t + 0.2;
  }
  const dx = m.wx - t.x, dy = m.wy - t.y, d = Math.hypot(dx, dy) || 1;
  go.x = dx / d; go.y = dy / d;
  return left;
}
export function randomCell(c, g, t, near = null, lo = 0, hi = 99) {
  const wide = t.r > 0.6, free = wide ? c.wide : c.free, comp = wide ? c.compWide : c.comp;
  const here = snap(c, g, t.x, t.y, wide); let pick = here;
  for (let n = 0; n < 24; n++) {
    const i = (g.rng() * free.length) | 0;
    if (!free[i] || comp[i] !== comp[here]) continue;
    pick = i;
    if (!near) break;
    const d = Math.hypot(i % g.w + 0.5 - near.x, ((i / g.w) | 0) + 0.5 - near.y);
    if (d >= lo && d <= hi) break;
  }
  return { x: pick % g.w + 0.5, y: ((pick / g.w) | 0) + 0.5 };
}

/** Adjusts a wanted direction for shells, mines, crowding and dead ends. */
export function steer(c, g, t, mx, my, dt, skill) {
  const m = t.ai;
  // Shells: the soonest one that will pass through us, if this mind noticed it.
  let soon = 0.85, tx = 0, ty = 0, threat = false;
  if (!FOES[t.k].boss) skill = Math.min(0.9, skill * lerp(0.75, 1.5, c.hard)); // the deeper down, the more they notice
  if (skill > 0) for (const s of g.shells) {
    if (s.owner[0] !== 'p' && !(s.owner === t.id && s.turned)) continue;
    const rx = t.x - s.x, ry = t.y - s.y, v2 = s.vx * s.vx + s.vy * s.vy, u = (rx * s.vx + ry * s.vy) / v2;
    if (u <= 0 || u >= soon) continue;
    const ox = rx - s.vx * u, oy = ry - s.vy * u;
    if (ox * ox + oy * oy > (t.r + SHELL_R + 0.22) ** 2) continue;
    const slot = s.id & 15;
    if (m.rid?.[slot] !== s.id) { (m.rid ??= [])[slot] = s.id; (m.roll ??= [])[slot] = g.rng() < skill ? g.t + 0.14 : Infinity; }
    if (g.t < m.roll[slot]) continue;
    soon = u; threat = true;
    const v = Math.sqrt(v2); let px = -s.vy / v, py = s.vx / v;
    if (px * ox + py * oy < 0) { px = -px; py = -py; }
    if (!open(g, t.x + px * 0.7, t.y + py * 0.7, t.r * 0.9)) { px = -px; py = -py; if (!open(g, t.x + px * 0.7, t.y + py * 0.7, t.r * 0.9)) threat = false; }
    tx = px; ty = py;
  }
  if (threat) { mx = tx; my = ty; }
  // Mines: everybody's kill, so give every one a berth, and run from the lit ones.
  let danger = false;
  if (t.k !== 'j') for (const q of g.mines) {
    const dx = t.x - q.x, dy = t.y - q.y, d = Math.hypot(dx, dy) || 0.01;
    const lit = q.hot || q.t > MINE_FUSE - 2.6, reach = BLAST_R + (lit ? 0.7 : 0.35) + t.r - 0.42;
    if (d > reach) continue;
    danger = true;
    const k = lit ? 3 : 1.5 * (1 - d / reach) + 0.8;
    let ax = dx / d, ay = dy / d;
    if (d < 0.1) { ax = Math.cos(t.a); ay = Math.sin(t.a); }
    const into = mx * ax + my * ay;
    if (into < 0) { mx -= ax * into; my -= ay * into; }
    mx += ax * k; my += ay * k;
  }
  for (const o of c.foes) if (o !== t) {
    const dx = t.x - o.x, dy = t.y - o.y, reach = t.r + o.r + 0.55;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
    const d = Math.hypot(dx, dy) || 0.01;
    if (d < reach && (mx || my)) { const k = 1.1 * (1 - d / reach); mx += dx / d * k - dy / d * k * 0.5; my += dy / d * k + dx / d * k * 0.5; }
  }
  let l = Math.hypot(mx, my);
  if (l > 1) { mx /= l; my /= l; l = 1; }
  // When the summed push runs into stone, turn along it.
  if (danger && l > 0.3 && !open(g, t.x + mx / l * 0.5, t.y + my / l * 0.5, t.r * 0.9)) {
    for (const q of [0.7, -0.7, 1.4, -1.4]) {
      const ca = Math.cos(q), sa = Math.sin(q), nx = (mx * ca - my * sa) / l, ny = (mx * sa + my * ca) / l;
      if (open(g, t.x + nx * 0.5, t.y + ny * 0.5, t.r * 0.9)) { mx = nx; my = ny; break; }
    }
  }
  // Wedged: shake loose with a random heading.
  m.push = (m.push ?? 0) + (l > 0.3 ? dt : 0);
  if (!(m.chk > g.t)) {
    if (m.push > 0.8 && Math.hypot(t.x - m.ox, t.y - m.oy) < FOES[t.k].speed * 0.12) {
      const p = randomCell(c, g, t, t, 1, 3), a = Math.atan2(p.y - t.y, p.x - t.x);
      m.ux = Math.cos(a); m.uy = Math.sin(a); m.ut = g.t + 0.5; m.goal = null; m.flip = !m.flip;
    }
    m.chk = g.t + 1; m.push = 0; m.ox = t.x; m.oy = t.y;
  }
  if (m.ut > g.t && !threat) { mx = m.ux; my = m.uy; }
  out.mx = mx; out.my = my;
}

// ───────── shooting ─────────
const RECKLESS = 1.6; // cells
function segDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const u = l2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0;
  return Math.hypot(a.x + dx * u - px, a.y + dy * u - py);
}
/** What a shell fired now would meet first: 1 a player, -1 a friend or ourselves, 0 nothing. */
export function verdict(c, g, t, ang, slack, range = 20, shift = 0) {
  const d = FOES[t.k], path = castShell(g, t.x, t.y, ang, d.bounces, range), wild = g.ff === 'full'; // then nobody minds a comrade who is not right before the muzzle
  let gone = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]; let first = 1e9, what = 0;
    for (const o of c.foes) {
      if (o === t ? i === 1 || d.boss : wild && Math.hypot(o.x - t.x, o.y - t.y) > RECKLESS) continue;
      if (segDist(o.x, o.y, a, b) < o.r + SHELL_R + 0.12) { const q = Math.hypot(o.x - a.x, o.y - a.y); if (q < first) { first = q; what = -1; } }
    }
    for (const p of c.players) {
      const q = Math.hypot(p.x - a.x, p.y - a.y), k = shift * Math.min(1.2, (gone + q) / d.shellSpeed);
      if (q < first && segDist(p.x + p.vx * k, p.y + p.vy * k, a, b) < p.r + slack) { first = q; what = 1; }
    }
    if (what) return what;
    gone += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return 0;
}
/** Keeps track of the nearest player and the nearest one in sight. */
function perceive(c, g, t, dt) {
  const m = t.ai;
  if (!(m.look > g.t)) {
    m.look = g.t + 0.1; m.near = m.eye = null;
    let nd = 1e9, ed = 1e9;
    for (const p of c.marks) {
      const d = Math.hypot(p.x - t.x, p.y - t.y) + (p.ghost ? 3 : 0);
      if (d < nd) { nd = d; m.near = p; }
      const e = d + (Math.abs(wrap(Math.atan2(t.y - p.y, t.x - p.x) - p.a)) < 0.8 ? 1.5 : 0); // of two in sight rather the one that shows its flank
      if (!p.ghost && e < ed && canSee(g, t.x, t.y, p.x, p.y)) { ed = e; m.eye = p; }
    }
  }
  if (m.near && !m.near.alive) { m.look = 0; m.near = c.marks[0]; m.eye = null; }
  if (m.eye && c.ghosts[m.eye.id]) m.eye = null;
  m.seen = m.eye ? Math.min(3, (m.seen ?? 0) + dt) : Math.max(0, (m.seen ?? 0) - dt * 2);
  if (m.eye) { m.lx = m.eye.x; m.ly = m.eye.y; m.lt = g.t; }
}
export function reroll(c, g, t) { t.ai.err = (g.rng() + g.rng() - 1) * MIND[t.k].err * lerp(2, 0.95, c.hard); }
export function leadAngle(c, g, t, p, share) {
  if (t.ai.err === undefined) reroll(c, g, t);
  const u = Math.min(1.3, Math.hypot(p.x - t.x, p.y - t.y) / ((FOES[t.k].shellSpeed || 5) * g.push)) * share;
  return Math.atan2(p.y + p.vy * u - t.y, p.x + p.vx * u - t.x) + t.ai.err;
}
/** Tracks the visible player and fires when ready. Returns true while it has a target. */
function gun(c, g, t) {
  const m = t.ai, k = MIND[t.k], p = m.eye;
  if (!p) return false;
  out.aim = leadAngle(c, g, t, p, k.lead * lerp(0.7, 1.1, c.hard));
  if (t.cd <= 0 && m.seen > k.react * lerp(1.6, 0.95, c.hard) && Math.abs(wrap(out.aim - t.ta)) < 0.06 && !(m.hold > g.t)) {
    if (verdict(c, g, t, t.ta, 0.9, 20, k.lead) === 1) { out.fire = true; reroll(c, g, t); }
    else m.hold = g.t + 0.15;
  }
  return true;
}
/** Looks for a bouncing line onto a player, a few angles per step. Returns an angle or null. */
export function bankSearch(c, g, t, tries) {
  const m = t.ai;
  while (tries-- > 0 && c.casts > 0) {
    c.casts--;
    m.sw = ((m.sw ?? g.rng() * TAU) + 2.399963) % TAU;
    const a = m.sw + (g.rng() - 0.5) * 0.2;
    if (verdict(c, g, t, a, 0.05, 24, MIND[t.k].lead) === 1) return wrap(a);
  }
  return null;
}
/** Deeper down, foes that have fired step out of sight to reload instead of standing in the open. Sets `go`; false when there is nowhere near or no need. */
function duck(c, g, t) {
  const m = t.ai, p = m.near;
  if (c.hard < 0.35 || t.cd < 0.4) { m.den = null; return false; }
  if (!m.den) {
    if (!m.eye || t.cd < 0.8 || m.tried > g.t) return false;
    let best = 4.5; m.tried = g.t + 0.6;
    for (let n = 0; n < 8; n++) {
      const q = randomCell(c, g, t, t, 0.8, 3.5), d = Math.hypot(q.x - t.x, q.y - t.y);
      if (d < best && !canSee(g, q.x, q.y, p.x, p.y) && Math.hypot(q.x - p.x, q.y - p.y) > 2) { best = d; m.den = q; }
    }
    if (!m.den) return false;
  }
  if (at(t, m.den)) go.x = go.y = 0; else route(c, g, t, m.den.x, m.den.y);
  return true;
}
const heading = (t) => (out.mx || out.my ? Math.atan2(out.my, out.mx) : t.a);
/** Barrel idles toward the last place a player was seen, else ahead with a slow swing. */
function idleAim(g, t) {
  const m = t.ai;
  out.aim = m.lt > g.t - 3 ? Math.atan2(m.ly - t.y, m.lx - t.x) : heading(t) + Math.sin(g.t * 0.9 + t.id.length + t.x) * 0.5;
}
export const at = (t, p) => !p || Math.hypot(p.x - t.x, p.y - t.y) < 0.6;

/** Standing still: the hull turns its front to p, a little askew so that shells meet the plate at an angle. */
function present(t, p) {
  if (Math.hypot(out.mx, out.my) > 0.05 || !p) return;
  const d = wrap(Math.atan2(p.y - t.y, p.x - t.x) + 0.45 * (t.ai.skew ??= t.x + t.y & 1 ? 1 : -1) - t.a), a = t.a + Math.max(-1.4, Math.min(1.4, d));
  out.mx = Math.cos(a) * 0.04; out.my = Math.sin(a) * 0.04;
}

// ───────── one mind per foe ─────────
const minds = {
  a(c, g, t) { // Husk: swings about its post until something has stood in view a while
    const m = t.ai;
    m.home ??= t.a; m.ph ??= g.rng() * TAU;
    if (m.seen > 0.35 && gun(c, g, t)) return;
    out.aim = m.lt > g.t - 2 ? Math.atan2(m.ly - t.y, m.lx - t.x) : m.home + Math.sin(g.t * 0.45 + m.ph) * 1.1;
  },
  b(c, g, t, dt) { // Pilgrim: goes to see what made that noise
    const m = t.ai, n = c.noise;
    if (n && n.t !== m.heard && n.t < g.t - 0.35) { m.heard = n.t; m.goal = { x: n.x, y: n.y }; m.until = g.t + 14; }
    if (at(t, m.goal) || g.t > m.until) {
      if (m.rest === undefined || m.goal) { m.goal = null; m.rest = g.t + 0.5 + g.rng() * 1.2; }
      if (g.t > m.rest) { m.goal = randomCell(c, g, t, g.rng() < 0.4 + 0.3 * c.hard ? m.near : null, 2, 7); m.until = g.t + 14; m.rest = undefined; }
    }
    const hides = duck(c, g, t);
    if (!hides) { if (m.goal) route(c, g, t, m.goal.x, m.goal.y); else go.x = go.y = 0; }
    const slow = !hides && m.eye && Math.hypot(m.eye.x - t.x, m.eye.y - t.y) < 4 ? 0.3 : 1;
    steer(c, g, t, go.x * slow, go.y * slow, dt, MIND.b.dodge); present(t, m.eye);
    if (!gun(c, g, t)) idleAim(g, t);
  },
  c(c, g, t, dt) { // Lancer: finds a long line, holds it, backs off when crowded
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y);
    if (!m.goal || g.t > m.until || (d < 4.5 && !m.flee) || at(t, m.goal)) {
      m.flee = d < 4.5;
      if (!m.flee && m.eye && d > 5.5 && m.goal && g.t < (m.stay ??= g.t + 1.5 + g.rng())) m.until = g.t + 0.3;
      else {
        m.stay = undefined; let best = -1e9;
        for (let n = 0; n < 7; n++) {
          const q = randomCell(c, g, t, p, 5.5, 13), e = Math.hypot(q.x - p.x, q.y - p.y);
          let v = -Math.abs(e - 8) - 0.35 * Math.hypot(q.x - t.x, q.y - t.y) + (canSee(g, q.x, q.y, p.x, p.y) ? 5 : 0);
          if (m.flee && (q.x - t.x) * (p.x - t.x) + (q.y - t.y) * (p.y - t.y) > 0) v -= 6;
          for (const o of c.foes) if (o !== t && Math.hypot(o.x - q.x, o.y - q.y) < 2.5) v -= 2;
          if (v > best) { best = v; m.goal = q; }
        }
        m.until = g.t + 2.5 + g.rng();
      }
    }
    m.wait = m.eye && t.cd < 0.35 ? (m.wait ?? 0) + dt : 0;
    const aiming = m.eye && t.cd < 0.35 && d > 4.5 && m.wait % 4 < 2.5; // plants itself to shoot; no shot to be had, moves on
    if (aiming || !duck(c, g, t)) { if (!at(t, m.goal) && !aiming) route(c, g, t, m.goal.x, m.goal.y); else go.x = go.y = 0; }
    steer(c, g, t, go.x, go.y, dt, MIND.c.dodge); present(t, m.eye);
    if (!gun(c, g, t)) idleAim(g, t);
    t.st = aiming && m.seen > 0.2 && t.cd < 0.3 ? 1 : 0;
  },
  d(c, g, t, dt) { // Sexton: always on the way somewhere else
    const m = t.ai;
    if (at(t, m.goal) || g.t > m.until) { m.goal = randomCell(c, g, t, g.rng() < 0.55 ? m.near : t, 4, 10); m.until = g.t + 7; }
    route(c, g, t, m.goal.x, m.goal.y);
    steer(c, g, t, go.x, go.y, dt, MIND.d.dodge);
    if (!gun(c, g, t)) idleAim(g, t);
    m.dig ??= g.t + 2 + g.rng() * 2;
    if (g.t > m.dig && Math.hypot(t.vx, t.vy) > 1.6 && t.minesOut < FOES.d.mines) {
      m.dig = g.t + 0.3;
      const clear = !g.mines.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < 3) &&
        !c.foes.some((o) => o !== t && Math.hypot(o.x - t.x, o.y - t.y) < BLAST_R + 1) &&
        roomy(g, t.x, t.y, t.x + t.vx * 0.9, t.y + t.vy * 0.9, t.r);
      if (clear) { out.mine = true; m.dig = g.t + lerp(5, 3, c.hard) + g.rng() * 2.5; }
    }
  },
  e(c, g, t, dt) { // Cantor: steps up, inhales, sings three
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y);
    if (m.sing) {
      out.mx = Math.cos(t.a) * 0.01; out.my = Math.sin(t.a) * 0.01;
      t.st = 1; out.aim = m.sa;
      if (g.t > m.sing) {
        const w = lerp(0.3, 0.2, c.hard);
        if (verdict(c, g, t, t.ta, 1.2) >= 0) for (const q of [-w, 0, w]) if (addShell(g, t, t.ta + q)) m.sung = g.t;
        reroll(c, g, t); m.sing = 0; t.st = 0; t.cd = Math.max(t.cd, m.sung === g.t ? 0 : 0.6);
      }
      return;
    }
    if (duck(c, g, t)) ; // breathes in behind something
    else if (m.eye && d < 6) { // hold the note, drifting sideways
      if (!(m.flank > g.t)) { m.flank = g.t + 1.6; m.side = g.rng() < 0.5 ? 1 : -1; }
      const k = d < 3.5 ? -0.8 : 0.1, ux = (p.x - t.x) / d, uy = (p.y - t.y) / d;
      go.x = ux * k - uy * m.side * 0.7; go.y = uy * k + ux * m.side * 0.7;
    } else route(c, g, t, p.x, p.y);
    steer(c, g, t, go.x, go.y, dt, MIND.e.dodge);
    if (!m.eye) return idleAim(g, t);
    out.aim = leadAngle(c, g, t, m.eye, MIND.e.lead);
    if (t.cd <= 0 && !t.shellsOut && m.seen > 0.4 && Math.abs(wrap(out.aim - t.ta)) < 0.12 && verdict(c, g, t, t.ta, 1.2) === 1) { m.sing = g.t + lerp(0.6, 0.42, c.hard); m.sa = out.aim; }
  },
  f(c, g, t, dt) { // Bulwark: plate first, always
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y);
    m.facing = false;
    if (!(t.plate > 0)) return minds.b(c, g, t, dt); // plate gone: it wanders like any other hull
    // It turns to where you were a moment ago, so circling it gets you round the plate.
    if (!(m.mark > g.t)) { m.mark = g.t + lerp(1.0, 0.7, c.hard); m.fa = Math.atan2(p.y - t.y, p.x - t.x); }
    const off = Math.abs(wrap(m.fa - t.a));
    const left = route(c, g, t, p.x, p.y);
    // Sees you over water but has to walk round: it faces you for a moment, then marches and shows its side.
    const round = d > 3.2 && Math.abs(wrap(Math.atan2(go.y, go.x) - m.fa)) > 0.45;
    if (round && !(m.march > g.t - 1)) m.march = g.t + (left > d + 2.5 ? 2.2 : 1);
    m.turning = !!m.eye && !(round && m.march > g.t) && (d < 3.2 || off > (m.turning ? 0.12 : 0.55));
    m.facing = !!m.eye && !(round && m.march > g.t);
    if (!m.turning) steer(c, g, t, go.x, go.y, dt, 0);
    else steer(c, g, t, 0, 0, dt, 0); // still backs off from mines
    if (Math.hypot(out.mx, out.my) < 0.05) { out.mx = Math.cos(m.fa) * 0.02; out.my = Math.sin(m.fa) * 0.02; }
    if (!gun(c, g, t)) idleAim(g, t);
    if (out.fire) t.ai.hold = g.t + lerp(3.4, 2.3, c.hard);
  },
  g(c, g, t) { // Augur: works the angles until one reaches you
    const m = t.ai;
    if (m.plan != null) {
      out.aim = m.plan;
      t.st = 1;
      if (g.t > m.when && t.cd <= 0 && Math.abs(wrap(m.plan - t.ta)) < 0.04) {
        if (verdict(c, g, t, t.ta, 0.45, 24, MIND.g.lead) === 1) out.fire = true;
        m.plan = null; t.st = 0; m.next = g.t + 0.3;
      } else if (g.t > m.when + 2.5) { m.plan = null; t.st = 0; }
      return;
    }
    m.home ??= t.a;
    out.aim = m.lt > g.t - 3 ? Math.atan2(m.ly - t.y, m.lx - t.x) : m.home + Math.sin(g.t * 0.7 + t.x) * 1.4;
    if (t.cd > 0.7 || g.t < (m.next ?? 1.5)) return;
    const a = bankSearch(c, g, t, 5);
    if (a !== null) {
      reroll(c, g, t); m.plan = a + m.err; m.when = g.t + lerp(0.75, 0.45, c.hard);
    }
  },
  h(c, g, t, dt) { // Shade: circles round behind, shows itself only to shoot
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y);
    if (t.shellsOut && t.cd > 1.2 && !(m.slip > g.t)) { m.slip = g.t + 1.6; m.goal = randomCell(c, g, t, p, 5, 9); }
    if (!m.goal || (!(m.slip > g.t) && (at(t, m.goal) || !(m.until > g.t)))) {
      let best = -1e9; m.until = g.t + 1.1;
      for (let n = 0; n < 6; n++) { // somewhere close that the player's barrel is not pointing at
        const q = p.ta + PI + (g.rng() - 0.5) * 2.6, r = 3 + g.rng() * 2, x = p.x + Math.cos(q) * r, y = p.y + Math.sin(q) * r;
        if (!open(g, x, y, t.r)) continue;
        const v = (canSee(g, x, y, p.x, p.y) ? 3 : 0) - 0.4 * Math.hypot(x - t.x, y - t.y) + Math.abs(wrap(Math.atan2(y - p.y, x - p.x) - p.ta));
        if (v > best) { best = v; m.goal = { x, y }; }
      }
      if (best === -1e9) m.goal = randomCell(c, g, t, p, 2, 6);
    }
    route(c, g, t, m.goal.x, m.goal.y);
    steer(c, g, t, go.x, go.y, dt, MIND.h.dodge);
    if (m.eye && d < 7.5 && !(m.slip > g.t)) gun(c, g, t); else idleAim(g, t);
  },
  i(c, g, t, dt) { // Ossuary: keeps back and keeps hatching
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y);
    if (m.lay) {
      t.st = 1; out.mx = out.my = 0; out.aim = t.ta;
      if (g.t > m.lay) {
        m.lay = 0; t.st = 0; m.nextLay = g.t + lerp(6.5, 4.5, c.hard);
        for (let n = 0; n < 8; n++) {
          const a = t.a + PI + (n % 2 ? 1 : -1) * n * 0.4, x = t.x + Math.cos(a) * 0.95, y = t.y + Math.sin(a) * 0.95;
          if (!open(g, x, y, 0.32)) continue;
          const q = spawnFoe(g, 'j', x, y);
          if (q) q.ai.mother = t.id;
          break;
        }
      }
      return;
    }
    m.nextLay ??= g.t + 2.5;
    if (g.t > m.nextLay) {
      let brood = 0; for (const o of c.foes) if (o.ai.mother === t.id) brood++;
      if (brood < FOES.i.brood) m.lay = g.t + 0.9; else m.nextLay = g.t + 1;
    }
    if (at(t, m.goal) || !(m.until > g.t)) { m.goal = randomCell(c, g, t, p, 6, 12); m.until = g.t + 8; }
    if (d < 4) { go.x = (t.x - p.x) / d; go.y = (t.y - p.y) / d; } else if (!duck(c, g, t)) route(c, g, t, m.goal.x, m.goal.y);
    steer(c, g, t, go.x, go.y, dt, MIND.i.dodge);
    if (!gun(c, g, t)) idleAim(g, t);
  },
  j(c, g, t, dt) { // Mite: straight at you, weaving a little
    const m = t.ai, p = m.near;
    m.ph ??= g.rng() * TAU; m.wake ??= g.t + (t.id[0] === 'm' ? 0.5 : 1 + g.rng());
    if (g.t < m.wake) return;
    const left = route(c, g, t, p.x, p.y);
    if (left <= 1 && m.eye) { const d = Math.hypot(p.x - t.x, p.y - t.y) || 1; go.x = (p.x - t.x) / d; go.y = (p.y - t.y) / d; }
    else if (left < 0) return;
    const w = left > 2 && m.eye ? Math.sin(g.t * 5 + m.ph) * 0.45 : 0;
    steer(c, g, t, go.x - go.y * w, go.y + go.x * w, dt, left > 2 ? MIND.j.dodge : 0);
    out.aim = heading(t);
  },
  k(c, g, t, dt) { // Howitzer: far back, behind something, and never needs to see you
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y);
    if (m.load) { // barrel up, planted
      t.st = 1; out.aim = m.sa;
      if (g.t < m.load) return;
      const u = 1.25, k = MIND.k.lead * u, q = lerp(1.3, 0.7, c.hard);
      lob(g, { x: t.x, y: t.y, t: u, r: 1.2, owner: t.id, dmg: 1,
        x2: Math.max(0.5, Math.min(g.w - 0.5, p.x + p.vx * k + (g.rng() - 0.5) * 2 * q)), y2: Math.max(0.5, Math.min(g.h - 0.5, p.y + p.vy * k + (g.rng() - 0.5) * 2 * q)) });
      m.load = t.st = 0; t.cd = FOES.k.cooldown * g.haste * lerp(1.2, 0.95, c.hard) + g.rng() * 0.6;
      return;
    }
    if (!m.goal || at(t, m.goal) || !(m.until > g.t)) {
      m.until = g.t + 6; let best = -1e9;
      for (let n = 0; n < 6; n++) {
        const q = randomCell(c, g, t, p, 7, 15), v = Math.min(10, Math.hypot(q.x - p.x, q.y - p.y)) - 0.5 * Math.hypot(q.x - t.x, q.y - t.y) - (canSee(g, q.x, q.y, p.x, p.y) ? 3 : 0);
        if (v > best) { best = v; m.goal = q; }
      }
    }
    route(c, g, t, m.goal.x, m.goal.y);
    steer(c, g, t, go.x, go.y, dt, MIND.k.dodge);
    out.aim = Math.atan2(p.y - t.y, p.x - t.x);
    if (t.cd <= 0 && d > 3.2 && d < 17) { m.load = g.t + 0.7; m.sa = out.aim; } // too close, it can only run
  },
  l(c, g, t, dt) { // Stoker: gets near, opens the fire door, burns, stands back to stoke
    const m = t.ai, p = m.near, d = Math.hypot(p.x - t.x, p.y - t.y) || 1, R = 2.7;
    if (m.lit) {
      const on = g.t > m.lit;
      out.aim = t.ta + Math.max(-1, Math.min(1, wrap(Math.atan2(p.y - t.y, p.x - t.x) - t.ta) * 4)) * (on ? 0.6 : 1.6) * dt; // slow enough to walk round
      t.st = on ? 2 : 1;
      if (on) flame(g, { x: t.x, y: t.y, a: t.ta, r: R, arc: 0.38, owner: t.id, id: t.id });
      if (g.t > m.lit + 1) { m.lit = t.st = 0; t.cd = FOES.l.cooldown * g.haste; }
      return;
    }
    if (t.cd > 0.4 && d < 4) { // stoking: backs away, sidling
      if (!(m.flank > g.t)) { m.flank = g.t + 1.5; m.side = g.rng() < 0.5 ? 1 : -1; }
      const ux = (t.x - p.x) / d, uy = (t.y - p.y) / d; go.x = ux * 0.8 - uy * m.side * 0.6; go.y = uy * 0.8 + ux * m.side * 0.6;
    } else route(c, g, t, p.x, p.y);
    steer(c, g, t, go.x, go.y, dt, MIND.l.dodge);
    out.aim = m.eye ? Math.atan2(p.y - t.y, p.x - t.x) : heading(t);
    if (t.cd <= 0 && m.eye && m.seen > MIND.l.react && d < R - 0.3 && Math.abs(wrap(out.aim - t.ta)) < 0.3) m.lit = g.t + 0.65;
  },
  m(c, g, t, dt) { // Brander: lies in wait behind something, winds up, runs straight, and is spent either way
    const m = t.ai, ahead = (off) => { out.mx = Math.cos(t.a + off); out.my = Math.sin(t.a + off); };
    out.aim = t.a;
    if (t.st === 3) { if ((m.fuse -= dt) <= 0) burst(g, t); return; } // stranded: the fuse burns down where it lies
    if (t.st === 2) {
      const p = m.prey, v = Math.hypot(t.vx, t.vy) * TICK / dt, wet = kind(g, cellAt(g, t.x, t.y)) === '~' ? 0.6 : 1;
      m.run += dt;
      if (m.run > 0.3 && v < 0.55 * RAM.v * wet * (1 - t.slow) || m.run > RAM.run) { t.st = 3; m.fuse = RAM.strand; g.events.push({ e: 'crack', x: t.x, y: t.y, k: 'm', id: t.id }); return; }
      const off = p?.alive && !c.ghosts[p.id] ? wrap(Math.atan2(p.y - t.y, p.x - t.x) - t.a) : 0;
      ahead(Math.abs(off) < 1.1 ? Math.max(-0.3, Math.min(0.3, off)) : 0); // once past, it does not come round again
      out.speed = RAM.v / FOES.m.speed * Math.min(1, 0.35 + m.run * 3); out.turn = RAM.turn / HULL_TURN.m;
      return;
    }
    const p = t.st === 1 ? m.prey : m.eye ?? m.near, d = Math.hypot(p.x - t.x, p.y - t.y), off = wrap(Math.atan2(p.y - t.y, p.x - t.x) - t.a);
    if (t.st === 1) {
      if (!p.alive || t.jam > 0) { t.st = 0; t.cd = 1.5; return; }
      m.fuse -= dt;
      if (m.fuse > 0.16 && !c.ghosts[p.id] && Math.abs(off) < 2) { out.mx = Math.cos(t.a + Math.max(-1.2, Math.min(1.2, off))) * 0.02; out.my = Math.sin(t.a + Math.max(-1.2, Math.min(1.2, off))) * 0.02; }
      if (m.fuse > 0 || g.t < (c.rams[p.id] ?? -9) + RAM.gap) return;
      c.rams[p.id] = g.t; t.st = 2; m.run = 0;
      g.events.push({ e: 'charge', x: t.x, y: t.y, k: 'm', id: t.id });
      return;
    }
    // A clear lane, nobody of its own in it, and no other Brander on the same errand.
    if (m.eye && m.seen > MIND.m.react && t.cd <= 0 && !(t.jam > 0) && d > RAM.near && d < RAM.far && !(m.try > g.t)) {
      m.try = g.t + 0.1;
      const wind = lerp(RAM.wind[0], RAM.wind[1], Math.min(1, c.hard)), taken = c.foes.some((o) => o !== t && o.k === 'm' && o.st === 1 && o.ai.prey === p);
      if (Math.abs(off) < 0.9 && !taken && g.t + wind >= (c.rams[p.id] ?? -9) + RAM.gap && roomy(g, t.x, t.y, p.x, p.y, LANE) &&
        !c.foes.some((o) => o !== t && segDist(o.x, o.y, t, p) < o.r + t.r + 0.25)) {
        t.st = 1; m.prey = p; m.fuse = wind; m.goal = null;
        g.events.push({ e: 'fuse', x: t.x, y: t.y, t: wind, k: 'm', id: t.id });
        return;
      }
    }
    // Between charges: a short wait out of sight, then by the shortest way to where the lane is clear.
    if (m.eye && !m.hunt) { m.hunt = true; m.until = g.t + 3; } // seen anyway
    if (m.hunt ? g.t > m.until && !m.eye : g.t > (m.until ??= g.t + g.rng() * 1.5)) {
      m.hunt = !m.hunt; m.goal = null; m.until = g.t + (m.hunt ? 5 + g.rng() * 3 : lerp(2.4, 1, c.hard) + g.rng());
      if (!m.hunt) for (let n = 0, best = 1e9; n < 8; n++) {
        const q = randomCell(c, g, t, t, 0, 4), e = Math.hypot(q.x - t.x, q.y - t.y) + (canSee(g, q.x, q.y, p.x, p.y) ? 9 : 0);
        if (e < best) { best = e; m.goal = q; }
      }
    }
    go.x = go.y = 0;
    if (m.eye && Math.abs(off) >= 0.9 && d < RAM.far && roomy(g, t.x, t.y, p.x, p.y, LANE)) { go.x = (p.x - t.x) / d; go.y = (p.y - t.y) / d; } // brings its bow round
    else if (m.hunt) { if (d > 2) route(c, g, t, p.x, p.y); } else if (!at(t, m.goal)) route(c, g, t, m.goal.x, m.goal.y);
    steer(c, g, t, go.x, go.y, dt, MIND.m.dodge);
  },
};

export const out = { mx: 0, my: 0, aim: 0, fire: false, mine: false, speed: 1, turn: 1 };
/** Decide one foe's step. The returned object is reused; read it before the next call. */
export function think(g, t, dt = TICK) {
  const c = context(g);
  out.mx = out.my = 0; out.aim = t.ta; out.fire = out.mine = false; out.speed = out.turn = 1;
  const mind = minds[t.k] ?? bosses[t.k];
  if (!mind) return out;
  perceive(c, g, t, dt);
  if (!t.ai.near) { t.st = 0; return out; } // nobody left to hate
  if (g.t < STAND && !t.born && t.k !== 'j' && !FOES[t.k].boss) { idleAim(g, t); return out; } // nobody drives into the crew's sight before it has looked round
  mind(c, g, t, dt);
  if (kind(g, cellAt(g, t.x, t.y)) === 'i' && out.speed === 1 && (out.mx || out.my)) { // on ice: steer against the slide
    const v = FOES[t.k].speed || 1, k = Math.hypot(out.mx, out.my), x = out.mx * 1.4 - t.vx / v * 0.4, y = out.my * 1.4 - t.vy / v * 0.4, l = Math.hypot(x, y) || 1;
    out.mx = x / l * k; out.my = y / l * k;
  }
  return out;
}
