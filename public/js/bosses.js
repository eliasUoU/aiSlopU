// The five boss fights. Each is a script: a generator that acts for one step and yields, so a fight reads top to bottom.
// Rules shared by all: whatever can kill is announced ≥ 0.6 s ahead (st 1 glow, 'mark' circles, a fixed barrel), and every
// round of attacks ends in a weak moment ('crack'), when the boss stands still and each hit counts double.
// st: 0 none, 1 windup, 2 the model's own pose (v reloads, w charges, y and u are under, z burns).
import { FOES } from './const.js';
import { castShell, canSee, spawnFoe, addShell, blast, lob, flame, mark as warn } from './sim.js';
import { go, out, at, wrap, lerp, route, steer, open, snap, randomCell, leadAngle, bankSearch } from './ai.js';

const PI = Math.PI, TAU = PI * 2, { cos, sin, hypot, atan2, min, max, abs } = Math;

// ───────── pieces the scripts are made of. b = { c, g, t, m, dt, p: nearest player, d: how far } ─────────
const say = (b, e, o) => b.g.events.push({ e, x: b.t.x, y: b.t.y, k: b.t.k, id: b.t.id, ...o });
const mark = (b, x, y, r, t) => warn(b.g, x, y, r, t);
const bearing = (b) => atan2(b.p.y - b.t.y, b.p.x - b.t.x);
const by = (b, ...v) => v[b.t.phase];
/** Runs fn every step for s seconds, or until it returns true. */
function* during(b, s, fn) { for (const end = b.g.t + s; b.g.t < end;) { if (fn?.() === true) return true; yield; } return false; }
function* windup(b, s, fn) { b.t.st = 1; yield* during(b, s, fn); b.t.st = 0; }
/** The opening: no attack, no turret, double damage. */
function* weak(b, s, st = 0) { b.t.st = st; b.m.weak = true; say(b, 'crack'); yield* during(b, s, () => { out.aim = b.t.ta; }); b.m.weak = false; b.t.st = 0; }
function walk(b, x, y, speed = 1) { const left = route(b.c, b.g, b.t, x, y); steer(b.c, b.g, b.t, go.x * speed, go.y * speed, b.dt, 0); return left; }
/** Keeps between near and far of the player, sidling the rest of the time. */
function prowl(b, near, far, side = 0.7, dodge = 0) {
  const { g, t, m, p, d } = b;
  if (d > far || !m.eye) route(b.c, g, t, p.x, p.y);
  else {
    if (!(m.flank > g.t)) { m.flank = g.t + 1.5 + g.rng(); m.side = g.rng() < 0.5 ? 1 : -1; }
    const k = d < near ? -0.8 : 0.1, ux = (p.x - t.x) / (d || 1), uy = (p.y - t.y) / (d || 1);
    go.x = ux * k - uy * m.side * side; go.y = uy * k + ux * m.side * side;
  }
  steer(b.c, g, t, go.x, go.y, b.dt, dodge);
}
const bomb = (b, x, y, t, r, h = 0) => lob(b.g, { x: b.t.x, y: b.t.y, x2: max(0.4, min(b.g.w - 0.4, x)), y2: max(0.4, min(b.g.h - 0.4, y)), t: t + h, r, owner: b.t.id, dmg: 2 });
/** Calls helpers up to `cap` of its own alive. They appear beside it, never in a player's lap. */
function summon(b, list, cap) {
  const { c, g, t } = b; let n = c.foes.filter((o) => o.ai.mother === t.id).length;
  for (const k of list) for (let i = 0, a = g.rng() * TAU; n < cap && i < 12; i++, a += 0.7) {
    const x = t.x + cos(a) * 1.7, y = t.y + sin(a) * 1.7;
    if (!open(g, x, y, 0.45) || c.players.some((p) => hypot(p.x - x, p.y - y) < 3)) continue;
    const q = spawnFoe(g, k, x, y); if (q) { q.ai.mother = t.id; n++; } break;
  }
}
/** One gap wide enough to drive through, never the same bearing twice. */
function ring(b, n, turn = b.g.rng() * TAU) {
  const gap = (b.g.rng() * n) | 0;
  for (let i = 0; i < n; i++) if (i !== gap) addShell(b.g, b.t, wrap(turn + i * TAU / n));
}

