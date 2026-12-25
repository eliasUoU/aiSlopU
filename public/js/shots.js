// Everything the arms do on screen: trails, muzzles and marks of the guns, fire, bombs, chains, passive arms and class abilities.
// It owns no draw call but one (the bombs): the rest goes through the particle, shard and glyph pools of fx.js, all of fixed size.
// Colour rule: fire, smoke, dust and steel, nothing else. A crew's tracers burn amber with a shade of its livery, a foe's burn red.
import * as THREE from 'three';
import { FOES, LIVERY, TANK_R, SKILLS, HOUND, BEE } from './const.js';
import { GUNS, PASSIVES, ITEMS } from './items.js';
import { bombGeometry } from './models.js';
import { ironMaterial } from './kit.js';
import { statsOf } from './rogue.js';
import { dronePos } from './drones.js';

const { sin, cos, random, min, max, PI, hypot, abs, floor, atan2 } = Math, TAU = PI * 2, S = 1.15; // S: how large a crew's hull is drawn
const rnd = (a, b) => a + (b - a) * random(), lin = h => new THREE.Color(h), fin = (v, d = 0) => Number.isFinite(v) ? v : d;
const idx = l => Object.fromEntries(l.map((q, i) => [q.key, i])), GUN = idx(GUNS), PAS = idx(PASSIVES);
const PERCH = [-.3, .5, -.13], CROW_S = 1.9;           // where the radio plane comes home to if its rail (js/drones.js) is not to be found, and how long it is away
const LAMP_R = 6, LAMP_MORE = 1.5;                     // reach of the Searchlight, and what each further copy adds

