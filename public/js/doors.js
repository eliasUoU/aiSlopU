// Doors of The Long Below. Every side of a room has the same gap in its border (see `gaps` in render.js); this file fills it: wall where there is no door, a gothic doorway
// with two iron leaves where there is one, chains and a lock over it, or a stretch of wall that is cracked and gives way to any blast.
// The still parts are poured into the room's own meshes and cost nothing. Leaves, locks, lamps and the light from beyond are four instanced draws for all doors together.
import * as THREE from 'three';
import { GRID_W as W, GRID_H as H } from './const.js';
import { Geo, M, bone, mulM, pointedArch, profile, put, rod, skull } from './props.js';
import { prism } from './kit.js';

const { sin, cos, min, max, abs, PI } = Math, col = h => new THREE.Color(h);
export const DOOR_SIDES = ['n', 'e', 's', 'w'];
/** Local frame of a side: x along the wall, y up, z into the room; z = 0 is the edge of the grid. */
export const FRAME = { n: M(W / 2, 0, 0), s: M(W / 2, 0, H, 0, PI, 0), w: M(0, 0, H / 2, 0, PI / 2, 0), e: M(W, 0, H / 2, 0, -PI / 2, 0) };
export const DOOR_AT = { n: [W / 2, .5], s: [W / 2, H - .5], w: [.5, H / 2], e: [W - .5, H / 2] };
const CELLS = { n: [11, 12], s: [15 * W + 11, 15 * W + 12], w: [7 * W, 8 * W], e: [7 * W + 23, 8 * W + 23] };
export const cellsOf = s => CELLS[s];
export const sideOf = i => DOOR_SIDES.find(s => CELLS[s].includes(i));
// how tall each side may be: the near wall must never hide a hull, the side walls hardly
const TALL = { n: 1, e: .74, w: .74, s: .46 }, SPRING = 1.12, RISE = .66, LEAFZ = .5, HINGE = .97;
const arch = x => SPRING + RISE * (1 - Math.pow(1 - x, 1.9)); // height of the opening, x = 0 at the jamb, 1 in the middle

