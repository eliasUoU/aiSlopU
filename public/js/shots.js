// Everything the arms do on screen: trails, muzzles and marks of the guns, fire, bombs, chains, passive arms and class abilities.
// It owns no draw call but one (the bombs): the rest goes through the particle, shard and glyph pools of fx.js, all of fixed size.
// Colour rule: a crew's work is pale metal and its livery; a foe's is black and blood red. Rarity colours appear only where something is picked up.
import * as THREE from 'three';
import { FOES, LIVERY, TANK_R, SKILLS, HOUND, BEE } from './const.js';
import { GUNS, PASSIVES, RARITY, ITEMS } from './items.js';
import { bombGeometry } from './models.js';
import { ironMaterial } from './kit.js';
import { statsOf } from './rogue.js';
import { dronePos } from './drones.js';

const { sin, cos, random, min, max, PI, hypot, abs, floor, atan2 } = Math, TAU = PI * 2, S = 1.15; // S: how large a crew's hull is drawn
const rnd = (a, b) => a + (b - a) * random(), lin = h => new THREE.Color(h), fin = (v, d = 0) => Number.isFinite(v) ? v : d;
const idx = l => Object.fromEntries(l.map((q, i) => [q.key, i])), GUN = idx(GUNS), PAS = idx(PASSIVES);
const PERCH = [-.6, .8, -.6], CROW_S = 1.9;            // where a crow turns back to if its drone (js/drones.js) is not to be found, and how long it is away
const LAMP_R = 6, LAMP_MORE = 1.5;                     // reach of the Watch Lamp, and what each further copy adds

