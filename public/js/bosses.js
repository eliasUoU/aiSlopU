// The boss fights: five that end a descent (v w y u z) and three on the way there (n armoured train, r coast battery, t two aces). Each is a script: a generator that acts for one step and yields, so a fight reads top to bottom.
// Rules shared by all: whatever can kill is announced ≥ 0.6 s ahead (st 1 glow, 'mark' circles, a fixed barrel), and every
// round of attacks ends in a weak moment ('crack'), when the boss stands still and each hit counts double.
// st: 0 none, 1 windup, 2 the model's own pose (v reloads, w charges, y close defence, u in its smoke, z burns).
// Parts (FOES[k].part: gun cars, pillboxes) are set up by muster(), laid and fired by the boss they belong to, and go down with it.
import { FOES } from './const.js';
import { castShell, canSee, spawnFoe, addShell, blast, lob, flame, mark as warn } from './sim.js';
import { HEAD, TAIL, COUPLED, SHELL } from './muster.js';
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
/** Calls up reserves, up to `cap` of its own alive. They drive in from the edge of the field, out of reach of the crew. */
function summon(b, list, cap) {
  const { c, g, t } = b, edge = (q) => min(q.x, q.y, g.w - q.x, g.h - q.y); let n = c.foes.filter((o) => o.ai.called === t.id).length;
  for (const k of list) {
    if (n >= cap) return; let at = null, far = 99;
    for (let i = 0; i < 24; i++) { const q = randomCell(c, g, t); if (q && edge(q) < far && open(g, q.x, q.y, 0.45) && c.players.every((p) => hypot(p.x - q.x, p.y - q.y) >= 5) && c.foes.every((o) => hypot(o.x - q.x, o.y - q.y) > o.r + 0.6)) { at = q; far = edge(q); } }
    const q = at && spawnFoe(g, k, at.x, at.y); if (q) { q.ai.called = t.id; n++; }
  }
}
/** One gap wide enough to drive through, never the same bearing twice. */
function ring(b, n, turn = b.g.rng() * TAU) {
  const gap = (b.g.rng() * n) | 0;
  for (let i = 0; i < n; i++) if (i !== gap) addShell(b.g, b.t, wrap(turn + i * TAU / n));
}