const scripts = {
  /** Chancel Gun: hardly moves, turns slowly, owns whatever line it looks down. Get out of the line, then punish the reload. */
  *v(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      const post = randomCell(b.c, g, t, t, 2, 6); // a few turns of the tracks to a new post, then it waits for a line
      if (n) yield* during(b, 2.2, () => { walk(b, post.x, post.y); out.aim = bearing(b); });
      yield* during(b, 2, () => {
        if (!m.eye || b.d > 9) walk(b, b.p.x, b.p.y); out.aim = bearing(b);
        return m.eye && n && abs(wrap(out.aim - t.ta)) < 0.2;
      });
      if (b.d < 3.4) { // too close to the chapel: grapeshot
        const a = t.ta = bearing(b); say(b, 'charge'); yield* windup(b, 0.7, () => { out.aim = a; });
        for (const q of [-2, -1, 0, 1, 2]) addShell(g, t, a + q * 0.24); yield* during(b, 0.6);
      } else if (m.eye) for (let i = by(b, 1, 2, 2); i > 0; i--) { // the choir: small guns in the chapel windows, either side of the line
        yield* windup(b, 0.65, () => { out.aim = bearing(b); });
        for (let q = 0; q < 3; q++) { addShell(g, t, leadAngle(b.c, g, t, b.p, 0.5) + (q - 1) * 0.16); yield* during(b, 0.16, () => { out.aim = bearing(b); }); }
      }
      if (t.phase && n % 3 === 0) { say(b, 'toll'); yield* windup(b, 0.8); summon(b, ['b', 'b'], 2); }
      if (t.phase < 2 || n % 2) yield* walkingFire(b); else yield* curtain(b);
      for (let shot = by(b, 1, 1, 2); shot > 0; shot--) {
        yield* during(b, 1.6, () => { out.aim = leadAngle(b.c, g, t, b.p, 0.6); return abs(wrap(out.aim - t.ta)) < 0.05; });
        // The barrel stops, the place it will hit is marked, and only then does it speak.
        const a = t.ta, end = castShell(g, t.x, t.y, a, 0, 40).at(-1), V = 14, hold = by(b, 0.95, 0.85, 0.75);
        mark(b, end.x, end.y, 1.7, hold + hypot(end.x - t.x, end.y - t.y) / V); say(b, 'charge');
        yield* windup(b, hold, () => { out.aim = a; });
        const s = addShell(g, t, a);
        if (s) { const k = V / hypot(s.vx, s.vy); s.vx *= k; s.vy *= k; s.b = 0; m.great = s; }
        t.st = 2; yield* during(b, shot > 1 ? 0.5 : 0.2);
      }
      yield* weak(b, by(b, 2.8, 2.5, 2.2), 2);
    }
  },

  /** Mother Avalanche: picks a line, lowers the plough, and cannot stop. Let the wall do it. */
  *w(b) {
    const { g, t } = b;
    for (let n = 0; ; n++) {
      for (let i = 0; i < 2; i++) { // a slow circle, with a pair of shells at the end of it
        yield* during(b, 1.1, () => { prowl(b, 4, 9); out.aim = bearing(b); });
        let a = 0; yield* windup(b, 0.65, () => { a ||= leadAngle(b.c, g, t, b.p, 0.4); out.aim = a; });
        for (const q of by(b, [-0.09, 0.09], [-0.09, 0.09], [-0.3, 0, 0.3])) addShell(g, t, t.ta + q);
      }
      if (t.phase && n % 2) summon(b, ['j', 'j'], 2);
      for (let runs = by(b, 1, 2, 3), first = true; runs > 0; runs--, first = false) {
        t.st = 1; yield* during(b, 1.6, () => { const q = wrap(bearing(b) - t.a); t.a = wrap(t.a + max(-1, min(1, q / 2.4 / b.dt)) * 2.4 * b.dt); out.aim = t.a; return abs(q) < 0.03; });
        const a = t.a, hold = first ? 1.2 : 1.1; let len = 0;
        while (len < 26 && open(g, t.x + cos(a) * (len + 0.2), t.y + sin(a) * (len + 0.2), t.r * 0.9)) len += 0.2;
        for (let u = 1.2; u < len + 0.9; u += 1.5) mark(b, t.x + cos(a) * u, t.y + sin(a) * u, 1.35, hold + u / 9);
        say(b, 'charge', { a }); yield* windup(b, hold, () => { t.a = a; out.aim = a; });
        yield* charge(b, a);
        // The wall answers: ice comes down round the crew.
        for (let i = 0, k = by(b, 0, 2, 4); i < k; i++) bomb(b, b.p.x + (g.rng() - 0.5) * 5, b.p.y + (g.rng() - 0.5) * 5, 1.05, 1.1, i * 0.18);
        if (runs > 1) { say(b, 'crack'); yield* during(b, 0.45); }
      }
      yield* weak(b, by(b, 3, 2.8, 2.6));
    }
  },

  /** Drowned Bell: rides round the harbour tolling rings, then goes down and drags the water after it. */
  *y(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      for (let i = 0; i < 2; i++) {
        yield* during(b, by(b, 2.2, 1.9, 1.6), () => { circle(b, 1); out.aim = t.ta + 0.02; });
        if (t.phase) for (let q = 0; q < t.phase + 1; q++) bomb(b, b.p.x + (q ? (g.rng() - 0.5) * 5 : 0), b.p.y + (q ? (g.rng() - 0.5) * 5 : 0), 1.15, 1.2, q * 0.3);
        yield* during(b, 4, () => { circle(b, 0.6); return t.shellsOut <= 5; });
        yield* windup(b, by(b, 1.05, 0.95, 0.85), () => { out.aim = t.ta + 0.4; });
        say(b, 'toll');
        if (t.phase < 2) ring(b, by(b, 10, 12)); else { const a = g.rng() * TAU; ring(b, 8, a); yield* during(b, 0.75, () => { t.st = 1; }); t.st = 0; say(b, 'toll'); ring(b, 8, a + TAU / 16); }
      }
      if (t.phase && n % 2 === 0) summon(b, ['b', 'j'], 2);
      // Undertow: under it goes; swim against the pull until it bursts out.
      const R = 3.3, hold = by(b, 2.1, 1.9, 1.8);
      say(b, 'burrow'); mark(b, t.x, t.y, R, hold); t.st = 2;
      yield* during(b, hold, () => { t.under = min(1, t.under + b.dt * 3); drag(b, 8, by(b, 0.9, 1.1, 1.25)); });
      t.under = 0; t.st = 0; say(b, 'surface'); blast(g, t.x, t.y, R, t.id, 2);
      yield* weak(b, by(b, 3, 2.7, 2.4));
      m.turn = -(m.turn ?? 1);
    }
  },

  /** The Buried Qasr: hunts from below. Keep moving, watch the ground, and make it come up where you were. */
  *u(b) {
    const { g, t } = b;
    for (let n = 0; ; n++) {
      say(b, 'burrow'); t.st = 1; yield* during(b, 0.6); t.st = 2;
      yield* during(b, 0.5, () => { t.under = min(1, t.under + b.dt * 2.2); }); t.under = 1;
      for (let holes = by(b, 1, 2, 3); holes > 0; holes--) {
        yield* during(b, 4, () => { // walls do not matter down there
          const x = b.p.x + b.p.vx * 0.5 - t.x, y = b.p.y + b.p.vy * 0.5 - t.y, l = hypot(x, y) || 1, v = by(b, 3.6, 4.1, 4.6) * b.dt;
          t.x = max(1, min(g.w - 1, t.x + x / l * min(l, v))); t.y = max(1, min(g.h - 1, t.y + y / l * min(l, v))); t.a = wrap(t.a + wrap(atan2(y, x) - t.a) * 0.1);
          return l < 0.5;
        });
        const i = snap(b.c, g, t.x, t.y, true), x1 = i % g.w + 0.5, y1 = ((i / g.w) | 0) + 0.5, hold = by(b, 1.3, 1.2, 1.15), x0 = t.x, y0 = t.y, s = g.t;
        mark(b, x1, y1, 1.7, hold); // comes up exactly there
        yield* during(b, hold, () => { const u = min(1, (g.t - s) / hold * 2); t.x = lerp(x0, x1, u); t.y = lerp(y0, y1, u); });
        t.x = x1; t.y = y1; blast(g, x1, y1, 1.7, t.id, 2);
        if (holes > 1) { for (let q = 0; q < 3; q++) bomb(b, x1 + cos(q * 2.1 + n) * 3, y1 + sin(q * 2.1 + n) * 3, 1.15, 1.1); say(b, 'crack'); } // a feint: only the ground broke
      }
      t.under = 0; t.st = 0; say(b, 'surface');
      if (t.phase) summon(b, ['j', 'j'], by(b, 0, 1, 2));
      yield* weak(b, by(b, 3, 2.7, 2.4)); // the drum is choked with salt
      for (let i = 0; i < by(b, 1, 1, 2); i++) { // then it clears its throat: a hose of shells swung across you, one way
        yield* during(b, 1, () => { prowl(b, 4, 8, 0.5); out.aim = bearing(b); });
        const side = g.rng() < 0.5 ? 1 : -1, a = bearing(b) - side * 1.1, k = by(b, 7, 8, 9);
        yield* windup(b, 0.95, () => { t.ta = wrap(t.ta + wrap(a - t.ta) * 0.15); out.aim = a; });
        for (let q = 0; q < k; q++) { t.ta = wrap(a + side * 2.2 * q / (k - 1)); addShell(g, t, t.ta); yield* during(b, 0.16, () => { out.aim = t.ta; }); }
      }
    }
  },

  /** Pyre Regent: the only one that duels. Quick on its legs, dodges, and always follows one thing with another. */
  *z(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      if (t.phase && n % 2 === 0) { // calls the court
        yield* windup(b, 1, () => { out.aim = t.ta + 0.3; }); say(b, 'toll'); summon(b, by(b, [], ['b', 'j'], ['l', 'j', 'j']), by(b, 0, 2, 3));
      }
      for (let i = 0; i < by(b, 2, 3, 3); i++) {
        yield* during(b, by(b, 2, 1.8, 1.6), () => { prowl(b, 3.2, 5.5, 0.8, 0.5); out.aim = leadAngle(b.c, g, t, b.p, 0.5); });
        if (b.d < 3.8 && m.eye) yield* pour(b);
        else if (t.phase === 2 && i === 1) yield* noose(b);
        else if (t.phase && i === 1) { yield* windup(b, 0.6); for (let q = 0; q < 3; q++) { bomb(b, b.p.x + b.p.vx * 0.7 * q, b.p.y + b.p.vy * 0.7 * q, 1.1, 1.25); yield* during(b, 0.3, () => { prowl(b, 3, 6); }); } }
        else yield* volley(b);
      }
      yield* weak(b, by(b, 2.8, 2.6, 2.4)); // the crucible is empty
    }
  },
};

