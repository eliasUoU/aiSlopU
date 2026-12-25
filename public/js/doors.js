// Gates of The Long Below. Every side of a sector has the same gap in its border (see openGaps in render.js); this file fills it: a stretch of wall where there is no way on, a road block with two
// gates where there is one, a chain and padlock over it, or a wall that is already cracked and gives way to any blast. Also the lorry stop between sectors and the road to the next front.
// The still parts are poured into the room's own meshes and cost nothing. Gates, locks and lamps are instanced draws for all sides together.
import * as THREE from 'three';
import { GRID_W as W, GRID_H as H } from './const.js';
import { Geo, M, mulM, paint, rod, shade } from './props.js';
import { L } from './land.js';
import { DARK, box, drum, lumps, sacks, vary } from './landkit.js';
import { paints, plug } from './places.js';

const { sin, cos, min, max, abs, PI } = Math, col = h => new THREE.Color(h);
export const DOOR_SIDES = ['n', 'e', 's', 'w'];
/** Local frame of a side: x along the wall, y up, z into the room; z = 0 is the edge of the grid. */
export const FRAME = { n: M(W / 2, 0, 0), s: M(W / 2, 0, H, 0, PI, 0), w: M(0, 0, H / 2, 0, PI / 2, 0), e: M(W, 0, H / 2, 0, -PI / 2, 0) };
export const DOOR_AT = { n: [W / 2, .5], s: [W / 2, H - .5], w: [.5, H / 2], e: [W - .5, H / 2] };
const CELLS = { n: [11, 12], s: [15 * W + 11, 15 * W + 12], w: [7 * W, 8 * W], e: [7 * W + 23, 8 * W + 23] };
export const cellsOf = s => CELLS[s];
export const sideOf = i => DOOR_SIDES.find(s => CELLS[s].includes(i));
// how tall each side may be: the near one must never hide a hull, the ones at the sides hardly
const TALL = { n: 1, e: .85, w: .85, s: .45 }, GATE = .86, LEAFZ = .5, HINGE = .97;
const STEEL = paint(0x6c6a62, L.RUST, .05, .3), TIN = paint(0x8a8880, L.PLAIN, 0, .3), WHITE = paint(0xc8c4b8, L.WOOD, .08, .2), RED = paint(0x8a3a30, L.WOOD, .08, .2);

/** Still parts of one side, poured into the open builder G. state: none | cracked | door. */
export function pourDoor(G, side, state, { boss }) {
  const { g, r } = G, F = FRAME[side], at = (...a) => mulM(F, M(...a)), ty = TALL[side], p = paints(G.key), low = side === 's'; if (state === 'none') { plug(G, G.key, side); return; }
  if (state === 'cracked') { // a breach that has been filled with loose stones: what gives it away is a jagged seam and rubble at its foot
    const top = .7, seam = (o) => { let x = o, q = null; for (let i = 0; i <= 7; i++) { const w = .03 * (.5 + r()), y = .02 + i / 7 * top, a = [x - w, y, .995], b = [x + w, y, .995]; const V = v => { const t = new THREE.Vector3(...v).applyMatrix4(F); return [t.x, t.y, t.z]; }; if (q) g.quad(V(q[0]), V(q[1]), V(b), V(a), new THREE.Vector3(0, 0, 1).transformDirection(F).toArray(), DARK); q = [a, b]; x += (r() - .5) * .3; } }; seam(-.42); seam(.36);
    for (let i = 0; i < 16; i++) { const s = .05 + r() * .09; g.box(s * 1.5, s * .7, s, at(-.85 + r() * 1.7, s * .3, 1.02 + r() * r() * .34, (r() - .5) * .5, r() * 3, (r() - .5) * .5), vary(G, r() < .5 ? p.brick : p.stone, .2)); } return; }
  // a post on either side with sacks piled against it; before a headquarters: blocks of concrete and steel hedgehogs
  const h = (boss ? 1.05 : .92) * (low ? .5 : 1); for (const s of [-1, 1]) {
    if (boss) { g.box(.5, h, .62, at(s * 1.24, h / 2, LEAFZ - .05), vary(G, p.conc, .06), .05); g.box(.36, .06, .46, at(s * 1.24, h + .02, LEAFZ - .05), vary(G, p.conc, .06), .02); if (!low) g.box(.28, .055, .03, at(s * 1.24, h * .7, LEAFZ + .265), DARK); }
    else g.box(.17, h, .17, at(s * 1.07, h / 2, LEAFZ), vary(G, p.conc, .08), .025);
    const A = new THREE.Vector3(s * 1.2, 0, LEAFZ + .1).applyMatrix4(F), B = new THREE.Vector3(s * 1.2, 0, -.7).applyMatrix4(F); sacks(G, [A.x, A.z], [B.x, B.z], low ? 4 : 8, p.bag);
    if (boss) hedgehog(G, at(s * .55, 0, -1.15, 0, r() * 3, 0)); }
}
/** Three girders bolted crosswise. */
export function hedgehog(G, m, s = .3) { const c = vary(G, paint(0x8a7a70, L.RUST, 0, .3), .1); for (const [a, b] of [[[-1, 0, -.6], [1, 1.1, .6]], [[1, 0, -.6], [-1, 1.1, .6]], [[0, 0, 1], [0, 1.1, -1]]]) rod(G.g, m, a.map(v => v * s * .6), b.map(v => v * s * .6), .022, c, 4); }