export function createShots(X) {
  const { scene, parts, glyphs, xray, shards, lights, ring, shake, decals, sparks, embers, smoke, debris, spall, C, K, G } = X;
  const D = { bone: lin(0xe8dcbc), pale: lin(0xfff2cc), wax: lin(0xf2e6c4), bronze: lin(0x7fae90), copper: lin(0xe08a48), steel: lin(0xaab0b8), chain: lin(0xa39a88), tar: lin(0x0d0a08), soot: lin(0x0c0a09), ash: lin(0x8d857a), red: lin(0xff2a10), deep: lin(0xc81a08), fire: lin(0xff5210), yolk: lin(0xffa82e), gold: lin(0xffd27a), tin: lin(0x8f98ad), steam: lin(0xb9b6ae), soil: lin(0x3c2c1c), zap: lin(0xfff6d8), black: lin(0x000000), glint: lin(0xf2fbff) };
  const liv = LIVERY.map(l => lin(l.glow)), livery = s => liv[s >= 0 && s < 4 ? s | 0 : 0], rar = RARITY.map(r => lin(r.color));
  const tanks = new Map(), was = new Map(); let time = 0, hit = () => false;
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
  const candle = (x, h, y, s, c, seed) => { line(K.BAR, x, h, y, x, h + s, y, s * .2, D.wax, .55, .9); tongue(x, h + s * .9, y, sin(time * 5 + seed) * .12, 1, .1, s * .2, s * (1.1 + .3 * flick(17, seed)), c, 1.5, 0, (seed * .37 + time * .7) % 1); };
  const arcs = (x, y, a, n, c, k) => { for (let i = 0; i < n; i++) { const r = .28 + i * .2, w = .75 - i * .08; let px = x + cos(a - w) * r, py = y + sin(a - w) * r; for (let j = 1; j <= 4; j++) { const q = a - w + w * j / 2, X1 = x + cos(q) * r, Y1 = y + sin(q) * r; bar(px, .45, py, X1, .45, Y1, .022, .2 + i * .07, c, k * (1 - i * .22)); px = X1; py = Y1; } } }; // sound leaving a bell
  const cracks = (x, y, n, r, c, k, life) => { for (let i = 0; i < n; i++) { let a = i / n * TAU + random(), px = x, py = y; for (let j = 0; j < 3; j++) { const l = r * rnd(.25, .42), qx = px + cos(a) * l, qy = py + sin(a) * l; bar(px, .05, py, qx, .05, qy, .05 - j * .012, life * rnd(.7, 1.1), c, k); px = qx; py = qy; a += rnd(-.8, .8); } } };
  const dirt = (x, y, n, sp, up = 1) => { for (let i = 0; i < n; i++) { const a = random() * TAU, v = sp * rnd(.2, 1); shards.add(x + cos(a) * .2, .1, y + sin(a) * .2, cos(a) * v, rnd(2.5, 6) * up, sin(a) * v, rnd(.07, .2), rnd(.05, .12), rnd(.07, .17), i % 3 ? D.soil : C.dust, rnd(.9, 1.9)); } smoke(x, .1, y, 5 + n * .3 | 0, sp * .8, .5, 1.1, D.soil, .55, 1); };
  const flash = (x, h, y, s, c, k, life = .1) => parts.add(K.FLASH, x, h, y, 0, 0, 0, life, s, s * .6, c, k);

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
  const FOE_BOMB = lin(0x4a2a24), rise = d => min(3.4, .9 + .27 * d);
  const arcAt = (b, f) => { const d = hypot(b.x2 - b.x, b.y2 - b.y); V.set(b.x + (b.x2 - b.x) * f, .55 * (1 - f) + .1 * f + 4 * rise(d) * f * (1 - f), b.y + (b.y2 - b.y) * f); return V; };

  // ---- guns
  /** The wake of a shell: (x,y) now, step = how far it has come since the last call. */
  function trail(x, y, vx, vy, c, fast, w, foe, step) {
    const v = hypot(vx, vy) || 1, ux = vx / v, uy = vy / v, j = () => rnd(-.03, .03);
    if (foe) { // soot with a red heart, short
      parts.add(K.SMOKE, x + j(), .45, y + j(), rnd(-.08, .08), .25, rnd(-.08, .08), fast ? .45 : .62, .065, .17, D.soot, .8, .5, 1);
      if (fast) bar(x, .45, y, x - ux * step * 1.4, .45, y - uy * step * 1.4, .04, .2, D.red, 1.2); else if (random() < .75) parts.add(K.GLOW, x + j(), .45, y + j(), vx * .05, rnd(.05, .3), vy * .05, .22, .06, .012, D.red, 1.5, 0, 1); return; }
    switch (w) {
      case GUN.nail: bar(x, .45, y, x - ux * step * 1.5, .45, y - uy * step * 1.5, .026, .15, c, 1.7); break;
      case GUN.scatter: if (random() < .6) parts.add(K.GLOW, x, .45, y, rnd(-.5, .5), rnd(.3, 1.1), rnd(-.5, .5), .32, .036, .01, random() < .5 ? C.hot : c, 2.4, 0, .5, 5, .03); break;
      case GUN.skipper: if (random() < .36) parts.add(K.GLOW, x, .45, y, 0, 0, 0, .62, .075, .03, D.copper, 1.5, .25, 0); if (random() < .4) parts.add(K.GLOW, x, .45, y, 0, 0, 0, .3, .045, .01, c, 1.8); break; // beads on a string
      case GUN.censer: parts.add(K.SMOKE, x - ux * .25, .55, y - uy * .25, rnd(-.12, .12), .55, rnd(-.12, .12), 1.25, .08, .36, D.ash, .2, .3, 1); if (random() < .5) parts.add(K.GLOW, x + rnd(-.12, .12), .42, y + rnd(-.12, .12), rnd(-.4, .4), rnd(0, .7), rnd(-.4, .4), .7, .04, .012, C.ember, 2.8, 0, 1, 4); if (random() < .3) parts.add(K.GLOW, x, .5, y, 0, 0, 0, .3, .07, .02, c, 1.4); break;
      case GUN.psalm: bar(x, .45, y, x - ux * step * 1.3, .45, y - uy * step * 1.3, .032, .34, c, 1.15); break;
      case GUN.vigil: bar(x, .45, y, x - ux * step * 1.1, .45, y - uy * step * 1.1, .05, 1.1, c, .9); bar(x, .45, y, x - ux * step * 1.1, .45, y - uy * step * 1.1, .02, .75, C.white, 1.3); if (random() < .3) parts.add(K.SMOKE, x, .45, y, rnd(-.1, .1), .22, rnd(-.1, .1), 1.3, .05, .15, D.steam, .15, .14, .5); break;
      case GUN.splitbell: if (random() < .5) parts.add(K.SMOKE, x, .42, y, rnd(-.1, .1), .2, rnd(-.1, .1), .65, .06, .17, D.bronze, .3, .28, 1); if (random() < .5) parts.add(K.GLOW, x - uy * rnd(-.13, .13), .45, y + ux * rnd(-.13, .13), 0, .1, 0, .32, .045, .01, c, 1.8); break;
      case GUN.gaff: if (random() < .25) parts.add(K.GLOW, x, .45, y, 0, .1, 0, .2, .04, .01, c, 1.6); break;
      case GUN.wicks: if (random() < .5) parts.add(K.GLOW, x + j(), .55, y + j(), vx * .1, rnd(.2, .5), vy * .1, .5, .05, .012, D.gold, 1.6, 0, 1, -.3); if (random() < .3) parts.add(K.SMOKE, x, .6, y, rnd(-.06, .06), .5, rnd(-.06, .06), 1, .03, .12, D.steam, .15, .16, 1); if (random() < .05) shards.add(x, .4, y, vx * .1, .5, vy * .1, .045, .045, .045, D.wax, 1.6); break;
      case GUN.gutter: bar(x, .45, y, x - ux * step * 1.3, .45, y - uy * step * 1.3, .03, .16, c, 1.4); if (random() < .5) parts.add(K.GLOW, x, .45, y, -ux * rnd(1, 3) + rnd(-.8, .8), rnd(.4, 1.8), -uy * rnd(1, 3) + rnd(-.8, .8), .28, .03, .008, C.hot, 2.4, 0, .5, 5, .03); break; // sparks off the teeth
      case GUN.shackle: if (random() < .4) parts.add(K.GLOW, x + j(), .45, y + j(), 0, .1, 0, .3, .05, .01, c, 1.6); break;
      case GUN.winch: bar(x, .45, y, x - ux * step * 1.2, .45, y - uy * step * 1.2, .045, .3 + v * .03, c, .5 + v * .06); if (v > 9 && random() < .4) parts.add(K.SMOKE, x, .45, y, rnd(-.1, .1), .2, rnd(-.1, .1), .8, .05, .16, D.steam, .2, .2, .8); break;
      case GUN.revenant: parts.add(K.SMOKE, x + j(), .45, y + j(), rnd(-.12, .12), rnd(.1, .3), rnd(-.12, .12), .8, .07, .16, c, .35, .22, 1); if (random() < .35) parts.add(K.GLOW, x - uy * rnd(-.12, .12), .45, y + ux * rnd(-.12, .12), 0, .2, 0, .5, .05, .01, D.pale, 1.3); break; // a shroud behind it
      case GUN.glass: if (random() < .4) parts.add(K.GLOW, x + rnd(-.08, .08), .45, y + rnd(-.08, .08), 0, 0, 0, rnd(.1, .3), .035, .01, random() < .5 ? D.glint : c, 2.4); break; // it glints
      case HOUND: if (random() < .5) parts.add(K.SMOKE, x - ux * .15, .06, y - uy * .15, rnd(-.3, .3), .3, rnd(-.3, .3), .5, .06, .2, C.dust, .4, .4, 1.5); if (random() < .12) parts.add(K.GLOW, x, .2, y, rnd(-.4, .4), rnd(.5, 1), rnd(-.4, .4), .3, .03, .01, C.hot, 2, 0, 1, 5); break;
      case BEE: if (random() < .5) parts.add(K.GLOW, x, .55, y, 0, 0, 0, .16, .03, .008, D.gold, 1.5); break;
      default: parts.add(K.GLOW, x + j(), .45, y + j(), vx * .06, rnd(.05, .3), vy * .06, .27, .06, .01, c, 1.6, 0, 1); if (random() < .3) parts.add(K.SMOKE, x, .45, y, 0, .25, 0, .7, .04, .14, C.dust, .09, .16, 1);
    }
  }
  /** What every living shell shows each frame besides its model. big: loaded by the Tally Bones, it will burst. */
  function shell(s, e) {
    const foe = s.k !== 'p', v = hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
    if (foe) { glyphs.add(G.DOT, s.x, .028, s.y, .34, D.red, 0, .5, .4); glyphs.add(G.POOL, s.x, .03, s.y, .62, D.red, .6 + .15 * flick(23, e.seed)); xray.add(G.DOT, s.x, .45, s.y, .1, D.red, .8); lights.hold(s.id, s.x, .6, s.y, D.red, 4.5, 3); return; }
    const w = s.w | 0, r = [.55, .4, .32, .55, .95, .42, .5, .5, .5, .62, .45, .5, .5, .42, .55, .5, .36, .6, .24][w] || .5; glyphs.add(G.DOT, s.x, .028, s.y, r * .8, e.c, 0, .5, X.under()); glyphs.add(G.POOL, s.x, .03, s.y, r, w === GUN.censer ? C.ember : e.c, .55); if (w === GUN.censer) glyphs.add(G.POOL, s.x, .031, s.y, .5, e.c, .6); xray.add(G.DOT, s.x, .45, s.y, .1, e.c, .8);
    if (w !== GUN.gaff) lights.hold(s.id, s.x, .6, s.y, w === GUN.censer ? C.ember : e.c, s.big || w === GUN.censer || w === GUN.vigil ? 8 : 4, 3.2);
    if (w === GUN.gaff) { const o = pose(s.owner); if (o) { const mx = o.x + cos(o.ta) * .6, my = o.y + sin(o.ta) * .6; if (hypot(mx - s.x, my - s.y) > .5) line(K.CHAIN, mx, .5, my, s.x - ux * .5, .45, s.y - uy * .5, .06, D.chain, .8, 1); } }
    if (w === GUN.shackle && s.link) { if (s.id % 2 === 0) half = { id: s.id, x: s.x, y: s.y }; else if (half && half.id === s.id - 1) { line(K.CHAIN, half.x, .45, half.y, s.x, .45, s.y, .07, D.chain, 1, 1); half = null; } }
    if (w === GUN.gutter && s.b !== undefined && chance(.016, 20) && s.turned) sparks(s.x, .4, s.y, 2, 2.6, C.hot, atan2(-uy, -ux), .5, 1.4);
    if (w === HOUND || w === BEE) return;
    if (w === GUN.wicks) { const f = flick(19, e.seed); tongue(s.x + ux * .08, .56, s.y + uy * .08, -ux * .55, .9, -uy * .55, .085, .34 + .08 * f, D.gold, 1.6, 0, (e.seed + time * .9) % 1); }
    if (s.big || s.burst && w !== GUN.censer) { for (let i = 0; i < 2; i++) { const q = time * 9 + i * PI; parts.now(K.GLOW, s.x + cos(q) * .24, .47, s.y + sin(q) * .24, 0, 0, 0, .085, C.hot, 2.2); } tongue(s.x - ux * .1, .46, s.y - uy * .1, -ux, .1, -uy, .15, .85 + .15 * flick(21, e.seed), C.flame, 1.3, 0, (e.seed + time * 1.3) % 1); }
  }
  let half = null; // the first shell of a chained couple, until its fellow comes round
  function muzzle(ev, slot, me) {
    const w = ev.w | 0, a = fin(ev.a), t = pose(ev.id), ca = cos(a), sa = sin(a), c = livery(slot); let x = ev.x + ca * .05, y = ev.y + sa * .05; const h = .47;
    const cone = (n, sp, spread, col, up = 1) => sparks(x, h, y, n, sp, col, a, spread, up), puff = (n, sz, alpha, col = C.dust, along = .5) => { for (let i = 0; i < n; i++) parts.add(K.SMOKE, x, h, y, ca * rnd(.4, 2.2) * along + rnd(-.3, .3), rnd(.2, .6), sa * rnd(.4, 2.2) * along + rnd(-.3, .3), rnd(.5, .95), sz * .4, sz * rnd(1, 1.5), col, alpha * .6, alpha, 2.2); };
    let L = 12;
    switch (w) {
      case GUN.nail: bar(x, h, y, x + ca * 1.05, h, y + sa * 1.05, .055, .08, C.white, 2.4); flash(x, h, y, .22, C.hot, 2.4, .06); cone(4, 7, .12, c, .5); break;
      case GUN.scatter: for (const d of [-.42, 0, .42]) { const q = a + d; bar(x, h, y, x + cos(q) * .55, h, y + sin(q) * .55, .09, .1, C.hot, 1.9); } cone(16, 6, .55, C.hot, 1.4); puff(6, .3, .45); break;
      case GUN.skipper: flash(x, h, y, .3, D.copper, 2.4); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; parts.add(K.SMOKE, x + ca * .1, h + sin(q) * .12, y + sa * .1, ca * 1.3 - sa * cos(q) * .9, sin(q) * .9, sa * 1.3 + ca * cos(q) * .9, .5, .05, .13, C.dust, .3, .4, 2.5); } cone(5, 4, .3, D.copper); break; // a puff blown as a ring
      case GUN.censer: flash(x, h, y, .5, C.flame, 1.4, .14); cone(16, 3.2, .7, C.ember, 2.4); puff(8, .42, .55, D.ash, .7); break;
      case GUN.psalm: { const bx = t ? t.x + ca * .62 : x, by = t ? t.y + sa * .62 : y; for (const q of [1, -1]) { const px = bx - sa * .17 * q, py = by + ca * .17 * q; flash(px, h, py, .3, C.hot, 2.4, .09); bar(px, h, py, px + ca * .42, h, py + sa * .42, .05, .1, c, 2); for (let i = 0; i < 4; i++) parts.add(K.SMOKE, px, h, py, ca * rnd(.4, 1.3) - sa * q * .6, rnd(.4, .9), sa * rnd(.4, 1.3) + ca * q * .6, .7, .06, .16, D.steam, .25, .32, 2); } break; }
      case GUN.vigil: flash(x, h, y, .75, C.white, 3, .12); bar(x, h, y, x + ca * 1.5, h, y + sa * 1.5, .12, .12, C.white, 2.6); for (const q of [1, -1]) { bar(x, h, y, x - sa * q * .65 - ca * .2, h, y + ca * q * .65 - sa * .2, .09, .11, C.hot, 2); for (let i = 0; i < 6; i++) parts.add(K.SMOKE, x, h, y, -sa * q * rnd(1, 3.6) - ca * .6, rnd(.1, .5), ca * q * rnd(1, 3.6) - sa * .6, rnd(.6, 1.2), .12, .34, D.steam, .3, .4, 3); } cone(12, 8, .16, c, .8); L = 34; if (me) shake(.2); break; // breath out of both sides of the brake
      case GUN.mortar: for (let i = 0; i < 12; i++) parts.add(K.SMOKE, x + rnd(-.1, .1), .6, y + rnd(-.1, .1), ca * rnd(0, .7) + rnd(-.25, .25), rnd(1.2, 3.8), sa * rnd(0, .7) + rnd(-.25, .25), rnd(.7, 1.3), .12, .42, i % 3 ? C.dust : C.smoke, .5, .55, 1.8); flash(x, .75, y, .55, C.hot, 2.4, .12); sparks(x, .8, y, 14, 1.6, C.ember, null, PI, 6); if (t) smoke(t.x, .06, t.y, 10, 2.6, .34, .6, C.dust, .4, .15); L = 26; if (me) shake(.22); break; // straight up, and the hull thumps the dust
      case GUN.splitbell: flash(x, h, y, .38, D.gold, 2, .11); arcs(x, y, a, 3, D.bronze, 1.5); cone(6, 4, .4, D.gold); puff(2, .22, .3); break;
      case GUN.gaff: for (let i = 0; i < 9; i++) parts.add(K.SMOKE, x, h, y, -sa * rnd(-2.6, 2.6) - ca * rnd(0, .8), rnd(.1, .5), ca * rnd(-2.6, 2.6) - sa * rnd(0, .8), .5, .07, .22, D.steam, .3, .42, 3.4); for (let i = 0; i < 4; i++) shards.add(x, h, y, ca * 2 + rnd(-1, 1), rnd(1.5, 3), sa * 2 + rnd(-1, 1), .11, .02, .03, C.bone, .8); L = 3; break; // a spring and a rope: no fire at all
      case GUN.wicks: for (const d of [-.5, 0, .5]) { const px = x - ca * .12 + cos(a + d * 1.8) * .16, py = y - sa * .12 + sin(a + d * 1.8) * .16; parts.add(K.TONGUE, px, h + .18, py, cos(a + d) * .15, 1.1, sin(a + d) * .15, .32, .1, .03, D.gold, 1.7, 0, 1, 0, .16); smoke(px, .55, py, 2, .25, .15, .8, D.steam, .3, .9); } cone(6, 1.8, 1, D.gold, 2.4); for (let i = 0; i < 3; i++) shards.add(x, h, y, ca + rnd(-1, 1), rnd(1, 2), sa + rnd(-1, 1), .045, .045, .045, D.wax, 1.4); L = 8; break;
      case GUN.ashhose: break;
      case GUN.gutter: flash(x, h, y, .32, D.glint, 2.4, .08); for (let i = 0; i < 10; i++) { const q = a + rnd(-1.3, 1.3); bar(x, h, y, x + cos(q) * rnd(.2, .5), h, y + sin(q) * rnd(.2, .5), .02, .12, C.hot, 2); } cone(9, 5, .3, C.hot, 1.2); break; // a grindstone's shower
      case GUN.shackle: for (const q of [1, -1]) { const px = x - sa * .11 * q, py = y + ca * .11 * q; flash(px, h, py, .32, C.hot, 2.3, .09); bar(px, h, py, px + cos(a + q * .2) * .5, h, py + sin(a + q * .2) * .5, .05, .1, c, 1.8); } puff(4, .26, .4); for (let i = 0; i < 5; i++) shards.add(x, h, y, ca * rnd(.5, 2) + rnd(-1, 1), rnd(1, 2.4), sa * rnd(.5, 2) + rnd(-1, 1), .06, .03, .06, D.chain, 1); break;
      case GUN.winch: for (const q of [1, -1]) bar(x - sa * .34 * q - ca * .2, h, y + ca * .34 * q - sa * .2, x, h, y, .035, .16, D.bone, 1.5); flash(x, h, y, .46, C.hot, 2, .1); puff(6, .3, .45, C.dust, .9); for (let i = 0; i < 5; i++) shards.add(x, h, y, ca + rnd(-1.4, 1.4), rnd(1, 2.6), sa + rnd(-1.4, 1.4), .1, .02, .03, C.wood, 1.1); L = 14; if (me) shake(.12); break; // the arms of it spring straight
      case GUN.revenant: flash(x, h, y, .44, c, 1.9, .16); for (let i = 0; i < 9; i++) { const q = a + rnd(-.7, .7); parts.add(K.SMOKE, x + cos(q) * .7, h, y + sin(q) * .7, -cos(q) * 1.6, rnd(.1, .4), -sin(q) * 1.6, .45, .1, .03, i & 1 ? c : D.steam, .5, .4, 1); } puff(3, .24, .3, D.steam); break; // the smoke goes back in
      case GUN.glass: flash(x, h, y, .4, D.glint, 2.8, .07); for (let i = 0; i < 12; i++) { const q = a + rnd(-.8, .8), v = rnd(1, 4.5); shards.add(x, h, y, cos(q) * v, rnd(1, 3), sin(q) * v, rnd(.05, .13), .012, rnd(.04, .1), i % 3 ? D.glint : c, rnd(.6, 1.3)); } cone(5, 4, .4, D.glint); break;
      default: flash(x, h, y, .42, C.hot, 2.6, .09); cone(6, 5, .4, c); puff(3, .22, .4);
    }
    if (L) lights.flash(x + ca * .25, .95, y + sa * .25, w === GUN.censer ? C.ember : D.gold, L * 2.1, L > 20 ? .24 : .17, 5 + L * .07); if (me) shake(.08);
  }
  function foeMuzzle(ev) { const { x, y } = ev, a = fin(ev.a), boss = FOES[ev.k]?.boss, k = boss ? 1.5 : 1, fast = (FOES[ev.k]?.shellSpeed || 0) >= 9;
    flash(x, .47, y, .4 * k, C.hot, 2.4, .09); sparks(x, .46, y, 8 * k | 0, 5, D.red, a, .4, 1); smoke(x, .45, y, 4 * k | 0, .6, .26 * k, .9, D.soot, .5, .5); if (fast) bar(x, .47, y, x + cos(a) * .9, .47, y + sin(a) * .9, .06, .1, D.red, 2); lights.flash(x + cos(a) * .25, .95, y + sin(a) * .25, D.yolk, 20 * k, .16, 5); }
  function bounce(ev, slot) {
    const { x, y } = ev, c = ev.k === 'p' ? livery(slot) : D.red;
    if (ev.w === GUN.splitbell && ev.k === 'p') { flash(x, .5, y, .7, D.gold, 2.6, .14); cracks(x, y, 5, .7, D.gold, 1.5, .3); for (let i = 0; i < 11; i++) { const a = random() * TAU, v = rnd(1.5, 4.5); shards.add(x, .5, y, cos(a) * v, rnd(2, 4.5), sin(a) * v, rnd(.1, .2), .03, rnd(.07, .15), i & 1 ? D.bronze : C.rust, rnd(1, 2)); } sparks(x, .5, y, 16, 4.5, D.gold, null, PI, 2.4); ring(x, y, .4, .1, 1.1, .35, D.bronze, 1.2); lights.flash(x, .8, y, D.gold, 16, .2, 5); return; }
    if (ev.w === GUN.glass && ev.k === 'p') { flash(x, .5, y, .5, D.glint, 2.8, .1); for (let i = 0; i < 14; i++) { const a = random() * TAU, v = rnd(1, 4); shards.add(x, .5, y, cos(a) * v, rnd(1.5, 4), sin(a) * v, rnd(.05, .15), .012, rnd(.04, .1), i % 3 ? D.glint : c, rnd(.8, 1.6)); } lights.flash(x, .8, y, D.glint, 9, .14, 4); return; }
    if (ev.w === GUN.revenant && ev.k === 'p') { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; parts.add(K.SMOKE, x + cos(a) * .15, .45, y + sin(a) * .15, -sin(a) * 1.6, .2, cos(a) * 1.6, .5, .1, .03, i & 1 ? c : D.steam, .5, .4, 2); } flash(x, .45, y, .4, c, 2, .14); lights.flash(x, .8, y, c, 8, .16, 4); return; } // it turns about, or comes home
    if (ev.w === GUN.gutter && ev.k === 'p') { flash(x, .45, y, .34, C.hot, 2.4, .1); sparks(x, .45, y, 16, 4.4, C.hot, null, PI, 1.6); lights.flash(x, .7, y, C.hot, 8, .14, 3.5); return; }
    if (ev.w === GUN.shackle && ev.k === 'p') for (let i = 0; i < 6; i++) shards.add(x, .45, y, rnd(-2, 2), rnd(1.5, 3), rnd(-2, 2), .06, .03, .06, D.chain, 1.5);
    if (ev.w === GUN.skipper && ev.k === 'p') { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; bar(x + cos(a) * .13, .45, y + sin(a) * .13, x + cos(a) * .36, .45, y + sin(a) * .36, .025, .16, D.copper, 2); } flash(x, .45, y, .26, c, 1.8); sparks(x, .45, y, 5, 2.6, D.copper); lights.flash(x, .7, y, D.copper, 6, .12, 3); return; }
    sparks(x, .45, y, 9, 3.4, C.hot, null, PI, 1.8); flash(x, .45, y, .22, c, 2); smoke(x, .4, y, 2, .4, .2, .6, C.dust, .35); lights.flash(x, .7, y, C.hot, 5, .12, 3);
  }
  function fizzle(ev) { // a shell ends on stone; how it ends tells what it was
    const { x, y } = ev, w = ev.w === undefined ? -1 : ev.w | 0;
    decals.scorch(x, y, w === GUN.vigil ? .34 : .2, 0, .4);
    switch (w) {
      case GUN.nail: flash(x, .45, y, .3, C.white, 2.2, .07); sparks(x, .45, y, 7, 3.6, C.hot, null, PI, .8); shards.add(x, .45, y, rnd(-.6, .6), 2.4, rnd(-.6, .6), .3, .035, .035, D.steel, 2); break;
      case GUN.scatter: sparks(x, .45, y, 5, 1.8, C.hot, null, PI, 1); smoke(x, .45, y, 1, .3, .14, .5, C.dust, .4); break;
      case GUN.skipper: for (let i = 0; i < 4; i++) shards.add(x, .45, y, rnd(-1.6, 1.6), rnd(1.5, 3), rnd(-1.6, 1.6), .1, .05, .09, D.copper, 1.7); sparks(x, .45, y, 6, 2.2, D.copper); smoke(x, .4, y, 3, .5, .22, .7, C.dust, .4); break;
      case GUN.psalm: flash(x, .45, y, .24, D.pale, 1.8, .09); for (let i = 0; i < 3; i++) parts.add(K.SMOKE, x, .45, y, rnd(-.2, .2), rnd(.7, 1.3), rnd(-.2, .2), .8, .04, .13, D.steam, .3, .36, 1.2); break;
      case GUN.vigil: flash(x, .45, y, .85, C.white, 2.6, .13); cracks(x, y, 6, .75, D.pale, 1.3, .5); sparks(x, .45, y, 20, 6, C.hot, null, PI, 2.4); debris(x, y, 7, C.stone, 3.4, .13); smoke(x, .4, y, 6, 1, .36, 1, C.dust, .5); lights.flash(x, .9, y, C.white, 20, .2, 5); break;
      case GUN.splitbell: for (let i = 0; i < 4; i++) shards.add(x, .45, y, rnd(-2, 2), rnd(1.5, 3), rnd(-2, 2), .11, .03, .08, D.bronze, 1.6); sparks(x, .45, y, 6, 2.4, D.gold); break;
      case GUN.gaff: for (let i = 0; i < 5; i++) shards.add(x, .45, y, rnd(-1.8, 1.8), rnd(1.5, 3.4), rnd(-1.8, 1.8), i ? .17 : .26, .03, i ? .03 : .16, i ? C.wood : D.steel, 1.9); sparks(x, .45, y, 8, 3.6, C.hot, null, PI, 1.2); break;
      case GUN.wicks: for (let i = 0; i < 7; i++) { const a = random() * TAU, v = rnd(.5, 1.8); shards.add(x, .4, y, cos(a) * v, rnd(.8, 2), sin(a) * v, .07, .035, .07, D.wax, 1.8); } for (let i = 0; i < 4; i++) parts.add(K.SMOKE, x + rnd(-.04, .04), .5, y + rnd(-.04, .04), rnd(-.1, .1), rnd(.7, 1.3), rnd(-.1, .1), 1.4, .03, .14, D.steam, .4, .42, .8); break; // blown out: wax and a curl of smoke
      case GUN.gutter: for (let i = 0; i < 5; i++) shards.add(x, .45, y, rnd(-2.2, 2.2), rnd(1.5, 3.4), rnd(-2.2, 2.2), .12, .02, .08, D.steel, 1.8); sparks(x, .45, y, 9, 3, C.hot, null, PI, 1.2); break;
      case GUN.shackle: for (let i = 0; i < 6; i++) shards.add(x, .45, y, rnd(-1.6, 1.6), rnd(1.2, 2.8), rnd(-1.6, 1.6), .07, .03, .05, D.chain, 1.8); sparks(x, .45, y, 6, 2.4, C.hot, null, PI, 1); smoke(x, .4, y, 2, .4, .2, .6, C.dust, .4); break;
      case GUN.winch: debris(x, y, 5, C.stone, 2.8, .11); cracks(x, y, 4, .5, D.pale, 1, .35); sparks(x, .45, y, 10, 3.6, C.hot, null, PI, 1.6); smoke(x, .4, y, 5, .8, .3, .9, C.dust, .5); break;
      case GUN.revenant: for (let i = 0; i < 7; i++) parts.add(K.SMOKE, x + rnd(-.08, .08), .45, y + rnd(-.08, .08), rnd(-.4, .4), rnd(.7, 1.6), rnd(-.4, .4), 1, .09, .02, D.steam, .5, .4, .8); break; // it gives up the ghost
      case GUN.glass: for (let i = 0; i < 8; i++) shards.add(x, .45, y, rnd(-1.8, 1.8), rnd(1, 3), rnd(-1.8, 1.8), rnd(.05, .12), .012, rnd(.04, .08), D.glint, rnd(1, 1.8)); sparks(x, .45, y, 3, 2, D.glint, null, PI, 1); break;
      default: sparks(x, .45, y, 6, 2, C.ember, null, PI, 1); smoke(x, .45, y, 4, .5, .24, .7, C.dust, .5);
    }
  }
  /** After the common explosion: what kind of thing it was that burst. how: 'pot' (Censer), 'tar' (Dripper), else a bomb if one has just landed here. */
  function burst(ev) {
    const { x, y } = ev, r = min(8, max(.2, fin(ev.r, 1)));
    if (ev.how === 'tar') { decals.splash(x, y, r * .7, .8); for (let i = 0; i < 16; i++) { const a = random() * TAU, v = r * rnd(1.2, 4); parts.add(K.SMOKE, x, .3, y, cos(a) * v, rnd(1.5, 4), sin(a) * v, rnd(.4, .8), rnd(.05, .11), .04, D.tar, 1, .95, .8, 9, .05); } return; }
    if (ev.how === 'pot') { for (let i = 0; i < 14; i++) { const a = random() * TAU, v = r * rnd(1, 3.4); shards.add(x, .4, y, cos(a) * v, rnd(1.5, 4), sin(a) * v, .07, .06, .07, i % 3 ? C.ember : C.iron, rnd(.8, 1.6)); } embers(x, .3, y, 24, r * 2.4, C.ember); smoke(x, .5, y, 10, r * 1.1, r * .6, 2, D.ash, .5, 1); return; }
    for (const q of gone) if (q.t > 0 && hypot(q.x - x, q.y - y) < .5) { q.t = 0; for (let i = 0; i < 16; i++) parts.add(K.SMOKE, x + rnd(-.2, .2), .2, y + rnd(-.2, .2), rnd(-.5, .5), rnd(2, 6.5), rnd(-.5, .5), rnd(.7, 1.4), .16, .5, i & 1 ? D.soil : C.dust, .8, .8, 1.9); dirt(x, y, 14, 3.2, 1.2); ring(x, y, .05, .2, r * 1.25, .4, C.dust, 1.4); return; } // a column of earth
  }

  // ---- passive arms
  function passive(ev) {
    const t = pose(ev.id), { x, y } = ev, tx = t ? t.x : x, ty = t ? t.y : y, a = t ? fin(t.a) : fin(ev.a), at = (f, s) => [tx + (cos(a) * f - sin(a) * s) * S, ty + (sin(a) * f + cos(a) * s) * S];
    switch (ev.k) {
      case PAS.rattle: { const o = from(ev.id, 'rattle', tx, ty), q = atan2(y - o.y, x - o.x), mx = o.x + cos(q) * .22, my = o.y + sin(q) * .22, H = o.h; for (let i = 0; i < 3; i++) { const d = rnd(-.05, .05); bar(mx, H, my, x - sin(q) * d * 3, .45, y + cos(q) * d * 3, .022, .09 + i * .06, D.pale, 2.2); } flash(mx, H, my, .3, C.hot, 2.4, .1); for (let i = 0; i < 4; i++) shards.add(o.x, H, o.y, -sin(q) * rnd(.8, 2), rnd(2, 3.4), cos(q) * rnd(.8, 2), .06, .025, .025, D.gold, 1.1); flash(x, .45, y, .4, C.hot, 2.4, .13); sparks(x, .45, y, 10, 3.4, C.hot, null, PI, 1.6); break; }
      case PAS.flail: spins.set(ev.id, 2); { const { x: px, y: py } = from(ev.id, 'flail', x, y); sparks(px, .6, py, 14, 2.6, C.ember); smoke(px, .6, py, 3, .5, .25, .8, C.smoke, .4); } break;
      case PAS.crow: { const f = near(x, y, 1.2, q => q.k !== 'p'), b = take(crows); Object.assign(b, { t: CROW_S, id: ev.id, foe: f ? f.id : null, x, y, x0: tx, y0: ty, h0: PERCH[1], side: random() < .5 ? 1 : -1, pecked: false }); const o = from(ev.id, 'crow', ...at(PERCH[0], PERCH[2])); feathers(o.x, o.h, o.y, 3); break; }
      case PAS.bellows: for (let i = 0; i < 26; i++) { const q = i / 26 * TAU + rnd(-.1, .1), v = rnd(5, 8.5); parts.add(K.SMOKE, tx + cos(q) * .5, rnd(.15, .5), ty + sin(q) * .5, cos(q) * v, rnd(0, .4), sin(q) * v, rnd(.4, .75), .11, rnd(.24, .42), D.steam, .3, .3, 2.6, 0, .05); } // the blast: air and grit, bent like wind
        for (let i = 0; i < 9; i++) { const q0 = i / 9 * TAU + random() * .4, r0 = rnd(.7, 1.2); let px = tx + cos(q0) * r0, py = ty + sin(q0) * r0; for (let j = 1; j < 5; j++) { const q = q0 + j * .13, r = r0 + j * .36, nx = tx + cos(q) * r, ny = ty + sin(q) * r; bar(px, .35, py, nx, .35, ny, .024, .16 + j * .07, D.bone, .85, .1); px = nx; py = ny; } } break;
      case PAS.dripper: { const o = from(ev.id, 'dripper', x, y); for (let i = 0; i < 6; i++) parts.add(K.SMOKE, o.x, o.h - .1, o.y, (x - o.x) * 3 + rnd(-.2, .2), -.6, (y - o.y) * 3 + rnd(-.2, .2), .3, .06, .04, D.tar, 1, .95, .4, 5, .06); } for (let i = 0; i < 9; i++) parts.add(K.SMOKE, x, .35, y, rnd(-1.1, 1.1), rnd(.5, 2.2), rnd(-1.1, 1.1), rnd(.3, .55), rnd(.045, .09), .03, D.tar, 1, .95, .6, 9, .05); decals.splash(x, y, .34, .7); break;
      case PAS.mirror: { const { x: px, y: py, h: ph } = from(ev.id, 'mirror', ...at(-.45, 0)), q = atan2(y - ty, x - tx); bar(px, ph, py, x, .5, y, .035, .2, D.glint, 1.8); flash(x, .5, y, .95, D.glint, 2.8, .2); flash(px, ph, py, .5, D.glint, 2.2, .3); for (const d of [0, PI / 2]) bar(x - cos(d + q) * .75, .5, y - sin(d + q) * .75, x + cos(d + q) * .75, .5, y + sin(d + q) * .75, .03, .24, D.glint, 2.4); bar(x, .5, y, x + cos(q) * 1.6, .5, y + sin(q) * 1.6, .06, .3, D.glint, 1.4); lights.flash(x, 1, y, D.glint, 18, .22, 5); break; }
      case PAS.stitcher: stitches.set(ev.id, 1.6); break;
      case PAS.hive: { const o = from(ev.id, 'hive', tx, ty), tx_ = o.x, ty_ = o.y; for (let i = 0; i < 6; i++) parts.add(K.GLOW, tx_ + rnd(-.2, .2), rnd(.7, 1), ty_ + rnd(-.2, .2), rnd(-1, 1), rnd(.2, 1), rnd(-1, 1), .35, .04, .01, D.gold, 1.6, 0, 1, 3); { const q = atan2(y - ty, x - tx); bar(tx_, .7, ty_, tx_ + cos(q) * .6, .6, ty_ + sin(q) * .6, .025, .16, D.gold, 1.4); } break; }
      case PAS.toller: { const o = from(ev.id, 'toller', tx, ty), n = max(0, (t?.pg?.[t.p.indexOf(PAS.toller)] || 1) - 1), R = 3 + .5 * n; ring(tx, ty, .5, .3, R, .5, D.bronze, 1.3); ring(tx, ty, .5, .15, R * .7, .45, D.gold, .9); for (let i = 0; i < 5; i++) arcs(tx, ty, i / 5 * TAU, 2, D.bronze, 1.3); flash(o.x, o.h, o.y, .5, D.gold, 2, .14); lights.flash(tx, 1.2, ty, D.gold, 16, .3, 5); break; }
      case PAS.magpie: { const o = from(ev.id, 'magpie', tx, ty); feathers(o.x, .9, o.y, 4); flash(o.x, .8, o.y, .3, D.glint, 2.4, .16); for (let i = 0; i < 6; i++) parts.add(K.GLOW, o.x + rnd(-.25, .25), rnd(.6, 1), o.y + rnd(-.25, .25), 0, rnd(.4, 1.2), 0, .5, .035, .01, D.gold, 2, 0, 1); break; }
      case PAS.hound: { const o = from(ev.id, 'hound', tx, ty); smoke(o.x, .1, o.y, 6, 1.4, .24, .7, C.dust, .45, .2); sparks(tx, .3, ty, 8, 2.4, C.hot, null, PI, 1); break; }
      case PAS.spindle: flash(x, .5, y, .5, C.hot, 2.6, .12); { const q = atan2(y - ty, x - tx) + PI / 2; sparks(x, .5, y, 18, 5, C.hot, q, .5, 1.6); } bar(tx, .6, ty, x, .5, y, .015, .18, D.glint, 1.4); lights.flash(x, .8, y, C.hot, 10, .16, 4); break;
      case PAS.warden: { const q = atan2(y - ty, x - tx); for (let i = -3; i < 3; i++) { const b = q + i * .22, e = b + .22, r = .72; bar(tx + cos(b) * r, .5, ty + sin(b) * r, tx + cos(e) * r, .5, ty + sin(e) * r, .045, .3, D.steel, 2); } flash(x, .5, y, .6, C.hot, 2.2, .12); sparks(x, .5, y, 14, 3.6, C.hot, q, 1, 1.6); lights.flash(x, .9, y, C.hot, 10, .16, 4); break; }
    }
  }
  /** Where the drone of that arm is, to start from. */
  const from = (id, key, x, y) => { const o = dronePos(id, key); return o ? { ...o } : { x, y, h: .7, a: 0 }; };
  function feathers(x, h, y, n) { for (let i = 0; i < n; i++) shards.add(x, h, y, rnd(-1.4, 1.4), rnd(1, 3), rnd(-1.4, 1.4), rnd(.09, .16), .012, .04, i & 1 ? C.smoke : D.tin, rnd(.8, 1.5)); }
  function crowNow(b, dt) {
    const t0 = b.t; b.t -= dt; if (t0 <= 0) return; const t = pose(b.id), f = b.foe && pose(b.foe); const o = dronePos(b.id, 'crow'); if (o) { b.x0 = o.x; b.y0 = o.y; b.h0 = o.h; } else if (t) { b.x0 = t.x + (cos(t.a) * PERCH[0] - sin(t.a) * PERCH[2]) * S; b.y0 = t.y + (sin(t.a) * PERCH[0] + cos(t.a) * PERCH[2]) * S; } if (f) { b.x = f.x + cos(f.ta) * .3; b.y = f.y + sin(f.ta) * .3; }
    const q = 1 - max(0, b.t) / CROW_S, out = min(1, q / .36), back = max(0, (q - .58) / .42), dx = b.x - b.x0, dy = b.y - b.y0, l = hypot(dx, dy) || 1, u = back > 0 ? 1 - back : out, e = u * u * (3 - 2 * u), bow = sin(e * PI) * min(1.6, l * .2) * b.side * (back > 0 ? -1 : 1);
    const x = b.x0 + dx * e - dy / l * bow, y = b.y0 + dy * e + dx / l * bow, h = b.h0 * (1 - e) + .5 * e + sin(min(1, e * 1.02) * PI) * min(2.2, .6 + l * .16) + e * .45 + (out === 1 && !back ? .12 * sin(time * 30) : 0);
    let ax = x - (b.px ?? x), ay = y - (b.py ?? y); if (hypot(ax, ay) < .004) { ax = cos(b.dir || 0); ay = sin(b.dir || 0); } b.dir = atan2(ay, ax); b.px = x; b.py = y;
    glyphs.add(G.DOT, x, .03, y, .16, D.black, 0, .5, .45); parts.now(K.CROW, x, h, y, cos(b.dir) * HALF * .5, 0, sin(b.dir) * HALF * .5, .26, D.tin, .75, 1, .5 + .49 * sin(time * 32 + b.side));
    if (out < 1 || back) { if (chance(dt, 26)) parts.add(K.SMOKE, x, h, y, 0, 0, 0, .35, .06, .02, D.tin, .3, .35); }
    if (out === 1 && !b.pecked) { b.pecked = true; feathers(b.x, .7, b.y, 6); sparks(b.x, .55, b.y, 14, 3, C.hot, null, PI, 2); flash(b.x, .55, b.y, .35, C.hot, 2); if (b.foe) jams.set(b.foe, 2 - CROW_S * .36); }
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
    const ca = cos(f.a), sa = sin(f.a), c = own ? livery(f.slot) : D.red, L0 = f.len[3]; glyphs.add(G.CONE, f.x - ca * .1, .034, f.y - sa * .1, max(.3, L0 * 1.12), D.fire, .5 + .2 * flick(27, f.a), .5, 0, f.a);
    tongue(f.x - ca * .06, .46, f.y - sa * .06, ca, 0, sa, own ? .1 : .13, own ? .34 : .42, own ? C.white : C.hot, .5, 0, (time * 2.7) % 1); if (own) parts.now(K.GLOW, f.x, .47, f.y, 0, 0, 0, .17, c, 1.7);
    f.acc += dt * (boss ? 170 : 120) * (X.low ? .6 : 1);
    while (f.acc >= 1) { f.acc--; const u = rnd(-1, 1), q = u * .4, L = f.len[min(6, max(0, Math.round((u + 1) * 3)))] * rnd(.72, 1), life = rnd(.24, .36), v = L / life, back = random() * dt, hot = random();
      const col = own ? (hot < .16 ? c : hot < .42 ? C.hot : D.fire) : (hot < .25 ? D.yolk : hot < .42 ? D.red : D.fire), x = f.x + cos(f.a + q) * v * back, y = f.y + sin(f.a + q) * v * back;
      if (hot > .9) parts.add(K.SMOKE, x + cos(f.a + q) * L * .6, .5, y + sin(f.a + q) * L * .6, cos(f.a + q) * v * .18, rnd(.6, 1.2), sin(f.a + q) * v * .18, rnd(.5, .9), .14, .34, own ? D.ash : D.soot, .5, own ? .24 : .42, 1.4);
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
    for (const m of marks) if (m.t > 0) { const f = 1 - m.t / m.dur; glyphs.add(G.DANGER, m.x, .036, m.y, m.r * 1.03, D.red, 1.15, f, 1); xray.add(G.DANGER, m.x, .036, m.y, m.r * 1.03, D.red, .45, f, .3); m.t -= dt; }
    for (const b of lobs) { if (b.t <= 0) continue; const f = 1 - b.t / b.dur, far = hypot(b.x2 - b.x, b.y2 - b.y) > .3;
      if (b.own) { glyphs.add(G.LAND, b.x2, .035, b.y2, b.r, b.c, .95, .5, 1, .785); xray.add(G.LAND, b.x2, .035, b.y2, b.r, b.c, .4, .5, .2, .785); }
      if (far) { arcAt(b, min(1, f + .02)); const nx = V.x, nh = V.y, ny = V.z; arcAt(b, f); P.copy(V); const h = P.y; V.set(nx - P.x, nh - P.y, ny - P.z); if (V.lengthSq() < 1e-8) V.set(0, -1, 0); V.normalize(); Q.setFromUnitVectors(FW, V); const s = 1.25 + h * .1; Z.set(s, s, s); M.compose(P, Q, Z).toArray(bombs.instanceMatrix.array, n * 16); const c = b.own ? b.c : FOE_BOMB; col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b; n++;
        glyphs.add(G.DOT, P.x, .04, P.z, .34 - h * .035, D.black, 0, .5, .75); parts.now(K.GLOW, P.x - V.x * .28, h - V.y * .28, P.z - V.z * .28, 0, 0, 0, .16, b.own ? b.c : D.red, 1.9);
        b.puff += dt; while (b.puff > .03) { b.puff -= .03; parts.add(K.SMOKE, P.x - V.x * .3, h - V.y * .3, P.z - V.z * .3, rnd(-.08, .08), .1, rnd(-.08, .08), .8, .07, .2, b.own ? D.ash : D.soot, .5, b.own ? .3 : .55, 1); if (random() < .6) parts.add(K.GLOW, P.x - V.x * .3, h - V.y * .3, P.z - V.z * .3, rnd(-.2, .2), 0, rnd(-.2, .2), .4, .05, .01, b.own ? b.c : D.red, 1.8, 0, 1, 2); if (b.puff > .3) b.puff = 0; } }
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
  /** Burning ground of the Wildfire pair. */
  function coals(list, dt) { for (let i = 0; i < min(24, list.length); i++) { const e = list[i], k = min(1, fin(e.t, 1) * 2), s = (e.x * 7.3 + e.y * 3.1) % 9; glyphs.add(G.COALS, e.x, .033, e.y, .46, C.flame, 1.25 * k, s, 1); glyphs.add(G.POOL, e.x, .032, e.y, .7, C.flame, .35 * k * (.7 + .3 * flick(13, s)));
    for (let j = 0; j < 3; j++) { const q = s + j * 2.1; tongue(e.x + cos(q) * .16, .04, e.y + sin(q) * .16, sin(time * 3 + q) * .15, 1, 0, .075 * k, (.24 + .2 * flick(11, q)) * k, C.flame, 1.1, 0, (q * .13 + time * .8) % 1); } if (chance(dt, 2)) embers(e.x, .1, e.y, 1, .4, C.ember); } }

  // ---- abilities, bosses, states
  function skill(ev) {
    const { x, y } = ev, a = fin(ev.a), c = livery(ev.slot ?? pose(ev.id)?.slot);
    if (ev.k === 0) { ring(x, y, .3, .3, 5, .8, D.bone, .6); smoke(x, .1, y, 10, 2.4, .3, .9, C.dust, .4, .3); lights.flash(x, 1.4, y, D.gold, 30, .5, 7); }
    else if (ev.k === 1) { sparks(x, .3, y, 18, 5, C.hot, a + PI, .7, 2); smoke(x - cos(a) * .4, .2, y - sin(a) * .4, 10, 1.8, .45, 1, C.dust, .55, .5); shake(.16); }
    else if (ev.k === 2) { for (let i = -2; i <= 2; i++) bar(x - sin(a) * i * .14, .2 + (2 - abs(i)) * .12, y + cos(a) * i * .14, x + cos(a) * 1.3 - sin(a) * i * .14, .2 + (2 - abs(i)) * .12, y + sin(a) * 1.3 + cos(a) * i * .14, .035, .3, c, 1.6); smoke(x, .1, y, 8, 2.2, .3, .6, C.dust, .4, .2); }
    else if (ev.k === 3) cracks(x, y, 5, .9, C.dust, 1, .5);
  }
  function deep(ev) { const { x, y } = ev, boss = !!FOES[ev.k]?.boss, k = boss ? 2 : 1, up = ev.e === 'surface'; dirt(x, y, (up ? 22 : 15) * k, up ? 3.6 + k * .8 : 2.4 * k, up ? 1.25 : .9); decals.scorch(x, y, .75 * k, 0, .7); cracks(x, y, 6 + k, 1.1 * k, D.soil, .9, .8); ring(x, y, .05, .2, 1.3 * k, .45, C.dust, 1.1); if (up) for (let i = 0; i < 10 * k; i++) parts.add(K.SMOKE, x, .1, y, rnd(-.7, .7) * k, rnd(2, 5), rnd(-.7, .7) * k, rnd(.7, 1.3), .2 * k, .6 * k, i & 1 ? C.dust : D.soil, .7, .75, 2); shake(boss ? .45 : up ? .22 : .14); }
  /** The Brander's bow, on the ground: dirt thrown back as its tracks dig in. */
  function digIn(ev) { const t = pose(ev.id), a = t ? t.a : 0; smoke(ev.x - cos(a) * .4, .1, ev.y - sin(a) * .4, 6, 1.2, .3, .8, C.dust, .5, .4); lights.flash(ev.x, 1, ev.y, C.ember, 12, .25, 4); }
  function charge(ev) { if (ev.k === 'm') { const t = pose(ev.id), a = t ? t.a : 0; dirt(ev.x - cos(a) * .4, ev.y - sin(a) * .4, 9, 2.6, .7); smoke(ev.x - cos(a) * .45, .15, ev.y - sin(a) * .45, 8, 1.8, .35, .9, C.dust, .5, .5); shake(.1); return; }
    const t = pose(ev.id), { x, y } = ev, a = fin(ev.a, t ? t.a : 0), r = t ? t.r : .85; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) parts.add(K.SMOKE, x - sin(a) * s * r * .8, .4, y + cos(a) * s * r * .8, -sin(a) * s * rnd(1.5, 4.5) - cos(a) * rnd(0, 1.5), rnd(.2, .8), cos(a) * s * rnd(1.5, 4.5) - sin(a) * rnd(0, 1.5), rnd(.5, 1), .14, .42, D.steam, .5, .5, 2.6); // steam out of both flanks, dirt scraped back
    sparks(x, .3, y, 22, 5, D.red, a + PI, .6, 2.4); dirt(x - cos(a) * r, y - sin(a) * r, 8, 2.4, .7); for (let i = -1; i <= 1; i++) bar(x + cos(a) * r - sin(a) * i * .4, .3, y + sin(a) * r + cos(a) * i * .4, x + cos(a) * (r + 1.6) - sin(a) * i * .4, .3, y + sin(a) * (r + 1.6) + cos(a) * i * .4, .07, .5, D.red, 1.8); lights.flash(x, 1.4, y, D.red, 40, .45, 8); shake(.25); }
  function crack(ev) { if (ev.k === 'm') { const t = pose(ev.id), a = t ? t.a : 0, px = ev.x + cos(a) * .55, py = ev.y + sin(a) * .55; spall(px, .4, py, 8, 3, C.rust, a + PI, .13); sparks(px, .35, py, 12, 3.4, C.hot, a + PI, 1, 1.8); smoke(px, .2, py, 6, 1.4, .3, .9, C.dust, .5, .4); shake(.16); return; } const { x, y } = ev, r = pose(ev.id)?.r || .85; flash(x, .9, y, 1.5 * r, D.zap, 2.4, .16); cracks(x, y, 9, 1.9 * r, D.zap, 1.7, .55); spall(x, .7, y, 16, 4.4, C.iron, null, .16); for (let i = 0; i < 14; i++) { const q = random() * TAU; parts.add(K.SMOKE, x + cos(q) * r * .5, .7, y + sin(q) * r * .5, cos(q) * rnd(.5, 2.4), rnd(1.4, 3.4), sin(q) * rnd(.5, 2.4), rnd(.7, 1.3), .14, .45, D.steam, .5, .5, 2); } lights.flash(x, 1.6, y, D.zap, 44, .4, 8); shake(.32); }
  function pull(ev) { Object.assign(take(chains), { t: .7, id: ev.id, by: near(fin(ev.x2, ev.x), fin(ev.y2, ev.y), 1.5, t => t.k === 'p')?.id ?? null, x: ev.x, y: ev.y, x2: fin(ev.x2, ev.x), y2: fin(ev.y2, ev.y) }); spall(ev.x, .5, ev.y, 8, 3, C.iron, null, .11); flash(ev.x, .5, ev.y, .5, C.hot, 2); }
  /** Two halves of a secret find each other: the one place where an invented sigil burns on the floor under a crew. */
  const wakes = Array.from({ length: 4 }, () => ({ t: 0, id: null, x: 0, y: 0 }));
  function pair(ev) { const t = pose(ev.id); if (!t) return; Object.assign(take(wakes), { t: 1.8, id: ev.id, x: t.x, y: t.y }); embers(t.x, .3, t.y, 34, 1.8, D.gold); flash(t.x, .7, t.y, 1.2, D.pale, 2.2, .2); lights.flash(t.x, 1.5, t.y, D.gold, 46, .8, 8); }
  function pick(ev) { const { x, y } = ev, list = { w: GUNS, p: PASSIVES, r: ITEMS }[ev.kind], q = list && list[ev.i], c = q ? rar[q.rarity] : ev.kind === 'life' ? livery(ev.slot) : ev.kind === 'scrap' ? D.copper : ev.kind === 'key' ? D.gold : D.steel, n = q ? 8 + q.rarity * 5 : 6;
    flash(x, .5, y, q ? .5 + q.rarity * .14 : .34, c, 2.4, .16); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = rnd(.15, .42); parts.add(K.GLOW, x + cos(a) * r, .1, y + sin(a) * r, -sin(a) * 1.4, rnd(1.4, 3), cos(a) * 1.4, rnd(.45, .8), .055, .012, i % 3 ? c : D.pale, 2.4, 0, 1.4, 0, .035); } if (ev.kind === 'scrap') for (let i = 0; i < 4; i++) shards.add(x, .3, y, rnd(-1, 1), rnd(2, 3.4), rnd(-1, 1), .08, .02, .08, D.copper, .8); if (q && q.rarity > 1) lights.flash(x, 1, y, c, 16, .3, 5); }
  function spent(ev) { const t = pose(ev.id); if (!t) return; smoke(t.x, .6, t.y, 8, .7, .28, 1.4, D.ash, .5, 1.1); for (let i = 0; i < 8; i++) shards.add(t.x, .6, t.y, rnd(-1.4, 1.4), rnd(1.5, 3), rnd(-1.4, 1.4), .08, .02, .06, D.ash, 1.4); }

  function state(t, dt) { // what a tank is going through, read off its numbers, so host and guests see the same
    const cl = t.cloak || 0, { x, y } = t, r = t.r || TANK_R, w = was.get(t.id) || {}; was.set(t.id, w); const mx = x - (w.x ?? x), my = y - (w.y ?? y), md = hypot(mx, my); w.x = x; w.y = y; const under = t.under || 0;
    if (cl < .5 && under < .4) {
      if (t.stun > 0) { // seized: arcs jump over the roof, sparks fall
        for (let i = 0; i < 3; i++) { const q = time * 7 + i / 3 * TAU + r, h = .95 + .06 * sin(time * 11 + i * 2); parts.now(K.FLASH, x + cos(q) * r * .7, h, y + sin(q) * r * .7, 0, 0, 0, .13, D.zap, 1.3 + flick(29, i)); }
        if (chance(dt, 26)) { const a = random() * TAU, b = a + rnd(1.2, 2.6), q = r * .75; let px = x + cos(a) * q, ph = .6, py = y + sin(a) * q; for (let i = 1; i < 4; i++) { const f = i / 3, nx = x + (cos(a) * (1 - f) + cos(b) * f) * q + rnd(-.1, .1), nh = .6 + (i < 3 ? rnd(.1, .3) : 0), ny = y + (sin(a) * (1 - f) + sin(b) * f) * q + rnd(-.1, .1); bar(px, ph, py, nx, nh, ny, .034, .15, D.zap, 2.8); px = nx; ph = nh; py = ny; } } if (chance(dt, 22)) sparks(x + rnd(-r, r) * .6, .6, y + rnd(-r, r) * .6, 1, 1.8, D.zap, null, PI, 2.4); }
      if (t.slow > .2) { glyphs.add(G.TAR, x, .03, y, r * 2.7, D.ash, .35, (t.id.length * 3.1 + t.id.charCodeAt(t.id.length - 1)) % 9, .93); if (chance(dt, 26)) parts.add(K.SMOKE, x + rnd(-r, r), .32, y + rnd(-r, r), 0, -.1, 0, .5, .1, .05, D.tar, 1, .95, 0, 4, .08); } // stuck in something black
      else if (t.slow > .05 && t.k !== 'p' && chance(dt, 7)) parts.add(K.GLOW, x + rnd(-r, r), .3, y + rnd(-r, r), 0, rnd(.4, .9), 0, .7, .04, .01, D.bone, 1.3); // caught in the lamp
      const j = jams.get(t.id); if (j !== undefined) { if (j <= 0) jams.delete(t.id); else { jams.set(t.id, j - dt); const gx = x + cos(t.ta) * r * 1.3, gy = y + sin(t.ta) * r * 1.3; if (chance(dt, 18)) sparks(gx, .5, gy, 2, 1.8, C.hot, null, PI, 1.6); if (chance(dt, 9)) parts.add(K.SMOKE, gx, .5, gy, 0, .8, 0, .7, .05, .2, D.soot, .7, .6, 1); } }
    }
    if (under > .25 && (md > .002 || chance(dt, 8))) { const q = r * 1.25; glyphs.add(G.DOT, x, .03, y, q * 1.15, D.black, 0, .5, .75); for (let i = dt * 110 + random() | 0; i > 0; i--) shards.add(x + rnd(-q, q) * .6, .08, y + rnd(-q, q) * .6, rnd(-.5, .5), rnd(.8, 2), rnd(-.5, .5), rnd(.14, .27) * r / .42, rnd(.08, .16) * r / .42, rnd(.14, .25) * r / .42, random() < .6 ? D.soil : C.dust, rnd(.35, .75)); if (chance(dt, 26)) smoke(x, .06, y, 1, .5, .34 * r / .42, .8, D.soil, .5, .4); } // a furrow on the move
    if (t.k === 'm' && t.st) { // the fuse: sparks from the casks, thicker in the run, spitting where it lies
      const hot = t.st === 1 ? 34 : 60, c = cos(t.a), s = sin(t.a); if (chance(dt, hot)) sparks(x + c * .08, .6, y + s * .08, 2, t.st === 3 ? 3 : 1.8, C.hot, null, PI, 2); if (chance(dt, 16)) smoke(x - c * .2, .7, y - s * .2, 1, .5, .14, .8, D.soot, .55, .7);
      if (t.st < 3 && chance(dt, 26)) smoke(x - c * r, .1, y - s * r, 1, 1.2, .24, .6, C.dust, .5, .5);
    }
    if (t.k !== 'p') { if (FOES[t.k]?.boss && md > dt * 4 && md < 1.5) { if (chance(dt, 45)) smoke(x - mx / md * r, .15, y - my / md * r, 1, .8, .5, .9, C.dust, .55, .5); if (chance(dt, 18)) sparks(x + mx / md * r, .2, y + my / md * r, 3, 4, C.hot, atan2(my, mx) + PI, .9, 1.4); } return; }
    if (t.act > 0) {
      if (t.cls === 0) { const n = 7; glyphs.add(G.SIGIL, x, .027, y, 1.28, D.bone, .55, t.slot, 0, time * .25); for (let i = 0; i < n; i++) { const a = i / n * TAU + time * .7; candle(x + cos(a) * 1.08, .04 + .03 * abs(sin(time * 6 + i)), y + sin(a) * 1.08, .34, D.gold, i * 1.7 + t.slot); } // the procession walks round the hearse
        w.toll = (w.toll ?? .75) - dt; if (w.toll <= 0) { w.toll = .75; ring(x, y, .06, 1, 5, .9, D.bone, .34); flash(x, .95, y, .5, D.pale, 1.4, .2); }
        for (const o of tanks.values()) if (o.k === 'p' && o !== t && hypot(o.x - x, o.y - y) <= SKILLS[0].reach) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + time * 1.6; candle(o.x + cos(a) * .66, .06, o.y + sin(a) * .66, .26, D.gold, i * 2.3 + o.slot); } }
      else if (t.cls === 1 && md > .01) { const a = atan2(my, mx), fx = x + cos(a) * .6, fy = y + sin(a) * .6; for (const s of [-1, 1]) { const q = a + s * 2.45; line(K.BAR, fx, .2, fy, fx + cos(q) * .8, .16, fy + sin(q) * .8, .055, D.bone, .9, .15); } for (let i = 0; i < 2; i++) { const q = a + PI + rnd(-.9, .9); parts.add(K.SMOKE, fx, .15, fy, cos(q) * rnd(.5, 2), rnd(.3, 1), sin(q) * rnd(.5, 2), rnd(.5, .9), .1, .36, C.dust, .4, .5, 2); } sparks(fx, .15, fy, 2, 4, C.hot, a + PI, .8, 1.6); } // a bow wave of dirt
      else if (t.cls === 2 && md > .01) { const c = livery(t.slot); for (let i = -2; i <= 2; i++) bar(x - mx / md * .2 - my / md * i * .13, .15 + (2 - abs(i)) * .13, y - my / md * .2 + mx / md * i * .13, x - mx - mx / md * .25 - my / md * i * .13, .15 + (2 - abs(i)) * .13, y - my - my / md * .25 + mx / md * i * .13, .04, .38, i ? c : D.pale, 1.1); parts.add(K.SMOKE, x - mx * .5, .25, y - my * .5, 0, .1, 0, .35, .34, .3, D.soot, .6, .4); }
    }
    const lj = t.p ? t.p.indexOf(PAS.lamp) : -1; if (lj >= 0 && under < .4) { const R = LAMP_R + LAMP_MORE * max(0, (t.pg?.[lj] || 1) - 1), o = dronePos(t.id, 'lamp'), lx = o ? o.x : x + sin(t.ta) * .25, ly = o ? o.y : y - cos(t.ta) * .25, a = o ? o.a : fin(t.ta) - sin(time * .8) * .8; glyphs.add(G.CONE, lx, .031, ly, R * 1.1, D.pale, .3, .42, 0, a); glyphs.add(G.POOL, lx + cos(a) * R * .62, .031, ly + sin(a) * R * .62, R * .32, D.pale, .16); } // swings as the lamp on the mast does
    let q = spins.get(t.id); if (q !== undefined) { spins.set(t.id, q -= dt); if (q <= 0) spins.delete(t.id); else { const o = dronePos(t.id, 'flail'), dx = (o ? o.wx : x + 1.2) - x, dy = (o ? o.wy : y) - y, a = atan2(dy, dx), R = max(.3, hypot(dx, dy)), px = x + cos(a) * R, py = y + sin(a) * R; for (let i = 0; i < 4; i++) { const b = a - i * .2; line(K.BAR, x + cos(b) * R, .32, y + sin(b) * R, x + cos(b - .2) * R, .32, y + sin(b - .2) * R, .085 - i * .018, i ? C.flame : C.hot, 1.1 - i * .24); } if (chance(dt, 50)) embers(px, .32, py, 1, .6, C.ember); if (chance(dt, 20)) parts.add(K.SMOKE, px, .4, py, 0, .5, 0, .8, .07, .26, D.ash, .2, .3, 1); } }
    q = stitches.get(t.id); if (q !== undefined) { const n = q - dt; if (n <= 0) stitches.delete(t.id); else stitches.set(t.id, n); const at = [1.45, 1.1, .75, .4]; for (let i = 0; i < 4; i++) if (q > at[i] && n <= at[i]) { const o = from(t.id, 'stitcher', x, y), px = o.x + cos(o.a) * .18, py = o.y + sin(o.a) * .18; flash(px, .42, py, .42, D.zap, 2.6, .12); sparks(px, .42, py, 14, 3.4, C.hot, t.a - PI / 2, 1.1, 2.6); lights.flash(px, .8, py, C.hot, 9, .14, 3.5); if (i === 3) bar(px - cos(t.a) * .1, .45, py - sin(t.a) * .1, px + cos(t.a) * .75, .45, py + sin(t.a) * .75, .05, .4, D.glint, 1.8); } }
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
      for (const w of wakes) if (w.t > 0) { const p = pose(w.id); if (p) { w.x = p.x; w.y = p.y; } const f = w.t / 1.8, k = min(1, f * 2.2) * min(1, (1 - f) * 8); w.t -= dt; glyphs.add(G.SIGIL, w.x, .038, w.y, 1.75 - f * .3, D.gold, 1.5 * k, 2, .25 * k, f * 2.4); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + f * 2.4; tongue(w.x + cos(a) * 1.35, .04, w.y + sin(a) * 1.35, 0, 1, 0, .1 * k, .5 * k, D.gold, 1.4, 0, (i * .3 + time) % 1); } }
    },
    clear() { for (const l of [fires, lobs, marks, crows, chains, wakes]) for (const q of l) q.t = 0; for (const m of [spins, jams, stitches, was, tanks]) m.clear(); gone.length = 0; bombs.count = 0; bombs.visible = false; },
    dispose() { scene.remove(bombs); geo.dispose(); mat.dispose(); bombs.dispose(); },
  };
}