const scripts = {
  /** Maus: hardly moves, turns slowly, owns whatever line it looks down. Get out of the line, then punish the reload. */
  *v(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      const post = randomCell(b.c, g, t, t, 2, 6); // a few turns of the tracks to a new post, then it waits for a line
      if (n) yield* during(b, 2.2, () => { walk(b, post.x, post.y); out.aim = bearing(b); });
      yield* during(b, 2, () => {
        if (!m.eye || b.d > 9) walk(b, b.p.x, b.p.y); out.aim = bearing(b);
        return m.eye && n && abs(wrap(out.aim - t.ta)) < 0.2;
      });
      if (b.d < 3.4) { // too close: canister
        const a = t.ta = bearing(b); say(b, 'charge'); yield* windup(b, 0.7, () => { out.aim = a; });
        for (const q of [-2, -1, 0, 1, 2]) addShell(g, t, a + q * 0.24); yield* during(b, 0.6);
      } else if (m.eye) for (let i = by(b, 1, 2, 2); i > 0; i--) { // the 75 beside the great gun, either side of the line
        yield* windup(b, 0.65, () => { out.aim = bearing(b); });
        for (let q = 0; q < 3; q++) { addShell(g, t, leadAngle(b.c, g, t, b.p, 0.5) + (q - 1) * 0.16); yield* during(b, 0.16, () => { out.aim = bearing(b); }); }
      }
      if (t.phase && n % 3 === 0) { yield* windup(b, 0.8); summon(b, ['b', 'b'], 2); }
      if (t.phase < 2 || n % 2) yield* walkingFire(b); else yield* curtain(b);
      for (let shot = by(b, 1, 1, 2); shot > 0; shot--) {
        yield* greatShot(b, by(b, 0.95, 0.85, 0.75));
        t.st = 2; yield* during(b, shot > 1 ? 0.5 : 0.2);
      }
      yield* weak(b, by(b, 2.8, 2.5, 2.2), 2);
    }
  },

  /** KV-5: picks a line, lowers the ram, and cannot stop. Let the wall do it. */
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
        // Its mortars cover it while it backs out.
        for (let i = 0, k = by(b, 0, 2, 4); i < k; i++) bomb(b, b.p.x + (g.rng() - 0.5) * 5, b.p.y + (g.rng() - 0.5) * 5, 1.05, 1.1, i * 0.18);
        if (runs > 1) { say(b, 'crack'); yield* during(b, 0.45); }
      }
      yield* weak(b, by(b, 3, 2.8, 2.6));
    }
  },

  /** O-I: drives round the harbour, swings its turrets out and fires all round, then holds its ground behind a belt of charges. */
  *y(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      for (let i = 0; i < 2; i++) {
        yield* during(b, by(b, 2.2, 1.9, 1.6), () => { circle(b, 1); out.aim = t.ta + 0.02; });
        if (t.phase) for (let q = 0; q < t.phase + 1; q++) bomb(b, b.p.x + (q ? (g.rng() - 0.5) * 5 : 0), b.p.y + (q ? (g.rng() - 0.5) * 5 : 0), 1.15, 1.2, q * 0.3);
        yield* during(b, 4, () => { circle(b, 0.6); return t.shellsOut <= 5; });
        say(b, 'charge'); yield* windup(b, by(b, 1.05, 0.95, 0.85), () => { out.aim = t.ta + 0.4; });
        if (t.phase < 2) ring(b, by(b, 10, 12)); else { const a = g.rng() * TAU; ring(b, 8, a); yield* during(b, 0.75, () => { t.st = 1; }); t.st = 0; ring(b, 8, a + TAU / 16); }
      }
      if (t.phase && n % 2 === 0) summon(b, ['b', 'j'], 2);
      // Close defence: it stops, the ground round it is ranged in, and the main gun keeps whoever backs away busy until the charges go.
      const R = 3.3, hold = by(b, 2.1, 1.9, 1.8), s = g.t; let shots = by(b, 1, 2, 3);
      mark(b, t.x, t.y, R, hold); t.st = 2;
      yield* during(b, hold, () => { const u = (g.t - s) % 0.6; out.aim = leadAngle(b.c, g, t, b.p, 0.4); t.st = g.t - s > 0.6 ? 1 : 2; if (shots && g.t - s > 0.9 && u < b.dt * 1.5 && b.d > 3) { shots--; addShell(g, t, t.ta); } });
      t.st = 0; blast(g, t.x, t.y, R, t.id, 2);
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + n; g.events.push({ e: 'boom', x: t.x + cos(a) * 2.2, y: t.y + sin(a) * 2.2, r: 1 }); }
      yield* weak(b, by(b, 3, 2.7, 2.4));
      m.turn = -(m.turn ?? 1);
    }
  },

  /** IS-3: hides in its own smoke, comes at you unseen and breaks out behind a barrage. Keep moving, watch the marks, and make it come out where you were. */
  *u(b) {
    const { g, t } = b;
    for (let n = 0; ; n++) {
      say(b, 'burrow'); t.st = 1; yield* during(b, 0.6); t.st = 2;
      yield* during(b, 0.5, () => { t.under = min(1, t.under + b.dt * 2.2); }); t.under = 1;
      for (let holes = by(b, 1, 2, 3); holes > 0; holes--) {
        yield* during(b, 4, () => { // nobody sees which way it takes, so walls do not matter
          const x = b.p.x + b.p.vx * 0.5 - t.x, y = b.p.y + b.p.vy * 0.5 - t.y, l = hypot(x, y) || 1, v = by(b, 3.6, 4.1, 4.6) * b.dt;
          t.x = max(1, min(g.w - 1, t.x + x / l * min(l, v))); t.y = max(1, min(g.h - 1, t.y + y / l * min(l, v))); t.a = wrap(t.a + wrap(atan2(y, x) - t.a) * 0.1);
          return l < 0.5;
        });
        const i = snap(b.c, g, t.x, t.y, true), x1 = i % g.w + 0.5, y1 = ((i / g.w) | 0) + 0.5, hold = by(b, 1.3, 1.2, 1.15), x0 = t.x, y0 = t.y, s = g.t;
        mark(b, x1, y1, 1.7, hold); // breaks out exactly there
        yield* during(b, hold, () => { const u = min(1, (g.t - s) / hold * 2); t.x = lerp(x0, x1, u); t.y = lerp(y0, y1, u); });
        t.x = x1; t.y = y1; blast(g, x1, y1, 1.7, t.id, 2);
        if (holes > 1) { for (let q = 0; q < 3; q++) bomb(b, x1 + cos(q * 2.1 + n) * 3, y1 + sin(q * 2.1 + n) * 3, 1.15, 1.1); say(b, 'crack'); } // a feint: only the barrage came
      }
      t.under = 0; t.st = 0; say(b, 'surface');
      if (t.phase) summon(b, ['j', 'j'], 1);
      yield* weak(b, by(b, 3, 2.7, 2.4)); // blind in its own dust
      for (let i = 0; i < by(b, 1, 1, 2); i++) { // then the gun is swung across you, one way, as fast as it can be loaded
        yield* during(b, 1, () => { prowl(b, 4, 8, 0.5); out.aim = bearing(b); });
        const side = g.rng() < 0.5 ? 1 : -1, a = bearing(b) - side * 1.1, k = by(b, 7, 8, 9);
        yield* windup(b, 0.95, () => { t.ta = wrap(t.ta + wrap(a - t.ta) * 0.15); out.aim = a; });
        for (let q = 0; q < k; q++) { t.ta = wrap(a + side * 2.2 * q / (k - 1)); addShell(g, t, t.ta); yield* during(b, 0.16, () => { out.aim = t.ta; }); }
      }
    }
  },

  /** P.75: the only one that duels. Quick on its legs, dodges, and always follows one thing with another. */
  *z(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      if (t.phase && n % 2 === 0) { // calls up its escort
        yield* windup(b, 1, () => { out.aim = t.ta + 0.3; }); summon(b, by(b, [], ['b', 'j'], ['l', 'j', 'j']), by(b, 0, 2, 3));
      }
      for (let i = 0; i < by(b, 2, 3, 3); i++) {
        yield* during(b, by(b, 2, 1.8, 1.6), () => { prowl(b, 3.2, 5.5, 0.8, 0.5); out.aim = leadAngle(b.c, g, t, b.p, 0.5); });
        if (b.d < 3.8 && m.eye) yield* pour(b);
        else if (t.phase === 2 && i === 1) yield* noose(b);
        else if (t.phase && i === 1) { yield* windup(b, 0.6); for (let q = 0; q < 3; q++) { bomb(b, b.p.x + b.p.vx * 0.7 * q, b.p.y + b.p.vy * 0.7 * q, 1.1, 1.25); yield* during(b, 0.3, () => { prowl(b, 3, 6); }); } }
        else yield* volley(b);
      }
      yield* weak(b, by(b, 2.8, 2.6, 2.4)); // racks empty, barrels hot
    }
  },

  /**
   * Armoured train: one line, end to end. Its gun cars fire in turn, the engine's rails throw rockets, and at the whistle it runs the length of the line: off the rails.
   * It stands blowing off steam at the buffers. A gun car shot to pieces stays coupled on, and silent.
   */
  *n(b) {
    const { g, t, m } = b;
    for (let n = 0; ; n++) {
      for (let i = 0; i < 2; i++) { // rolls to where its guns bear
        const to = max(m.lo, min(m.hi, b.p.x + (i ? 1 : -1) * (1.5 + g.rng() * 2)));
        yield* during(b, by(b, 1.6, 1.4, 1.2), () => roll(b, to, 2.4));
        yield* salvo(b, by(b, 1, 1, 2), 2, to);
        yield* during(b, 0.35, () => roll(b, to, 2.4));
        if (i) yield* rockets(b, by(b, 2, 3, 4));
      }
      if (t.phase && n % 2 === 0) summon(b, ['b', 'j'], 2);
      for (let runs = by(b, 1, 1, 2); runs > 0; runs--) {
        const left = t.x > (m.lo + m.hi) / 2, end = left ? m.lo : m.hi, hold = by(b, 1.35, 1.25, 1.15), nose = left ? -TAIL : HEAD, from = t.x + nose, to = end + nose, dir = left ? -1 : 1;
        for (let x = from; (to - x) * dir > -0.1; x += 1.4 * dir) mark(b, x, t.y, 1, hold + abs(x - from) / 8);
        say(b, 'charge'); yield* windup(b, hold, () => { out.aim = left ? PI : 0; });
        t.st = 2; const guns = b.parts.filter((q) => !q.ai.out); let fire = 0.35; const s = g.t;
        for (let v = 2; !roll(b, end, v = min(8.5, v + b.dt * 14), true);) { // broadsides on the way
          if (g.t - s > fire) { fire += 0.75; for (const q of guns) if (!q.ai.out) { const a = b.p.y > t.y ? PI / 2 : -PI / 2; q.ai.aim = a; if (abs(wrap(q.ta - a)) < 0.5) addShell(g, q, a); } }
          yield;
        }
        t.st = 0; say(b, 'crack'); for (const q of guns) q.ai.aim = null; if (runs > 1) yield* during(b, 0.8);
      }
      yield* weak(b, by(b, 3.2, 2.9, 2.6));
    }
  },

  /** Coast battery: does not move. Pillboxes cross their fire, mortars search the ground row by row, and the 20 cm gun marks where it will strike. */
  *r(b) {
    const { g, t } = b;
    for (let n = 0; ; n++) {
      for (let i = 0; i < 2; i++) {
        if (!(yield* salvo(b, by(b, 1, 1, 2), by(b, 2, 2, 3)))) yield* rockets(b, by(b, 2, 3, 4));
        yield* during(b, 0.5, () => { out.aim = bearing(b); });
        yield* greatShot(b, by(b, 1.15, 1, 0.85)); t.st = 0; yield* during(b, 0.5, () => { out.aim = bearing(b); });
      }
      if (t.phase && n % 2 === 0) summon(b, by(b, [], ['b'], ['b', 'd']), 2); // through the gate
      if (n % 2 && t.phase) yield* noose(b); else yield* curtain(b);
      yield* during(b, 0.8, () => { out.aim = bearing(b); });
      yield* greatShot(b, by(b, 0.95, 0.85, 0.75));
      yield* weak(b, by(b, 3.2, 2.8, 2.5), 0); // ammunition lift up, shutters open
    }
  },

  /** Two aces. One holds the crew's eye from the front, the other goes round behind; then they change over. Alone, one does both, and faster. */
  *t(b) {
    const { g, t, m } = b, odd = +t.id.slice(1) % 2;
    for (;;) {
      const mate = b.c.foes.find((o) => o.k === 't' && o !== t), turn = Math.floor(g.t / 6), hunt = (turn + odd) % 2 === 0, lone = !mate;
      if (hunt) { // in front, at a distance, two rounds and a pause
        yield* during(b, lone ? 0.8 : 1.3, () => { prowl(b, 4.5, 7.5, 0.8, 0.45); out.aim = leadAngle(b.c, g, t, b.p, 0.4); });
        if (m.eye) { yield* windup(b, 0.7, () => { out.aim = leadAngle(b.c, g, t, b.p, 0.45); }); for (let i = by(b, 1, 2, 2); i > 0; i--) { addShell(g, t, t.ta); yield* during(b, 0.35, () => { out.aim = leadAngle(b.c, g, t, b.p, 0.3); }); } yield* during(b, lone ? 0.6 : 1.1, () => { prowl(b, 5, 8, 0.8, 0.45); }); }
      } else {
        if (t.phase && !(m.smoke > g.t)) { m.smoke = g.t + 7; for (let i = -1; i <= 1; i++) { const a = bearing(b) + i * 0.7; bomb(b, b.p.x - cos(a) * (0.4 + abs(i)), b.p.y - sin(a) * (0.4 + abs(i)), 1.05, 1.25, abs(i) * 0.25); } } // its loader's mortar covers the move
        const from = mate ?? { x: g.w - b.p.x, y: g.h - b.p.y }; // round to the side away from its partner
        yield* during(b, 3.4, () => { const a = atan2(b.p.y - from.y, b.p.x - from.x), i = snap(b.c, g, b.p.x + cos(a) * 4, b.p.y + sin(a) * 4, false), x = i % g.w + 0.5, y = ((i / g.w) | 0) + 0.5; walk(b, x, y, lone ? 1.25 : 1.1); out.aim = bearing(b); return m.eye && hypot(x - t.x, y - t.y) < 1.2; });
        if (!m.eye) continue;
        yield* windup(b, by(b, 0.8, 0.75, 0.7), () => { out.aim = leadAngle(b.c, g, t, b.p, 0.4); });
        for (const q of by(b, [0], [-0.14, 0.14], [-0.18, 0, 0.18])) addShell(g, t, t.ta + q);
        yield* weak(b, lone ? 1.7 : 2.2); // breech open
      }
      yield;
    }
  },
};