/* ---------------------------------------------------------------- gates: hinge at x = 0, 0.96 wide towards +x, the same from both sides so that one shape serves left and right */
function leaf(boss) {
  const g = new Geo(), wood = paint(0x7c6a50, L.WOOD, .06, .3), G = { g, r: () => .5 }, bar = (x0, y0, x1, y1, w, c, d = .05) => { const l = Math.hypot(x1 - x0, y1 - y0); g.box(l, w, d, M((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0)), c, .008, 2); };
  if (boss) { g.box(.94, GATE + .06, .07, M(.48, (GATE + .06) / 2 + .03, 0), STEEL, .012); for (const x of [.06, .48, .90]) g.box(.06, GATE + .04, .10, M(x, GATE / 2 + .05, 0), shade(STEEL, .8), .01); for (const y of [.14, .48, .80]) { g.box(.92, .05, .11, M(.48, y, 0), shade(STEEL, .85), .01); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box(.016, .016, .01, M(.08 + i * .1, y, s * .058), TIN); } }
  else { for (let i = 0; i < 9; i++) g.box(.096, GATE - .06 - (i * 7 % 3) * .02, .022, M(.07 + i * .1025, GATE / 2, 0), shade(wood, .8 + (i * 5 % 4) * .13), .004, 3); for (const y of [.16, .66]) g.box(.94, .06, .06, M(.48, y, 0), shade(wood, .75), .008, 4); bar(.06, .18, .90, .64, .05, shade(wood, .7), .062); for (let i = 0; i < 6; i++) g.box(.155, .075, .066, M(.09 + i * .155, .66, 0), i & 1 ? WHITE : RED, .004, 5); for (let i = 0; i < 12; i++) { const x = .04 + i * .08; rod(g, null, [x, GATE + .02, -.03], [x + .08, GATE + .05, .03], .004, STEEL, 3); rod(g, null, [x, GATE + .05, .03], [x + .08, GATE + .02, -.03], .004, STEEL, 3); } }
  for (const y of [.16, .66]) g.lathe([[.035, -.05], [.035, .05], [0, .055]], 7, M(0, y, 0), shade(STEEL, .7)); return g.build();
}
function chainAndLock() { const g = new Geo(), c = paint(0x9a9890, L.PLAIN), link = (x0, y0, x1, y1, z) => { const n = 15, a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n; g.box(.072, i & 1 ? .014 : .036, i & 1 ? .036 : .014, M(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sin(t * PI) * .08, z, 0, 0, a), shade(c, i & 1 ? 1 : .7)); } };
  for (const s of [-1, 1]) { const z = s * .075; link(-.7, .72, .7, .34, z); link(-.7, .34, .7, .72, z); g.box(.2, .17, .06, M(0, .42, s * .11), paint(0xa08a50, L.PLAIN), .02); for (let i = 0; i < 7; i++) { const a = i / 7 * PI, b = (i + 1) / 7 * PI; rod(g, null, [cos(a) * .065, .50 + sin(a) * .09, s * .11], [cos(b) * .065, .50 + sin(b) * .09, s * .11], .014, c, 5); } g.box(.02, .05, .01, M(0, .41, s * .143), DARK); } return g.build(); }