/** v: bombs walk from the gun out to you and one step past. */
function* walkingFire(b) {
  const { t, p } = b, k = by(b, 3, 4, 5), a = bearing(b), d = b.d;
  yield* windup(b, 0.6, () => { out.aim = a; });
  for (let i = 0; i < k; i++) { const u = d + (i - k + 2) * 1.9; if (u > 1.5) bomb(b, t.x + cos(a) * u, t.y + sin(a) * u, 1.1, 1.25); yield* during(b, 0.3, () => { out.aim = bearing(b); }); }
  if (t.phase) bomb(b, p.x, p.y, 1.2, 1.25);
}
/** v: a curtain of bombs crosses the ground row by row, with one door in it. */
function* curtain(b) {
  const { g, t, p } = b, s = p.x > t.x ? 1 : -1, x0 = p.x - s * 3.2, y0 = p.y, door = y0 + (g.rng() < 0.5 ? -1 : 1) * 2.4;
  yield* windup(b, 0.7);
  for (let i = 0; i < 4; i++) {
    for (let q = -2; q <= 2; q++) { const y = y0 + q * 2.4; if (abs(y - door) > 1 && y > 0 && y < g.h) bomb(b, x0 + s * i * 2.1, y, 1.3, 1.25); }
    yield* during(b, 0.75, () => { out.aim = bearing(b); });
  }
}
/** w: straight ahead until something holds. Whoever is under the plough is dead; crates are not something. */
function* charge(b, a) {
  const { g, t } = b; t.st = 2;
  for (let v = 2, still = 0; still < 3;) {
    v = min(9, v + b.dt * 16); const x = t.x, y = t.y;
    if (!open(g, x + cos(a) * 0.5, y + sin(a) * 0.5, t.r * 0.9)) for (let q = -1; q <= 1; q++) { const cx = (x + cos(a + q * 0.6) * 1.3) | 0, cy = (y + sin(a + q * 0.6) * 1.3) | 0; if (g.tiles[cy * g.w + cx] === 'x') blast(g, cx + 0.5, cy + 0.5, 0.35, t.id, 2); }
    out.mx = cos(a); out.my = sin(a); out.speed = v / FOES.w.speed; out.turn = 0; out.aim = a;
    for (const p of b.c.players) if (p.alive && hypot(p.x - t.x, p.y - t.y) < t.r + p.r + 0.12 && cos(atan2(p.y - t.y, p.x - t.x) - a) > 0) blast(g, p.x, p.y, 0.3, t.id, 2);
    yield;
    still = hypot(t.x - x, t.y - y) < v * b.dt * 0.3 ? still + 1 : 0;
  }
  t.st = 0; say(b, 'crack');
}
/** y: round the middle of the map at a steady distance from it. */
function circle(b, speed) {
  const { g, t, m } = b, a = atan2((t.y - g.h / 2) * 1.6, t.x - g.w / 2) + (m.turn ?? 1) * 0.75;
  walk(b, g.w / 2 + cos(a) * 6.5, g.h / 2 + sin(a) * 4, speed);
}
/** y: everyone within reach slides toward it, but slower than any hull drives. */
function drag(b, reach, v) {
  const { g, t, m } = b;
  for (const p of b.c.players) {
    const dx = t.x - p.x, dy = t.y - p.y, d = hypot(dx, dy); if (d > reach || d < 1.4 || !p.alive) continue;
    const x = p.x + dx / d * v * b.dt, y = p.y + dy / d * v * b.dt;
    if (open(g, x, p.y, p.r)) p.x = x; if (open(g, p.x, y, p.r)) p.y = y;
    if (!(m.wake > g.t)) { m.wake = g.t + 0.4; b.g.events.push({ e: 'pull', x: p.x, y: p.y, x2: t.x, y2: t.y, id: p.id }); }
  }
}
/** z: tips the crucible and sweeps fire across its front. Behind it is safe. */
function* pour(b) {
  const { g, t } = b, side = g.rng() < 0.5 ? 1 : -1, a = bearing(b), R = 3.9;
  yield* windup(b, 0.75, () => { t.ta = wrap(t.ta + wrap(a - side * 0.9 - t.ta) * 0.12); out.aim = t.ta; });
  t.st = 2; const s = g.t;
  yield* during(b, 1.1, () => { t.ta = out.aim = wrap(a + side * (-0.9 + 1.8 * (g.t - s) / 1.1)); flame(g, { x: t.x, y: t.y, a: t.ta, r: R, arc: 0.36, owner: t.id, id: t.id }); });
  t.st = 0; yield* during(b, 0.5);
}
/** z: three or four quick shells down one line; round the corner if you hide, a fan to close when it is angry. */
function* volley(b) {
  const { g, t, m } = b; let a = null;
  if (!m.eye) { yield* during(b, 1.2, () => { prowl(b, 3, 6); a = bankSearch(b.c, g, t, 4); return a !== null; }); if (a === null) return; }
  const banked = a !== null;
  yield* windup(b, banked ? 0.95 : 0.75, () => { out.aim = banked ? a : leadAngle(b.c, g, t, b.p, 0.4); });
  for (let i = by(b, 3, 3, 4); i > 0; i--) { t.ai.err = undefined; addShell(g, t, t.ta); yield* during(b, 0.28, () => { out.aim = banked ? a : leadAngle(b.c, g, t, b.p, 0.25); }); }
  if (t.phase === 2) for (const q of [-0.35, 0.35]) addShell(g, t, t.ta + q);
}
/** z: a noose of firebombs round you with one way out, and a last one for whoever stayed. */
function* noose(b) {
  const { p, g } = b, x = p.x, y = p.y, a = g.rng() * TAU;
  yield* windup(b, 0.6);
  for (let i = 0; i < 6; i++) if (i) bomb(b, x + cos(a + i * TAU / 6) * 2.7, y + sin(a + i * TAU / 6) * 2.7, 1.2, 1.15);
  bomb(b, x, y, 2.2, 1.6);
  yield* during(b, 0.8, () => { prowl(b, 4, 7); });
}