/** The great gun, v and r: the barrel stops, the place it will hit is marked, and only then does it speak. */
function* greatShot(b, hold) {
  const { g, t, m } = b;
  yield* during(b, 1.6, () => { out.aim = leadAngle(b.c, g, t, b.p, 0.6); return abs(wrap(out.aim - t.ta)) < 0.05; });
  const a = t.ta, end = castShell(g, t.x, t.y, a, 0, 40).at(-1), V = 14;
  mark(b, end.x, end.y, 1.7, hold + hypot(end.x - t.x, end.y - t.y) / V); say(b, 'charge');
  yield* windup(b, hold, () => { out.aim = a; });
  const s = addShell(g, t, a);
  if (s) { const k = V / hypot(s.vx, s.vy); s.vx *= k; s.vy *= k; s.b = 0; m.great = s; }
}
/** n, r: up to `many` of the parts that see the crew fire n rounds each, all laid at once. False when none of them does. */
function* salvo(b, many, n, to = null) {
  const { g, p } = b, guns = b.parts.filter((q) => !q.ai.out && !(q.stun > 0) && canSee(g, q.x, q.y, p.x, p.y)).sort((q, r) => (q.ai.shot ?? 0) - (r.ai.shot ?? 0)).slice(0, many), drive = () => to !== null && roll(b, to, 1.2);
  if (!guns.length) return false;
  const lay = (share) => { out.aim = bearing(b); for (const q of guns) q.ai.aim = leadAngle(b.c, g, q, b.p, share); drive(); };
  yield* during(b, 0.9, () => { lay(0.4); return guns.every((q) => abs(wrap(q.ai.aim - q.ta)) < 0.3); });
  yield* during(b, 0.75, () => { lay(0.4); for (const q of guns) q.st = q.ai.out ? 0 : 1; }); for (const q of guns) { q.st = 0; q.ai.shot = g.t; }
  for (let i = 0; i < n; i++) { for (const q of guns) if (q.alive && !q.ai.out) addShell(g, q, q.ta); yield* during(b, 0.3, () => lay(0.3)); }
  for (const q of guns) q.ai.aim = null; return true;
}
/** n, r: rockets or mortar bombs, the first on the crew, the rest where it is going and round about. */
function* rockets(b, k) {
  const { g, p } = b; yield* windup(b, 0.6, () => { out.aim = bearing(b); });
  for (let i = 0; i < k; i++) { const u = i < 3 ? i * 0.55 : 0, w = i < 3 ? 0 : 5; bomb(b, p.x + p.vx * u + (g.rng() - 0.5) * w, p.y + p.vy * u + (g.rng() - 0.5) * w, 1.25, 1.1); yield* during(b, 0.28); }
  yield* during(b, 0.5);
}
/** The whole train toward x at speed v. True when it is there. ram: whoever stands on the rails before it is dead, else it only shoves. */
function roll(b, x, v, ram = false) {
  const { g, t } = b, d = max(-v * b.dt, min(v * b.dt, x - t.x)); t.x += d;
  for (const q of b.parts) q.x = t.x + COUPLED[q.ai.n];
  if (ram) for (const p of b.c.players) if (p.alive && abs(p.y - t.y) < 0.8 && p.x > t.x - TAIL - 0.45 && p.x < t.x + HEAD + 0.45) blast(g, p.x, p.y, 0.3, t.id, 2);
  return abs(x - t.x) < 0.02;
}