/** The moving parts, the same in every place. */
export function createDoors(scene, mats) {
  const own = [], inst = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false; o.count = 0; o.renderOrder = shadow ? -2 : .6; for (let i = 0; i < n; i++) o.setColorAt(i, ONE); scene.add(o); own.push(g, o); return o; };
  const glass = new THREE.MeshBasicMaterial({ color: 0xffffff }), lg = new Geo(); lg.box(.05, .06, .05, M(0, 0, 0), ONE, .015); const leaves = inst(leaf(false), mats.land, 8, true), great = inst(leaf(true), mats.land, 8, true), locks = inst(chainAndLock(), mats.land, 4, true), lamps = inst(lg.build(), glass, 8, false); own.push(glass);
  const at = {}, m = new THREE.Matrix4(), sc = new THREE.Matrix4(); for (const s of DOOR_SIDES) at[s] = { state: 'none', open: 0, lock: 0, rattle: 0, dim: 0, boss: false };
  return {
    at, solid: [leaves, great, locks],
    /** What the sector says about its gates. now: no motion. Returns the sides that have just changed, as [side, was, is]. */
    set(doors, kinds, now) { const out = []; for (const s of DOOR_SIDES) { const d = at[s], n = doors?.[s] || 'none'; d.boss = kinds?.[s] === 'boss'; if (n !== d.state) { if (!now) out.push([s, d.state, n]); d.state = n; } if (now) { d.open = n === 'open' ? 1 : 0; d.lock = n === 'locked' ? 1 : 0; d.v = 0; } } return out; },
    rattle(s) { if (at[s]) at[s].rattle = .5; },
    update(dt, t) {
      let n1 = 0, n2 = 0, nk = 0, nl = 0;
      for (const s of DOOR_SIDES) { const d = at[s]; if (d.state === 'none' || d.state === 'cracked') continue; const to = d.state === 'open' ? 1 : 0; d.v = (d.v || 0) + ((to - d.open) * 26 - (d.v || 0) * 7.5) * dt; d.open = min(1.04, max(-.02, d.open + d.v * dt)); if (abs(to - d.open) < .002 && abs(d.v) < .01) { d.open = to; d.v = 0; }
        d.lock = max(d.state === 'locked' ? 1 : 0, d.lock - dt * 3); d.rattle = max(0, d.rattle - dt); const ty = TALL[s], F = FRAME[s], o = d.open, shake = d.rattle ? sin(t * 60) * .05 * d.rattle : 0;
        for (const e of [-1, 1]) { const ang = o * 1.72 + shake; m.copy(F).multiply(M(e * HINGE, .015, LEAFZ, 0, (e < 0 ? 0 : PI) + (e < 0 ? ang : -ang), 0)).multiply(sc.makeScale(1, ty, 1)); d.boss ? great.setMatrixAt(n2++, m) : leaves.setMatrixAt(n1++, m); m.copy(F).multiply(M(e * 1.07, (d.boss ? 1.12 : .96) * (s === 's' ? .5 : 1), LEAFZ)); lamps.setMatrixAt(nl, m); lamps.setColorAt(nl++, TMP.copy(SHUT).lerp(OPEN, max(0, min(1, o)))); }
        if (d.lock > 0) { m.copy(F).multiply(M(0, .02 - (1 - d.lock) * .5, LEAFZ, 0, 0, shake * 2)).multiply(sc.makeScale(d.lock, max(.62, ty) * d.lock, 1)); locks.setMatrixAt(nk++, m); }
        if (d.dim > 0) d.dim = max(0, d.dim - dt * 1.6); }
      for (const [o, n] of [[leaves, n1], [great, n2], [locks, nk], [lamps, nl]]) { o.count = n; o.visible = n > 0; if (n) { o.instanceMatrix.needsUpdate = true; if (o === lamps) o.instanceColor.needsUpdate = true; } }
    },
    dispose() { scene.remove(leaves, great, locks, lamps); for (const o of own) o.dispose(); },
  };
}
const ONE = paint(0xffffff, L.PLAIN), TMP = col(0), SHUT = col(0x9a1c10), OPEN = col(0x9ac070);
const mesh = (g, m, to, own) => { const q = g.build(), o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = m !== undefined; o.renderOrder = -1; to.add(o); own.push(q); return o; };
/** Timber mats laid on the mud for vehicles to stand on: flat, a hull rolls over them. */
const matting = (g, w, d, n) => { for (let i = 0; i < n; i++) g.box(w * (.97 + (i * 37 % 10) * .006), .026, d / n - .012, M((i * 53 % 7 - 3) * .006, .013, -d / 2 + d / n * (i + .5), 0, (i * 29 % 5 - 2) * .004, 0), paint([0x7a6a52, 0x6c5d48, 0x857660][i % 3], L.WOOD, .04, .1), .004, i + 1); };