/** Health over FOES[k].hp (which createGame has already scaled to the crew): a fight should last one to two minutes. */
const TOUGH = { v: 3, w: 4.5, y: 5.4, u: 2.5, z: 1.4 };

/** Common to all five: keeps the script going, breaks it off when a third of the health is gone, pays out weak hits. */
function run(k, c, g, t, dt) {
  const m = t.ai;
  if (!m.b) t.hp = t.maxHp = Math.round(t.maxHp * TOUGH[k]);
  const b = m.b ??= { c, g, t, m, hp: t.hp, phase: 0 };
  b.dt = dt; b.p = m.near; b.d = hypot(b.p.x - t.x, b.p.y - t.y); t.under ??= 0;
  if (m.great?.dead) { blast(g, m.great.x, m.great.y, 1.7, t.id, 2); m.great = null; }
  if (m.weak && t.hp < b.hp && t.hp > 1) t.hp--;
  b.hp = t.hp;
  if (t.phase !== b.phase) { // staggered: a breath for both sides, then the next movement begins
    b.phase = t.phase; t.under = 0; b.run = (function* () { yield* weak(b, 1.4); yield* scripts[k](b); })();
  }
  (b.run ??= (function* () { yield* during(b, 3.2 - g.t); yield* scripts[k](b); })()).next(); // the crew gets its bearings first
}
export const bosses = Object.fromEntries(Object.keys(scripts).map((k) => [k, (...a) => run(k, ...a)]));