export function createShots(X) {
  const { scene, parts, glyphs, xray, shards, lights, ring, shake, decals, sparks, embers, smoke, debris, spall, C, K, G } = X;
  const D = { pale: lin(0xffedc4), steel: lin(0xaab0b8), chain: lin(0x8d8a80), soot: lin(0x14120f), ash: lin(0x877d66), red: lin(0xff2a10), fire: lin(0xff7c1a), yolk: lin(0xffa82e), gold: lin(0xffcf80), brass: lin(0xb08a3e), plane: lin(0x8f8a52), gas: lin(0xb3a98f), soil: lin(0x4a3825), zap: lin(0xfff6e0), black: lin(0x000000) };
  const AMBER = lin(0xffb648), liv = LIVERY.map(l => AMBER.clone().lerp(lin(l.glow), .22)), livery = s => liv[s >= 0 && s < 4 ? s | 0 : 0];
  const tones = new Map(), amber = c => tones.get(c) || (tones.set(c, AMBER.clone().lerp(c, .22)), tones.get(c)), tanks = new Map(), was = new Map(); let time = 0, hit = () => false;
  const chance = (dt, rate) => random() < dt * rate, HALF = 1e-3;

  // ---- shapes
  /** A straight line from a to b that stays where it is and fades. */
  function bar(x0, h0, y0, x1, h1, y1, w, life, c, k, alpha = 0, kind = K.BAR) {
    const dx = x1 - x0, dh = h1 - h0, dy = y1 - y0, l = hypot(dx, dh, dy); if (!(l > .001)) return; const q = max(.001, l / 2 - w) / l; // half its length, as speed times stretch
    parts.add(kind, (x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2, dx * HALF, dh * HALF, dy * HALF, life, w, w * .4, c, k, alpha, 0, 0, q / HALF);
  }
  function line(kind, x0, h0, y0, x1, h1, y1, w, c, k, alpha = 0) { const dx = x1 - x0, dh = h1 - h0, dy = y1 - y0, l = hypot(dx, dh, dy); if (l < .001) return; const q = max(.001, l / 2 - w) / l; parts.now(kind, (x0 + x1) / 2, (h0 + h1) / 2, (y0 + y1) / 2, dx * q, dh * q, dy * q, w, c, k, alpha); }
  const tongue = (x, h, y, dx, dh, dy, w, len, c, k, alpha = 0, seed = random()) => { const l = hypot(dx, dh, dy) || 1, q = max(.001, len / 2 - w) / l; parts.now(K.TONGUE, x + dx / l * len / 2, h + dh / l * len / 2, y + dy / l * len / 2, dx * q, dh * q, dy * q, w, c, k, alpha, seed); };
  const flick = (n, s) => .5 + .5 * sin(time * n + s) * sin(time * n * .61 + s * 2.3);
  const cracks = (x, y, n, r, life) => { for (let i = 0; i < n; i++) { let a = i / n * TAU + random(), px = x, py = y; for (let j = 0; j < 3; j++) { const l = r * rnd(.25, .42), qx = px + cos(a) * l, qy = py + sin(a) * l; bar(px, .05, py, qx, .05, qy, .04 - j * .01, life * rnd(.7, 1.1), D.soil, .25, .8); px = qx; py = qy; a += rnd(-.8, .8); } } }; // the ground breaks open
  const dirt = (x, y, n, sp, up = 1) => { for (let i = 0; i < n; i++) { const a = random() * TAU, v = sp * rnd(.2, 1); shards.add(x + cos(a) * .2, .1, y + sin(a) * .2, cos(a) * v, rnd(2.5, 6) * up, sin(a) * v, rnd(.07, .2), rnd(.05, .12), rnd(.07, .17), i % 3 ? D.soil : C.dust, rnd(.9, 1.9)); } smoke(x, .1, y, 5 + n * .3 | 0, sp * .8, .5, 1.1, D.soil, .55, 1); };
  const flash = (x, h, y, s, c, k, life = .1) => parts.add(K.FLASH, x, h, y, 0, 0, 0, life, s, s * .6, c, k);
  /** A burst of burning gas out of a tube: a tongue forward, a short bright core. s: its length in cells. */
  const blaze = (x, h, y, a, s, up = 0) => { const ca = cos(a), sa = sin(a), v = s / .075; for (let i = 0; i < 3; i++) parts.add(K.TONGUE, x + ca * s * .3, h, y + sa * s * .3, ca * v * .5 + rnd(-.4, .4), up * v * .5, sa * v * .5 + rnd(-.4, .4), .085, s * (.34 - i * .07), s * .12, i ? C.hot : D.fire, i ? 1.5 : 1.1, .25, 0, 0, .05); parts.add(K.GLOW, x + ca * s * .12, h, y + sa * s * .12, ca * 2, up, sa * 2, .075, s * .5, s * .2, C.hot, 2.6); };
  /** Powder smoke that rolls forward and hangs, and the dust the blast lifts off the ground before the muzzle. */
  const gunsmoke = (x, h, y, a, n, sz, sp = 1, spread = .3) => { for (let i = 0; i < n; i++) { const q = a + rnd(-spread, spread), v = sp * rnd(.6, 4.2); parts.add(K.SMOKE, x, h, y, cos(q) * v, rnd(.1, .6), sin(q) * v, rnd(.6, 1.5), sz * .35, sz * rnd(.9, 1.6), i % 3 ? D.gas : D.ash, .5, .42, 3.4); } for (let i = 0; i < n * .7; i++) { const q = a + rnd(-1.1, 1.1), v = sp * rnd(.8, 2.6); parts.add(K.SMOKE, x + cos(q) * .2, .07, y + sin(q) * .2, cos(q) * v, .15, sin(q) * v, rnd(.5, 1.1), sz * .3, sz * rnd(.8, 1.3), C.dust, .7, .36, 2.8); } };
  const dustRing = (x, y, r, n = 18, k = .5) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-.15, .15), v = r * rnd(2, 3.2); parts.add(K.SMOKE, x + cos(a) * .3, .09, y + sin(a) * .3, cos(a) * v, rnd(.05, .4), sin(a) * v, rnd(.45, .9), .1, r * rnd(.16, .3), C.dust, .75, k, 2.6); } };
  const splinters = (x, h, y, n, sp, c = D.steel, l = .08) => { for (let i = 0; i < n; i++) { const a = random() * TAU, v = sp * rnd(.3, 1); shards.add(x, h, y, cos(a) * v, rnd(1.2, 3.6), sin(a) * v, l * rnd(.5, 1.2), .02, l * rnd(.3, .7), c, rnd(.8, 1.7)); } };

  // ---- who and where
  const pose = id => tanks.get(id);
  const near = (x, y, r, f) => { let b = null; for (const t of tanks.values()) { const d = hypot(t.x - x, t.y - y); if (d < r && f(t)) { r = d; b = t; } } return b; };
  const reach = (x, y, a, r) => { for (let d = .1; d < r; d += .15) if (hit(x + cos(a) * d, y + sin(a) * d)) return max(.2, d - .05); return r; };

  // ---- fixed pools
  const FN = 10, fires = Array.from({ length: FN }, () => ({ id: null, x: 0, y: 0, a: 0, r: 0, k: 'l', t: 0, acc: 0, slot: -1, len: new Float32Array(7) }));
  const LN = 32, lobs = Array.from({ length: LN }, () => ({ t: 0, dur: 1, x: 0, y: 0, x2: 0, y2: 0, own: false, c: C.white, r: 1.2, puff: 0 }));
  const MN = 40, marks = Array.from({ length: MN }, () => ({ t: 0, dur: 1, x: 0, y: 0, r: 1 }));
  const CN = 6, crows = Array.from({ length: CN }, () => ({ t: 0, id: null, foe: null, x: 0, y: 0, x0: 0, y0: 0, side: 0, pecked: false }));
  const HN = 6, chains = Array.from({ length: HN }, () => ({ t: 0, id: null, by: null, x: 0, y: 0, x2: 0, y2: 0 }));
  const spins = new Map(), jams = new Map(), stitches = new Map(), gone = []; // gone: where bombs have just landed
  const take = (list) => { let b = list[0]; for (const q of list) { if (q.t <= 0) return q; if (q.t < b.t) b = q; } return b; };

  // ---- bombs: the only extra draw
  const geo = bombGeometry(), mat = ironMaterial({ roughness: .55 }), bombs = new THREE.InstancedMesh(geo, mat, LN), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(1, 1, 1), FW = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3();
  bombs.frustumCulled = false; bombs.count = 0; bombs.visible = false; bombs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bombs.setColorAt(0, new THREE.Color(1, 1, 1)); bombs.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(bombs);
  const FOE_BOMB = lin(0x3a3a36), OWN_BOMB = lin(0xa8a88c), rise = d => min(3.4, .9 + .27 * d);
  const arcAt = (b, f) => { const d = hypot(b.x2 - b.x, b.y2 - b.y); V.set(b.x + (b.x2 - b.x) * f, .55 * (1 - f) + .1 * f + 4 * rise(d) * f * (1 - f), b.y + (b.y2 - b.y) * f); return V; };

  // ---- guns
  /** The wake of a shell: (x,y) now, step = how far it has come since the last call. The tracer itself is part of the shell (js/models.js); this is what it leaves in the air. */
  function trail(x, y, vx, vy, c, fast, w, foe, step) {
    const v = hypot(vx, vy) || 1, ux = vx / v, uy = vy / v, j = () => rnd(-.02, .02), wisp = (life, r, k = .16, col = D.gas) => parts.add(K.SMOKE, x + j(), .45, y + j(), rnd(-.06, .06), rnd(.05, .2), rnd(-.06, .06), life, r * .4, r, col, .5, k, .8), glow = (len, wd, life, k = 1) => bar(x, .45, y, x - ux * step * len, .45, y - uy * step * len, wd, life, c, k);
    if (foe) { bar(x, .45, y, x - ux * step * 1.4, .45, y - uy * step * 1.4, fast ? .035 : .03, fast ? .24 : .18, D.red, 1.1); if (random() < .5) wisp(.5, .1, .22, D.ash); return; }
    c = amber(c);
    switch (w) {
      case GUN.scatter: if (random() < .3) glow(1, .015, .1, .8); break;
      case GUN.skipper: case GUN.shackle: if (random() < .4) wisp(.45, .09); break;
      case GUN.censer: glow(1.2, .03, .16); wisp(.9, .16, .22); break;
      case GUN.vigil: glow(1.2, .026, .55, .8); wisp(1.1, .13, .22); break;
      case GUN.winch: glow(1.2, .024, .15 + v * .02); if (v > 9 && random() < .5) wisp(.8, .12, .2); break;
      case GUN.gaff: case GUN.revenant: break; // their wire is trail enough
      case GUN.wicks: case GUN.gutter: case BEE: { const s = w === BEE ? .6 : 1; for (let i = 0; i < 2; i++) parts.add(K.SMOKE, x - ux * .16 + j(), .47, y - uy * .16 + j(), -ux * rnd(.3, 1.4), rnd(.05, .3), -uy * rnd(.3, 1.4), rnd(.5, 1.1) * s, .035, .17 * s, i ? D.gas : D.ash, .75, .4, 2); if (random() < .4) parts.add(K.GLOW, x - ux * .2, .46, y - uy * .2, -ux * 2 + rnd(-.5, .5), rnd(0, .6), -uy * 2 + rnd(-.5, .5), .16, .028, .008, C.hot, 2.2, 0, 1, 5, .03); break; } // rocket motors
      case HOUND: if (random() < .6) parts.add(K.SMOKE, x - ux * .15, .06, y - uy * .15, rnd(-.3, .3), .3, rnd(-.3, .3), .6, .06, .22, C.dust, .7, .4, 1.5); break;
      default: glow(1.3, .024, .16); if (random() < .35) wisp(.5, .09);
    }
  }
  /** What every living shell shows each frame besides its model: its shadow, a little light on the ground, wires and chains, the fire of a rocket motor. */
  function shell(s, e) {
    const foe = s.k !== 'p', v = hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
    if (foe) { glyphs.add(G.DOT, s.x + .06, .028, s.y + .05, .16, D.black, 0, .5, .4); glyphs.add(G.POOL, s.x, .03, s.y, .42, D.red, .42); xray.add(G.DOT, s.x, .45, s.y, .08, D.red, .8); lights.hold(s.id, s.x, .6, s.y, D.red, 2.5, 2.4); return; }
    const w = s.w | 0, c = amber(e.c); glyphs.add(G.DOT, s.x + .06, .028, s.y + .05, w === HOUND ? .26 : .15, D.black, 0, .5, .4); if (w === HOUND) return;
    glyphs.add(G.POOL, s.x, .03, s.y, .36, c, .32); xray.add(G.DOT, s.x, .45, s.y, .08, c, .8); if (w !== GUN.gaff && w !== GUN.revenant) lights.hold(s.id, s.x, .6, s.y, c, 2.5, 2.4);
    if (w === GUN.gaff || w === GUN.revenant) { const o = pose(s.owner); if (o) { const mx = o.x + cos(o.ta) * .6, my = o.y + sin(o.ta) * .6; if (hypot(mx - s.x, my - s.y) > .4) line(K.BAR, mx, .47, my, s.x - ux * .36, .45, s.y - uy * .36, .017, D.black, 1, .9); } } // steel wire back to the drum
    if (w === GUN.shackle && s.link) { if (s.id % 2 === 0) half = { id: s.id, x: s.x, y: s.y }; else if (half && half.id === s.id - 1) { line(K.CHAIN, half.x, .45, half.y, s.x, .45, s.y, .045, D.chain, .9, 1); half = null; } }
    if (w === GUN.gutter && s.b !== undefined && s.turned && chance(.016, 20)) sparks(s.x, .4, s.y, 2, 2.6, C.hot, atan2(-uy, -ux), .5, 1.4);
    if (w === GUN.wicks || w === BEE) { const q = w === BEE ? .6 : 1; tongue(s.x - ux * .18 * q, .46, s.y - uy * .18 * q, -ux, 0, -uy, .05 * q, (.26 + .08 * flick(23, e.seed)) * q, C.hot, 1.5, .2, (e.seed + time * .9) % 1); }
    if (s.big || s.burst && w !== GUN.censer) parts.now(K.GLOW, s.x - ux * .14, .46, s.y - uy * .14, 0, 0, 0, .13, C.hot, 1.8); // loaded with high explosive: a heavier tracer
  }
  let half = null; // the first shell of a chained couple, until its fellow comes round
  // length of the flash, clouds of smoke and their size, how hard it shakes the player's own view
  const BLAST = { nail: [.75, 5, .3], scatter: [.5, 9, .36, .1], skipper: [.5, 6, .3], censer: [.62, 10, .46, .14], psalm: [.36, 3, .2], vigil: [1, 12, .46, .2], splitbell: [.55, 6, .3], shackle: [.42, 4, .26], winch: [.7, 9, .4, .12], revenant: [.4, 5, .26], glass: [.34, 5, .24] };
  function muzzle(ev, slot, me) {
    const w = ev.w | 0, key = GUNS[w]?.key, a = fin(ev.a), t = pose(ev.id), ca = cos(a), sa = sin(a), x = ev.x + ca * .05, y = ev.y + sa * .05, h = .47, b = BLAST[key] || [.6, 6, .32]; let L = 8 + b[0] * 16;
    const pit = (n, sp = .6) => { if (t) smoke(t.x, .06, t.y, n, 2.2 * sp + 1, .3, .7, C.dust, .4, .15); }, back = (n, dist = .75) => { for (let i = 0; i < n; i++) { const q = a + PI + rnd(-.4, .4), v = rnd(1, 4.5); parts.add(K.SMOKE, x - ca * dist, h, y - sa * dist, cos(q) * v, rnd(.1, .6), sin(q) * v, rnd(.6, 1.3), .1, rnd(.26, .46), i % 3 ? D.gas : D.ash, .7, .45, 3); } };
    switch (w) {
      case GUN.ashhose: return;
      case GUN.psalm: case GUN.shackle: { const o = w === GUN.psalm ? .058 : .056; for (const q of [1, -1]) { const px = x - sa * o * q, py = y + ca * o * q; blaze(px, h, py, a + q * .04, b[0]); gunsmoke(px, h, py, a + q * .15, b[1], b[2]); } if (w === GUN.shackle) splinters(x, h, y, 3, 1.4, D.chain, .05); break; }
      case GUN.scatter: for (const d of [-.3, 0, .3]) blaze(x, h, y, a + d, b[0] * (d ? .8 : 1)); sparks(x, h, y, 12, 6, C.hot, a, .5, 1); gunsmoke(x, h, y, a, b[1], b[2], 1, .7); break;
      case GUN.vigil: blaze(x, h, y, a, b[0]); for (const q of [1, -1]) { blaze(x - ca * .06, h, y - sa * .06, a + q * 1.9, .5); gunsmoke(x - ca * .06, h, y - sa * .06, a + q * 1.75, 5, .34, 1.1, .3); } gunsmoke(x, h, y, a, b[1], b[2], 1.2); pit(8); break; // the brake throws half of it out to the sides
      case GUN.mortar: blaze(x, .62, y, a, .5, 1.6); for (let i = 0; i < 12; i++) parts.add(K.SMOKE, x + rnd(-.06, .06), .6, y + rnd(-.06, .06), ca * rnd(.4, 1.6) + rnd(-.25, .25), rnd(1, 3.4), sa * rnd(.4, 1.6) + rnd(-.25, .25), rnd(.8, 1.6), .1, .42, i % 3 ? D.gas : D.ash, .6, .5, 1.9); pit(10, 1); L = 18; if (me) shake(.22); break; // up and away, and the hull thumps the dust
      case GUN.gaff: gunsmoke(x, h, y, a, 5, .2, .7, .8); L = 0; break; // gas, no fire
      case GUN.wicks: back(12, .5); blaze(x - ca * .5, h, y - sa * .5, a + PI, .45); L = 10; break; // rockets blow to the rear
      case GUN.gutter: back(9, .3); sparks(x, h, y, 12, 4, C.hot, a + PI, .5, 1.4); L = 9; break;
      case GUN.winch: blaze(x, h, y, a, b[0]); gunsmoke(x, h, y, a, b[1], b[2], 1.4, .2); if (t) for (const q of [1, -1]) for (let i = 0; i < 4; i++) parts.add(K.SMOKE, t.x + ca * .3, .5, t.y + sa * .3, -sa * q * rnd(1, 3), rnd(.2, .7), ca * q * rnd(1, 3), rnd(.35, .7), .05, .2, D.gas, .9, .5, 3.4); break; // the bottles blow off
      default: blaze(x, h, y, a, b[0]); gunsmoke(x, h, y, a, b[1], b[2]); if (key === 'censer') pit(6, .5);
    }
    if (L) lights.flash(x + ca * .25, .95, y + sa * .25, D.gold, L, .12, 5); if (me) shake(b[3] || .08);
  }
  function foeMuzzle(ev) { const { x, y } = ev, a = fin(ev.a), k = FOES[ev.k]?.boss ? 1.5 : 1; blaze(x, .47, y, a, .6 * k); gunsmoke(x, .46, y, a, 6 * k | 0, .32 * k); lights.flash(x + cos(a) * .25, .95, y + sin(a) * .25, D.yolk, 17 * k, .13, 5); }
  /** A shell glances off: a spray of sparks along its new way, a bright scratch, grey smoke of paint and steel. */
  function bounce(ev, slot) {
    const { x, y } = ev, own = ev.k === 'p', w = own ? ev.w : -1, a = Number.isFinite(ev.a) ? ev.a : null;
    flash(x, .45, y, .34, C.hot, 2.4, .08); sparks(x, .45, y, 13, 4.6, C.hot, a, a === null ? PI : .7, 1.8); smoke(x, .42, y, 3, .5, .18, .7, D.ash, .4); lights.flash(x, .7, y, C.hot, 7, .1, 3);
    if (w === GUN.splitbell) { flash(x, .5, y, .6, C.hot, 2.4, .1); splinters(x, .5, y, 11, 4.2, D.steel, .13); smoke(x, .5, y, 6, 1.2, .3, .9, D.soot, .5); lights.flash(x, .8, y, C.hot, 16, .14, 5); shake(.06); } // its charge parts it in three
    else if (w === GUN.glass) { splinters(x, .5, y, 14, 4, D.steel, .06); smoke(x, .5, y, 4, .9, .24, .7, D.ash, .45); }
    else if (w === GUN.shackle) splinters(x, .45, y, 5, 2, D.chain, .06);
    else if (w === GUN.gutter) sparks(x, .45, y, 10, 4.4, C.hot, null, PI, 1.6);
  }
  function fizzle(ev) { // a shell ends on stone or earth: a spurt of grit, sparks, a small scar
    const { x, y } = ev, w = ev.w === undefined ? -1 : ev.w | 0, k = w === GUN.vigil || w === GUN.winch ? 1.6 : w === GUN.scatter || w === GUN.glass || w === GUN.psalm || w === BEE ? .55 : 1;
    decals.scorch(x, y, .2 * k, 0, .4); flash(x, .45, y, .3 * k, C.hot, 2, .07); sparks(x, .45, y, 7 * k | 0, 3 * k, C.hot, null, PI, 1.2); debris(x, y, 3 * k | 0, C.stone, 2.4 * k, .09); smoke(x, .42, y, 5 * k | 0, .8 * k, .28 * k, 1.1, C.dust, .55, .8); if (k > 1.2) { cracks(x, y, 4, .5, 1.3); lights.flash(x, .9, y, C.hot, 13, .14, 4); }
    if (w === GUN.gaff || w === GUN.wicks || w === GUN.gutter || w === GUN.glass) splinters(x, .45, y, 5, 2.2, D.steel, w === GUN.glass ? .05 : .1); if (w === GUN.shackle) splinters(x, .45, y, 5, 1.8, D.chain, .06);
  }
  /** After the common explosion: what kind of thing it was that burst. how: 'pot' (howitzer shell), 'tar' (sticky bomb), else a mortar bomb if one has just landed here. */
  function burst(ev) {
    const { x, y } = ev, r = min(8, max(.2, fin(ev.r, 1)));
    if (ev.how === 'tar') { splinters(x, .3, y, 8, 3.4, C.iron, .06); return; }
    if (ev.how === 'pot') { splinters(x, .4, y, 14, r * 3, C.iron, .1); return; }
    for (const q of gone) if (q.t > 0 && hypot(q.x - x, q.y - y) < .5) { q.t = 0; for (let i = 0; i < 12; i++) parts.add(K.SMOKE, x + rnd(-.2, .2), .2, y + rnd(-.2, .2), rnd(-.6, .6), rnd(3, 7.5), rnd(-.6, .6), rnd(.7, 1.4), .14, .42, i & 1 ? D.soil : C.dust, .8, .8, 1.5, 7); dirt(x, y, 10, 3.2, 1.2); return; } // a column of earth
  }

  // ---- passive arms
  function passive(ev) {
    const t = pose(ev.id), { x, y } = ev, tx = t ? t.x : x, ty = t ? t.y : y, a = t ? fin(t.a) : fin(ev.a), at = (f, s) => [tx + (cos(a) * f - sin(a) * s) * S, ty + (sin(a) * f + cos(a) * s) * S];
    switch (ev.k) {
      case PAS.rattle: { const o = from(ev.id, 'rattle', tx, ty), q = atan2(y - o.y, x - o.x), mx = o.x + cos(q) * .3, my = o.y + sin(q) * .3, H = o.h + .08; for (let i = 0; i < 3; i++) { const d = rnd(-.05, .05); bar(mx, H, my, x - sin(q) * d * 3, .45, y + cos(q) * d * 3, .014, .07 + i * .06, AMBER, 2); } blaze(mx, H, my, q, .26); for (let i = 0; i < 4; i++) shards.add(o.x, H, o.y, -sin(q) * rnd(.8, 2), rnd(1.4, 2.6), cos(q) * rnd(.8, 2), .05, .02, .02, D.brass, 1.1); flash(x, .45, y, .28, C.hot, 2.2, .1); sparks(x, .45, y, 9, 3.4, C.hot, null, PI, 1.6); smoke(x, .45, y, 3, .5, .16, .6, D.ash, .4); break; }
      case PAS.flail: spins.set(ev.id, 2); smoke(tx, .1, ty, 5, 1.4, .26, .7, C.dust, .4, .2); break;
      case PAS.crow: { const f = near(x, y, 1.2, q => q.k !== 'p'), b = take(crows), o = from(ev.id, 'crow', ...at(PERCH[0], PERCH[2])); Object.assign(b, { t: CROW_S, id: ev.id, foe: f ? f.id : null, x, y, x0: tx, y0: ty, h0: PERCH[1], side: random() < .5 ? 1 : -1, pecked: false }); smoke(o.x, o.h, o.y, 5, .8, .18, .7, D.gas, .4, .4); break; }
      case PAS.bellows: for (let i = 0; i < 6; i++) { const q = (i + .5) / 6 * TAU + a, px = tx + cos(q) * .75, py = ty + sin(q) * .75; blaze(px, .3, py, q, .5); } dustRing(tx, ty, 1.7, 26, .6); dirt(tx, ty, 6, 3.4, .5); lights.flash(tx, 1, ty, D.gold, 16, .14, 5); break; // a ring of small charges, all at once
      case PAS.dripper: { const o = from(ev.id, 'dripper', x, y); for (let i = 0; i < 4; i++) { const f = i / 4; parts.add(K.SMOKE, o.x + (x - o.x) * f, o.h + sin(f * PI) * .3, o.y + (y - o.y) * f, 0, 0, 0, .3, .03, .05, D.soot, .6, .4); } smoke(x, .08, y, 2, .4, .14, .5, C.dust, .35, .2); break; }
      case PAS.mirror: { const q = atan2(y - ty, x - tx); flash(x, .5, y, .5, C.hot, 2.6, .1); sparks(x, .5, y, 20, 5.5, C.hot, q, .8, 3); bar(x, .5, y, x + cos(q) * 1.5, .9, y + sin(q) * 1.5, .022, .22, D.gold, 1.6); smoke(x, .5, y, 3, .6, .2, .7, D.ash, .4); lights.flash(x, 1, y, C.hot, 12, .14, 4); break; }
      case PAS.stitcher: stitches.set(ev.id, 1.6); break;
      case PAS.hive: { const o = from(ev.id, 'hive', tx, ty), q = t ? fin(t.ta) : a; for (let i = 0; i < 9; i++) { const b = q + PI + rnd(-.35, .35), v = rnd(1, 3.6); parts.add(K.SMOKE, o.x - cos(q) * .15, o.h + .05, o.y - sin(q) * .15, cos(b) * v, rnd(.1, .5), sin(b) * v, rnd(.5, 1.1), .06, .28, i % 3 ? D.gas : D.ash, .7, .42, 3); } blaze(o.x, o.h + .05, o.y, q + PI, .34); lights.flash(o.x, .9, o.y, D.gold, 8, .12, 4); break; }
      case PAS.toller: { const o = from(ev.id, 'toller', tx, ty), n = max(0, (t?.pg?.[t.p.indexOf(PAS.toller)] || 1) - 1), R = 3 + .5 * n; blaze(o.x, o.h + .12, o.y, a + PI, .35, 1.5); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + a, px = tx + cos(q) * R * .6, py = ty + sin(q) * R * .6; flash(px, .5, py, .7, C.white, 3, .09); smoke(px, .4, py, 4, 1.3, .36, 1, D.gas, .5, .5); } dustRing(tx, ty, R * .75, 24, .5); lights.flash(tx, 1.4, ty, C.white, 34, .12, 7); shake(.08); break; } // stun charges: a white flash, dust, no fire
      case PAS.magpie: smoke(x, .1, y, 4, .7, .2, .6, C.dust, .45, .3); sparks(x, .3, y, 4, 1.8, C.hot, null, PI, 1.4); break;
      case PAS.hound: { const o = from(ev.id, 'hound', tx, ty); smoke(o.x, .1, o.y, 7, 1.4, .24, .7, C.dust, .45, .2); smoke(o.x, .2, o.y, 2, .4, .16, .8, D.soot, .4, .7); break; }
      case PAS.spindle: flash(x, .5, y, .3, C.hot, 2.2, .08); { const q = atan2(y - ty, x - tx) + PI / 2; sparks(x, .5, y, 12, 5, C.hot, q, .5, 1.6); } splinters(x, .5, y, 5, 2.4, C.wood, .1); break;
      case PAS.warden: { const q = atan2(y - ty, x - tx); flash(x, .5, y, .5, C.hot, 2.4, .1); sparks(x, .5, y, 17, 4.4, C.hot, q, 1, 1.8); smoke(x, .45, y, 4, .7, .22, .8, D.ash, .45); lights.flash(x, .9, y, C.hot, 10, .13, 4); break; }
    }
  }
  /** Where the drone of that arm is, to start from. */
  const from = (id, key, x, y) => { const o = dronePos(id, key); return o ? { ...o } : { x, y, h: .7, a: 0 }; };
  function crowNow(b, dt) {
    const t0 = b.t; b.t -= dt; if (t0 <= 0) return; const t = pose(b.id), f = b.foe && pose(b.foe); const o = dronePos(b.id, 'crow'); if (o) { b.x0 = o.x; b.y0 = o.y; b.h0 = o.h; } else if (t) { b.x0 = t.x + (cos(t.a) * PERCH[0] - sin(t.a) * PERCH[2]) * S; b.y0 = t.y + (sin(t.a) * PERCH[0] + cos(t.a) * PERCH[2]) * S; } if (f) { b.x = f.x + cos(f.ta) * .3; b.y = f.y + sin(f.ta) * .3; }
    const q = 1 - max(0, b.t) / CROW_S, out = min(1, q / .36), back = max(0, (q - .58) / .42), dx = b.x - b.x0, dy = b.y - b.y0, l = hypot(dx, dy) || 1, u = back > 0 ? 1 - back : out, e = u * u * (3 - 2 * u), bow = sin(e * PI) * min(1.6, l * .2) * b.side * (back > 0 ? -1 : 1);
    const x = b.x0 + dx * e - dy / l * bow, y = b.y0 + dy * e + dx / l * bow, h = b.h0 * (1 - e) + .5 * e + sin(min(1, e * 1.02) * PI) * min(2.2, .6 + l * .16) + e * .45 + (out === 1 && !back ? .12 * sin(time * 30) : 0);
    let ax = x - (b.px ?? x), ay = y - (b.py ?? y); if (hypot(ax, ay) < .004) { ax = cos(b.dir || 0); ay = sin(b.dir || 0); } b.dir = atan2(ay, ax); b.px = x; b.py = y;
    glyphs.add(G.DOT, x + .12, .03, y + .1, .2, D.black, 0, .4, .4); parts.now(K.CROW, x, h, y, cos(b.dir) * HALF * .5, 0, sin(b.dir) * HALF * .5, .3, D.plane, .9, 1, .5);
    if (chance(dt, 22)) parts.add(K.SMOKE, x, h, y, 0, .05, 0, .5, .03, .09, D.ash, .5, .25);
    if (out === 1 && !b.pecked) { b.pecked = true; flash(b.x, .55, b.y, .5, C.hot, 2.4, .1); sparks(b.x, .55, b.y, 14, 3.4, C.hot, null, PI, 2); splinters(b.x, .55, b.y, 6, 2.4, C.iron, .08); smoke(b.x, .5, b.y, 6, .8, .3, 1, D.soot, .5, .8); lights.flash(b.x, .9, b.y, C.hot, 12, .14, 4); if (b.foe) jams.set(b.foe, 2 - CROW_S * .36); }
    if (b.t <= 0) b.px = b.py = undefined;
  }

  // ---- fire
  function flame(ev) {
    let f = null; for (const q of fires) if (q.t > 0 && q.id === ev.id) f = q; f ||= take(fires); const p = pose(ev.id); f.id = ev.id; f.k = ev.k; f.x = ev.x; f.y = ev.y; f.a = fin(ev.a); f.r = min(8, max(.3, fin(ev.r, 2.4))); f.t = .17; f.slot = p ? p.slot : -1; f.off = p ? hypot(ev.x - p.x, ev.y - p.y) : 0; if (f.off > 1.6) f.off = 0;
    aim(f); if (random() < .6) lights.flash(f.x + cos(f.a) * f.r * .45, .7, f.y + sin(f.a) * f.r * .45, C.flame, 7 + f.r * 2.4, .2, 3 + f.r);
  }
  /** Every fire that burns now: f(x, y, angle, reach in seven directions). */
  const burning = f => { for (const q of fires) if (q.t > 0) f(q.x, q.y, q.a, q.len); };
  const aim = f => { for (let i = 0; i < 7; i++) f.len[i] = reach(f.x, f.y, f.a + (i / 3 - 1) * .4, f.r); };
  function burn(f, dt) {
    if (f.t <= 0) return; f.t -= dt; const p = pose(f.id), own = f.k === 'p', boss = !!FOES[f.k]?.boss; if (p) { f.a = own || boss || f.k === 'l' ? fin(p.ta, f.a) : f.a; const o = max(f.off, own ? .55 : p.r * 1.15); f.x = p.x + cos(f.a) * o; f.y = p.y + sin(f.a) * o; if (floor(time * 12) !== floor((time - dt) * 12)) aim(f); }
    const ca = cos(f.a), sa = sin(f.a), c = own ? D.gold : D.yolk, L0 = f.len[3]; glyphs.add(G.CONE, f.x - ca * .1, .034, f.y - sa * .1, max(.3, L0 * 1.12), D.fire, .3 + .12 * flick(27, f.a), .5, 0, f.a);
    tongue(f.x - ca * .06, .46, f.y - sa * .06, ca, 0, sa, own ? .1 : .13, own ? .34 : .42, own ? C.white : C.hot, .5, 0, (time * 2.7) % 1); if (own) parts.now(K.GLOW, f.x, .47, f.y, 0, 0, 0, .17, c, 1.7);
    f.acc += dt * (boss ? 170 : 120) * (X.low ? .6 : 1);
    while (f.acc >= 1) { f.acc--; const u = rnd(-1, 1), q = u * .4, L = f.len[min(6, max(0, Math.round((u + 1) * 3)))] * rnd(.72, 1), life = rnd(.24, .36), v = L / life, back = random() * dt, hot = random();
      const col = own ? (hot < .16 ? c : hot < .42 ? C.hot : D.fire) : (hot < .25 ? D.yolk : hot < .42 ? C.hot : D.fire), x = f.x + cos(f.a + q) * v * back, y = f.y + sin(f.a + q) * v * back;
      if (hot > .9) parts.add(K.SMOKE, x + cos(f.a + q) * L * .6, .5, y + sin(f.a + q) * L * .6, cos(f.a + q) * v * .18, rnd(.6, 1.2), sin(f.a + q) * v * .18, rnd(.5, .9), .14, .34, D.soot, .7, .42, 1.4);
      else if (hot > .3) parts.add(K.SMOKE, x, .3, y, cos(f.a + q) * v * 1.15, rnd(0, .5), sin(f.a + q) * v * 1.15, life * 1.15, .05, (boss ? .5 : .36) * min(1.2, f.r / 2.6), random() < (own ? .5 : .2) ? D.yolk : col, own ? 1 : 1, .5, .78); // billows
      else parts.add(K.TONGUE, x, .3, y, cos(f.a + q) * v, rnd(0, .35), sin(f.a + q) * v, life, .05, (boss ? .34 : .26) * min(1.2, f.r / 2.6), col, own ? .55 : .62, .1, .1, 0, .02); }
    if (chance(dt, 24)) { const q = f.a + rnd(-.35, .35); parts.add(K.GLOW, f.x, .4, f.y, cos(q) * L0 * 2.4, rnd(.4, 1.6), sin(q) * L0 * 2.4, .55, .035, .01, C.hot, 3, 0, 1.4, 3, .03); }
    if (chance(dt, 7)) decals.scorch(f.x + ca * L0 * rnd(.4, .9), f.y + sa * L0 * rnd(.4, .9), rnd(.25, .5), .25, .3);
  }

  // ---- bombs and warnings
  function lob(ev) {
    const own = ev.k === 'p', dur = min(10, max(.05, fin(ev.t, 1))), x2 = fin(ev.x2, ev.x), y2 = fin(ev.y2, ev.y), d = hypot(x2 - ev.x, y2 - ev.y); if (d < .3 && !own) return; // nothing flies: the mark says it all
    const o = own ? pose(ev.id) || near(ev.x, ev.y, 1.6, t => t.k === 'p' && t.w === GUN.mortar) || near(ev.x, ev.y, 1.6, t => t.k === 'p') : null;
    Object.assign(take(lobs), { t: dur, dur, x: ev.x, y: ev.y, x2, y2, own, c: own ? livery(o ? o.slot : 0) : D.red, r: o && statsOf(o).lob || 1.15, puff: 0 }); if (!own) for (let i = 0; i < 8; i++) parts.add(K.SMOKE, ev.x, .7, ev.y, rnd(-.4, .4), rnd(1.4, 3.6), rnd(-.4, .4), rnd(.7, 1.2), .12, .42, D.soot, .6, .55, 1.8); if (!own) flash(ev.x, .8, ev.y, .5, C.hot, 2, .12);
  }
  const mark = ev => { const dur = min(10, max(.05, fin(ev.t, 1))); Object.assign(take(marks), { t: dur, dur, x: ev.x, y: ev.y, r: min(8, max(.2, fin(ev.r, 1.2))) }); };
  function fall(dt) {
    let n = 0; const col = bombs.instanceColor.array;
    for (const m of marks) if (m.t > 0) { const f = 1 - m.t / m.dur; glyphs.add(G.DANGER, m.x, .036, m.y, m.r * 1.03, D.red, .95, f, 1); xray.add(G.DANGER, m.x, .036, m.y, m.r * 1.03, D.red, .45, f, .3); m.t -= dt; }
    for (const b of lobs) { if (b.t <= 0) continue; const f = 1 - b.t / b.dur, far = hypot(b.x2 - b.x, b.y2 - b.y) > .3;
      if (b.own) { glyphs.add(G.LAND, b.x2, .035, b.y2, b.r, b.c, .95, .5, 1, .785); xray.add(G.LAND, b.x2, .035, b.y2, b.r, b.c, .4, .5, .2, .785); }
      if (far) { arcAt(b, min(1, f + .02)); const nx = V.x, nh = V.y, ny = V.z; arcAt(b, f); P.copy(V); const h = P.y; V.set(nx - P.x, nh - P.y, ny - P.z); if (V.lengthSq() < 1e-8) V.set(0, -1, 0); V.normalize(); Q.setFromUnitVectors(FW, V); const s = 1.35 + h * .1; Z.set(s, s, s); M.compose(P, Q, Z).toArray(bombs.instanceMatrix.array, n * 16); const c = b.own ? OWN_BOMB : FOE_BOMB; col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b; n++;
        glyphs.add(G.DOT, P.x, .04, P.z, .34 - h * .035, D.black, 0, .5, .75); parts.now(K.GLOW, P.x - V.x * .28, h - V.y * .28, P.z - V.z * .28, 0, 0, 0, .075, b.own ? b.c : D.red, 1.8);
        b.puff += dt; while (b.puff > .03) { b.puff -= .03; parts.add(K.SMOKE, P.x - V.x * .3, h - V.y * .3, P.z - V.z * .3, rnd(-.08, .08), .1, rnd(-.08, .08), .8, .07, .2, D.ash, .5, .3, 1); if (b.puff > .3) b.puff = 0; } }
      if ((b.t -= dt) <= 0) { gone.push({ x: b.x2, y: b.y2, t: .4 }); if (gone.length > 8) gone.shift(); } }
    for (const q of gone) q.t -= dt;
    bombs.count = n; bombs.visible = n > 0; if (n) for (const a of [bombs.instanceMatrix, bombs.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  /** Where the player's own bomb would come down. ready: the gun is loaded. */
  function aimBomb(t, x2, y2, r, ready) {
    const c = livery(t.slot), k = ready ? 1 : .4; glyphs.add(G.LAND, x2, .034, y2, r, c, .95 * k, .5, 1, .4 + time * .15); xray.add(G.LAND, x2, .034, y2, r, c, .5 * k, .5, .2, .4 + time * .15);
    const b = { x: t.x + cos(t.ta) * .5, y: t.y + sin(t.ta) * .5, x2, y2 }, n = min(30, 6 + hypot(x2 - b.x, y2 - b.y) * 2.6 | 0); for (let i = 1; i < n; i++) { const f = (i + time * 1.6 % 1) / n; if (f >= 1) break; arcAt(b, f); parts.now(K.GLOW, V.x, V.y, V.z, 0, 0, 0, .075, c, (.55 + .5 * f) * k * (i & 1 ? 1 : .6)); }
  }
  /** How far the hose burns. */
  function aimFire(t, r, arc, ready) {
    const c = livery(t.slot), k = ready ? .6 : .25, x = t.x + cos(t.ta) * .55, y = t.y + sin(t.ta) * .55; for (let i = -6; i <= 6; i++) { const a = t.ta + i / 6 * arc, L = reach(x, y, a, r); glyphs.add(G.DOT, x + cos(a) * L, .04, y + sin(a) * L, .055, c, k * 1.3); }
    for (const s of [-1, 1]) { const a = t.ta + s * arc, L = reach(x, y, a, r); for (let d = .5; d < L; d += .3) glyphs.add(G.DOT, x + cos(a) * d, .04, y + sin(a) * d, .036, c, k); }
  }
  /** Burning fuel on the ground. */
  function coals(list, dt) { for (let i = 0; i < min(24, list.length); i++) { const e = list[i], k = min(1, fin(e.t, 1) * 2), s = (e.x * 7.3 + e.y * 3.1) % 9; glyphs.add(G.COALS, e.x, .033, e.y, .46, C.flame, .9 * k, s, 1); glyphs.add(G.POOL, e.x, .032, e.y, .7, C.flame, .35 * k * (.7 + .3 * flick(13, s)));
    for (let j = 0; j < 3; j++) { const q = s + j * 2.1; tongue(e.x + cos(q) * .16, .04, e.y + sin(q) * .16, sin(time * 3 + q) * .15, 1, 0, .075 * k, (.24 + .2 * flick(11, q)) * k, C.flame, 1.1, 0, (q * .13 + time * .8) % 1); } if (chance(dt, 2)) embers(e.x, .1, e.y, 1, .4, C.ember); if (chance(dt, 3)) parts.add(K.SMOKE, e.x, .4, e.y, rnd(-.1, .1), .8, rnd(-.1, .1), 1.2, .08, .3, D.soot, .6, .3, .5); } }

  // ---- abilities, bosses, states
  function skill(ev) {
    const { x, y } = ev, a = fin(ev.a), c = livery(ev.slot ?? pose(ev.id)?.slot);
    if (ev.k === 0) { gunsmoke(x + cos(a) * .3, .55, y + sin(a) * .3, a, 6, .24, .6, 1.2); smoke(x, .1, y, 8, 1.8, .3, .9, C.dust, .4, .3); }
    else if (ev.k === 1) { smoke(x - cos(a) * .45, .35, y - sin(a) * .45, 7, 1, .32, 1.2, D.soot, .5, 1.2); smoke(x - cos(a) * .4, .1, y - sin(a) * .4, 10, 1.8, .4, 1, C.dust, .55, .4); shake(.16); }
    else if (ev.k === 2) { for (let i = 0; i < 12; i++) { const q = a + PI + rnd(-.5, .5), v = rnd(1, 4); parts.add(K.SMOKE, x - cos(a) * .4, i & 1 ? .3 : .08, y - sin(a) * .4, cos(q) * v, rnd(.2, .7), sin(q) * v, rnd(.6, 1.2), .12, .4, i & 1 ? D.soot : C.dust, .6, .45, 2.6); } }
    else if (ev.k === 3) { cracks(x, y, 6, .9, 1.2); dirt(x, y, 8, 2.2, .7); }
  }
  function deep(ev) { const { x, y } = ev, boss = !!FOES[ev.k]?.boss, k = boss ? 2 : 1, up = ev.e === 'surface'; if (boss) { for (let i = 0; i < 34; i++) { const q = random() * TAU, v = rnd(.4, up ? 1.6 : 2.6); parts.add(K.SMOKE, x + cos(q) * .5, rnd(.1, .7), y + sin(q) * .5, cos(q) * v, rnd(.1, .7), sin(q) * v, rnd(1.4, 2.6), .3, 1.1, i & 1 ? D.gas : D.ash, .62, .5, 1.6); } return; } dirt(x, y, (up ? 22 : 15) * k, up ? 3.6 + k * .8 : 2.4 * k, up ? 1.25 : .9); decals.scorch(x, y, .75 * k, 0, .7); cracks(x, y, 6 + k, 1.1 * k, 1.4); dustRing(x, y, 1 * k, 16, .5); if (up) for (let i = 0; i < 10 * k; i++) parts.add(K.SMOKE, x, .1, y, rnd(-.7, .7) * k, rnd(2, 5), rnd(-.7, .7) * k, rnd(.7, 1.3), .2 * k, .6 * k, i & 1 ? C.dust : D.soil, .7, .75, 2); shake(boss ? .45 : up ? .22 : .14); }
  /** The Brander's bow, on the ground: dirt thrown back as its tracks dig in. */
  function digIn(ev) { const t = pose(ev.id), a = t ? t.a : 0; smoke(ev.x - cos(a) * .4, .1, ev.y - sin(a) * .4, 6, 1.2, .3, .8, C.dust, .5, .4); }
  function charge(ev) { if (ev.k === 'm') { const t = pose(ev.id), a = t ? t.a : 0; dirt(ev.x - cos(a) * .4, ev.y - sin(a) * .4, 9, 2.6, .7); smoke(ev.x - cos(a) * .45, .15, ev.y - sin(a) * .45, 8, 1.8, .35, .9, C.dust, .5, .5); shake(.1); return; }
    const t = pose(ev.id), { x, y } = ev, a = fin(ev.a, t ? t.a : 0), r = t ? t.r : .85; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) parts.add(K.SMOKE, x - sin(a) * s * r * .8, .4, y + cos(a) * s * r * .8, -sin(a) * s * rnd(1.5, 4.5) - cos(a) * rnd(0, 1.5), rnd(.2, .8), cos(a) * s * rnd(1.5, 4.5) - sin(a) * rnd(0, 1.5), rnd(.5, 1), .14, .42, D.gas, .5, .5, 2.6); // steam out of both flanks, dirt scraped back
    sparks(x, .3, y, 22, 5, C.hot, a + PI, .6, 2.4); dirt(x - cos(a) * r, y - sin(a) * r, 8, 2.4, .7); smoke(x - cos(a) * r, .5, y - sin(a) * r, 10, 1.4, .5, 1.4, D.soot, .6, 1.4); shake(.25); }
  function crack(ev) { if (ev.k === 'm') { const t = pose(ev.id), a = t ? t.a : 0, px = ev.x + cos(a) * .55, py = ev.y + sin(a) * .55; spall(px, .4, py, 8, 3, C.rust, a + PI, .13); sparks(px, .35, py, 12, 3.4, C.hot, a + PI, 1, 1.8); smoke(px, .2, py, 6, 1.4, .3, .9, C.dust, .5, .4); shake(.16); return; } const { x, y } = ev, r = pose(ev.id)?.r || .85; flash(x, .9, y, 1.5 * r, D.zap, 2.4, .16); cracks(x, y, 9, 1.9 * r, 1.4); spall(x, .7, y, 16, 4.4, C.iron, null, .16); for (let i = 0; i < 14; i++) { const q = random() * TAU; parts.add(K.SMOKE, x + cos(q) * r * .5, .7, y + sin(q) * r * .5, cos(q) * rnd(.5, 2.4), rnd(1.4, 3.4), sin(q) * rnd(.5, 2.4), rnd(.7, 1.3), .14, .45, D.gas, .5, .5, 2); } lights.flash(x, 1.6, y, D.zap, 26, .2, 7); shake(.32); }
  function pull(ev) { Object.assign(take(chains), { t: .7, id: ev.id, by: near(fin(ev.x2, ev.x), fin(ev.y2, ev.y), 1.5, t => t.k === 'p')?.id ?? null, x: ev.x, y: ev.y, x2: fin(ev.x2, ev.x), y2: fin(ev.y2, ev.y) }); spall(ev.x, .5, ev.y, 8, 3, C.iron, null, .11); flash(ev.x, .5, ev.y, .5, C.hot, 2); }
  /** Two pieces of equipment work together from now on: the signal lamp blinks once and the engine is revved. */
  function pair(ev) { const t = pose(ev.id); if (!t) return; flash(t.x, .75, t.y, .55, D.pale, 2.2, .3); lights.flash(t.x, 1.4, t.y, D.gold, 14, .35, 5); smoke(t.x - cos(t.a) * .5, .4, t.y - sin(t.a) * .5, 7, .7, .26, 1.2, D.soot, .45, 1); }
  function pick(ev) { const { x, y } = ev; smoke(x, .08, y, 5, .8, .18, .6, C.dust, .4, .3); for (let i = 0; i < 5; i++) { const a = random() * TAU, r = rnd(.05, .25); parts.add(K.GLOW, x + cos(a) * r, .3, y + sin(a) * r, 0, rnd(.6, 1.4), 0, rnd(.2, .4), .035, .01, D.pale, 1.8); } if (ev.kind === 'scrap') splinters(x, .25, y, 4, 1.2, D.steel, .07); }
  function spent(ev) { const t = pose(ev.id); if (!t) return; smoke(t.x, .6, t.y, 8, .7, .28, 1.4, D.ash, .5, 1.1); for (let i = 0; i < 8; i++) shards.add(t.x, .6, t.y, rnd(-1.4, 1.4), rnd(1.5, 3), rnd(-1.4, 1.4), .08, .02, .06, D.ash, 1.4); }

  function state(t, dt) { // what a tank is going through, read off its numbers, so host and guests see the same
    const cl = t.cloak || 0, { x, y } = t, r = t.r || TANK_R, w = was.get(t.id) || {}; was.set(t.id, w); const mx = x - (w.x ?? x), my = y - (w.y ?? y), md = hypot(mx, my); w.x = x; w.y = y; const under = t.under || 0;
    if (cl < .5 && under < .4) {
      if (t.stun > 0) { // the crew is dazed: dust off every plate, smoke out of the hatch, a short in the wiring now and then
        if (chance(dt, 14)) parts.add(K.SMOKE, x + rnd(-r, r) * .5, .6, y + rnd(-r, r) * .5, rnd(-.2, .2), rnd(.5, 1), rnd(-.2, .2), rnd(.7, 1.3), .08, .3, random() < .5 ? D.gas : D.soot, .7, .45, 1); if (chance(dt, 7)) { const px = x + rnd(-r, r) * .6, py = y + rnd(-r, r) * .6; sparks(px, .6, py, 5, 2, D.zap, null, PI, 2.2); flash(px, .6, py, .2, D.zap, 2.2, .06); } }
      if (t.slow > .2) { if (chance(dt, 20)) { const q = t.a || 0, sd = random() < .5 ? 1 : -1; parts.add(K.SMOKE, x - sin(q) * r * .7 * sd - cos(q) * rnd(-r, r), .08, y + cos(q) * r * .7 * sd - sin(q) * rnd(-r, r), rnd(-.4, .4), rnd(.2, .7), rnd(-.4, .4), rnd(.4, .8), .08, .26, random() < .4 ? D.soil : C.dust, .7, .55, 1.5); } if (chance(dt, 6)) shards.add(x + rnd(-r, r), .1, y + rnd(-r, r), rnd(-.6, .6), rnd(1, 2), rnd(-.6, .6), .08, .05, .07, D.soil, .8); } // the tracks grind without gripping
      const j = jams.get(t.id); if (j !== undefined) { if (j <= 0) jams.delete(t.id); else { jams.set(t.id, j - dt); const gx = x + cos(t.ta) * r * 1.3, gy = y + sin(t.ta) * r * 1.3; if (chance(dt, 18)) sparks(gx, .5, gy, 2, 1.8, C.hot, null, PI, 1.6); if (chance(dt, 9)) parts.add(K.SMOKE, gx, .5, gy, 0, .8, 0, .7, .05, .2, D.soot, .7, .6, 1); } }
    }
    if (under > .25 && FOES[t.k]?.boss) { if (chance(dt, md > .002 ? 34 : 9)) smoke(x, .12, y, 1, .6, .62, 1.3, random() < .5 ? D.gas : D.ash, .5, .3); } // in its own smoke, which drifts after it
    else if (under > .25 && (md > .002 || chance(dt, 8))) { const q = r * 1.25; glyphs.add(G.DOT, x, .03, y, q * 1.15, D.black, 0, .5, .75); for (let i = dt * 110 + random() | 0; i > 0; i--) shards.add(x + rnd(-q, q) * .6, .08, y + rnd(-q, q) * .6, rnd(-.5, .5), rnd(.8, 2), rnd(-.5, .5), rnd(.14, .27) * r / .42, rnd(.08, .16) * r / .42, rnd(.14, .25) * r / .42, random() < .6 ? D.soil : C.dust, rnd(.35, .75)); if (chance(dt, 26)) smoke(x, .06, y, 1, .5, .34 * r / .42, .8, D.soil, .5, .4); } // a furrow on the move
    if (t.k === 'm' && t.st) { // the fuse: sparks from the casks, thicker in the run, spitting where it lies
      const hot = t.st === 1 ? 34 : 60, c = cos(t.a), s = sin(t.a); if (chance(dt, hot)) sparks(x + c * .08, .6, y + s * .08, 2, t.st === 3 ? 3 : 1.8, C.hot, null, PI, 2); if (chance(dt, 16)) smoke(x - c * .2, .7, y - s * .2, 1, .5, .14, .8, D.soot, .55, .7);
      if (t.st < 3 && chance(dt, 26)) smoke(x - c * r, .1, y - s * r, 1, 1.2, .24, .6, C.dust, .5, .5);
    }
    if ((FOES[t.k]?.boss || t.k === 'q') && t.phase > 0 && under < .4 && cl < .5) { // hit hard: smoke from the engine deck, then an open fire
      const c = cos(t.a), s = sin(t.a), h = r * .62, bad = t.phase > 1, bx = x - c * r * .62, by = y - s * r * .62; if (chance(dt, bad ? 20 : 9)) smoke(bx, h, by, 1, .3, bad ? .34 : .24, bad ? 2.2 : 1.7, bad ? D.soot : C.smoke, bad ? .62 : .4, 1.3);
      if (bad) { for (let i = 0; i < 3; i++) tongue(bx - s * (i - 1) * .16, h, by + c * (i - 1) * .16, sin(time * 3 + i) * .15, 1, 0, .09, .24 + .2 * flick(11, i * 2.1), C.flame, 1.1, 0, (i * .31 + time * .9) % 1); if (chance(dt, 3)) embers(bx, h, by, 1, .5, C.ember); } }
    if (t.k !== 'p') { if (FOES[t.k]?.boss && md > dt * 4 && md < 1.5) { if (chance(dt, 45)) smoke(x - mx / md * r, .15, y - my / md * r, 1, .8, .5, .9, C.dust, .55, .5); if (chance(dt, 18)) sparks(x + mx / md * r, .2, y + my / md * r, 3, 4, C.hot, atan2(my, mx) + PI, .9, 1.4); } return; }
    if (t.act > 0) {
      if (t.cls === 0) { for (const o of tanks.values()) if (o.k === 'p' && (o === t || hypot(o.x - x, o.y - y) <= SKILLS[0].reach)) { if (chance(dt, 5)) shards.add(o.x, .6, o.y, -sin(o.ta) * rnd(.6, 1.4), rnd(1.4, 2.4), cos(o.ta) * rnd(.6, 1.4), .09, .035, .035, D.brass, 1.2); if (chance(dt, 9)) parts.add(K.SMOKE, o.x + cos(o.ta) * .72, .5, o.y + sin(o.ta) * .72, rnd(-.1, .1), .6, rnd(-.1, .1), 1, .04, .16, D.gas, .6, .35, .8); } } // the loaders work at double speed: hot barrels, empty cases
      else if (t.cls === 1 && md > .01) { const a = atan2(my, mx), fx = x + cos(a) * .6, fy = y + sin(a) * .6; for (let i = 0; i < 3; i++) { const q = a + PI + rnd(-.9, .9); parts.add(K.SMOKE, fx, .15, fy, cos(q) * rnd(.5, 2), rnd(.3, 1), sin(q) * rnd(.5, 2), rnd(.5, .9), .1, .36, C.dust, .4, .5, 2); } if (chance(dt, 20)) shards.add(fx, .15, fy, cos(a) + rnd(-1.5, 1.5), rnd(1, 2.6), sin(a) + rnd(-1.5, 1.5), .12, .07, .1, D.soil, .9); } // a bow wave of dirt
      else if (t.cls === 2 && md > .01) { for (let i = 0; i < 2; i++) parts.add(K.SMOKE, x - mx * i * .5 - mx / md * .4, i ? .1 : .35, y - my * i * .5 - my / md * .4, rnd(-.3, .3), rnd(.2, .5), rnd(-.3, .3), rnd(.5, .9), .1, .34, i ? C.dust : D.soot, .6, .42, 1.6); }
    }
    const lj = t.p ? t.p.indexOf(PAS.lamp) : -1; if (lj >= 0 && under < .4) { const R = LAMP_R + LAMP_MORE * max(0, (t.pg?.[lj] || 1) - 1), o = dronePos(t.id, 'lamp'), lx = o ? o.x : x + sin(t.ta) * .25, ly = o ? o.y : y - cos(t.ta) * .25, a = o ? o.a : fin(t.ta); glyphs.add(G.CONE, lx, .031, ly, R * 1.1, D.pale, .26, .34, 0, a); glyphs.add(G.POOL, lx + cos(a) * R * .62, .031, ly + sin(a) * R * .62, R * .32, D.pale, .13); }
    let q = spins.get(t.id); if (q !== undefined) { spins.set(t.id, q -= dt); if (q <= 0) spins.delete(t.id); else { const o = dronePos(t.id, 'flail'), dx = (o ? o.wx : x + 1.2) - x, dy = (o ? o.wy : y) - y, a = atan2(dy, dx), R = max(.3, hypot(dx, dy)), px = x + cos(a) * R, py = y + sin(a) * R; for (let i = 0; i < 3; i++) { const b = a - i * .16; line(K.BAR, x + cos(b) * R, .34, y + sin(b) * R, x + cos(b - .16) * R, .34, y + sin(b - .16) * R, .06 - i * .015, C.iron, 1, .5 - i * .15); } if (chance(dt, 45)) parts.add(K.SMOKE, px, .1, py, -sin(a) * .8, .3, cos(a) * .8, .6, .08, .26, C.dust, .7, .45, 1.4); } }
    q = stitches.get(t.id); if (q !== undefined) { const n = q - dt; if (n <= 0) stitches.delete(t.id); else stitches.set(t.id, n); const at = [1.45, 1.1, .75, .4]; for (let i = 0; i < 4; i++) if (q > at[i] && n <= at[i]) { const o = from(t.id, 'stitcher', x, y), px = o.x + cos(o.a) * .18, py = o.y + sin(o.a) * .18; flash(px, .42, py, .42, D.zap, 2.6, .12); sparks(px, .42, py, 14, 3.4, C.hot, t.a - PI / 2, 1.1, 2.6); lights.flash(px, .8, py, C.hot, 9, .14, 3.5); if (i === 3) bar(px - cos(t.a) * .1, .45, py - sin(t.a) * .1, px + cos(t.a) * .75, .45, py + sin(t.a) * .75, .05, .4, D.zap, 1.8); } }
  }

  return {
    trail, shell, coals, burning, aimBomb, aimFire, burst, bounce, fizzle,
    fire(ev, slot, me) { if (ev.k === 'p') muzzle(ev, slot, me); else foeMuzzle(ev); },
    /** Once a frame, before the shells: who stands where, and what stops fire. */
    track(list, dt, stops) { hit = stops; tanks.clear(); for (const t of list) if (t.alive) tanks.set(t.id, t); for (const t of tanks.values()) state(t, dt); for (const id of was.keys()) if (!tanks.has(id)) { was.delete(id); jams.delete(id); spins.delete(id); stitches.delete(id); } },
    event(ev) { switch (ev.e) { case 'flame': return flame(ev); case 'lob': return lob(ev); case 'mark': return mark(ev); case 'pas': return passive(ev); case 'skill': return skill(ev); case 'burrow': case 'surface': return deep(ev); case 'fuse': return digIn(ev); case 'charge': return charge(ev); case 'crack': return crack(ev); case 'pull': return pull(ev); case 'pair': return pair(ev); case 'pick': return pick(ev); case 'spent': return spent(ev); } },
    update(dt, t) {
      time = t; for (const f of fires) burn(f, dt); fall(dt); for (const b of crows) if (b.t > 0) crowNow(b, dt);
      for (const c of chains) if (c.t > 0) { const f = pose(c.id), o = c.by && pose(c.by); if (f) { c.x = f.x; c.y = f.y; } else c.t = min(c.t, .12); if (o) { c.x2 = o.x; c.y2 = o.y; } const k = min(1, c.t * 6); c.t -= dt; line(K.CHAIN, c.x2, .5, c.y2, c.x, .5, c.y, .085, D.chain, 1.05 * k, k); if (f && chance(dt, 30)) { sparks(c.x, .15, c.y, 2, 2.4, C.hot); smoke(c.x, .08, c.y, 1, .5, .3, .6, C.dust, .4, .2); } }
    },
    clear() { for (const l of [fires, lobs, marks, crows, chains]) for (const q of l) q.t = 0; for (const m of [spins, jams, stitches, was, tanks]) m.clear(); gone.length = 0; bombs.count = 0; bombs.visible = false; },
    dispose() { scene.remove(bombs); geo.dispose(); mat.dispose(); bombs.dispose(); },
  };
}