/** The stop of the supply lorries (fast travel): a hard standing marked out with posts, a loaded lorry waiting beside it. Barred with wire until the sector is quiet. */
export function createLift(scene, mats) {
  const root = new THREE.Group(), own = [], still = new Geo(), bar = new Geo(), lit = new Geo(), G = { g: still, r: () => .5 }; matting(still, 1.7, 2.1, 13);
  for (const s of [-1, 1]) for (const z of [-1.1, 0, 1.1]) { still.box(.045, .34, .045, M(s * .98, .17, z), WHITE, .006); still.box(.05, .07, .05, M(s * .98, .27, z), RED, .004); }
  rod(still, null, [1.02, 0, -1.2], [1.02, .95, -1.2], .022, STEEL, 6); still.box(.44, .2, .02, M(.86, .82, -1.17), WHITE, .006); for (const [x, y, w, a] of [[.82, .82, .2, 0], [.94, .845, .1, -.7], [.94, .795, .1, .7]]) still.box(w, .025, .01, M(x, y, -1.155, 0, 0, a), DARK); // a board with an arrow, nothing written on it
  drum(G, M(-1.12, 0, -.75), paint(0x5d6148, L.RUST, 0, .3)); drum(G, M(-1.13, 0, -.62), paint(0x6b5a48, L.RUST, 0, .3)); box(G, M(-1.13, 0, .5, 0, 1.5, 0), .26, .12, .16, paint(0x77684e, L.WOOD, 0, .2)); box(G, M(-1.13, .12, .5, 0, 1.4, 0), .2, .1, .14, paint(0x5b6142, L.WOOD, 0, .2));
  for (const s of [-1, 1]) lit.box(.05, .05, .05, M(s * .98, .37, 1.1), ONE, .015); // wire trestles
  for (const z of [-.55, .55]) { for (const x of [-.72, .72]) for (const e of [-1, 1]) rod(bar, null, [x - e * .16, 0, z], [x + e * .16, .36, z], .016, paint(0x6a5a44, L.WOOD), 5); rod(bar, null, [-.75, .19, z], [.75, .19, z], .016, paint(0x6a5a44, L.WOOD), 5); for (let i = 0; i < 26; i++) { const a = i * .9, b = a + .9, x = -.7 + i * .054; rod(bar, null, [x, .19 + sin(a) * .13, z + cos(a) * .13], [x + .054, .19 + sin(b) * .13, z + cos(b) * .13], .005, STEEL, 3); } }
  mesh(still, mats.land, root, own); const locks = mesh(bar, mats.land, root, own), glass = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), lamps = mesh(lit, glass, root, own); lamps.castShadow = false; own.push(glass); root.visible = false; scene.add(root); let free = 1, was = null;
  return {
    root,
    /** q = { x, y, lit } or null. now: no motion. */
    update(q, dt, t, fx, now) { root.visible = !!q; if (!q) { was = null; return 0; } root.position.set(q.x, 0, q.y); if (now || was === null) free = q.lit ? 1 : 0; else if (q.lit && !was) fx.smoke(q.x, .1, q.y, 5, .9, .35, .8, fx.C.dust, .4, .3); was = !!q.lit; free = q.lit ? min(1, free + dt * 2.4) : 0; locks.visible = free < 1; locks.position.set(free * 1.5, 0, 0); locks.scale.setScalar(1 - free * .6); lamps.visible = free > .5; return 0; },
    hide() { root.visible = false; was = null; }, dispose() { scene.remove(root); for (const o of own) o.dispose(); },
  };
}
/** The road to the next front, open once the headquarters has fallen: mats over the churned ground, a signpost, lamps. */
export function createShaft(scene, mats) {
  const g = new THREE.Group(), own = [], a = new Geo(), lit = new Geo(); matting(a, 1.7, 2.0, 12); rod(a, null, [-1.0, 0, -.9], [-1.0, 1.05, -.9], .026, paint(0x6a5a44, L.WOOD), 6); for (const [y, r, c] of [[.92, .25, WHITE], [.76, -.5, shade(WHITE, .8)], [.60, .9, RED]]) { const m = M(-1.0, y, -.88, 0, r, 0); a.box(.42, .10, .02, mulM(m, M(.16, 0, 0)), c, .006); a.box(.07, .07, .02, mulM(m, M(.37, 0, 0, 0, 0, PI / 4)), c, .004); }
  for (const s of [-1, 1]) { rod(a, null, [s * 1.0, 0, .9], [s * 1.0, .42, .9], .016, STEEL, 5); lit.box(.05, .06, .05, M(s * 1.0, .45, .9), ONE, .015); } mesh(a, mats.land, g, own); const glass = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); own.push(glass); mesh(lit, glass, g, own).castShadow = false; g.visible = false; scene.add(g); return { g, age: 0, dispose() { scene.remove(g); for (const o of own) o.dispose(); } };
}