/** A part's own mind is small: it lays its gun where it is told, falls silent when it is beaten, and does not outlive its boss. */
function part(c, g, t, dt) {
  const m = t.ai, boss = g.tanks.find((q) => q.id === m.mother); out.aim = m.aim ?? t.ta; if (m.out) out.aim = t.ta;
  if (!boss?.alive) { t.st = 0; m.end = (m.end ?? 0.25 + (m.n ?? 0) * 0.45) - dt; if (m.end <= 0 && !(t.mercy > 0)) blast(g, t.x, t.y, 0.5, '', 999); return; }
  if (t.k !== 'q') return;
  if (!m.out && t.hp <= SHELL) { m.out = true; t.phase = 2; t.st = 0; g.events.push({ e: 'boom', x: t.x, y: t.y, r: 1.4 }, { e: 'phase', id: t.id, phase: 2, x: t.x, y: t.y }); }
  if (m.out) t.hp = SHELL;
}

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
/** z: the flame projector sweeps across its front. Behind it is safe. */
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
/** z, r: a ring of rockets round you with one way out, and a last one for whoever stayed. */
function* noose(b) {
  const { p, g } = b, x = p.x, y = p.y, a = g.rng() * TAU;
  yield* windup(b, 0.6);
  for (let i = 0; i < 6; i++) if (i) bomb(b, x + cos(a + i * TAU / 6) * 2.7, y + sin(a + i * TAU / 6) * 2.7, 1.2, 1.15);
  bomb(b, x, y, 2.2, 1.6);
  yield* during(b, 0.8, () => { prowl(b, 4, 7); });
}