/** Still parts of one side, poured into the open builders G. state: none | cracked | a door. */
export function pourDoor(G, side, state, k) {
  const { mas, slab, iron, det, soft, r, key, c } = G, { cw, ct, ci, cr, dark, vary, boss, block } = k, F = FRAME[side], t = TALL[side], at = (...a) => mulM(F, M(...a)), low = side === 's';
  const back = low ? .8 : 1, top = side === 'n' ? 1.12 : low ? .26 : .96;
  if (state === 'none') { plug(G, side, block, k); return; }
  // floor of the way through, lower and darker step by step
  for (let i = 0; i < 4; i++) slab.box(1.98, .1, .5, at(0, -.056 - i * .035, .22 - i * .5), vary(ct, .08).multiplyScalar(.62 - i * .1), .02);
  if (state !== 'cracked') slab.box(2.02, .05, .26, at(0, .012, LEAFZ), vary(ct, .06).multiplyScalar(.9), .015); // threshold
  if (state === 'cracked') { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mas.box(.2 + r() * .16, .22 + r() * .5 * t, .3, at(s * (1.02 - r() * .1), .15 + i * .1, .85 - i * .5, 0, r() * .6, 0), vary(cw, .14), .06); }
  if (state === 'cracked') { for (const s of [-1, 1]) mas.box(.16, top, back * 1.2, at(s * 1.03, top / 2 - .04, -back * .55), vary(cw, .06), .03); return; } // a hole in a wall, no doorway
  // side walls of the passage, then the doorway itself
  const jw = boss ? .34 : .26, jh = SPRING * t, stone = key === 'pyre' || key === 'tide' ? iron : key === 'rime' ? slab : mas, jc = key === 'pyre' ? ci.clone().multiplyScalar(1.7) : key === 'tide' ? c.rust.clone().lerp(c.paint, .35).multiplyScalar(1.2) : key === 'rime' ? col(0x8f9aa2) : ct, wl = low ? .5 : 1;
  for (const s of [-1, 1]) {
    mas.box(.16, top, back * 1.2, at(s * 1.03, top / 2 - .04, -back * .55), vary(cw, .06), .03);
    stone.box(jw, jh, .5, at(s * (.98 + jw / 2), jh / 2, LEAFZ), vary(jc, .05), .04); stone.box(jw + .1, .12, .6, at(s * (.98 + jw / 2), .06, LEAFZ), vary(jc, .05).multiplyScalar(.85), .03); stone.box(jw + .1, .1, .6, at(s * (.98 + jw / 2), jh, LEAFZ), vary(jc, .05), .03);
    if (low) { stone.lathe([[.2, 0], [.13, .1], [0, .3 + (boss ? .16 : 0)]], 4, at(s * (.98 + jw / 2), jh + .04, LEAFZ, 0, PI / 4, 0), jc, true); }
    else { stone.lathe([[.2, 0], [.2, .08], [.13, .14], [.1, .2 + .42 * t], [0, .5 + (boss ? .95 : .62) * t]], 4, at(s * (1.04 + jw / 2), jh + .05, LEAFZ - .02, 0, PI / 4, 0), jc, true); }
    if (boss) { skull(det, at(s * (.98 + jw / 2), jh * .55, LEAFZ + .28), 1.7, c.bone, dark); for (let i = 0; i < 3; i++) bone(det, at(s * (.86 + jw / 2) + i * .1, .1, LEAFZ + .29, -.1, 0, (i - 1) * .2), .3, c.bone); }
  }
  if (!low) { // the arch: two bands with a dark reveal between them, a keystone
    const am = at(0, 0, LEAFZ); pointedArch(stone, am, .99, SPRING * t, RISE * t * 1.12, boss ? .24 : .17, .5, vary(jc, .04)); pointedArch(iron, at(0, 0, LEAFZ + .27), .99, SPRING * t, RISE * t * 1.12, .06, .05, cr);
    if (boss) for (let i = -3; i <= 3; i++) { const x = i * .26, y = SPRING * t + RISE * t * (1.24 - Math.pow(abs(i) / 3.6, 2) * .95) + .14; iron.lathe([[.045, 0], [.03, .12], [0, .34]], 5, at(x, y, LEAFZ, 0, 0, -i * .16), ci, true); }
    skullOr(G, at(0, SPRING * t + RISE * t * 1.12 + .1, LEAFZ + .26), boss, k);
    if (key === 'rime') soft.box(.7, .1, .4, at(-.5, SPRING * t + RISE * t * .95 + .08, LEAFZ, 0, 0, .62), c.dress, .05);
    if (key === 'trench') for (const s of [-1, 1]) rod(det, F, [s * 1.3, 0, LEAFZ + .4], [s * 1.02, SPRING * t, LEAFZ + .3], .05, c.wood, 6);
  }
}
const skullOr = (G, m, boss, { dark, cr }) => boss ? skull(G.det, m, 2.6, G.c.bone, dark) : G.iron.lathe([[.1, -.03], [.1, .03], [0, .05]], 7, mulM(m, M(0, 0, 0, PI / 2, 0, 0)), cr);
/** The stretch of border that stands in the gap where there is no door, and in front of a way that is still walled up. */
export function plug(G, side, block, { cw, vary }) {
  const F = FRAME[side], h = side === 'n' ? 1.12 : side === 's' ? .26 : .96, d = side === 's' ? .8 : 1; block[0].box(1.985, .2, d - .015, mulM(F, M(0, h - .1, -d / 2)), vary(block[1], .1), .045); G.mas.box(1.98, h + 2.3, d - .1, mulM(F, M(0, (h - .2 - 2.1) / 2 - .1, -d / 2)), cw);
  const l = side === 'n' ? 1 : .5; for (let i = 0; i < 3 * l; i++) G.mas.box(.24 + G.r() * .2, .14, .3, mulM(F, M(-.6 + i * .6 + G.r() * .2, h + .05, -d / 2 + (G.r() - .5) * .4, 0, G.r(), 0)), vary(cw, .1), .04);
}
/** What gives a walled-up doorway away: a jagged seam over face and top, a few stones already out, crumbs at its foot. Never a colour. */
export function crack(G, side, top, { cw, dark, vary }) {
  const F = FRAME[side], { det, mas, r } = G, seam = (f, n, w, dir) => { let x = -.1 + r() * .2, p = null; for (let i = 0; i <= n; i++) { const v = i / n, q = f(x, v); const ww = w * (.5 + sin(v * PI) * .8) * (.7 + r() * .6), a = f(x - ww, v), b = f(x + ww, v); if (p) det.quad(p[0], p[1], b, a, dir, dark); p = [a, b]; if (i && i < n && r() < .8) { const s = r() < .5 ? -1 : 1, e = f(x + s * (.16 + r() * .24), min(1, max(0, v + (r() - .4) * .22))); det.quad(a, b, e, e, dir, dark); } x += (r() - .5) * .34; } };
  const tr = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(F); return [v.x, v.y, v.z]; }, up = [0, 1, 0], d = new THREE.Vector3(0, 0, 1).transformDirection(F).toArray();
  for (const o of [-.42, .38]) { seam((x, v) => tr(x + o, .02 + v * (top - .06), 1.006), 7, .035, d); seam((x, v) => tr(x + o * .9, top + .012, .98 - v * 1.25), 8, .045, up); }
  for (let i = 0; i < 5; i++) mas.box(.1 + r() * .12, .07 + r() * .06, .1 + r() * .1, mulM(F, M(-.8 + i * .38 + r() * .1, .04, 1.1 + r() * .2, 0, r() * 3, 0)), vary(cw, .12), .025);
  for (let i = 0; i < 2; i++) { const x = -.5 + i * .95 + r() * .2, y = .25 + r() * .3, w = .1 + r() * .05; det.quad(tr(x - w, y, 1.004), tr(x + w, y, 1.004), tr(x + w * .8, y + .15, 1.004), tr(x - w, y + .13, 1.004), d, dark); } // stones already out
}