/** Health over FOES[k].hp (which createGame has already scaled to the crew): a fight should last one to two minutes. */
const TOUGH = { v: 3.8, w: 4.5, y: 5.4, u: 2.5, z: 1, n: 1.1, r: 3.4, t: 2.1 };
/** Share of its health a boss loses with each part that is knocked out. */
const LOSS = 0.1;

/** Common to all: keeps the script going, breaks it off when a third of the health is gone, pays out weak hits. */
function run(k, c, g, t, dt) {
  const m = t.ai;
  if (!m.b) t.hp = t.maxHp = Math.round(t.maxHp * TOUGH[k]);
  const b = m.b ??= { c, g, t, m, hp: t.hp, phase: 0 };
  b.dt = dt; b.p = m.near; b.d = hypot(b.p.x - t.x, b.p.y - t.y); t.under ??= 0;
  if (m.great?.dead) { blast(g, m.great.x, m.great.y, 1.7, t.id, 2); m.great = null; }
  if (m.weak && t.hp < b.hp && t.hp > 1) t.hp--;
  {
    b.parts = g.tanks.filter((q) => q.alive && q.ai.mother === t.id); const up = b.parts.filter((q) => !q.ai.out).length;
    if (up < (b.up ?? up)) { t.hp = max(1, t.hp - Math.round(t.maxHp * LOSS * (b.up - up))); const f = t.hp / t.maxHp, ph = f <= 1 / 3 ? 2 : f <= 2 / 3 ? 1 : 0; if (ph > t.phase) { t.phase = ph; g.events.push({ e: 'phase', id: t.id, phase: ph, x: t.x, y: t.y }); } }
    b.up = up;
  }
  b.hp = t.hp;
  if (t.phase !== b.phase) { // staggered: a breath for both sides, then the next movement begins
    b.phase = t.phase; t.under = 0; for (const q of b.parts) { q.st = 0; q.ai.aim = null; } b.run = (function* () { yield* weak(b, 1.4); yield* scripts[k](b); })();
  }
  (b.run ??= (function* () { yield* during(b, 3.2 - g.t); yield* scripts[k](b); })()).next(); // the crew gets its bearings first
}
export const bosses = { ...Object.fromEntries(Object.keys(scripts).map((k) => [k, (...a) => run(k, ...a)])), q: part, s: part };