/* ---------------------------------------------------------------- leaves: hinge at x = 0, 0.96 wide towards +x, the same from both sides so that one shape serves left and right */
const DARK = col(0x0a0908), EDGE = [[0, 0], ...[0, .25, .5, .75, 1].map(q => [q * .95, arch(q)]), [.95, 0]];
function leaf(G, key, boss, k) {
  const { iron } = G, { ci, cr, c } = k, base = { trench: ci.clone().multiplyScalar(1.9), rime: col(0x5a666c), tide: c.paint.clone().multiplyScalar(1.5), dune: col(0x7a5a38), pyre: ci.clone().multiplyScalar(1.5) }[key], strap = { trench: cr, rime: ci.clone().multiplyScalar(1.2), tide: c.rust, dune: col(0x9a7434), pyre: col(0x6a5648) }[key], main = boss ? base.clone().multiplyScalar(.55) : base;
  const side = f => { f(1); f(-1); }, box = (w, h, d, x, y, z, cl, rz = 0, b = .008) => iron.box(w, h, d, M(x, y, z, 0, 0, rz), cl, b);
  profile(iron, M(0, 0, 0), EDGE.map(([x, y]) => [x + .005, y]), .07, main, { c: .01 });
  side(s => { const z = s * .05; for (const y of [.2, .68, 1.12]) { box(.88, .09, .035, .46, y, z, strap); for (let i = 0; i < 4; i++) iron.lathe([[.03, 0], [.02, .022], [0, .03]], 6, M(.12 + i * .23, y, z + s * .015, s * PI / 2, 0, 0), strap.clone().multiplyScalar(1.6)); }
    if (key === 'trench' || boss) for (let i = 1; i < 4; i++) box(.035, arch(i / 4) - .12, .03, i * .24, arch(i / 4) / 2, z, strap.clone().multiplyScalar(.8)); // muntins
    if (key === 'rime' && !boss) for (let i = 0; i < 4; i++) box(.2, arch(i / 4 + .12) - .06, .03, .12 + i * .235, arch(i / 4 + .12) / 2, s * .036, G.c.wood.clone().multiplyScalar(1.1 + (i & 1) * .3));
    if (key === 'tide') { iron.lathe([[.15, 0], [.18, .03], [.12, .05], [.11, .02]], 11, M(.5, .92, z, s * PI / 2, 0, 0), strap); iron.lathe([[.115, .012], [0, .013]], 11, M(.5, .92, z, s * PI / 2, 0, 0), DARK); }
    if (key === 'dune' && !boss) for (let i = 0; i < 3; i++) for (const y of [.44, .9]) for (const a of [0, PI / 4]) box(.13, .13, .03, .2 + i * .26, y, s * (.04 + a * .004), col(i & 1 ? 0x2fa39c : 0xc09a50), a);
    if (key === 'pyre' && !boss) for (let i = 0; i < 5; i++) box(.09, .26, .03, .16 + i * .16, .44, s * .037, DARK);
    if (boss) { put(iron, prism([[-.09, 0], [0, -.16], [.09, 0], [0, .16]], .04, { c: .01 }), M(.74, .9, z, s * PI / 2, 0, 0), c.bone); for (let i = 0; i < 3; i++) iron.lathe([[.05, 0], [0, .16]], 5, M(.2 + i * .28, .44, z, s * PI / 2, 0, 0), strap, true); }
    iron.lathe([[.055, -.012], [.08, -.012], [.08, .012], [.055, .012], [.055, -.012]], 9, M(.82, .56, z + s * .03, PI / 2, 0, 0), k.brass); });
  for (const y of [.2, 1.0]) iron.lathe([[.045, -.09], [.045, .09], [0, .1]], 7, M(0, y, 0), ci); if (boss) for (let i = 0; i < 4; i++) iron.lathe([[.035, 0], [0, .17]], 4, M(.12 + i * .24, arch(.12 + i * .25) - .02, 0), strap, true);
}
function chains(G, k) { // a cross of chain over both leaves and a lock the size of a helmet, the same from both sides
  const { iron } = G, cl = col(0x8a8478), link = (x0, y0, x1, y1, z) => { const n = 13, a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, sag = sin(t * PI) * -.1; iron.lathe([[.045, -.02], [.075, -.02], [.075, .02], [.045, .02], [.045, -.02]], 6, mulM(M(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag, z, 0, 0, a), M(0, 0, 0, i & 1 ? PI / 2 : .5, 0, 0)), i & 1 ? cl : cl.clone().multiplyScalar(.75), true); } };
  for (const s of [-1, 1]) { const z = s * .13; link(-.95, 1.2, .95, .35, z); link(-.95, .35, .95, 1.2, z); const m = M(0, .52, s * .19); iron.box(.4, .36, .12, m, k.brass, .04); iron.box(.44, .05, .14, mulM(m, M(0, .12, 0)), col(0x5a4020), .01);
    profile(iron, mulM(m, M(0, -.03, s * .062)), [[-.03, -.09], [.03, -.09], [.02, .01], [.05, .05], [0, .09], [-.05, .05], [-.02, .01]], .014, DARK, { c: 0 }); for (let i = 0; i < 9; i++) { const a = i / 9 * PI, b = (i + 1) / 9 * PI; rod(iron, m, [cos(a) * .13, .17 + sin(a) * .16, 0], [cos(b) * .13, .17 + sin(b) * .16, 0], .032, cl, 6); } }
}
const lightGeo = () => { // the light that falls in through an open door, and what stands beyond it
  const p = [], c = [], ix = [], strip = (rows) => { rows.forEach(([x, y, z, k], i) => { const b = p.length / 3; for (const [s, q] of [[-1, 0], [-.55, 1], [.55, 1], [1, 0]]) { p.push(s * x, y, z); c.push(k * q, k * q, k * q); } if (i) for (let j = 0; j < 3; j++) { const a = b - 4 + j; ix.push(a, a + 1, b + j + 1, a, b + j + 1, b + j); } }); };
  strip([[1.0, .03, -1.7, 1.1], [1.0, .035, -.4, .9], [1.02, .04, .5, .62], [1.5, .045, 1.5, .24], [2.0, .05, 2.7, 0]]); strip([[1.0, 0, -1.72, 1.15], [1.0, .6, -1.72, .9], [.8, 1.25, -1.72, .5], [.2, 1.7, -1.72, .1]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
};

/** The moving parts for one biome. k: colours as in render.js. */
export function createDoors(scene, mats, key, k) {
  const G = () => ({ iron: new Geo(.6), c: k.c }), own = []; k = { ...k, brass: col(0xb08a3e) };
  const inst = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false; o.count = 0; o.renderOrder = shadow ? -2 : .6; for (let i = 0; i < n; i++) o.setColorAt(i, WHITE); scene.add(o); own.push(g, o); return o; };
  const a = G(), b = G(), l = G(); leaf(a, key, false, k); leaf(b, key, true, k); chains(l, k);
  const glass = new THREE.MeshBasicMaterial({ color: 0xffffff }), beam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), lg = new Geo(1); lg.box(.11, .17, .11, M(0, 0, 0), WHITE, .02);
  const leaves = inst(a.iron.build(), mats.iron, 8, true), great = inst(b.iron.build(), mats.iron, 8, true), locks = inst(l.iron.build(), mats.iron, 4, true), lamps = inst(lg.build(), glass, 8, false), light = inst(lightGeo(), beam, 4, false); own.push(glass, beam);
  const at = {}, m = new THREE.Matrix4(), sc = new THREE.Matrix4(), q = new THREE.Color(), warm = col(k.flame), red = col(0x7a1408); for (const s of DOOR_SIDES) at[s] = { state: 'none', open: 0, lock: 0, rattle: 0, dim: 0, boss: false, dirty: true };
  return {
    at, brass: k.brass, solid: [leaves, great, locks],
    /** What the room says about its doors. now: no motion. Returns the sides that have just changed, as [side, was, is]. */
    set(doors, kinds, now) { const out = []; for (const s of DOOR_SIDES) { const d = at[s], n = doors?.[s] || 'none', boss = kinds?.[s] === 'boss'; d.boss = boss; if (n !== d.state) { if (!now) out.push([s, d.state, n]); d.state = n; d.dirty = true; } if (now) { d.open = n === 'open' ? 1 : 0; d.lock = n === 'locked' ? 1 : 0; d.v = 0; d.dirty = true; } } return out; },
    rattle(s) { if (at[s]) at[s].rattle = .5; },
    update(dt, t, fx, live) {
      let n1 = 0, n2 = 0, nk = 0, nl = 0, nb = 0;
      for (const s of DOOR_SIDES) { const d = at[s]; if (d.state === 'none' || d.state === 'cracked') continue; const to = d.state === 'open' ? 1 : 0; d.v = (d.v || 0) + ((to - d.open) * 26 - (d.v || 0) * 7.5) * dt; d.open = min(1.04, max(-.02, d.open + d.v * dt)); if (abs(to - d.open) < .002 && abs(d.v) < .01) { d.open = to; d.v = 0; }
        d.lock = max(d.state === 'locked' ? 1 : 0, d.lock - dt * 3); d.rattle = max(0, d.rattle - dt); const ty = TALL[s], F = FRAME[s], o = d.open, shake = d.rattle ? sin(t * 60) * .05 * d.rattle : 0;
        for (const e of [-1, 1]) { const ang = o * 1.72 + shake; m.copy(F).multiply(M(e * HINGE, .015, LEAFZ, 0, (e < 0 ? 0 : PI) + (e < 0 ? ang : -ang), 0)).multiply(sc.makeScale(1, ty, 1)); d.boss ? great.setMatrixAt(n2++, m) : leaves.setMatrixAt(n1++, m); }
        if (d.lock > 0) { m.copy(F).multiply(M(0, .02 - (1 - d.lock) * .5, LEAFZ, 0, 0, shake * 2)).multiply(sc.makeScale(d.lock, max(.62, ty) * d.lock, 1)); locks.setMatrixAt(nk++, m); }
        const fl = .86 + .1 * sin(t * 9 + F.elements[12]) * sin(t * 4.3), hi = s === 's' ? SPRING * ty + .13 : SPRING * ty * .8, lz = s === 's' ? LEAFZ : LEAFZ + .36;
        for (const e of [-1, 1]) { m.copy(F).multiply(M(e * 1.12, hi, lz)); q.copy(red).multiplyScalar(d.state === 'locked' ? .12 : .8).lerp(TMP.copy(warm).multiplyScalar(2.1 * fl), max(0, o)); lamps.setMatrixAt(nl, m); lamps.setColorAt(nl++, q); }
        if (d.dim > 0 && live) d.dim = max(0, d.dim - dt * 1.6); if (o > .02 && d.dim < 1) { const fl_ = fl * (1 - d.dim); m.copy(F); light.setMatrixAt(nb, m); light.setColorAt(nb++, q.copy(d.boss ? BOSS : warm).multiplyScalar(.62 * o * fl_)); if (live) { const [x, y] = DOOR_AT[s]; fx.glyph(fx.G_POOL, x, .03, y, 1.5, d.boss ? BOSS : warm, .42 * o * fl_); } } }
      for (const [o, n] of [[leaves, n1], [great, n2], [locks, nk], [lamps, nl], [light, nb]]) { o.count = n; o.visible = n > 0; if (n) { o.instanceMatrix.needsUpdate = true; if (o === lamps || o === light) o.instanceColor.needsUpdate = true; } }
    },
    show(v) { if (!v) for (const o of [leaves, great, locks, lamps, light]) o.visible = false; },
    dispose() { scene.remove(leaves, great, locks, lamps, light); for (const o of own) o.dispose(); },
  };
}
const WHITE = col(0xffffff), TMP = col(0), BOSS = col(0xff3a14);

/* ---------------------------------------------------------------- the coffin lift: a coffin lid on chains over a square shaft, a winch wheel behind it, four lamps that burn once the room is quiet */
/** Its light: phosphor, a colour no rarity, livery, mine or door has. */
export const LIFT_GLOW = col(0xbfe85c);
const COFFIN = [[-.34, -.8], [.34, -.8], [.56, -.3], [.36, .8], [-.36, .8], [-.56, -.3]];
export function createLift(scene, mats, k) {
  const { ci, cr, c } = k, G = () => ({ iron: new Geo(.6), det: new Geo(1), glow: new Geo(1) }), still = G(), lid = G(), bond = G(), own = [], root = new THREE.Group(), car = new THREE.Group(), locks = new THREE.Group(), lamps = new THREE.Group();
  const steel = ci.clone().multiplyScalar(1.7), rust = cr.clone().multiplyScalar(1.15), bone = c.bone.clone(), wood = c.wood.clone().multiplyScalar(1.25), brass = col(0xa88a48);
  // the shaft: black, with a worn iron kerb a hull rolls over
  still.det.quad([-.8, .012, -.98], [.8, .012, -.98], [.8, .012, .98], [-.8, .012, .98], [0, 1, 0], col(0x020202));
  for (const s of [-1, 1]) { still.iron.box(.16, .07, 2.2, M(s * .87, .03, 0), steel, .02); still.iron.box(1.9, .07, .16, M(0, .03, s * 1.05), steel, .02);
    for (let i = -2; i <= 2; i++) { still.iron.lathe([[.03, 0], [.02, .025], [0, .03]], 6, M(s * .87, .065, i * .46), brass); if (i % 2) still.iron.lathe([[.03, 0], [.02, .025], [0, .03]], 6, M(i * .5, .065, s * 1.05), brass); }
    // the headframe at the back, leaning together like a gallows for two
    rod(still.iron, null, [s * .95, 0, -1.08], [s * .5, 1.42, -1.08], .055, steel, 6); rod(still.iron, null, [s * .95, 0, -1.42], [s * .5, 1.42, -1.1], .035, rust, 5); still.iron.box(.2, .06, .3, M(s * .95, .03, -1.12), rust, .015);
    // lamp posts at the front, and hooks for the lamps on the frame
    rod(still.iron, null, [s * .97, 0, 1.12], [s * .97, .42, 1.12], .03, steel, 6);
    for (const [x, y, z] of [[s * .97, .42, 1.12], [s * .78, .86, -1.02]]) { still.iron.box(.16, .03, .16, M(x, y, z), rust, .008); still.iron.lathe([[.12, .19], [.03, .27], [0, .3]], 4, M(x, y, z, 0, PI / 4, 0), rust, true); still.iron.box(.075, .13, .075, M(x, y + .1, z), DARK); lamps.userData.at = [...(lamps.userData.at || []), [x, z]]; lid.glow.box(.115, .15, .115, M(x, y + .1, z), LIFT_GLOW.clone().multiplyScalar(1.9), .01); } }
  still.iron.box(1.2, .1, .12, M(0, 1.42, -1.08), steel, .02); still.iron.box(.74, .06, .08, M(0, .98, -1.08), rust, .015);
  { const m = M(0, 1.42, -1.0, PI / 2, 0, 0); still.iron.lathe([[.27, -.04], [.33, -.05], [.33, .05], [.27, .04], [.27, -.04]], 16, m, brass, false); for (let i = 0; i < 4; i++) { const a = i / 4 * PI; rod(still.iron, null, [cos(a) * .29, 1.42 + sin(a) * .29, -1.0], [-cos(a) * .29, 1.42 - sin(a) * .29, -1.0], .022, brass, 5); } still.iron.lathe([[.07, -.07], [.07, .07], [0, .08]], 8, m, steel); }
  // the lid itself: planks, a rim of iron, a plain bone lozenge at the breast
  put(lid.det, prism(COFFIN, .07, { c: .015 }), M(0, .03, 0), wood.clone().multiplyScalar(.55)); put(lid.det, prism(COFFIN.map(([x, z]) => [x * .86, z * .91]), .03, { c: .01 }), M(0, .095, 0), wood);
  for (let i = -1; i <= 1; i++) lid.det.box(.012, .006, 1.4, M(i * .2, .127, 0), DARK);
  for (const z of [-.52, .42]) { const w = z < 0 ? .42 : .4; lid.iron.box(w * 2 + .08, .02, .1, M(0, .13, z), steel, .006); for (const s of [-1, 1]) lid.iron.lathe([[.03, 0], [0, .03]], 6, M(s * w * .8, .138, z), brass); }
  put(lid.det, prism([[-.1, 0], [0, -.2], [.1, 0], [0, .2]], .02, { c: .006 }), M(0, .125, -.12), bone);
  for (const s of [-1, 1]) for (const z of [-.7, .7]) rod(lid.iron, null, [s * .36, .1, z], [s * .36, .19, z], .022, brass, 5);
  // the chains that hold it shut, crossing over the shaft, and a lock
  const links = (a, b, n = 17) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = a[1] + (b[1] - a[1]) * t + sin(t * PI) * .07; bond.iron.lathe([[.04, -.018], [.07, -.018], [.07, .018], [.04, .018], [.04, -.018]], 6, mulM(M(a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t, 0, -Math.atan2(b[2] - a[2], b[0] - a[0]), 0), M(0, 0, 0, i & 1 ? PI / 2 : .4, 0, 0)), i & 1 ? col(0x9a9488) : col(0x6e695f), true); } };
  links([-.86, .2, -1], [.95, .2, 1.05]); links([.86, .2, -1], [-.95, .2, 1.05]);
  bond.iron.box(.34, .1, .3, M(0, .32, .03), brass, .03); for (let i = 0; i < 7; i++) { const a = i / 7 * PI, b = (i + 1) / 7 * PI; rod(bond.iron, null, [cos(a) * .11, .33, -.12 - sin(a) * .14], [cos(b) * .11, .33, -.12 - sin(b) * .14], .028, steel, 5); } bond.iron.box(.04, .015, .1, M(0, .375, .06), DARK);
  const mesh = (g, m, to, shadow) => { const q = g.build(), o = new THREE.Mesh(q, m); o.castShadow = shadow; o.receiveShadow = m !== mats.glow; o.renderOrder = -1; to.add(o); own.push(q); };
  mesh(still.iron, mats.iron, root, true); mesh(still.det, mats.detail, root, false); mesh(lid.iron, mats.iron, car, false); mesh(lid.det, mats.detail, car, false); mesh(bond.iron, mats.iron, locks, true); mesh(lid.glow, mats.glow, lamps, false);
  root.add(car, locks, lamps); root.visible = false; scene.add(root); const at = lamps.userData.at; let free = 1, was = null, glow = 0;
  return {
    root,
    /** q = { x, y, lit, drop (0..1 on its way down), rise (0..1 since the crew came up) } or null. now: no motion. Returns how deep the lid hangs, for the hulls that stand on it. */
    update(q, dt, t, fx, now) {
      root.visible = !!q; if (!q) { was = null; return 0; }
      root.position.set(q.x, 0, q.y); if (now || was === null) { free = q.lit ? 1 : 0; glow = free; } else if (q.lit && !was) { fx.debris(q.x, q.y, 14, col(0x8a8478), 3, .12); fx.sparks(q.x, .5, q.y, 14, 2.6, fx.C.hot); fx.smoke(q.x, .1, q.y, 7, 1.1, .4, 1, fx.C.dust, .4, .3); fx.shake(.12); } was = !!q.lit;
      free = q.lit ? min(1, free + dt * 3.2) : 0; glow += ((q.lit ? 1 : 0) - glow) * min(1, dt * 5); locks.visible = free < 1; locks.position.y = -free * free * .5; locks.scale.set(1 - free * .5, 1 - free * .8, 1 - free * .5);
      const d = q.drop || 0, r = 1 - min(1, q.rise ?? 1), deep = 1.5 * max(d * d, r * r); car.position.y = -deep; car.visible = deep < 1.2; lamps.visible = glow > .3;
      if (glow > .02) { const f = .88 + .08 * sin(t * 7.3) * sin(t * 3.1); fx.glyph(fx.G_POOL, q.x, .03, q.y, 1.9, LIFT_GLOW, .3 * glow * f); for (const [x, z] of at) fx.glyph(fx.G_POOL, q.x + x, .034, q.y + z, .5, LIFT_GLOW, .42 * glow * f); }
      return deep;
    },
    hide() { root.visible = false; was = null; }, dispose() { scene.remove(root); for (const o of own) o.dispose(); },
  };
}
